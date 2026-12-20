import { describe, it, expect } from 'vitest';
import { muxMp4FromWebCodecs } from '../../../utils/motion/mp4IsoMuxer';
import { getPresetArtboardMotion, virtualCameraToArtboardCamera } from '../../../services/aiMotionDirector';

function readFourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

function readU32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, false);
}

describe('Fast-Start ISO BMFF MP4 Muxer (WebCodecs H.264 + AAC)', () => {
  it('writes valid ftyp -> moov -> mdat fast-start MP4 with H.264 video and AAC audio tracks', () => {
    const fakeAvcC = new Uint8Array([0x01, 0x64, 0x00, 0x28, 0xff, 0xe1, 0x00, 0x04, 0x67, 0x64, 0x00, 0x28]);
    const videoFrame0 = new Uint8Array([0x00, 0x00, 0x00, 0x04, 0x65, 0x88, 0x84, 0x21]);
    const videoFrame1 = new Uint8Array([0x00, 0x00, 0x00, 0x04, 0x41, 0x9a, 0x01, 0x02]);
    const audioFrame0 = new Uint8Array([0x21, 0x10, 0x04, 0x60, 0x8c, 0x1c]);

    const mp4 = muxMp4FromWebCodecs(
      {
        width: 1080,
        height: 1080,
        fps: 30,
        avcC: fakeAvcC,
        samples: [
          { data: videoFrame0, durationUs: 33333, isKeyFrame: true },
          { data: videoFrame1, durationUs: 33333, isKeyFrame: false },
        ],
      },
      {
        sampleRate: 48000,
        channelCount: 2,
        samples: [{ data: audioFrame0, durationUs: 21333, isKeyFrame: true }],
      }
    );

    // Top-level ISO box walk: ftyp -> moov -> mdat (fast-start order)
    const ftypSize = readU32(mp4, 0);
    expect(readFourCC(mp4, 4)).toBe('ftyp');
    expect(readFourCC(mp4, 8)).toBe('isom');

    const moovSize = readU32(mp4, ftypSize);
    expect(readFourCC(mp4, ftypSize + 4)).toBe('moov');

    const mdatOffset = ftypSize + moovSize;
    const mdatSize = readU32(mp4, mdatOffset);
    expect(readFourCC(mp4, mdatOffset + 4)).toBe('mdat');
    expect(mdatOffset + mdatSize).toBe(mp4.byteLength);

    // Verify concatenated video + audio payloads sit verbatim inside mdat
    const payloadStart = mdatOffset + 8;
    expect(Array.from(mp4.slice(payloadStart, payloadStart + videoFrame0.length))).toEqual(Array.from(videoFrame0));
    expect(
      Array.from(mp4.slice(payloadStart + videoFrame0.length, payloadStart + videoFrame0.length + videoFrame1.length))
    ).toEqual(Array.from(videoFrame1));
    expect(
      Array.from(
        mp4.slice(
          payloadStart + videoFrame0.length + videoFrame1.length,
          payloadStart + videoFrame0.length + videoFrame1.length + audioFrame0.length
        )
      )
    ).toEqual(Array.from(audioFrame0));

    // Confirm both video (avc1/avcC) and audio (mp4a/esds) atoms exist inside moov
    const moovAscii = Array.from(mp4.slice(ftypSize, mdatOffset))
      .map((b) => String.fromCharCode(b))
      .join('');
    expect(moovAscii).toContain('avc1');
    expect(moovAscii).toContain('avcC');
    expect(moovAscii).toContain('mp4a');
    expect(moovAscii).toContain('esds');
  });

  it('wires AI Motion Director VirtualCamera presets onto deterministic artboard camera & FX settings', () => {
    expect(virtualCameraToArtboardCamera({ type: 'dolly-zoom', intensity: 1.2 })).toEqual({
      camera: 'dolly-push',
      cameraIntensity: 1.2,
    });
    expect(virtualCameraToArtboardCamera({ type: 'pan-right', intensity: 0.9 })).toEqual({
      camera: 'ken-burns',
      cameraIntensity: 0.9,
    });
    expect(virtualCameraToArtboardCamera({ type: 'shaky-cam', intensity: 1.0 })).toEqual({
      camera: 'handheld',
      cameraIntensity: 1.0,
    });

    const concert = getPresetArtboardMotion('concert_hype', 128);
    expect(concert.camera).toBe('beat-punch');
    expect(concert.overlay).toBe('laser-sweep');
    expect(concert.bpm).toBe(128);

    const luxury = getPresetArtboardMotion('luxury', 100);
    expect(luxury.camera).toBe('ken-burns');
    expect(luxury.overlay).toBe('gold-dust');

    const cleared = getPresetArtboardMotion('none');
    expect(cleared.camera).toBe('static');
    expect(cleared.overlay).toBe('none');
  });
});
