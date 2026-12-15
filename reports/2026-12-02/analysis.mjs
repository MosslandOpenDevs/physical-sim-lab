// No DOM or I/O. This exact function runs in the reader, offline file and
// Node checks, independently of the Python reduction in practice/verify.py.
export function analysis(data){
  const {families,seeds,offsets}=data.conditions;
  const blocks=["primary","medium","coarse","axial"];
  const times=[124,1742,1966,3000];
  const defaults={
    moment:1742,pose:129,deadline:500,sign:-31,slip:4,
    test:"primary",demo:"probe",freeze:0,cell:138,flip:-1.6,
    every:2000,phase:250,trim:0,rank:1,metric:"spread",key:2,pair:4609
  };
  function valid(s){
    const enumValue=(key,options)=>options.find(z=>String(z)===String(s[key]))??defaults[key];
    const number=(key,a,b,step=1)=>{
      const v=Number(s[key]);
      return /^\d+$/.test(String(s[key]))&&v>=a&&v<=b&&(v-a)%step===0?v:defaults[key];
    };
    const every=enumValue("every",[2000,1000,500,250]);
    const phase=number("phase",0,1750,250);
    return {
      moment:enumValue("moment",times),pose:number("pose",1,780),deadline:number("deadline",0,2600,2),
      sign:enumValue("sign",[-31,31]),slip:number("slip",0,7),test:enumValue("test",blocks),
      demo:enumValue("demo",["probe","straight"]),freeze:enumValue("freeze",[0,50]),
      cell:number("cell",1,162),flip:enumValue("flip",[-1.6,1.6]),
      every,phase:phase<every?phase:0,trim:enumValue("trim",[0,1]),
      rank:number("rank",1,648),metric:enumValue("metric",["spread","miss"]),key:enumValue("key",[2,3,4]),pair:number("pair",1,5184)
    };
  }

  function byTime(ms){
    const out=[0,0];
    for(const row of data.poses){
      for(let j=0;j<2;j++)if(row[j]!==null&&row[j]<=ms)out[j]++;
    }
    return out;
  }
  function differences(){
    const delta=new Int32Array(1301);
    for(const [a,c] of data.poses){
      if(a!==null)delta[a/2]--;
      if(c!==null)delta[c/2]++;
    }
    for(let i=1;i<delta.length;i++)delta[i]+=delta[i-1];
    return Array.from(delta);
  }
  function pose(number){
    const k=number-1;
    const [a,c,na,nc,fa,fc]=data.poses[k];
    return {number,cm:36+4*Math.floor(k/65),roll:k%65-32,stable:[a,c],flags:[na,nc],final:[fa,fc]};
  }

  function trial(index){
    const k=index-1;
    return {family:families[Math.floor(k/54)],seed:seeds[Math.floor(k/18)%3],
      c:[.4,.7][Math.floor(k/9)%2],x:offsets[k%9]};
  }
  function population({test,freeze,demo}){
    return data.pairs[[test,freeze,demo].join("-")];
  }
  // 0 = neither, 1 = gained, 2 = lost, 3 = both.
  const outcome=([,,a,b])=>2*Number(a===0)+Number(b===0);
  function changes(rows){
    const scores=[0,0,0,0];
    for(const row of rows)scores[outcome(row)]++;
    const [neither,gained,lost,both]=scores;
    return {joints:both+lost,wrist:both+gained,gained,lost,both,neither,net:gained-lost};
  }
  function compare(s){
    const straight=changes(population({...s,demo:"straight"}));
    const probe=changes(population({...s,demo:"probe"}));
    return {probe,straight,delta:probe.net-straight.net};
  }

  // A 1 ms stream combines the 2 ms phases j and j + 1 ms. A shorter
  // window removes the same terminal 2 ms bin from the entire experiment.
  function peaks(samples,every,trim){
    const count=every/250;
    const rows=Array.from({length:count},(_,i)=>({us:null,n:0,phase:i*250}));
    samples.forEach(([t,v,last],i)=>{
      const late=!trim&&last>v;
      const n=late?last:v,us=late?3998000+250*i:t;
      const r=rows[i%count];
      if(n>r.n||n===r.n&&n>0&&us<r.us){r.n=n;r.us=us;}
    });
    return rows;
  }
  const spectra=new Map();
  function spectrum({every,trim,metric="spread"}){
    const key=[every,trim,metric].join("/");
    if(spectra.has(key))return spectra.get(key);
    const ranges=data.phases.map(([row,samples],index)=>{
      const w=peaks(samples,every,trim).map(p=>p.n);
      return {index,row,width:Math.max(...w)-(metric==="miss"?w[0]:Math.min(...w))};
    }).sort((a,b)=>a.width-b.width||b.row-a.row);
    const result={ranges,over1:ranges.filter(v=>v.width>1).length,over10:ranges.filter(v=>v.width>10).length,
      p95:ranges[Math.ceil(.95*ranges.length)-1].width,max:ranges.at(-1)};
    spectra.set(key,result);
    return result;
  }
  function ranked(s){
    const current=spectrum(s).ranges.at(-s.rank);
    const [row,samples,demo,cell,side,run]=data.phases[current.index];
    const series=peaks(samples,s.every,s.trim);
    const high=series.reduce((a,b)=>b.n>a.n?b:a);
    const low=s.metric==="miss"?series[0]:series.reduce((a,b)=>b.n<a.n?b:a);
    return {row,run,demo,cell,side,high,low,width:current.width,...trial(cell)};
  }
  function signal({every,trim}){
    const n=every/250,end=trim?15992:16000;
    // Recalculate the selected case from all 16,000 force values, independently
    // of the table of recorded peaks. Return the earliest maximum per offset.
    const values=Array.from({length:n},(_,i)=>({phase:i*250,us:null,n:0}));
    for(let i=0;i<end;i++){
      const r=values[i%n],v=data.trace[i];
      if(v>r.n){r.us=250*i;r.n=v;}
    }
    return values;
  }
  function join(key){
    const equal=(r,fields)=>fields<3||(r[4]===r[5]&&(fields<4||r[6]===r[7]));
    const rows=data.xy.filter(r=>equal(r,key));
    const cross=rows.filter(r=>r[8]!==r[9]),different=rows.filter(r=>!equal(r,4));
    return {rows,cross,different,windows:rows.filter(r=>r[10]).length};
  }
  function fixture({key,pair}){
    const matched=join(key);
    const {rows,cross,different}=matched;
    let index=rows.findIndex(r=>r[0]===pair);
    const priority=cross[0]||different[0]||rows[0];
    if(index<0)index=rows.indexOf(priority);
    return {...matched,index,item:rows[index],priority};
  }
  return {ranked,fixture,defaults,valid,times,blocks,byTime,differences,pose,trial,population,outcome,changes,compare,
    peaks,signal,spectrum,join};
}
