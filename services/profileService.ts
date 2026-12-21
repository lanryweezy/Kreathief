import { db as supabase } from '../lib/supabase/client';
import { log } from '../utils/log';
import type { Profile } from '../lib/supabase/types';
import type { CommunityTemplate } from './communityService';
import { communityService } from './communityService';

export interface UserProfile extends Profile {
  communityTemplates?: CommunityTemplate[];
}

export interface PersistedUserSettings {
  name?: string;
  role?: string;
  bio?: string;
  website?: string;
  location?: string;
  avatar?: string;
  socials?: {
    twitter?: string;
    github?: string;
    linkedin?: string;
  };
  preferences?: {
    theme?: string;
    autoSaveInterval?: number;
    defaultFormat?: string;
    snapToObjects?: boolean;
    highDpiRendering?: boolean;
  };
}

export function normalizeExportFormatPreference(format?: string | null): string {
  if (!format) {
    return 'png';
  }
  const lower = String(format).trim().toLowerCase();
  if (lower === 'jpg') {
    return 'jpeg';
  }
  return ['png', 'jpeg', 'webp', 'svg', 'pdf', 'psd', 'mp4', 'webm'].includes(lower) ? lower : 'png';
}

export function isGuestAccount(user?: { id?: string; isGuest?: boolean } | null): boolean {
  if (!user || !user.id) {
    return true;
  }
  if (user.isGuest === true) {
    return true;
  }
  return user.id === 'guest' || user.id === 'local-guest' || user.id.startsWith('guest_');
}

export function getProfilePrefsStorageKey(userId: string): string {
  return `kreathief_profile_prefs_${userId}`;
}

export function loadPersistedUserSettings(userId?: string | null): PersistedUserSettings | null {
  if (!userId || typeof localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = localStorage.getItem(getProfilePrefsStorageKey(userId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as PersistedUserSettings;
    if (parsed?.preferences?.defaultFormat) {
      parsed.preferences.defaultFormat = normalizeExportFormatPreference(parsed.preferences.defaultFormat);
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePersistedUserSettings(userId: string, settings: PersistedUserSettings): void {
  if (!userId || typeof localStorage === 'undefined') {
    return;
  }
  try {
    const normalized: PersistedUserSettings = {
      ...settings,
      preferences: settings.preferences
        ? {
            ...settings.preferences,
            defaultFormat: normalizeExportFormatPreference(settings.preferences.defaultFormat),
          }
        : undefined,
    };
    localStorage.setItem(getProfilePrefsStorageKey(userId), JSON.stringify(normalized));
    if (normalized.preferences?.defaultFormat) {
      localStorage.setItem('kreathief_export_format', normalized.preferences.defaultFormat);
    }
  } catch {
    // Ignore localStorage quota or private-mode errors
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const profileService = {
  async getProfile(userId: string): Promise<Profile | null> {
    if (!userId || !UUID_RE.test(userId) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return null;
    }
    try {
      const { data, error } = await (supabase as any).from('profiles').select('*').eq('id', userId).single();

      if (error) {
        throw error;
      }
      return data;
    } catch (error) {
      log.error('[ProfileService] Fetch failed', error);
      return null;
    }
  },

  async getPublicProfile(userId: string): Promise<UserProfile | null> {
    try {
      const profile = await this.getProfile(userId);
      if (!profile) {
        return null;
      }

      const templates = await communityService.getTemplatesByUser(userId);

      return {
        ...profile,
        communityTemplates: templates,
      };
    } catch (error) {
      log.error('[ProfileService] Public profile fetch failed', error);
      return null;
    }
  },

  async updateProfile(
    userId: string,
    updates: {
      name?: string;
      bio?: string;
      website?: string;
      location?: string;
      avatar_url?: string;
      role?: string;
      socials?: Record<string, string>;
      preferences?: Record<string, any>;
    }
  ): Promise<boolean> {
    try {
      const payload = { ...updates, updated_at: new Date().toISOString() };
      const { error } = await (supabase as any).from('profiles').update(payload).eq('id', userId);

      if (error) {
        // Retry with core profile columns if extended JSONB/role columns are not present in this DB
        const coreUpdates: Record<string, any> = { updated_at: new Date().toISOString() };
        if (updates.name !== undefined) {
          coreUpdates.name = updates.name;
        }
        if (updates.bio !== undefined) {
          coreUpdates.bio = updates.bio;
        }
        if (updates.website !== undefined) {
          coreUpdates.website = updates.website;
        }
        if (updates.location !== undefined) {
          coreUpdates.location = updates.location;
        }
        if (updates.avatar_url !== undefined) {
          coreUpdates.avatar_url = updates.avatar_url;
        }
        const retry = await (supabase as any).from('profiles').update(coreUpdates).eq('id', userId);
        if (retry.error) {
          throw retry.error;
        }
      }
      return true;
    } catch (error) {
      log.error('[ProfileService] Update failed', error);
      return false;
    }
  },

  async searchProfiles(query: string, limit: number = 20): Promise<Profile[]> {
    try {
      const safeQuery = query.replace(/[",]/g, '');
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('is_public', true)
        .or(`name.ilike.%${safeQuery}%`)
        .limit(limit);

      if (error) {
        throw error;
      }
      return data || [];
    } catch (error) {
      log.error('[ProfileService] Search failed', error);
      return [];
    }
  },

  async getPublicProjects(userId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('id, name, thumbnail_url, created_at, tags, is_public')
        .eq('user_id', userId)
        .eq('is_public', true)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }
      return data || [];
    } catch (error) {
      log.error('[ProfileService] Public projects fetch failed', error);
      return [];
    }
  },
};
