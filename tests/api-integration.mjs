// Run with the LOCAL development server active. Test records are removed afterward.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:3000';
const request = async (route, init) => { const response = await fetch(origin + route, init); const data = await response.json(); if (!response.ok) throw new Error(`${response.status}: ${data.error}`); return data; };
const action = value => request('/api/admin/action', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(value) });
const workspace = await request('/api/admin/state');
assert.equal(workspace.mode, 'local', 'Integration tests must only use local mode');
let mediaId, playlistId, screenId, otherId;
try {
  // A browser tab names its restaurant on every request, whatever restaurant the shared cookie holds.
  const post = (route, body, headers = {}) => fetch(origin + route, { method:'POST', headers:{'Content-Type':'application/json', ...headers}, body:JSON.stringify(body) });
  const pin = id => ({ 'x-menucast-restaurant': id });
  const homeId = workspace.restaurantId;
  otherId = (await request('/api/admin/restaurants/create', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ name:'Integration test restaurant' }) })).id;
  let pinned = await post('/api/admin/action', { type:'saveSettings', name:'Pinned rename' }, { ...pin(otherId), Cookie:`menucast-restaurant=${homeId}` }); assert.equal(pinned.status,200);
  assert.equal((await request('/api/admin/state', { headers:pin(otherId) })).state.settings.name,'Pinned rename');
  assert.equal((await request('/api/admin/state', { headers:pin(homeId) })).state.settings.name,workspace.state.settings.name);
  assert.equal((await fetch(`${origin}/api/admin/media/demo-morning?restaurant=${otherId}`)).status,200); console.log('PASS requests stay on the named restaurant');
  assert.equal((await post('/api/admin/restaurants/delete', { id:otherId })).status,200);
  pinned = await post('/api/admin/action', { type:'saveSettings', name:'Must not be saved' }, pin(otherId)); assert.equal(pinned.status,410);
  assert.equal((await fetch(`${origin}/api/admin/state`, { headers:pin(otherId) })).status,410);
  assert.equal((await fetch(`${origin}/api/admin/media/demo-morning?restaurant=${otherId}`)).status,410);
  assert.equal((await request('/api/admin/state', { headers:pin(homeId) })).state.settings.name,workspace.state.settings.name); otherId = undefined; console.log('PASS a removed restaurant never falls back to another');

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGNkAAAAASUVORK5CYII=', 'base64');
  const form = new FormData(); form.append('file', new Blob([png], { type:'image/png' }), 'integration-test.png');
  const media = await request('/api/admin/upload', { method:'POST', body:form }); mediaId = media.id;
  assert.equal(media.sha256, createHash('sha256').update(png).digest('hex')); console.log('PASS upload and SHA-256 metadata');
  await action({ type:'savePlaylist', name:'Integration test playlist', description:'Temporary verification', items:[{ mediaId, duration:3 }] });
  let state = (await request('/api/admin/state')).state; playlistId = state.playlists.find(p=>p.name==='Integration test playlist').id;
  const screen = await action({ type:'createScreen', name:'Integration test screen', location:'Local QA', playlistId, fit:'contain', muted:true }); screenId = screen.screenId;
  const headers = { Authorization:`Bearer ${screen.token}` };
  const manifest = await request('/api/device/manifest', { headers }); assert.equal(manifest.items.length,1); assert.equal(manifest.items[0].sha256,media.sha256);
  let result = await fetch(`${origin}/api/device/media/${mediaId}`, { headers }); assert.deepEqual(Buffer.from(await result.arrayBuffer()),png); console.log('PASS screen-scoped download matches uploaded file');
  result = await fetch(`${origin}/api/device/media/${mediaId}`, { headers:{...headers,Range:'bytes=0-7'} }); assert.equal(result.status,206); assert.equal((await result.arrayBuffer()).byteLength,8);
  result = await fetch(`${origin}/api/device/media/${mediaId}`, { headers:{...headers,Range:'bytes=999999-'} }); assert.equal(result.status,416); console.log('PASS valid and invalid byte ranges');
  await action({ type:'savePlaylist', id:playlistId, name:'Integration test playlist', description:'Updated draft', items:[{ mediaId,duration:9 },{ mediaId,duration:4 }] });
  assert.equal((await request('/api/device/manifest',{headers})).version,manifest.version); console.log('PASS unpublished draft does not change TV content');
  await action({ type:'publish',id:playlistId }); const updated = await request('/api/device/manifest',{headers}); assert.notEqual(updated.version,manifest.version); assert.equal(updated.items.length,2); console.log('PASS publishing creates a new complete manifest');
  result = await fetch(`${origin}/api/device/media/demo-morning`, { headers }); assert.equal(result.status,403); console.log('PASS screen cannot download unassigned media');
  result = await fetch(`${origin}/api/admin/action`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'deleteMedia',id:mediaId}) }); assert.equal(result.status,400); console.log('PASS in-use media cannot be deleted');
  await request('/api/device/heartbeat',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({version:updated.version,state:'Playing',cached:2,total:2,persistent:false})});
  assert.equal((await request('/api/admin/state')).statuses.find(s=>s.id===screenId).cached,2); console.log('PASS actual device status reporting');
  result = await fetch(`${origin}/api/admin/action`, { method:'POST',headers:{Origin:'https://untrusted.example','Content-Type':'application/json'},body:JSON.stringify({type:'saveSettings',name:'Bad'})}); assert.equal(result.status,403);
  result = await fetch(`${origin}/api/admin/state`,{headers:{'x-forwarded-for':'203.0.113.2'}}); assert.equal(result.status,401); console.log('PASS cross-origin mutations and unauthenticated remote admin blocked');
  await action({type:'rotateScreen',id:screenId}); result = await fetch(`${origin}/api/device/manifest`,{headers}); assert.equal(result.status,401); console.log('PASS revoked screen keys rejected');
  result = await fetch(origin+'/player/'); assert.equal(result.status,200); assert.match(await result.text(),/Bitlabs MenuCast/); console.log('PASS standalone player shell route');
} finally {
  if(screenId) await action({type:'deleteScreen',id:screenId});
  if(playlistId) await action({type:'deletePlaylist',id:playlistId});
  if(mediaId) await action({type:'deleteMedia',id:mediaId});
  if(otherId) await request('/api/admin/restaurants/delete', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ id:otherId }) });
}
