// Source strings are also used in the numerical models and their exported records.
// Translate only the display layer. Keep the original text so switching is reversible.
(() => {
  const root = document.documentElement;
  const messages = window.MossMessages ?? {};
  if (!window.MossMessages) root.lang = "en";
  const sources = new WeakMap();
  const attributes = ["aria-label", "aria-description", "aria-valuetext", "title", "placeholder", "alt"];
  const excluded = "script,style,code,pre,textarea,noscript,[translate=no]";
  const normalize = text => text.replace(/\s+/g, " ").trim();
  function translate(text) {
    if (root.lang === "en" || !/[A-Za-z]/.test(text)) return text;
    const s = normalize(text);
    const result = phrase(s);
    if (result === s) return text;
    return text.slice(0, text.indexOf(text.trim())) + result + text.slice(text.trimEnd().length);
  }

  // Interpolate measurements without rounding or changing the sign or unit.
  function phrase(s) {
    const ko = root.lang === "ko";
    if (Object.hasOwn(messages, s)) return messages[s][ko ? 0 : 1];
    let m;
    if ((m = s.match(/^(.+?)( [|·] Mossland .+| [↗→↓])$/))) return phrase(m[1]) + m[2];
    if ((m = s.match(/^(.+) seated in (\d+) of 303 conditions\..+$/))) {
      return phrase(m[1]) + (ko ? " · 303개 조건 중 "+m[2]+"개에서 안착했습니다. 행은 접촉 시정수, 열은 좌우 오차입니다." :
        " · 303条件中"+m[2]+"条件で挿入完了。行は接触の時定数、列は横ずれです。");
    }
    if ((m = s.match(/^([AB]) (offset|controller|timeMs)$/))) {
      const labels = {offset:"Offset",controller:"Controller",timeMs:"Time constant"};
      return m[1]+" "+phrase(labels[m[2]]);
    }
    if ((m = s.match(/^Offset (.+? mm), slack change (.+? mm)(.*)$/))) {
      return phrase("Offset")+" "+m[1]+(ko?" / 여유 길이 변화 ":" / 余長の変化 ")+m[2]+phrase(m[3]);
    }
    if ((m = s.match(/^(.+), (.+ mm) inserted$/))) return phrase(m[1])+(ko?", 삽입 깊이 ":"、挿入深さ ")+m[2];
    if ((m = s.match(/^Peak time for Level (\d+) · (East|West) · (.*)$/))) {
      return phrase("Level "+m[1])+" "+phrase(m[2])+(ko?" 부하가 가장 큰 시각":" 最大負荷の時刻")+" · "+m[3];
    }
    if ((m = s.match(/^(\d[\d,]* \/ 5) held$/))) return m[1]+(ko?" 유지":" 維持");
    if ((m = s.match(/^(\w+) must contain (three|six) numbers between ([-.\d]+) and ([-.\d]+?)\.?$/))) {
      const count = m[2] === "three" ? 3 : 6;
      return m[1]+(ko?"에 "+m[3]+"~"+m[4]+" 범위의 숫자 "+count+"개를 입력하세요.":
        "には"+m[3]+"〜"+m[4]+"の数値を"+count+"個入力してください。");
    }
    if ((m = s.match(/^Replaying (.+)$/))) return phrase(m[1])+" "+phrase("Replaying");
    if ((m = s.match(/^Evaluating (.+) at (.+ m\/s)…$/))) return phrase(m[1])+" · "+m[2]+(ko?"로 평가 중…":"で評価中…");
    if ((m = s.match(/^Exit cutaway for case (A|B)$/))) return phrase("Case "+m[1])+" "+phrase("Exit cutaway");
    if ((m = s.match(/^([\d:]+) Korea Standard Time$/))) return phrase("Korea Standard Time")+" "+m[1];
    if ((m = s.match(/^([\d.]+) (centimeters|millimeters)$/))) return m[1]+(m[2]==="centimeters"?" cm":" mm");
    if (s.includes(", ") && /(?:wall|backstop)$/.test(s)) return s.split(", ").map(phrase).join(", ");
    if (s.includes(" · ")) return s.split(" · ").map(phrase).join(" · ");
    if (s.includes(" / ")) return s.split(" / ").map(phrase).join(" / ");
    if ((m = s.match(/^([+×●▲◆AB]) (.+)$/))) return m[1]+" "+phrase(m[2]);
    if ((m = s.match(/^([A-Za-z -]+) (3D loading dock|hotel bed|robot coffee counter|3D obstacle lane)$/))) {
      return phrase(m[2])+" · "+phrase(m[1]);
    }
    if ((m = s.match(/^Case (.+) 3D rack cable fixture$/))) return phrase(m[1])+(ko?" 랙 케이블 3D 장면":" ラックケーブルの3D表示");
    if ((m = s.match(/^Case (A|B)$/))) return (ko?"조건 ":"条件")+m[1];
    if ((m = s.match(/^First contact for case (A|B)$/))) return phrase("Case "+m[1])+(ko?" 첫 접촉":" の初回接触");
    if ((m = s.match(/^(.+ m) overhang( room cutaway)?$/))) return (ko?"차양 깊이 ":"庇の出 ")+m[1]+(m[2]?(ko?" 실내 단면":"の室内断面"):"");
    if ((m = s.match(/^([\d.]+%) of glass in direct sun$/))) return (ko?"직사광을 받는 유리 면적 ":"直射日光が当たるガラス面 ")+m[1];
    if ((m = s.match(/^Level (\d+)$/))) return m[1]+(ko?"층":"階");
    if ((m = s.match(/^(.+ m³\/s) → (.+)$/))) return m[1]+" → "+phrase(m[2][0].toUpperCase()+m[2].slice(1));
    if ((m = s.match(/^([\d.]+) seconds?$/))) return m[1]+(ko?"초":"秒");
    if ((m = s.match(/^(.+ mm) (offset|slack change|lateral offset|error)$/))) {
      return phrase({offset:"Offset","slack change":"Slack change","lateral offset":"Lateral offset",error:"Error"}[m[2]])+" "+m[1];
    }
    if ((m = s.match(/^(Initial alignment|Slack change|Shift|Retry|Mean impulse|Mean|P95 peak|Range|Parcel|Speed RMSE|minimum clearance) (.+)$/))) return phrase(m[1])+" "+m[2];
    if ((m = s.match(/^(.+ s) after insertion starts$/))) return (ko?"삽입 시작 후 ":"挿入開始から ")+m[1];
    if ((m = s.match(/^(.+ N) peak$/))) return phrase("Peak")+" "+m[1];
    if ((m = s.match(/^(.+ N·s) total$/))) return (ko?"누적 ":"累積 ")+m[1];
    if ((m = s.match(/^Held from (.+)$/))) return m[1]+(ko?"부터 유지":"から維持");
    if ((m = s.match(/^([\d/]+) held$/))) return m[1]+(ko?"건 유지":"件維持");
    if ((m = s.match(/^([\d/]+) seated$/))) return m[1]+(ko?" 안착":" 挿入完了");
    if ((m = s.match(/^(.+) rows$/))) return m[1]+(ko?"행":"行");
    if ((m = s.match(/^Download (.+\.(?:csv|json|bin|bin\.gz|f32|xml|txt|mjb))$/))) return m[1]+" "+phrase("Download");
    if ((m = s.match(/^(Square|Diamond|Skew) · ((?:Straight|Probe) · Joints(?: \+ wrist)?) · (\d+)$/))) {
      return phrase(m[1])+" · "+phrase(m[2])+" · "+m[3];
    }
    if ((m = s.match(/^seed (\d+)$/))) return phrase("Seed")+" "+m[1];
    if ((m = s.match(/^(kp|kd|offset) (hip|thigh|calf)$/))) return phrase(m[2][0].toUpperCase()+m[2].slice(1))+" "+phrase(m[1]);
    if ((m = s.match(/^(.+) (scale|offset)$/))) return phrase(m[1])+" "+phrase(m[2]);
    if ((m = s.match(/^(?:Fall|Fell) at (.+)$/))) return m[1]+" "+phrase("Fall");
    if ((m = s.match(/^(reference|short|slick|fast): (.+?)( \(worst\))?$/))) {
      const course = {reference:"Reference strip",short:"Short strip",slick:"Slick strip",fast:"Fast approach"};
      return phrase(course[m[1]])+" · "+phrase(m[2])+(m[3]?(ko?" (최저 성적)":"（最低成績）"):"");
    }
    if ((m = s.match(/^(.+ cm) (moved|min height)$/))) return phrase(m[2])+" "+m[1];
    if ((m = s.match(/^(.+) feet at end$/))) return (ko?"마지막에 바닥에 닿은 발 수 ":"終了時の接地 ")+m[1];
    return s;
  }

  function update(node, attr = "") {
    const current = attr ? node.getAttribute(attr) : node.data;
    if (!current || !/[a-zA-Z]/.test(current) && !sources.has(node)) return;
    const record = sources.get(node) || {};
    const previous = record[attr];
    const original = previous?.rendered === current ? previous.original : current;
    const rendered = translate(original);
    if (rendered === current) return;
    record[attr] = {original, rendered};
    sources.set(node, record);
    if (attr) node.setAttribute(attr, rendered);
    else node.data = rendered;
  }
  function scan(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.parentElement && !node.parentElement.closest(excluded)) update(node);
    } else if (node.nodeType === Node.ELEMENT_NODE && !node.matches(excluded)) {
      // Implicit option values must remain the controller/model's canonical key.
      if (node.tagName === "OPTION" && !node.hasAttribute("value")) node.value = node.text;
      for (const attr of attributes) if (node.hasAttribute(attr)) update(node, attr);
      for (const child of node.childNodes) scan(child);
    }
  }
  const observer = new MutationObserver(changes => {
    observer.disconnect();
    for (const change of changes) {
      if (!change.target.isConnected) continue;
      if (change.type === "attributes") {
        if (!change.target.closest(excluded)) update(change.target, change.attributeName);
      } else if (change.type === "characterData") scan(change.target);
      else if (!change.target.closest(excluded)) {
        for (const node of change.addedNodes) if (node.isConnected) scan(node);
      }
    }
    observe();
  });
  function observe() {
    if (root.lang !== "en") observer.observe(root, {
      childList:true, subtree:true, characterData:true, attributeFilter:attributes
    });
  }

  const tools = document.createElement("span");
  tools.className = "preferences";
  tools.translate = false;
  tools.innerHTML = '<select id="lab-language"><option value="en" lang="en">English</option><option value="ko" lang="ko">한국어</option><option value="ja" lang="ja">日本語</option></select>' +
    '<button id="lab-theme" type="button"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
    '<g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/></g>' +
    '<path class="moon" d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/></svg></button>';
  document.querySelector("nav,.header-inner").append(tools);
  const [language, theme] = tools.children;
  function labels() {
    language.value = root.lang;
    // A shared report link must carry the reader's choices even without storage.
    for (const a of document.querySelectorAll("a[data-reports]")) {
      const url = new URL(a.href);
      url.searchParams.set("lang", root.lang);
      url.searchParams.set("theme", root.dataset.theme);
      a.href = url.href;
    }
    language.setAttribute("aria-label", translate("Language"));
    theme.title = translate(root.dataset.theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
    theme.setAttribute("aria-label", theme.title);
  }
  function save(key, value) {
    const url = new URL(location.href);
    let link = url.searchParams.has(key);
    try { localStorage.setItem("moss." + key, value); } catch { link = true; }
    if (link) {
      url.searchParams.set(key, value);
      history.replaceState(history.state, "", url);
    }
    labels();
    window.dispatchEvent(new Event("moss:display"));
  }
  if (!window.MossMessages) language.disabled = true;
  language.onchange = () => {
    root.lang = language.value;
    observer.disconnect();
    scan(root);
    observe();
    save("lang", root.lang);
  };
  theme.onclick = () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    save("theme", root.dataset.theme);
  };
  window.MossI18n = {t:translate};
  // A lost connection must not read as an unsupported browser.
  window.MossFailed = note => {
    const line = document.createElement("span"), text = document.createElement("span");
    line.className = "failed";
    line.append(text);
    text.textContent = "This browser cannot show the 3D views. They need WebGL 2.";
    if (document.createElement("canvas").getContext("webgl2")) {
      text.textContent = "The simulation could not open. Check your connection and try again.";
      const again = document.createElement("button");
      again.type = "button";
      again.textContent = "Try again";
      again.onclick = () => location.reload();
      line.append(again);
    }
    note.replaceChildren(line);
    note.hidden = false;
  };
  // A page script that never arrives cannot report its own failure.
  addEventListener("error", event => {
    const note = document.querySelector("#status,#error,#state");
    if (note && event.target.tagName === "SCRIPT" && event.target.type === "module") window.MossFailed(note);
  }, true);
  labels();
  if (root.lang !== "en") scan(root);
  // The catalog fills its own rows first and then ends the wait itself.
  if (!document.querySelector("main[data-late]")) delete root.dataset.wait;
  observe();
})();
