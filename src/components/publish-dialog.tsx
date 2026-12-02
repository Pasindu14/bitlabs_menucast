'use client';
import { Loader2, Radio, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { t } from '@/i18n';
import { screenState, type ScreenState } from '@/lib/status';
import { defaultLayout, type AppState, type Playlist, type Screen, type ScreenStatus } from '@/lib/types';
import { cn } from 'cn';
import { Eyebrow } from './boxes';
import { Note } from './page';
import { layoutProblem, publishChanges, publishedCopy, type Change } from './playlist-rules';
import { StatusBadge } from './status-badge';
import { firstPicture, isPortrait, TvPreview } from './tv-preview';

const words = t.playlists.publish;
const MAX_LINES = 8;
/** A ruled dialog section: the hairline runs across the dialog's padding, edge to edge. */
const SECTION = '-mx-6 border-t border-line px-6 py-5';
const CAPS = 'font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.12em] text-muted-ink';
const SYMBOL: Record<Change['kind'], { sign: string; className: string }> = {
  add: { sign: '+', className: 'text-live-ink' },
  change: { sign: '~', className: 'text-offline-ink' },
  remove: { sign: '−', className: 'text-review-ink' },
};
const CONSEQUENCE: Record<ScreenState, string> = {
  live: words.consequence.live, updating: words.consequence.live, review: words.consequence.live,
  paused: words.consequence.paused, offline: words.consequence.offline, unpaired: words.consequence.unpaired,
};

function ScreenRow({ screen, status, playlist, now }: { screen: Screen; status?: ScreenStatus; playlist: Playlist; now: number }) {
  const state = screenState(screen, status, now);
  const orientation = screen.manifest?.orientation || screen.orientation || 'landscape';
  const version = !screen.manifest ? words.nowNothing : playlist.publishedAt ? words.nowVersion(playlist.version) : words.nowFirst;
  return <li className="flex items-center gap-3 py-3">
    <div className="flex w-[88px] shrink-0 justify-center">
      <TvPreview media={firstPicture(screen.manifest?.items)} orientation={orientation} dim={state === 'offline' || state === 'paused'} unpaired={state === 'unpaired'}
        className={cn('rounded-[4px]', isPortrait(orientation) ? 'w-[28px]' : 'w-[88px]')}/>
    </div>
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium">{screen.name}</p>
      <p className="truncate text-[13px] text-muted-foreground">{[screen.location, version].filter(Boolean).join(' · ')}</p>
    </div>
    <div className="flex shrink-0 flex-col items-end gap-1 text-right">
      <StatusBadge tone={state}>{t.status.screen[state]}</StatusBadge>
      <span className="hidden max-w-48 text-[13px] leading-[18px] text-muted-foreground sm:block">{CONSEQUENCE[state]}</span>
    </div>
  </li>;
}

/** Confirm with facts: what changes, which screens get it, and what happens to the ones that are off. */
export function PublishDialog({ playlist, state, statuses, now, busy, close, confirm }: {
  playlist: Playlist; state: AppState; statuses: ScreenStatus[]; now: number; busy: boolean; close: () => void; confirm: () => Promise<void>;
}) {
  const screens = state.screens.filter(s => s.playlistId === playlist.id);
  const copy = publishedCopy(playlist, state.screens);
  const lines = publishChanges(playlist, state.media, copy);
  const own = screens.filter(s => s.layout && s.manifest).map(s => s.name);
  // The server refuses a layout that lacks what it needs; say so here instead of after the click.
  const kinds = playlist.items.map(item => ({ type: state.media.find(m => m.id === item.mediaId)?.type, zone: item.zone }));
  const blocked = !playlist.items.length ? { text: t.playlists.editor.errors.empty }
    : screens.map(s => ({ screen: s, problem: layoutProblem(s.layout || playlist.layout || defaultLayout, kinds) })).filter(x => x.problem)
      .map(x => ({ text: t.playlists.editor.problems[x.problem!], screen: x.screen.layout ? x.screen.name : undefined }))[0];

  return <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
    <DialogContent showCloseButton={false} className="gap-0 sm:max-w-[560px]">
      <DialogHeader className="gap-2 pb-5">
        <Eyebrow>{words.eyebrow}</Eyebrow>
        <DialogTitle className="break-words">{words.title(playlist.name, playlist.version + 1)}</DialogTitle>
        <DialogDescription className="sr-only">{words.summary(screens.length)}</DialogDescription>
      </DialogHeader>

      {/* Ruled sections: a hairline across the dialog, a mono caps label, then the facts. */}
      <section aria-labelledby="publish-changes" className={SECTION}>
        <h3 id="publish-changes" className={CAPS}>{words.changes}</h3>
        {!copy && !!lines.length && <p className="mt-2 text-[13px] text-muted-foreground">{words.first}</p>}
        {!lines.length ? <p className="mt-3 text-sm text-muted-foreground">{words.none}</p>
          : <ul className="mt-3 divide-y divide-line border-y border-line">
            {lines.slice(0, MAX_LINES).map((line, i) => <li key={i} className="flex gap-3 py-2 text-sm leading-5">
              <span aria-hidden className={cn('w-3 shrink-0 text-center font-mono font-semibold', SYMBOL[line.kind].className)}>{SYMBOL[line.kind].sign}</span>
              <span className="sr-only">{t.playlists.changes.symbols[line.kind]}: </span>
              <span className="min-w-0 break-words">{line.text}</span>
            </li>)}
            {lines.length > MAX_LINES && <li className="py-2 pl-6 text-[13px] text-muted-foreground">{words.more(lines.length - MAX_LINES)}</li>}
          </ul>}
        {!!own.length && <p className="mt-3 text-[13px] text-muted-foreground">{words.ownLayout(own)}</p>}
      </section>

      <section aria-labelledby="publish-screens" className={SECTION}>
        <h3 id="publish-screens" className={CAPS}>{screens.length ? words.goesTo(screens.length) : words.summary(0)}</h3>
        {screens.length ? <ul className="mt-3 divide-y divide-line border-y border-line">{screens.map(screen => <ScreenRow key={screen.id} screen={screen} status={statuses.find(s => s.id === screen.id)} playlist={playlist} now={now}/>)}</ul>
          : <p className="mt-3 text-sm text-muted-foreground">{words.noScreens}</p>}
      </section>

      <div className={SECTION}>
        {blocked ? <Note icon={ShieldCheck} tone="review"><span role="alert">{words.blocked(blocked.text, 'screen' in blocked ? blocked.screen : undefined)}</span></Note>
          : <Note icon={ShieldCheck}>{words.note}</Note>}
      </div>

      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={close}>{t.common.cancel}</Button>
        <Button disabled={busy || !!blocked} onClick={() => void confirm()}>
          {busy ? <Loader2 className="animate-spin"/> : <Radio strokeWidth={1.75}/>}{busy ? words.publishing : words.confirm(screens.length)}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
