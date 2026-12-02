import { describe, it, expect } from 'vitest';
import { parseSmartSurfaceDetectionResponse } from './mockupSceneDirector';

const VALID_PAYLOAD = {
  surfaceName: 'Heavyweight Cotton Hoodie',
  substrateType: 'fabric',
  recommendedFinish: 'screen_print',
  lightingDirection: 'top-left',
  placement: { top: 24, left: 30, width: 40, rotate: -3, skewX: 2, skewY: -1 },
  normalizedCorners: {
    topLeft: { x: 0.3, y: 0.24 },
    topRight: { x: 0.7, y: 0.23 },
    bottomLeft: { x: 0.31, y: 0.68 },
    bottomRight: { x: 0.69, y: 0.67 },
  },
};

describe('parseSmartSurfaceDetectionResponse', () => {
  it('preserves valid happy-path vision output unchanged', () => {
    const parsed = parseSmartSurfaceDetectionResponse(JSON.stringify(VALID_PAYLOAD));
    expect(parsed).toEqual(VALID_PAYLOAD);
  });

  it('strips markdown json fences before parsing', () => {
    const fenced = '```json\n' + JSON.stringify(VALID_PAYLOAD) + '\n```';
    const parsed = parseSmartSurfaceDetectionResponse(fenced);
    expect(parsed).toEqual(VALID_PAYLOAD);
  });

  it('rejects partial corners or pixel-space coordinates outside [0, 1]', () => {
    const missingCorner = {
      ...VALID_PAYLOAD,
      normalizedCorners: {
        topLeft: { x: 0.3, y: 0.24 },
        bottomLeft: { x: 0.31, y: 0.68 },
        bottomRight: { x: 0.69, y: 0.67 },
      },
    };
    expect(parseSmartSurfaceDetectionResponse(JSON.stringify(missingCorner))).toBeNull();

    const pixelSpace = {
      ...VALID_PAYLOAD,
      normalizedCorners: {
        ...VALID_PAYLOAD.normalizedCorners,
        topRight: { x: 420, y: 120 },
      },
    };
    expect(parseSmartSurfaceDetectionResponse(JSON.stringify(pixelSpace))).toBeNull();

    const nanCoord = {
      ...VALID_PAYLOAD,
      normalizedCorners: {
        ...VALID_PAYLOAD.normalizedCorners,
        bottomLeft: { x: null, y: 0.68 },
      },
    };
    expect(parseSmartSurfaceDetectionResponse(JSON.stringify(nanCoord))).toBeNull();
  });

  it('clamps out-of-range placement fields and normalizes hallucinated enums', () => {
    const noisy = {
      surfaceName: '   ',
      substrateType: 'titanium_hull',
      recommendedFinish: 'hologram',
      lightingDirection: 'sideways',
      placement: { top: -15, left: 120, width: 4, rotate: 90, skewX: -60, skewY: 50 },
      normalizedCorners: VALID_PAYLOAD.normalizedCorners,
    };
    const parsed = parseSmartSurfaceDetectionResponse(JSON.stringify(noisy));
    expect(parsed).not.toBeNull();
    expect(parsed?.surfaceName).toBe('Custom Product Surface');
    expect(parsed?.substrateType).toBe('fabric');
    expect(parsed?.recommendedFinish).toBe('dtg');
    expect(parsed?.lightingDirection).toBe('center');
    expect(parsed?.placement).toEqual({
      top: 0,
      left: 80,
      width: 10,
      rotate: 45,
      skewX: -30,
      skewY: 30,
    });
  });

  it('returns null safely on empty strings, refusals, or truncated JSON', () => {
    expect(parseSmartSurfaceDetectionResponse('')).toBeNull();
    expect(parseSmartSurfaceDetectionResponse("I'm sorry, I cannot analyze that image.")).toBeNull();
    expect(parseSmartSurfaceDetectionResponse('{"surfaceName": "Mug", "placement": {')).toBeNull();
  });
});
