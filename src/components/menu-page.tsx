'use client';
import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, ChevronDown, Download, ExternalLink, FileUp, Loader2, Pencil, Plus, QrCode, Send } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { adminFetch, mediaUrl } from '@/lib/admin-client';
import { ALLERGENS_SHORT, MENU_STYLES, emptyMenu, formatPrice, menuDraftSchema, newItem, slugify, type MenuDraft, type MenuItem, type MenuSection } from '@/lib/menu';
import type { AppState } from '@/lib/types';
import { t } from '@/i18n';
import { Band, Cell, Cells } from './boxes';
import { Note, PageHeader } from './page';
import { FormField } from './form-field';
import { CupPreview, DishSheet, SectionDialog, SlicePreview, TxtField } from './menu-dish';
import { MenuQr, menuLink } from './menu-qr';

const copy = t.menu;
const KEY = (menu: MenuDraft) => JSON.stringify(menuDraftSchema.safeParse(menu).data ?? menu);
const move = <T,>(list: T[], from: number, to: number) => { const next = [...list]; const [x] = next.splice(from, 1); next.splice(to, 0, x); return next; };

type Props = {
  state: AppState; restaurantName: string;
  save: (menu: MenuDraft) => Promise<unknown>; saving: boolean;
  refresh: () => Promise<{ state: AppState } | null>;
};

/** The guest menu editor: venue details, sections and dishes, publish, and the QR code for the tables. */
export function MenuPage({ state, restaurantName, save, saving, refresh }: Props) {
  const saved = state.menu ?? emptyMenu();
  const [draft, setDraft] = useState<MenuDraft>(() => structuredClone(saved));
  const [baseline, setBaseline] = useState(() => KEY(saved));
  const [publishing, setPublishing] = useState(false);
  const [editing, setEditing] = useState<{ item: MenuItem; isNew: boolean } | null>(null);
  const [sectionEdit, setSectionEdit] = useState<MenuSection | 'new' | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [slugError, setSlugError] = useState('');
  const dirty = KEY(draft) !== baseline;
  const published = !!saved.publishedAt;
  const behind = published && !!saved.updatedAt && saved.updatedAt > saved.publishedAt!;
  const covers = useMemo(() => state.media.filter(m => m.type === 'image'), [state.media]);
  const set = (patch: Partial<MenuDraft>) => setDraft(current => ({ ...current, ...patch }));
  const visibleCount = draft.items.filter(i => !i.hidden).length;

  const adopt = (menu: MenuDraft | undefined) => { const next = structuredClone(menu ?? emptyMenu()); setDraft(next); setBaseline(KEY(next)); };
  const saveDraft = async () => { await save(draft); const fresh = await refresh(); adopt(fresh?.state.menu ?? draft); };
  const publish = async () => {
    if (!visibleCount) { toast.error(copy.toast.noDishes); return; }
    if (!published && draft.slug && !/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/.test(draft.slug)) { setSlugError(copy.qr.slugHint); return; }
    setPublishing(true);
    try {
      const response = await adminFetch('/api/admin/menu/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ menu: draft }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || t.common.errors.failed);
      toast.success(copy.toast.published);
      const fresh = await refresh(); adopt(fresh?.state.menu);
    } catch (e) { toast.error((e as Error).message); }
    finally { setPublishing(false); }
  };

  const exportFile = () => {
    const blob = new Blob([JSON.stringify(menuDraftSchema.parse(draft), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `menu-${draft.slug || slugify(restaurantName) || 'menucast'}.json`; a.click();
  };

  const sections = draft.sections;
  const saveItem = (item: MenuItem) => { setDraft(d => ({ ...d, items: d.items.some(i => i.id === item.id) ? d.items.map(i => i.id === item.id ? item : i) : [...d.items, item] })); setEditing(null); };
  const removeItem = (id: string) => { setDraft(d => ({ ...d, items: d.items.filter(i => i.id !== id) })); setEditing(null); };
  const moveItem = (item: MenuItem, step: -1 | 1) => setDraft(d => {
    const siblings = d.items.filter(i => i.sectionId === item.sectionId), k = siblings.indexOf(item), target = siblings[k + step];
    if (!target) return d;
    return { ...d, items: move(d.items, d.items.indexOf(item), d.items.indexOf(target)) };
  });
  const saveSection = (section: MenuSection) => { setDraft(d => ({ ...d, sections: d.sections.some(s => s.id === section.id) ? d.sections.map(s => s.id === section.id ? section : s) : [...d.sections, section] })); setSectionEdit(null); };
  const removeSection = (id: string) => { setDraft(d => ({ ...d, sections: d.sections.filter(s => s.id !== id), items: d.items.filter(i => i.sectionId !== id) })); setSectionEdit(null); };

  const status = !published ? copy.status.never : behind ? copy.status.behind : copy.status.live(`${t.common.shortDate(saved.publishedAt!)}, ${t.common.time(saved.publishedAt!)}`);

  return <>
    <PageHeader eyebrow={copy.eyebrow(restaurantName)} title={copy.title} text={copy.text} actions={<>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline"/>}><FileUp strokeWidth={1.75}/>{copy.actions.file}<ChevronDown className="size-3.5 text-muted-ink"/></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem onClick={() => setImportOpen(true)}><FileUp/>{copy.actions.import}</DropdownMenuItem>
          <DropdownMenuItem disabled={!draft.items.length} onClick={exportFile}><Download/>{copy.actions.export}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {published && <Button variant="outline" render={<a href={menuLink(saved.slug)} target="_blank" rel="noopener"/>} nativeButton={false}><ExternalLink strokeWidth={1.75}/>{copy.actions.open}</Button>}
      <Button variant="outline" disabled={!dirty || saving || publishing} onClick={() => void saveDraft().catch(() => {})}>{saving && <Loader2 className="animate-spin"/>}{saving ? copy.actions.saving : copy.actions.save}</Button>
      <Button disabled={publishing || saving || (!dirty && published && !behind)} onClick={() => void publish()}>{publishing ? <Loader2 className="animate-spin"/> : <Send strokeWidth={1.75}/>}{publishing ? copy.actions.publishing : copy.actions.publish}</Button>
    </>}/>

    <Band className="py-4"><div className="flex flex-wrap items-center gap-3">
      <Note icon={BookOpen} tone={!published || behind ? 'review' : 'live'} className="flex-1">{status}</Note>
      {dirty && <Badge variant="outline" className="h-6 px-2.5 text-[12px]">{copy.status.unsaved}</Badge>}
    </div></Band>

    <Band flush><Cells className="lg:grid-cols-3">
      <Cell title={copy.qr.title} icon={QrCode} aside={copy.qr.aside}>
        {published ? <MenuQr slug={saved.slug} venue={restaurantName}/> : <div className="space-y-4">
          <p className="text-sm leading-6 text-muted-foreground">{copy.qr.notYet}</p>
          <FormField label={copy.qr.slug} htmlFor="menu-slug" hint={copy.qr.slugHint} error={slugError}>
            <Input id="menu-slug" value={draft.slug} placeholder={slugify(restaurantName)} className="font-mono text-[13px]" aria-invalid={!!slugError || undefined}
              onChange={e => { set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }); setSlugError(''); }}/>
          </FormField>
        </div>}
      </Cell>
      <Cell title={copy.venue.title} className="lg:col-span-2">
        <div className="space-y-5">
          <FormField label={copy.venue.style} htmlFor="menu-style" hint={copy.venue.styleHint}>
            <Select value={draft.style ?? 'pizzeria'} onValueChange={value => set({ style: value as MenuDraft['style'] })}>
              <SelectTrigger id="menu-style" className="h-[34px] w-full"><SelectValue>{copy.venue.styles[draft.style ?? 'pizzeria']}</SelectValue></SelectTrigger>
              <SelectContent>{MENU_STYLES.map(s => <SelectItem key={s} value={s}>{copy.venue.styles[s]}</SelectItem>)}</SelectContent>
            </Select>
          </FormField>
          <TxtField id="menu-since" label={copy.venue.since} placeholder={copy.venue.sincePlaceholder} value={draft.since} onChange={since => set({ since })}/>
          <TxtField id="menu-tagline" label={copy.venue.tagline} placeholder={copy.venue.taglinePlaceholder} value={draft.tagline} onChange={tagline => set({ tagline })}/>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label={copy.venue.instagram} htmlFor="menu-instagram" hint={copy.venue.instagramHint}>
              <Input id="menu-instagram" value={draft.instagram} placeholder="@" onChange={e => set({ instagram: e.target.value.replace(/\s/g, '') })}/>
            </FormField>
            <FormField label={copy.venue.cover} htmlFor="menu-cover" hint={copy.venue.coverHint}>
              <Select value={draft.coverMediaId ?? ''} onValueChange={value => set({ coverMediaId: (value as string) || undefined })}>
                <SelectTrigger id="menu-cover" className="h-[34px] w-full"><SelectValue>{covers.find(m => m.id === draft.coverMediaId)?.name || copy.venue.noCover}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">{copy.venue.noCover}</SelectItem>
                  {covers.map(m => <SelectItem key={m.id} value={m.id}><span className="flex items-center gap-2"><img src={mediaUrl(m)} alt="" className="h-6 w-10 rounded-[3px] object-cover ring-1 ring-line"/>{m.name}</span></SelectItem>)}
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </div>
      </Cell>
    </Cells></Band>

    <Band className="py-4"><div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold tracking-[-0.02em]">{copy.sections.title}</h2>
      <Button variant="outline" onClick={() => setSectionEdit('new')}><Plus strokeWidth={1.75}/>{copy.sections.add}</Button>
    </div></Band>
    {!sections.length && <Band><p className="py-6 text-center text-sm text-muted-foreground">{copy.sections.empty}</p></Band>}
    {sections.map((section, index) => {
      const items = draft.items.filter(i => i.sectionId === section.id);
      return <Band flush key={section.id}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 md:px-6">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-medium">{section.title.it}{section.title.en && <span className="font-normal text-muted-foreground"> · {section.title.en}</span>}</h3>
            <p className="text-[13px] text-muted-foreground">{copy.sections.kinds[section.kind]} · {copy.sections.count(items.length)}</p>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" aria-label={copy.sections.up} disabled={index === 0} onClick={() => set({ sections: move(sections, index, index - 1) })}><ArrowUp strokeWidth={1.75}/></Button>
            <Button variant="ghost" size="icon-sm" aria-label={copy.sections.down} disabled={index === sections.length - 1} onClick={() => set({ sections: move(sections, index, index + 1) })}><ArrowDown strokeWidth={1.75}/></Button>
            <Button variant="outline" size="sm" onClick={() => setSectionEdit(section)}><Pencil strokeWidth={1.75}/>{copy.sections.edit}</Button>
            <Button size="sm" onClick={() => setEditing({ item: newItem(section.id), isNew: true })}><Plus strokeWidth={1.75}/>{copy.sections.addDish}</Button>
          </div>
        </div>
        {!items.length ? <p className="px-5 py-6 text-sm text-muted-foreground md:px-6">{copy.sections.noDishes}</p> : <ul className="divide-y divide-line">
          {items.map((item, k) => <li key={item.id} className={cn('group flex items-center gap-2 pr-3', item.hidden && 'opacity-55')}>
            <Button variant="ghost" className="h-auto min-w-0 flex-1 justify-start gap-4 rounded-none px-5 py-3 text-left font-normal md:px-6" onClick={() => setEditing({ item, isNew: false })}>
              {draft.style === 'caffe' ? item.cup && <CupPreview cup={item.cup} className="w-12 shrink-0"/> : section.kind !== 'list' && <SlicePreview item={item} compact className="w-16 shrink-0"/>}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2"><span className="truncate font-medium">{item.name.it || '—'}</span>
                  {item.size?.it && <span className="text-[13px] text-muted-foreground">{item.size.it}</span>}
                  {item.hidden && <Badge variant="outline">{copy.sections.hidden}</Badge>}
                  {item.tags.map(tag => <Badge key={tag} variant="secondary">{copy.dish.tagNames[tag]}</Badge>)}</span>
                <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{item.custom ? copy.dish.custom : item.ingredients.join(', ')}{item.allergens.length ? ` · ${item.allergens.map(n => ALLERGENS_SHORT.it[n - 1] + (item.maybe.includes(n) ? '*' : '')).join(', ')}` : ''}</span>
              </span>
              <span className="shrink-0 font-mono text-[13px] tnum">€ {formatPrice(item.price)}</span>
            </Button>
            <div className="flex shrink-0 flex-col">
              <Button variant="ghost" size="icon-xs" aria-label={copy.sections.up} disabled={k === 0} onClick={() => moveItem(item, -1)}><ArrowUp strokeWidth={1.75}/></Button>
              <Button variant="ghost" size="icon-xs" aria-label={copy.sections.down} disabled={k === items.length - 1} onClick={() => moveItem(item, 1)}><ArrowDown strokeWidth={1.75}/></Button>
            </div>
          </li>)}
        </ul>}
      </Band>;
    })}

    {editing && <DishSheet key={editing.item.id} item={editing.item} isNew={editing.isNew} sections={sections} style={draft.style ?? 'pizzeria'} close={() => setEditing(null)} save={saveItem} remove={() => removeItem(editing.item.id)}/>}
    {sectionEdit && <SectionDialog section={sectionEdit} dishCount={sectionEdit === 'new' ? 0 : draft.items.filter(i => i.sectionId === sectionEdit.id).length}
      close={() => setSectionEdit(null)} save={saveSection} remove={() => { if (sectionEdit !== 'new') removeSection(sectionEdit.id); }}/>}
    <ImportDialog open={importOpen} close={() => setImportOpen(false)} load={menu => { setDraft({ ...menu, slug: published ? saved.slug : menu.slug, coverMediaId: draft.coverMediaId, publishedAt: saved.publishedAt, updatedAt: saved.updatedAt }); setImportOpen(false); toast.success(copy.toast.imported(menu.items.length)); }}/>
  </>;
}

/** Replaces the draft with a menu file: one exported from MenuCast or prepared for a new venue. */
function ImportDialog({ open, close, load }: { open: boolean; close: () => void; load: (menu: MenuDraft) => void }) {
  const [text, setText] = useState(''); const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const read = (value: string) => {
    try {
      const parsed = menuDraftSchema.safeParse(JSON.parse(value));
      if (!parsed.success) throw new Error();
      setText(''); setError(''); load(parsed.data as MenuDraft);
    } catch { setError(copy.toast.notMenu); }
  };
  return <Dialog open={open} onOpenChange={value => { if (!value) { setError(''); close(); } }}><DialogContent className="sm:max-w-lg">
    <DialogHeader><DialogTitle>{copy.importDialog.title}</DialogTitle><DialogDescription>{copy.importDialog.text}</DialogDescription></DialogHeader>
    <div className="space-y-4">
      <Input ref={file} type="file" accept="application/json,.json" className="hidden" tabIndex={-1} aria-label={copy.importDialog.choose}
        onChange={e => { const f = e.target.files?.[0]; if (f) void f.text().then(read); e.target.value = ''; }}/>
      <Button type="button" variant="outline" onClick={() => file.current?.click()}><FileUp strokeWidth={1.75}/>{copy.importDialog.choose}</Button>
      <FormField label={copy.importDialog.paste} htmlFor="menu-import" error={error}>
        <Textarea id="menu-import" value={text} className="min-h-32 font-mono text-[12px]" aria-invalid={!!error || undefined} onChange={e => { setText(e.target.value); setError(''); }}/>
      </FormField>
    </div>
    <DialogFooter><Button variant="outline" onClick={close}>{copy.importDialog.cancel}</Button><Button disabled={!text.trim()} onClick={() => read(text)}>{copy.importDialog.replace}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
