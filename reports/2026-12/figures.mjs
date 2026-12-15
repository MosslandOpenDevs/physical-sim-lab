import {readFileSync} from "node:fs";
import assert from "node:assert/strict";

export const json = name => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
export const data = json("records.json");
export const edition = json("edition.json");
assert.equal(data.source, edition.commit);
const matrices = json("qr.json");
export const attr = s => String(s).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;");
export const n = x => x.toLocaleString("en-US");
export const colors = ["var(--aFill)", "var(--bFill)"];
export const mapColors = ["#158271","#d7782b","#7798ad","#6453a1","#c8d0d4"];

export function qr(url, label, width) {
  const pattern = matrices[url];
  const size = pattern.length;
  let path = "";
  for (const [y,row] of pattern.entries()) {
    for (const segment of row.matchAll(/1+/g)) {
      const w = segment[0].length;
      path += `M${segment.index} ${y}h${w}v1h-${w}z`;
    }
  }
  return `<a class="qr" style="width:${width}px" aria-label="QR · ${attr(label)}" href="${attr(url)}">
    <svg aria-hidden="true" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">
    <path fill="#102635" d="${path}"/></svg></a>`;
}

export function legend(labels, fills=colors, id="") {
  return `<div class="legend row"${id?' id="'+id+'"':""}>${labels.map((label,i)=>
    `<span><i class="key" style="background:${fills[i]}"></i>${label}</span>`).join("")}</div>`;
}

export function duos(rows, names) {
  return rows.map(([label,x,y,unit])=>`<div class="barRow">
    <div class="barTitle">${label}<span class="fine">${unit}</span></div>
    ${[x,y].map((v,i)=>`<div class="duoBar">
      <span class="meter"><i style="width:${100*v/1024}%"></i></span>
      <b class="${i?"b":"a"}"><span class="screen-reader">${names[i]} </span>${v}</b></div>`).join("")}
    </div>`).join("");
}

export function outageGraph(t) {
  const x = i => 49+36.3*i;
  const y = v => 215-0.226*v;
  const grid = [0,200,400,600,800].map(v=>`<line x1="49" y1="${y(v)}" x2="486" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="3 4"/>
    <text x="38" y="${y(v)+5}" font-size="14" text-anchor="end">${v}</text>`).join("");
  const lines = data.outage.map((arr,j)=>{
    const ink = colors[j];
    const points = arr.map((v,i)=>x(i)+","+y(v)).join(" L");
    return `<path d="M${points}" stroke="${ink}" stroke-width="2.7" fill="none"${j?' stroke-dasharray="7 3"':""}/>`+
      arr.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="4.3" fill="${ink}" stroke="var(--paper)" stroke-width="1.3">
        <title>${i*10} ms · ${v} / 1,024</title></circle>`).join("");
  }).join("");
  const desc = t("Holds at 50 ms for the MLP and transformer, 595 and 524. At 70 ms, 299 and 508. Seed 1731.",
    "시드 1731에서 신호가 50 ms 멎으면 MLP 595회, 트랜스포머 524회가 안착을 유지합니다. 70 ms에서는 각각 299회와 508회입니다.",
    "シード1731のとき、50 msの停止で挿入を維持できた回数はMLPが595回、トランスフォーマーが524回。70 msではそれぞれ299回と508回。");
  return `<div class="plot"><svg role="img" aria-label="${desc}" viewBox="0 0 518 263">
    <rect x="${x(5)-9}" y="18" width="91" height="197" rx="7" fill="var(--rail)" opacity=".75"/>${grid}${lines}
    ${[0,2,4,5,6,7,8,10,12].map(i=>`<text x="${x(i)}" y="237" text-anchor="middle" font-size="14">${i*10}</text>`).join("")}
    <text x="486" y="260" text-anchor="end" font-size="14">${t("Signal freeze (ms)","신호가 멈춘 시간 (ms)","信号の停止時間（ms）")}</text>
    </svg></div>`;
}

export function trial(h,r) {
  return data.poses[65*((80-h)/4)+r+32];
}
export function go2map(t) {
  let blocks = "";
  const tallies = [0,0,0,0,0];
  for (const [index,[a,b]] of data.poses.entries()) {
    const i = Math.floor(index/65), j = index%65;
    const k = a===null?4:b===null?3:a===b?2:a<b?0:1;
    tallies[k]++;
    blocks += `<rect x="${(68+j*14.3).toFixed(1)}" y="${16+i*12}" width="12.7" height="10.6" rx="1" fill="${mapColors[k]}"/>`;
  }
  assert.deepEqual(tallies,[114,628,4,6,28]);
  const xTicks = [-32,-24,-16,-8,0,8,16,24,32].map(d=>
    `<text x="${74.5+(d+32)*14.3}" y="181" font-size="15" text-anchor="middle">${d}°</text>`).join("");
  const yTicks = [80,68,56,44,36].map(h=>
    `<text x="58" y="${26+(80-h)*3}" font-size="15" text-anchor="end">${h} cm</text>`).join("");
  const desc = t("780 Go2 poses. B was faster in 628, A in 114. Four ties. Six recovered only with A. Both failed in 28.",
    "Go2 초기 자세 780개 중 감쇠형이 빠른 경우 628개, 기준형이 빠른 경우 114개, 같은 시각 4개, 기준형만 성공 6개, 모두 실패 28개입니다.",
    "Go2の初期姿勢780通り。Bが速いのは628通り、Aが速いのは114通り。同時が4通り、Aのみ成功が6通り、両方失敗が28通りです。");
  return `<div id="go2map" class="plot"><svg id="poses" viewBox="0 0 1020 189" role="img" aria-label="${desc}">
    ${blocks}${xTicks}${yTicks}<rect id="pc" class="pointer" x="0" y="0" width="16" height="14" rx="2" style="visibility:hidden"/></svg></div>`;
}

export function clockPlot(t, words, url) {
  const x = i => 36+i*47.3, y = 119;
  const title = t("Difference in support counts by time, B minus A", "시점별로 B만 성공한 수에서 A만 성공한 수를 뺀 값",
    "各時点でBだけが成功した回数からAだけが成功した回数を引いた値");
  return `<div class="plot clock"><svg role="group" aria-label="${title}" viewBox="0 0 1020 238">
    <line x1="13" y1="119" x2="1006" y2="119" stroke="var(--grid)"/>
    ${data.timing.map(([ms,a,b],j)=>{
      const d=b-a, k=Math.abs(d)*.96;
      const label=words.leading.replace("{side}",d>0?"B":"A").replace("{n}",Math.abs(d));
      return `<a href="${attr(url("robots/foothold/clocks/?value="+ms+"#effect"))}" aria-description="${ms} ms · ${label}">
        <rect fill="transparent" x="${x(j)-21}" y="5" width="43" height="230"/>
        <rect x="${x(j)-14}" y="${d>0?y-k:y}" width="28" height="${k}" fill="${colors[d>0?1:0]}" rx="2"/>
        <text x="${x(j)}" y="${d>0?y-k-10:y+k+21}" text-anchor="middle" font-size="16" style="font-weight:700;fill:${d>0?'var(--b)':'var(--a)'}">${d>0?'+'+d:d}</text>
        <text x="${x(j)}" y="222" text-anchor="middle" font-size="15" style="fill:${j>=19?'var(--ink)':'var(--mid)'}">${ms}</text></a>`;
    }).join("")}</svg></div>`;
}
