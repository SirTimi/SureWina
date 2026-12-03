import { cn } from '../lib/cn.js';

export interface LogoProps {
  // The "SureWina" name beside the gift box. On by default; off for tight
  // spaces where the box alone is enough.
  showWordmark?: boolean;
  className?: string;
  // For dark backgrounds: the name turns white (the box reads on both).
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const MARK = { sm: 'h-7', md: 'h-9', lg: 'h-12' } as const;
const WORD = { sm: 'text-lg', md: 'text-[22px]', lg: 'text-3xl' } as const;

// The SureWina logo: the smiling gift box (public/surewina-mark.svg in each
// web app) and the name.
export function Logo({
  showWordmark = true,
  className,
  inverted = false,
  size = 'md',
}: LogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <img
        src="/surewina-mark.svg"
        alt={showWordmark ? '' : 'SureWina'}
        className={cn('w-auto shrink-0', MARK[size])}
      />
      {showWordmark && (
        <span
          className={cn(
            'font-display font-black leading-none tracking-[-0.04em]',
            WORD[size],
            inverted ? 'text-white' : 'text-[#26469D]',
          )}
        >
          Sure<span className="text-[#F1BD47]">Wina</span>
        </span>
      )}
    </div>
  );
}
