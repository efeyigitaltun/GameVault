import type { CatalogFilters, SortOrder } from '../types/catalog';

export function readFilters(params: URLSearchParams): CatalogFilters {
  const sort = params.get('sirala');
  return {
    query: (params.get('ara') ?? '').slice(0, 100),
    genre: (params.get('tur') ?? '').slice(0, 64),
    platform: (params.get('platform') ?? '').slice(0, 64),
    sort: (['popular', 'rating', 'name'].includes(sort ?? '') ? sort : 'popular') as SortOrder,
  };
}
