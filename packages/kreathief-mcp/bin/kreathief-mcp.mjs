#!/usr/bin/env node
/**
 * npx kreathief-mcp — Thin Zero-Dependency Stdio-to-Streamable-HTTP Bridge (v4.0)
 *
 * Bridges any local stdio MCP client (Claude Code, Cursor, Claude Desktop, Windsurf,
 * Antigravity) to Kreathief's live Streamable HTTP MCP server at https://www.kreathief.com/api/mcp
 * with automatic Mcp-Session-Id persistence and dual NDJSON / Content-Length framing.
 *
 * Usage:
 *   npx kreathief-mcp
 *   KREATHIEF_MCP_URL=https://www.kreathief.com/api/mcp KREATHIEF_API_TOKEN=<jwt> npx kreathief-mcp
 */

const ENDPOINT = (process.env.KREATHIEF_MCP_URL || 'https://www.kreathief.com/api/mcp').trim();
const AUTH_TOKEN = (process.env.KREATHIEF_API_TOKEN || '').trim();

let sessionId = '';
let useContentLengthFraming = false;
let buffer = Buffer.alloc(0);

function writeMessage(msg) {
  if (!msg) return;
  const json = JSON.stringify(msg);
  if (useContentLengthFraming) {
    process.stdout.write(`Content-Length: ${Buffer.byteLength(json, 'utf8')}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

async function forwardJsonRpc(rawJson) {
  let reqObj;
  try {
    reqObj = JSON.parse(rawJson);
  } catch {
    writeMessage({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }

  try {
    const headers = {
      'Content-Type': 'application/json',
      ...(sessionId ? { 'Mcp-Session-Id': sessionId } : {}),
      ...(AUTH_TOKEN ? { Authorization: `Bearer ${AUTH_TOKEN}` } : {}),
    };
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers,
      body: rawJson,
    });
    const nextSession = res.headers.get('mcp-session-id');
    if (nextSession) sessionId = nextSession;
    if (res.status === 202 || res.status === 204) return;
    const text = await res.text();
    if (!text.trim()) return;
    writeMessage(JSON.parse(text));
  } catch (err) {
    writeMessage({
      jsonrpc: '2.0',
      id: reqObj?.id ?? null,
      error: { code: -32603, message: `Kreathief MCP bridge error: ${err?.message || 'Network failure'}` },
    });
  }
}

process.stdin.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length > 0) {
    const asStr = buffer.toString('utf8');
    if (/^Content-Length:/i.test(asStr)) {
      useContentLengthFraming = true;
      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) break;
      const lenMatch = buffer.slice(0, headerEnd).toString('utf8').match(/Content-Length:\s*(\d+)/i);
      if (!lenMatch) {
        buffer = buffer.slice(headerEnd + 4);
        continue;
      }
      const totalLen = headerEnd + 4 + parseInt(lenMatch[1], 10);
      if (buffer.length < totalLen) break;
      const bodyStr = buffer.slice(headerEnd + 4, totalLen).toString('utf8');
      buffer = buffer.slice(totalLen);
      void forwardJsonRpc(bodyStr);
    } else {
      const nlIdx = buffer.indexOf('\n');
      if (nlIdx === -1) break;
      const line = buffer.slice(0, nlIdx).toString('utf8').trim();
      buffer = buffer.slice(nlIdx + 1);
      if (line) void forwardJsonRpc(line);
    }
  }
});
