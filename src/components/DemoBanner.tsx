interface DemoBannerProps {
  onClear: () => void;
}

export function DemoBanner({ onClear }: DemoBannerProps) {
  return (
    <aside
      aria-label="Sample library"
      className="relative z-10 mb-4 px-4 py-2.5 rounded-xl bg-pill-bg border border-pill-border flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
    >
      <p className="text-[12.5px] text-text-secondary">
        <span className="font-semibold text-text-primary">You’re viewing a sample library.</span>{' '}
        Try anything; changes stay in this browser.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="h-7 px-3 rounded-[9px] border border-pill-border text-[11.5px] font-semibold text-text-primary hover:bg-pill-hover-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C5828] transition-colors cursor-pointer shrink-0"
      >
        Remove samples
      </button>
    </aside>
  );
}
