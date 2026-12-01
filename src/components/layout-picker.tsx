'use client';
import { Film } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { layoutOptions, needsVideo, type Layout, type LayoutType } from '@/lib/types';
import { Choice } from './choice';

// A small wireframe of each layout: the video zone plus the image carousel strip.
function LayoutThumb({ type, split }: { type: LayoutType; split: number }) {
  const vertical = type === 'video-left' || type === 'video-right';
  const strip = <div className={`flex min-h-0 min-w-0 flex-1 gap-[3px] p-[3px] ${vertical ? 'flex-col' : 'flex-row'}`}>{[0, 1, 2].map(i => <div key={i} className="min-h-0 min-w-0 flex-1 rounded-[2px] bg-[#ffc2a6]"/>)}</div>;
  const video = (size?: number) => <div className="flex items-center justify-center rounded-[2px] bg-foreground/80 transition-[flex-basis] duration-200" style={size ? { flexBasis: `${size}%`, flexGrow: 0, flexShrink: 0 } : { flex: 1 }}><Film className="size-3 text-background"/></div>;
  const direction = { 'video-top': 'flex-col', 'video-bottom': 'flex-col-reverse', 'video-left': 'flex-row', 'video-right': 'flex-row-reverse' } as Record<string, string>;
  return <div className={`flex aspect-video w-full gap-[3px] rounded-md border bg-muted/50 p-[3px] ${direction[type] || ''}`}>{type === 'fullscreen' ? video() : type === 'carousel' ? strip : <>{video(split)}{strip}</>}</div>;
}

export function LayoutPicker({ value, onChange }: { value: Layout; onChange: (value: Layout) => void }) {
  const split = needsVideo(value.type);
  return <div className="space-y-3"><Label>Layout</Label>
    <RadioGroup value={value.type} onValueChange={type => onChange({ ...value, type: type as LayoutType })} className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Layout">
      {layoutOptions.map(option => <Label key={option.type} htmlFor={`layout-${option.type}`} className={`relative block cursor-pointer rounded-lg border p-2 font-normal transition-[background-color,border-color,box-shadow,scale] duration-150 ease-out hover:bg-muted/50 active:scale-[0.98] ${value.type === option.type ? 'border-primary bg-muted/60 ring-1 ring-primary' : ''}`}><RadioGroupItem id={`layout-${option.type}`} value={option.type} className="absolute right-2 top-2 z-10 bg-background"/><LayoutThumb type={option.type} split={value.split}/><span className="mt-2 block text-xs font-medium">{option.name}</span><span className="block text-xs leading-snug text-muted-foreground">{option.description}</span></Label>)}
    </RadioGroup>
    {value.type !== 'fullscreen' && <div className="grid gap-3 sm:grid-cols-3">
      {split && <div className="grid gap-2"><Label className="text-xs">Video area</Label><Choice label="Video area size" value={String(value.split)} onChange={v => onChange({ ...value, split: Number(v) })} options={[40, 50, 60, 65, 70, 75, 80].map(n => ({ value: String(n), label: `${n}% of the screen` }))}/></div>}
      <div className="grid gap-2"><Label className="text-xs">Carousel style</Label><Choice label="Carousel style" value={value.carousel} onChange={v => onChange({ ...value, carousel: v as Layout['carousel'] })} options={[{ value: 'scroll', label: 'Continuous scroll' }, { value: 'slide', label: 'Slide one by one' }]}/></div>
      {value.carousel === 'scroll' && <div className="grid gap-2"><Label className="text-xs">Scroll speed</Label><Choice label="Scroll speed" value={value.speed} onChange={v => onChange({ ...value, speed: v as Layout['speed'] })} options={[{ value: 'slow', label: 'Slow' }, { value: 'medium', label: 'Medium' }, { value: 'fast', label: 'Fast' }]}/></div>}
    </div>}
    {split && <p className="text-xs text-muted-foreground">Videos play in order in the video area. Images move through the carousel. Add at least one of each.</p>}
    {value.type === 'carousel' && <p className="text-xs text-muted-foreground">Only images are shown in this layout. Videos in the list are skipped.</p>}
  </div>;
}
