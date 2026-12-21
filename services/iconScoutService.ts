import { log } from '../utils/log';
import { authFetch } from '../utils/authFetch';

export type IconScoutAssetType = 'icon' | 'illustration' | '3d' | 'lottie';

export interface IconScoutAsset {
  id: number;
  uuid: string;
  name: string;
  type: IconScoutAssetType;
  previewUrl: string;
  downloadUrl?: string;
  author: string;
}

export const iconScoutService = {
  async search(query: string, type: IconScoutAssetType = 'icon', page: number = 1): Promise<IconScoutAsset[]> {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
      const url = new URL('/api/iconscout', origin);
      url.searchParams.append('action', 'search');
      url.searchParams.append('query', query);
      url.searchParams.append('product_type', type === '3d' ? '3d-asset' : type);
      url.searchParams.append('page', page.toString());

      const response = await authFetch(url.toString(), {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status >= 500 || response.status === 401 || response.status === 403) {
          log.debug?.('[IconScoutService] Provider unavailable, skipping', { status: response.status, query, type });
          return [];
        }
        throw new Error(`IconScout API error: ${response.statusText}`);
      }

      const data = await response.json();
      const items = data.items?.data || data.data || [];

      return items.map((item: any) => ({
        id: item.id,
        uuid: item.uuid || String(item.id),
        name: item.name || 'IconScout Asset',
        type: type,
        previewUrl: item.urls?.thumb || item.urls?.preview || item.urls?.png_512 || '',
        downloadUrl: item.urls?.download,
        author: item.user?.name || 'IconScout',
      }));
    } catch (error) {
      log.error('[IconScoutService] Search failed', error, { query, type });
      return [];
    }
  },

  async getAssetDetails(uuid: string): Promise<any | null> {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
      const url = new URL('/api/iconscout', origin);
      url.searchParams.append('action', 'details');
      url.searchParams.append('uuid', uuid);

      const response = await authFetch(url.toString(), {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch asset details');
      }
      return await response.json();
    } catch (error) {
      log.error('[IconScoutService] Details fetch failed', error, { uuid });
      return null;
    }
  },
};
