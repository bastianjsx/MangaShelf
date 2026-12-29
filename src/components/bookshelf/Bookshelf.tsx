import { useState, useMemo, useRef, useLayoutEffect, useCallback } from 'react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragCancelEvent,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy } from '@dnd-kit/sortable';
import { getEventCoordinates } from '@dnd-kit/utilities';
import type { Book, ShelfDisplayMode, StatusFilter } from '../../types/book';
import { EmptyState } from '../EmptyState';
import {
  getBookOwnedVolumes,
  getBookReadVolumes,
  getSpineFormat,
  getVolumeStatus,
  SPINE_SLOT_WIDTH,
  TURNED_COVER_SLOTS,
} from '../../utils/spineUtils';
import { BookHoverLayer, type BookHoverLayerHandle } from './BookHoverCard';
import { BookshelfTier, type DropMarker, type ShelfItem } from './BookshelfTier';
import { CoverFace } from '../book/BookCover';
import { SpineFace } from '../book/BookSpine';
import { findNearestBookId, type BookSpot } from '../book/bookDrag';
import { useBookGlide } from '../../hooks/useBookGlide';
import { pickShelfDecoration } from '../../utils/shelfDecor';
import { getPageLinks } from '../../utils/pagination';

interface BookshelfProps {
  books: Book[];
  shelfMode?: ShelfDisplayMode;
  totalBooksCount: number;
  onClearFilter: () => void;
  onSelectBook?: (book: Book) => void;
  onReorderBooks?: (sourceBookId: string, targetBookId: string) => void;
  activeStatus?: StatusFilter;
}

const MAX_ROWS_PER_PAGE = 4;
const MIN_SHELVES = 2;
const NO_ITEMS: ShelfItem[] = [];

interface SpineDrag {
  itemKey: string;
  bookId: string;
  overBookId: string | null;
}

function getSpineSlots(item: ShelfItem): number {
  return item.kind === 'cover' ? TURNED_COVER_SLOTS : 1;
}

/** The book that follows the pointer. A single spine stands in for its whole series. */
function DragPreview({ item, book }: { item: ShelfItem; book: Book }) {
  const volumeCount = item.kind === 'spine' ? getBookOwnedVolumes(book).length : 1;
  const Face = item.kind === 'cover' ? CoverFace : SpineFace;
  const size = item.kind === 'cover' ? { width: 100, height: 150 } : getSpineFormat(book);

  return (
    <div
      aria-hidden="true"
      className="book-drag-preview"
      style={{ width: size.width, height: size.height }}
    >
      <Face book={book} volumeNumber={item.volumeNumber} titleIndex={item.titleIndex} />
      {volumeCount > 1 && <span className="book-drag-count">{volumeCount} vols</span>}
    </div>
  );
}

export function Bookshelf({
  books,
  shelfMode = 'full-cover',
  totalBooksCount,
  onClearFilter,
  onSelectBook,
  onReorderBooks,
  activeStatus,
}: BookshelfProps) {
  const [currentPage, setCurrentPage] = useState(1);
  // In spine view, the titles whose spines are each folded into a single cover.
  const [turnedBookIds, setTurnedBookIds] = useState<ReadonlySet<string>>(() => new Set());
  // The title just turned, so its page can be followed if it moves onto another one.
  const [bookIdToFollow, setBookIdToFollow] = useState<string | null>(null);
  const [prevFilterKey, setPrevFilterKey] = useState(() => `${shelfMode}-${activeStatus}-${books.length}`);

  const currentFilterKey = `${shelfMode}-${activeStatus}-${books.length}`;
  if (prevFilterKey !== currentFilterKey) {
    setPrevFilterKey(currentFilterKey);
    setCurrentPage(1);
  }

  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const hoverLayerRef = useRef<BookHoverLayerHandle>(null);

  // Runs before paint, so books are placed once at the real width and don't slide on load.
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleResize = () => {
      const rect = el.getBoundingClientRect();
      const nextWidth = Math.round(rect.width);
      if (nextWidth > 0) {
        setContainerWidth((prev) => (prev === nextWidth ? prev : nextWidth));
      }
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const usableWidth = useMemo(() => {
    if (containerWidth > 0) {
      const chromeWidth = containerWidth >= 768 ? 44 : 32;
      return Math.max(280, containerWidth - chromeWidth);
    }
    return 960;
  }, [containerWidth]);

  const maxCoversPerRow = useMemo(() => {
    return Math.max(1, Math.floor((usableWidth + 12) / 112));
  }, [usableWidth]);

  const spinesPerRow = Math.max(1, Math.floor(usableWidth / SPINE_SLOT_WIDTH));

  const fullRowCoverGap = useMemo(() => {
    if (maxCoversPerRow <= 1) return 14;
    const available = usableWidth - maxCoversPerRow * 100;
    return Math.max(12, Math.floor((available / (maxCoversPerRow - 1)) * 10) / 10);
  }, [usableWidth, maxCoversPerRow]);

  const allRows = useMemo(() => {
    const items: ShelfItem[] = [];

    for (let titleIndex = 0; titleIndex < books.length; titleIndex++) {
      const book = books[titleIndex];
      const allOwnedVolumes = getBookOwnedVolumes(book);
      const readSet = new Set(getBookReadVolumes(book));

      const lowestVol =
        allOwnedVolumes.length > 0
          ? allOwnedVolumes.includes(1)
            ? 1
            : (allOwnedVolumes[0] ?? 1)
          : 1;

      if (shelfMode === 'full-cover') {
        items.push({
          key: `cover-${book.id}-vol-${lowestVol}`,
          kind: 'cover',
          book,
          volumeNumber: lowestVol,
          titleIndex,
        });
      } else {
        const volumeNumbers =
          activeStatus && activeStatus !== 'all'
            ? allOwnedVolumes.filter((v) => getVolumeStatus(book, v, readSet) === activeStatus)
            : allOwnedVolumes;

        const isShown =
          volumeNumbers.length > 0 ||
          !activeStatus ||
          activeStatus === 'all' ||
          book.status === activeStatus;

        if (turnedBookIds.has(book.id) && isShown) {
          items.push({
            key: `spine-${book.id}-turned`,
            kind: 'cover',
            book,
            volumeNumber: lowestVol,
            titleIndex,
          });
          continue;
        }

        if (volumeNumbers.length === 0) {
          if (isShown) {
            items.push({
              key: `spine-${book.id}-vol-none`,
              kind: 'spine',
              book,
              volumeNumber: undefined,
              titleIndex,
            });
          }
          continue;
        }

        for (const v of volumeNumbers) {
          items.push({
            key: `spine-${book.id}-vol-${v}`,
            kind: 'spine',
            book,
            volumeNumber: v,
            titleIndex,
          });
        }
      }
    }

    const rows: ShelfItem[][] = [];
    let currentShelf: ShelfItem[] = [];
    let currentWidth = 0;

    for (const item of items) {
      const isCoverMode = shelfMode === 'full-cover';
      const baseWidth = isCoverMode ? 100 : getSpineSlots(item) * SPINE_SLOT_WIDTH;
      const minGap = isCoverMode && currentShelf.length > 0 ? 12 : 0;
      const additionalWidth = baseWidth + minGap;

      if (currentShelf.length > 0 && currentWidth + additionalWidth > usableWidth) {
        rows.push(currentShelf);
        currentShelf = [item];
        currentWidth = baseWidth;
      } else {
        currentShelf.push(item);
        currentWidth += additionalWidth;
      }
    }

    if (currentShelf.length > 0 || rows.length === 0) {
      rows.push(currentShelf);
    }

    return rows;
  }, [books, usableWidth, shelfMode, activeStatus, turnedBookIds]);

  if (bookIdToFollow !== null) {
    const rowIndex = allRows.findIndex((row) =>
      row.some((item) => item.book?.id === bookIdToFollow)
    );
    setBookIdToFollow(null);
    if (rowIndex >= 0) setCurrentPage(Math.floor(rowIndex / MAX_ROWS_PER_PAGE) + 1);
  }

  const totalPages = Math.max(1, Math.ceil(allRows.length / MAX_ROWS_PER_PAGE));
  if (currentPage > totalPages) {
    setCurrentPage(totalPages);
  }
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const currentTiers = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * MAX_ROWS_PER_PAGE;
    const pageRows = allRows.slice(startIndex, startIndex + MAX_ROWS_PER_PAGE);

    while (pageRows.length < MIN_SHELVES) {
      pageRows.push([]);
    }

    return pageRows;
  }, [allRows, safeCurrentPage]);

  const handlePageChange = useCallback((nextPage: number | ((prev: number) => number)) => {
    hoverLayerRef.current?.show(null);
    setCurrentPage(nextPage);
  }, []);

  const sensors = useSensors(
    // Not PointerSensor: it also claims touches, so the TouchSensor would never start.
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 4,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 150,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const sortableIds = useMemo(() => books.map((b) => b.id), [books]);

  const glideFromScreen = useBookGlide(
    containerRef,
    currentTiers,
    `${shelfMode}-${safeCurrentPage}-${containerWidth}`
  );

  // Spine view finds the drop target itself. With a drop zone on every spine, the whole
  // shelf would re-render each time the pointer crossed onto another book.
  const [spineDrag, setSpineDrag] = useState<SpineDrag | null>(null);
  const bookSpotsRef = useRef<BookSpot[]>([]);

  const findSpineTarget = useCallback(({ activatorEvent, delta }: DragMoveEvent) => {
    const start = getEventCoordinates(activatorEvent);
    // `delta` includes scrolling, so it matches the spots measured as the drag began.
    return start
      ? findNearestBookId(bookSpotsRef.current, start.x + delta.x, start.y + delta.y)
      : null;
  }, []);

  const handleDragStart = useCallback(
    ({ active }: DragStartEvent) => {
      hoverLayerRef.current?.show(null);
      if (shelfMode !== 'full-spine') return;
      bookSpotsRef.current = Array.from(
        containerRef.current?.querySelectorAll<HTMLElement>('[data-item-key]') ?? [],
        (el) => ({ bookId: el.dataset.bookId!, rect: el.getBoundingClientRect() })
      );
      setSpineDrag({
        itemKey: String(active.id),
        bookId: String(active.data.current?.bookId),
        overBookId: null,
      });
    },
    [shelfMode]
  );

  const handleDragMove = useCallback(
    (event: DragMoveEvent) => {
      if (shelfMode !== 'full-spine') return;
      const overBookId = findSpineTarget(event);
      setSpineDrag((prev) =>
        prev && prev.overBookId !== overBookId ? { ...prev, overBookId } : prev
      );
    },
    [shelfMode, findSpineTarget]
  );

  const settleBooks = useCallback(
    (activeId: string) => {
      glideFromScreen(activeId, document.querySelector('.book-drag-preview'));
      setSpineDrag(null);
    },
    [glideFromScreen]
  );

  const handleDragCancel = useCallback(
    ({ active }: DragCancelEvent) => settleBooks(String(active.id)),
    [settleBooks]
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      settleBooks(String(event.active.id));
      const sourceId = event.active.data.current?.bookId;
      const targetId =
        shelfMode === 'full-spine' ? findSpineTarget(event) : event.over?.data.current?.bookId;
      if (sourceId && targetId && sourceId !== targetId) {
        onReorderBooks?.(String(sourceId), String(targetId));
      }
    },
    [shelfMode, findSpineTarget, settleBooks, onReorderBooks]
  );

  const handleHoverBook = useCallback(
    (
      book: Book,
      volumeNumber: number | undefined,
      element: HTMLElement,
      titleIndex?: number
    ) => {
      hoverLayerRef.current?.show({
        book,
        volumeNumber,
        titleIndex,
        targetEl: element,
        shelfMode,
      });
    },
    [shelfMode]
  );

  const handleLeaveBook = useCallback(() => {
    hoverLayerRef.current?.show(null);
  }, []);

  const handleTurnBook = useCallback((bookId: string) => {
    hoverLayerRef.current?.show(null);
    setTurnedBookIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(bookId)) next.add(bookId);
      return next;
    });
    setBookIdToFollow(bookId);
  }, []);

  const handleSelectBookFromShelf = useCallback(
    (book: Book) => {
      hoverLayerRef.current?.show(null);
      onSelectBook?.(book);
    },
    [onSelectBook]
  );

  const draggedItem = spineDrag
    ? currentTiers.flat().find((item) => item.key === spineDrag.itemKey)
    : undefined;

  const dropMarker = useMemo((): DropMarker | null => {
    if (!spineDrag?.overBookId || spineDrag.overBookId === spineDrag.bookId) return null;
    const { bookId, overBookId } = spineDrag;
    const targetItems = currentTiers.flat().filter((item) => item.book?.id === overBookId);
    // Moving a title later puts it after the target, and moving it earlier puts it before.
    const isMovingLater =
      books.findIndex((b) => b.id === bookId) < books.findIndex((b) => b.id === overBookId);
    const markedItem = isMovingLater ? targetItems[targetItems.length - 1] : targetItems[0];
    return markedItem
      ? { itemKey: markedItem.key, edge: isMovingLater ? 'after' : 'before' }
      : null;
  }, [spineDrag, currentTiers, books]);

  const isEmpty = allRows.every((row) => row.length === 0);
  const isLibraryEmpty = totalBooksCount === 0;
  const isMeasured = containerWidth > 0;
  const lastTier = currentTiers[currentTiers.length - 1];
  const decoration = !isMeasured
    ? null
    : pickShelfDecoration(
        {
          shelfMode,
          itemCount:
            shelfMode === 'full-cover'
              ? lastTier.length
              : lastTier.reduce((slots, item) => slots + getSpineSlots(item), 0),
          usableWidth,
          itemsPerRow: shelfMode === 'full-cover' ? maxCoversPerRow : spinesPerRow,
          coverGap: fullRowCoverGap,
        },
        lastTier[0]?.key ?? ''
      );

  // Phones only have room for one page either side of the current one.
  const pageReach = containerWidth >= 560 ? 2 : 1;

  const shelves = currentTiers.map((shelfItems, tierIndex) => {
    const isLastTier = tierIndex === currentTiers.length - 1;
    const hasItem = (matches: (item: ShelfItem) => boolean) => shelfItems.some(matches);

    return (
      <BookshelfTier
        key={`tier-${safeCurrentPage}-${tierIndex}`}
        items={isMeasured ? shelfItems : NO_ITEMS}
        isLastTier={isLastTier}
        shelfMode={shelfMode}
        maxCoversPerRow={maxCoversPerRow}
        spinesPerRow={spinesPerRow}
        fullRowCoverGap={fullRowCoverGap}
        onSelectBook={handleSelectBookFromShelf}
        onHoverBook={handleHoverBook}
        onLeaveBook={handleLeaveBook}
        onTurnBook={handleTurnBook}
        canDrag={onReorderBooks !== undefined}
        draggedBookId={
          spineDrag && hasItem((item) => item.book?.id === spineDrag.bookId)
            ? spineDrag.bookId
            : undefined
        }
        dropMarker={
          dropMarker && hasItem((item) => item.key === dropMarker.itemKey) ? dropMarker : null
        }
        decoration={isLastTier ? decoration : null}
      >
        {isEmpty && tierIndex === 0 && (
          <EmptyState
            onClearFilter={isLibraryEmpty ? undefined : onClearFilter}
            activeStatus={activeStatus}
            isLibraryEmpty={isLibraryEmpty}
          />
        )}
      </BookshelfTier>
    );
  });

  return (
    <div ref={containerRef} className="relative z-0 flex flex-col w-full select-none">
      <div className="relative w-full recessed-bookcase-frame overflow-hidden rounded-[3px]">
        <div className="relative h-3.5 md:h-4 w-full wood-grain-horizontal shelf-top-board z-30">
          <div className="timber-grain-horizontal" />
        </div>

        <div className="relative flex w-full recessed-bookcase-interior">
          <div className="shrink-0 w-2 md:w-2.5 wood-grain-vertical border-r border-[#74421b]/40 z-25 relative shadow-[inset_-1px_0_3px_rgba(40,18,5,0.18)]">
            <div className="timber-grain-vertical" />
          </div>

          <div className="flex-1 flex flex-col min-w-0 relative">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragMove={handleDragMove}
              onDragCancel={handleDragCancel}
              onDragEnd={handleDragEnd}
            >
              {shelfMode === 'full-cover' ? (
                <SortableContext items={sortableIds} strategy={rectSortingStrategy}>
                  {shelves}
                </SortableContext>
              ) : (
                shelves
              )}

              {shelfMode === 'full-spine' && (
                <DragOverlay dropAnimation={null}>
                  {draggedItem?.book && <DragPreview item={draggedItem} book={draggedItem.book} />}
                </DragOverlay>
              )}
            </DndContext>
          </div>

          <div className="shrink-0 w-2 md:w-2.5 wood-grain-vertical border-l border-[#74421b]/40 z-25 relative shadow-[inset_1px_0_3px_rgba(40,18,5,0.18)]">
            <div className="timber-grain-vertical" />
          </div>
        </div>

        <div className="shelf-plank-baseboard w-full z-10">
          <div className="timber-grain-horizontal" />
        </div>
      </div>

      <BookHoverLayer
        ref={hoverLayerRef}
        books={books}
        shelfMode={shelfMode}
        isHidden={spineDrag !== null}
      />

      {totalPages > 1 && (
        <nav
          aria-label="Bookshelf pagination"
          className="flex items-center justify-end gap-1 sm:gap-1.5 mt-3 sm:px-1"
        >
          <button
            type="button"
            onClick={() => handlePageChange((p) => Math.max(1, p - 1))}
            disabled={safeCurrentPage === 1}
            className="inline-flex items-center gap-1 px-1 min-[375px]:px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-text-primary bg-pill-bg border border-pill-border hover:bg-pill-hover-bg disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer select-none"
            aria-label="Previous page"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <span className="hidden sm:inline">Prev</span>
          </button>

          <div className="flex items-center min-[375px]:gap-0.5 sm:gap-1">
            {getPageLinks(safeCurrentPage, totalPages, pageReach).map((pageNum) =>
              typeof pageNum === 'number' ? (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => handlePageChange(pageNum)}
                  aria-label={`Page ${pageNum}`}
                  aria-current={safeCurrentPage === pageNum ? 'page' : undefined}
                  className={`min-w-6 min-[375px]:min-w-7 h-7 sm:px-1 rounded-lg text-xs font-bold transition-all cursor-pointer select-none flex items-center justify-center ${
                    safeCurrentPage === pageNum
                      ? 'bg-plank-edge text-white shadow-xs'
                      : 'text-text-secondary hover:text-text-primary hover:bg-[#EBDDC8]'
                  }`}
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
            onClick={() => handlePageChange((p) => Math.min(totalPages, p + 1))}
            disabled={safeCurrentPage === totalPages}
            className="inline-flex items-center gap-1 px-1 min-[375px]:px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-text-primary bg-pill-bg border border-pill-border hover:bg-pill-hover-bg disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer select-none"
            aria-label="Next page"
          >
            <span className="hidden sm:inline">Next</span>
            <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
            </svg>
          </button>
        </nav>
      )}
    </div>
  );
}
