'use client';
import { useState } from 'react';
import { ArrowLeft, Loader2, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { FormField, isEmail } from '@/components/form-field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { createClient } from '@/utils/supabase/client';
export default function Login() {
  const [mode, setMode] = useState('login'); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setMessage('');
    const next: { email?: string; password?: string } = {};
    if (!isEmail(email)) next.email = 'Enter a valid email address.';
    if (mode !== 'reset' && password.length < (mode === 'signup' ? 8 : 1)) next.password = mode === 'signup' ? 'Use at least 8 characters.' : 'Enter your password.';
    setErrors(next); if (next.email || next.password) return;
    setBusy(true);
    try {
      const supabase = createClient();
      if (mode === 'signup') { const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } }); if (error) throw error; if (data.session) location.href = '/'; else setMessage('Check your email to confirm your account, then return here to sign in.'); }
      else if (mode === 'reset') { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/account/password` }); if (error) throw error; setMessage('If this account exists, you’ll receive a password reset link.'); }
      else { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw error; location.href = '/'; }
    } catch (error) { setMessage((error as Error).message); } finally { setBusy(false); }
  }
  return <main className="flex min-h-screen items-center justify-center bg-[#eff3e9] p-5"><div className="w-full max-w-md"><div className="mb-7 flex items-center justify-center gap-3"><div className="brand-icon"><Monitor/></div><span className="text-2xl font-semibold tracking-tight">bitlabs<span className="text-primary">.</span> <span className="font-normal">MenuCast</span></span></div><Card className="shadow-sm"><CardHeader><CardTitle className="text-xl">Your screens. One home.</CardTitle><CardDescription>Sign in to manage your restaurant’s cloud workspace.</CardDescription></CardHeader><CardContent className="space-y-5"><Tabs value={mode === 'reset' ? 'login' : mode} onValueChange={setMode}><TabsList className="w-full"><TabsTrigger value="login" className="flex-1">Sign in</TabsTrigger><TabsTrigger value="signup" className="flex-1">Create account</TabsTrigger></TabsList></Tabs><form noValidate onSubmit={submit} className="space-y-4"><FormField label="Email address" htmlFor="email" error={errors.email}><Input id="email" type="email" autoComplete="email" value={email} aria-invalid={!!errors.email} onChange={e => { setEmail(e.target.value); setErrors(v => ({ ...v, email: undefined })); }} placeholder="you@restaurant.com"/></FormField>{mode !== 'reset' && <FormField label="Password" htmlFor="password" error={errors.password}><Input id="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} aria-invalid={!!errors.password} onChange={e => { setPassword(e.target.value); setErrors(v => ({ ...v, password: undefined })); }}/></FormField>}{message && <Alert><AlertDescription>{message}</AlertDescription></Alert>}<Button className="w-full" disabled={busy} type="submit">{busy && <Loader2 className="animate-spin"/>}{mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}</Button></form><Button variant="link" className="h-auto p-0 text-xs" onClick={() => setMode(mode === 'reset' ? 'login' : 'reset')}>{mode === 'reset' ? 'Back to sign in' : 'Forgot your password?'}</Button></CardContent></Card><Button variant="ghost" className="mt-4 w-full text-xs" onClick={() => { location.href = '/'; }}><ArrowLeft/>Back to workspace</Button></div></main>;
}
