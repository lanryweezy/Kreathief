import type { Layer } from '../../../types';
import type { ColorProfile, PrintPDFExportResult } from '../../../services/exportService';

export type ExportFormatType =
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'svg'
  | 'pdf'
  | 'psd'
  | 'mp4'
  | 'webm'
  | 'lottie'
  | 'html-embed';

export interface ExportPrintOptions {
  colorProfile: ColorProfile;
  bleed: number;
  cropMarks: boolean;
  targetDPI?: number;
  isPro?: boolean;
  onResult?: (result: PrintPDFExportResult) => void;
}

export interface ExportModalProps {
  onClose: () => void;
  onExport: (
    format: 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'psd',
    quality: number,
    size?: { width: number; height: number },
    transparentBg?: boolean,
    customFilename?: string,
    overrideLayers?: Layer[],
    printOptions?: ExportPrintOptions
  ) => Promise<void>;
  onGetPngBlob?: () => Promise<Blob | null>;
  currentSize: { width: number; height: number; name: string };
}

export interface ExportPresetItem {
  id: string;
  name: string;
  width: number;
  height: number;
}

export const EXPORT_PRESETS: ExportPresetItem[] = [
  { id: 'current', name: 'Current', width: 0, height: 0 },
  { id: 'ig_post', name: 'Instagram Post', width: 1080, height: 1080 },
  { id: 'ig_story', name: 'Instagram Story', width: 1080, height: 1920 },
  { id: 'fb_cover', name: 'Facebook Cover', width: 820, height: 312 },
  { id: 'twitter_header', name: 'Twitter Header', width: 1500, height: 500 },
  { id: 'hd_video', name: 'HD Video (1080p)', width: 1920, height: 1080 },
  { id: '4k_wallpaper', name: '4K Ultra HD', width: 3840, height: 2160 },
];
