'use client';
import { useId, useRef, useState } from 'react';
import { Check, CloudDownload, Link2, Loader2, Radio, TriangleAlert, Tv, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useNow } from '@/hooks/use-now';
import { businessStatus, isSynced, screenState } from '@/lib/status';
import { defaultLayout, FITS, type AppState, type Fit, type Layout, type Orientation, type Screen, type ScreenStatus } from '@/lib/types';
import { t } from '@/i18n';
import { cn } from 'cn';
import { DiscardDialog, useDiscardGuard } from './discard-dialog';
import { FormField } from './form-field';
import { LayoutPicker } from './layout-picker';
import { Note } from './page';
import { playlistMedia, ScreenPicture, SECTION_LABEL } from './screens-view';
import { firstPicture, isPortrait } from './tv-preview';

const copy = t.screens.dialog;
const CODE_LENGTH = 6;
type Step = 1 | 2 | 3;
type SaveValue = Record<string, unknown> & { type: string; id?: string };

// ---- Small pieces -----------------------------------------------------------------------------------------------

/** A shadcn Select with its options; the trigger shows the chosen label. */
function Picker({ id, label, value, onChange, options, className }: { id?: string; label?: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; className?: string }) {
  return <Select value={value} onValueChange={next => { if (next) onChange(next as string); }}>
    <SelectTrigger id={id} aria-label={label} className={cn('h-[34px] w-full', className)}><SelectValue>{options.find(o => o.value === value)?.label || copy.choose}</SelectValue></SelectTrigger>
    <SelectContent>{options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
  </Select>;
}

/** A segmented control: label (and hint) on the left, choices on the right. */
function Segmented<T extends string>({ label, hint, value, onChange, options, extra, className }: { label: string; hint?: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[]; extra?: React.ReactNode; className?: string }) {
  const id = useId();
  return <div className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2', className)}>
    <div className="min-w-0">
      <p id={id} className="text-sm font-medium leading-5">{label}</p>
      {hint && <p className="text-[13px] leading-[18px] text-muted-foreground">{hint}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Tabs value={value} onValueChange={next => onChange(next as T)}>
        <TabsList aria-labelledby={id}>{options.map(option => <TabsTrigger key={option.value} value={option.value}>{option.label}</TabsTrigger>)}</TabsList>
      </Tabs>
      {extra}
    </div>
  </div>;
}

/** Six boxes with a dash after the third, like the TV shows it. Typing moves on; pasting the whole code fills every box. */
function CodeBoxes({ id, value, onChange, invalid }: { id: string; value: string[]; onChange: (next: string[]) => void; invalid: boolean }) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (index: number) => { const box = boxes.current[Math.max(0, Math.min(CODE_LENGTH - 1, index))]; box?.focus(); box?.select(); };
  function fill(start: number, text: string) {
    let chars = text.toUpperCase().replace(/[^A-Z0-9]/g, '').split('');
    const next = [...value];
    if (!chars.length) { next[start] = ''; onChange(next); return; }
    // Typed beside the old character instead of over it: keep only the new one.
    if (chars.length === 2 && value[start] && chars.includes(value[start])) chars = [chars[0] === value[start] ? chars[1] : chars[0]];
    // A whole code pasted anywhere starts at the first box.
    const from = chars.length >= CODE_LENGTH ? 0 : start;
    chars.slice(0, CODE_LENGTH - from).forEach((char, k) => { next[from + k] = char; });
    onChange(next);
    focus(from + chars.length);
  }
  function key(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !value[index] && index > 0) { event.preventDefault(); const next = [...value]; next[index - 1] = ''; onChange(next); focus(index - 1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); focus(index - 1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); focus(index + 1); }
  }
  return <div className="flex items-center gap-1.5 sm:gap-2">
    {value.map((char, index) => <div key={index} className="contents">
      {index === CODE_LENGTH / 2 && <span aria-hidden className="w-2 text-center text-muted-foreground">–</span>}
      <Input ref={element => { boxes.current[index] = element; }} id={index === 0 ? id : undefined} value={char}
        onChange={event => fill(index, event.target.value)} onKeyDown={event => key(index, event)} onFocus={event => event.target.select()}
        aria-label={copy.codeBox(index + 1)} aria-invalid={invalid && !char} autoComplete="off" autoCapitalize="characters" spellCheck={false} inputMode="text"
        className="h-12 w-10 px-0 text-center font-mono text-xl uppercase sm:w-11"/>
    </div>)}
  </div>;
}

/** The dark TV the person is looking at, echoing what they type. */
function TvCode({ code }: { code: string[] }) {
  return <div aria-hidden className="flex aspect-video flex-col items-center justify-center gap-1 rounded-[4px] bg-[#0B0B10] text-white ring-1 ring-ink/80">
    <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/60">{copy.onTv}</span>
    <span className="font-mono text-3xl tracking-[0.12em] sm:text-4xl">
      {code.map((char, index) => <span key={index}>{index === CODE_LENGTH / 2 && <span className="text-white/50">-</span>}<span className={char ? '' : 'text-white/25'}>{char || '·'}</span></span>)}
    </span>
  </div>;
}

/** The three steps as a ruled strip across the top of the dialog: mono numbers, the current one underlined in ink. */
function Stepper({ step }: { step: Step }) {
  return <ol aria-label={copy.stepper} className="-mx-6 -mt-6 mb-2 grid grid-cols-3 divide-x divide-line border-b border-line">
    {copy.steps.map((title, index) => {
      const n = index + 1, done = n < step, current = n === step;
      return <li key={title} aria-current={current ? 'step' : undefined}
        className={cn('relative flex min-w-0 items-center gap-2 px-4 py-3 text-[13px] leading-[18px]', current ? 'bg-soft font-medium text-foreground' : 'text-muted-foreground')}>
        <span aria-hidden className="flex w-5 shrink-0 font-mono text-[11px] tracking-[0.08em] tnum">{done ? <Check className="size-3.5" strokeWidth={2}/> : String(n).padStart(2, '0')}</span>
        <span className={cn('min-w-0 truncate', !current && 'hidden sm:inline')}>{title}</span>
        <span className="sr-only">{done ? ` (${copy.stepDone})` : current ? ` (${copy.stepNow})` : ''}</span>
        {current && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 bg-ink"/>}
      </li>;
    })}
  </ol>;
}

/** A ruled dialog section: a hairline edge to edge on top, an optional mono caps label. */
function Section({ label, className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  const id = useId();
  return <section aria-labelledby={label ? id : undefined} className={cn('-mx-6 grid gap-4 border-t border-line px-6 py-5', className)}>
    {label && <h3 id={id} className={SECTION_LABEL}>{label}</h3>}
    {children}
  </section>;
}

function CheckItem({ done, active, title, children }: { done: boolean; active?: boolean; title: string; children?: React.ReactNode }) {
  return <li className="flex gap-3 border-b border-line py-3 last:border-b-0">
    <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full', done ? 'bg-live text-white' : active ? 'bg-primary text-primary-foreground' : 'ring-1 ring-line-strong')}>
      {done ? <Check className="size-3.5" strokeWidth={2}/> : active ? <CloudDownload className="size-3.5" strokeWidth={2}/> : null}
    </span>
    <div className="min-w-0 flex-1 pt-0.5">
      <p className={cn('text-sm font-medium leading-5', !done && !active && 'text-muted-foreground')}>{title}<span className="sr-only"> ({done ? copy.check.done : copy.check.todo})</span></p>
      {children}
    </div>
  </li>;
}

/** Step 3: the TV was claimed; follow it until it shows the menu. */
function GoingLive({ screen, status, name, playlistName, state, now }: { screen?: Screen; status?: ScreenStatus; name: string; playlistName: string; state: AppState; now: number }) {
  const synced = !!screen && isSynced(screen, status);
  const live = !!screen && !!status && now > 0 ? screenState(screen, status, now) : undefined;
  const total = status?.total || 0;
  return <div className="space-y-4">
    <ul>
      <CheckItem done title={copy.check.paired}/>
      <CheckItem done title={copy.check.sent}/>
      <CheckItem done={synced} active={!synced} title={copy.check.saving}>
        {!synced && (total ? <div className="mt-2 flex items-center gap-3">
          <Progress value={Math.min(100, Math.round((status!.cached / total) * 100))} aria-label={copy.check.saving} className="flex-1"/>
          <span className="shrink-0 text-[13px] text-muted-foreground tnum">{copy.check.of(status!.cached, total)}</span>
        </div> : <p className="mt-0.5 text-[13px] text-muted-foreground">{copy.check.waiting}</p>)}
      </CheckItem>
      <CheckItem done={live === 'live' || live === 'paused'} title={live === 'paused' ? copy.check.resting(businessStatus(state.schedule, new Date(now)).text) : copy.check.live(playlistName)}/>
    </ul>
    <Note icon={WifiOff} tone="neutral">{copy.afterNote(name)}</Note>
  </div>;
}

// ---- The dialog -------------------------------------------------------------------------------------------------

/**
 * Connect a TV in three steps (code → what it shows → on air), or create a screen with a link, or edit one.
 * Pairing keeps the dialog open: `save` resolves with the new screen id and step 3 follows it.
 */
export function ScreenDialog({ screen, state, statuses, busy, close, save }: {
  screen: Screen | 'new'; state: AppState; statuses: ScreenStatus[]; busy: boolean; close: () => void;
  save: (value: SaveValue) => Promise<string | undefined>;
}) {
  const existing = screen === 'new' ? null : screen;
  const now = useNow();
  const ids = { code: useId(), name: useId(), location: useId(), playlist: useId(), turn: useId(), audio: useId(), layout: useId() };
  const [initial] = useState(() => {
    const playlistId = existing?.playlistId || state.playlists[0]?.id || '';
    return {
      name: existing?.name || '', location: existing?.location || '', playlistId,
      fit: existing?.fit || 'contain' as Fit, muted: existing?.muted ?? true, orientation: existing?.orientation || 'landscape' as Orientation,
      custom: !!existing?.layout, layout: existing?.layout || state.playlists.find(p => p.id === playlistId)?.layout || defaultLayout,
    };
  });
  const [form, setForm] = useState(initial);
  const [code, setCode] = useState<string[]>(() => Array(CODE_LENGTH).fill(''));
  const [step, setStep] = useState<Step>(existing ? 2 : 1);
  const [byLink, setByLink] = useState(false);
  const [pairedId, setPairedId] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ code?: string; name?: string; submit?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  const set = (change: Partial<typeof initial>) => setForm(current => ({ ...current, ...change }));
  const dirty = step !== 3 && (JSON.stringify(form) !== JSON.stringify(initial) || code.some(Boolean));
  const { requestClose, guard } = useDiscardGuard(dirty, close);
  const playlist = state.playlists.find(p => p.id === form.playlistId);
  const playlistLayout: Layout = playlist?.layout || defaultLayout;
  const working = busy || submitting;
  const portrait = isPortrait(form.orientation);
  const pairing = !existing && !byLink;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (step === 1) {
      if (code.some(char => !char)) { setErrors({ code: copy.codeMissing }); return; }
      setErrors({}); setStep(2); return;
    }
    if (step !== 2 || working) return;
    if (!form.name.trim()) { setErrors({ name: copy.nameMissing }); return; }
    if (!form.playlistId) return;
    // Field names match the server's createScreen / updateScreen / pair input exactly.
    const fields = { name: form.name, location: form.location, playlistId: form.playlistId, fit: form.fit, muted: form.muted, orientation: form.orientation, layout: form.custom ? form.layout : null };
    setErrors({}); setSubmitting(true);
    try {
      if (existing) await save({ type: 'updateScreen', id: existing.id, ...fields });
      else if (byLink) await save({ type: 'createScreen', ...fields });
      else { const id = await save({ type: 'createScreen', ...fields, pairCode: code.join('') }); setPairedId(id || null); setStep(3); }
    } catch {
      // The reason is already in a toast; this keeps the form open with a way forward.
      setErrors({ submit: pairing ? copy.pairFailed : copy.saveFailed });
    } finally { setSubmitting(false); }
  }

  const title = existing ? copy.editTitle(existing.name) : byLink ? copy.linkTitle : copy.steps[step - 1];
  const description = existing ? copy.editText : byLink ? copy.linkText : copy.texts[step - 1];
  const paired = pairedId ? state.screens.find(s => s.id === pairedId) : undefined;
  const turnOptions = (portrait ? ['portrait-right', 'portrait-left'] as const : ['landscape', 'upside-down'] as const).map(value => ({ value, label: t.screens.turn[value] }));

  return <Dialog open onOpenChange={open => { if (!open) requestClose(); }}><DialogContent className="sm:max-w-[520px]" showCloseButton={false}>
    <DialogHeader className="gap-3">
      {pairing && <Stepper step={step}/>}
      <div className="space-y-1"><DialogTitle className="break-words">{title}</DialogTitle><DialogDescription>{description}</DialogDescription></div>
    </DialogHeader>

    <form noValidate className="grid" onSubmit={event => void submit(event)}>
      {step === 1 && <>
        <Section><TvCode code={code}/></Section>
        <Section>
          <FormField label={copy.codeLabel} htmlFor={ids.code} error={errors.code}>
            <CodeBoxes id={ids.code} value={code} invalid={!!errors.code} onChange={next => { setCode(next); if (errors.code) setErrors({}); }}/>
          </FormField>
          <Note icon={Tv}>{copy.codeNote}</Note>
        </Section>
        <Section className="py-4">
          <Button type="button" variant="link" className="h-auto justify-start gap-1.5 whitespace-normal p-0 text-left text-[13px]" onClick={() => { setByLink(true); setErrors({}); setStep(2); }}>
            <Link2 strokeWidth={1.75}/>{copy.byLink}
          </Button>
        </Section>
      </>}

      {step === 2 && <>
        <Section label={copy.sections.preview}>
          <div aria-label={copy.preview} role="img">
            <ScreenPicture media={firstPicture(playlistMedia(state, playlist))} orientation={form.orientation}/>
          </div>
        </Section>
        <Section label={copy.sections.details}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={copy.name} htmlFor={ids.name} error={errors.name}>
              <Input id={ids.name} value={form.name} aria-invalid={!!errors.name} maxLength={80} placeholder={copy.namePlaceholder}
                onChange={event => { set({ name: event.target.value }); if (errors.name) setErrors({}); }}/>
            </FormField>
            <FormField label={copy.where} htmlFor={ids.location}>
              <Input id={ids.location} value={form.location} maxLength={100} placeholder={copy.wherePlaceholder} onChange={event => set({ location: event.target.value })}/>
            </FormField>
          </div>
          <FormField label={copy.playlist} htmlFor={ids.playlist} hint={state.playlists.length ? undefined : copy.noPlaylists}>
            <Picker id={ids.playlist} value={form.playlistId} onChange={playlistId => set({ playlistId })}
              options={state.playlists.map(p => ({ value: p.id, label: copy.playlistOption(p.name, p.publishedAt ? p.version : 0) }))}/>
          </FormField>
        </Section>
        {/* One setting per row, rows separated by hairlines. */}
        <Section label={copy.sections.display} className="gap-1 pb-2">
          <div className="divide-y divide-line">
            <Segmented className="py-3" label={copy.mount} value={portrait ? 'portrait' : 'landscape'} onChange={axis => set({ orientation: axis === 'portrait' ? 'portrait-right' : 'landscape' })}
              options={[{ value: 'landscape', label: copy.mountAxis.landscape }, { value: 'portrait', label: copy.mountAxis.portrait }]}
              extra={<Picker id={ids.turn} label={copy.turn} value={form.orientation} onChange={orientation => set({ orientation: orientation as Orientation })} options={turnOptions} className="w-auto min-w-[150px]"/>}/>
            <Segmented className="py-3" label={copy.image} hint={copy.imageHint} value={form.fit} onChange={fit => set({ fit })} options={FITS.map(value => ({ value, label: t.screens.fit[value] }))}/>
            <div className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0"><Label htmlFor={ids.audio} className="text-sm font-medium leading-5">{copy.audio}</Label><p className="text-[13px] leading-[18px] text-muted-foreground">{copy.audioHint}</p></div>
              <Switch id={ids.audio} checked={form.muted} onCheckedChange={muted => set({ muted })}/>
            </div>
            <div className="grid gap-3 py-3">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0"><Label htmlFor={ids.layout} className="text-sm font-medium leading-5">{copy.ownLayout}</Label>
                  <p className="text-[13px] leading-[18px] text-muted-foreground">{form.custom ? copy.ownLayoutOn : copy.followLayout(t.screens.layout[playlistLayout.type])}</p></div>
                <Switch id={ids.layout} checked={form.custom} onCheckedChange={custom => set(custom && !existing?.layout ? { custom, layout: playlistLayout } : { custom })}/>
              </div>
              {form.custom && <LayoutPicker value={form.layout} onChange={layout => set({ layout })}/>}
            </div>
          </div>
        </Section>
        {errors.submit && <Section><Note icon={TriangleAlert} tone="review">{errors.submit}</Note></Section>}
      </>}

      {step === 3 && <Section label={copy.sections.progress}>
        <GoingLive screen={paired} status={statuses.find(s => s.id === pairedId)} name={paired?.name || form.name} playlistName={paired?.manifest?.playlistName || playlist?.name || ''} state={state} now={now}/>
      </Section>}

      <DialogFooter>
        {step === 1 && <><Button type="button" variant="outline" onClick={requestClose}>{t.common.cancel}</Button><Button type="submit">{t.common.next}</Button></>}
        {step === 2 && <>
          <Button type="button" variant="outline" disabled={submitting} onClick={() => { if (existing) requestClose(); else { setByLink(false); setErrors({}); setStep(1); } }}>{existing ? t.common.cancel : t.common.back}</Button>
          <Button type="submit" disabled={working || !form.playlistId}>
            {submitting ? <Loader2 className="animate-spin motion-reduce:animate-none"/> : pairing ? <Radio strokeWidth={1.75}/> : null}
            {submitting ? (pairing ? copy.pairing : t.common.saving) : existing ? t.common.save : byLink ? copy.createWithLink : copy.pairAndGo}
          </Button>
        </>}
        {step === 3 && <Button type="button" variant="outline" onClick={close}>{t.common.close}</Button>}
      </DialogFooter>
    </form>
    <DiscardDialog {...guard}/>
  </DialogContent></Dialog>;
}
