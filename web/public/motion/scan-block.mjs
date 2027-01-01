// Side-by-side SO-101 recordings. Positions for joints 1–5 are normalised
// to [-100, 100] and the last column is the jaw opening, in percent.
const rowsLimit=900;
const invalid=key=>{throw new TypeError(key)};
export function servoLog(text){
  if(typeof text!=='string'||text.length>1024*1024)invalid('badLog');
  text=text.trim();
  let joints;
  if(text.startsWith('{')){
    let obj;
    try{obj=JSON.parse(text)}catch{invalid('badLog')}
    if(obj?.rate!==30||!Array.isArray(obj.frames))invalid('badLog');
    // A previously exported region or event is never a detector input.
    joints=obj.frames.map(f=>f?.joints);
  }else{
    const lines=text.split(/\r?\n/);
    if(lines.shift()?.trim()!=='frame,j1,j2,j3,j4,j5,gripper')invalid('badLog');
    joints=lines.map((row,i)=>{
      const cols=row.split(',').map(s=>s.trim());
      if(cols.length!==7||cols.shift()!==String(i)||cols.some(x=>!/^[-+]?(?:\d{1,4}(?:\.\d{1,9})?|\.\d{1,9})$/.test(x)))invalid('badLog');
      return cols.map(Number);
    });
  }
  if(joints.length<30||joints.length>rowsLimit)invalid('badLog');
  if(!joints.every(r=>Array.isArray(r)&&r.length===6&&r.every((v,k)=>
    Number.isFinite(v)&&v<=(100.001)&&v>=(k===5?0:-100.001))))invalid('badLog');
  return joints;
}

export function matchStream(video,n){
  if(video.videoWidth!==1280||video.videoHeight!==480||!Number.isFinite(video.duration)||
    Math.abs(30*video.duration-n)>.52)invalid('badSync');
}

// Two-pass binary morphology with summed rows. Coordinates exclude the
// one-pixel border so connected components never wrap between scan lines.
const W=640,H=480;
function filter(mask,buffer,r,min,h){
  for(let y=0;y<h;y++){
    const o=y*W;
    let sum=0;
    for(let x=0;x<r;x++)sum+=mask[o+x];
    for(let x=0;x<W;x++){
      if(x+r<W)sum+=mask[o+x+r];
      if(x>r)sum-=mask[o+x-r-1];
      buffer[o+x]=sum;
    }
  }
  for(let x=0;x<W;x++){
    let sum=0;
    for(let y=0;y<r;y++)sum+=buffer[y*W+x];
    for(let y=0;y<h;y++){
      if(y+r<h)sum+=buffer[(y+r)*W+x];
      if(y>r)sum-=buffer[(y-r-1)*W+x];
      mask[y*W+x]=sum>=min&&x>0&&x<W-1&&y>0&&y<h-1 ? 1:0;
    }
  }
}

export function findBlock(){
  const mask=new Uint8Array(W*H),buffer=new Uint8Array(W*H);
  const queue=new Int32Array(W*H);
  const steps=[-W-1,-W,-W+1,-1,1,W-1,W,W+1];
  return (pixels,wrist)=>{
    if(!pixels||pixels.length!==1280*H*4)invalid('badSync');
    const h=wrist?480:282,offset=wrist?W:0;
    let hits=0;
    for(let y=0;y<h;y++){
      for(let x=0,j=4*(1280*y+offset);x<W;x++,j+=4){
        const r=pixels[j],g=pixels[j+1],b=pixels[j+2],chroma=r-Math.min(g,b);
        const pass=r>48&&chroma>r*.343&&(g-b)<chroma*.35&&(b-g)<chroma*.28;
        mask[y*W+x]=pass?1:0;
        if(pass)hits++;
      }
    }
    if(hits<(wrist?580:48))return null;
    filter(mask,buffer,1,9,h);
    filter(mask,buffer,1,1,h);
    filter(mask,buffer,2,1,h);
    filter(mask,buffer,2,25,h);
    let top=null,second=0;
    for(let i=W;i<(h-1)*W;i++){
      if(!mask[i])continue;
      let l=W,t=h,r=0,b=0,sx=0,sy=0,n=1;
      queue[0]=i;mask[i]=0;
      for(let p=0;p<n;p++){
        const j=queue[p],x=j%W,y=(j/W)|0;
        sx+=x;sy+=y;l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
        for(const step of steps){
          const q=j+step;
          if(mask[q]){mask[q]=0;queue[n++]=q}
        }
      }
      const w=r-l+1,d=b-t+1;
      if(Math.min(w,d)<5||n<(wrist?580:48)||(wrist&&(r<78||l>560)))continue;
      if(!top||n>top[2]){
        second=top?.[2]||0;
        top=[Math.round(10*sx/n)/10,Math.round(10*sy/n)/10,n,l,t,w,d];
      }else second=Math.max(second,n);
    }
    // Reject two similarly sized regions instead of jumping between blocks.
    return top&&second<top[2]*.8?top:null;
  };
}

function wait(video,event,signal){
  return new Promise((resolve,reject)=>{
    const end=e=>{
      video.removeEventListener(event,end);video.removeEventListener('error',end);
      clearTimeout(timer);signal.removeEventListener('abort',end);
      if(e?.type===event&&!signal.aborted)resolve();else reject(new Error('badVideo'));
    };
    const timer=setTimeout(end,12000);
    if(signal.aborted){end();return}
    video.addEventListener(event,end);video.addEventListener('error',end);
    signal.addEventListener('abort',end,{once:true});
  });
}

export async function scanRecording(movie,log,signal,advance){
  const joints=servoLog(log);
  const buffer=document.createElement('video');
  buffer.playsInline=true;buffer.muted=true;buffer.preload='auto';
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=480;
  const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false});
  const read=findBlock(),frames=[];
  try{
    const ready=wait(buffer,'loadeddata',signal);
    buffer.src=movie;await ready;
    matchStream(buffer,joints.length);
    for(let i=0;i<joints.length;i++){
      if(signal.aborted)throw Error('aborted');
      if(i!==0){
        const moved=wait(buffer,'seeked',signal);
        buffer.currentTime=(i+.32)/30;await moved;
      }
      ctx.drawImage(buffer,0,0);
      const pixels=ctx.getImageData(0,0,1280,480).data;
      frames.push({joints:joints[i],fixed:read(pixels,false),wrist:read(pixels,true)});
      advance(i+1,joints.length,canvas,frames[i]);
    }
    return {rate:30,frames};
  }finally{buffer.removeAttribute('src');buffer.load();canvas.width=canvas.height=1}
}
