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
