import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import type { Book } from '../../types/book';
import { useBookClick } from '../../hooks/useBookClick';
import { getTiltStyle } from './bookTilt';
import { getDropEdgeClass, type DropEdge } from './bookDrag';

/** What a book on the shelf needs, whether it shows its spine or its cover. */
export interface ShelfBookProps {
  /** The shelf item this book is. Also the id it is dragged by in spine view. */
  itemKey: string;
  book: Book;
  volumeNumber?: number;
  titleIndex?: number;
  tilt?: number;
  isSeriesDragging?: boolean;
  dropEdge?: DropEdge;
  onSelectBook?: (book: Book) => void;
  onHoverBook?: (
    book: Book,
    volumeNumber: number | undefined,
    element: HTMLElement,
    titleIndex?: number
  ) => void;
  onLeaveBook?: () => void;
  /** Set in spine view, where a double click swaps a title's spines and its cover. */
  onTurnBook?: (bookId: string) => void;
  canDrag?: boolean;
}

interface BookButtonProps extends Omit<ShelfBookProps, 'isSeriesDragging'> {
  label: string;
  className: string;
  style?: CSSProperties;
  isDragging?: boolean;
  dragRef: Ref<HTMLButtonElement>;
  dragProps?: HTMLAttributes<HTMLButtonElement>;
  children: ReactNode;
}

export function BookButton({
  itemKey,
  book,
  volumeNumber,
  titleIndex,
  tilt,
  dropEdge,
  onSelectBook,
  onHoverBook,
  onLeaveBook,
  onTurnBook,
  canDrag,
  label,
  className,
  style,
  isDragging,
  dragRef,
  dragProps,
  children,
}: BookButtonProps) {
  const registerClick = useBookClick(
    () => onSelectBook?.(book),
    onTurnBook ? () => onTurnBook(book.id) : undefined
  );

  return (
    <button
      type="button"
      ref={dragRef}
      data-item-key={itemKey}
      data-book-id={book.id}
      style={style}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        registerClick();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectBook?.(book);
        }
      }}
      onMouseEnter={(e) => {
        if (!isDragging) onHoverBook?.(book, volumeNumber, e.currentTarget, titleIndex);
      }}
      onMouseLeave={() => onLeaveBook?.()}
      className={`shelf-book shrink-0 relative select-none group touch-manipulation focus-visible:outline-2 focus-visible:outline-plank-edge focus-visible:outline-offset-2 text-left p-0 border-0 bg-transparent block ${
        canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      } ${className} ${getDropEdgeClass(dropEdge)}`}
      {...dragProps}
    >
      <div className="book-contact-shadow" />
      <div className="relative z-10 w-full h-full" style={getTiltStyle(tilt)}>
        <div className="book-lift relative w-full h-full">{children}</div>
      </div>
    </button>
  );
}
