'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { t } from '@/i18n';

const copy = t.dialogs.discard;

/** Closing an editor with unsaved changes asks first. */
export function useDiscardGuard(dirty: boolean, close: () => void) {
  const [asking, setAsking] = useState(false);
  return {
    requestClose: () => { if (dirty) setAsking(true); else close(); },
    guard: { open: asking, keep: () => setAsking(false), discard: close },
  };
}

/** Render inside the editor's DialogContent so the two dialogs nest. Keeping your work is the default (primary) choice. */
export function DiscardDialog({ open, keep, discard }: { open: boolean; keep: () => void; discard: () => void }) {
  return <Dialog open={open} onOpenChange={value => { if (!value) keep(); }}>
    <DialogContent className="sm:max-w-[440px]">
      <DialogHeader><DialogTitle>{copy.title}</DialogTitle><DialogDescription>{copy.description}</DialogDescription></DialogHeader>
      <DialogFooter><Button type="button" variant="destructive" onClick={discard}>{copy.discard}</Button><Button type="button" onClick={keep}>{copy.keep}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
