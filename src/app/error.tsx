'use client';
import { useEffect } from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/logo';
import { Cross, Eyebrow } from '@/components/boxes';
import { t } from '@/i18n';

const copy = t.dialogs.error;

/** A faint dot grid that fades out towards the edges. */
const DOTS: React.CSSProperties = {
  backgroundImage: 'radial-gradient(var(--color-line-strong) 1px, transparent 1px)',
  backgroundSize: '20px 20px',
  maskImage: 'radial-gradient(ellipse 70% 60% at 50% 50%, #000 30%, transparent 100%)',
  WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 50% 50%, #000 30%, transparent 100%)',
};

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <main className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-canvas p-4">
    <div aria-hidden className="pointer-events-none absolute inset-0" style={DOTS}/>
    {/* One ruled box; its edges run on as guide lines to the window edges, with a "+" on each corner. */}
    <div className="relative w-full max-w-[440px] border border-line bg-card">
      <span aria-hidden className="pointer-events-none absolute -top-px left-[-100vw] right-[-100vw] h-px bg-line"/>
      <span aria-hidden className="pointer-events-none absolute -bottom-px left-[-100vw] right-[-100vw] h-px bg-line"/>
      <span aria-hidden className="pointer-events-none absolute -left-px bottom-[-100vh] top-[-100vh] w-px bg-line"/>
      <span aria-hidden className="pointer-events-none absolute -right-px bottom-[-100vh] top-[-100vh] w-px bg-line"/>
      <Cross className="-left-[6px] -top-[6px]"/><Cross className="-right-[6px] -top-[6px]"/>
      <Cross className="-bottom-[6px] -left-[6px]"/><Cross className="-bottom-[6px] -right-[6px]"/>

      <div className="flex h-14 items-center border-b border-line px-6"><Logo/></div>
      <div className="flex flex-col items-center px-6 py-9 text-center">
        <div className="flex size-10 items-center justify-center rounded-md bg-review-tint text-review-ink"><TriangleAlert className="size-[18px]" strokeWidth={1.75} aria-hidden/></div>
        <Eyebrow className="mt-4">{copy.eyebrow}</Eyebrow>
        <h1 className="mt-2 text-xl font-semibold leading-7 tracking-[-0.02em]">{copy.title}</h1>
        <p className="mt-1.5 max-w-sm text-[13px] leading-[18px] text-muted-foreground">{copy.text}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2 border-t border-line px-6 py-4">
        <Button variant="outline" onClick={() => location.reload()}>{copy.reload}</Button>
        <Button onClick={() => retry()}><RefreshCw strokeWidth={1.75}/>{copy.retry}</Button>
      </div>
    </div>
  </main>;
}
