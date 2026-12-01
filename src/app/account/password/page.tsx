'use client';
import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FormField } from '@/components/form-field';
import { PasswordInput } from '@/components/password-input';

const MIN_LENGTH = 8;

export default function Password() {
  const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setMessage('');
    if (password.length < MIN_LENGTH) { setError(`Use at least ${MIN_LENGTH} characters.`); return; }
    setBusy(true);
    try {
      const { error: failure } = await createClient().auth.updateUser({ password });
      if (failure) throw failure;
      // Stay busy until the dashboard replaces this page.
      setSaved(true); location.assign('/');
    } catch (failure) { setMessage((failure as Error).message); setBusy(false); }
  }
  const long = password.length >= MIN_LENGTH;
  return <main className="flex min-h-screen items-center justify-center bg-muted p-5"><Card className="w-full max-w-md animate-in fade-in-0 slide-in-from-bottom-2 duration-300"><CardHeader><CardTitle>Choose a new password</CardTitle></CardHeader><CardContent><form noValidate className="space-y-4" onSubmit={submit}>
    <FormField label="New password" htmlFor="new-password" error={error} hint={<span className={long ? 'flex items-center gap-1 text-emerald-700' : undefined}>{long && <Check className="size-3.5"/>}At least {MIN_LENGTH} characters.</span>}><PasswordInput id="new-password" className="h-10" autoComplete="new-password" autoFocus value={password} aria-invalid={!!error} onChange={e => { setPassword(e.target.value); setError(''); }}/></FormField>
    {message && <Alert variant="destructive"><AlertDescription>{message}</AlertDescription></Alert>}
    <Button className="h-10 w-full" disabled={busy} type="submit">{saved ? <Check/> : busy && <Loader2 className="animate-spin"/>}{saved ? 'Saved. Opening your dashboard…' : busy ? 'Saving…' : 'Save password'}</Button></form></CardContent></Card></main>;
}
