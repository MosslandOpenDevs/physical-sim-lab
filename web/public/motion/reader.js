let analyser;
self.onmessage=async({data})=>{
 try{
  if(data.init){
    if(data.offline){
      const link=key=>URL.createObjectURL(data.offline.payload[key]);
      const models={};
      for(const k of Object.keys(data.offline.payload))if(k.endsWith('.task'))models[k.slice(0,-5)]=link(k);
      self.captureURL=URL.createObjectURL(data.offline.source);
      self.motionBundle={
       models,module:link('vision_bundle.mjs'),
       files:{wasmBinaryPath:link('wasm/vision_wasm_internal.wasm'),wasmLoaderPath:link('wasm/vision_wasm_internal.js')}
      };
    }
    const {MotionReader}=await import(self.captureURL||'./capture.mjs');
    analyser=new MotionReader();
    await analyser.load({level:data.level,actors:3});
    self.postMessage({started:true});return;
  }
  self.postMessage({sample:analyser.read(data.bitmap,data.time)});
 }catch(error){self.postMessage({error:error?.message||'capture'})}
 finally{data.bitmap?.close()}
};
