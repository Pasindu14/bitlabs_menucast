'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Check, CircleHelp, Clock, KeyRound, Loader2, LogIn, LogOut, MessageCircle, RefreshCw, RotateCcw, Store, UserRound, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DEFAULT_RESTART } from '@/lib/restart';
import { type AppState, type Workspace } from '@/lib/types';
import { t } from '@/i18n';
import { HelpDialog } from './dashboard-dialogs';
import { FormField } from './form-field';
import { PageHeader, SectionHeader } from './page';
import { Band, Cell, Cells } from './boxes';

const copy = t.settings;

/** One labelled fact: mono caps label on the left, the value on the right (stacked on phones), a hairline below. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5 border-b border-line px-5 py-4 sm:grid-cols-[160px_1fr] sm:gap-4 md:px-6">
    <dt className="font-mono text-[11px] font-medium uppercase leading-5 tracking-[0.12em] text-muted-ink">{label}</dt>
    <dd className="min-w-0 text-sm leading-5">{children}</dd>
  </div>;
}

export function SettingsPage({ state, workspace, busy, save, signOut, signingOut }: { state: AppState; workspace: Workspace; busy: boolean; save: (name: string) => Promise<unknown>; signOut: () => void; signingOut: boolean }) {
  const [name, setName] = useState(state.settings.name); const [nameError, setNameError] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const unchanged = name.trim() === state.settings.name;
  const cloud = workspace.mode === 'cloud';
  const restart = state.schedule.restart ?? DEFAULT_RESTART;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) { setNameError(copy.venue.missing); return; }
    void save(name.trim()).catch(() => {});
  };
  const facts = [
    { icon: RefreshCw, title: copy.info.updates.title, text: copy.info.updates.text },
    { icon: WifiOff, title: copy.info.offline.title, text: copy.info.offline.text },
    { icon: RotateCcw, title: copy.info.restart.title, text: restart.enabled ? copy.info.restart.on(restart.time) : copy.info.restart.off },
    { icon: Clock, title: copy.info.hours.title, text: state.schedule.enabled ? copy.info.hours.on(state.schedule.timezone) : copy.info.hours.off },
  ];

  return <>
    <PageHeader eyebrow={copy.eyebrow(state.settings.name)} title={copy.title} text={copy.text}/>

    <Band flush><Cells className="lg:grid-cols-2">
      <Cell padded={false} title={copy.venue.title} icon={Store} aside={copy.venue.aside}>
        <form noValidate className="flex flex-1 flex-col gap-5 p-5 md:p-6" onSubmit={submit}>
          <FormField label={copy.venue.name} htmlFor="restaurant-name" error={nameError} hint={copy.venue.hint}>
            <Input id="restaurant-name" value={name} aria-invalid={!!nameError} maxLength={80} autoComplete="organization"
              onChange={e => { setName(e.target.value); setNameError(''); }}/>
          </FormField>
          <div className="mt-auto"><Button disabled={busy || unchanged} type="submit">
            {busy ? <Loader2 className="animate-spin motion-reduce:animate-none"/> : unchanged && <Check strokeWidth={1.75}/>}
            {busy ? copy.venue.saving : unchanged ? copy.venue.saved : copy.venue.save}
          </Button></div>
        </form>
      </Cell>

      <Cell padded={false} title={copy.account.title} icon={UserRound}>
        <dl>
          <Row label={copy.account.email}><span className="break-all">{workspace.email || <span className="text-muted-foreground">{copy.account.noEmail}</span>}</span></Row>
          <Row label={copy.account.workspace}>
            <span className="font-medium">{cloud ? copy.account.cloud : copy.account.local}</span>
            <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{cloud ? copy.account.cloudText : copy.account.localText}</p>
          </Row>
        </dl>
        <div className="mt-auto flex flex-wrap gap-2 px-5 py-4 md:px-6">
          {cloud && <Button variant="outline" nativeButton={false} render={<Link href="/account/password"/>}><KeyRound strokeWidth={1.75}/>{copy.account.password}</Button>}
          <Button variant="outline" disabled={signingOut} onClick={signOut}>
            {signingOut ? <Loader2 className="animate-spin motion-reduce:animate-none"/> : workspace.email ? <LogOut strokeWidth={1.75}/> : <LogIn strokeWidth={1.75}/>}
            {workspace.email ? copy.account.signOut : copy.account.signIn}
          </Button>
        </div>
      </Cell>
    </Cells></Band>

    <Band flush aria-label={copy.info.title}>
      <SectionHeader title={copy.info.title} aside={<>
        <Button variant="ghost" size="sm" onClick={() => setHelpOpen(true)}><CircleHelp strokeWidth={1.75}/>{copy.info.help}</Button>
        <Button variant="ghost" size="sm" nativeButton={false} render={<a href={t.login.contactUrl} target="_blank" rel="noreferrer"/>}><MessageCircle strokeWidth={1.75}/>{copy.info.contact}</Button>
      </>}/>
      <Cells className="md:grid-cols-2">
        {facts.map(fact => <Cell key={fact.title} title={fact.title} icon={fact.icon}>
          <p className="text-[13px] leading-5 text-muted-foreground">{fact.text}</p>
        </Cell>)}
      </Cells>
    </Band>

    <HelpDialog open={helpOpen} change={setHelpOpen}/>
  </>;
}
