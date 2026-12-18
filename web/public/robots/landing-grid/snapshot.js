import {baseline} from "./opponent.js";
import {drawCut} from "./section.js";
import {version,modelSha256} from "./protocol.js";
import {save,t,ms,signed,dark} from "./elements.js";

// Draw both WebGL buffers in the same event as the last synchronous render.
// Keep all local names and URL fields off the image.
export function frameSheet(state,panels,pair,sections){
  const canvas=document.createElement("canvas"),c=canvas.getContext("2d");
  const scenes=panels.map(({get})=>get("scene").querySelector("canvas"));
  const width=724, height=Math.round(Math.min(590,width*scenes[0].height/scenes[0].width));
  const v=232+height;
  canvas.width=1600;canvas.height=v+444;
  const light=!dark(),bg=light?"#f2f6f8":"#09131c",fg=light?"#11253c":"#effafa";
  const panel=light?"#fff":"#122432",sub=light?"#425e70":"#abc0ce";
  const fail=light?"#9d4510":"#ffb579",pass=light?"#006655":"#83f5d0";
  const rect=(x,y,w,h,color)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h);
  };
  function text(value,x,y,color=fg,size=26,weight=580,right=false,max=720){
    c.font=weight+" "+size+'px -apple-system, "Segoe UI", system-ui, sans-serif';
    c.fillStyle=color;c.textAlign=right?"right":"left";c.fillText(value,x,y,max);
  }
  rect(0,0,canvas.width,canvas.height,bg);
  text("MOSSLAND    /    PHYSICAL SIMULATION LAB",50,52,pass,22,700);
  text("Go2    /    "+version+"    /    MuJoCo 4.1.0",1550,52,sub,22,520,true);
  text(t("Base height")+"  "+state.baseCm+" cm     ·     "+t("Initial roll")+"  "+signed(state.rollDeg),48,119,fg,42,740,false,1100);
  text(ms(state.ms),1552,119,fg,48,740,true,368);
  panels.forEach(({get},j)=>{
    const x=48+j*764, path=scenes[j],{row}=pair[j],entry=j?state.entry:baseline(state);
    const accent=j?(light?"#603eab":"#c5afff"):pass;
    rect(x,162,740,v+148,panel);
    rect(x,155,740,6,accent);
    text((j?"B":"A")+"    "+t(get("name").textContent),x+21,206,accent,28,740,false,374);
    text(get("outcome").textContent,x+719,206,row.failure?fail:pass,26,670,true,305);
    const w=Math.min(width,height*path.width/path.height);
    rect(x+8,232,width,height,"#0d1e2a");
    panels[j].view.copyFrame(c,x+(740-w)/2,232,w,height);
    text(t("Feet")+"   "+get("support").textContent+"      ·      "+t("Tilt")+"   "+get("tilt").textContent,x+20,v+43,sub,23);
    text(get("body-label").textContent,x+20,v+97,fg,26,660,false,425);
    text(get("distance").textContent,x+719,v+97,accent,30,740,true,274);
    const cut=document.createElement("canvas");
    const {section,extent,color}=sections[j];
    drawCut(cut,section,extent,color,{width,height:136,dpr:1.8});
    c.drawImage(cut,x+8,v+119);
    text(["kp","kd","offset"].map(k=>k+"  "+entry[k].join(" / ")).join("    ·    "),x+20,v+289,sub,20,550,false,694);
  });
  text(t(state.locked?"Same scale in both sections.":"Each section has its own scale."),48,v+366,sub,23,570,false,840);
  text("MJB   "+modelSha256.slice(0,16)+"…",1552,v+366,sub,21,500,true);
  text("mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/",48,v+407,fg,22,550,false,1440);
  const name="go2-"+state.baseCm+"cm-"+state.rollDeg+"deg-"+state.ms+"ms.png";
  canvas.toBlob(blob=>{if(blob)save(name,blob,"image/png");});
}
