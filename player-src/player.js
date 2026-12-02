import './polyfills.js';
import { isBusinessOpen, restartWindowKey } from './schedule.js';
const $ = id => document.getElementById(id);
const MEDIA = 'menucast-media-v1';
const video = $('video'), stage = $('stage'), main = $('main'), strip = $('strip'), track = $('track');
let active = null, pending = null, previous = null, index = 0, current = null, timer = null, quietTimer = null;
let syncing = false, transitioning = false, stopped = true, persistent = false, cachedCount = 0, lastError = '', db, cache, lastProgress = Date.now(), lastTime = -1, status = 'Starting';
let shellWaiting = 0, shellRegistration = null, restartDue = 0;
let stripKey = null, stripToken = 0, stripAnim = null, stripTimer = null;
// A playlist being downloaded keeps its verified files across failures, and retries slow down instead of repeating.
let staged = null, failedVersion = '', failures = 0, retryAt = 0, revoked = false;
// `held` is a newer playlist with missing files, set aside at start-up and kept on disk until it is repaired.
let held = null, misses = 0, syncError = '';
const RETRY_FIRST = 15000, RETRY_MAX = 10 * 60 * 1000;
// stop() bumps the epoch so a playback step that is still loading knows it was cancelled.
let epoch = 0, activating = Promise.resolve();
// Two picture layers: the next one is decoded behind the current one, then fades in over it.
let front = $('image'), back = $('imageNext'), fadeTimer = null, disarmTimer = null;
const FADE_MS = 350;
let live = false, lastSync = 0, connecting = false, socket = null, socketTimer = null, socketRetry = 0, socketRef = 0, heartbeatTimer = null;
const KEY = 'menucast-screen-key', NEXT_KEY = 'menucast-next-key';
let token = localStorage.getItem(KEY) || '';
// A screen without a key takes a new one at once. A screen with content keeps its key until the new one is verified,
// so an old bookmark or a typing mistake cannot erase what it is playing.
function offerKey(key) {
  if (token && key !== token) { localStorage.setItem(NEXT_KEY, key); return; }
  token = key; localStorage.setItem(KEY, key); localStorage.removeItem(NEXT_KEY);
}
const incoming = new URLSearchParams(location.hash.slice(1)).get('key');
if (incoming) { offerKey(incoming); history.replaceState(null, '', location.pathname); }
const mediaKey = item => `/player/media/${item.sha256}`;
const auth = () => ({ Authorization: `Bearer ${token}` });
function openDB() { return new Promise((resolve, reject) => { const req = indexedDB.open('menucast-player', 1); req.onupgradeneeded = () => req.result.createObjectStore('state'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); }); }
function get(key) { return new Promise((resolve, reject) => { const tx = db.transaction('state'); const request = tx.objectStore('state').get(key); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function put(key, value) { return new Promise((resolve, reject) => { const tx = db.transaction('state', 'readwrite'); tx.objectStore('state').put(value, key); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); }); }
async function digest(buffer) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))).map(v => v.toString(16).padStart(2, '0')).join(''); }
function message(text) { $('message').textContent = text; }
// What the TV shows on its system screen. Internal states and errors stay in English: the dashboard reads them.
function show(headline, text, eyebrow) { $('headline').textContent = headline; if (text !== undefined) message(text); if (eyebrow !== undefined) $('eyebrow').textContent = eyebrow; }
const STATE_WORDS = { 'Outside business hours': 'Outside opening hours', 'Cache incomplete': 'Saved menu incomplete' };
const stateWords = value => STATE_WORDS[value] || value;
/** Plain words for the problems a guest might see on the wall, with the technical text kept for Details. */
function problemText(error) {
  if (/disconnected in the dashboard/i.test(error)) return 'This TV was disconnected in the console. Open Details and choose Disconnect to connect it again.';
  if (/No media has been published/i.test(error)) return 'Nothing is published for this TV yet. Publish a playlist from the console.';
  if (/Not enough local storage/i.test(error)) return 'This TV does not have enough space for the menu. The current menu stays as it is.';
  if (/Failed to fetch|NetworkError|timed out|aborted/i.test(error)) return 'This TV cannot reach the internet. Check the Wi-Fi: the menu downloads by itself as soon as it is back.';
  return `Something went wrong: ${error}`;
}
function wake() { document.body.classList.remove('quiet'); clearTimeout(quietTimer); quietTimer = setTimeout(() => document.body.classList.add('quiet'), 5000); }
async function fullscreen() { try { const root = document.documentElement; await (root.requestFullscreen || root.webkitRequestFullscreen).call(root); } catch { lastError = 'Fullscreen requires a button press or browser support.'; } }
$('fullscreen').onclick = fullscreen;
$('details').onclick = () => { $('diagnostics').hidden = false; updateDetails(); };
$('closeDetails').onclick = () => { $('diagnostics').hidden = true; wake(); };
function disarm() { clearTimeout(disarmTimer); disarmTimer = null; $('disconnect').textContent = 'Disconnect'; }
$('disconnect').onclick = async () => {
  if (!disarmTimer) { $('disconnect').textContent = 'Press again to remove content'; disarmTimer = setTimeout(disarm, 5000); wake(); return; }
  disarm(); stop(); localStorage.removeItem(KEY); localStorage.removeItem(NEXT_KEY); await put('playlists', null); await put('tokenHash', null); await caches.delete(MEDIA); location.reload();
};
$('connect').onsubmit = event => { event.preventDefault(); const value = $('token').value.trim(); if (!/^[a-f0-9]{64}$/.test(value)) { message('Enter the 64-character screen key from the console.'); return; } offerKey(value); location.reload(); };
['pointermove','pointerdown','keydown'].forEach(event => window.addEventListener(event, wake));
['pointerdown','keydown'].forEach(event => window.addEventListener(event, () => {
  if (!stopped && current?.type === 'video' && video.paused) void video.play().then(() => { clearTimeout(timer); status = 'Playing'; lastError = ''; $('startPlayback').hidden = true; }).catch(() => {});
}));
document.addEventListener('fullscreenchange', () => { $('fullscreen').textContent = document.fullscreenElement ? 'Fullscreen active' : 'Fullscreen'; });
$('startPlayback').onclick = () => { video.muted = active?.muted ?? true; void video.play().then(() => { clearTimeout(timer); status = 'Playing'; lastError = ''; $('startPlayback').hidden = true; }).catch(() => {}); };
function stop() { epoch++; $('startPlayback').hidden = true; stopStrip(); clearTimeout(timer); timer = null; releaseVideo(); hideStills(); current = null; stopped = true; }
function releaseVideo() { video.pause(); video.removeAttribute('src'); video.load(); video.hidden = true; }
function clearStill(still) { still.classList.remove('on'); still.classList.remove('top'); still.hidden = true; still.removeAttribute('src'); }
function hideStills() { clearTimeout(fadeTimer); clearStill(front); clearStill(back); }
// A decode that never settles (seen on old TVs) must not freeze the playlist.
function decoded(still) {
  if (!still.decode) return Promise.resolve(true);
  return Promise.race([still.decode().then(() => true, () => still.complete && still.naturalWidth > 0), sleep(8000).then(() => false)]);
}
// The old picture or video frame stays until the new picture is ready, so there is never a black flash.
async function showStill(item, mine) {
  const incoming = back, outgoing = front;
  clearTimeout(fadeTimer);
  clearStill(incoming); incoming.style.objectFit = fitFor('imageFit'); incoming.src = mediaKey(item);
  const ready = await decoded(incoming);
  if (mine !== epoch || !ready) return false;
  front = incoming; back = outgoing;
  outgoing.classList.remove('top'); incoming.classList.add('top'); incoming.hidden = false;
  void incoming.offsetWidth; // Apply the starting opacity before fading in.
  incoming.classList.add('on');
  fadeTimer = setTimeout(() => { clearStill(outgoing); releaseVideo(); }, FADE_MS);
  return true;
}
// Pictures sit above the video until it is really playing, then fade away.
function revealVideo() {
  // A late event from an earlier video must not hide the picture that replaced it.
  if (front.hidden || !current || current.type !== 'video') return;
  front.classList.remove('on'); clearTimeout(fadeTimer); fadeTimer = setTimeout(hideStills, FADE_MS);
}
// A layout can set its own fit for videos or pictures; otherwise the screen's setting applies.
const fitFor = kind => (active.layout && active.layout[kind]) || active.fit;
// Layouts: the main zone plays items one by one; the strip is an independent image carousel.
const SPEEDS = { slow: 40, medium: 80, fast: 140 };
const isSide = item => item.type === 'video' && item.zone === 'side';
function mainItems(layout) {
  if (layout.type === 'fullscreen') return active.items;
  if (layout.type === 'only-image') return active.items.filter(item => item.type === 'image');
  if (layout.type === 'dual-video') return active.items.filter(item => !isSide(item));
  return layout.type === 'carousel' ? [] : active.items.filter(item => item.type === 'video');
}
// Wide + vertical layout: a second, muted video takes turns in the right-hand column.
const side = $('side'); let sideTimer = null, sideBlob = '', sideTime = -1, sideProgress = 0, sideBlockedAt = 0;
const SINGLE_KEY = 'menucast-single-video';
// A TV that could not play two videos is left alone for a day.
function oneVideoOnly() { const at = Math.max(sideBlockedAt, Number(localStorage.getItem(SINGLE_KEY)) || 0); return at > 0 && Date.now() - at < BAD_FOR; }
function stopSide() {
  clearTimeout(sideTimer); side.onended = null; side.pause(); side.removeAttribute('src'); side.load(); side.hidden = true; side.classList.remove('incoming');
  if (sideBlob) { URL.revokeObjectURL(sideBlob); sideBlob = ''; }
}
// Nothing is lost: the full-screen layout plays every item one after another.
function blockSide() {
  sideBlockedAt = Date.now(); try { localStorage.setItem(SINGLE_KEY, String(sideBlockedAt)); } catch { /* storage unavailable */ }
  lastError = 'This TV could not play two videos at once, so they play one after another.';
  stopStrip(); clearTimeout(timer); timer = setTimeout(next, 0);
}
async function startSide(wanted) {
  const mine = stripToken, clips = [];
  for (const item of wanted) if (await cache.match(mediaKey(item))) clips.push(item);
  if (mine !== stripToken || !clips.length) return;
  strip.className = 'side'; strip.hidden = false;
  let at = 0, failed = 0;
  const show = async () => {
    if (mine !== stripToken) return;
    const item = clips[at++ % clips.length];
    // Each following clip scrolls up from below.
    if (at > 1) side.classList.add('incoming');
    let playing = false;
    for (const mode of ['cache', 'blob']) {
      let source = mediaKey(item);
      if (mode === 'blob') {
        const stored = await cache.match(source); if (!stored) break;
        const blob = await stored.blob(); if (mine !== stripToken) return;
        if (sideBlob) URL.revokeObjectURL(sideBlob);
        source = sideBlob = URL.createObjectURL(blob);
      }
      side.hidden = false; side.muted = true; side.loop = clips.length === 1; side.style.objectFit = fitFor('videoFit'); side.src = source;
      sideProgress = Date.now(); sideTime = -1;
      playing = await side.play().then(() => true, () => false);
      if (mine !== stripToken) return;
      if (playing) break;
    }
    if (playing) { failed = 0; void side.offsetWidth; side.classList.remove('incoming'); return; }
    if (++failed >= clips.length) blockSide(); else sideTimer = setTimeout(show, 1000);
  };
  side.onended = () => { void show(); };
  await show();
}
// With one video decoder, starting the second video freezes one of the two. Either way, fall back.
function checkSide() {
  if (side.hidden || stopped || probing) return;
  if (side.currentTime !== sideTime) { sideTime = side.currentTime; sideProgress = Date.now(); }
  const mainFrozen = current && current.type === 'video' && status === 'Playing' && Date.now() - lastProgress > 8000;
  if (mainFrozen || Date.now() - sideProgress > 15000) blockSide();
}
function stopStrip() {
  stopSide(); stripToken++; stripKey = null; clearTimeout(stripTimer); stripAnim?.cancel(); stripAnim = null;
  track.replaceChildren(); strip.hidden = true;
}
// For TVs mounted sideways or upside down. Older playlists carry no orientation and stay as they are.
function applyOrientation() { document.body.dataset.orientation = (active && active.orientation) || 'landscape'; }
const SINGLE_ZONE = ['fullscreen', 'only-video', 'only-image'];
function applyLayout(layout) {
  applyOrientation();
  document.body.dataset.layout = layout.type; stage.style.setProperty('--split', `${layout.split || 65}%`);
  main.hidden = layout.type === 'carousel';
  if (SINGLE_ZONE.indexOf(layout.type) >= 0) { stopStrip(); return; }
  if (stripKey === active.version) return;
  stopStrip(); stripKey = active.version;
  if (layout.type === 'dual-video') void startSide(active.items.filter(isSide));
  else void startStrip(layout, active.items.filter(item => item.type === 'image'));
}
async function startStrip(layout, wanted) {
  const mine = stripToken, images = [];
  for (const item of wanted) if (await cache.match(mediaKey(item))) images.push(item);
  if (mine !== stripToken || !images.length) return;
  // Beside a video, pictures stack and scroll downwards.
  const vertical = /-(left|right)$/.test(layout.type);
  strip.className = layout.carousel === 'slide' ? 'slide' : vertical ? 'vertical' : 'horizontal'; strip.style.setProperty('--fit', fitFor('imageFit')); strip.hidden = false;
  const tile = item => { const img = new Image(); img.alt = ''; img.decoding = 'async'; img.src = mediaKey(item); return img; };
  if (layout.carousel === 'slide') {
    const slide = tile(images[0]); track.replaceChildren(slide); let at = 0;
    const show = () => {
      if (mine !== stripToken) return; const item = images[at++ % images.length]; track.style.opacity = 0;
      stripTimer = setTimeout(() => { if (mine !== stripToken) return; slide.src = mediaKey(item); track.style.opacity = 1; stripTimer = setTimeout(show, item.duration * 1000); }, 350);
    };
    show(); return;
  }
  // Continuous scroll: repeat the group until the view is covered, then slide by exactly one group, forever.
  const group = () => images.map(tile);
  track.replaceChildren(...group());
  await Promise.all([...track.children].map(img => img.decode().catch(() => {})));
  if (mine !== stripToken) return;
  const size = vertical ? track.scrollHeight : track.scrollWidth, view = vertical ? strip.clientHeight : strip.clientWidth;
  if (!size || !view) return;
  for (let i = 0, copies = Math.ceil(view / size); i < copies; i++) track.append(...group());
  const first = track.children[0], second = track.children[images.length];
  const shift = vertical ? second.offsetTop - first.offsetTop : second.offsetLeft - first.offsetLeft;
  if (shift <= 0) return;
  const pixelsPerSecond = (SPEEDS[layout.speed] || SPEEDS.medium) * (Math.max(window.innerHeight, 360) / 1080);
  stripAnim = track.animate([{ transform: 'translate3d(0,0,0)' }, { transform: vertical ? `translate3d(0,${-shift}px,0)` : `translate3d(${-shift}px,0,0)` }], { duration: (shift / pixelsPerSecond) * 1000, iterations: Infinity, easing: 'linear' });
}
// A new player version waits in the background. Swap it in only when nothing is on screen (closed hours),
// or at a playback boundary on screens with no business hours, then reload to run the new code.
function watchShell(registration) {
  shellRegistration = registration;
  // Just opened or reloaded: nothing important is on screen yet, so switch to the new player straight away.
  const check = () => { if (registration.waiting && !shellWaiting) { shellWaiting = Date.now(); if (performance.now() < 60000) applyShell(); } };
  registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', check)); check();
}
function applyShell() {
  if (!shellWaiting || !shellRegistration?.waiting) return false;
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  shellRegistration.waiting.postMessage('skip-waiting'); shellWaiting = 0; return true;
}
// Nightly restart clears memory TV browsers leak over days of video. While the screen is dark it restarts at once;
// during playback it waits for the next item, and forces it after 10 minutes (e.g. one very long video).
function checkRestart() {
  if (!active || performance.now() < 3600000) return; // just started: already fresh, and avoids restart loops
  if (restartDue) { if (Date.now() - restartDue > 600000) restartNow(); return; }
  let key; try { key = restartWindowKey(active.schedule); } catch { return; }
  if (!key || localStorage.getItem('menucast-restart-day') === key) return;
  localStorage.setItem('menucast-restart-day', key); restartDue = Date.now();
  if (stopped) restartNow();
}
function restartNow() { if (shellWaiting && applyShell()) return; location.reload(); }
// Both the sync loop and playback ask for the switch, so the requests run one after another.
function activate() {
  const run = activating.then(swapPlaylist);
  activating = run.catch(() => {});
  return run;
}
async function swapPlaylist() {
  const next = pending;
  if (!next) return;
  // One IndexedDB record switches the entire playlist atomically after verification.
  await put('playlists', { active: next, previous: active });
  previous = active; active = next; index = 0; held = null; misses = 0;
  // Rebuild the carousel: a repaired playlist keeps its version but gains files.
  stripKey = null;
  if (pending === next) pending = null;
  await cleanup();
  // Tell the dashboard right away instead of at the next 30-second report.
  void heartbeat();
}
async function cleanup() {
  // Without knowing which playlist this screen needs, deleting anything is a guess.
  if (!active && !pending && !staged) return;
  const keep = new Set([active, previous, pending, staged, held].reduce((all, list) => all.concat(list?.items || []), []).map(mediaKey));
  for (const req of await cache.keys()) if (!keep.has(new URL(req.url).pathname)) await cache.delete(req);
}
async function next() {
  if (transitioning) return;
  transitioning = true;
  try { await advance(); } finally { transitioning = false; }
}
async function advance() {
  clearTimeout(timer);
  try { await activate(); } catch (error) { lastError = `Could not activate update: ${error.message}`; pending = null; }
  if (!active || !isBusinessOpen(active.schedule)) { evaluateSchedule(); return; }
  if (shellWaiting && Date.now() - shellWaiting > 600000 && !active.schedule.enabled && applyShell()) return;
  if (restartDue) { restartNow(); return; }
  document.body.classList.remove('closed'); $('setup').hidden = true; stopped = false;
  const mine = epoch;
  if (!active.items.length) { stop(); return; }
  const chosen = active.layout || { type: 'fullscreen' };
  const layout = chosen.type === 'dual-video' && oneVideoOnly() ? { type: 'fullscreen' } : chosen; applyLayout(layout);
  const list = mainItems(layout);
  if (!list.length) { clearTimeout(timer); releaseVideo(); hideStills(); current = null; status = 'Playing'; timer = setTimeout(next, 15000); return; }
  const item = list[index++ % list.length]; current = item; lastProgress = Date.now(); lastTime = -1;
  video.style.objectFit = fitFor('videoFit'); video.muted = active.muted;
  // A lone video repeats natively; reloading it every cycle leaves a visible pause.
  video.loop = item.type === 'video' && list.length === 1;
  const cached = await cache.match(mediaKey(item));
  if (mine !== epoch) return;
  if (!cached) {
    // Move straight to the next item; wait only after a whole round found nothing.
    lastError = `Cached file missing: ${item.name}`; status = 'Cache incomplete';
    const nothing = ++misses >= list.length;
    if (nothing) misses = 0;
    if (nothing && !cachedCount) { $('setup').hidden = false; show('The saved menu is incomplete.', 'The downloaded content is missing. Connect this TV to the internet and it downloads again by itself.', ''); }
    timer = setTimeout(next, nothing ? 5000 : 0); return;
  }
  misses = 0;
  if (item.type === 'video') {
    video.hidden = false;
    // Some TV media players cannot read the cached file through the service worker (media error 4).
    // Fall back to a blob copy, then to feeding the cached bytes through Media Source, and only then to streaming online.
    // A mode is remembered as unusable only when a later mode worked, so one bad file cannot disable the cache.
    let failure = new Error('No playable source'); probing = true;
    const trail = [], failed = [];
    for (const mode of playOrder()) {
      let source;
      try { source = await sourceFor(item, mode); } catch (error) { if (mine !== epoch) return abandon(); trail.push(`${mode}: ${error.message}`); failed.push(mode); continue; }
      if (mine !== epoch) return abandon();
      video.src = source;
      failure = mode === 'mse' ? await Promise.race([tryPlay(), msePatience()]) : await tryPlay();
      if (mine !== epoch) return abandon();
      if (!failure) { sourceMode = mode; markGood(mode); failed.forEach(markBad); break; }
      trail.push(`${mode}: ${failure.name} ${video.error ? `code ${video.error.code} ${(video.error.message || '').slice(0, 50)}` : ''}`.trim()); failed.push(mode);
      // A media error (unsupported format, failed decode) can be specific to this way of loading the file, so try the next.
      // Anything else, such as blocked autoplay, would fail the same way every time.
      if (failure.name !== 'NotSupportedError' && !video.error) break;
    }
    probing = false;
    if (!failure) {
      clearTimeout(timer); status = 'Playing'; $('startPlayback').hidden = true; revealVideo();
      if (sourceMode !== 'cache') lastError = `Playing via ${{ blob: 'memory copy', mse: 'media source', stream: 'ONLINE stream (needs internet)' }[sourceMode]}. Tried: ${trail.join('; ')}`.slice(0, 290);
    }
    else {
      // The right-hand video may be holding the only decoder: free it and try this item again.
      if (layout.type === 'dual-video' && !side.hidden && failure.name !== 'NotAllowedError') { index--; blockSide(); return; }
      lastError = (failure.name === 'NotAllowedError' ? 'Playback needs permission. Press a remote key or click the screen.'
        : failure.name === 'NotSupportedError' ? unsupportedReason()
        : `Video could not start (${failure.name}).`) + ` Tried: ${trail.join('; ')}`;
      status = 'Playback blocked'; wake(); timer = setTimeout(next, 10000);
      if (failure.name === 'NotAllowedError') { $('startPlayback').hidden = false; $('startPlayback').focus(); }
    }
  } else {
    const shown = await showStill(item, mine);
    if (mine !== epoch) return;
    if (!shown) { lastError = 'Image could not be displayed.'; timer = setTimeout(next, 3000); return; }
    status = 'Playing';
    timer = setTimeout(next, item.duration * 1000);
    const following = list[index % list.length]; if (following?.type === 'image') { const preload = new Image(); preload.src = mediaKey(following); }
  }
}
// Playback was stopped (closing time, disconnect, immediate update) while this video was still loading.
function abandon() { probing = false; releaseVideo(); }
const sourceModes = ['cache', 'blob', 'mse', 'stream']; let sourceMode = 'cache', probing = false, blobUrl = '';
const BAD_KEY = 'menucast-bad-modes-1', BAD_FOR = 24 * 3600 * 1000;
function badModes() { try { return JSON.parse(localStorage.getItem(BAD_KEY) || '{}'); } catch { return {}; } }
function saveBadModes(bad) { try { localStorage.setItem(BAD_KEY, JSON.stringify(bad)); } catch { /* storage unavailable */ } }
function markBad(mode) { if (mode === 'stream') return; const bad = badModes(); bad[mode] = Date.now(); saveBadModes(bad); }
function markGood(mode) { const bad = badModes(); if (!bad[mode]) return; delete bad[mode]; saveBadModes(bad); }
// "?mode=mse" forces one source for diagnosis; streaming is always the last resort.
function playOrder() {
  const forced = new URLSearchParams(location.search).get('mode'); if (sourceModes.indexOf(forced) >= 0) return [forced];
  const bad = badModes(), trusted = sourceModes.filter(mode => mode === 'stream' || !(bad[mode] && Date.now() - bad[mode] < BAD_FOR));
  // Flagged modes come after streaming: without internet they may be all that works.
  return trusted.concat(sourceModes.filter(mode => trusted.indexOf(mode) < 0));
}
const msePatience = () => new Promise(resolve => setTimeout(() => { const error = new Error('Media Source did not start'); error.name = 'NotSupportedError'; resolve(error); }, 15000));
function loadMp4box() {
  return window.MP4Box ? Promise.resolve() : new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = '/player/mp4box.js'; script.onload = resolve; script.onerror = () => reject(new Error('mp4box unavailable')); document.head.appendChild(script); });
}
// Cuts the cached MP4 into fragments and appends them to a MediaSource, so no network or file URL is involved.
function feedMse(ms, data) {
  return new Promise((resolve, reject) => {
    const file = MP4Box.createFile(), tracks = {};
    const settled = () => Object.keys(tracks).every(id => tracks[id].done && !tracks[id].queue.length && !tracks[id].sb.updating);
    const pump = track => {
      if (ms.readyState !== 'open') return;
      if (!track.sb.updating && track.queue.length) track.sb.appendBuffer(track.queue.shift());
      else if (!track.queue.length && settled()) { ms.endOfStream(); resolve(); }
    };
    file.onError = error => reject(new Error(`mp4 parse ${error}`));
    file.onReady = info => {
      if (info.duration) ms.duration = info.duration / info.timescale;
      for (const t of info.tracks) {
        if (!t.video && !t.audio) continue;
        const mime = `${t.video ? 'video' : 'audio'}/mp4; codecs="${t.codec}"`;
        if (!MediaSource.isTypeSupported(mime)) { reject(new Error(`unsupported ${mime}`)); return; }
        const track = { sb: ms.addSourceBuffer(mime), queue: [], done: false }; tracks[t.id] = track;
        track.sb.addEventListener('updateend', () => pump(track)); track.sb.addEventListener('error', () => reject(new Error('source buffer error')));
        file.setSegmentOptions(t.id, track, { nbSamples: 200 });
      }
      for (const init of file.initializeSegmentation()) { tracks[init.id].queue.push(init.buffer); pump(tracks[init.id]); }
      file.start();
    };
    file.onSegment = (id, track, buffer) => { track.queue.push(buffer); pump(track); };
    data.fileStart = 0; file.appendBuffer(data); file.flush();
    for (const id of Object.keys(tracks)) { tracks[id].done = true; pump(tracks[id]); }
  });
}
async function mseSource(item) {
  if (!window.MediaSource) throw new Error('no MediaSource');
  await loadMp4box();
  const data = await (await cache.match(mediaKey(item))).arrayBuffer();
  const ms = new MediaSource(); blobUrl = URL.createObjectURL(ms);
  ms.addEventListener('sourceopen', () => { feedMse(ms, data).catch(() => { try { ms.endOfStream('decode'); } catch { /* already closed */ } }); }, { once: true });
  return blobUrl;
}
async function sourceFor(item, mode) {
  if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = ''; }
  if (mode === 'mse') return mseSource(item);
  if (mode === 'blob') { const stored = await cache.match(mediaKey(item)); blobUrl = URL.createObjectURL(await stored.blob()); return blobUrl; }
  if (mode === 'stream') {
    const response = await fetch(`/api/device/media-url/${encodeURIComponent(item.id)}`, { headers: auth(), cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const location = await response.json(); if (!response.ok || !location.direct) throw new Error('No direct stream');
    return location.url;
  }
  return mediaKey(item);
}
// Tell the real cause apart: a blocked autoplay, an interrupted load, or a format this browser cannot decode.
async function tryPlay() {
  const attempt = () => video.play().then(() => null, error => error);
  let failure = await attempt();
  if (failure?.name === 'AbortError') { await sleep(400); failure = await attempt(); }
  if (failure?.name === 'NotAllowedError' && !video.muted) { video.muted = true; failure = await attempt(); if (!failure) lastError = 'Playing without sound because the browser blocked audio. Press a key or click for sound.'; }
  return failure;
}
// Separates "this device has no H.264 decoder" (typical of the webOS simulator) from "the stream failed to load".
function unsupportedReason() {
  const code = video.error ? video.error.code : 0;
  const decodes = video.canPlayType('video/mp4; codecs="avc1.4d4028, mp4a.40.2"');
  return decodes ? `Video stream could not be loaded (media error ${code}, H.264 supported).` : `This device cannot decode H.264 MP4 (media error ${code}). The webOS simulator cannot; try a real TV.`;
}
video.onplaying = revealVideo;
video.onended = () => { void next(); };
video.onerror = () => { if (!video.getAttribute('src') || stopped || probing) return; lastError = 'Video format unsupported or playback failed.'; clearTimeout(timer); timer = setTimeout(next, 3000); };
function evaluateSchedule() {
  if (!active) return;
  applyOrientation();
  let open;
  try { open = isBusinessOpen(active.schedule); } catch { lastError = 'Schedule timezone is not supported on this device.'; open = false; }
  document.body.classList.toggle('closed', !open);
  if (!open && shellWaiting && applyShell()) return;
  if (!open) { if (!stopped) stop(); $('setup').hidden = true; status = 'Outside business hours'; }
  else if (stopped) { void next(); }
}
// A connection problem that is over must not stay on the dashboard. Playback problems are separate and stay.
function clearSyncError() {
  if (!syncError || lastError !== syncError) return;
  lastError = syncError = '';
  void heartbeat();
}
// Returns true when the new key was accepted and the player is reloading with it.
async function adoptNextKey() {
  const key = localStorage.getItem(NEXT_KEY);
  if (!key) return false;
  try {
    const response = await fetch('/api/device/manifest', { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (response.status === 401) { localStorage.removeItem(NEXT_KEY); lastError = 'The new screen key was not accepted. This screen keeps its current content.'; return false; }
    // Only an answer from MenuCast counts: a playlist, or "nothing published yet". A Wi-Fi login page is neither.
    const body = await response.json();
    if (!(response.ok && Array.isArray(body.items)) && !(response.status === 404 && body.error)) return false;
  } catch { return false; }
  localStorage.setItem(KEY, key); localStorage.removeItem(NEXT_KEY); location.reload();
  return true;
}
// `urgent` (a push from the dashboard, or the network returning) retries a failed download at once.
async function sync(urgent) {
  if (syncing || !token || !navigator.onLine) return;
  syncing = true; lastSync = Date.now();
  try {
    if (await adoptNextKey()) return;
    const response = await fetch('/api/device/manifest', { headers: auth(), cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const manifest = await response.json();
    revoked = response.status === 401;
    if (revoked) throw new Error('This screen was disconnected in the dashboard. Open Details and choose Disconnect to pair it again.');
    if (!response.ok) throw new Error(manifest.error || 'Cannot sync this screen.');
    if (!Array.isArray(manifest.items) || !manifest.items.length) throw new Error('No media has been published.');
    const missing = [];
    for (const item of manifest.items) if (!await cache.match(mediaKey(item))) missing.push(item);
    if (active?.version === manifest.version && !missing.length) { staged = null; failedVersion = ''; failures = 0; clearSyncError(); return; }
    // Wait before repeating a download that just failed; a different version starts immediately.
    if (urgent !== true && manifest.version === failedVersion && Date.now() < retryAt) return;
    if (manifest.version !== failedVersion) failures = 0;
    staged = manifest;
    const estimate = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : {};
    const needed = missing.reduce((sum, item) => sum + item.size, 0);
    if (estimate.quota && needed > estimate.quota - (estimate.usage || 0)) throw new Error('Not enough local storage. Current playlist is preserved.');
    cachedCount = manifest.items.length - missing.length;
    for (const item of missing) {
      saving(manifest);
      showDownload(cachedCount / manifest.items.length);
      const source = await fetch(`/api/device/media-url/${encodeURIComponent(item.id)}`, { headers: auth(), cache: 'no-store', signal: AbortSignal.timeout(15000) });
      const location = await source.json(); if (!source.ok) throw new Error(location.error || `Could not locate ${item.name}.`);
      const file = await fetch(location.url, { headers: location.direct ? {} : auth(), cache: 'no-store', signal: AbortSignal.timeout(600000) });
      if (!file.ok) throw new Error(`Could not download ${item.name}.`);
      const buffer = await file.arrayBuffer();
      if (buffer.byteLength !== item.size || await digest(buffer) !== item.sha256) throw new Error(`Verification failed for ${item.name}. Current playlist is preserved.`);
      await cache.put(mediaKey(item), new Response(buffer, { headers: { 'Content-Type': item.mime, 'Content-Length': String(item.size), 'Accept-Ranges': 'bytes' } }));
      cachedCount++;
      showDownload(cachedCount / manifest.items.length);
    }
    pending = manifest; staged = null; failedVersion = ''; failures = 0; lastError = '';
    if (stopped || !active) { await activate(); evaluateSchedule(); }
    // Apply changed closing hours immediately, without waiting for a long video to end.
    else if (manifest.immediate || !isBusinessOpen(manifest.schedule)) { stop(); await activate(); evaluateSchedule(); }
  } catch (error) {
    lastError = syncError = error.message;
    if (staged) { failedVersion = staged.version; retryAt = Date.now() + Math.min(RETRY_MAX, RETRY_FIRST * 2 ** Math.min(failures++, 8)); }
    // Out of space: give the partial download back so current playback keeps its room.
    if (error.name === 'QuotaExceededError' && active) staged = null;
    if (!active) { $('setup').hidden = false; document.body.classList.remove('saving'); show('The menu is not ready yet.', problemText(lastError), ''); }
    await cleanup().catch(() => {});
  }
  finally { syncing = false; $('download').hidden = true; updateDetails(); }
}
function showDownload(fraction) {
  $('download').hidden = false; $('downloadBar').style.width = `${Math.round(fraction * 100)}%`;
  $('downloadPercent').textContent = `${Math.round(fraction * 100)}%`;
  if (staged) $('downloadLabel').textContent = `${cachedCount} of ${staged.items.length} files`;
}
// The first download fills the system screen; later updates download quietly behind the menu.
function saving(manifest) {
  if (active) return;
  document.body.classList.add('saving'); $('pairing').hidden = true;
  show('Saving the menu on this TV.', 'The menu starts by itself when this finishes. Once saved, it keeps playing without internet.', manifest.screenName || '');
}
function updateDetails() {
  $('connection').textContent = `${!navigator.onLine ? 'Offline' : revoked ? 'Disconnected' : 'Online'} · ${stateWords(status)}`;
  $('diagnosticText').textContent = `Screen: ${active?.screenName || 'Not connected'}\nPlaylist: ${active?.playlistName || 'None'}\nState: ${stateWords(status)}\nMedia: ${cachedCount}/${active?.items.length || 0} downloaded\nStorage: ${persistent ? 'Persistent permission granted' : 'Best effort; browser may clear data'}\nLast issue: ${lastError || 'None'}\nUpdates: ${live ? 'live push connected' : 'checked every 15 seconds'}`;
}
// Supabase Realtime broadcast over the Phoenix socket protocol. It only says "sync now"; polling stays as the safety net.
async function connectLive() {
  if (socket || connecting) return;
  connecting = true; clearTimeout(socketTimer); live = false;
  try {
    const response = await fetch('/api/device/config', { headers: auth(), cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!response.ok) { if (response.status !== 401) retryLive(30000); return; }
    const { realtime } = await response.json(); if (!realtime) return;
    const ws = new WebSocket(`${realtime.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(realtime.key)}&vsn=1.0.0`);
    socket = ws;
    const send = (topic, event, payload) => { if (socket?.readyState === 1) socket.send(JSON.stringify({ topic, event, payload, ref: String(++socketRef), join_ref: '1' })); };
    socket.onopen = () => { send(`realtime:${realtime.topic}`, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { enabled: false }, private: false } }); clearInterval(heartbeatTimer); heartbeatTimer = setInterval(() => send('phoenix', 'heartbeat', {}), 25000); };
    socket.onmessage = event => { let message; try { message = JSON.parse(event.data); } catch { return; } if (message.event === 'phx_reply' && message.topic === `realtime:${realtime.topic}`) { live = message.payload?.status === 'ok'; socketRetry = 0; } else if (message.event === 'broadcast' && message.payload?.event === 'sync') void sync(true); };
    // A close event follows every error, so reconnecting here alone schedules exactly one retry.
    ws.onclose = () => { if (socket !== ws) return; live = false; clearInterval(heartbeatTimer); socket = null; retryLive(Math.min(60000, 2000 * 2 ** Math.min(socketRetry++, 5))); };
  } catch { retryLive(30000); }
  finally { connecting = false; }
}
function retryLive(delay) { clearTimeout(socketTimer); socketTimer = setTimeout(connectLive, delay); }
async function heartbeat() {
  if (!active || !navigator.onLine) return;
  try { await fetch('/api/device/heartbeat', { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' }, body: JSON.stringify({ version: active.version, state: status, cached: cachedCount, total: active.items.length, persistent, error: lastError.slice(0, 300) }), signal: AbortSignal.timeout(10000) }); } catch { /* Playback never waits for telemetry. */ }
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// No screen key yet: show a short code, wait for an admin to enter it in the dashboard, then receive the key.
async function startPairing() {
  $('pairing').hidden = false; $('setup').hidden = false;
  while (!token) {
    try {
      const start = await fetch('/api/device/pair/start', { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000) });
      const info = await start.json(); if (!start.ok) throw new Error(info.error || 'Pairing is unavailable');
      $('pairCode').textContent = `${info.code.slice(0, 3)}-${info.code.slice(3)}`;
      show('Open MenuCast, go to Screens and enter this code.', `The code changes every ${Math.max(1, Math.round(info.expiresIn / 60))} minutes. The first download needs internet, then the menu also plays offline.`, 'Connect this TV');
      for (const until = Date.now() + info.expiresIn * 1000; Date.now() < until;) {
        await sleep(3000);
        try {
          const poll = await fetch('/api/device/pair/poll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: info.code, secret: info.secret }), cache: 'no-store', signal: AbortSignal.timeout(15000) });
          const result = await poll.json(); if (!poll.ok) throw new Error(result.error || 'Pairing check failed');
          if (result.status === 'paired') { show('Connected.', 'Downloading your menu…'); localStorage.setItem('menucast-screen-key', result.token); location.reload(); return; }
          if (result.status === 'expired') break;
        } catch (error) { message(`Waiting for the connection… (${error.message})`); }
      }
    } catch (error) { message(`Pairing is unavailable: ${error.message}. Retrying…`); await sleep(10000); }
  }
}
async function countCached(playlist) {
  let count = 0;
  for (const item of playlist.items) if (await cache.match(mediaKey(item))) count++;
  return count;
}
// Cached media is only served to a page the worker controls. A forced reload (Ctrl+F5) leaves the page without
// one and no event follows by itself, so the player asks, and reloads normally if nothing answers.
function takeControl(registration) {
  const worker = navigator.serviceWorker, RELOADED = 'menucast-control-reload';
  return new Promise(resolve => {
    const taken = () => { clearTimeout(giveUp); sessionStorage.removeItem(RELOADED); resolve(); };
    let giveUp;
    if (worker.controller) { taken(); return; }
    giveUp = setTimeout(() => {
      if (!sessionStorage.getItem(RELOADED)) { sessionStorage.setItem(RELOADED, '1'); location.reload(); return; }
      // A second failure in a row: keep trying, slowly, so the screen can still recover unattended.
      message('Restarting the player in a minute…');
      setTimeout(() => location.reload(), 60000);
    }, 5000);
    worker.addEventListener('controllerchange', taken, { once: true });
    if (registration.active) registration.active.postMessage('claim');
  });
}
// The start-up check in index.html reads this when the player never gets going.
function step(name) { window.menucastStep = name; }
async function boot() {
  if (location.pathname === '/player') { location.replace('/player/'); return; }
  // Nothing to disconnect until this screen has a key.
  $('disconnect').hidden = !token;
  if (!window.isSecureContext || !('serviceWorker' in navigator) || !('caches' in window)) { show('This browser cannot save the menu.', 'Offline playback needs HTTPS (or localhost) and a browser supporting service workers. Use a supported browser or a packaged webOS player.', ''); $('connect').hidden = true; return; }
  try {
    step('opening the TV storage');
    db = await openDB(); cache = await caches.open(MEDIA);
    step('installing the offline worker');
    const registration = await navigator.serviceWorker.register('/player/sw.js', { scope: '/player/' });
    step('downloading the player for offline use');
    const ready = await navigator.serviceWorker.ready;
    step('starting the offline worker');
    await takeControl(ready);
    navigator.serviceWorker.register('/player-alias-sw.js', { scope: '/player' }).catch(() => {});
    // New shell versions wait until the player closes; never interrupt active playback.
    watchShell(registration); registration.update().catch(() => {});
    setInterval(() => registration.update().catch(() => {}), 3600000);
    // Never wait for this: some TV browsers do not answer, and the pairing code must still appear.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(granted => { persistent = granted; updateDetails(); }, () => {});
    if (!token) { status = 'Not connected'; updateDetails(); void startPairing(); return; }
    const tokenHash = await digest(new TextEncoder().encode(token));
    if (await get('tokenHash') !== tokenHash) { await put('playlists', null); await caches.delete(MEDIA); cache = await caches.open(MEDIA); await put('tokenHash', tokenHash); }
    const stored = await get('playlists'); active = stored?.active || null; previous = stored?.previous || null;
    if (active) {
      cachedCount = await countCached(active);
      if (cachedCount < active.items.length) {
        lastError = 'Some local files are missing. Reconnect to repair the download.';
        const older = previous ? await countCached(previous) : 0;
        // Prefer a complete older playlist; otherwise play whatever is still here. The stored record stays as it is.
        if (older && (older === previous.items.length || !cachedCount)) { held = active; active = previous; previous = null; cachedCount = older; }
      }
      evaluateSchedule();
    }
    // Timers come first: closing time, the stall check and status reports must not wait for a long download.
    setInterval(() => { evaluateSchedule(); checkRestart(); checkSide(); updateDetails(); if (current?.type === 'video' && !stopped && !video.paused) { if (video.currentTime !== lastTime) { const wrapped = video.loop && video.currentTime < lastTime; lastTime = video.currentTime; lastProgress = Date.now(); if (wrapped && (pending || shellWaiting || restartDue)) void next(); } else if (Date.now() - lastProgress > 30000) { lastError = 'Stalled video skipped.'; void next(); } } }, 1000);
    setInterval(() => { if (!live || Date.now() - lastSync > 60000) void sync(); }, 15000); setInterval(heartbeat, 30000); void connectLive();
    window.addEventListener('online', () => { void sync(true); void connectLive(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { evaluateSchedule(); void sync(); } });
    updateDetails(); wake();
    await sync(); await heartbeat();
  } catch (error) { show('The player could not start.', `Error: ${error.message}`, ''); }
}
void boot();
