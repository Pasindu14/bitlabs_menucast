'use client';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField, isEmail } from '@/components/form-field';
import { PasswordInput } from '@/components/password-input';
import { Logo } from '@/components/logo';
import { LoginShowcase } from '@/components/login-showcase';
import { Cross, Eyebrow } from '@/components/boxes';
import { createClient } from '@/utils/supabase/client';
import { t } from '@/i18n';

// Accounts are created by Bitlabs in Supabase; there is no public sign-up.
type Mode = 'login' | 'reset';
type Errors = { email?: string; password?: string };

const copy = t.login;
// One shared id so a retry replaces the previous toast instead of stacking.
const TOAST_ID = 'auth';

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
    <LoginShowcase/>
  </main>;
}
