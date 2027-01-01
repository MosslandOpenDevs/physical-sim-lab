export function eventReady(target,name,signal){
 return new Promise((resolve,reject)=>{
  let timeout;
  function finish(e){
   clearTimeout(timeout);target.removeEventListener(name,finish);target.removeEventListener('error',finish);
   signal.removeEventListener('abort',finish);
   if(e?.type===name)resolve();else reject(new Error(signal.aborted?'closed':'failure'));
  }
  if(signal.aborted){reject(new Error('closed'));return}
  timeout=setTimeout(finish,18000);
  target.addEventListener(name,finish);target.addEventListener('error',finish);
  signal.addEventListener('abort',finish,{once:true});
 });
}
export async function openReader(level,signal){
 let reader,bg;
 const local=window.motionLocal?await window.motionLocal():null;
 if(signal.aborted)throw new Error('closed');
 let active=null;
 const stop=()=>{
  if(active){active.fail(new Error('closed'));active=null}
  bg?.terminate();bg=null;reader?.destroy();reader=null;
 };
 signal.addEventListener('abort',stop,{once:true});
 function ask(data){
  return new Promise((done,fail)=>{
   if(!bg||signal.aborted){data.bitmap?.close();fail(new Error('closed'));return}
   active={done,fail};
   bg.postMessage(data,data.bitmap?[data.bitmap]:[]);
  });
 }
 if(typeof OffscreenCanvas==='function'&&typeof Worker==='function'&&typeof createImageBitmap==='function'){
  try{
   bg=new Worker(local?.background||'./reader.js');
   bg.onmessage=({data})=>{
    if(!active)return;
    if(data.error)active.fail(new Error('failure'));else active.done(data.sample);
    active=null;
   };
   bg.onerror=(e)=>{e.preventDefault();active?.fail(new Error('failure'));active=null};
   await ask({init:true,level,offline:local?.binary});
   return async(image,time)=>ask({bitmap:await createImageBitmap(image),time});
  }catch(e){stop();if(signal.aborted)throw e}
 }
 const {MotionReader}=await import(local?.capture||'./capture.mjs');
 const foreground=new MotionReader();
 try{await foreground.load({level,actors:3})}catch(e){foreground.destroy();throw e}
 if(signal.aborted){foreground.destroy();throw new Error('closed')}
 reader=foreground;
 return async(image,time)=>reader.read(image,time);
}
