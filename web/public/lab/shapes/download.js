export function save(name,type,body){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement("a");
  a.download=name;a.href=url;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export function receipt(url,state,pair,runs,dataset,packet){
  const {meta,audit}=dataset;
  return JSON.stringify({study:meta.study,scene:url,settings:state,protocolSha256:meta.protocolSha256,
    modelSha256:meta.modelSha256,fitsSha256:meta.fitsSha256,referenceFiles:meta.files,engine:audit.engine,
    sensorWindow:{firstMs:1880,stepMs:10,channels:meta.units,raw:Float32Array.from(packet).reduce((a,v,k)=>{
      if(k%20===0)a.push([]);a.at(-1).push(v);return a;
    },[])},pair:pair.map((r,i)=>({id:r.id,weightSha256:runs[i].weight,native:r,
      browser:runs[i].summary,flagged:runs[i].flagged}))},null,2)+"\n";
}

export function traceCSV(r,trace){
  const axes=["x","y","z"];
  const lines=[["ms","inputIndex","wristSourceMs","active","normalN","fxN","fyN","fzN","txNmm","tyNmm","tzNmm",
    "tipXmm","tipYmm","tipZmm","gapMm","seated","centerXmm","centerYmm","centerZmm",
    ...axes.flatMap(a=>axes.map(b=>"R"+a+b)),...["q","velocity","target"].flatMap(k=>
      Array.from({length:7},(_,i)=>k+(i+1)+(k==="velocity"?"RadS":"Rad"))),
    "contactXmm","contactYmm","contactZmm","wallPair","wallSign"].join(",")];
  for(const s of trace){
    const idx=r.policy&&s.ms>=1880&&s.ms<=2120&&s.ms%10===0?(s.ms-1880)/10:null;
    const t=idx!=null&&r.signals==="both"?(r.freezeMs&&idx>=20?2070:s.ms):null;
    lines.push([s.ms,idx,t,s.active==null?null:Number(s.active),s.load,...(s.wrench??Array(6)),...s.tip,s.gap,
      Number(s.seated),...s.center,...s.basis,...s.q,...s.vel,...(s.command??Array(7)),...(s.point??Array(3)),
      ...(s.wall??Array(2))].join(","));
  }
  return lines.join("\n")+"\n";
}
