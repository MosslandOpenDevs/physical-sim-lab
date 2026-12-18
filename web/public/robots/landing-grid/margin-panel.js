import {baseline} from "./opponent.js";
import {el,t,node,signed,ms} from "./elements.js";
import {presetOf} from "./protocol.js";
import {profiles} from "./margins/conditions.js";
import {cutoffs,compareMargins,recordedStudy,rerun} from "./sensitivity.js";
import {checked} from "./integrity.js";

export function marginPanel(state,tables,select,board){
  let report;
  const selector=el("cutoffs");
  const items=cutoffs.map(value=>{
    const button=node("button",value.toFixed(3)+" mm");
    button.onclick=()=>{state.cutoff=value;update();};
    selector.append(button);
    return button;
  });
  function update(){
    const {a,b}=tables(),calculation=compareMargins(a,b);
    const i=cutoffs.indexOf(state.cutoff);
    items.forEach((button,k)=>button.setAttribute("aria-pressed",i===k));
    el("sensitivity").hidden=!calculation;
    el("marginInfo").hidden=!!calculation;
    if(!calculation)return;
    const fixed=calculation.pairs[i];
    const pair=[baseline(state),state.entry];
    const measurements=pair.map((entry,j)=>rerun(report?.[i],entry,fixed[j]));
    const threshold=el("threshold");
    threshold.textContent=calculation.sensitive?"Pass order changes with the cutoff":"Pass order unchanged at these cutoffs";
    threshold.classList.toggle("sensitive",calculation.sensitive);
    const rows=[
      ["Official rule",calculation.pairs[0]],
      ["Rescore saved motion",fixed],
      ["Rerun physics",measurements.map(item=>item?.rerun??"—")],
    ];
    el("effects").replaceChildren(...rows.map(([name,values])=>{
      const row=node("div");
      row.append(node("span",name),...values.map((v,j)=>node("b",(j?"B  ":"A  ")+v)));
      return row;
    }));
    const note=el("nativeReport");
    note.replaceChildren();
    const slot=measurements.findIndex(item=>item?.disagreements.length);
    if(slot===-1){
      note.append(t(measurements.every(Boolean)?"Both methods give the same pass counts at this cutoff.":"Physics reruns are available for the three presets only. A dash means no matching study."));
    }else{
      const x=measurements[slot].disagreements[0];
      const when=ms(x.flagMs);
      const link=node("button","↑  "+x.baseCm+" cm  "+signed(x.rollDeg),"plain");
      link.onclick=()=>{
        select(x,"event");
        el("compare").scrollIntoView({block:"start"});
      };
      note.append(link,node("p",t("The original motion passes this rescore. The rerun records a non-foot contact.")));
      const tags=node("div",undefined,"gap-values");
      for(const [label,gap] of [["Original minimum",x.beforeMm],["Rerun minimum",x.afterMm]]){
        const pill=node("div");
        pill.append(node("span",label),node("b",gap.toFixed(6)+" mm"));tags.append(pill);
      }
      const control=node("div");
      control.append(node("span","First flag in rerun"),node("b",(slot?"B":"A")+" · "+when));tags.append(control);
      const replay=node("a","Open this rerun and its section →");
      const controller=Object.keys(profiles).find(key=>profiles[key]===presetOf(pair[slot]));
      const params=new URLSearchParams({height:x.baseCm,roll:x.rollDeg,controller,ms:x.flagMs,margin:state.cutoff,
        lang:document.documentElement.lang,theme:document.documentElement.dataset.theme});
      replay.href="margins/?"+params;
      note.append(tags,replay);
    }
  }
  checked("margins/recap.json").then(bytes=>{
    report=recordedStudy(JSON.parse(new TextDecoder().decode(bytes)),board);
    update();
  }).catch(()=>{
    el("nativeError").hidden=false;
  });
  return update;
}
