'use client';
import { useEffect, useRef } from 'react';
import type { PublicMenu } from '@/lib/menu';
import { mountMenu } from './runtime';

/** Wakes up the server-painted guest menu: search, filters, language, the dish sheet and the motion. */
export function MenuRuntime({ menu }: { menu: PublicMenu }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>('.mm');
    return root ? mountMenu(root, menu) : undefined;
  }, [menu]);
  return <span ref={ref} hidden/>;
}
