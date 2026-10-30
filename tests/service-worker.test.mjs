import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../public/player/sw.js', import.meta.url), 'utf8');
function harness() {
  const handlers = {}, entries = new Map();
  const cache = { match: async key => entries.get(typeof key === 'string' ? key : new URL(key.url).pathname)?.clone(), addAll: async keys => keys.forEach(key => entries.set(key,new Response('shell'))) };
  const sandbox = { self:{ location:{origin:'https://player.test'}, addEventListener:(type, fn) => { handlers[type] = fn; }, clients:{claim:async()=>{}} }, caches:{open:async()=>cache}, URL, Response, Request, fetch:()=>{ throw new Error('Network unavailable'); } };
  vm.runInNewContext(source,sandbox);
  return { entries, handlers, respond: async (pathname, headers={}) => { let response; handlers.fetch({request:new Request('https://player.test'+pathname,{headers}),respondWith:promise=>{response=promise}}); return response; } };
}
test('service worker serves whole cached media offline',async()=>{const h=harness();h.entries.set('/player/media/test',new Response('abcdefghij',{headers:{'Content-Type':'video/mp4'}}));const r=await h.respond('/player/media/test');assert.equal(r.status,200);assert.equal(await r.text(),'abcdefghij');});
test('service worker serves bounded and suffix ranges for cached video',async()=>{const h=harness();h.entries.set('/player/media/test',new Response('abcdefghij',{headers:{'Content-Type':'video/mp4'}}));let r=await h.respond('/player/media/test',{Range:'bytes=2-5'});assert.equal(r.status,206);assert.equal(r.headers.get('Content-Range'),'bytes 2-5/10');assert.equal(await r.text(),'cdef');r=await h.respond('/player/media/test',{Range:'bytes=-3'});assert.equal(await r.text(),'hij');});
test('bad ranges and incomplete downloads fail explicitly',async()=>{const h=harness();h.entries.set('/player/media/test',new Response('abc'));assert.equal((await h.respond('/player/media/test',{Range:'bytes=4-9'})).status,416);assert.equal((await h.respond('/player/media/missing')).status,404);});
test('player shell is available without network after installation',async()=>{const h=harness();let installing;h.handlers.install({waitUntil:p=>{installing=p}});await installing;for(const route of ['/player/','/player/player.js','/player/schedule.js']) assert.equal(await(await h.respond(route)).text(),'shell');});
