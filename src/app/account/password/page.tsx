'use client';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FormField } from '@/components/form-field';

export default function Password() {
  const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setMessage('');
    if (password.length < 8) { setError('Use at least 8 characters.'); return; }
    setBusy(true); const { error: failure } = await createClient().auth.updateUser({ password }); setBusy(false);
    if (failure) setMessage(failure.message); else location.href = '/';
  }
  return <main className="flex min-h-screen items-center justify-center bg-muted p-5"><Card className="w-full max-w-md"><CardHeader><CardTitle>Choose a new password</CardTitle></CardHeader><CardContent><form noValidate className="space-y-4" onSubmit={submit}>
    <FormField label="New password" htmlFor="new-password" error={error}><Input id="new-password" type="password" autoComplete="new-password" value={password} aria-invalid={!!error} onChange={e => { setPassword(e.target.value); setError(''); }}/></FormField>
    {message && <Alert variant="destructive"><AlertDescription>{message}</AlertDescription></Alert>}
    <Button disabled={busy} type="submit">{busy && <Loader2 className="animate-spin"/>}Save password</Button></form></CardContent></Card></main>;
}
