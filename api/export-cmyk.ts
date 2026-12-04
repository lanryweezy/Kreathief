import sharp from 'sharp';
import { PDFDocument, PDFDict, PDFName, PDFString, StandardFonts, cmyk } from 'pdf-lib';
import { z } from 'zod';
import { requireAuth } from './_auth.js';
import { checkRateLimitAsync } from './_rateLimit.js';
import dns from 'dns';
import fs from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';

export const config = { runtime: 'nodejs' };

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_RESPONSE_BYTES = 4_100_000;
const MAX_PDF_RESPONSE_BYTES = 4_350_000;
const CMYK_JPEG_QUALITY_LADDER = [96, 90, 84, 76] as const;

export type CmykProfileId = 'FOGRA39' | 'SWOP' | 'GRACoL' | 'cmyk';

export interface PdfXOutputIntentMetadata {
  identifier: string;
  condition: string;
  info: string;
}

export function getPdfXOutputIntentMetadata(id: CmykProfileId): PdfXOutputIntentMetadata {
  if (id === 'FOGRA39') {
    return {
      identifier: 'FOGRA39L',
      condition: 'Offset commercial printing ISO 12647-2:2004 (FOGRA39, 300% TAC)',
      info: 'Coated FOGRA39L (VIGC 300%)',
    };
  }
  if (id === 'SWOP') {
    return {
      identifier: 'CGATS TR 003',
      condition: 'US Web Coated (SWOP) v2',
      info: 'SWOP 2006 Coated3 v2',
    };
  }
  if (id === 'GRACoL') {
    return {
      identifier: 'CGATS TR 006',
      condition: 'CRPC6 Coated Commercial Offset (GRACoL 2013)',
      info: 'CGATS21 CRPC6 (GRACoL 2013)',
    };
  }
  return {
    identifier: 'CMYK',
    condition: 'Generic DeviceCMYK',
    info: 'Generic CMYK',
  };
}

function attachPdfXOutputIntent(pdfDoc: PDFDocument, id: CmykProfileId): void {
  const intent = getPdfXOutputIntentMetadata(id);
  const intentDict = pdfDoc.context.obj({
    Type: 'OutputIntent',
    S: 'GTS_PDFX',
    OutputConditionIdentifier: PDFString.of(intent.identifier),
    RegistryName: PDFString.of('http://www.color.org'),
    OutputCondition: PDFString.of(intent.condition),
    Info: PDFString.of(intent.info),
  });
  pdfDoc.catalog.set(PDFName.of('OutputIntents'), pdfDoc.context.obj([intentDict]));
}

const ICC_FILE_MAP: Record<Exclude<CmykProfileId, 'cmyk'>, string> = {
  FOGRA39: 'Coated_Fogra39L_VIGC_300.icc',
  SWOP: 'SWOP2006_Coated3v2.icc',
  GRACoL: 'CGATS21_CRPC6.icc',
};

const getModuleDir = (): string => {
  try {
    return path.dirname(fileURLToPath(import.meta.url));
  } catch {
    return process.cwd();
  }
};

export function resolveCmykIccProfile(profile?: string): {
  id: CmykProfileId;
  iccPath: string;
  usedIccFile: boolean;
} {
  const normalized = (profile || 'FOGRA39').trim().toLowerCase();
  let canonical: CmykProfileId = 'FOGRA39';
  if (normalized === 'swop') {
    canonical = 'SWOP';
  } else if (normalized === 'gracol') {
    canonical = 'GRACoL';
  } else if (normalized === 'cmyk') {
    canonical = 'cmyk';
  }

  if (canonical === 'cmyk') {
    return { id: 'cmyk', iccPath: 'cmyk', usedIccFile: false };
  }

  const filename = ICC_FILE_MAP[canonical];
  const candidates = [
    path.resolve(process.cwd(), 'public', 'icc', filename),
    path.resolve(getModuleDir(), '..', 'public', 'icc', filename),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { id: canonical, iccPath: candidate, usedIccFile: true };
    }
  }

  return { id: 'cmyk', iccPath: 'cmyk', usedIccFile: false };
}

// Schema validation for request body
const ExportCmykSchema = z
  .object({
    imageUrl: z.string().url('Must be a valid URL').optional(),
    imageDataUrl: z.string().min(32).optional(),
    profile: z.enum(['FOGRA39', 'SWOP', 'GRACoL', 'cmyk', 'CMYK']).default('FOGRA39'),
    output: z.enum(['pdf', 'jpeg']).default('pdf'),
    bleed: z.number().min(0).max(500).default(0),
    dpi: z.number().min(72).max(1200).default(72),
    cropMarks: z.boolean().default(false),
    title: z.string().max(120).optional(),
  })
  .refine((d) => Boolean(d.imageUrl || d.imageDataUrl), {
    message: 'Either imageUrl or imageDataUrl is required',
  });

export default async function handler(req: any, res: any) {
  const origin =
    process.env.VITE_FRONTEND_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : req.headers['origin'] || '*');

  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader(
    'Access-Control-Expose-Headers',
    'X-CMYK-Profile, X-CMYK-Engine, X-CMYK-Max-TAC, X-CMYK-Avg-Ink, X-CMYK-Dimensions, X-CMYK-Quality, X-CMYK-Profile-Source'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  let authUserId = '';
  try {
    const mockReq = { headers: { get: (name: string) => req.headers[name.toLowerCase()] } } as unknown as Request;
    const authUser = await requireAuth(mockReq);
    authUserId = authUser?.id || '';
  } catch (error) {
    if (error instanceof Response) {
      return res.status(error.status).json({ error: 'Authentication required' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const forwardedFor = req.headers?.['x-forwarded-for'];
  const clientIp = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor) || 'unknown';
  const rateLimitKey = authUserId ? `export-cmyk:user:${authUserId}` : `export-cmyk:ip:${clientIp}`;
  if (!(await checkRateLimitAsync(rateLimitKey, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  }

  try {
    // Validate request body
    const parsed = ExportCmykSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request', details: parsed.error.issues[0].message });
    }

    const { imageUrl, imageDataUrl, profile, output, bleed, dpi, cropMarks, title } = parsed.data;

    let imageBuffer: Buffer | null = null;

    if (imageDataUrl) {
      const dataUrlMatch = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(imageDataUrl);
      if (!dataUrlMatch) {
        return res.status(400).json({ error: 'Invalid imageDataUrl format' });
      }
      const decoded = Buffer.from(dataUrlMatch[2], 'base64');
      if (decoded.length === 0) {
        return res.status(400).json({ error: 'Invalid empty imageDataUrl payload' });
      }
      if (decoded.length > MAX_IMAGE_BYTES) {
        return res.status(413).json({ error: 'Image exceeds 20 MB limit' });
      }
      imageBuffer = decoded;
    } else if (imageUrl) {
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
      const parsedTarget = new URL(imageUrl);

      imageBuffer = await new Promise<Buffer>((resolve, reject) => {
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
    }

    if (!imageBuffer) {
      return;
    }

    // Validate image header & pixel bounds cleanly as 400 before running LittleCMS2 separation
    let srcMeta: sharp.Metadata;
    try {
      srcMeta = await sharp(imageBuffer, { limitInputPixels: 40_000_000 }).metadata();
    } catch {
      return res.status(400).json({ error: 'Unsupported or corrupted image data' });
    }
    if (!srcMeta.width || !srcMeta.height) {
      return res.status(400).json({ error: 'Unsupported or corrupted image data' });
    }

    // 2. Convert to ICC-separated CMYK using Sharp + LittleCMS2 (limitInputPixels guards against decompression bombs).
    // Flatten alpha onto paper white before separation since CMYK JPEG has no alpha channel.
    const resolved = resolveCmykIccProfile(profile);
    let cmykJpegBuffer: Buffer | null = null;
    let usedQuality: number = CMYK_JPEG_QUALITY_LADDER[0];

    for (const q of CMYK_JPEG_QUALITY_LADDER) {
      usedQuality = q;
      cmykJpegBuffer = await sharp(imageBuffer, { limitInputPixels: 40_000_000 })
        .flatten({ background: '#ffffff' })
        .toColorspace('srgb')
        .withIccProfile(resolved.iccPath, { attach: false })
        .jpeg({ quality: q })
        .toBuffer();
      if (cmykJpegBuffer.length <= MAX_RESPONSE_BYTES) {
        break;
      }
    }

    if (!cmykJpegBuffer) {
      return res.status(500).json({ error: 'CMYK conversion failed' });
    }
    if (cmykJpegBuffer.length > MAX_RESPONSE_BYTES) {
      return res.status(413).json({
        error: 'Separated CMYK output exceeds 4.1 MB serverless response limit; reduce DPI or dimensions.',
      });
    }

    const { data: tacSample } = await sharp(cmykJpegBuffer)
      .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
      .toColorspace('cmyk')
      .raw()
      .toBuffer({ resolveWithObject: true });

    const pixelCount = Math.floor(tacSample.length / 4);
    let maxSum = 0;
    let sumC = 0;
    let sumM = 0;
    let sumY = 0;
    let sumK = 0;
    for (let i = 0; i + 3 < tacSample.length; i += 4) {
      const c = tacSample[i];
      const m = tacSample[i + 1];
      const y = tacSample[i + 2];
      const k = tacSample[i + 3];
      sumC += c;
      sumM += m;
      sumY += y;
      sumK += k;
      const sum = c + m + y + k;
      if (sum > maxSum) {
        maxSum = sum;
      }
    }
    const maxTac = Math.round((maxSum / 255) * 100);
    const denom = pixelCount > 0 ? pixelCount * 255 : 1;
    const avgC = Math.round((sumC / denom) * 100);
    const avgM = Math.round((sumM / denom) * 100);
    const avgY = Math.round((sumY / denom) * 100);
    const avgK = Math.round((sumK / denom) * 100);

    res.setHeader('X-CMYK-Profile', resolved.id);
    res.setHeader('X-CMYK-Engine', 'sharp-lcms2');
    res.setHeader('X-CMYK-Profile-Source', resolved.usedIccFile ? 'icc-file' : 'builtin-fallback');
    res.setHeader('X-CMYK-Quality', String(usedQuality));
    res.setHeader('X-CMYK-Max-TAC', String(maxTac));
    res.setHeader('X-CMYK-Avg-Ink', `${avgC},${avgM},${avgY},${avgK}`);
    res.setHeader('X-CMYK-Dimensions', `${srcMeta.width}x${srcMeta.height}`);
    res.setHeader('Cache-Control', 'no-store');

    if (output === 'jpeg') {
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Content-Disposition', `inline; filename="separated-${resolved.id.toLowerCase()}.jpg"`);
      res.setHeader('Content-Length', cmykJpegBuffer.length);
      return res.status(200).send(cmykJpegBuffer);
    }

    // Get dimensions of the processed image
    const metadata = await sharp(cmykJpegBuffer).metadata();
    const width = metadata.width || 1080;
    const height = metadata.height || 1080;

    // 3. Create Print-Ready PDF with PDF/X geometry boxes, OutputIntents, and optional CMYK registration marks
    const pdfDoc = await PDFDocument.create();
    const safeTitle = (title || 'Kreathief Print Export').trim() || 'Kreathief Print Export';

    // Set PDF/X-1a compliant metadata to indicate CMYK intent
    pdfDoc.setTitle(safeTitle);
    pdfDoc.setAuthor('Kreathief');
    pdfDoc.setCreator('Kreathief Print Engine');
    pdfDoc.setSubject(`ColorProfile:${resolved.id};Colorspace:DeviceCMYK;Engine:LittleCMS2`);
    const infoRef = pdfDoc.context.trailerInfo.Info;
    if (infoRef) {
      const infoDict = pdfDoc.context.lookup(infoRef);
      if (infoDict instanceof PDFDict) {
        infoDict.set(PDFName.of('Trapped'), PDFName.of('False'));
        infoDict.set(PDFName.of('GTS_PDFXVersion'), PDFString.of('PDF/X-1a:2001'));
        infoDict.set(PDFName.of('GTS_PDFXConformance'), PDFString.of('PDF/X-1a:2001'));
      }
    }
    attachPdfXOutputIntent(pdfDoc, resolved.id);

    // Embed the CMYK JPEG
    const image = await pdfDoc.embedJpg(cmykJpegBuffer);

    // Create page matching physical dimensions in PDF points (72 pt/in) + bleed + optional crop margin
    const pdfScale = 72 / dpi;
    const trimW = Math.round(width * pdfScale * 100) / 100;
    const trimH = Math.round(height * pdfScale * 100) / 100;
    const cropMarginPt = cropMarks ? 18 : 0;
    const bleedW = Math.round((trimW + bleed * 2) * 100) / 100;
    const bleedH = Math.round((trimH + bleed * 2) * 100) / 100;
    const offsetPt = bleed + cropMarginPt;
    const mediaW = Math.round((trimW + offsetPt * 2) * 100) / 100;
    const mediaH = Math.round((trimH + offsetPt * 2) * 100) / 100;
    const page = pdfDoc.addPage([mediaW, mediaH]);
    page.setMediaBox(0, 0, mediaW, mediaH);
    page.setCropBox(0, 0, mediaW, mediaH);
    page.setBleedBox(cropMarginPt, cropMarginPt, bleedW, bleedH);
    page.setTrimBox(offsetPt, offsetPt, trimW, trimH);

    // Draw the CMYK artwork across the full bleed box
    page.drawImage(image, {
      x: cropMarginPt,
      y: cropMarginPt,
      width: bleedW,
      height: bleedH,
    });

    if (cropMarks) {
      const markLen = 12;
      const gap = 3;
      const left = offsetPt;
      const right = offsetPt + trimW;
      const bottom = offsetPt;
      const top = offsetPt + trimH;
      const regCmyk = cmyk(1, 1, 1, 1);

      const drawTick = (x1: number, y1: number, x2: number, y2: number) => {
        page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.5, color: regCmyk });
      };

      // Top-left & Top-right
      drawTick(left - gap - markLen, top, left - gap, top);
      drawTick(left, top + gap, left, top + gap + markLen);
      drawTick(right + gap, top, right + gap + markLen, top);
      drawTick(right, top + gap, right, top + gap + markLen);
      // Bottom-left & Bottom-right
      drawTick(left - gap - markLen, bottom, left - gap, bottom);
      drawTick(left, bottom - gap, left, bottom - gap - markLen);
      drawTick(right + gap, bottom, right + gap + markLen, bottom);
      drawTick(right, bottom - gap, right, bottom - gap - markLen);

      const slugFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
      page.drawText(
        `${safeTitle} | ${trimW}x${trimH}pt${dpi > 72 ? ` @ ${dpi} DPI` : ''}${bleed > 0 ? ` | ${bleed}pt Bleed` : ''} | ${resolved.id} CMYK | TAC ${maxTac}%`,
        {
          x: left,
          y: 5,
          size: 6,
          font: slugFont,
          color: cmyk(0, 0, 0, 0.85),
        }
      );
    }

    // 4. Serialize PDF to bytes
    const pdfBytes = await pdfDoc.save();
    const pdfBuffer = Buffer.from(pdfBytes);

    if (pdfBuffer.length > MAX_PDF_RESPONSE_BYTES) {
      return res.status(413).json({
        error: 'Print PDF exceeds serverless response limit; reduce DPI or dimensions.',
      });
    }

    // Send back the PDF as a binary response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="print-ready-cmyk.pdf"');
    res.setHeader('Content-Length', pdfBuffer.length);

    return res.status(200).send(pdfBuffer);
  } catch (error: any) {
    console.error('CMYK Conversion Error', error, {
      hasImageUrl: Boolean(req.body?.imageUrl),
      imageDataUrlLength: typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl.length : 0,
      profile: req.body?.profile,
      output: req.body?.output,
      bleed: req.body?.bleed,
      dpi: req.body?.dpi,
    });
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
