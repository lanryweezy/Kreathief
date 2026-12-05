/**
 * Browser-, Edge-, and Node-safe lexical SSRF guard.
 * Blocks private, loopback, link-local, CGNAT (100.64.0.0/10), multicast, reserved,
 * obfuscated numeric IPv4 (hex/octal/integer/shorthand), and IPv6 ULA/link-local/
 * loopback/IPv4-mapped (::ffff:) / NAT64 / 6to4 addresses.
 */

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
]);

function stripBracketsAndTrailingDots(raw: string): string {
  let host = raw.trim().toLowerCase();
  if (host.startsWith('[') && host.endsWith(']')) {
    host = host.slice(1, -1);
  }
  const zoneIdx = host.indexOf('%');
  if (zoneIdx !== -1) {
    host = host.slice(0, zoneIdx);
  }
  while (host.endsWith('.')) {
    host = host.slice(0, -1);
  }
  return host;
}

function isPrivateIpv4Octets(a: number, b: number, c: number, d: number): boolean {
  if (
    !Number.isInteger(a) ||
    !Number.isInteger(b) ||
    !Number.isInteger(c) ||
    !Number.isInteger(d) ||
    a < 0 ||
    a > 255 ||
    b < 0 ||
    b > 255 ||
    c < 0 ||
    c > 255 ||
    d < 0 ||
    d > 255
  ) {
    return true;
  }

  // 0.0.0.0/8 ("this network")
  if (a === 0) {
    return true;
  }
  // 10.0.0.0/8 (RFC 1918)
  if (a === 10) {
    return true;
  }
  // 100.64.0.0/10 (Shared Address Space / CGNAT / Tailscale / cloud internal)
  if (a === 100 && b >= 64 && b <= 127) {
    return true;
  }
  // 127.0.0.0/8 (Loopback)
  if (a === 127) {
    return true;
  }
  // 169.254.0.0/16 (Link-local / cloud metadata 169.254.169.254)
  if (a === 169 && b === 254) {
    return true;
  }
  // 172.16.0.0/12 (RFC 1918)
  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }
  // 192.0.0.0/24 (IETF protocol assignments) & 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && (c === 0 || c === 2)) {
    return true;
  }
  // 192.168.0.0/16 (RFC 1918)
  if (a === 192 && b === 168) {
    return true;
  }
  // 198.18.0.0/15 (Benchmarking)
  if (a === 198 && (b === 18 || b === 19)) {
    return true;
  }
  // 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && b === 51 && c === 100) {
    return true;
  }
  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) {
    return true;
  }
  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved / Broadcast)
  if (a >= 224) {
    return true;
  }

  return false;
}

export function parseStrictIpv4(raw: string): [number, number, number, number] | null {
  const host = stripBracketsAndTrailingDots(raw);
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) {
    return null;
  }
  const octets = [match[1], match[2], match[3], match[4]];
  // Reject leading-zero octets (octal ambiguity)
  if (octets.some((o) => o.length > 1 && o.startsWith('0'))) {
    return null;
  }
  const nums = octets.map((o) => Number(o));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

export function isPrivateIpv4(raw: string): boolean {
  const parsed = parseStrictIpv4(raw);
  if (!parsed) {
    return true;
  }
  return isPrivateIpv4Octets(parsed[0], parsed[1], parsed[2], parsed[3]);
}

function parseIpv6Hextets(raw: string): number[] | null {
  let addr = stripBracketsAndTrailingDots(raw);
  if (!addr.includes(':')) {
    return null;
  }

  // Handle trailing dotted-quad IPv4 suffix (e.g. ::ffff:127.0.0.1 or 64:ff9b::169.254.169.254)
  const lastColon = addr.lastIndexOf(':');
  const tail = addr.slice(lastColon + 1);
  if (tail.includes('.')) {
    const ipv4 = parseStrictIpv4(tail);
    if (!ipv4) {
      return null;
    }
    const hi = ((ipv4[0] << 8) | ipv4[1]).toString(16);
    const lo = ((ipv4[2] << 8) | ipv4[3]).toString(16);
    addr = `${addr.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const doubleColonParts = addr.split('::');
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseSide = (side: string): number[] | null => {
    if (!side) {
      return [];
    }
    const parts = side.split(':');
    const out: number[] = [];
    for (const part of parts) {
      if (!/^[0-9a-f]{1,4}$/i.test(part)) {
        return null;
      }
      out.push(parseInt(part, 16));
    }
    return out;
  };

  if (doubleColonParts.length === 1) {
    const full = parseSide(doubleColonParts[0]);
    if (!full || full.length !== 8) {
      return null;
    }
    return full;
  }

  const left = parseSide(doubleColonParts[0]);
  const right = parseSide(doubleColonParts[1]);
  if (!left || !right) {
    return null;
  }
  const missing = 8 - (left.length + right.length);
  if (missing < 1) {
    return null;
  }
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

export function isPrivateIpv6(raw: string): boolean {
  const h = parseIpv6Hextets(raw);
  if (!h) {
    return true;
  }

  const allZeroPrefix6 = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0;
  // :: (unspecified) and ::1 (loopback) and deprecated IPv4-compatible ::/96
  if (allZeroPrefix6) {
    return true;
  }

  // IPv4-mapped IPv6 ::ffff:0:0/96 (both dotted-quad and hex forms)
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0xffff) {
    const a = (h[6] >> 8) & 0xff;
    const b = h[6] & 0xff;
    const c = (h[7] >> 8) & 0xff;
    const d = h[7] & 0xff;
    return isPrivateIpv4Octets(a, b, c, d);
  }

  // IPv4-translated ::ffff:0:0:0/96 (RFC 2765)
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0xffff && h[5] === 0) {
    const a = (h[6] >> 8) & 0xff;
    const b = h[6] & 0xff;
    const c = (h[7] >> 8) & 0xff;
    const d = h[7] & 0xff;
    return isPrivateIpv4Octets(a, b, c, d);
  }

  // NAT64 well-known prefix 64:ff9b::/96 and local-use 64:ff9b:1::/48
  if (h[0] === 0x0064 && h[1] === 0xff9b) {
    if (h[2] === 1) {
      return true;
    }
    if (h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0) {
      const a = (h[6] >> 8) & 0xff;
      const b = h[6] & 0xff;
      const c = (h[7] >> 8) & 0xff;
      const d = h[7] & 0xff;
      return isPrivateIpv4Octets(a, b, c, d);
    }
  }

  // 6to4 2002::/16 (embeds IPv4 in hextets 1 and 2)
  if (h[0] === 0x2002) {
    const a = (h[1] >> 8) & 0xff;
    const b = h[1] & 0xff;
    const c = (h[2] >> 8) & 0xff;
    const d = h[2] & 0xff;
    return isPrivateIpv4Octets(a, b, c, d);
  }

  // Teredo 2001:0000::/32 (tunneling)
  if (h[0] === 0x2001 && h[1] === 0x0000) {
    return true;
  }

  // Discard-only 100::/64
  if (h[0] === 0x0100 && h[1] === 0 && h[2] === 0 && h[3] === 0) {
    return true;
  }

  // Documentation 2001:db8::/32
  if (h[0] === 0x2001 && h[1] === 0x0db8) {
    return true;
  }

  // Unique Local Addresses (ULA) fc00::/7
  if ((h[0] & 0xfe00) === 0xfc00) {
    return true;
  }

  // Link-local fe80::/10
  if ((h[0] & 0xffc0) === 0xfe80) {
    return true;
  }

  // Deprecated site-local fec0::/10
  if ((h[0] & 0xffc0) === 0xfec0) {
    return true;
  }

  // Multicast ff00::/8
  if ((h[0] & 0xff00) === 0xff00) {
    return true;
  }

  return false;
}

export function isIpLiteral(raw: string): 4 | 6 | null {
  const host = stripBracketsAndTrailingDots(raw);
  if (parseStrictIpv4(host)) {
    return 4;
  }
  if (host.includes(':') && parseIpv6Hextets(host)) {
    return 6;
  }
  return null;
}

export function isPrivateIp(raw: string): boolean {
  const host = stripBracketsAndTrailingDots(raw);
  if (!host) {
    return true;
  }
  if (host.includes(':')) {
    return isPrivateIpv6(host);
  }
  return isPrivateIpv4(host);
}

function isObfuscatedNumericIpHost(host: string): boolean {
  const labels = host.split('.');
  if (labels.length === 0 || labels.length > 4) {
    return false;
  }
  const allNumeric = labels.every((label) => /^(0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(label));
  if (!allNumeric) {
    return false;
  }
  // Canonical strict IPv4 is checked via parseStrictIpv4; anything else (integer, hex, octal, 2-3 parts) is blocked.
  return parseStrictIpv4(host) === null;
}

export function isPrivateOrBlockedHostname(hostname: string): boolean {
  const host = stripBracketsAndTrailingDots(hostname);
  if (!host) {
    return true;
  }

  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    return true;
  }

  if (host.includes(':')) {
    return isPrivateIpv6(host);
  }

  if (isObfuscatedNumericIpHost(host)) {
    return true;
  }

  const ipv4 = parseStrictIpv4(host);
  if (ipv4) {
    return isPrivateIpv4Octets(ipv4[0], ipv4[1], ipv4[2], ipv4[3]);
  }

  return false;
}
