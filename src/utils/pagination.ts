export type PageLink = number | 'gap-start' | 'gap-end';

/**
 * The page buttons to show: the first, the last and `reach` pages either side of the
 * current one. A long list always gets the same count, so buttons don't shift while paging.
 */
export function getPageLinks(currentPage: number, totalPages: number, reach: number): PageLink[] {
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const edgeCount = 2 * reach + 3;

  if (totalPages <= edgeCount + 2) return range(1, totalPages);
  if (currentPage <= reach + 3) return [...range(1, edgeCount), 'gap-end', totalPages];
  if (currentPage >= totalPages - reach - 2) {
    return [1, 'gap-start', ...range(totalPages - edgeCount + 1, totalPages)];
  }
  return [
    1,
    'gap-start',
    ...range(currentPage - reach, currentPage + reach),
    'gap-end',
    totalPages,
  ];
}
