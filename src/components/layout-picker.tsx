'use client';
import { Film, Image as ImageIcon } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { fitOptions, isPortraitVideo, layoutOptions, needsVideo, type Fit, type Layout, type LayoutType } from '@/lib/types';
import { Choice } from './choice';

// Width of a 9:16 column inside the 16:9 wireframe.
const PORTRAIT_PERCENT = (9 / 16) ** 2 * 100;

// A small wireframe of each layout: the video zone plus the image carousel strip.
function LayoutThumb({ type, split }: { type: LayoutType; split: number }) {
  const portrait = isPortraitVideo(type); const vertical = type === 'video-left' || type === 'video-right';
  const strip = <div className={`flex min-h-0 min-w-0 flex-1 gap-[3px] p-[3px] ${vertical ? 'flex-col' : 'flex-row'}`}>{(portrait ? [0] : [0, 1, 2]).map(i => <div key={i} className="min-h-0 min-w-0 flex-1 rounded-[2px] bg-[#ffc2a6]"/>)}</div>;
  const video = (size?: number) => <div className="flex items-center justify-center rounded-[2px] bg-foreground/80 transition-[flex-basis] duration-200" style={size ? { flexBasis: `${size}%`, flexGrow: 0, flexShrink: 0 } : { flex: 1 }}><Film className="size-3 text-background"/></div>;
  const direction = { 'video-top': 'flex-col', 'video-bottom': 'flex-col-reverse', 'video-left': 'flex-row', 'video-right': 'flex-row-reverse', 'video-portrait-left': 'flex-row', 'video-portrait-right': 'flex-row-reverse' } as Record<string, string>;
  const picture = <div className="flex flex-1 items-center justify-center rounded-[2px] bg-[#ffc2a6]"><ImageIcon className="size-3 text-foreground/70"/></div>;
  const body = type === 'only-image' ? picture : type === 'fullscreen' ? <div className="flex flex-1 gap-[3px]">{video()}{picture}</div> : type === 'only-video' ? video() : type === 'carousel' ? strip : type === 'dual-video' ? <>{video()}{video(PORTRAIT_PERCENT)}</> : <>{video(portrait ? PORTRAIT_PERCENT : split)}{strip}</>;
  return <div className={`flex aspect-video w-full gap-[3px] rounded-md border bg-muted/50 p-[3px] ${direction[type] || ''}`}>{body}</div>;
}

const SCREEN_FIT = 'screen';

function FitChoice({ label, value, onChange }: { label: string; value?: Fit; onChange: (value?: Fit) => void }) {
  return <div className="grid gap-2"><Label className="text-xs">{label}</Label><Choice label={label} value={value || SCREEN_FIT} onChange={next => onChange(next === SCREEN_FIT ? undefined : next as Fit)} options={[{ value: SCREEN_FIT, label: 'Same as the screen' }, ...fitOptions]}/></div>;
}

export function LayoutPicker({ value, onChange }: { value: Layout; onChange: (value: Layout) => void }) {
  const split = needsVideo(value.type); const portrait = isPortraitVideo(value.type);
  const single = value.type === 'only-video' || value.type === 'only-image';
  // The wide area beside a vertical video suits one picture at a time.
  const choose = (type: LayoutType) => onChange({ ...value, type, carousel: isPortraitVideo(type) && !portrait ? 'slide' : value.carousel });
  return <div className="space-y-3"><Label>Layout</Label>
    <RadioGroup value={value.type} onValueChange={type => choose(type as LayoutType)} className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Layout">
      {layoutOptions.map(option => <Label key={option.type} htmlFor={`layout-${option.type}`} className={`relative block cursor-pointer rounded-lg border p-2 font-normal transition-[background-color,border-color,box-shadow,scale] duration-150 ease-out hover:bg-muted/50 active:scale-[0.98] ${value.type === option.type ? 'border-primary bg-muted/60 ring-1 ring-primary' : ''}`}><RadioGroupItem id={`layout-${option.type}`} value={option.type} className="absolute right-2 top-2 z-10 bg-background"/><LayoutThumb type={option.type} split={value.split}/><span className="mt-2 block text-xs font-medium">{option.name}</span><span className="block text-xs leading-snug text-muted-foreground">{option.description}</span></Label>)}
    </RadioGroup>
    {!single && value.type !== 'fullscreen' && value.type !== 'dual-video' && <div className="grid gap-3 sm:grid-cols-3">
      {split && !portrait && <div className="grid gap-2"><Label className="text-xs">Video area</Label><Choice label="Video area size" value={String(value.split)} onChange={v => onChange({ ...value, split: Number(v) })} options={[40, 50, 60, 65, 70, 75, 80].map(n => ({ value: String(n), label: `${n}% of the screen` }))}/></div>}
      <div className="grid gap-2"><Label className="text-xs">Carousel style</Label><Choice label="Carousel style" value={value.carousel} onChange={v => onChange({ ...value, carousel: v as Layout['carousel'] })} options={[{ value: 'scroll', label: 'Continuous scroll' }, { value: 'slide', label: 'Slide one by one' }]}/></div>
      {value.carousel === 'scroll' && <div className="grid gap-2"><Label className="text-xs">Scroll speed</Label><Choice label="Scroll speed" value={value.speed} onChange={v => onChange({ ...value, speed: v as Layout['speed'] })} options={[{ value: 'slow', label: 'Slow' }, { value: 'medium', label: 'Medium' }, { value: 'fast', label: 'Fast' }]}/></div>}
    </div>}
    <div className="grid gap-3 sm:grid-cols-2">
      {value.type !== 'carousel' && value.type !== 'only-image' && <FitChoice label="Video fit" value={value.videoFit} onChange={videoFit => onChange({ ...value, videoFit })}/>}
      {/* Scrolling pictures keep their own shape, so a fit only applies when they show one at a time. */}
      {value.type !== 'only-video' && (value.type === 'fullscreen' || value.type === 'dual-video' || value.type === 'only-image' || value.carousel === 'slide') && <FitChoice label="Picture fit" value={value.imageFit} onChange={imageFit => onChange({ ...value, imageFit })}/>}
    </div>
    {split && <p className="text-xs text-muted-foreground">{portrait ? 'Made for phone-shaped (9:16) videos on a landscape TV. ' : ''}Videos play in order in the video area. Images move through the carousel. Add at least one of each.</p>}
    {value.type === 'dual-video' && <p className="text-xs text-muted-foreground">The left side plays in order; right-side videos take turns, muted, and scroll up. A TV that can only play one video at a time shows everything full screen instead.</p>}
    {value.type === 'only-video' && <p className="text-xs text-muted-foreground">Only videos are shown in this layout. Pictures in the list are skipped.</p>}
    {(value.type === 'carousel' || value.type === 'only-image') && <p className="text-xs text-muted-foreground">Only images are shown in this layout. Videos in the list are skipped.</p>}
  </div>;
}
