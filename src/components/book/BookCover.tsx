import { memo, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { type Book } from '../../types/book';
import { getSpinePalette } from '../../utils/spineUtils';
import { BookButton, type ShelfBookProps } from './BookButton';
import { withoutKeyboard } from './bookDrag';

interface CoverFaceProps {
  book: Book;
  volumeNumber?: number;
  titleIndex?: number;
}

function getReadingPercent(book: Book): number {
  if (book.totalVolumes && book.totalVolumes > 0) {
    const percent = Math.round(((book.volume || 1) / book.totalVolumes) * 100);
    return Math.min(100, Math.max(12, percent));
  }
  return book.chapter ? 40 : 25;
}

/** Memoised on its own, so covers making room during a drag only move, not redraw. */
export const CoverFace = memo(function CoverFace({
  book,
  volumeNumber,
  titleIndex,
}: CoverFaceProps) {
  const [imageError, setImageError] = useState(false);
  const palette =
    !book.coverUrl || imageError
      ? getSpinePalette(book, titleIndex, undefined, volumeNumber)
      : undefined;

  return (
    <div className="book-face w-full h-full rounded-[3px] ring-1 ring-black/8 overflow-hidden relative">
      {book.coverUrl && !imageError ? (
        <img
          src={book.coverUrl}
          alt={`Cover of ${book.title}`}
          width={100}
          height={150}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImageError(true)}
          className="w-full h-full block object-cover rounded-[3px] pointer-events-none select-none"
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center p-2 text-center select-none"
          style={{ backgroundColor: palette?.bg ?? '#A68C75', color: palette?.text ?? '#221E1B' }}
        >
          <span className="text-[11px] font-bold leading-tight line-clamp-4">{book.title}</span>
          {volumeNumber && (
            <span className="text-[9.5px] font-medium opacity-80 mt-1">Vol. {volumeNumber}</span>
          )}
        </div>
      )}

      <div className="absolute inset-y-0 left-0 w-2 pointer-events-none bg-linear-to-r from-white/25 via-white/8 to-transparent z-15" />

      {book.status === 'reading' && (
        <div className="absolute bottom-0 inset-x-0 h-0.5 bg-black/40 z-20 overflow-hidden">
          <div className="h-full bg-amber-400" style={{ width: `${getReadingPercent(book)}%` }} />
        </div>
      )}
    </div>
  );
});

type CoverButtonProps = Omit<React.ComponentProps<typeof BookButton>, 'label' | 'children'>;

function CoverButton({ className, isDragging, ...props }: CoverButtonProps) {
  const { book, volumeNumber, titleIndex } = props;

  return (
    <BookButton
      {...props}
      isDragging={isDragging}
      label={`${book.title} (Vol. ${volumeNumber || 1})`}
      className={`w-25 h-37.5 aspect-2/3 rounded-[3px] ${
        isDragging
          ? 'opacity-35 scale-95 z-40 shadow-2xl ring-2 ring-[#8C5828]'
          : 'book-liftable z-10 hover:z-30'
      } ${className}`}
    >
      <CoverFace book={book} volumeNumber={volumeNumber} titleIndex={titleIndex} />
    </BookButton>
  );
}

/** A cover in cover view. The covers around it make room while it is dragged. */
export const BookCover = memo(function BookCover(props: ShelfBookProps) {
  const { book, canDrag } = props;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: book.id,
    data: { bookId: book.id },
    disabled: { draggable: !canDrag, droppable: !canDrag },
    // useBookGlide settles the books once the order changes.
    animateLayoutChanges: () => false,
  });

  return (
    <CoverButton
      {...props}
      isDragging={isDragging}
      className=""
      style={{ transform: CSS.Translate.toString(transform), transition }}
      dragRef={setNodeRef}
      dragProps={canDrag ? { ...attributes, ...listeners } : undefined}
    />
  );
});

/** In spine view, the cover that stands in for all of a title's spines. */
export const TurnedCover = memo(function TurnedCover({
  isSeriesDragging,
  ...bookProps
}: ShelfBookProps) {
  const { itemKey, book, canDrag } = bookProps;
  const { listeners, setNodeRef } = useDraggable({
    id: itemKey,
    data: { bookId: book.id },
    disabled: !canDrag,
  });

  return (
    <CoverButton
      {...bookProps}
      isDragging={isSeriesDragging}
      className="book-turned mx-1 -mt-1"
      dragRef={setNodeRef}
      dragProps={canDrag ? withoutKeyboard(listeners) : undefined}
    />
  );
});
