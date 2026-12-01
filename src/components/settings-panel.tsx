'use client';
import { useState } from 'react';
import { Check, Cloud, Loader2, LogIn, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { type AppState, type Workspace } from '@/lib/types';
import { FormField } from './form-field';

export function SettingsPanel({ state, workspace, busy, save, signOut, signingOut }: { state: AppState; workspace: Workspace; busy: boolean; save: (name: string) => Promise<unknown>; signOut: () => void; signingOut: boolean }) {
  const [name, setName] = useState(state.settings.name); const [nameError, setNameError] = useState('');
  const unchanged = name.trim() === state.settings.name;
  return <div className="grid items-start gap-6 lg:grid-cols-2">
    <Card className="shadow-none"><CardHeader><CardTitle className="text-sm">Restaurant details</CardTitle><CardDescription className="text-xs">A familiar home for all your screens.</CardDescription></CardHeader><CardContent>
      <form noValidate className="space-y-4" onSubmit={e => { e.preventDefault(); if (!name.trim()) { setNameError('Enter a restaurant name.'); return; } void save(name.trim()).catch(() => {}); }}>
        <FormField label="Restaurant name" htmlFor="restaurant-name" error={nameError}><Input id="restaurant-name" value={name} aria-invalid={!!nameError} onChange={e => { setName(e.target.value); setNameError(''); }} maxLength={80}/></FormField>
        <Button disabled={busy || unchanged} type="submit">{busy ? <Loader2 className="animate-spin"/> : unchanged && <Check/>}{busy ? 'Saving…' : unchanged ? 'Saved' : 'Save details'}</Button>
      </form>
    </CardContent></Card>
    <Card className="shadow-none"><CardHeader><CardTitle className="flex items-center gap-2 text-sm"><Cloud className="size-4"/>Storage & connection</CardTitle><CardDescription className="text-xs">{workspace.mode === 'cloud' ? 'Your authenticated Supabase workspace.' : 'You’re working locally on this computer.'}</CardDescription></CardHeader><CardContent className="space-y-4 text-xs leading-relaxed text-muted-foreground">
      <p>{workspace.mode === 'cloud' ? 'Media is stored in your private Supabase bucket. Each TV downloads only its published playlist.' : 'Uploads and playlists are saved in the project’s .menucast folder. Sign in to use Supabase. Local content is separate and is not automatically copied to the cloud.'}</p>
      <div className="flex items-center justify-between rounded-lg border p-3"><span>Workspace</span><Badge variant="secondary">{workspace.mode === 'cloud' ? <><Check className="size-3"/>Cloud, signed in</> : 'Local demo'}</Badge></div>
      <p>The standalone TV player checks for updates every 15 seconds and reports status every 30 seconds.</p>
      <Button variant="outline" disabled={signingOut} onClick={signOut}>{signingOut ? <Loader2 className="animate-spin"/> : workspace.email ? <LogOut/> : <LogIn/>}{workspace.email ? 'Sign out' : 'Sign in to cloud workspace'}</Button>
    </CardContent></Card>
  </div>;
}
