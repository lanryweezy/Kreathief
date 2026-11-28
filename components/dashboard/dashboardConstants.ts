import type { CanvasSize } from '../../types';

export interface DashboardFormatOption {
  label: string;
  ratio: string;
  size: CanvasSize;
}

export const DASHBOARD_FORMAT_OPTIONS: DashboardFormatOption[] = [
  { label: 'Instagram Post', ratio: '1:1', size: { width: 1080, height: 1080, name: 'Instagram Post' } },
  { label: 'Story / Reel', ratio: '9:16', size: { width: 1080, height: 1920, name: 'Story / Reel' } },
  { label: 'YouTube Thumbnail', ratio: '16:9', size: { width: 1280, height: 720, name: 'YouTube Thumbnail' } },
  { label: 'Facebook Post', ratio: '1.91:1', size: { width: 1200, height: 630, name: 'Facebook Post' } },
  { label: 'Logo', ratio: '1:1', size: { width: 1080, height: 1080, name: 'Logo' } },
  { label: 'Presentation', ratio: '16:9', size: { width: 1920, height: 1080, name: 'Presentation' } },
];

export const DASHBOARD_STYLE_SUGGESTIONS = ['Art Deco', 'Minimalism', 'Brutalism', 'Y2K', 'Kawaii', 'Synthwave'];
