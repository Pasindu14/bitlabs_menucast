import { pick, type Lang, type PublicMenu } from '@/lib/menu';
import { bodyHtml, buildModel, chipsHtml, dishSheetHtml, esc, extraText, filterSheetHtml, fold, footHtml, highlight, menuHtml, quickHtml, UI, type Dish, type ViewState } from './view';

/*
 * Everything the guest page does after the first paint: language, sticky category rail, search, allergen filter,
 * the dish sheet with its view transition, drag-to-close, and the slices that build when they scroll in.
 * Plain DOM on purpose: it keeps the page light on cheap phones. Returns a cleanup for React.
 */
export function mountMenu(root: HTMLElement, menu: PublicMenu) {
  const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => el.querySelector(s) as T | null;
  const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => [...el.querySelectorAll(s)] as T[];
  const doc = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canVT = () => 'startViewTransition' in document && !reduced.matches;
  const buzz = (ms = 8) => { if (!reduced.matches && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); };
  const springEase = () => getComputedStyle(root).getPropertyValue('--spring') || 'ease-out';
  const cleanups: (() => void)[] = [];
  const on = (target: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions) => {
    target.addEventListener(type, fn as EventListener, opts); cleanups.push(() => target.removeEventListener(type, fn as EventListener, opts));
  };

  // A damped spring sampled into a CSS linear() easing, so transitions and view transitions feel physical.
  if (CSS.supports('transition-timing-function', 'linear(0, 1)')) {
    let x = 0, v = 0, t = 0; const dt = 1 / 240, pts: number[] = [];
    while (t < 2) { v += (-260 * (x - 1) - 24 * v) * dt; x += v * dt; t += dt; pts.push(x); if (t > .25 && Math.abs(x - 1) < .0015 && Math.abs(v) < .02) break; }
    const step = Math.max(1, Math.round(pts.length / 48)), out = ['0'];
    for (let i = step; i < pts.length; i += step) out.push(pts[i].toFixed(4));
    out.push('1');
    root.style.setProperty('--spring', `linear(${out.join(', ')})`); root.style.setProperty('--spring-dur', `${Math.round(t * 1000)}ms`);
  }

  const model = buildModel(menu);
  const stored = localStorage.getItem('mm-lang');
  // A saved choice wins; otherwise Italian phones get Italian and every other phone gets English.
  const s: ViewState = { lang: stored === 'it' || stored === 'en' ? stored : (navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en', query: '' };
  const excluded = new Set<number>((() => { try { return JSON.parse(localStorage.getItem('mm-excl') || '[]') as number[]; } catch { return []; } })());
  const t = () => UI[s.lang];
  const menuEl = () => $('.mm-menu')!;
  const holder = (el: Element) => (el.closest('li') || el) as HTMLElement;

  /* ---------- Render ---------- */
  function renderAll() {
    doc.lang = s.lang;
    $$('[data-t]').forEach(el => { const key = el.dataset.t as 'since' | 'tagline'; el.textContent = pick(menu[key], s.lang); });
    $('.chips')!.innerHTML = chipsHtml(model, s);
    menuEl().innerHTML = menuHtml(model, s);
    $('.quick')!.innerHTML = quickHtml(model, s);
    $('.foot')!.innerHTML = footHtml(model, s);
    $('[data-act="search"] span')!.textContent = t().search;
    $('[data-act="filter"] span')!.textContent = t().allergens;
    const input = $<HTMLInputElement>('.find input')!; input.placeholder = t().searchPh; input.setAttribute('aria-label', t().search);
    $('.find-cancel')!.textContent = t().cancel;
    const lang = $('.lang')!; lang.dataset.on = s.lang; lang.setAttribute('aria-label', t().lang);
    $$('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === s.lang)));
    applyFilters(false); watchArt(); spy(true);
    requestAnimationFrame(() => moveIndicator(false));
  }

  /* Tray slices build themselves the first time they scroll into view. */
  let artIO: IntersectionObserver | undefined;
  function watchArt() {
    artIO?.disconnect();
    if (reduced.matches || !('IntersectionObserver' in window)) { $$('.art.wait').forEach(a => a.classList.remove('wait')); return; }
    artIO = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.replace('wait', 'build'); artIO?.unobserve(e.target); } }), { threshold: .45 });
    $$('.art.wait').forEach(a => artIO!.observe(a));
  }
  cleanups.push(() => artIO?.disconnect());

  /* ---------- Search + allergen filter, with FLIP so rows glide instead of jumping ---------- */
  const visibleOf = (d: Dish) => (!s.query || d.hay.includes(fold(s.query))) && !d.allergens.some(n => excluded.has(n));
  function applyFilters(animate = true) {
    const items = $$('.mm-menu [data-id]');
    const before = animate && !reduced.matches ? new Map(items.filter(el => !holder(el).hidden).map(el => [el, el.getBoundingClientRect().top])) : null;
    let shown = 0;
    for (const el of items) {
      const d = model.byKey.get(el.dataset.id!)!, ok = visibleOf(d);
      holder(el).hidden = !ok; if (ok) shown++;
      $('[data-vt]', el)!.innerHTML = highlight(pick(d.name, s.lang), s);
      const tops = $('.dish-tops', el); if (tops) tops.innerHTML = extraText(d, s);
    }
    $$('.mm-menu .sec').forEach(sec => { sec.hidden = !$$('[data-id]', sec).some(el => !holder(el).hidden); });
    $('.quick')!.hidden = !(rail.classList.contains('searching') && !s.query && !!model.quick.length);
    const empty = $('.empty')!;
    empty.hidden = shown > 0;
    if (!shown) empty.innerHTML = `${esc(s.query ? t().none(s.query) : t().hiddenAll)}<br><button type="button" data-act="clear">${esc(t().showAll)}</button>`;
    const count = $('.count')!; count.hidden = !excluded.size; count.textContent = String(excluded.size);
    if (before) {
      const vh = innerHeight;
      for (const el of items) {
        if (holder(el).hidden) continue;
        const now = el.getBoundingClientRect().top; if (now > vh + 40 || now < -200) continue;
        const was = before.get(el);
        if (was === undefined) el.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
        else if (Math.abs(was - now) > 1) el.animate([{ transform: `translateY(${was - now}px)` }, { transform: 'none' }], { duration: 440, easing: springEase() });
      }
    }
    const status = $('.f-status'); if (status) status.textContent = excluded.size ? t().hidden(model.dishes.filter(d => d.allergens.some(n => excluded.has(n))).length) : '';
  }

  /* ---------- Category rail: scroll position decides the chip; a red pill slides to it ---------- */
  const rail = $('.rail')!, bar = $('.bar'), hero = $('.hero');
  let current = model.sections[0] ? `s-${model.sections[0].section.id}` : '', spyLock = 0;
  function moveIndicator(animate = true) {
    const chip = $(`.chip[data-target="${current}"]`), ind = $('.ind');
    if (!chip || !ind) return;
    $$('.chip').forEach(c => c.setAttribute('aria-current', String(c === chip)));
    if (!animate) { ind.style.transition = 'none'; requestAnimationFrame(() => { ind.style.transition = ''; }); }
    ind.style.width = `${chip.offsetWidth}px`; ind.style.transform = `translateX(${chip.offsetLeft}px)`;
    const chips = $('.chips')!;
    chips.scrollTo({ left: chip.offsetLeft - (chips.clientWidth - chip.offsetWidth) / 2, behavior: animate && !reduced.matches ? 'smooth' : 'instant' });
  }
  function spy(force = false) {
    if (!force && Date.now() < spyLock) return;
    const line = 50 + 58 + 40, secs = $$('.mm-menu .sec:not([hidden])');
    let hit = secs[0];
    for (const sec of secs) if (sec.getBoundingClientRect().top <= line) hit = sec;
    if (hit && (hit.id !== current || force)) { current = hit.id; moveIndicator(!force); }
  }
  on($('.chips')!, 'click', (e: MouseEvent) => {
    const chip = (e.target as Element).closest<HTMLElement>('.chip'); if (!chip) return;
    buzz(); current = chip.dataset.target!; spyLock = Date.now() + 900; moveIndicator();
    root.ownerDocument.getElementById(current)?.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'start' });
  });

  /* ---------- Scroll: compact bar, stuck rail, title width where scroll timelines are missing ---------- */
  const scrollTimelines = CSS.supports('animation-timeline: scroll()');
  let ticking = false;
  function onScroll() {
    ticking = false;
    const y = scrollY;
    bar?.classList.toggle('on', y > (hero?.offsetHeight || 300) - 80);
    rail.classList.toggle('stuck', rail.getBoundingClientRect().top <= 51);
    spy();
    if (!scrollTimelines && !reduced.matches) $('.name')?.style.setProperty('--ws', String(100 - Math.min(1, y / 300) * 19));
  }
  on(window, 'scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* ---------- Sheet (dish detail + allergen filter) ---------- */
  const scrim = $('.scrim')!, sheet = $('.sheet')!, body = $('.sheet-body')!;
  let origin: HTMLElement | null = null, lastFocus: Element | null = null, mode: 'dish' | 'filter' | null = null;
  const vt = (update: () => void) => (document as Document & { startViewTransition: (cb: () => void) => { finished: Promise<void> } }).startViewTransition(update).finished;

  function openSheet(kind: 'dish' | 'filter', d?: Dish, fromEl?: HTMLElement) {
    if (!sheet.hidden) return;
    mode = kind; lastFocus = document.activeElement;
    const title = fromEl ? $('[data-vt]', fromEl) : null;
    const show = () => {
      if (title) title.style.viewTransitionName = '';
      body.innerHTML = kind === 'dish' && d ? dishSheetHtml(d, s, !reduced.matches) : filterSheetHtml(excluded, s);
      body.scrollTop = 0;
      sheet.setAttribute('aria-labelledby', 's-title');
      sheet.hidden = false; scrim.hidden = false; doc.classList.add('mm-locked');
      if (title) $('#s-title')!.style.viewTransitionName = 'mm-title';
      if (kind === 'filter') applyFilters(false);
    };
    origin = title;
    if (canVT()) {
      if (title) title.style.viewTransitionName = 'mm-title';
      doc.classList.add('mm-vt-still');
      vt(show).finally(() => { doc.classList.remove('mm-vt-still'); $('#s-title')?.style.removeProperty('view-transition-name'); });
    } else {
      show();
      if (!reduced.matches) { sheet.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 480, easing: springEase() }); scrim.animate([{ opacity: 0 }, { opacity: 1 }], 250); }
    }
    setTimeout(() => $<HTMLElement>('.s-close', body)?.focus({ preventScroll: true }), 60);
  }
  function finishClose() {
    sheet.hidden = true; scrim.hidden = true; doc.classList.remove('mm-locked'); sheet.style.transform = '';
    mode = null; (lastFocus as HTMLElement | null)?.focus?.({ preventScroll: true });
  }
  function closeSheet(fromDrag = false) {
    if (sheet.hidden) return;
    if (fromDrag || !canVT()) {
      if (reduced.matches) return finishClose();
      const from = sheet.style.transform || 'translateY(0)';
      scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }).finished.then(a => a.cancel());
      sheet.animate([{ transform: from }, { transform: 'translateY(100%)' }], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished.then(a => { finishClose(); a.cancel(); });
      return;
    }
    const title = $('#s-title'), back = mode === 'dish' && origin?.isConnected && origin.getBoundingClientRect().bottom > 0 ? origin : null;
    if (back && title) title.style.viewTransitionName = 'mm-title';
    doc.classList.add('mm-vt-still');
    vt(() => { if (back && title) { title.style.viewTransitionName = ''; back.style.viewTransitionName = 'mm-title'; } finishClose(); })
      .finally(() => { doc.classList.remove('mm-vt-still'); back?.style.removeProperty('view-transition-name'); });
  }

  // Drag the sheet down to close: follows the finger, closes on distance or a quick flick, springs back otherwise.
  let drag: { y: number; t: number; dy: number; v: number; id: number; captured?: boolean } | null = null;
  on(sheet, 'pointerdown', (e: PointerEvent) => {
    const target = e.target as Element;
    if (target.closest('.sheet-body') && body.scrollTop > 0) return;
    if (target.closest('button')) return;
    drag = { y: e.clientY, t: performance.now(), dy: 0, v: 0, id: e.pointerId };
  });
  on(window, 'pointermove', (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = Math.max(0, e.clientY - drag.y), now = performance.now();
    if (dy > 4 && !drag.captured) { sheet.setPointerCapture?.(e.pointerId); drag.captured = true; }
    drag.v = (dy - drag.dy) / Math.max(1, now - drag.t); drag.dy = dy; drag.t = now;
    sheet.style.transform = `translateY(${dy}px)`;
    scrim.style.opacity = String(1 - Math.min(1, dy / 400));
  });
  on(window, 'pointerup', (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { dy, v } = drag; drag = null; scrim.style.opacity = '';
    if (dy > 120 || v > .6) return closeSheet(true);
    if (dy > 0) sheet.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 420, easing: springEase() });
    sheet.style.transform = '';
  });
  on(window, 'pointercancel', () => { drag = null; sheet.style.transform = ''; scrim.style.opacity = ''; });

  /* ---------- Events ---------- */
  const input = $<HTMLInputElement>('.find input')!;
  const saveExcl = () => localStorage.setItem('mm-excl', JSON.stringify([...excluded]));
  // Where results start: the ingredient shortcuts when they show, otherwise the menu itself.
  const resultsTop = () => { const q = $('.quick')!; return (q.hidden ? menuEl() : q).getBoundingClientRect().top + scrollY - 50 - 58; };
  function startSearch() {
    buzz(); rail.classList.add('searching'); applyFilters(false);
    scrollTo({ top: resultsTop(), behavior: reduced.matches ? 'instant' : 'smooth' });
    input.focus({ preventScroll: true });
  }
  function setQuery(value: string) {
    s.query = value.trim(); applyFilters();
    if (rail.classList.contains('searching')) scrollTo({ top: resultsTop(), behavior: 'instant' });
  }
  function stopSearch() { rail.classList.remove('searching'); input.value = ''; input.blur(); setQuery(''); }

  on(menuEl(), 'click', (e: MouseEvent) => { const el = (e.target as Element).closest<HTMLElement>('[data-id]'); if (el) { buzz(); openSheet('dish', model.byKey.get(el.dataset.id!), el); } });
  on(scrim, 'click', () => closeSheet());
  on(window, 'keydown', (e: KeyboardEvent) => { if (e.key === 'Escape') { if (!sheet.hidden) closeSheet(); else if (rail.classList.contains('searching')) stopSearch(); } });
  on(root, 'click', (e: MouseEvent) => {
    const target = e.target as Element;
    const act = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'close') closeSheet();
    if (act === 'search') startSearch();
    if (act === 'filter') { buzz(); openSheet('filter'); }
    if (act === 'reset') { excluded.clear(); saveExcl(); $$('.f-opt').forEach(b => b.setAttribute('aria-pressed', 'false')); applyFilters(); }
    if (act === 'clear') { excluded.clear(); saveExcl(); stopSearch(); applyFilters(); }
    const opt = target.closest<HTMLElement>('.f-opt');
    if (opt) { const n = Number(opt.dataset.al); if (excluded.has(n)) excluded.delete(n); else excluded.add(n); opt.setAttribute('aria-pressed', String(excluded.has(n))); buzz(6); saveExcl(); applyFilters(); }
    const q = target.closest<HTMLElement>('[data-q]');
    if (q) { buzz(); input.value = q.dataset.q!; setQuery(q.dataset.q!); }
  });
  on($('.find-cancel')!, 'click', stopSearch);
  on(input, 'input', () => setQuery(input.value));
  on($('.lang')!, 'click', (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-lang]'); if (!b || b.dataset.lang === s.lang) return;
    buzz(); s.lang = b.dataset.lang as Lang; localStorage.setItem('mm-lang', s.lang);
    $('.lang')!.dataset.on = s.lang;
    if (canVT()) { doc.classList.add('mm-vt-lang'); vt(renderAll).finally(() => doc.classList.remove('mm-vt-lang')); } else renderAll();
  });
  on(window, 'resize', () => moveIndicator(false));
  document.fonts?.ready.then(() => moveIndicator(false));

  // The server painted Italian; switch once if this phone wants English, then wire everything up.
  if (s.lang !== 'it' || excluded.size) renderAll(); else { applyFilters(false); watchArt(); spy(true); moveIndicator(false); }
  onScroll();

  return () => { cleanups.forEach(fn => fn()); doc.classList.remove('mm-locked', 'mm-vt-still', 'mm-vt-lang'); };
}
export { bodyHtml };
