'use client';
import { useState } from 'react';
import { CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const parse = (value: string) => { const [y, m, d] = value.split('-').map(Number); return y && m && d ? new Date(y, m - 1, d) : undefined; };
const format = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** shadcn Popover + Calendar date picker; value is a YYYY-MM-DD string. */
export function DatePicker({ value, onChange, label, invalid }: { value: string; onChange: (value: string) => void; label: string; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  const date = parse(value);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger render={<Button type="button" variant="outline" aria-label={label} aria-invalid={invalid || undefined} className="h-9 w-44 justify-start gap-2 text-xs font-normal"/>}>
      <CalendarIcon className="size-3.5"/>{date ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Pick a date'}
    </PopoverTrigger>
    <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={date} defaultMonth={date} onSelect={next => { if (next) { onChange(format(next)); setOpen(false); } }}/></PopoverContent>
  </Popover>;
}
