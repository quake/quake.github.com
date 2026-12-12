(function(root){
  'use strict';
  const available='serviceWorker' in navigator&&root.isSecureContext;
  const hadController=available&&!!navigator.serviceWorker.controller;
  function getPageBuildId(){
    const el=typeof document!=='undefined'?document.querySelector('meta[name="uw2-build-id"]'):null;
    return el?el.getAttribute('content')||'':'';
  }

  async function clearAndReload(targetId){
    try{
      if('caches' in root){
        const keys=await caches.keys();
        await Promise.all(keys.filter(k=>k.startsWith('uw2-independent-')).map(k=>caches.delete(k)));
      }
      if(available){
        const regs=await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r=>r.unregister()));
      }
    }catch(_){}
    const tag=targetId?String(targetId).slice(0,8):String(Date.now());
    const url=new URL(root.location.href);
    url.searchParams.delete('refresh');
    url.searchParams.delete('clear_cache');
    url.searchParams.set('v',tag);
    root.location.replace(url.toString());
  }

  if(typeof root.location!=='undefined'){
    try{
      const params=new URLSearchParams(root.location.search);
      const pm=params.get('mode');
      if(pm==='640'||pm==='keep')root.localStorage.setItem('uw2_display_mode','keep');
      else if(pm==='stretch'||pm==='ignore')root.localStorage.setItem('uw2_display_mode','ignore');
      else if(pm==='wide'||pm==='expand')root.localStorage.setItem('uw2_display_mode','expand');
      if(params.get('refresh')==='1'||params.get('clear_cache')==='1'){
        clearAndReload('');
        return;
      }
    }catch(_){}
  }

  function installTouchGestures(){
    if(typeof document==='undefined')return;
    const fireBack=()=>{
      const cv=document.getElementById('canvas');if(cv)cv.focus();
      if(typeof root.uw2TriggerBack==='function')root.uw2TriggerBack();
    };
    let twoFinger=null;
    root.addEventListener('touchstart',function(e){
      if(e.touches&&e.touches.length===2){
        twoFinger={t:Date.now(),p0:[e.touches[0].clientX,e.touches[0].clientY],p1:[e.touches[1].clientX,e.touches[1].clientY]};
      }else if(e.touches&&e.touches.length>2){twoFinger=null;}
    },{passive:true});
    root.addEventListener('touchend',function(e){
      if(!twoFinger||e.touches.length!==0)return;
      const dt=Date.now()-twoFinger.t;
      twoFinger=null;
      if(dt<=350)fireBack();
    },{passive:true});

    if(root.matchMedia&&root.matchMedia('(pointer: coarse)').matches&&root.history&&root.history.pushState){
      let armed=false;
      const arm=()=>{if(armed)return;armed=true;try{root.history.pushState({uw2:1},'');}catch(_){}};
      root.addEventListener('pointerdown',arm,{once:true,passive:true});
      root.addEventListener('popstate',function(){
        fireBack();
        try{root.history.pushState({uw2:1},'');}catch(_){}
      });
    }
  }

  if(available&&hadController){
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      const pageBuildId=getPageBuildId();
      try{
        if(root.sessionStorage.getItem('uw2_sw_reloaded')===pageBuildId)return;
        root.sessionStorage.setItem('uw2_sw_reloaded',pageBuildId||'1');
      }catch(_){}
      root.location.reload();
    },{once:true});
  }

  const ready=available?navigator.serviceWorker.register('offline_worker.js',{scope:'./',updateViaCache:'none'}).then(async registration=>{
    registration.update().catch(()=>{});
    await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
    return registration;
  }):Promise.resolve(null);
  ready.catch(()=>{});

  if(typeof document!=='undefined'&&typeof fetch==='function'){
    const onReady=()=>{
      installTouchGestures();
      const pageBuildId=getPageBuildId();
      if(!pageBuildId||navigator.onLine===false)return;
      fetch('godot-build.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
        const remoteId=data&&(typeof data.content_id==='string'?data.content_id:(typeof data.build_id==='string'?data.build_id:''))||'';
        if(!remoteId||remoteId===pageBuildId)return;
        let already=false;
        try{already=root.sessionStorage.getItem('uw2_build_reloaded')===remoteId;}catch(_){}
        if(!already){
          try{root.sessionStorage.setItem('uw2_build_reloaded',remoteId);}catch(_){}
          clearAndReload(remoteId);
        }
      }).catch(()=>{});
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',onReady,{once:true});
    else onReady();
  }

  root.uw2Offline={ready,clearAndReload,async status(){
    await ready;
    const controller=navigator.serviceWorker?.controller;
    if(!controller)return {ready:false};
    return new Promise((resolve,reject)=>{
      const channel=new MessageChannel();
      const timer=setTimeout(()=>{channel.port1.close();reject(new Error('offline status timed out'));},5000);
      channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();resolve(event.data);};
      controller.postMessage({type:'offline_status'},[channel.port2]);
    });
  }};
})(globalThis);