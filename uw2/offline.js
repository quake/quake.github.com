(function(root){
  'use strict';
  const available='serviceWorker' in navigator&&root.isSecureContext;
  const ready=available?navigator.serviceWorker.register('offline_worker.js',{scope:'./',updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(async registration=>{
    if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
    return registration;
  }):Promise.resolve(null);
  ready.catch(()=>{});
  root.uw2Offline={ready,async status(){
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
