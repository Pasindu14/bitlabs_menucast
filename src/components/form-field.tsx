'use client';
import type { ReactNode } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';

/** A labelled shadcn Field with an inline error. Forms use noValidate so the browser never shows its own bubble. */
export function FormField({ label, htmlFor, error, hint, children }: { label: ReactNode; htmlFor?: string; error?: string; hint?: ReactNode; children: ReactNode }) {
  return <Field data-invalid={!!error || undefined} className="gap-2">
    <FieldLabel htmlFor={htmlFor} className="text-sm font-medium leading-5 text-ink">{label}</FieldLabel>
    {children}
    {hint && !error && <FieldDescription className="text-[13px] leading-[18px] text-muted-foreground">{hint}</FieldDescription>}
    <FieldError className="text-[13px] leading-[18px] text-review-ink">{error}</FieldError>
  </Field>;
}

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
