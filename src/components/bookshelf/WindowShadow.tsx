import type { ReactNode } from 'react';
import { DECORATION_WIDTHS, type ShelfDecorationKind } from '../../utils/shelfDecor';

interface DecorSvgProps {
  width: number;
  height: number;
  children: ReactNode;
}

function DecorSvg({ width, height, children }: DecorSvgProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      className="block overflow-visible pointer-events-none select-none"
    >
      {children}
    </svg>
  );
}

function SleepingCat() {
  return (
    <DecorSvg width={DECORATION_WIDTHS.cat} height={60}>
      <ellipse cx="64" cy="59" rx="58" ry="2.5" fill="#1F0D03" opacity=".35" />
      <path d="M24 58C20 32 44 13 74 13C104 13 121 33 119 50C118 56 114 58 108 58Z" fill="#DDA66C" />
      <path
        d="M69 13.5C67 19 67 23 69 28M82 14C80 20 81 24 83 29M95 18C93 23 94 27 96 31"
        stroke="#BB7F47"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M88 58C84 46 92 37 103 38C113 39 119 46 119 51C118 56 114 58 108 58Z" fill="#D29A5F" />
      <path d="M113 51C104 59 80 54 58 54" stroke="#C98F55" strokeWidth="9" strokeLinecap="round" />
      <path d="M62 54H57" stroke="#F6E6CC" strokeWidth="9" strokeLinecap="round" />
      <path d="M13 32L14 17L26 25ZM49 32L48 17L36 25Z" fill="#DDA66C" />
      <path d="M16 27L17 21.5L22 25ZM46 27L45 21.5L40 25Z" fill="#E9BFA0" />
      <ellipse cx="31" cy="41" rx="21" ry="17" fill="#E4B07A" />
      <path d="M31 24V30M25 25.5L26 30M37 25.5L36 30" stroke="#BB7F47" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="31" cy="48" rx="10" ry="7.5" fill="#F6E6CC" />
      <path
        d="M17 40C19 43 23 43 25 40M37 40C39 43 43 43 45 40M31 47V49M31 49C30 51 28 51 27 50M31 49C32 51 34 51 35 50"
        stroke="#6B4226"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M29 45H33L31 47.5Z" fill="#B9705A" />
    </DecorSvg>
  );
}

function Mug() {
  return (
    <DecorSvg width={DECORATION_WIDTHS.mug} height={58}>
      <ellipse cx="20" cy="57" rx="19" ry="2.5" fill="#1F0D03" opacity=".35" />
      <path d="M14 15C10 10 18 7 14 1M25 15C21 10 29 7 25 1" stroke="#FFF3DC" strokeWidth="2" strokeLinecap="round" opacity=".4" />
      <path d="M36 29C48 26 49 45 35 45" stroke="#7F9870" strokeWidth="5" strokeLinecap="round" />
      <path d="M2 21H38V47C38 54 34 57 28 57H12C6 57 2 54 2 47Z" fill="#94AD80" />
      <path d="M30 21H38V47C38 54 34 57 28 57H22C28 55 30 50 30 44Z" fill="#5F7A50" opacity=".3" />
      <path d="M2 34H38" stroke="#F3E6CB" strokeWidth="3" />
      <ellipse cx="20" cy="21" rx="18" ry="4" fill="#B3C7A2" />
      <ellipse cx="20" cy="21.5" rx="15" ry="2.7" fill="#6B4226" />
    </DecorSvg>
  );
}

function StackedBooks() {
  return (
    <DecorSvg width={DECORATION_WIDTHS.books} height={52}>
      <ellipse cx="42" cy="51" rx="41" ry="2.5" fill="#1F0D03" opacity=".35" />
      <rect x="1" y="35" width="82" height="16" rx="2" fill="#8C5A3A" />
      <path d="M12 35V51M72 35V51" stroke="#D2AC62" strokeWidth="2" />
      <rect x="7" y="19" width="70" height="16" rx="2" fill="#7E9A6C" />
      <path d="M17 19V35M21 19V35" stroke="#E9DDBF" strokeWidth="1.5" />
      <rect x="32" y="25" width="28" height="3" rx="1.5" fill="#E9DDBF" />
      <g transform="rotate(-2 40 19)">
        <rect x="13" y="5" width="58" height="14" rx="2" fill="#EAD9B8" />
        <path d="M22 5V19M62 5V19" stroke="#B8924A" strokeWidth="2" />
      </g>
    </DecorSvg>
  );
}

const DECORATIONS: Record<ShelfDecorationKind, () => ReactNode> = {
  cat: SleepingCat,
  mug: Mug,
  books: StackedBooks,
};

export function ShelfDecoration({ kind }: { kind: ShelfDecorationKind }) {
  const Decoration = DECORATIONS[kind];
  return (
    <div
      aria-hidden="true"
      data-decoration={kind}
      className="desktop-decor absolute bottom-0 right-5 pointer-events-none"
    >
      <Decoration />
    </div>
  );
}

export function WindowShadow() {
  return (
    <div aria-hidden="true" className="desktop-decor window-shadow">
      <div />
    </div>
  );
}
