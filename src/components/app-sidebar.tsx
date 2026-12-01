'use client';
import Image from 'next/image';
import { ArrowUpRight, Building2, Check, ChevronsUpDown, CircleHelp, Clock3, Image as ImageIcon, LayoutDashboard, ListVideo, Monitor, Plus, Settings2, ShieldCheck, Store, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import type { Account } from '@/hooks/use-workspace';

export const VIEWS = ['Restaurants', 'Overview', 'Screens', 'Media library', 'Playlists', 'Business hours', 'Settings'] as const;
export type View = typeof VIEWS[number];

const NAV: { name: View; icon: LucideIcon }[] = [{ name: 'Overview', icon: LayoutDashboard }, { name: 'Screens', icon: Monitor }, { name: 'Media library', icon: ImageIcon }, { name: 'Playlists', icon: ListVideo }, { name: 'Business hours', icon: Clock3 }];
const ITEM = 'h-10 gap-3 rounded-lg px-3 text-[13px] font-medium text-white/70 transition-[background-color,color,scale] duration-150 ease-out hover:text-white active:scale-[0.98] data-active:text-white data-active:[&>svg]:text-brand';
const COUNT = 'top-2.5 rounded bg-white/10 px-1.5 text-xs tabular-nums text-white/80';

type Props = {
  view: View; navigate: (view: View) => void; account: Account | null; restaurantName: string; screenCount: number; unsavedHours: boolean;
  help: () => void; switchTo: (id: string) => void; addRestaurant: () => void;
};

export function AppSidebar({ view, navigate, account, restaurantName, screenCount, unsavedHours, help, switchTo, addRestaurant }: Props) {
  const { setOpenMobile } = useSidebar();
  const go = (next: View) => { navigate(next); setOpenMobile(false); };
  const item = (name: View, label: string, Icon: LucideIcon, badge?: React.ReactNode) => <SidebarMenuItem key={name}>
    <SidebarMenuButton onClick={() => go(name)} isActive={view === name} aria-current={view === name ? 'page' : undefined} className={ITEM}><Icon className="size-[17px]"/><span>{label}</span></SidebarMenuButton>{badge}
  </SidebarMenuItem>;
  return <Sidebar className="border-r-0">
    <SidebarHeader className="gap-7 px-5 pb-5 pt-7">
      <div className="flex items-center gap-3"><Image src="/bitlabs-logo.png" alt="Bitlabs" width={38} height={42} loading="eager"/><div><div className="text-[22px] font-semibold leading-none tracking-[-1px] text-white">Bitlabs<span className="text-brand">.</span></div><div className="mt-1 text-xs font-medium tracking-[2.1px] text-muted-foreground">MENUCAST</div></div></div>
      <DropdownMenu><DropdownMenuTrigger render={<Button variant="outline" disabled={!account} className="h-12 justify-start gap-3 rounded-xl border-white/10 bg-white/[0.04] px-3 text-white hover:bg-white/[0.08] hover:text-white" aria-label="Switch restaurant"/>}><span className="rounded-md bg-brand/15 p-1.5 text-brand"><Store className="size-4"/></span>{restaurantName ? <span className="min-w-0 flex-1 truncate text-left text-xs">{restaurantName}</span> : <span className="flex-1"><Skeleton className="h-3 w-24 bg-white/10"/></span>}<ChevronsUpDown className="size-3 text-muted-foreground"/></DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56"><div className="px-2 py-1.5 text-xs font-medium tracking-[1.4px] text-muted-foreground">YOUR RESTAURANTS</div><div className="max-h-64 overflow-y-auto">{(account?.restaurants || []).map(r => <DropdownMenuItem key={r.id} onClick={() => switchTo(r.id)}><Store/><span className="min-w-0 flex-1 truncate">{r.name}</span>{r.id === account?.restaurantId && <Check className="size-3.5"/>}</DropdownMenuItem>)}</div><DropdownMenuSeparator/><DropdownMenuItem onClick={() => go('Restaurants')}><Building2/>Manage all restaurants</DropdownMenuItem><DropdownMenuItem onClick={addRestaurant}><Plus/>Add restaurant</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    </SidebarHeader>
    <SidebarContent>
      <SidebarGroup className="px-3"><SidebarGroupLabel className="px-3 text-xs tracking-[1.6px]">WORKSPACE</SidebarGroupLabel><SidebarGroupContent><SidebarMenu className="gap-1.5">{NAV.map(entry => item(entry.name, entry.name, entry.icon,
        entry.name === 'Screens' && !!screenCount ? <SidebarMenuBadge className={COUNT}>{screenCount}</SidebarMenuBadge>
          : entry.name === 'Business hours' && unsavedHours ? <SidebarMenuBadge className="top-2.5"><span className="size-2 rounded-full bg-brand"/><span className="sr-only">Unsaved changes</span></SidebarMenuBadge> : undefined))}</SidebarMenu></SidebarGroupContent></SidebarGroup>
      <SidebarGroup className="px-3"><SidebarGroupLabel className="px-3 text-xs tracking-[1.6px]">SUPERADMIN</SidebarGroupLabel><SidebarGroupContent><SidebarMenu>{item('Restaurants', 'All restaurants', Building2, !!account?.restaurants.length ? <SidebarMenuBadge className={COUNT}>{account.restaurants.length}</SidebarMenuBadge> : undefined)}</SidebarMenu></SidebarGroupContent></SidebarGroup>
    </SidebarContent>
    <SidebarFooter className="gap-4 p-3">
      {/* Hidden on short windows so the navigation never needs to scroll. */}
      <div className="mx-1 rounded-xl border border-white/10 bg-white/[0.04] p-4 [@media(max-height:760px)]:hidden"><ShieldCheck className="mb-2 size-5 text-brand"/><p className="text-xs font-semibold text-white">Built to keep playing</p><p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">Your content stays on your screen, even when Wi-Fi doesn’t.</p><Button variant="link" className="mt-2 h-auto p-0 text-xs text-brand" onClick={help}>How local-first works <ArrowUpRight className="size-3"/></Button></div>
      <SidebarMenu>{item('Settings', 'Settings', Settings2)}<SidebarMenuItem><SidebarMenuButton className={ITEM} onClick={help}><CircleHelp/><span>Help & getting started</span></SidebarMenuButton></SidebarMenuItem></SidebarMenu>
      <Separator/>
      <div className="flex items-center gap-3 px-2 pb-2">
        {account ? <><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">{account.email?.slice(0, 2).toUpperCase() || 'BL'}</span><div className="min-w-0"><p className="truncate text-xs font-semibold text-white">{account.email || 'Restaurant workspace'}</p><p className="mt-0.5 text-xs text-muted-foreground">{account.mode === 'cloud' ? 'Connected to Supabase' : 'Local development'}</p></div></>
          : <><Skeleton className="size-8 rounded-full bg-white/10"/><div className="space-y-2"><Skeleton className="h-3 w-28 bg-white/10"/><Skeleton className="h-3 w-20 bg-white/10"/></div></>}
      </div>
    </SidebarFooter>
  </Sidebar>;
}
