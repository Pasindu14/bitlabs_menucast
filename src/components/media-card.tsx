/* eslint-disable @next/next/no-img-element */
'use client';
import { Film, Image as ImageIcon, MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { mediaUrl } from '@/lib/admin-client';
import { formatBytes, type Media } from '@/lib/types';

export function MediaCard({ item, preview, remove }: { item: Media; preview: (item: Media) => void; remove: (item: Media) => void }) {
  return <Card className="group gap-0 overflow-hidden py-0 shadow-none">
    <Button variant="ghost" className="relative block aspect-video h-auto w-full overflow-hidden rounded-none p-0" onClick={() => preview(item)} aria-label={`Preview ${item.name}`}>
      {item.type === 'image'
        ? <img src={mediaUrl(item)} alt={item.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"/>
        : <div className="flex h-full w-full items-center justify-center bg-[#1b1b1b]"><Film className="size-10 text-white/40"/></div>}
      <Badge className="absolute bottom-2 left-2 border-0 bg-white/90 text-xs text-stone-700">
        {item.type === 'image' ? <ImageIcon className="size-2.5"/> : <Film className="size-2.5"/>}{item.type.toUpperCase()}
      </Badge>
    </Button>
    <CardContent className="flex items-center justify-between gap-2 p-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{item.name}</p>
        <p className="mt-1 text-xs text-muted-foreground">{item.demo ? 'Sample content' : formatBytes(item.size)} · {item.mime.split('/')[1].toUpperCase()}</p>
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
