'use strict';
const BUILD={"build_id":"493082855d243a923ffa0c5dfeb729f721bd1dc8759ca2ba47e9e2c63dc09141","files":{"browser_lifecycle.js":"3b0f46c63cf8878df64b1108a4d8a2a56283c4a3fb36ed4bdf1a91120247aa6b","index.apple-touch-icon.png":"01d4f63e525941e06ce74f5187dad030d20a8d52a07ce365ae4e94af97a3b1f5","index.audio.position.worklet.js":"be33985bc7160d6bf9646f259cd86b259cd67b02ccb297ee5c44f8ac84327bc8","index.audio.worklet.js":"5b476a9c9ce642c0ee4256436d1bc31d9c38f868aca0f9a8e2a57c18d2dec2a3","index.html":"d585f4413541d163ea3c79e5f9e53ab8f7c1c962c3ec998305da4f74e5e807cd","index.icon.png":"ad3c35ad0facf487c618204bd98db543034fc95224eadc7f08c7a9ff38d5b3b5","index.js":"b5de13afc68c0fefbc24befe430a9e94fa519371aad7592ae7d6f560469d2375","index.pck":"e2bcb11600a2d215ea6ac70132bbae4a9adc3591abf5cc1d8193b1fff32a0017","index.png":"3cb4495c0b98dfbe4b663cbf2b6836473572339beb66d902367893162a70be0e","index.wasm":"fc74679e3b97f76878947fcd4fbe1268cbfa6188182a2e33bbc3f5dc9bfa57d0","offline.js":"fce28868c6046a1e69ff4b02b94039f49e660a4fa78caf4a58229099f6e0ef63","world_store.js":"234b597114e62085354ead47101bf68dd58ec4d86b2b19aa66af8bb650f6bf1a"},"kind":"independent Godot/GDScript client; no DOS original execution","schema_version":1,"worker_template_sha256":"1f3f6fdf1394101de8f053ec125e2a03461ad19882874e85eebde434a60bc7ca"};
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
    // Default waiting keeps existing clients on their complete old bundle.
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
