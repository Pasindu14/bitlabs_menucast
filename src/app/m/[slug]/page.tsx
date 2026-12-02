import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import Image from 'next/image';
import { Albert_Sans, Anybody, Instrument_Sans, Shrikhand } from 'next/font/google';
import '../menu.css';
import '../caffe.css';
import { pick, type PublicMenu } from '@/lib/menu';
import { getPublicMenu } from '@/lib/public-menu';
import { bodyHtml, buildModel } from '@/components/menu/view';
import { buildCafe, cafeBody, heroCup } from '@/components/menu/cafe-view';
import { MenuRuntime } from '@/components/menu/menu-runtime';

// The guest menu a table QR code opens. No login, no console code; the fonts are self-hosted by next/font.
const display = Anybody({ subsets: ['latin'], axes: ['wdth'], variable: '--mm-display', display: 'swap' });
const text = Instrument_Sans({ subsets: ['latin'], axes: ['wdth'], variable: '--mm-text', display: 'swap' });
// The café look: an old bar-sign script for names, a plain sans for the rest.
const cafeDisplay = Shrikhand({ subsets: ['latin'], weight: '400', variable: '--mc-display', display: 'swap' });
const cafeText = Albert_Sans({ subsets: ['latin'], variable: '--mc-text', display: 'swap' });
const fonts = `${display.variable} ${text.variable} ${cafeDisplay.variable} ${cafeText.variable}`;

export const viewport: Viewport = { themeColor: '#231F1B', viewportFit: 'cover', width: 'device-width', initialScale: 1 };

async function load(slug: string): Promise<PublicMenu | null | 'error'> {
  try { return await getPublicMenu(slug.toLowerCase()); } catch (error) { console.error(error); return 'error'; }
}

export async function generateMetadata({ params }: PageProps<'/m/[slug]'>): Promise<Metadata> {
  const menu = await load((await params).slug);
  if (!menu || menu === 'error') return { title: 'Menu', robots: { index: false } };
  const title = `${menu.name} · Menu`, description = pick(menu.tagline, 'it') || pick(menu.since, 'it') || menu.name;
  return { title, description, openGraph: { title, description, images: menu.cover && !menu.cover.startsWith('/') ? [menu.cover] : [] } };
}

export default function MenuPage({ params }: PageProps<'/m/[slug]'>) {
  return <Suspense fallback={<div className={`${fonts} mm`}/>}><Menu params={params}/></Suspense>;
}

/** Splits the venue name over two lines of roughly equal length, like a shop sign. */
function signLines(name: string) {
  const words = name.trim().split(/\s+/);
  if (words.length < 2 || name.length < 11) return [name];
  let best = 1, gap = Infinity;
  for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < gap) { gap = d; best = i; } }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

async function Menu({ params }: { params: PageProps<'/m/[slug]'>['params'] }) {
  const menu = await load((await params).slug);
  if (menu === 'error' || !menu) return <div className={`${fonts} mm-missing`}><div>
    <h1>{menu === 'error' ? 'Menu non disponibile' : 'Menu non trovato'}</h1>
    <p>{menu === 'error' ? 'Riprova tra un momento. · Please try again in a moment.' : 'Questo link non porta a nessun menu. · This link does not lead to a menu.'}</p>
  </div></div>;

  if (menu.style === 'caffe') return <div className={`${fonts} mc`}>
    <div className="bar" aria-hidden><span className="bar-name">{menu.name}</span></div>
    <header className="hero">
      <div className="hero-cup" aria-hidden><span className="cup pour" dangerouslySetInnerHTML={{ __html: heroCup() }}/></div>
      <div className="hero-copy">
        <p className="since" data-t="since">{pick(menu.since, 'it')}</p>
        <h1 className="name">{menu.name}</h1>
        <p className="tagline" data-t="tagline">{pick(menu.tagline, 'it')}</p>
      </div>
    </header>
    <div className="mc-body" dangerouslySetInnerHTML={{ __html: cafeBody(buildCafe(menu), 'it') }}/>
    <MenuRuntime menu={menu}/>
  </div>;

  const lines = signLines(menu.name);
  const size = `min(${Math.round(170 / Math.max(6, ...lines.map(l => l.length)))}vw, 92px)`;
  const model = buildModel(menu);
  return <div className={`${fonts} mm`}>
    <div className="bar" aria-hidden><span className="bar-name">{menu.name}</span></div>
    <header className={menu.cover ? 'hero' : 'hero plain'}>
      {menu.cover && <div className="hero-media">
        <Image src={menu.cover} alt="" fill priority sizes="(max-width: 540px) 100vw, 540px" unoptimized={menu.cover.startsWith('/')}/>
      </div>}
      <div className="hero-copy">
        <p className="since" data-t="since">{pick(menu.since, 'it')}</p>
        <h1 className="name" style={{ fontSize: size }}>{lines.map(line => <span key={line}>{line}</span>)}</h1>
        <p className="claim" data-t="tagline">{pick(menu.tagline, 'it')}</p>
      </div>
    </header>
    <div className="mm-body" dangerouslySetInnerHTML={{ __html: bodyHtml(model, { lang: 'it', query: '' }) }}/>
    <MenuRuntime menu={menu}/>
  </div>;
}
