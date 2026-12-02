'use client';
import { BookOpen, Check, ChevronDown, CircleHelp, Clock, Image as ImageIcon, LayoutGrid, ListVideo, LogOut, Monitor, MoreHorizontal, Plus, Settings, Store, type LucideIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import type { Account } from '@/hooks/use-workspace';
import { t } from '@/i18n';
import { LogoMark } from './logo';

/** View ids stay in English because they are in bookmarked URLs (?view=Screens); labels come from the copy file. */
export const VIEWS = ['Restaurants', 'Overview', 'Screens', 'Media library', 'Playlists', 'Menu', 'Business hours', 'Settings'] as const;
export type View = typeof VIEWS[number];
export const VIEW_LABEL: Record<View, string> = {
  Restaurants: t.shell.nav.venues, Overview: t.shell.nav.overview, Screens: t.shell.nav.screens, 'Media library': t.shell.nav.media,
  Playlists: t.shell.nav.playlists, Menu: t.shell.nav.menu, 'Business hours': t.shell.nav.hours, Settings: t.shell.nav.settings,
};

const VENUE_NAV: { name: View; icon: LucideIcon }[] = [{ name: 'Screens', icon: Monitor }, { name: 'Playlists', icon: ListVideo }, { name: 'Media library', icon: ImageIcon }, { name: 'Menu', icon: BookOpen }, { name: 'Business hours', icon: Clock }];
const ITEM = 'h-8 gap-2.5 rounded-md px-2 text-sm font-normal text-ink-2 hover:bg-ink/[0.05] hover:text-ink data-active:bg-ink/[0.07] data-active:font-medium data-active:text-ink [&>svg]:size-4 [&>svg]:text-ink-2 data-active:[&>svg]:text-ink';
const COUNT = 'top-1.5 right-2 h-5 min-w-5 rounded-none px-1 font-mono text-[11px] font-normal tnum text-muted-ink';
const GROUP = 'h-7 px-2 text-[13px] font-normal text-muted-ink';
export const initial = (name: string) => name.trim().charAt(0).toUpperCase() || 'M';

type Props = {
  view: View; navigate: (view: View) => void; account: Account | null; restaurantName: string;
  counts: { screens: number; playlists: number; media: number; attention: number };
  unsavedHours: boolean; help: () => void; switchTo: (id: string) => void; addRestaurant: () => void;
  signOut: () => void; signingOut: boolean;
};

export function AppSidebar({ view, navigate, account, restaurantName, counts, unsavedHours, help, switchTo, addRestaurant, signOut, signingOut }: Props) {
  const { setOpenMobile } = useSidebar();
  const go = (next: View) => { navigate(next); setOpenMobile(false); };
  const item = (name: View, Icon: LucideIcon, badge?: React.ReactNode) => <SidebarMenuItem key={name}>
    <SidebarMenuButton tooltip={VIEW_LABEL[name]} onClick={() => go(name)} isActive={view === name} aria-current={view === name ? 'page' : undefined} className={ITEM}><Icon strokeWidth={1.75}/><span>{VIEW_LABEL[name]}</span></SidebarMenuButton>{badge}
  </SidebarMenuItem>;
  const user = account?.email ? account.email.split('@')[0] : t.shell.account.local;

  return <Sidebar collapsible="icon" className="border-r border-line">
    <SidebarHeader className="gap-3 px-3 pb-3 pt-4 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:pt-3">
      <div className="flex items-center gap-2.5 px-1 group-data-[collapsible=icon]:px-0">
        <LogoMark className="size-8"/>
        <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden"><p className="truncate text-sm font-semibold">{t.shell.product}</p><p className="truncate text-xs text-muted-foreground">{t.shell.brandSub}</p></div>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" disabled={!account} aria-label={t.shell.venue.switch} className="h-9 w-full justify-start gap-1.5 rounded-md bg-card px-2.5 text-left font-normal shadow-none group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"/>}>
          <span className="hidden text-[13px] font-semibold group-data-[collapsible=icon]:inline">{initial(restaurantName)}</span>
          <span className="shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden">{t.shell.venuePrefix}</span>
          {restaurantName ? <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]:hidden">{restaurantName}</span> : <span className="flex-1 group-data-[collapsible=icon]:hidden"><Skeleton className="h-3 w-24"/></span>}
          <ChevronDown className="size-4 text-muted-ink group-data-[collapsible=icon]:hidden"/>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-(--anchor-width) min-w-56">
          <div className="px-2 py-1.5 text-xs text-muted-foreground">{t.shell.venue.yours}</div>
          <div className="max-h-64 overflow-y-auto">{(account?.restaurants || []).map(r => <DropdownMenuItem key={r.id} onClick={() => { switchTo(r.id); setOpenMobile(false); }}>
            <span className="min-w-0 flex-1 truncate">{r.name}</span><span className="font-mono text-[11px] text-muted-ink tnum">{r.screens}</span>{r.id === account?.restaurantId && <Check className="size-3.5"/>}
          </DropdownMenuItem>)}</div>
          <DropdownMenuSeparator/>
          <DropdownMenuItem onClick={() => go('Restaurants')}><Store/>{t.shell.venue.manage}</DropdownMenuItem>
          <DropdownMenuItem onClick={addRestaurant}><Plus/>{t.shell.venue.add}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarHeader>
    <SidebarContent className="gap-0">
      <SidebarGroup className="px-3 py-1 group-data-[collapsible=icon]:px-2"><SidebarMenu>{item('Overview', LayoutGrid, !!counts.attention && <SidebarMenuBadge className="top-1.5 right-2 h-5 min-w-5 rounded-sm bg-offline-tint px-1.5 font-mono text-[11px] font-medium tnum text-offline-ink">{counts.attention}</SidebarMenuBadge>)}</SidebarMenu></SidebarGroup>
      <SidebarGroup className="px-3 py-2 group-data-[collapsible=icon]:px-2">
        <SidebarGroupLabel className={GROUP}>{t.shell.groups.venue}</SidebarGroupLabel>
        <SidebarGroupContent><SidebarMenu className="gap-px">{VENUE_NAV.map(({ name, icon }) => item(name, icon,
          name === 'Screens' ? !!counts.screens && <SidebarMenuBadge className={COUNT}>{counts.screens}</SidebarMenuBadge>
            : name === 'Playlists' ? !!counts.playlists && <SidebarMenuBadge className={COUNT}>{counts.playlists}</SidebarMenuBadge>
            : name === 'Media library' ? !!counts.media && <SidebarMenuBadge className={COUNT}>{counts.media}</SidebarMenuBadge>
            : name === 'Menu' ? null
            : unsavedHours && <SidebarMenuBadge className="top-1.5 right-2"><span className="size-2 rounded-full bg-primary"/><span className="sr-only">{t.shell.unsavedHours}</span></SidebarMenuBadge>))}</SidebarMenu></SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup className="px-3 py-2 group-data-[collapsible=icon]:px-2">
        <SidebarGroupLabel className={GROUP}>{t.shell.groups.account}</SidebarGroupLabel>
        <SidebarGroupContent><SidebarMenu className="gap-px">{item('Settings', Settings)}<SidebarMenuItem><SidebarMenuButton tooltip={t.shell.nav.help} className={ITEM} onClick={() => { help(); setOpenMobile(false); }}><CircleHelp strokeWidth={1.75}/><span>{t.shell.nav.help}</span></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
    <SidebarFooter className="border-t border-line p-2">
      {account ? <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" aria-label={t.shell.account.menu} className="h-auto w-full justify-start gap-2.5 px-2 py-2 text-left font-normal shadow-none group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"/>}>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card font-mono text-[11px] font-medium uppercase text-ink-2 ring-1 ring-line">{user.slice(0, 2)}</span>
          <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden"><span className="block truncate text-sm font-medium capitalize leading-5">{user}</span><span className="block truncate text-xs text-muted-foreground">{account.mode === 'cloud' ? t.shell.account.role : t.shell.account.local}</span></span>
          <MoreHorizontal className="size-4 text-muted-ink group-data-[collapsible=icon]:hidden"/>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" className="w-56">
          {account.email && <div className="truncate px-2 py-1.5 text-xs text-muted-foreground">{account.email}</div>}
          <DropdownMenuItem disabled={signingOut} onClick={signOut}><LogOut/>{account.email ? t.shell.account.signOut : t.shell.account.signIn}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu> : <div className="flex items-center gap-2.5 p-2"><Skeleton className="size-8 rounded-full"/><div className={cn('space-y-1.5 group-data-[collapsible=icon]:hidden')}><Skeleton className="h-3 w-24"/><Skeleton className="h-3 w-32"/></div></div>}
    </SidebarFooter>
  </Sidebar>;
}
