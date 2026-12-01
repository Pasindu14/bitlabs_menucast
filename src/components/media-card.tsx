'use client';
import { Film, Image as ImageIcon, MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatBytes, type Media } from '@/lib/types';
import { plural } from '@/lib/status';
import { MediaThumb } from './media-thumb';

export function MediaCard({ item, usedIn, preview, remove }: { item: Media; usedIn: number; preview: (item: Media) => void; remove: (item: Media) => void }) {
  return <Card className="group gap-0 overflow-hidden py-0 shadow-none transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
    <Button variant="ghost" className="relative block aspect-video h-auto w-full overflow-hidden rounded-none p-0" onClick={() => preview(item)} aria-label={`Preview ${item.name}`}>
      <MediaThumb item={item} alt={item.name} showDuration/>
      <Badge className="absolute bottom-2 left-2 border-0 bg-white/90 text-xs text-stone-700">
        {item.type === 'image' ? <ImageIcon className="size-2.5"/> : <Film className="size-2.5"/>}{item.type === 'image' ? 'Image' : 'Video'}
      </Badge>
    </Button>
    <CardContent className="flex items-center justify-between gap-2 p-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{item.name}</p>
        <p className="mt-1 truncate text-xs text-muted-foreground">{item.demo ? 'Sample content' : formatBytes(item.size)} · {usedIn ? `In ${plural(usedIn, 'playlist')}` : 'Not used yet'}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button size="icon" variant="ghost" aria-label={`Actions for ${item.name}`}/>}><MoreHorizontal/></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => preview(item)}>Preview</DropdownMenuItem>
          <DropdownMenuItem onClick={() => remove(item)} className="text-destructive">Remove</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </CardContent>
  </Card>;
}
