import { pick, type Lang, type PublicMenu } from '@/lib/menu';
import { buildCafe, CAFE_UI, cafeChips, cafeFoot, cafeMenu, cafeSheet, heroCup, heroForNow, type CafeItem } from './cafe-view';

/** What the café page does after the first paint: language, sticky sections rail, and the cup sheet. Returns a cleanup. */
export function mountCafe(root: HTMLElement, menu: PublicMenu) {
  const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => el.querySelector(s) as T | null;
  const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => [...el.querySelectorAll(s)] as T[];
  const doc = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canVT = () => 'startViewTransition' in document && !reduced.matches;
  const vt = (update: () => void) => (document as Document & { startViewTransition: (cb: () => void) => { finished: Promise<void> } }).startViewTransition(update).finished;
  const buzz = (ms = 8) => { if (!reduced.matches && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); };
  const cleanups: (() => void)[] = [];
  const on = (target: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions) => { target.addEventListener(type, fn as EventListener, opts); cleanups.push(() => target.removeEventListener(type, fn as EventListener, opts)); };

  if (CSS.supports('transition-timing-function', 'linear(0, 1)')) {
    let x = 0, v = 0, t = 0; const dt = 1 / 240, pts: number[] = [];
    while (t < 2) { v += (-260 * (x - 1) - 24 * v) * dt; x += v * dt; t += dt; pts.push(x); if (t > .25 && Math.abs(x - 1) < .0015 && Math.abs(v) < .02) break; }
    const step = Math.max(1, Math.round(pts.length / 48)), out = ['0'];
    for (let i = step; i < pts.length; i += step) out.push(pts[i].toFixed(4));
    out.push('1');
    root.style.setProperty('--spring', `linear(${out.join(', ')})`); root.style.setProperty('--spring-dur', `${Math.round(t * 1000)}ms`);
  }

  const model = buildCafe(menu);
  const stored = localStorage.getItem('mm-lang');
  let lang: Lang = stored === 'it' || stored === 'en' ? stored : (navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en';

  function render() {
    doc.lang = lang;
    $$('[data-t]').forEach(el => { const key = el.dataset.t as 'since' | 'tagline'; el.textContent = pick(menu[key], lang); });
    $('.chips')!.innerHTML = cafeChips(model, lang);
    $('.mc-menu')!.innerHTML = cafeMenu(model, lang);
    $('.foot')!.innerHTML = cafeFoot(model, lang);
    const box = $('.lang')!; box.dataset.on = lang; box.setAttribute('aria-label', CAFE_UI[lang].lang);
    $$('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    spy(true); requestAnimationFrame(() => moveIndicator(false));
  }

  /* Rail: scroll decides the chip; a green pill slides to it. */
  let current = menu.sections[0] ? `s-${menu.sections[0].id}` : '', spyLock = 0;
  function moveIndicator(animate = true) {
    const chip = $(`.chip[data-target="${current}"]`), ind = $('.ind'); if (!chip || !ind) return;
    $$('.chip').forEach(c => c.setAttribute('aria-current', String(c === chip)));
    if (!animate) { ind.style.transition = 'none'; requestAnimationFrame(() => { ind.style.transition = ''; }); }
    ind.style.width = `${chip.offsetWidth}px`; ind.style.transform = `translateX(${chip.offsetLeft}px)`;
    const chips = $('.chips')!; chips.scrollTo({ left: chip.offsetLeft - (chips.clientWidth - chip.offsetWidth) / 2, behavior: animate && !reduced.matches ? 'smooth' : 'instant' });
  }
  function spy(force = false) {
    if (!force && Date.now() < spyLock) return;
    const secs = $$('.sec'); let hit = secs[0];
    for (const sec of secs) if (sec.getBoundingClientRect().top <= 52 + 58 + 40) hit = sec;
    if (hit && (hit.id !== current || force)) { current = hit.id; moveIndicator(!force); }
  }
  on($('.chips')!, 'click', (e: MouseEvent) => {
    const chip = (e.target as Element).closest<HTMLElement>('.chip'); if (!chip) return;
    buzz(); current = chip.dataset.target!; spyLock = Date.now() + 900; moveIndicator();
    document.getElementById(current)?.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'start' });
  });
  let ticking = false;
  const onScroll = () => { ticking = false; $('.bar')?.classList.toggle('on', scrollY > ($('.hero')?.offsetHeight || 300) - 60); $('.rail')?.classList.toggle('stuck', ($('.rail')?.getBoundingClientRect().top ?? 99) <= 53); spy(); };
  on(window, 'scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* The sheet: the cup drawn big, with what's inside. */
  const scrim = $('.scrim')!, sheet = $('.sheet')!, body = $('.sheet-body')!;
  let origin: HTMLElement | null = null, lastFocus: Element | null = null;
  function openSheet(item: CafeItem, fromEl: HTMLElement) {
    if (!sheet.hidden) return;
    lastFocus = document.activeElement; const title = $('[data-vt]', fromEl); origin = title;
    const show = () => {
      if (title) title.style.viewTransitionName = '';
      body.innerHTML = cafeSheet(item, lang); body.scrollTop = 0;
      sheet.setAttribute('aria-labelledby', 's-title'); sheet.hidden = false; scrim.hidden = false; doc.classList.add('mc-locked');
      $('#s-title')!.style.viewTransitionName = 'mc-title';
    };
    if (canVT() && title) { title.style.viewTransitionName = 'mc-title'; doc.classList.add('mc-vt-still'); vt(show).finally(() => { doc.classList.remove('mc-vt-still'); $('#s-title')?.style.removeProperty('view-transition-name'); }); }
    else show();
    setTimeout(() => $<HTMLElement>('.s-close', body)?.focus({ preventScroll: true }), 60);
  }
  function finishClose() { sheet.hidden = true; scrim.hidden = true; doc.classList.remove('mc-locked'); sheet.style.transform = ''; (lastFocus as HTMLElement | null)?.focus?.({ preventScroll: true }); }
  function closeSheet(fromDrag = false) {
    if (sheet.hidden) return;
    if (fromDrag || !canVT()) {
      if (reduced.matches) return finishClose();
      scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }).finished.then(a => a.cancel());
      sheet.animate([{ transform: sheet.style.transform || 'none' }, { transform: 'translateY(100%)' }], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished.then(a => { finishClose(); a.cancel(); });
      return;
    }
    const title = $('#s-title'), back = origin?.isConnected && origin.getBoundingClientRect().bottom > 0 ? origin : null;
    if (back && title) title.style.viewTransitionName = 'mc-title';
    doc.classList.add('mc-vt-still');
    vt(() => { if (back && title) { title.style.viewTransitionName = ''; back.style.viewTransitionName = 'mc-title'; } finishClose(); })
      .finally(() => { doc.classList.remove('mc-vt-still'); back?.style.removeProperty('view-transition-name'); });
  }
  let drag: { y: number; t: number; dy: number; v: number; id: number; cap?: boolean } | null = null;
  on(sheet, 'pointerdown', (e: PointerEvent) => { const el = e.target as Element; if ((el.closest('.sheet-body') && body.scrollTop > 0) || el.closest('button')) return; drag = { y: e.clientY, t: performance.now(), dy: 0, v: 0, id: e.pointerId }; });
  on(window, 'pointermove', (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = Math.max(0, e.clientY - drag.y), now = performance.now();
    if (dy > 4 && !drag.cap) { sheet.setPointerCapture?.(e.pointerId); drag.cap = true; }
    drag.v = (dy - drag.dy) / Math.max(1, now - drag.t); drag.dy = dy; drag.t = now;
    sheet.style.transform = `translateY(${dy}px)`; scrim.style.opacity = String(1 - Math.min(1, dy / 400));
  });
  on(window, 'pointerup', (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { dy, v } = drag; drag = null; scrim.style.opacity = '';
    if (dy > 120 || v > .6) return closeSheet(true);
    if (dy > 0) sheet.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 420, easing: getComputedStyle(root).getPropertyValue('--spring') || 'ease-out' });
    sheet.style.transform = '';
  });

  on($('.mc-menu')!, 'click', (e: MouseEvent) => { const el = (e.target as Element).closest<HTMLElement>('[data-id]'); if (el) { buzz(); openSheet(model.byKey.get(el.dataset.id!)!, el); } });
  on(scrim, 'click', () => closeSheet());
  on(root, 'click', (e: MouseEvent) => { if ((e.target as Element).closest('[data-act="close"]')) closeSheet(); });
  on(window, 'keydown', (e: KeyboardEvent) => { if (e.key === 'Escape') closeSheet(); });
  on($('.lang')!, 'click', (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-lang]'); if (!b || b.dataset.lang === lang) return;
    buzz(); lang = b.dataset.lang as Lang; localStorage.setItem('mm-lang', lang); $('.lang')!.dataset.on = lang;
    if (canVT()) { doc.classList.add('mc-vt-lang'); vt(render).finally(() => doc.classList.remove('mc-vt-lang')); } else render();
  });
  on(window, 'resize', () => moveIndicator(false));
  document.fonts?.ready.then(() => moveIndicator(false));

  // The server painted an espresso; at breakfast or aperitivo time the hero pours that hour's drink instead.
  const now = heroForNow(model), hero = $('.hero-cup .cup');
  if (hero && now !== 'espresso') hero.innerHTML = heroCup(now);

  // The server painted Italian; switch once if this phone reads English.
  if (lang !== 'it') render(); else { spy(true); moveIndicator(false); }
  onScroll();
  return () => { cleanups.forEach(fn => fn()); doc.classList.remove('mc-locked', 'mc-vt-still', 'mc-vt-lang'); };
}
