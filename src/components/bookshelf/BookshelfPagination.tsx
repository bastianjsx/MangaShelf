import { getPageLinks } from '../../utils/pagination';

interface BookshelfPaginationProps {
  currentPage: number;
  totalPages: number;
  /** How many pages to show either side of the current one. */
  reach: number;
  /** The page about to open because a dragged book is held over it. */
  turningToPage?: number;
  onSelectPage: (page: number) => void;
}

const STEP_CLASS =
  'inline-flex items-center gap-1 px-1 min-[375px]:px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-text-primary bg-pill-bg border border-pill-border hover:bg-pill-hover-bg disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer select-none';

export function BookshelfPagination({
  currentPage,
  totalPages,
  reach,
  turningToPage,
  onSelectPage,
}: BookshelfPaginationProps) {
  const getTurningClass = (page: number) => (page === turningToPage ? 'page-turning' : '');

  return (
    <nav
      aria-label="Bookshelf pagination"
      className="flex items-center justify-end gap-1 sm:gap-1.5 mt-3 sm:px-1"
    >
      <button
        type="button"
        onClick={() => onSelectPage(Math.max(1, currentPage - 1))}
        disabled={currentPage === 1}
        className={`${STEP_CLASS} ${getTurningClass(currentPage - 1)}`}
        data-page-turn="prev"
        aria-label="Previous page"
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
        <span className="hidden sm:inline">Prev</span>
      </button>

      <div className="flex items-center min-[375px]:gap-0.5 sm:gap-1">
        {getPageLinks(currentPage, totalPages, reach).map((pageNum) =>
          typeof pageNum === 'number' ? (
            <button
              key={pageNum}
              type="button"
              onClick={() => onSelectPage(pageNum)}
              data-page-turn={pageNum}
              aria-label={`Page ${pageNum}`}
              aria-current={currentPage === pageNum ? 'page' : undefined}
              className={`min-w-6 min-[375px]:min-w-7 h-7 sm:px-1 rounded-lg text-xs font-bold transition-all cursor-pointer select-none flex items-center justify-center ${
                currentPage === pageNum
                  ? 'bg-plank-edge text-white shadow-xs'
                  : 'text-text-secondary hover:text-text-primary hover:bg-[#EBDDC8]'
              } ${getTurningClass(pageNum)}`}
            >
              {pageNum}
            </button>
          ) : (
            <span
              key={pageNum}
              aria-hidden="true"
              className="w-6 min-[375px]:w-7 text-center text-xs font-bold text-text-secondary select-none"
            >
              …
            </span>
          )
        )}
      </div>

      <button
        type="button"
        onClick={() => onSelectPage(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage === totalPages}
        className={`${STEP_CLASS} ${getTurningClass(currentPage + 1)}`}
        data-page-turn="next"
        aria-label="Next page"
      >
        <span className="hidden sm:inline">Next</span>
        <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
        </svg>
      </button>
    </nav>
  );
}
