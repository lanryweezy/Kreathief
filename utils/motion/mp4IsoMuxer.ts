/**
 * Zero-Dependency Fast-Start ISO BMFF (.mp4) Muxer for WebCodecs H.264 (avc1) + AAC-LC (mp4a).
 * Produces standards-compliant `moov`-before-`mdat` MP4 binaries playable natively on
 * iPhone Photos, WhatsApp Status, Instagram Reels, TikTok, QuickTime, Safari, and Chrome.
 */

export interface Mp4EncodedSample {
  data: Uint8Array;
  durationUs: number;
  isKeyFrame: boolean;
}

export interface Mp4MuxVideoConfig {
  width: number;
  height: number;
  fps: number;
  avcC: Uint8Array; // Raw avcC payload from WebCodecs EncodedVideoChunkMetadata.decoderConfig.description
  samples: Mp4EncodedSample[];
}

export interface Mp4MuxAudioConfig {
  sampleRate: number;
  channelCount: number;
  audioSpecificConfig?: Uint8Array; // Raw ASC from WebCodecs AudioEncoder description (optional; auto-built if omitted)
  samples: Mp4EncodedSample[];
}

const SAMPLE_RATE_INDEX_MAP: Record<number, number> = {
  96000: 0,
  88200: 1,
  64000: 2,
  48000: 3,
  44100: 4,
  32000: 5,
  24000: 6,
  22050: 7,
  16000: 8,
  12000: 9,
  11025: 10,
  8000: 11,
};

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) {
    total += p.byteLength;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

function u16(val: number): Uint8Array {
  const buf = new Uint8Array(2);
  new DataView(buf.buffer).setUint16(0, val >>> 0, false);
  return buf;
}

function u32(val: number): Uint8Array {
  const buf = new Uint8Array(4);
  new DataView(buf.buffer).setUint32(0, val >>> 0, false);
  return buf;
}

function box(type: string, ...payloads: Uint8Array[]): Uint8Array {
  const body = concatBytes(payloads);
  const header = new Uint8Array(8);
  new DataView(header.buffer).setUint32(0, 8 + body.byteLength, false);
  header.set(asciiBytes(type.slice(0, 4)), 4);
  return concatBytes([header, body]);
}

function fullBox(type: string, version: number, flags: number, ...payloads: Uint8Array[]): Uint8Array {
  const vf = new Uint8Array(4);
  vf[0] = version & 0xff;
  vf[1] = (flags >> 16) & 0xff;
  vf[2] = (flags >> 8) & 0xff;
  vf[3] = flags & 0xff;
  return box(type, vf, ...payloads);
}

function buildAacAudioSpecificConfig(sampleRate: number, channelCount: number): Uint8Array {
  const srIdx = SAMPLE_RATE_INDEX_MAP[sampleRate] ?? 3; // default 48000
  const objectType = 2; // AAC-LC
  const ch = Math.max(1, Math.min(2, channelCount));
  const b0 = (objectType << 3) | ((srIdx >> 1) & 0x07);
  const b1 = ((srIdx & 0x01) << 7) | ((ch & 0x0f) << 3);
  return new Uint8Array([b0, b1]);
}

function buildEsdsBox(asc: Uint8Array): Uint8Array {
  const decSpecificInfo = concatBytes([new Uint8Array([0x05, asc.byteLength]), asc]);
  const decConfigPayload = concatBytes([
    new Uint8Array([
      0x40, // MPEG-4 Audio
      0x15, // streamType=5 (audio), upstream=0, reserved=1
      0x00,
      0x18,
      0x00, // bufferSizeDB
      0x00,
      0x01,
      0xf4,
      0x00, // maxBitrate (128000)
      0x00,
      0x01,
      0xf4,
      0x00, // avgBitrate (128000)
    ]),
    decSpecificInfo,
  ]);
  const decConfigDescr = concatBytes([new Uint8Array([0x04, decConfigPayload.byteLength]), decConfigPayload]);
  const slConfigDescr = new Uint8Array([0x06, 0x01, 0x02]);
  const esPayload = concatBytes([new Uint8Array([0x00, 0x02, 0x00]), decConfigDescr, slConfigDescr]);
  const esDescr = concatBytes([new Uint8Array([0x03, esPayload.byteLength]), esPayload]);
  return fullBox('esds', 0, 0, esDescr);
}

const IDENTITY_MATRIX = concatBytes([
  u32(0x00010000),
  u32(0),
  u32(0),
  u32(0),
  u32(0x00010000),
  u32(0),
  u32(0),
  u32(0),
  u32(0x40000000),
]);

function buildDinfBox(): Uint8Array {
  const urlBox = fullBox('url ', 0, 1); // self-contained flag
  const dref = fullBox('dref', 0, 0, u32(1), urlBox);
  return box('dinf', dref);
}

function buildSttsBox(durationsTicks: number[]): Uint8Array {
  const entries: Array<{ count: number; delta: number }> = [];
  for (const d of durationsTicks) {
    const safeD = Math.max(1, Math.round(d));
    const last = entries[entries.length - 1];
    if (last && last.delta === safeD) {
      last.count += 1;
    } else {
      entries.push({ count: 1, delta: safeD });
    }
  }
  const parts: Uint8Array[] = [u32(entries.length)];
  for (const e of entries) {
    parts.push(u32(e.count), u32(e.delta));
  }
  return fullBox('stts', 0, 0, ...parts);
}

function buildStssBox(samples: Mp4EncodedSample[]): Uint8Array {
  const keyIndices: number[] = [];
  for (let i = 0; i < samples.length; i++) {
    if (samples[i].isKeyFrame) {
      keyIndices.push(i + 1); // 1-based sample index
    }
  }
  if (keyIndices.length === 0 && samples.length > 0) {
    keyIndices.push(1);
  }
  const parts: Uint8Array[] = [u32(keyIndices.length)];
  for (const idx of keyIndices) {
    parts.push(u32(idx));
  }
  return fullBox('stss', 0, 0, ...parts);
}

function buildStszBox(samples: Mp4EncodedSample[]): Uint8Array {
  const parts: Uint8Array[] = [u32(0), u32(samples.length)];
  for (const s of samples) {
    parts.push(u32(s.data.byteLength));
  }
  return fullBox('stsz', 0, 0, ...parts);
}

function buildStscSingleChunkPerSample(): Uint8Array {
  // 1 sample per chunk -> exact 1:1 mapping into stco offsets
  return fullBox('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1));
}

function buildStcoBox(offsets: number[]): Uint8Array {
  const parts: Uint8Array[] = [u32(offsets.length)];
  for (const off of offsets) {
    parts.push(u32(off));
  }
  return fullBox('stco', 0, 0, ...parts);
}

function buildVideoTrak(
  video: Mp4MuxVideoConfig,
  movieTimescale: number,
  sampleOffsets: number[]
): { trak: Uint8Array; movieDurationTicks: number } {
  const trackTimescale = 90000;
  const durationsTicks = video.samples.map((s) =>
    Math.max(1, Math.round(((s.durationUs || Math.round(1_000_000 / video.fps)) * trackTimescale) / 1_000_000))
  );
  const trackDurationTicks = durationsTicks.reduce((a, b) => a + b, 0);
  const movieDurationTicks = Math.max(1, Math.round((trackDurationTicks * movieTimescale) / trackTimescale));

  const tkhd = fullBox(
    'tkhd',
    0,
    3, // track enabled + in movie
    u32(0), // creation_time
    u32(0), // modification_time
    u32(1), // track_ID
    u32(0), // reserved
    u32(movieDurationTicks),
    u32(0),
    u32(0),
    u16(0), // layer
    u16(0), // alternate_group
    u16(0), // volume
    u16(0), // reserved
    IDENTITY_MATRIX,
    u32(video.width << 16),
    u32(video.height << 16)
  );

  const mdhd = fullBox(
    'mdhd',
    0,
    0,
    u32(0),
    u32(0),
    u32(trackTimescale),
    u32(trackDurationTicks),
    u16(0x55c4), // 'und'
    u16(0)
  );

  const hdlr = fullBox(
    'hdlr',
    0,
    0,
    u32(0),
    asciiBytes('vide'),
    u32(0),
    u32(0),
    u32(0),
    asciiBytes('Kreathief VideoHandler\0')
  );

  const vmhd = fullBox('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0));

  const avcCBox = box('avcC', video.avcC);
  const compressorName = new Uint8Array(32);
  const avc1 = box(
    'avc1',
    new Uint8Array(6), // reserved
    u16(1), // data_reference_index
    u16(0),
    u16(0),
    u32(0),
    u32(0),
    u32(0),
    u16(video.width),
    u16(video.height),
    u32(0x00480000), // 72 dpi horiz
    u32(0x00480000), // 72 dpi vert
    u32(0),
    u16(1), // frame_count
    compressorName,
    u16(0x0018), // depth 24
    u16(0xffff), // pre_defined -1
    avcCBox
  );

  const stsd = fullBox('stsd', 0, 0, u32(1), avc1);
  const stbl = box(
    'stbl',
    stsd,
    buildSttsBox(durationsTicks),
    buildStssBox(video.samples),
    buildStscSingleChunkPerSample(),
    buildStszBox(video.samples),
    buildStcoBox(sampleOffsets)
  );

  const minf = box('minf', vmhd, buildDinfBox(), stbl);
  const mdia = box('mdia', mdhd, hdlr, minf);
  return { trak: box('trak', tkhd, mdia), movieDurationTicks };
}

function buildAudioTrak(
  audio: Mp4MuxAudioConfig,
  movieTimescale: number,
  sampleOffsets: number[]
): { trak: Uint8Array; movieDurationTicks: number } {
  const trackTimescale = Math.max(8000, audio.sampleRate || 48000);
  const durationsTicks = audio.samples.map((s) =>
    Math.max(
      1,
      Math.round(((s.durationUs || Math.round((1024 * 1_000_000) / trackTimescale)) * trackTimescale) / 1_000_000)
    )
  );
  const trackDurationTicks = durationsTicks.reduce((a, b) => a + b, 0);
  const movieDurationTicks = Math.max(1, Math.round((trackDurationTicks * movieTimescale) / trackTimescale));

  const tkhd = fullBox(
    'tkhd',
    0,
    3,
    u32(0),
    u32(0),
    u32(2), // track_ID
    u32(0),
    u32(movieDurationTicks),
    u32(0),
    u32(0),
    u16(0),
    u16(1), // alternate_group
    u16(0x0100), // volume 1.0 (8.8 fixed point)
    u16(0),
    IDENTITY_MATRIX,
    u32(0),
    u32(0)
  );

  const mdhd = fullBox('mdhd', 0, 0, u32(0), u32(0), u32(trackTimescale), u32(trackDurationTicks), u16(0x55c4), u16(0));

  const hdlr = fullBox(
    'hdlr',
    0,
    0,
    u32(0),
    asciiBytes('soun'),
    u32(0),
    u32(0),
    u32(0),
    asciiBytes('Kreathief SoundHandler\0')
  );

  const smhd = fullBox('smhd', 0, 0, u16(0), u16(0));
  const asc =
    audio.audioSpecificConfig && audio.audioSpecificConfig.byteLength >= 2
      ? audio.audioSpecificConfig
      : buildAacAudioSpecificConfig(trackTimescale, audio.channelCount || 2);

  const mp4a = box(
    'mp4a',
    new Uint8Array(6),
    u16(1), // data_reference_index
    u32(0),
    u32(0),
    u16(audio.channelCount || 2),
    u16(16), // sampleSize
    u16(0),
    u16(0),
    u32(trackTimescale << 16),
    buildEsdsBox(asc)
  );

  const stsd = fullBox('stsd', 0, 0, u32(1), mp4a);
  const stbl = box(
    'stbl',
    stsd,
    buildSttsBox(durationsTicks),
    buildStscSingleChunkPerSample(),
    buildStszBox(audio.samples),
    buildStcoBox(sampleOffsets)
  );

  const minf = box('minf', smhd, buildDinfBox(), stbl);
  const mdia = box('mdia', mdhd, hdlr, minf);
  return { trak: box('trak', tkhd, mdia), movieDurationTicks };
}

/**
 * Muxes encoded WebCodecs H.264 video chunks and optional AAC-LC audio chunks
 * into a fast-start (`ftyp` + `moov` + `mdat`) ISO BMFF `.mp4` Uint8Array.
 */
export function muxMp4FromWebCodecs(video: Mp4MuxVideoConfig, audio?: Mp4MuxAudioConfig | null): Uint8Array {
  const movieTimescale = 1000;
  const ftyp = box(
    'ftyp',
    asciiBytes('isom'),
    u32(512),
    asciiBytes('isom'),
    asciiBytes('iso2'),
    asciiBytes('avc1'),
    asciiBytes('mp41')
  );

  const hasAudio = Boolean(audio && audio.samples.length > 0);
  const videoRelOffsets: number[] = [];
  const audioRelOffsets: number[] = [];
  const mdatParts: Uint8Array[] = [];
  let cursor = 0;

  for (const s of video.samples) {
    videoRelOffsets.push(cursor);
    mdatParts.push(s.data);
    cursor += s.data.byteLength;
  }

  if (hasAudio && audio) {
    for (const s of audio.samples) {
      audioRelOffsets.push(cursor);
      mdatParts.push(s.data);
      cursor += s.data.byteLength;
    }
  }

  const buildMoovWithBase = (mdatPayloadStart: number): Uint8Array => {
    const vOffsets = videoRelOffsets.map((r) => mdatPayloadStart + r);
    const aOffsets = audioRelOffsets.map((r) => mdatPayloadStart + r);

    const vBuilt = buildVideoTrak(video, movieTimescale, vOffsets);
    const aBuilt = hasAudio && audio ? buildAudioTrak(audio, movieTimescale, aOffsets) : null;
    const totalMovieDur = Math.max(vBuilt.movieDurationTicks, aBuilt?.movieDurationTicks || 0);

    const mvhd = fullBox(
      'mvhd',
      0,
      0,
      u32(0),
      u32(0),
      u32(movieTimescale),
      u32(totalMovieDur),
      u32(0x00010000), // rate 1.0
      u16(0x0100), // volume 1.0
      u16(0),
      u32(0),
      u32(0),
      IDENTITY_MATRIX,
      new Uint8Array(24),
      u32(hasAudio ? 3 : 2) // next_track_ID
    );

    const children = aBuilt ? [mvhd, vBuilt.trak, aBuilt.trak] : [mvhd, vBuilt.trak];
    return box('moov', ...children);
  };

  // Pass 1: measure exact moov size (all stco offsets are fixed 32-bit uints)
  const dummyMoov = buildMoovWithBase(0);
  const mdatPayloadStart = ftyp.byteLength + dummyMoov.byteLength + 8;
  // Pass 2: finalize moov with exact byte offsets into mdat
  const finalMoov = buildMoovWithBase(mdatPayloadStart);
  const mdat = box('mdat', ...mdatParts);

  return concatBytes([ftyp, finalMoov, mdat]);
}
