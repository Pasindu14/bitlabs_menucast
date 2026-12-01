'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** Closing an editor with unsaved changes asks first. */
export function useDiscardGuard(dirty: boolean, close: () => void) {
  const [asking, setAsking] = useState(false);
  return {
    requestClose: () => { if (dirty) setAsking(true); else close(); },
    guard: { open: asking, keep: () => setAsking(false), discard: close },
  };
}

/** Render inside the editor's DialogContent so the two dialogs nest. */
export function DiscardDialog({ open, keep, discard }: { open: boolean; keep: () => void; discard: () => void }) {
  return <Dialog open={open} onOpenChange={value => { if (!value) keep(); }}>
    <DialogContent>
      <DialogHeader><DialogTitle>Discard your changes?</DialogTitle><DialogDescription>What you edited here has not been saved.</DialogDescription></DialogHeader>
      <DialogFooter><Button type="button" variant="outline" onClick={keep}>Keep editing</Button><Button type="button" variant="destructive" onClick={discard}>Discard changes</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
