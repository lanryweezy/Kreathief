import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { z } from 'zod';
import { requireAuth } from './_auth.js';
import dns from 'dns';
import http from 'http';
import https from 'https';

export const config = { runtime: 'nodejs' };

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

let lastCleanup = Date.now();

// Schema validation for request body
const ExportCmykSchema = z.object({
  imageUrl: z.string().url('Must be a valid URL'),
  bleed: z.number().min(0).max(500).default(0),
});

export default async function handler(req: any, res: any) {
  const origin =
    process.env.VITE_FRONTEND_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : req.headers['origin'] || '*');

  const now = Date.now();

  // Periodic cleanup of expired rate limit entries to prevent memory leaks
  if (now - lastCleanup > CLEANUP_INTERVAL_MS) {
    for (const [ip, state] of rateLimitMap.entries()) {
      if (now > state.resetTime) {
        rateLimitMap.delete(ip);
      }
    }
    lastCleanup = now;
  }
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const mockReq = { headers: { get: (name: string) => req.headers[name.toLowerCase()] } } as unknown as Request;
    await requireAuth(mockReq);
  } catch (error) {
    if (error instanceof Response) {
      return res.status(error.status).json({ error: 'Authentication required' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const clientIp = req.headers['x-forwarded-for'] || 'unknown';
  const rateLimitState = rateLimitMap.get(clientIp);

  if (rateLimitState) {
    if (now > rateLimitState.resetTime) {
      rateLimitMap.set(clientIp, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    } else {
      if (rateLimitState.count >= MAX_REQUESTS_PER_WINDOW) {
        return res.status(429).json({ error: 'Too many requests. Please try again later.' });
      }
      rateLimitState.count++;
    }
  } else {
    rateLimitMap.set(clientIp, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
  }

  try {
    // Validate request body
    const parsed = ExportCmykSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request', details: parsed.error.issues[0].message });
    }

    const { imageUrl, bleed } = parsed.data;

    // SSRF Protection: Validate URL and resolve DNS to prevent bypasses
    let safeFetchUrl = imageUrl;
    let originalHostname = '';

    try {
      const url = new URL(imageUrl);
      originalHostname = url.hostname;

      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return res.status(400).json({ error: 'Invalid URL protocol' });
      }

      let hostname = url.hostname.toLowerCase();
      if (hostname.startsWith('[') && hostname.endsWith(']')) {
        hostname = hostname.slice(1, -1);
      }

      const lookup = await dns.promises.lookup(hostname, { all: true });

      const isPrivateIp = (ip: string) => {
        if (!ip) {
          return true;
        }
        if (
          ip.startsWith('10.') ||
          ip.match(/^172\.(1[6-9]|2\d|3[0-1])\./) ||
          ip.startsWith('192.168.') ||
          ip.startsWith('127.') ||
          ip.startsWith('169.254.') ||
          ip.match(/^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./) ||
          ip.startsWith('0.')
        ) {
          return true;
        }

        const ipv6Lower = ip.toLowerCase();
        // Handle various IPv6 loopback/unspecified/ULA/link-local representations
        if (
          ipv6Lower === '::1' ||
          ipv6Lower === '::' ||
          /^0*:0*:0*:0*:0*:0*:0*:1$/.test(ipv6Lower) ||
          /^0*:0*:0*:0*:0*:0*:0*:0$/.test(ipv6Lower) ||
          /^::0*:1$/.test(ipv6Lower) ||
          /^f[cd][0-9a-f]{2}:/.test(ipv6Lower) ||
          /^fe[89ab][0-9a-f]:/.test(ipv6Lower)
        ) {
          return true;
        }
        if (ip.toLowerCase().startsWith('::ffff:')) {
          const ipv4Part = ip.substring(7);
          return isPrivateIp(ipv4Part);
        }
        return false;
      };

      for (const address of lookup) {
        if (isPrivateIp(address.address)) {
          return res.status(400).json({ error: 'Invalid image URL (internal/reserved IP)' });
        }
      }

      const targetIp = lookup[0].address;
      const targetFamily = lookup[0].family || (targetIp.includes(':') ? 6 : 4);
      safeFetchUrl = `${targetIp}|${targetFamily}`;
    } catch (e: any) {
      console.error('[ExportCMYK] URL validation/DNS resolution failed', e);
      return res.status(400).json({ error: 'Invalid or unresolvable image URL' });
    }

    // 1. Fetch high-res RGB image pinned to validated IP while preserving HTTPS TLS SNI (servername)
    const [pinnedIp, pinnedFamilyStr] = safeFetchUrl.split('|');
    const pinnedFamily = Number(pinnedFamilyStr) || 4;
    const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
    const parsedTarget = new URL(imageUrl);

    const imageBuffer = await new Promise<Buffer>((resolve, reject) => {
      const isHttps = parsedTarget.protocol === 'https:';
      const requester = isHttps ? https : http;
      const reqOptions: https.RequestOptions = {
        protocol: parsedTarget.protocol,
        hostname: originalHostname,
        port: parsedTarget.port || (isHttps ? 443 : 80),
        path: `${parsedTarget.pathname}${parsedTarget.search}`,
        method: 'GET',
        headers: { Host: originalHostname },
        ...(isHttps ? { servername: originalHostname } : {}),
        lookup: (_host, _opts, cb) => cb(null, pinnedIp, pinnedFamily),
      };

      const request = requester.request(reqOptions, (response) => {
        const status = response.statusCode || 0;
        if (status >= 300 && status < 400) {
          response.resume();
          reject(new Error('Redirects are blocked for SSRF protection'));
          return;
        }
        if (status < 200 || status >= 300) {
          response.resume();
          reject(new Error(`Failed to fetch image: HTTP ${status}`));
          return;
        }
        const contentLength = Number(response.headers['content-length'] || '0');
        if (contentLength > MAX_IMAGE_BYTES) {
          response.resume();
          reject(new Error('IMAGE_TOO_LARGE'));
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        response.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_IMAGE_BYTES) {
            request.destroy();
            reject(new Error('IMAGE_TOO_LARGE'));
            return;
          }
          chunks.push(chunk);
        });
        response.on('end', () => resolve(Buffer.concat(chunks)));
        response.on('error', reject);
      });
      request.setTimeout(30000, () => {
        request.destroy(new Error('Image fetch timed out'));
      });
      request.on('error', reject);
      request.end();
    }).catch((err: Error) => {
      if (err.message === 'IMAGE_TOO_LARGE') {
        res.status(413).json({ error: 'Image exceeds 20 MB limit' });
        return null;
      }
      throw err;
    });

    if (!imageBuffer) {
      return;
    }

    // 2. Convert to CMYK using Sharp (limitInputPixels guards against decompression bombs)
    // We convert it to a CMYK JPEG, which is natively supported by pdf-lib
    const cmykJpegBuffer = await sharp(imageBuffer, { limitInputPixels: 40_000_000 })
      .toColorspace('cmyk')
      .jpeg({ quality: 100 })
      .toBuffer();

    // Get dimensions of the processed image
    const metadata = await sharp(cmykJpegBuffer).metadata();
    const width = metadata.width || 1080;
    const height = metadata.height || 1080;

    // 3. Create Print-Ready PDF
    const pdfDoc = await PDFDocument.create();

    // Set PDF/X-compliant metadata to indicate CMYK intent
    pdfDoc.setTitle('Kreathief Print Export');
    pdfDoc.setAuthor('Kreathief');
    pdfDoc.setCreator('Kreathief Print Engine');

    // Embed the CMYK JPEG
    const image = await pdfDoc.embedJpg(cmykJpegBuffer);

    // Create page matching image dimensions + bleed
    const page = pdfDoc.addPage([width + bleed * 2, height + bleed * 2]);

    // Draw the CMYK image centered within the bleed area
    page.drawImage(image, {
      x: bleed,
      y: bleed,
      width: width,
      height: height,
    });

    // 4. Serialize PDF to bytes
    const pdfBytes = await pdfDoc.save();
    const pdfBuffer = Buffer.from(pdfBytes);

    // Send back the PDF as a binary response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="print-ready-cmyk.pdf"');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Cache-Control', 'no-store');

    return res.status(200).send(pdfBuffer);
  } catch (error: any) {
    console.error('CMYK Conversion Error', error, { body: req.body });
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
