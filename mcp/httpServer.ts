import http from 'node:http';
import mcpHandler from '../api/_routes/mcp';

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || 3000);
const STARTED_AT = Date.now();

function readRequestBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const method = (req.method || 'GET').toUpperCase();
    const hostHeader = req.headers.host || `localhost:${PORT}`;
    const rawUrl = req.url || '/';
    const url = new URL(rawUrl, `http://${hostHeader}`);

    if (method === 'GET' && (url.pathname === '/health' || url.pathname === '/healthz')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          service: 'kreathief-mcp',
          uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000),
        })
      );
      return;
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const v of value) {
          headers.append(key, v);
        }
      } else {
        headers.set(key, value);
      }
    }

    const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
    const bodyBuf = hasBody ? await readRequestBody(req) : undefined;
    const webRequest = new Request(url.toString(), {
      method,
      headers,
      body: hasBody && bodyBuf && bodyBuf.length > 0 ? new Uint8Array(bodyBuf) : undefined,
    });

    const webResponse = await mcpHandler(webRequest);

    const outHeaders: Record<string, string> = {};
    webResponse.headers.forEach((v, k) => {
      outHeaders[k] = v;
    });

    res.writeHead(webResponse.status, outHeaders);
    if (webResponse.body) {
      const arrayBuf = await webResponse.arrayBuffer();
      res.end(Buffer.from(arrayBuf));
    } else {
      res.end();
    }
  } catch (err: any) {
    console.error('[kreathief-mcp-server] Unhandled error:', err?.message || err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
    }
    res.end(
      JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32603, message: 'Internal MCP server error' },
      })
    );
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[kreathief-mcp-server] Listening on http://${HOST}:${PORT} (endpoints: /mcp, /api/mcp, /health)`);
});

const shutdown = (signal: string) => {
  console.log(`[kreathief-mcp-server] Received ${signal}, shutting down cleanly...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
