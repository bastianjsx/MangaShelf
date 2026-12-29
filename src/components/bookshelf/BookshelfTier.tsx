import { memo, useMemo, type ReactNode } from 'react';
import type { Book, ShelfDisplayMode } from '../../types/book';
import { BookCover, TurnedCover } from '../book/BookCover';
import { BookSpine } from '../book/BookSpine';
import type { DropEdge } from '../book/bookDrag';
import { SPINE_SLOT_WIDTH } from '../../utils/spineUtils';
import { getRowTilts, type ShelfDecorationKind } from '../../utils/shelfDecor';
import { ShelfDecoration } from './ShelfDecorations';

export interface ShelfItem {
  key: string;
  kind: 'cover' | 'spine';
  book?: Book;
  volumeNumber?: number;
  titleIndex?: number;
}

export interface DropMarker {
  itemKey: string;
  edge: DropEdge;
}

interface BookshelfTierProps {
  items: ShelfItem[];
  isLastTier: boolean;
  /** Set while a book from this row is dragged on another page: hides it at its old place. */
  parkedTop?: number;
  shelfMode: ShelfDisplayMode;
  maxCoversPerRow: number;
  spinesPerRow: number;
  fullRowCoverGap: number;
  onSelectBook?: (book: Book) => void;
  onHoverBook: (
    book: Book,
    volumeNumber: number | undefined,
    element: HTMLElement,
    titleIndex?: number
  ) => void;
  onLeaveBook: () => void;
  onTurnBook?: (bookId: string) => void;
  canDrag: boolean;
  draggedBookId?: string;
  dropMarker?: DropMarker | null;
  decoration?: ShelfDecorationKind | null;
  children?: ReactNode;
}

/** Memoised, so hovering or dragging only re-renders the shelves it affects. */
export const BookshelfTier = memo(function BookshelfTier({
  items,
  isLastTier,
  parkedTop,
  shelfMode,
  maxCoversPerRow,
  spinesPerRow,
  fullRowCoverGap,
  onSelectBook,
  onHoverBook,
  onLeaveBook,
  onTurnBook,
  canDrag,
  draggedBookId,
  dropMarker,
  decoration,
  children,
}: BookshelfTierProps) {
  const tilts = useMemo(() => getRowTilts(items.map((item) => item.key)), [items]);

  const isPureCoverRow =
    shelfMode === 'full-cover' && items.every((item) => item.kind === 'cover');
  const isFullCoverRow = isPureCoverRow && items.length >= maxCoversPerRow;
  const rowJustifyClass = isFullCoverRow
    ? 'justify-between'
    : isPureCoverRow
      ? 'justify-start'
      : 'justify-start gap-0';
  const rowGapStyle =
    !isFullCoverRow && isPureCoverRow ? { gap: `${fullRowCoverGap}px` } : undefined;

  const tierPaddingClass = shelfMode === 'full-cover' ? 'px-2 md:px-3' : '';
  // Splits the space a full row of spines leaves over, so both sides match.
  const tierPaddingStyle =
    shelfMode === 'full-spine'
      ? { paddingInline: `max(0px, calc((100% - ${spinesPerRow * SPINE_SLOT_WIDTH}px) / 2))` }
      : undefined;

  return (
    <div
      className={`shelf-tier flex flex-col w-full ${
        parkedTop === undefined ? 'relative' : 'absolute left-0 invisible pointer-events-none'
      }`}
      style={{ top: parkedTop }}
      data-parked={parkedTop === undefined ? undefined : true}
    >
      <div className="w-full bookcase-backboard relative min-h-40 pt-0 pb-0 flex flex-col justify-end">
        <div className="timber-grain-vertical" />

        <div className="absolute inset-y-0 left-0 w-2 bg-linear-to-r from-[#2d1204]/20 via-[#2d1204]/06 to-transparent pointer-events-none z-15" />
        <div className="absolute inset-y-0 right-0 w-2 bg-linear-to-l from-[#2d1204]/20 via-[#2d1204]/06 to-transparent pointer-events-none z-15" />

        {children && <div className="relative z-20 flex justify-center">{children}</div>}

        <div
          className={`w-full relative z-20 pt-4 ${tierPaddingClass} -mb-1.5 overflow-x-clip`}
          style={tierPaddingStyle}
        >
          <div
            className={`flex flex-nowrap items-end w-full ${rowJustifyClass}`}
            style={rowGapStyle}
          >
            {items.map((item) => {
              if (!item.book) return null;

              const ShelfBook =
                item.kind === 'spine'
                  ? BookSpine
                  : shelfMode === 'full-spine'
                    ? TurnedCover
                    : BookCover;

              return (
                <ShelfBook
                  key={item.key}
                  itemKey={item.key}
                  book={item.book}
                  volumeNumber={item.volumeNumber}
                  titleIndex={item.titleIndex}
                  tilt={tilts.get(item.key)}
                  onSelectBook={onSelectBook}
                  onHoverBook={onHoverBook}
                  onLeaveBook={onLeaveBook}
                  onTurnBook={shelfMode === 'full-spine' ? onTurnBook : undefined}
                  isSeriesDragging={item.book.id === draggedBookId}
                  dropEdge={dropMarker?.itemKey === item.key ? dropMarker.edge : undefined}
                  canDrag={canDrag}
                />
              );
            })}
          </div>
          {decoration && <ShelfDecoration kind={decoration} />}
        </div>

        <div className="shelf-plank-3d relative z-10 w-full">
          <div className="shelf-plank-top-trapezoid w-full">
            <div className="timber-grain-horizontal" />
          </div>
          {!isLastTier && (
            <div className="shelf-plank-front-face w-full">
              <div className="timber-grain-horizontal" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
