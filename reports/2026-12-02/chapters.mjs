// Each entry returns one complete chapter from the current validated view.
// A print page always has an online equivalent at the same fragment.
export function chapters(ctx,charts){
  const {lab,d,s,t,lang,edition,art,escape,href,num,plus,qr}=ctx;
  const pub=edition.repository+"/releases/download/"+edition.tag+"/";
  const guide=edition.repository+"/tree/"+edition.tag+"/reports/"+edition.edition;
  const published=guide.replace("/tree/","/blob/");
  const repo=edition.repository+"/blob/"+edition.commit+"/";
  const path="reports/"+edition.edition+"/";
  const suffix=lang==="en"?"":"."+lang;
  const grid="robots/landing-grid/",arm="lab/shapes/";
  const pad=n=>String(n).padStart(2,"0");
  const ms=n=>n===null?t.none:num(n)+" ms";
  const sec=n=>(n/1e6).toFixed(5)+" s";
  const force=v=>v.toFixed(3)+" N";
  const seconds=n=>(n/1000).toFixed(3)+" s";
  const signed=(v,p=1)=>(v>0?"+":"")+v.toFixed(p).replace("-","−");
  const small=v=>'<span class="fine">'+v+'</span>';
  const strong=(v,ink="")=>'<strong class="'+ink+'">'+v+'</strong>';
  const link=(url,copy,cls="")=>'<a class="'+cls+'" href="'+escape(url)+'">'+copy+'</a>';
  const jump=(n,copy)=>link("#p"+n,copy,"jump");
  const row=(set,file,n,label=t.raw+" "+num(n))=>link(href("lab/data/",{set,file,row:n},"record"),label);
  const links=(...a)=>'<div class="links">'+a.join("")+'</div>';
  const note=(copy,cls="")=>'<p class="note '+cls+'">'+copy+'</p>';
  const tiny=(copy,cls="")=>'<p class="tiny '+cls+'">'+copy+'</p>';
  const duo=(one,two,cls="")=>'<div class="duo '+cls+'"><div>'+one+'</div><div>'+two+'</div></div>';
  const pitch=(lead,group="")=>(group?'<p class="deck">'+group+'</p>':"")+'<p class="lead">'+lead+'</p>';
  const alt=(copy,name)=>escape(copy+(name?" · "+name:""));
  const photo=(name,description,caption="",slot="")=>{
    const {url,w,h}=art[name];
    return '<figure class="image '+slot+'"><img src="'+url+'" width="'+w+'" height="'+h+
      '" alt="'+alt(description,caption)+'">'+(caption?'<figcaption>'+caption+'</figcaption>':"")+'</figure>';
  };
  const cards=(values,slot="")=>'<dl class="stats n'+values.length+' '+slot+'">'+values.map(([label,value,ink=""])=>'<div><dt>'+label+'</dt><dd class="'+ink+'">'+value+'</dd></div>').join("")+'</dl>';
  const legend=(vals)=>'<div class="legend">'+vals.map(([ink,title,n=""])=>'<span><i class="swatch '+ink+'" aria-hidden="true"></i>'+title+(n!==""?' <b>'+n+'</b>':"")+'</span>').join("")+'</div>';
  const brief=(title,alt)=>'<span class="full-word">'+title+'</span><span class="brief">'+alt+'</span>';
  const table=(titles,values,label,slot="")=>'<table class="'+slot+'"><caption class="sr">'+escape(label)+'</caption><thead><tr>'+
    titles.map(v=>'<th scope="col">'+v+'</th>').join("")+'</tr></thead><tbody>'+
    values.map(r=>'<tr>'+r.map((v,i)=>i?'<td>'+v+'</td>':'<th scope="row">'+v+'</th>').join("")+'</tr>').join("")+'</tbody></table>';
  const button=(key,value,copy,opts="")=>'<button type="button" data-set="'+key+'" data-v="'+value+'" '+opts+'>'+copy+'</button>';
  const choice=(key,vals,label,slot="")=>'<div class="choice '+slot+'" role="group" aria-label="'+escape(label)+'"><span class="choice-label">'+label+'</span><div>'+
    vals.map(([value,text])=>button(key,value,text,'aria-pressed="'+(s[key]===value)+'"')).join("")+'</div></div>';
  const range=(key,label,lo,hi,step,value,view)=>'<label class="range"><span>'+label+'</span><input type="range" data-range="'+key+'" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+value+'" aria-valuetext="'+escape(view)+'"><b>'+view+'</b></label>';
  function precise(k,label,choices,selected,format=String){
    const options=choices.map(v=>'<option value="'+v+'"'+(selected===v?' selected':'')+'>'+format(v)+'</option>').join("");
    return '<label>'+label+'<select data-precise="'+k+'">'+options+'</select></label>';
  }
  const tools=(...items)=>'<div class="tools screen">'+items.join("")+'</div>';
  const chart=(title,body,info="")=>'<figure class="chart"><figcaption>'+title+'</figcaption>'+body+(info?tiny(info):"")+'</figure>';
  const offlineQR=(url,copy)=>{
    const full=edition.site+url+"?lang="+lang;
    return link(full,charts.qr(qr[full],copy)+'<span>'+copy+'</span>',"qr-panel");
  };
  const picked=(title,values,urls="")=>'<div class="picked"><div><b>'+title+'</b><div class="facts" aria-live="polite">'+values.map(v=>'<span>'+v+'</span>').join("")+'</div></div>'+urls+'</div>';
  const motion=(p,view=3726)=>href(arm,{...p,ms:view},"replay");
  const reading=(us,phase=250,every=2000,trim=0,tab="sampling")=>href(arm,{
    family:"square",x:-3.2,c:.4,seed:17,a:"straight-joints",b:"straight-both",
    ms:2*Math.floor(us/2000),frame:us,us,phase,every,trim,magnify:2.5},tab);

  function cover(){
    const half=(name,us,label,ink)=>link(reading(us,us===3998250?250:0,2000,0,"replay"),
      '<span>'+label+' · '+sec(us)+'</span><strong class="'+ink+'">'+d.trace[us/250].toFixed(3)+' <small>N</small></strong>',"meter "+name);
    const stops=[2,7,9,13].map((n,i)=>jump(n,'<b>'+pad(n)+'</b>'+t["front"+(i+1)])).join("");
    return '<div class="cover-flag"><span>'+t.series+'　/　02</span><span>'+edition.date+'</span></div>'+
      '<h1>'+t.title+'</h1><p class="cover-sub">'+t.intro+'</p>'+
      '<div class="macro">'+photo("peak",t.frontAlt)+
      '<div class="tagline"><b>FR3</b><span>'+t.frontTag+'</span></div>'+
      '<div class="ruler" aria-hidden="true"><span>3.99825 s</span></div></div>'+
      '<div class="meters">'+half("first",3998000,t.earlier,"a")+charts.pulse()+half("last",3998250,t.later,"b")+'</div>'+
      '<p class="cover-lead">'+t.frontLead+'</p>'+tiny(t.frontCaption)+
      '<div class="stops">'+stops+'</div>'+
      '<div class="call">'+link(reading(3998000,0,2000,0,"replay"),t.frontGo,"go")+
      jump(2,t.readOn)+'</div>';
  }
  function landing(){
    const k=lab.times.indexOf(s.moment),stamp=ms(s.moment),name=["touch","flag","steady","finish"][k];
    const q={height:40,roll:31,ms:s.moment};
    const a="A · "+t.reference+" · Kp 34",c="C · "+t.tutorial+" · Kp 39";
    return pitch(t.goLead)+tools(choice("moment",lab.times.map(v=>[v,ms(v)]),t.testTime))+
      duo(photo(name+"-a",t.goAlt,a),photo(name+"-b",t.goAlt,c),"compare")+
      note(strong(stamp)+"　"+t[["firstFeet","flagged","stable","end"][k]],"focus")+
      table([t.testTime,"A","C"],[
        [t.firstFlag,ms(1742),t.none],[t.stableStart,ms(1966),ms(1786)],
        [t.verdict,strong(t.fail,"danger"),strong(t.pass,"a")]],t.verdict)+
      duo(photo("thigh",t.detailAlt,"1.742 s · RR_thigh"),
        '<h3>'+t.detail+'</h3><p>'+t.gapText+'</p>'+
        link(href(grid,{...q,ms:1742,view:"detail",shapes:1}),t.goDetail),"aside")+
      tiny(t.goRule)+tiny(t.laneNote)+links(link(href(grid,q),t.three+" · "+stamp),row("landing","data/reference.csv",129,t.goSource),link(repo+"docs/go2-grid.md",t.methods));
  }
  function poses(){
    const record=lab.pose(s.pose),{cm,roll,stable:[a,c]}=record;
    const aTime=ms(a),cTime=ms(c);
    const phrase=cm+" cm · "+plus(roll)+"°";
    const desc=phrase+" · A "+(a===null?t.fail:aTime)+" · C "+(c===null?t.fail:cTime);
    const [aCount,cCount]=lab.byTime(s.deadline);
    const stage=record.flags[0]??record.flags[1]??a??c??3000;
    const option=(key,val)=>key+"　"+strong(val===null?t.fail:ms(val),val===null?"danger":key==="A"?"a":"b");
    return pitch(t.mapIntro)+
      legend([["a",t.aheadA,452],["b slash",t.aheadC,36],["soft",t.same,264],["bright dot",t.onlyC,2],["dim slash",t.neither,26]])+
      charts.landing(desc)+
      picked(t.height+" "+cm+" cm · "+t.roll+" "+plus(roll)+"°",[option("A",a),option("C",c)],
        links(link(href(grid,{height:cm,roll,ms:stage}),t.three),row("landing","data/reference.csv",s.pose)))+
      tiny(t.mapHelp,"screen")+
      '<div class="precise screen" role="group" aria-label="'+escape(t.choosePose)+'">'+
        precise("poseHeight",t.height,Array.from({length:12},(_,n)=>36+4*n),cm,n=>n+" cm")+
        precise("poseRoll",t.roll,Array.from({length:65},(_,n)=>n-32),roll,n=>plus(n)+"°")+'</div>'+
      tools(range("deadline",t.deadline,0,2600,2,s.deadline,ms(s.deadline)),
        choice("deadline",[500,672,686,700,2600].map(v=>[v,v===2600?t.total:ms(v)]),t.countBy,"quick"))+
      cards([[t.deadline,ms(s.deadline)],["A",aCount,"a"],["C",cCount,"b"],["C − A",plus(cCount-aCount)]],"score")+
      chart(t.deltaPlot,charts.deadlines(),t.timeNote)+tiny(t.scoreNote)+
      links(link(href("classroom/",{stage:3,criterion:"byTime",deadline:s.deadline,rollDeg:31,ms:1742},"scores"),t.compare),
        link(href(grid),t.lab),jump(12,t.a12));
  }
  function margins(){
    const selected=d.margins[Number(s.sign>0)];
    const [roll,margin,first,changed,reflag,g0,g1]=selected.event;
    const margins=d.results.margins.totals.filter(r=>r[0]==="A");
    const label=plus(roll)+"° · "+margin.toFixed(3)+" mm";
    return pitch(t.marginLead)+
      tools(choice("sign",[[-31,"−31° · 0.950 mm"],[31,"+31° · 0.990 mm"]],t.rollChoice))+
      '<div class="frame-text">'+photo(roll<0?"margin":"right",t.marginAlt,label)+
      '<div><h3>'+t.minimum+'</h3>'+cards([[t.original,g0.toFixed(6)+" mm","a"],[t.rerun,g1.toFixed(6)+" mm","b"]],"stack")+
      tiny(t.noFlag+" / "+strong(t.newFail,"danger"))+'</div></div>'+
      legend([["a",t.original],["b",t.rerun],["danger",t.cutoff+" "+margin.toFixed(3)+" mm"]])+
      charts.gap(selected)+
      cards([[t.firstFlag,ms(first)],[t.changed,ms(changed)],[t.newFlag,ms(reflag),"danger"]])+
      note(t.marginNote)+
      '<h3>'+t.marginTable+'</h3>'+table(["mm",...margins.map(r=>r[1].toFixed(3))],
        [[t.rescore,...margins.map(r=>r[2])],[t.rerun,...margins.map(r=>r[3])]],t.marginTable,"wide")+
      tiny(t.marginLimit)+links(link(href(grid+"margins/",{roll,margin,ms:reflag,view:"detail",shapes:1}),t.three),
      row("landing","margins/native.csv",selected.row),link(published+"/evidence/"+(roll<0?"left":"right")+".csv","CSV"));
  }
  function slip(){
    const i=s.slip,record=d.slip[i],k=i%4,p=i>=4?4:0;
    const speeds=["0.82","0.84"],names=[t.referenceLane,t.slick,t.short,t.fast];
    const url=ms=>href("robots/slip/",{course:record.course,...(p?{case:"after"}:{}),ms});
    return pitch(t.slipLead,t.fixedExample)+
      duo(photo("exit",t.exitAlt,"4.320 s · "+t.exit),photo("fall",t.fallAlt,"4.502 s · "+t.fall),"compare")+
      tiny(t.slipControls)+tools(
        choice("slip",speeds.map((v,n)=>[n*4+k,v]),t.profile,"speeds"),
        choice("slip",names.map((v,n)=>[p+n,v]),t.course,"courses"))+
      cards([[t.entry,seconds(record.entry)],[t.exitTime,seconds(record.exit),"b"],
        [t.trip,record.fall?seconds(record.fall):t.none,record.fall?"danger":""],
        [t.after,record.fall?ms(record.fall-record.exit):t.clear,record.fall?"danger":"a"]],"events")+
      chart(t.baseGraph+" · "+speeds[p/4]+" / "+names[k],charts.base(record),t.slipRule)+
      table([t.profile,...names],speeds.map((v,n)=>[v,...d.slip.slice(n*4,n*4+4).map(r=>r.fall?
        strong("+"+(r.fall-r.exit)+" ms","danger"):strong(t.pass,"a"))]),t.after,"times")+
      links(link(url(record.exit),t.three+" · "+t.exitTime),record.fall?link(url(record.fall),t.three+" · "+t.trip):"",
        link(published+"/evidence/courses.csv","CSV · 2 ms"));
  }
  function sockets(){
    return pitch(t.frLead)+
      '<div class="arm">'+photo("arm",t.armAlt,"FR3 · 7 DOF")+
      '<div><h3>'+t.fold+'</h3><p>'+t.foldBody+'</p>'+tiny(t.armCap)+'</div></div>'+
      charts.sockets()+tiny(t.sizeNote)+
      duo('<h3>'+t.factors+'</h3><p>'+t.factorsBody+'</p>','<h3>'+t.hold+'</h3><p>'+t.holdBody+'</p>',"methods")+
      tiny(t.inspired)+links(link(motion({view:"arm"},1864),t.three),
        link(repo+"docs/fr3-shapes-design.md",t.protocol),link("https://arxiv.org/abs/2612.04960",t.paper+" · FINEST"));
  }
  const studyPath=demo=>({a:demo+"-joints",b:demo+"-both"});
  const pathLabels=[t.held,t.shallow,t.interference,t.late];
  function effects(){
    const conditions=lab.trial(s.cell),{family,x,c,seed}=conditions;
    const rows=lab.population(s),[i,j,a,b]=rows[s.cell-1];
    const result=lab.compare(s),scores=result[s.demo];
    const title=t[family]+" · "+t.seed+" "+seed+" · "+c+" mm · x "+signed(x)+" mm";
    const value=title+" · "+t.joints+" "+pathLabels[a]+" · "+t.wrist+" "+pathLabels[b];
    const selected=[t[s.demo],t[s.test],t["freeze"+s.freeze]].join(" / ");
    const go=motion({...conditions,block:s.test,freeze:s.freeze,...studyPath(s.demo)},a?b?4000:3726:3800);
    return pitch(t.effectLead,t.testSet)+
      tools(choice("demo",["probe","straight"].map(v=>[v,t[v]]),t.trainingPath),
        choice("test",lab.blocks.map(v=>[v,t[v]]),t.evaluation),
        choice("freeze",[0,50].map(v=>[v,t["freeze"+v]]),t.freeze))+
      '<p class="print deck">'+selected+'</p>'+
      cards([["A · "+t.joints,scores.joints+" / 162"],["B · "+t.wrist,scores.wrist+" / 162"],[t.net,plus(scores.net),"a"]])+
      legend([["b",t.gain+" (+)",scores.gained],["danger",t.loss+" (−)",scores.lost],
        ["a",t.bothH+" (=)",scores.both],["dim",t.noneH,scores.neither]])+
      charts.matrix(value,rows)+tiny(t.mapPair,"screen")+
      '<div class="precise screen" role="group" aria-label="'+escape(t.chooseTrial)+'">'+
        precise("family",t.heldout,d.conditions.families,family,k=>t[k])+
        precise("seed",t.seed,d.conditions.seeds,seed)+precise("c",t.clearance,[.4,.7],c,n=>n+" mm")+
        precise("x",t.offset,d.conditions.offsets,x,n=>signed(n)+" mm")+'</div>'+
      picked(title,[t.joints+"　"+strong(pathLabels[a],a?"danger":"a"),t.wrist+"　"+strong(pathLabels[b],b?"danger":"a")],
        links(link(go,t.three),row("shapes","data/runs.csv",i,"A #"+i),row("shapes","data/runs.csv",j,"B #"+j)))+
      table([brief(t.trainingPath,t.trainingShort),brief(t.joints,"A"),brief(t.wrist,"B"),brief(t.gain,"+"),brief(t.loss,"−"),brief(t.net,"Δ")],["straight","probe"].map(k=>{
        const m=result[k];
        return [t[k],m.joints,m.wrist,m.gained,m.lost,strong(plus(m.net))];
      }),t.countNote,"compare-scores")+
      '<p class="sum">'+t.contrast+'<b>'+plus(result.delta)+' / 162</b></p>'+
      note(strong(t.testSet+"　","screen")+t.deltaText)+tiny(t.denom)+
      links(link(repo+"docs/fr3-shapes.md",t.methods),jump(8,t.a8));
  }
  function flip(){
    const pos=s.flip>0,k=pos?"loss":"gain",stamp=pos?3146:3726;
    const {rows,readings}=d.reversals[Number(pos)];
    const variant=[t.joints,t.wrist];
    const replay=motion({family:"skew",x:s.flip,c:.7,seed:17,...studyPath("probe")},stamp);
    const field=(title,fn)=>[title,...readings.map(fn)];
    const fixed=lab.blocks.map(test=>[t[test],...[0,50].map(freeze=>plus(lab.compare({test,freeze}).delta))]);
    return pitch(t.flipLead)+
      tools(choice("flip",[-1.6,1.6].map(x=>[x,signed(x)+" mm"]),t.offset))+
      '<p class="deck">'+t.offset+" "+signed(s.flip)+" mm · "+t.timeStamp+" "+ms(stamp)+'</p>'+
      duo(...variant.map((title,i)=>photo(k+(i?"-b":"-a"),t.flipAlt,title+" · "+(readings[i][4]?t.held:t.shallow))),"compare")+
      table([t.data,...variant],[
        field(t.shift+" · mm",r=>signed(r[0],3)+" / "+signed(r[1],3)),
        field(t.depth+" · mm",r=>r[2].toFixed(3)),
        field(t.gapHold+" · mm",r=>signed(r[3],3)),
        field(t.holdMs,r=>ms(r[4])),
        field(t.wallPeak+" · 2 ms",r=>force(r[5])),
        [t.raw,...rows.map(n=>row("shapes","data/runs.csv",n,"#"+n))]
      ],t.switching,"readings")+links(link(replay,t.three),link(motion({x:-1.6},1864),t.peek+" · −1.6 mm"))+
      '<h3>'+t.sensitivity+'</h3>'+tiny(t.netLabel)+
      duo(table([t.evaluation,t.freeze0,t.freeze50],fixed,t.netLabel,"compact"),'<p>'+t.reversalNote+'</p>',"response")+
      tiny(t.frozenNote);
  }
  const rates=[2000,1000,500,250];
  const rate=v=>v>=1000?v/1000+" ms":v+" µs";
  const clockTools=extra=>tools(choice("every",rates.map(v=>[v,rate(v)]),t.stepLabel),
    choice("trim",[[0,t.endFull],[1,t.endCut]],t.endChoice),extra||"");
  function timing(){
    const list=lab.signal(s),peak=list[s.phase/250],max=Math.max(...list.map(v=>v.n));
    const span=max-Math.min(...list.map(v=>v.n));
    const bars=list.map(v=>button("phase",v.phase,
      '<b>'+v.n.toFixed(2)+'<span class="sr"> N · </span></b><i style="height:'+Math.round(43*v.n/max)+'px"></i><span>'+v.phase+'<span class="sr"> µs · '+sec(v.us)+'</span></span>',
      'aria-pressed="'+(v.phase===s.phase)+'"')).join("");
    return pitch(t.timingLead)+tiny(t.timeFixed)+
      duo(photo("control",t.frameAlt,"3.24000 s · 167.450 N"),photo("peak",t.motionAlt,"3.99825 s · 264.448 N"),"compare")+
      tiny(t.fixedInterval,"caption")+
      clockTools()+chart(t.wallN+" · N",charts.signal(),t.signalLabel+" "+t.endTip)+
      '<div class="phase-caption">'+t.peakList+' · N　/　'+t.phaseRange+'</div>'+
      '<div class="bar-list" role="group" aria-label="'+escape(t.phaseList)+'">'+bars+'</div>'+
      cards([[t.delay,s.phase+" µs"],[t.onePeak,force(peak.n),"a"],[t.peakTime,sec(peak.us)],[t.windowRange,force(span),"b"]],"events")+
      note(t.rangeText)+tiny(t.signalTip)+
      links(link(reading(peak.us,s.phase,s.every,s.trim),t.openPeak),row("shapes","data/sampling.csv",11),link(repo+"docs/fr3-recording/evidence/force.csv","CSV · 250 µs"));
  }
  function ranked(){
    const {row:sample,run,demo,cell,side,high,low,width,family,x,c,seed}=lab.ranked(s);
    const subject=[t[family],t.seed+" "+seed,t.clearance+" "+c+" mm","x "+signed(x)+" mm",t[demo],side?"B · "+t.wrist:"A · "+t.joints].join(" / ");
    function moment(v,copy){
      const text='<span>'+copy+" · "+v.phase+' µs</span>'+strong(force(v.n));
      if(v.us===null)return '<div>'+text+small(t.noPeak)+'</div>';
      const target=href(arm,{family,x,c,seed,...studyPath(demo),side:side?"b":"a",phase:v.phase,
        every:s.every,trim:s.trim,ms:2*Math.floor(v.us/2000),frame:v.us,us:v.us,magnify:2},"replay");
      return link(target,text+small(sec(v.us)+" ↗"));
    }
    return '<div class="ranked screen">'+range("rank",t.rank,1,648,1,s.rank,s.rank+" / 648")+
      '<b>'+subject+'</b><div class="moments">'+
      moment(low,t[s.metric==="miss"?"zeroTag":"lower"])+
      '<div><span>Δ</span>'+strong(force(width),"b")+'</div>'+moment(high,t.higher)+'</div>'+
      links(row("shapes","data/sampling.csv",sample,"sampling.csv #"+sample),row("shapes","data/runs.csv",run,"runs.csv #"+run),
        button("example",cell,t.a7))+
      tiny(t.rankHelp+" "+t.rankRule)+'</div>';
  }
  function sweep(){
    const rows=rates.map(every=>lab.spectrum({...s,every}));
    const selected=rows[rates.indexOf(s.every)],miss=s.metric==="miss";
    const {over1,over10,max,p95}=selected;
    const state=rate(s.every)+" · "+(s.trim?t.endCut:t.endFull);
    const metric=t[s.metric];
    return pitch(t.scopeLead)+
      clockTools(choice("metric",[["spread",t.spread],["miss",t.miss]],t.metric))+
      '<h3>'+metric+' · '+state+'</h3>'+tiny(miss?t.missHelp:t.spreadHelp)+
      cards([[t.above1,over1+" / 648","b"],[t.above10,over10+" / 648","danger"],["P95",force(p95)],[t.tallest,force(max.width)]],"events")+
      chart(miss?t.sortedMiss:t.sortedLabel,charts.spectrum(selected),t.logNote)+ranked()+
      table([t.stepLabel,t.offsets,t.above1,t.above10,"P95 · N",t.tallest+" · N"],rows.map((r,i)=>[
        rates[i]===s.every?strong(rate(rates[i]),"a"):rate(rates[i]),rates[i]/250,r.over1,r.over10,r.p95.toFixed(3),r.max.width.toFixed(3)
      ]),metric,"summary")+
      note(t.alignedNote)+tiny(t.clockWarn)+
      links(max.width?row("shapes","data/sampling.csv",max.row,t.tallest+" · "+t.raw+" "+num(max.row)):"",
        link(repo+"docs/fr3-recording/README.md",t.clockSource),jump(9,t.a9));
  }
  function join(){
    const {rows,cross,different,index,item,priority}=lab.fixture(s);
    const [i,j,x,y,ca,cb,ta,tb,sa,sb]=item;
    const choices=[null,null,"xy","clearance","full"];
    const columns=[t.matchKey,t.matched,t.changedSet,t.changedSplit,t.haveWindow];
    const u=href("lab/data/",{set:"probe",join:choices[s.key],pairs:"pairs",pair:i},"overlap");
    const diff=(a,b,fn)=>[a,b].map(k=>strong(fn(k),a!==b?"danger":""));
    const hint=t.pairGraph+" "+t.joinMark;
    const section=(k,direction)=>button("pair",rows[(index+k+rows.length)%rows.length][0],direction);
    const points="x "+signed(x/1000,3)+" mm　/　y "+signed(y/1000,3)+" mm";
    return pitch(t.joinLead)+
      tools(choice("key",[2,3,4].map(k=>[k,t["key"+k]]),t.matchKey))+
      table(columns,[2,3,4].map(k=>{
        const m=lab.join(k);
        return [k===s.key?strong(t["key"+k],"a"):t["key"+k],num(m.rows.length),num(m.different.length),num(m.cross.length),num(m.windows)];
      }),t.matchKey,"joins")+
      chart(t.pairLabel+" · "+t["key"+s.key],charts.strips({rows,item}),hint)+
      tools(range("index",t.matched,1,rows.length,1,index+1,num(index+1)+" / "+num(rows.length)),
        '<div class="steppers">'+section(-1,t.pairBack)+
        (cross.length||different.length?button("pair",priority[0],t.examplePair):"")+
        section(1,t.pairNext)+'</div>')+
      '<h3 class="where">'+points+'</h3>'+
      table([t.data,"FR3 Probe","FR3 Transfer"],[
        [t.raw,row("probe","fixtures.csv",i,"#"+i),row("transfer","fixtures.csv",j,"#"+j)],
        [t.clearance,...diff(ca,cb,v=>(v/1000).toFixed(2)+" mm")],
        [t.constant,...diff(ta,tb,ms)],[t.split,...diff(sa,sb,v=>v?t.train:t.val)],
      ],t.data+" · "+points,"match")+
      note(t.joinCaution)+tiny(t.fixtureNote)+links(link(u,t.pairOpen),link(href("lab/data/"),t.dataLink));
  }
  function workshop(){
    const durations=["0-5","5-15","15-30","30-40","40-45"];
    const args=[{},{gain:39,rollDeg:28,ms:618},{gain:39,rollDeg:31,ms:1742},
      {rollDeg:31,ms:1742,criterion:"byTime",deadline:500},{rollDeg:31,ms:1742}];
    const url=i=>href("classroom/",{stage:i,...args[i]},["","","grid","scores",""][i]);
    const steps=durations.map((range,i)=>'<li><b>'+range+" "+t.mins+'</b><div>'+
      link(url(i),t["task"+(i+1)])+'<p>'+t["step"+(i+1)]+'</p></div></li>').join("");
    return pitch(t.classLead)+
      '<div class="workshop">'+photo("pair-"+lang,t.classAlt)+offlineQR("classroom/",t.start)+'</div>'+
      '<ol class="lesson">'+steps+'</ol>'+tiny(t.privacy)+tiny(t.offlineHow)+
      links(link(url(0),t.start),link(href("classroom/guide"+suffix+".html"),t.teacher),
        link(href("classroom/go2"+suffix+".ipynb",{},null,false),t.student),link(pub+edition.course,t.courseKit));
  }
  function verify(){
    const ref=edition.commit.slice(0,7),display=edition.tag;
    return pitch(t.evidenceLead)+
      '<div class="verify"><div><h3>'+t.verifyNow+'</h3><p>'+t.verifyText+'</p><code>python3 verify.py<br>python3 verify.py --json</code></div>'+
      offlineQR(path,t.issueLink)+'</div>'+
      '<div class="downloads">'+link(pub+edition.kit,t.downloadKit,"go")+
      links(link(href(path+"checks/"),t.companion),link(pub+"SHA256SUMS",t.digests),link(published+"/practice/sources.json",t.sourceList),link(guide,t.docs))+'</div>'+
      '<dl class="versions"><div><dt>'+t.study+'</dt><dd>'+link(edition.repository+"/tree/"+edition.commit,ref)+'</dd></div><div><dt>'+t.release+'</dt><dd>'+
      link(edition.repository+"/releases/tag/"+display,display)+'</dd></div></dl>'+
      '<h3>'+t.cite+'</h3><div class="cite">Mossland Open Devs (2026). <i>Between samples.</i> Physical Simulation Lab, Research Report 02. '+edition.date+'.</div>'+
      links(link(pub+edition.releaseName+".bib",t.citeLink),link(pub+edition.releaseName+".html",t.offline),link(href("lab/data/"),t.dataLink))+
      note(t.safety)+links(link(href("reports/2026-12/"),t.older),link(href("explore/"),t.siteLink));
  }
  const renderers=[cover,landing,poses,margins,slip,sockets,effects,flip,timing,sweep,join,workshop,verify];
  function page(n){
    const first=n===1;
    const subject=["","Go2","Go2","Go2","G1","FR3","FR3","FR3","FR3","FR3","FR3","Go2",""][n-1];
    const section=pad(n)+" / "+edition.pages;
    const kicker=(subject?subject+"　/　":"")+t["a"+n];
    const lead=first?"":'<div class="eyebrow"><span>'+kicker+'</span><span>'+section+'</span></div><h2>'+t["title"+n]+'</h2>';
    const footer='<div class="folio"><span>Mossland　/　Physical Simulation Lab</span>'+
      link(href(path,{},"p"+n),first?t.issueLink:t.tip)+'<b>'+section+'</b></div>';
    return lead+renderers[n-1]()+footer;
  }
  return page;
}
