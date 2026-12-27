import { describe, it, expect, beforeEach } from 'vitest';
import { registerSearchProvider, searchAllProviders, clearSearchCache } from '../../services/assetSearch';

describe('searchAllProviders deduplication', () => {
  beforeEach(() => {
    clearSearchCache();
  });

  it('deduplicates identical fallback photo URLs returned by multiple providers', async () => {
    const sharedPhoto = {
      id: 'shared-1',
      url: 'https://images.unsplash.com/photo-dedupe-test?w=1200',
      thumbnail: 'https://images.unsplash.com/photo-dedupe-test?w=400',
      alt: 'Duplicate Landscape',
      author: 'Creator A',
      provider: 'test-a',
    };
    const uniquePhoto = {
      id: 'unique-1',
      url: 'https://images.unsplash.com/photo-unique-test?w=1200',
      thumbnail: 'https://images.unsplash.com/photo-unique-test?w=400',
      alt: 'Unique Photo',
      author: 'Creator B',
      provider: 'test-b',
    };

    registerSearchProvider({
      id: 'dedupe_test_a',
      search: async () => [sharedPhoto],
    });
    registerSearchProvider({
      id: 'dedupe_test_b',
      search: async () => [{ ...sharedPhoto, id: 'shared-2', provider: 'test-b' }, uniquePhoto],
    });

    const merged = await searchAllProviders('dedupe_query_unique_xyz');
    const matchingShared = merged.filter((p) => p.url === sharedPhoto.url);
    const matchingUnique = merged.filter((p) => p.url === uniquePhoto.url);

    expect(matchingShared).toHaveLength(1);
    expect(matchingUnique).toHaveLength(1);
  });
});
