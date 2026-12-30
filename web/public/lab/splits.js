// Compare the same 2 ms sample in each run, independently of plot alignment.
export function splitFrames(a,b){
  const result={contact:null,gap:null,depth:null};
  let touched=false;
  for(let i=0;i<Math.min(a.length,b.length);i++){
    const x=a[i],y=b[i];
    const left=x.load>.05,right=y.load>.05;
    touched ||= left||right;
    if(!touched)continue;
    if(left!==right)result.contact??=i;
    if(Math.abs(x.depth-y.depth)>=.001)result.gap??=i;
    if((x.depth>=.024)!==(y.depth>=.024))result.depth??=i;
  }
  return result;
}

// A maximum over a partial or shifted series would misrepresent the full trial.
export function largestLoadGap(a,b){
  if(a?.length!==2001||b?.length!==2001)return null;
  let index=0,gap=0;
  for(let i=0;i<a.length;i++){
    const x=a[i],y=b[i];
    for(const row of [x,y]){
      if(!Number.isFinite(row?.load)||!Number.isFinite(row.time)||
         Math.abs(row.time-i*.002)>1e-8)return null;
    }
    const difference=Math.abs(x.load-y.load);
    if(difference>gap){gap=difference;index=i;}
  }
  return {index,gap};
}

// Loads belong to completed 2 ms steps. Frame zero is the initial pose.
export function loadIntervals(trace,limit,minimumMs){
  const intervals=[];
  let active=null;
  for(let i=1;i<trace.length;i++){
    const load=trace[i]?.load;
    if(!Number.isFinite(load)||load<=limit){active=null;continue;}
    if(!active){
      active={start:i,peak:i};
      intervals.push(active);
    }
    if(load>trace[active.peak].load)active.peak=i;
    active.end=i;
    active.ms=(i-active.start+1)*2;
    active.sustained=active.ms>=minimumMs;
  }
  return intervals;
}

// Both traces have already passed the shared 2 ms clock check.
export function intervalContext(item,a,b){
  const last=Math.min(a.length,b.length)-1;
  const before=item.start-1;
  const recovery=item.end<last?item.end+1:null;
  let divergence=null;
  for(let i=item.start;i<=Math.min(last,item.end+20);i++){
    if((a[i].load>.05)!==(b[i].load>.05)){
      divergence=i;
      break;
    }
  }
  return {...item,before,recovery,divergence};
}

// Step-end normal loads, in N. The initial pose contributes no impulse.
export function excessHistory(trace,limit){
  const cumulative=new Float64Array(trace.length);
  let steps=0,entries=0,above=false;
  for(let i=1;i<trace.length;i++){
    const load=trace[i]?.load;
    if(!Number.isFinite(load))return null;
    const excess=Math.max(0,load-limit);
    cumulative[i]=cumulative[i-1]+excess*.002;
    if(excess>0){
      steps++;
      if(!above)entries++;
    }
    above=excess>0;
  }
  const total=cumulative.at(-1);
  return {total,cumulative,ms:steps*2,reentries:Math.max(0,entries-1),
    halfway:total>0?cumulative.findIndex(value=>value>=total/2):null};
}
