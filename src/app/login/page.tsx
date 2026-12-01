'use client';
import { useState } from 'react';
import Image from 'next/image';
import { CalendarClock, Loader2, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField, isEmail } from '@/components/form-field';
import { PasswordInput } from '@/components/password-input';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { createClient } from '@/utils/supabase/client';

// Accounts are created by Bitlabs in Supabase; there is no public sign-up.
type Mode = 'login' | 'reset';

// One shared id so a retry replaces the previous toast instead of stacking.
const TOAST_ID = 'auth';
const failureTitle: Record<Mode, string> = { login: 'Sign in failed', reset: 'Could not send the reset link' };

const copy: Record<Mode, { title: string; subtitle: string; action: string }> = {
  login: { title: 'Welcome back', subtitle: 'Sign in to manage your menus and screens.', action: 'Sign in' },
  reset: { title: 'Reset your password', subtitle: 'We’ll email you a link to choose a new one.', action: 'Send reset link' },
};

const features = [
  { icon: WifiOff, title: 'Keeps playing offline', text: 'Every screen caches its menu, so the show goes on when Wi-Fi drops.' },
  { icon: RefreshCw, title: 'Update every TV at once', text: 'Change a price or a photo and all your screens follow in seconds.' },
  { icon: CalendarClock, title: 'Right menu, right time', text: 'Breakfast, lunch and dinner switch on their own with business hours.' },
];

function Logo({ size = 40, dark = false }: { size?: number; dark?: boolean }) {
  return <div className="flex items-center gap-3">
    <Image src="/bitlabs-logo.png" alt="Bitlabs" width={size} height={Math.round(size * 710 / 639)} loading="eager"/>
    <div className="leading-none">
      <p className={`text-xl font-semibold tracking-tight ${dark ? 'text-white' : 'text-foreground'}`}>Bitlabs<span className="text-[#FE4E00]">.</span></p>
      <p className={`mt-1 text-xs font-medium uppercase tracking-[0.24em] ${dark ? 'text-white/50' : 'text-muted-foreground'}`}>MenuCast</p>
    </div>
  </div>;
}

function Showcase() {
  return <aside className="relative hidden overflow-hidden bg-[#111111] text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between lg:gap-6 lg:p-10 xl:px-16">
    {/* Pixel dot grid and a soft brand glow, echoing the pixel "B" logo. */}
    <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]"/>
    <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-[#FE4E00] opacity-25 blur-[140px]"/>
    <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 size-[420px] rounded-full bg-[#FE4E00] opacity-10 blur-[120px]"/>

    <div className="relative"><Logo size={44} dark/></div>

    <div className="relative mx-auto w-full max-w-xl">
      <Badge variant="outline" className="mb-6 gap-2 border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80"><span className="size-1.5 rounded-full bg-[#FE4E00]"/>Digital menu boards for restaurants</Badge>
      <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight xl:text-5xl">Your menus.<br/><span className="text-[#FE4E00]">Every screen.</span></h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">Upload once, play everywhere. MenuCast keeps every TV in your restaurant fresh, on time and always on.</p>

      <div className="relative mt-8 max-w-[max(18rem,calc((100vh-34rem)*1.7))] [@media(max-height:640px)]:hidden">
        <div className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-2.5 shadow-[0_30px_80px_-20px_rgba(254,78,0,0.35)]">
          <div className="relative aspect-video overflow-hidden rounded-lg">
            <Image src="/demo/morning.svg" alt="A MenuCast breakfast menu playing on a TV" fill sizes="(min-width: 1280px) 576px, 45vw" className="object-cover" loading="eager"/>
          </div>
        </div>
        <div className="mx-auto h-5 w-16 bg-gradient-to-b from-[#1b1b1b] to-[#151515]"/>
        <div className="mx-auto h-1.5 w-40 rounded-full bg-[#1f1f1f]"/>
        <div className="absolute -top-4 left-8 flex items-center gap-2 rounded-full border border-white/10 bg-[#111111]/90 px-3 py-1.5 text-xs text-white/80 shadow-lg backdrop-blur"><span className="size-2 rounded-full bg-emerald-400"/>4 screens online</div>
        <div className="absolute -right-4 bottom-14 flex items-center gap-2 rounded-full border border-white/10 bg-[#111111]/90 px-3 py-1.5 text-xs text-white/80 shadow-lg backdrop-blur [@media(max-height:780px)]:hidden"><RefreshCw className="size-3 text-[#FE4E00]"/>Synced just now</div>
      </div>
    </div>

    <div className="relative grid gap-6 xl:grid-cols-3 [@media(max-height:780px)]:hidden">
      {features.map(({ icon: Icon, title, text }) => <div key={title} className="flex gap-3 xl:block">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5"><Icon className="size-4 text-[#FE4E00]"/></div>
        <div className="xl:mt-3"><p className="text-sm font-medium">{title}</p><p className="mt-1 text-xs leading-relaxed text-white/60">{text}</p></div>
      </div>)}
    </div>
  </aside>;
}

export default function Login() {
  const [mode, setMode] = useState<Mode>('login'); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [leaving, setLeaving] = useState(false); const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  async function submit(event: React.FormEvent) {
    event.preventDefault(); toast.dismiss(TOAST_ID);
    const next: { email?: string; password?: string } = {};
    if (!isEmail(email)) next.email = 'Enter a valid email address.';
    if (mode !== 'reset' && !password) next.password = 'Enter your password.';
    setErrors(next); if (next.email || next.password) return;
    setBusy(true);
    try {
      const supabase = createClient();
      if (mode === 'reset') { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/account/password` }); if (error) throw error; toast.success('Check your email', { id: TOAST_ID, description: 'If this account exists, you’ll receive a password reset link.', duration: 10000 }); }
      else { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw error; setLeaving(true); location.assign('/'); return; }
    } catch (error) {
      const { code, message } = error as Error & { code?: string };
      toast.error(failureTitle[mode], { id: TOAST_ID, description: code === 'invalid_credentials' ? 'Wrong email or password. Check them and try again.' : message, duration: 6000 });
    }
    setBusy(false);
  }
  const switchMode = (next: Mode) => { setMode(next); toast.dismiss(TOAST_ID); setErrors({}); };
  const text = copy[mode];

  return <main className="grid min-h-screen bg-[#faf9f7] lg:grid-cols-[1.15fr_1fr]">
    <Showcase/>
    <section className="flex min-h-screen flex-col px-6 py-8 sm:px-10">
      <div className="lg:hidden"><Logo/></div>
      <div className="flex flex-1 items-center justify-center py-10">
        <div key={mode} className="w-full max-w-sm animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
          <h2 className="text-2xl font-semibold tracking-tight">{text.title}</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">{text.subtitle}</p>

          <form noValidate onSubmit={submit} className="mt-8 space-y-4">
            <FormField label="Email address" htmlFor="email" error={errors.email}><Input id="email" type="email" autoComplete="email" className="h-10 bg-white" value={email} aria-invalid={!!errors.email} onChange={e => { setEmail(e.target.value); setErrors(v => ({ ...v, email: undefined })); }} placeholder="you@restaurant.com"/></FormField>
            {mode !== 'reset' && <FormField label="Password" htmlFor="password" error={errors.password}><PasswordInput id="password" className="h-10 bg-white" autoComplete="current-password" value={password} aria-invalid={!!errors.password} onChange={e => { setPassword(e.target.value); setErrors(v => ({ ...v, password: undefined })); }}/></FormField>}
            {mode === 'login' && <div className="-mt-2 flex justify-end"><Button type="button" variant="link" className="h-auto p-0 text-xs font-normal text-muted-foreground hover:text-primary" onClick={() => switchMode('reset')}>Forgot password?</Button></div>}
            <Button className="h-10 w-full" disabled={busy} type="submit">{busy && <Loader2 className="animate-spin"/>}{leaving ? 'Opening your dashboard…' : text.action}</Button>
          </form>

          {mode === 'reset'
            ? <Button variant="link" className="mt-4 h-auto p-0 text-xs text-muted-foreground" onClick={() => switchMode('login')}>Back to sign in</Button>
            : <p className="mt-6 text-center text-xs text-muted-foreground">Need an account? Contact Bitlabs.</p>}
          {process.env.NODE_ENV === 'development' && <Button type="button" variant="link" className="mt-2 w-full text-xs text-muted-foreground" onClick={() => { location.assign('/auth/local'); }}>Open the local demo (this computer only)</Button>}
        </div>
      </div>
      <p className="text-center text-xs text-muted-foreground">© Bitlabs · Software &amp; Digital Solutions · <a href="https://bitlabs.it.com" target="_blank" rel="noreferrer" className="hover:text-[#FE4E00]">bitlabs.it.com</a></p>
    </section>
  </main>;
}
