import { memo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { type Book } from '../../types/book';
import {
  getSpinePalette,
  getSpineFormat,
  getSpineVolumeInfo,
  getSpineDisplayTitle,
} from '../../utils/spineUtils';
import { BookButton, type ShelfBookProps } from './BookButton';
import { withoutKeyboard } from './bookDrag';

interface SpineFaceProps {
  book: Book;
  volumeNumber?: number;
  titleIndex?: number;
}

/** Memoised on its own, so starting or ending a drag doesn't redraw every spine. */
export const SpineFace = memo(function SpineFace({
  book,
  volumeNumber,
  titleIndex,
}: SpineFaceProps) {
  const palette = getSpinePalette(book, titleIndex, undefined, volumeNumber);
  const volumeInfo = getSpineVolumeInfo(book, volumeNumber);
  const inkColor = palette.titleColor || (palette.isLight ? '#221E1B' : '#F4EFE6');

  return (
    <div
      className="book-face w-full h-full rounded-t-xs rounded-b-none relative overflow-hidden flex flex-col items-center justify-between pt-2 pb-1.5 px-0.5"
      style={{
        backgroundColor: palette.bg,
        backgroundImage: palette.gradient,
        color: inkColor,
      }}
    >
      <div className="absolute inset-0 manga-spine-overlay pointer-events-none z-10" />

      <div className="manga-paper-grain" />

      <div className="relative z-20 flex-1 flex flex-col items-center justify-center max-h-24 overflow-hidden w-full px-0.5 my-auto">
        <span
          className="manga-vertical-title font-semibold text-[10px] leading-[1.05] tracking-[0.02em] select-none text-center"
          style={{
            color: inkColor,
            whiteSpace: 'nowrap',
            maxHeight: '96px',
          }}
        >
          {getSpineDisplayTitle(book.title)}
        </span>
      </div>

      <div className="relative z-20 shrink-0 mb-1.5 pt-2 flex flex-col items-center justify-center">
        <div
          className="font-mono font-extrabold text-[9.5px] leading-none tracking-tight select-none"
          style={{ color: inkColor }}
        >
          {volumeInfo.badgeText}
        </div>
      </div>
    </div>
  );
});

export const BookSpine = memo(function BookSpine({
  isSeriesDragging = false,
  ...bookProps
}: ShelfBookProps) {
  const { itemKey, book, volumeNumber, titleIndex, canDrag } = bookProps;
  const { listeners, setNodeRef } = useDraggable({
    id: itemKey,
    data: { bookId: book.id },
    disabled: !canDrag,
  });
  const format = getSpineFormat(book);

  return (
    <BookButton
      {...bookProps}
      label={`${book.title} (${getSpineVolumeInfo(book, volumeNumber).tooltipText})`}
      className={isSeriesDragging ? 'opacity-35 z-10' : 'book-liftable z-10 hover:z-30'}
      style={{ width: `${format.width}px`, height: `${format.height}px` }}
      dragRef={setNodeRef}
      dragProps={canDrag ? withoutKeyboard(listeners) : undefined}
    >
      <SpineFace book={book} volumeNumber={volumeNumber} titleIndex={titleIndex} />
    </BookButton>
  );
});
