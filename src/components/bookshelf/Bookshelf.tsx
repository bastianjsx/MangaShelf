import { useState, useMemo, useRef, useEffect, useLayoutEffect, useCallback, type CSSProperties } from 'react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, type SortingStrategy } from '@dnd-kit/sortable';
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
import { getShelfBooks, useBookGlide } from '../../hooks/useBookGlide';
import { pickShelfDecoration } from '../../utils/shelfDecor';
import { BookshelfPagination } from './BookshelfPagination';
import { useDragPageTurn, type Point } from '../../hooks/useDragPageTurn';

interface BookshelfProps {
  books: Book[];
  shelfMode?: ShelfDisplayMode;
  totalBooksCount: number;
  onClearFilter: () => void;
  onLoadDemo?: () => void;
  onSelectBook?: (book: Book) => void;
  onReorderBooks?: (sourceBookId: string, targetBookId: string) => void;
  activeStatus?: StatusFilter;
}

const MAX_ROWS_PER_PAGE = 4;
const MIN_SHELVES = 2;
const NO_ITEMS: ShelfItem[] = [];
/** Only up and down: holding a book at the side turns the page instead. */
const AUTO_SCROLL = { threshold: { x: 0, y: 0.2 } };

interface BookDrag {
  item: ShelfItem;
  bookId: string;
  /** Where the drag began. That row stays mounted, as removing it would end a touch drag. */
  origin: { page: number; tierIndex: number; top: number };
  overBookId: string | null;
}

/** Off its own page, a dragged cover has a line mark its place, as spines always do. */
const keepInPlace: SortingStrategy = () => null;

function getSpineSlots(item: ShelfItem): number {
  return item.kind === 'cover' ? TURNED_COVER_SLOTS : 1;
}

/** The book that follows the pointer. A single spine stands in for its whole series. */
function DragPreview({
  item,
  book,
  showsMarker,
}: {
  item: ShelfItem;
  book: Book;
  showsMarker: boolean;
}) {
  const volumeCount = item.kind === 'spine' ? getBookOwnedVolumes(book).length : 1;
  const Face = item.kind === 'cover' ? CoverFace : SpineFace;
  const size = item.kind === 'cover' ? { width: 100, height: 150 } : getSpineFormat(book);

  return (
    <div
      aria-hidden="true"
      className={`book-drag-preview ${
        // Smaller, so the line marking its place shows beside it.
        item.kind === 'cover' && showsMarker ? 'scale-80' : ''
      }`}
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
  onLoadDemo,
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

  const handlePageChange = useCallback((nextPage: number) => {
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

  const [bookDrag, setBookDrag] = useState<BookDrag | null>(null);
  const isAwayFromOrigin = bookDrag !== null && bookDrag.origin.page !== safeCurrentPage;

  // Spine view finds the drop target itself. With a drop zone on every spine, the whole
  // shelf would re-render each time the pointer crossed onto another book. Cover view does
  // the same once the page has turned.
  const findsOwnTarget = shelfMode === 'full-spine' || isAwayFromOrigin;
  const bookSpotsRef = useRef<BookSpot[]>([]);
  const dragPointRef = useRef<Point | null>(null);

  const { hint: pageTurnHint, trackPageTurn, stopPageTurn } = useDragPageTurn({
    containerRef,
    currentPage: safeCurrentPage,
    totalPages,
    onTurnPage: handlePageChange,
  });

  // Spots are kept relative to the shelf, so scrolling during a drag doesn't shift them.
  const measureBookSpots = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const origin = container.getBoundingClientRect();
    bookSpotsRef.current = Array.from(getShelfBooks(container), (el) => {
      const rect = el.getBoundingClientRect();
      return {
        bookId: el.dataset.bookId!,
        rect: new DOMRect(rect.x - origin.x, rect.y - origin.y, rect.width, rect.height),
      };
    });
  }, []);

  const findTarget = useCallback((point: Point | null) => {
    const origin = containerRef.current?.getBoundingClientRect();
    return point && origin
      ? findNearestBookId(bookSpotsRef.current, point.x - origin.x, point.y - origin.y)
      : null;
  }, []);

  const updateTarget = useCallback(
    (point: Point | null) => {
      const overBookId = findTarget(point);
      setBookDrag((prev) =>
        prev && prev.overBookId !== overBookId ? { ...prev, overBookId } : prev
      );
    },
    [findTarget]
  );

  const handleDragStart = useCallback(
    ({ active }: DragStartEvent) => {
      hoverLayerRef.current?.show(null);
      dragPointRef.current = null;

      const isHeld = (item: ShelfItem) =>
        (shelfMode === 'full-cover' ? item.book?.id : item.key) === active.id;
      const tierIndex = currentTiers.findIndex((tier) => tier.some(isHeld));
      const item = currentTiers[tierIndex]?.find(isHeld);
      if (!item?.book) return;

      const heldEl = containerRef.current?.querySelector(`[data-item-key="${CSS.escape(item.key)}"]`);
      const tierEl = heldEl?.closest<HTMLElement>('.shelf-tier');
      measureBookSpots();
      setBookDrag({
        item,
        bookId: item.book.id,
        origin: { page: safeCurrentPage, tierIndex, top: tierEl?.offsetTop ?? 0 },
        overBookId: null,
      });
    },
    [shelfMode, currentTiers, safeCurrentPage, measureBookSpots]
  );

  const handleDragMove = useCallback(
    ({ activatorEvent }: DragMoveEvent) => {
      // Dragging with the keyboard has no pointer, so it stays on its page.
      if (!getEventCoordinates(activatorEvent) || !dragPointRef.current) return;
      if (findsOwnTarget) updateTarget(dragPointRef.current);
      trackPageTurn(dragPointRef.current);
    },
    [findsOwnTarget, updateTarget, trackPageTurn]
  );

  const isDragging = bookDrag !== null;

  // Listens first, so the pointer's place is known by the time the drag moves.
  useEffect(() => {
    if (!isDragging) return;
    const handleMove = (event: Event) => {
      dragPointRef.current = getEventCoordinates(event);
    };
    window.addEventListener('mousemove', handleMove, true);
    window.addEventListener('touchmove', handleMove, { capture: true, passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMove, true);
      window.removeEventListener('touchmove', handleMove, true);
    };
  }, [isDragging]);

  // A page turned mid-drag: aim at its books, even if the pointer stays still.
  useLayoutEffect(() => {
    if (!isDragging) return;
    measureBookSpots();
    if (!dragPointRef.current) return;
    if (findsOwnTarget) updateTarget(dragPointRef.current);
    trackPageTurn(dragPointRef.current);
  }, [isDragging, findsOwnTarget, safeCurrentPage, measureBookSpots, updateTarget, trackPageTurn]);

  const settleBooks = useCallback(() => {
    stopPageTurn();
    glideFromScreen(bookDrag?.item.key, document.querySelector('.book-drag-preview'));
    setBookDrag(null);
  }, [bookDrag, glideFromScreen, stopPageTurn]);

  const handleDragCancel = useCallback(() => {
    settleBooks();
    if (bookDrag) setCurrentPage(bookDrag.origin.page);
  }, [bookDrag, settleBooks]);

  const handleDragEnd = useCallback(
    ({ over }: DragEndEvent) => {
      settleBooks();
      if (!bookDrag) return;
      const targetId = findsOwnTarget
        ? findTarget(dragPointRef.current)
        : over?.data.current?.bookId;
      if (targetId && targetId !== bookDrag.bookId) {
        onReorderBooks?.(bookDrag.bookId, String(targetId));
        // Taking a book off an earlier page moves the rest up, sometimes across a page.
        if (isAwayFromOrigin) setBookIdToFollow(bookDrag.bookId);
      }
    },
    [bookDrag, findsOwnTarget, isAwayFromOrigin, findTarget, settleBooks, onReorderBooks]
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

  const dropMarker = useMemo((): DropMarker | null => {
    if (!findsOwnTarget || !bookDrag?.overBookId || bookDrag.overBookId === bookDrag.bookId) {
      return null;
    }
    const { bookId, overBookId } = bookDrag;
    const targetItems = currentTiers.flat().filter((item) => item.book?.id === overBookId);
    // Moving a title later puts it after the target, and moving it earlier puts it before.
    const isMovingLater =
      books.findIndex((b) => b.id === bookId) < books.findIndex((b) => b.id === overBookId);
    const markedItem = isMovingLater ? targetItems[targetItems.length - 1] : targetItems[0];
    return markedItem
      ? { itemKey: markedItem.key, edge: isMovingLater ? 'after' : 'before' }
      : null;
  }, [findsOwnTarget, bookDrag, currentTiers, books]);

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

  const renderTier = (
    shelfItems: ShelfItem[],
    page: number,
    tierIndex: number,
    parkedTop?: number
  ) => {
    const isParked = parkedTop !== undefined;
    const isLastTier = !isParked && tierIndex === currentTiers.length - 1;
    const hasItem = (matches: (item: ShelfItem) => boolean) => shelfItems.some(matches);

    return (
      <BookshelfTier
        key={`tier-${page}-${tierIndex}`}
        items={isMeasured ? shelfItems : NO_ITEMS}
        isLastTier={isLastTier}
        parkedTop={parkedTop}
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
          bookDrag && hasItem((item) => item.book?.id === bookDrag.bookId)
            ? bookDrag.bookId
            : undefined
        }
        dropMarker={
          dropMarker && hasItem((item) => item.key === dropMarker.itemKey) ? dropMarker : null
        }
        decoration={isLastTier ? decoration : null}
      >
        {isEmpty && !isParked && tierIndex === 0 && (
          <EmptyState
            onClearFilter={isLibraryEmpty ? undefined : onClearFilter}
            onLoadDemo={onLoadDemo}
            activeStatus={activeStatus}
            isLibraryEmpty={isLibraryEmpty}
          />
        )}
      </BookshelfTier>
    );
  };

  const shelves = currentTiers.map((items, index) => renderTier(items, safeCurrentPage, index));
  if (bookDrag && isAwayFromOrigin) {
    const { page, tierIndex, top } = bookDrag.origin;
    const originRow = allRows[(page - 1) * MAX_ROWS_PER_PAGE + tierIndex];
    if (originRow) shelves.push(renderTier(originRow, page, tierIndex, top));
  }

  return (
    <div
      ref={containerRef}
      className="relative z-0 flex flex-col w-full select-none"
      style={{ '--page-hold': `${pageTurnHint?.holdMs ?? 0}ms` } as CSSProperties}
    >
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
              autoScroll={AUTO_SCROLL}
            >
              {shelfMode === 'full-cover' ? (
                <SortableContext
                  items={sortableIds}
                  strategy={isAwayFromOrigin ? keepInPlace : rectSortingStrategy}
                >
                  {shelves}
                </SortableContext>
              ) : (
                shelves
              )}

              <DragOverlay dropAnimation={null}>
                {bookDrag?.item.book && (
                  <DragPreview
                    item={bookDrag.item}
                    book={bookDrag.item.book}
                    showsMarker={findsOwnTarget}
                  />
                )}
              </DragOverlay>
            </DndContext>
          </div>

          <div className="shrink-0 w-2 md:w-2.5 wood-grain-vertical border-l border-[#74421b]/40 z-25 relative shadow-[inset_1px_0_3px_rgba(40,18,5,0.18)]">
            <div className="timber-grain-vertical" />
          </div>
        </div>

        <div className="shelf-plank-baseboard w-full z-10">
          <div className="timber-grain-horizontal" />
        </div>

        {pageTurnHint?.side && (
          <div
            aria-hidden="true"
            className={`page-turn-hint page-turning ${
              pageTurnHint.side === 'left' ? 'left-14' : 'right-14'
            }`}
            style={{ top: pageTurnHint.top }}
          >
            Page {pageTurnHint.page}
          </div>
        )}
      </div>

      <BookHoverLayer
        ref={hoverLayerRef}
        books={books}
        shelfMode={shelfMode}
        isHidden={isDragging}
      />

      {totalPages > 1 && (
        <BookshelfPagination
          currentPage={safeCurrentPage}
          totalPages={totalPages}
          reach={pageReach}
          turningToPage={pageTurnHint?.page}
          onSelectPage={handlePageChange}
        />
      )}
    </div>
  );
}
