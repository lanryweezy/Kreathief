declare module 'lcms-wasm' {
  export const LCMS_VERSION: number;
  export const TYPE_RGB_8: number;
  export const TYPE_CMYK_8: number;
  export const TYPE_Lab_16: number;

  export const INTENT_PERCEPTUAL: number;
  export const INTENT_RELATIVE_COLORIMETRIC: number;
  export const INTENT_SATURATION: number;
  export const INTENT_ABSOLUTE_COLORIMETRIC: number;

  export const cmsFLAGS_SOFTPROOFING: number;
  export const cmsFLAGS_BLACKPOINTCOMPENSATION: number;
  export const cmsFLAGS_GAMUTCHECK: number;

  export const cmsInfoDescription: number;

  export interface LcmsModule {
    cmsCreate_sRGBProfile(): number;
    cmsCreateLab4Profile(whitePoint: number | null): number;
    cmsOpenProfileFromMem(data: Uint8Array, size: number): number;
    cmsCloseProfile(profileHandle: number): void;
    cmsGetProfileInfoASCII(profileHandle: number, info: number, languageCode: string, countryCode: string): string;
    cmsGetColorSpaceASCII(profileHandle: number): string | null;
    cmsCreateTransform(
      inputProfile: number,
      inputFormat: number,
      outputProfile: number,
      outputFormat: number,
      intent: number,
      flags: number
    ): number;
    cmsCreateProofingTransform(
      inputProfile: number,
      inputFormat: number,
      outputProfile: number,
      outputFormat: number,
      proofingProfile: number,
      intent: number,
      proofingIntent: number,
      flags: number
    ): number;
    cmsDoTransform(transformHandle: number, input: Uint8Array, pixelCount: number): Uint8Array | Uint16Array;
    cmsDeleteTransform(transformHandle: number): void;
  }

  export function instantiate(options?: { locateFile?: (path: string) => string }): Promise<LcmsModule>;
}

declare module 'lcms-wasm/dist/lcms.wasm?url' {
  const wasmUrl: string;
  export default wasmUrl;
}
