'use strict';
const BUILD={"build_id":"124e6b98f83c15e5fe2817031a110656f658b502574ae480c17145e8ef8405ca","content_id":"545e2e527e354455efea77d517bd0a4dfcfe0fc593880b7a4484e6412f09e3d3","files":{"browser_lifecycle.js":"3b0f46c63cf8878df64b1108a4d8a2a56283c4a3fb36ed4bdf1a91120247aa6b","favicon.ico":"b0ac9da307fc885bb4cbe18e4dab421fb50b4b52899b4174650d1e7a1d569a49","index.apple-touch-icon.png":"c04eaf7c3f08b5ea6f727c0349c3a5807a7e6222c3807251289f0fc39be1c4ea","index.audio.position.worklet.js":"be33985bc7160d6bf9646f259cd86b259cd67b02ccb297ee5c44f8ac84327bc8","index.audio.worklet.js":"5b476a9c9ce642c0ee4256436d1bc31d9c38f868aca0f9a8e2a57c18d2dec2a3","index.html":"775fc24677af43d975f519f3b6f63311473f62b53397592682ea805e707dcdf4","index.icon.png":"c2169385d434be2a5a5035b75bf9e5d0e516f40613b3f87be02ecc5562d88fb9","index.js":"b5de13afc68c0fefbc24befe430a9e94fa519371aad7592ae7d6f560469d2375","index.pck":"e7bef391c98aeca40afd1cf7a11f3b79255883523520a1e8a6ed7c2fd9932b47","index.png":"ab1eee2fda4e2b0ea494fe4e2c04e03c833636627698c916f6c41b5119fc4f85","index.wasm":"fc74679e3b97f76878947fcd4fbe1268cbfa6188182a2e33bbc3f5dc9bfa57d0","manifest.webmanifest":"9751c1d9340c6829a986125fbf0f4015acae2f376eccf158661df1862798452e","offline.js":"fe6cad9cc603d6049664ee3907eeff679f30dfdfc917bda08d1e05950ed25793","splash-title.png":"87af32a3fca47be4d7c20c018a7fdc829a862ba4cf62923fed2a5fa0bd357298","world_store.js":"234b597114e62085354ead47101bf68dd58ec4d86b2b19aa66af8bb650f6bf1a"},"kind":"independent Godot/GDScript client; no DOS original execution","schema_version":1,"worker_template_sha256":"affd910e2051e85de5bb6ea8e0957f3f56828c07a86d2218e05c0674bc4df91f"};
const PREFIX='uw2-independent-';
const CACHE=PREFIX+BUILD.build_id;
const scope=self.registration.scope;
async function verified(name){
  const response=await fetch(new URL(name,scope).href,{cache:'reload'});
  if(!response.ok)throw new Error('offline resource fetch failed: '+name);
  const bytes=await response.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==BUILD.files[name])throw new Error('offline resource integrity hash mismatch: '+name);
  return new Response(bytes,{status:response.status,statusText:response.statusText,headers:response.headers});
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try{
      for(const name of Object.keys(BUILD.files))await cache.put(new URL(name,scope).href,await verified(name));
    }catch(error){await caches.delete(CACHE);throw error;}
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url),root=new URL(scope);
  if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
  const name=url.pathname.slice(root.pathname.length)||'index.html';
  if(!Object.prototype.hasOwnProperty.call(BUILD.files,name))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE),key=new URL(name,scope).href;
    const saved=await cache.match(key);
    if(saved)return saved;
    try{const response=await verified(name);await cache.put(key,response.clone());return response;}
    catch(error){return new Response('This complete game bundle is unavailable.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='offline_status'&&event.ports?.[0])event.ports[0].postMessage({build_id:BUILD.build_id,ready:true});
});
