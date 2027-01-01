// Same 20 N threshold and 2 ms grid as the loaded ankle speed trace.
export function supportAt(series,i){
  return Number(series.leftN[i]>20)+2*Number(series.rightN[i]>20);
}

export function supportWindows(a,b){
  const limit=Math.min(a.series.leftN.length,b.series.leftN.length,
    (a.summary.fall??Infinity)/2,(b.summary.fall??Infinity)/2);
  const windows=[];
  for(let i=0;i<limit;){
    const left=supportAt(a.series,i),right=supportAt(b.series,i);
    const start=i++;
    while(i<limit&&supportAt(a.series,i)===left&&supportAt(b.series,i)===right)i++;
    if(left!==right&&i-start>=10)windows.push({start:start*2,end:i*2,left,right});
  }
  return windows;
}

// Compare relative push times, not the two simulations' absolute frame indices.
export function lastSupportDifference(runs,tick,start,stop){
  let latest=null,begin=start,previous;
  for(let ms=start;ms<stop;ms+=2){
    const masks=runs.map(run=>supportAt(run.series,tick(run,ms)));
    const code=masks[0]*4+masks[1];
    if(code!==previous)begin=ms;
    previous=code;
    if(masks[0]!==masks[1]&&ms+2-begin>=20){
      latest={begin,end:ms+2,ms:begin+2*Math.floor((ms-begin)/4),masks};
    }
  }
  return latest;
}
