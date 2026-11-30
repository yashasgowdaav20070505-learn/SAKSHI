import React, { useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import type { LanguageCode } from '../types/ledger';
import { SUPPORTED_LANGUAGES } from '../i18n/demoEntities';

interface GlobeLanguageMenuProps {
  language: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  ariaLabel?: string;
  align?: 'right' | 'left';
}

export const GlobeLanguageMenu: React.FC<GlobeLanguageMenuProps> = ({
  language,
  onChange,
  ariaLabel = 'Select language',
  align = 'right',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeMeta =
    SUPPORTED_LANGUAGES.find((item) => item.code === language) || SUPPORTED_LANGUAGES[0];

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`${ariaLabel} (${activeMeta.nativeName})`}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`${ariaLabel}: ${activeMeta.nativeName}`}
        className={`min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-full border transition cursor-pointer ${
          open
            ? 'border-[#590907] bg-[#590907] text-[#E8D2B5] shadow-md'
            : 'border-[var(--glass-border)] bg-white/40 dark:bg-white/10 text-[var(--ink-primary)] hover:bg-white/65 dark:hover:bg-white/20'
        }`}
      >
        <Globe className="h-[18px] w-[18px]" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`glass-panel-elevated absolute top-full mt-2.5 z-50 w-56 rounded-[18px] p-1.5 shadow-2xl border border-[#590907]/25 dark:border-[#E8D2B5]/25 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{ animation: 'sakshiPageEnter 200ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
        >
          <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ink-secondary)]">
            {ariaLabel}
          </div>
          <div className="space-y-0.5">
            {SUPPORTED_LANGUAGES.map((opt) => {
              const selected = opt.code === language;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.code);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[40px] flex items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-left transition cursor-pointer ${
                    selected
                      ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                      : 'text-[var(--ink-primary)] hover:bg-white/50 dark:hover:bg-white/12'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-tight truncate">
                      {opt.nativeName}
                    </div>
                    {opt.englishName !== opt.nativeName && (
                      <div
                        className={`text-[10px] leading-tight mt-0.5 ${
                          selected ? 'text-[#E8D2B5]/80' : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {opt.englishName}
                      </div>
                    )}
                  </div>
                  {selected && <Check className="h-4 w-4 shrink-0 text-[#E8D2B5]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
