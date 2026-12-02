'use client';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { t } from '@/i18n';
import { FITS, isPortraitVideo, layoutOptions, needsVideo, type Fit, type Layout, type LayoutType } from '@/lib/types';
import { cn } from 'cn';
import { hasCarousel, timedImages } from './playlist-rules';

const words = t.playlists.picker;
/** Width of a 9:16 column inside a 16:9 screen, in percent. */
export const PORTRAIT_PERCENT = (9 / 16) ** 2 * 100;
/** How each layout stacks its video area and its picture area. */
export const DIRECTION: Partial<Record<LayoutType, string>> = { 'video-top': 'flex-col', 'video-bottom': 'flex-col-reverse', 'video-left': 'flex-row', 'video-right': 'flex-row-reverse', 'video-portrait-left': 'flex-row', 'video-portrait-right': 'flex-row-reverse', 'dual-video': 'flex-row' };
/** The split the layout really uses for its video area, in percent; undefined when it has no split. */
export function videoBasis(layout: Layout) {
  if (isPortraitVideo(layout.type)) return PORTRAIT_PERCENT;
  if (needsVideo(layout.type)) return layout.split;
}

/** A small wireframe of a layout: indigo blocks are video, grey blocks are pictures. */
export function LayoutWireframe({ type, split, className }: { type: LayoutType; split: number; className?: string }) {
  const video = (basis?: number) => <span className="block rounded-[2px] bg-primary" style={basis ? { flex: `0 0 ${basis}%` } : { flex: 1 }}/>;
  const picture = (key?: number) => <span key={key} className="block min-h-0 min-w-0 flex-1 rounded-[2px] bg-[#C9C9D1]"/>;
  const across = type === 'video-left' || type === 'video-right';
  const strip = (count: number) => <span className={cn('flex min-h-0 min-w-0 flex-1 gap-[2px]', across ? 'flex-col' : 'flex-row')}>{Array.from({ length: count }, (_, i) => picture(i))}</span>;
  const body = type === 'fullscreen' || type === 'only-video' ? video()
    : type === 'only-image' ? picture()
    : type === 'carousel' ? strip(3)
    : type === 'dual-video' ? <>{video()}{video(PORTRAIT_PERCENT)}</>
    : <>{video(isPortraitVideo(type) ? PORTRAIT_PERCENT : split)}{strip(isPortraitVideo(type) ? 1 : 2)}</>;
  return <span aria-hidden className={cn('flex aspect-video gap-[2px] rounded-[4px] bg-soft p-[2px] ring-1 ring-line ring-inset', DIRECTION[type], className)}>{body}</span>;
}

/** A segmented control for 2–4 exclusive choices. */
function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[] }) {
  return <Tabs value={value} onValueChange={next => onChange(next as T)}>
    <TabsList aria-label={label} className="w-full">{options.map(o => <TabsTrigger key={o.value} value={o.value}>{o.label}</TabsTrigger>)}</TabsList>
  </Tabs>;
}

const SCREEN_FIT = 'screen';
function FitChoice({ label, value, onChange }: { label: string; value?: Fit; onChange: (value?: Fit) => void }) {
  const id = useId();
  const options = [SCREEN_FIT, ...FITS] as const;
  return <div className="grid gap-1.5">
    <span id={id} className="text-[13px] text-ink-2">{label}</span>
    <Select value={value || SCREEN_FIT} onValueChange={next => { if (next) onChange(next === SCREEN_FIT ? undefined : next as Fit); }}>
      <SelectTrigger aria-labelledby={id} className="h-[34px] w-full"><SelectValue>{t.playlists.fits[value || SCREEN_FIT]}</SelectValue></SelectTrigger>
      <SelectContent>{options.map(option => <SelectItem key={option} value={option}>{t.playlists.fits[option]}</SelectItem>)}</SelectContent>
    </Select>
  </div>;
}

const Label = ({ children, aside, id }: { children: React.ReactNode; aside?: React.ReactNode; id?: string }) =>
  <div className="flex items-baseline justify-between gap-2"><span id={id} className="text-[13px] font-medium text-ink">{children}</span>{aside && <span className="text-[13px] text-muted-foreground tnum">{aside}</span>}</div>;

/** Layout tiles, then the settings that the chosen layout has. Fits a 270 px column and a dialog alike. */
export function LayoutPicker({ value, onChange, title = words.title }: { value: Layout; onChange: (value: Layout) => void; title?: string }) {
  const splitId = useId();
  const portrait = isPortraitVideo(value.type);
  // The wide area beside a vertical video suits one picture at a time.
  const choose = (type: LayoutType) => onChange({ ...value, type, carousel: isPortraitVideo(type) && !portrait ? 'slide' : value.carousel });
  const showsVideo = value.type !== 'carousel' && value.type !== 'only-image';
  const hint = value.type === 'dual-video' ? words.hints.dual
    : value.type === 'only-video' ? words.hints.onlyVideo
    : value.type === 'carousel' || value.type === 'only-image' ? words.hints.onlyImages
    : needsVideo(value.type) ? `${portrait ? `${words.hints.portrait} ` : ''}${words.hints.split}` : '';
  return <div className="space-y-5">
    <div className="space-y-3">
      <h2 className="font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.12em] text-muted-ink">{title}</h2>
      {/* One ruled grid: the 1 px gaps are the lines, blank cells close the last row. */}
      <div role="group" aria-label={title} className="grid grid-cols-3 gap-px border border-line bg-line">
        {layoutOptions.map(({ type }) => { const selected = value.type === type; return <Button key={type} type="button" variant="ghost" aria-pressed={selected} onClick={() => choose(type)} title={t.playlists.layouts[type].text}
          className={cn('h-auto min-w-0 flex-col items-stretch justify-start gap-1.5 rounded-none bg-card whitespace-normal px-1.5 pt-2.5 pb-2 text-center text-xs leading-4 font-normal text-ink-2 hover:bg-soft focus-visible:-outline-offset-2',
            selected && 'bg-accent-soft font-medium text-accent-ink ring-1 ring-primary ring-inset hover:bg-accent-soft')}>
          <LayoutWireframe type={type} split={value.split} className="mx-auto w-11"/>
          <span>{t.playlists.layouts[type].name}</span>
        </Button>; })}
        {Array.from({ length: (3 - layoutOptions.length % 3) % 3 }, (_, i) => <span key={i} aria-hidden className="bg-card"/>)}
      </div>
    </div>
    {needsVideo(value.type) && !portrait && <div className="space-y-3">
      <Label id={splitId} aside={`${value.split}%`}>{words.split}</Label>
      <Slider aria-labelledby={splitId} value={[value.split]} min={30} max={80} step={5} onValueChange={next => onChange({ ...value, split: Array.isArray(next) ? next[0] : next })}/>
    </div>}
    {hasCarousel(value) && <div className="space-y-2">
      <Label>{words.images}</Label>
      <Segmented label={words.images} value={value.carousel} onChange={carousel => onChange({ ...value, carousel })} options={[{ value: 'scroll', label: words.scroll }, { value: 'slide', label: words.slide }]}/>
    </div>}
    {hasCarousel(value) && value.carousel === 'scroll' && <div className="space-y-2">
      <Label>{words.speed}</Label>
      <Segmented label={words.speed} value={value.speed} onChange={speed => onChange({ ...value, speed })} options={(['slow', 'medium', 'fast'] as const).map(s => ({ value: s, label: words.speeds[s] }))}/>
    </div>}
    <div className="space-y-2">
      <Label>{words.fitTitle}</Label>
      <div className="grid gap-3">
        {showsVideo && <FitChoice label={words.videoFit} value={value.videoFit} onChange={videoFit => onChange({ ...value, videoFit })}/>}
        {/* Scrolling pictures keep their own shape, so a fit only applies when they show one at a time. */}
        {timedImages(value) && <FitChoice label={words.imageFit} value={value.imageFit} onChange={imageFit => onChange({ ...value, imageFit })}/>}
      </div>
    </div>
    {hint && <p className="text-[13px] leading-[18px] text-muted-foreground">{hint}</p>}
  </div>;
}
