'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/form-field';
import { PasswordInput } from '@/components/password-input';
import { Logo } from '@/components/logo';
import { Cross, Eyebrow } from '@/components/boxes';
import { t } from '@/i18n';

const MIN_LENGTH = 8;
const copy = t.login.password;

/** A faint dot grid that fades out towards the edges. */
const DOTS: React.CSSProperties = {
  backgroundImage: 'radial-gradient(var(--color-line-strong) 1px, transparent 1px)',
  backgroundSize: '20px 20px',
  maskImage: 'radial-gradient(ellipse 70% 60% at 50% 50%, #000 30%, transparent 100%)',
  WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 50% 50%, #000 30%, transparent 100%)',
};

/** Reached from the reset email (through /auth/callback) or from Settings › Account. */
export default function Password() {
  const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < MIN_LENGTH) { setError(copy.tooShort(MIN_LENGTH)); return; }
    setBusy(true);
    try {
      const { error: failure } = await createClient().auth.updateUser({ password });
      if (failure) throw failure;
      // Stay busy until the console replaces this page.
      setSaved(true); location.assign('/');
    } catch (failure) { toast.error(copy.failed, { description: (failure as Error).message, duration: 6000 }); setBusy(false); }
  }
  const long = password.length >= MIN_LENGTH;
  return <main className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-canvas px-4 py-16">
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
      <div className="px-6 pb-6 pt-7">
        <Eyebrow className="mb-3">{copy.eyebrow}</Eyebrow>
        <h1 className="text-[26px] font-semibold leading-[1.15] tracking-[-0.03em] text-balance">{copy.title}</h1>
        <p className="mt-2 text-sm leading-5 text-muted-foreground">{copy.subtitle}</p>
      </div>
      <form noValidate className="grid gap-5 border-t border-line px-6 py-6" onSubmit={submit}>
        <FormField label={copy.field} htmlFor="new-password" error={error}
          hint={<span className={long ? 'flex items-center gap-1 text-live-ink' : undefined}>{long && <Check className="size-3.5" strokeWidth={1.75} aria-hidden/>}{copy.rule(MIN_LENGTH)}</span>}>
          <PasswordInput id="new-password" className="h-10" autoComplete="new-password" autoFocus value={password} aria-invalid={!!error}
            onChange={e => { setPassword(e.target.value); setError(''); }}/>
        </FormField>
        <Button size="lg" className="w-full" disabled={busy} type="submit">
          {saved ? <Check strokeWidth={1.75}/> : busy && <Loader2 className="animate-spin motion-reduce:animate-none"/>}
          {saved ? copy.saved : busy ? copy.saving : copy.save}
        </Button>
      </form>
      <div className="border-t border-line px-3 py-2">
        <Button variant="ghost" nativeButton={false} render={<Link href="/"/>}><ArrowLeft strokeWidth={1.75}/>{copy.back}</Button>
      </div>
    </div>
  </main>;
}
