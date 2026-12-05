/**
 * Server-side SSRF validation with DNS resolution and Node 20/22-safe IP-pinned lookup.
 * Works in both Node.js runtime (via node:dns/promises) and Edge runtime (via DNS-over-HTTPS).
 */

import { isIpLiteral, isPrivateIp, isPrivateOrBlockedHostname } from '../utils/ssrfGuard.js';

export { isIpLiteral, isPrivateIp, isPrivateOrBlockedHostname };

export interface ResolvedIpAddress {
  address: string;
  family: 4 | 6;
}

export type DnsLookupFn = (hostname: string) => Promise<ResolvedIpAddress[]>;

interface DohResponse {
  Status?: number;
  Answer?: Array<{ type?: number; data?: string }>;
}

const DOH_ENDPOINTS = ['https://cloudflare-dns.com/dns-query', 'https://dns.google/resolve'];

async function resolveViaDoh(hostname: string): Promise<ResolvedIpAddress[]> {
  const results: ResolvedIpAddress[] = [];
  const seen = new Set<string>();

  for (const endpoint of DOH_ENDPOINTS) {
    let queriedSuccessfully = false;
    for (const recordType of ['A', 'AAAA'] as const) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const res = await fetch(`${endpoint}?name=${encodeURIComponent(hostname)}&type=${recordType}`, {
          method: 'GET',
          headers: { Accept: 'application/dns-json' },
          signal: controller.signal,
        });
        if (!res.ok) {
          continue;
        }
        queriedSuccessfully = true;
        const json = (await res.json()) as DohResponse;
        if (Array.isArray(json.Answer)) {
          for (const answer of json.Answer) {
            const ip = typeof answer.data === 'string' ? answer.data.trim() : '';
            const family = isIpLiteral(ip);
            if (family && !seen.has(ip)) {
              seen.add(ip);
              results.push({ address: ip, family });
            }
          }
        }
      } catch {
        // Try next DoH endpoint on timeout or network error
      } finally {
        clearTimeout(timer);
      }
    }
    if (results.length > 0 || queriedSuccessfully) {
      return results;
    }
  }

  return results;
}

async function resolveViaNodeDns(hostname: string): Promise<ResolvedIpAddress[] | null> {
  // Guard so Edge bundles / environments without Node process never attempt dynamic node:dns import
  if (typeof process === 'undefined' || !process.versions?.node) {
    return null;
  }
  try {
    // Variable specifier keeps static edge bundlers from choking on node:dns
    const modName = 'node:dns/promises';
    const dnsPromises = (await import(/* @vite-ignore */ modName)) as {
      lookup: (
        host: string,
        opts: { all: true; verbatim: true }
      ) => Promise<Array<{ address: string; family: number }>>;
    };
    const records = await dnsPromises.lookup(hostname, { all: true, verbatim: true });
    return records.map((r) => ({
      address: r.address,
      family: r.family === 6 || r.address.includes(':') ? 6 : 4,
    }));
  } catch (err: any) {
    // Propagate real DNS errors (ENOTFOUND, EAI_AGAIN, etc.) rather than falling through silently
    if (err && typeof err.code === 'string' && /^(ENOTFOUND|EAI_|ENODATA|ESERVFAIL|EREFUSED|ETIMEOUT)/.test(err.code)) {
      throw err;
    }
    return null;
  }
}

let testDnsLookupOverride: DnsLookupFn | null = null;

export function setDefaultDnsLookupForTests(fn: DnsLookupFn | null): void {
  testDnsLookupOverride = fn;
}

export async function resolveHostAddresses(hostname: string, customLookup?: DnsLookupFn): Promise<ResolvedIpAddress[]> {
  if (customLookup) {
    return customLookup(hostname);
  }
  if (testDnsLookupOverride) {
    return testDnsLookupOverride(hostname);
  }
  const nodeRecords = await resolveViaNodeDns(hostname);
  if (nodeRecords !== null) {
    return nodeRecords;
  }
  return resolveViaDoh(hostname);
}

export async function assertPublicUrlWithDns(
  rawUrl: string,
  options?: {
    allowedProtocols?: ReadonlySet<string>;
    requireDotInHostname?: boolean;
    dnsLookup?: DnsLookupFn;
  }
): Promise<{ safe: true; url: URL; addresses: ResolvedIpAddress[] } | { safe: false; reason: string }> {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { safe: false, reason: 'URL is empty.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { safe: false, reason: 'Invalid URL format.' };
  }

  const allowedProtocols = options?.allowedProtocols ?? new Set(['http:', 'https:']);
  if (!allowedProtocols.has(parsed.protocol)) {
    return { safe: false, reason: 'URL protocol is not permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { safe: false, reason: 'URL cannot contain embedded credentials.' };
  }

  const rawHostname = parsed.hostname;
  const cleanHostname =
    rawHostname.startsWith('[') && rawHostname.endsWith(']') ? rawHostname.slice(1, -1) : rawHostname;

  if (isPrivateOrBlockedHostname(cleanHostname)) {
    return { safe: false, reason: 'Private, loopback, and local network hosts are blocked.' };
  }

  const ipFamily = isIpLiteral(cleanHostname);
  if (ipFamily) {
    if (isPrivateIp(cleanHostname)) {
      return { safe: false, reason: 'Private, loopback, and reserved IP addresses are blocked.' };
    }
    return {
      safe: true,
      url: parsed,
      addresses: [{ address: cleanHostname, family: ipFamily }],
    };
  }

  if (options?.requireDotInHostname && !cleanHostname.includes('.')) {
    return { safe: false, reason: 'Hostname must be a valid public domain.' };
  }

  let addresses: ResolvedIpAddress[];
  try {
    addresses = await resolveHostAddresses(cleanHostname, options?.dnsLookup);
  } catch {
    return { safe: false, reason: 'Could not resolve target hostname.' };
  }

  if (!Array.isArray(addresses) || addresses.length === 0) {
    return { safe: false, reason: 'Target hostname did not resolve to a public IP address.' };
  }

  for (const record of addresses) {
    if (!record.address || isPrivateIp(record.address)) {
      return { safe: false, reason: 'Target hostname resolved to a private or reserved IP address.' };
    }
  }

  return { safe: true, url: parsed, addresses };
}

/**
 * Node 20/22-compatible custom `lookup` callback for http.request / https.request.
 * Node 20+ passes `{ all: true }` and requires an array of `{ address, family }` objects,
 * while older callers expect `(null, address, family)`.
 */
export function createPinnedLookup(pinnedIp: string, pinnedFamily: 4 | 6) {
  return (
    _hostname: string,
    options:
      | number
      | { all?: boolean }
      | ((
          err: NodeJS.ErrnoException | null,
          address: string | Array<{ address: string; family: number }>,
          family?: number
        ) => void),
    callback?: (
      err: NodeJS.ErrnoException | null,
      address: string | Array<{ address: string; family: number }>,
      family?: number
    ) => void
  ): void => {
    const cb = typeof options === 'function' ? options : callback;
    if (!cb) {
      return;
    }
    const wantsAll = typeof options === 'object' && options !== null && Boolean(options.all);
    if (wantsAll) {
      cb(null, [{ address: pinnedIp, family: pinnedFamily }]);
      return;
    }
    cb(null, pinnedIp, pinnedFamily);
  };
}
