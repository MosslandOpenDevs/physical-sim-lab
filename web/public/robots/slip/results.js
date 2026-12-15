// Keep native table semantics and link targets when a narrow display stacks the cells.
import {cases,postExitMs} from "./challenge.js";

const local=(en,ko,ja)=>({en,ko,ja})[document.documentElement.lang]??en;
const element=(type,text,cls)=>{
  const item=document.createElement(type);
  if(text!==null)item.textContent=text;
  if(cls)item.className=cls;
  return item;
};

export function showConditions(course){
  const strip=document.getElementById("course-data");
  const values=[course.grip.toFixed(2),(course.end-1.5).toFixed(2)+" m",course.speed.toFixed(2)+" m/s"];
  strip.querySelectorAll("dd").forEach((item,i)=>item.textContent=values[i]);
  function labels(){
    const units=[local("Friction μ","마찰계수 μ","摩擦係数 μ"),
      local("Strip length","구간 길이","区間の長さ"),
      local("Initial command","초기 속도 명령","初期速度指令")];
    strip.querySelectorAll("dt").forEach((item,i)=>item.textContent=units[i]);
  }
  labels();
  window.addEventListener("moss:display",labels);
}

export function showBoard(results,destination){
  const body=document.getElementById("board");
  const refresh=[];
  for(const result of results){
    const row=body.insertRow();
    row.setAttribute("role","row");
    function column(label){
      const item=row.insertCell();
      item.setAttribute("role","cell");
      const caption=element("span",label,"stat-label");
      caption.setAttribute("aria-hidden","true");
      item.append(caption);
      return item;
    }
    const entryId="score-name-"+row.sectionRowIndex;
    const stats=[["Rank",result.rank],["Entry",result.entry.name],["Clears",result.clears+" / "+cases.length],
      ["Falls",result.falls],["Mean transit",result.mean===null?"—":result.mean.toFixed(3)+" s"]];
    for(const [label,value] of stats){
      const metric=element("strong",value);
      if(label==="Entry"){
        metric.id=entryId;
        if(!result.id.startsWith("ref:"))metric.translate=false;
      }
      column(label).append(metric);
    }
    const links=element("div",null,"trials");
    column("Trials and replay").append(links);
    for(const trial of result.trials){
      const name=cases.find(item=>item.id===trial.id).title;
      const card=element("div",null,"trial");
      const replay=element("a",null,"watch");
      replay.dataset.course=trial.id;
      const detail=element("span",null,"result");
      detail.append(element("b",trial.outcome,trial.outcome==="Clear"?"good":"bad"));
      if(trial.id===result.worst){
        const worst=element("small",null,"worst");
        worst.translate=false;
        detail.append(worst);
        // The scorer visits courses in order. It does not rank falls by time.
        refresh.push(()=>worst.textContent=trial.outcome==="Fall"?local("First fall","첫 낙상","最初の転倒"):
          trial.outcome==="Clear"?local("Slowest","최장 소요","最長タイム"):
          local("First miss","첫 실패","最初の失敗"));
      }
      const title=element("span",name,"course-name");
      title.id=entryId+"-"+trial.id;
      replay.setAttribute("aria-describedby",entryId);
      replay.append(title,detail);
      refresh.push(()=>replay.href=destination(trial.id,result.entry)+"&replay=1");
      card.append(replay);
      // A completed strip can still fail. Jump to the actual fall on the 2 ms clock.
      const ms=postExitMs(trial);
      if(ms!==null){
        const event=element("a",null,"jump-fall");
        event.setAttribute("aria-describedby",entryId+" "+title.id);
        event.append(element("span","Exit to fall"),element("b",ms+" ms ↗"));
        refresh.push(()=>event.href=destination(trial.id,result.entry,Math.round(trial.fallTime*1000))+"#replay");
        card.append(event);
      }
      links.append(card);
    }
  }
  const display=()=>refresh.forEach(fn=>fn());
  display();
  window.addEventListener("moss:display",display);
}
