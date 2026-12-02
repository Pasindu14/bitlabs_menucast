'use client';
import { useState } from 'react';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField, isEmail } from '@/components/form-field';
import { PasswordInput } from '@/components/password-input';
import { Logo } from '@/components/logo';
import { StatusBadge } from '@/components/status-badge';
import { Cross, Eyebrow } from '@/components/boxes';
import type { Tone } from '@/lib/status';
import { createClient } from '@/utils/supabase/client';
import { t } from '@/i18n';

// Accounts are created by Bitlabs in Supabase; there is no public sign-up.
type Mode = 'login' | 'reset';
type Errors = { email?: string; password?: string };

const copy = t.login;
// One shared id so a retry replaces the previous toast instead of stacking.
const TOAST_ID = 'auth';

/** Real demo menus from /public/demo, each on a TV with the state it would report. */
const SHOWCASE: { src: string; alt: string; tone: Tone }[] = [
  { src: '/demo/kitchen.svg', alt: copy.showcase.kitchen, tone: 'live' },
  { src: '/demo/matcha.svg', alt: copy.showcase.drinks, tone: 'updating' },
  { src: '/demo/morning.svg', alt: copy.showcase.breakfast, tone: 'live' },
];

function Tv({ item, sizes }: { item: typeof SHOWCASE[number]; sizes: string }) {
  return <div className="relative aspect-video overflow-hidden rounded-[4px] bg-[#0B0B10] shadow-[0_12px_32px_-18px_rgba(16,16,18,0.45)] ring-1 ring-ink/80">
    <Image src={item.src} alt={item.alt} fill sizes={sizes} className="object-cover" loading="eager"/>
    <StatusBadge tone={item.tone} className="absolute left-2.5 top-2.5 shadow-sm">{t.status.screen[item.tone]}</StatusBadge>
  </div>;
}

/** A hairline box whose four edges run on as guide lines to the window edges, with a "+" on each corner. */
function Ruled({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('relative border border-line bg-card', className)}>
    <span aria-hidden className="pointer-events-none absolute -top-px left-[-100vw] right-[-100vw] h-px bg-line"/>
    <span aria-hidden className="pointer-events-none absolute -bottom-px left-[-100vw] right-[-100vw] h-px bg-line"/>
    <span aria-hidden className="pointer-events-none absolute -left-px bottom-[-100vh] top-[-100vh] w-px bg-line"/>
    <span aria-hidden className="pointer-events-none absolute -right-px bottom-[-100vh] top-[-100vh] w-px bg-line"/>
    <Cross className="-left-[6px] -top-[6px]"/><Cross className="-right-[6px] -top-[6px]"/>
    <Cross className="-bottom-[6px] -left-[6px]"/><Cross className="-bottom-[6px] -right-[6px]"/>
    {children}
  </div>;
}

/** A faint dot grid that fades out towards the edges, like a drafting table. */
const DOTS: React.CSSProperties = {
  backgroundImage: 'radial-gradient(var(--color-line-strong) 1px, transparent 1px)',
  backgroundSize: '20px 20px',
  maskImage: 'radial-gradient(ellipse 75% 65% at 50% 50%, #000 30%, transparent 100%)',
  WebkitMaskImage: 'radial-gradient(ellipse 75% 65% at 50% 50%, #000 30%, transparent 100%)',
};

function Showcase() {
  return <aside aria-label={copy.showcase.label} className="relative hidden overflow-hidden bg-canvas lg:sticky lg:top-0 lg:flex lg:h-svh lg:items-center">
    <div aria-hidden className="pointer-events-none absolute inset-0" style={DOTS}/>
    <div className="relative mx-auto w-full max-w-[920px] px-12 py-12 xl:px-16">
      <Ruled>
        <div className="px-8 pb-8 pt-9 xl:px-10">
          <Eyebrow>{copy.showcase.eyebrow}</Eyebrow>
          <h2 className="mt-3 max-w-[640px] text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-balance xl:text-[44px]">{copy.showcase.headline}</h2>
        </div>
        <div className="grid grid-cols-[1.45fr_1fr] gap-px border-t border-line bg-line [@media(max-height:620px)]:hidden">
          <div className="flex items-center bg-card p-5 xl:p-6"><div className="w-full"><Tv item={SHOWCASE[0]} sizes="(min-width: 1280px) 480px, 40vw"/></div></div>
          <div className="grid gap-px bg-line">
            <div className="bg-card p-5 xl:p-6"><Tv item={SHOWCASE[1]} sizes="(min-width: 1280px) 320px, 26vw"/></div>
            <div className="bg-card p-5 xl:p-6"><Tv item={SHOWCASE[2]} sizes="(min-width: 1280px) 320px, 26vw"/></div>
          </div>
        </div>
      </Ruled>
    </div>
  </aside>;
}

export default function Login() {
  const [mode, setMode] = useState<Mode>('login'); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [leaving, setLeaving] = useState(false); const [errors, setErrors] = useState<Errors>({});
  const resetting = mode === 'reset';

  async function submit(event: React.FormEvent) {
    event.preventDefault(); toast.dismiss(TOAST_ID);
    const next: Errors = {};
    if (!isEmail(email)) next.email = copy.fields.emailInvalid;
    if (!resetting && !password) next.password = copy.fields.passwordMissing;
    setErrors(next); if (next.email || next.password) return;
    setBusy(true);
    try {
      const supabase = createClient();
      if (resetting) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/auth/callback?next=/account/password` });
        if (error) throw error;
        toast.success(copy.reset.sent, { id: TOAST_ID, description: copy.reset.sentText, duration: 10000 });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        // Stay busy until the console replaces this page.
        setLeaving(true); location.assign('/'); return;
      }
    } catch (error) {
      const { code, message } = error as Error & { code?: string };
      toast.error(resetting ? copy.reset.failed : copy.signIn.failed, { id: TOAST_ID, description: code === 'invalid_credentials' ? copy.signIn.wrong : message, duration: 6000 });
    }
    setBusy(false);
  }
  const switchMode = (next: Mode) => { setMode(next); toast.dismiss(TOAST_ID); setErrors({}); };
  const text = resetting ? copy.reset : copy.signIn;

  // Left: one ruled column (logo band, form, footer band) whose lines meet the rail with a "+". Right: the showcase.
  return <main className="grid min-h-svh bg-canvas lg:grid-cols-[minmax(480px,560px)_1fr]">
    <section className="relative flex min-h-svh flex-col bg-card lg:border-r lg:border-line">
      <div className="relative flex h-16 shrink-0 items-center border-b border-line px-4 sm:px-12 xl:px-[72px]">
        <Logo/>
        <Cross className="-bottom-[6px] -right-[6px] hidden lg:block"/>
      </div>
      <div className="flex flex-1 items-center px-4 py-12 sm:px-12 xl:px-[72px]">
        <div className="mx-auto w-full max-w-[416px] lg:mx-0">
          <Eyebrow className="mb-3">{text.eyebrow}</Eyebrow>
          <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-balance">{text.title}</h1>
          <p className="mt-2.5 text-[15px] leading-6 text-muted-foreground">{text.subtitle}</p>

          <form noValidate onSubmit={submit} className="mt-8 grid gap-5 border-t border-line pt-8">
            <FormField label={copy.fields.email} htmlFor="email" error={errors.email}>
              <Input id="email" type="email" inputMode="email" autoComplete="email" autoFocus className="h-10" value={email} aria-invalid={!!errors.email} placeholder={copy.fields.emailPlaceholder}
                onChange={e => { setEmail(e.target.value); setErrors(v => ({ ...v, email: undefined })); }}/>
            </FormField>
            {!resetting && <div className="relative">
              <FormField label={copy.fields.password} htmlFor="password" error={errors.password}>
                <PasswordInput id="password" className="h-10" autoComplete="current-password" value={password} aria-invalid={!!errors.password}
                  onChange={e => { setPassword(e.target.value); setErrors(v => ({ ...v, password: undefined })); }}/>
              </FormField>
              {/* Sits on the label row, outside the <label> so it stays its own control. */}
              <Button type="button" variant="link" className="absolute right-0 top-0 h-5 p-0 text-sm font-medium" onClick={() => switchMode('reset')}>{copy.signIn.forgot}</Button>
            </div>}
            <Button size="lg" className="mt-1 w-full" disabled={busy} type="submit">
              {busy && <Loader2 className="animate-spin motion-reduce:animate-none"/>}
              {leaving ? copy.signIn.leaving : busy && resetting ? copy.reset.sending : text.action}
            </Button>
          </form>

          {resetting
            ? <Button variant="link" className="mt-5 h-auto p-0 text-sm" onClick={() => switchMode('login')}>{copy.reset.back}</Button>
            : <p className="mt-8 border-t border-line pt-5 text-sm leading-5 text-muted-foreground">{copy.noAccount}{' '}
              <a href={copy.contactUrl} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">{copy.contact}</a>
            </p>}
          {process.env.NODE_ENV === 'development' && <Button type="button" variant="link" className="mt-3 h-auto p-0 text-[13px] font-normal text-muted-foreground" onClick={() => location.assign('/auth/local')}>{copy.local}</Button>}
        </div>
      </div>
      <div className="relative shrink-0 border-t border-line px-4 py-4 sm:px-12 xl:px-[72px]">
        <Cross className="-right-[6px] -top-[6px] hidden lg:block"/>
        <p className="font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-muted-ink">
          {copy.footer} · <a href={copy.contactUrl} target="_blank" rel="noreferrer" className="hover:text-ink hover:underline">{copy.contactSite}</a>
        </p>
      </div>
    </section>
    <Showcase/>
  </main>;
}
