import { cn } from 'cn';

/** The MenuCast mark: an indigo tile with a play triangle. */
export function LogoMark({ className }: { className?: string }) {
  return <svg viewBox="0 0 28 28" aria-hidden className={cn('size-7 shrink-0', className)}>
    <defs><linearGradient id="mc-mark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3A3A42"/><stop offset="1" stopColor="#101012"/></linearGradient></defs>
    <rect width="28" height="28" rx="7" fill="url(#mc-mark)"/>
    <path d="M11 8.6v10.8c0 .7.8 1.1 1.4.7l8.1-5.4c.5-.3.5-1.1 0-1.4l-8.1-5.4c-.6-.4-1.4 0-1.4.7Z" fill="#fff"/>
  </svg>;
}

export function Logo({ className }: { className?: string }) {
  return <span className={cn('flex items-center gap-2.5', className)}><LogoMark/><span className="text-base font-semibold tracking-[-0.3px]">MenuCast</span></span>;
}
