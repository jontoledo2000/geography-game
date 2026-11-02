export interface PinnedSource {
  readonly name: string;
  readonly version: string;
  readonly url: string;
  /** SHA-256 of the downloaded file. Empty string = not pinned yet (fetch prints it). */
  readonly sha256: string;
  readonly cacheFile: string;
  readonly license: string;
}

export const naturalEarthCountries10m: PinnedSource = {
  name: 'Natural Earth — Admin 0 Countries 1:10m',
  version: 'v5.1.2',
  url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_countries.geojson',
  sha256: '239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255',
  cacheFile: 'ne_10m_admin_0_countries.v5.1.2.geojson',
  license: 'Public domain (https://www.naturalearthdata.com/about/terms-of-use/)',
};

/** Flags: files fetched one by one from an immutable commit (no package, no dependency). */
export const regionFlags = {
  name: 'region-flags',
  repository: 'https://github.com/fonttools/region-flags',
  commit: 'c7f54514b5094f124e53c5e58c776c857f757a04',
  baseUrl:
    'https://raw.githubusercontent.com/fonttools/region-flags/c7f54514b5094f124e53c5e58c776c857f757a04',
  license:
    'Public domain or exempt from copyright (flags from Wikipedia/Wikimedia Commons, checked by the region-flags maintainers; see COPYING)',
} as const;

export const naturalEarthPopulatedPlaces10m: PinnedSource = {
  name: 'Natural Earth — Populated Places 1:10m',
  version: 'v5.1.2',
  url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_populated_places.geojson',
  sha256: '9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b',
  cacheFile: 'ne_10m_populated_places.v5.1.2.geojson',
  license: 'Public domain (https://www.naturalearthdata.com/about/terms-of-use/)',
};
