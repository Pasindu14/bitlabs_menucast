'use client';
import { useState } from 'react';
import { CalendarIcon } from 'lucide-react';
import { enGB, it } from 'react-day-picker/locale';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { t } from '@/i18n';
import { cn } from 'cn';

export const parseDay = (value: string) => { const [y, m, d] = value.split('-').map(Number); return y && m && d ? new Date(y, m - 1, d) : undefined; };
export const formatDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
/** Calendars speak the console's language (month names, day labels), always Monday first. */
export const calendarLocale = t.meta.lang === 'it' ? it : enGB;

/** shadcn Popover + Calendar date picker, Monday first; value is a YYYY-MM-DD string. */
export function DatePicker({ value, onChange, label, invalid, className, placeholder = t.hours.pickDay }: { value: string; onChange: (value: string) => void; label: string; invalid?: boolean; className?: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const date = parseDay(value);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger render={<Button type="button" variant="outline" aria-label={label} aria-invalid={invalid || undefined} className={cn('w-full justify-start gap-2 font-normal sm:w-52', className)}/>}>
      <CalendarIcon className="size-4 text-muted-foreground" strokeWidth={1.75}/>
      <span className={cn('truncate tnum', !date && 'text-muted-foreground')}>{date ? date.toLocaleDateString(t.common.locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : placeholder}</span>
    </PopoverTrigger>
    <PopoverContent className="w-auto p-0" align="start">
      <Calendar mode="single" locale={calendarLocale} weekStartsOn={1} selected={date} defaultMonth={date} className="[--cell-radius:4px]"
        onSelect={next => { if (next) { onChange(formatDay(next)); setOpen(false); } }}/>
    </PopoverContent>
  </Popover>;
}
