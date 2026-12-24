// A visitor who comes back from an experiment finds the pressed row where it
// was. Browser Back reads the history entry. The "All experiments" link on an
// experiment page opens a new entry, so the tab also keeps the last press.
const key="moss.place";
const filters=["domain","q","method","list","saved","feature","sample"];
export function pack(at,top,open,search){
  return {at,top:Math.round(top),open,search};
}
export function unpack(value){
  if(!value||typeof value!=="object")return null;
  const {at,top,open,search}=value;
  if(!/^#(picks|cards|open)( \[data-id="[a-z0-9-]+"\])?$/.test(at)||!Number.isFinite(top))return null;
  return {at,top,open:Array.isArray(open)?open.filter(id=>typeof id==="string"):null,
    search:typeof search==="string"?search:""};
}
// Only the return link of another page on this site counts. A link with its own
// filter or list, a reload and a link from elsewhere open as written.
export function returns(url,referrer){
  if(url.hash!=="#catalog"||filters.some(name=>url.searchParams.has(name))||!referrer)return false;
  const from=new URL(referrer);
  return from.origin===url.origin&&from.pathname.replace(/index\.html$/,"")!==url.pathname.replace(/index\.html$/,"");
}
export function reopen(url,search){
  const next=new URL(url),old=new URLSearchParams(search);
  for(const name of filters)if(old.has(name))next.searchParams.set(name,old.get(name));
  next.hash="";
  return next.href;
}
export function press(at,node,open){
  const place=pack(at,node.getBoundingClientRect().top,open,location.search);
  history.replaceState({...history.state,place},"");
  try{sessionStorage.setItem(key,JSON.stringify(place));}catch{/* Back still works */}
}
export function forget(){
  try{sessionStorage.removeItem(key);}catch{/* nothing was kept */}
}
export function arrive(){
  const type=performance.getEntriesByType("navigation")[0]?.type;
  let place=type==="back_forward"?unpack(history.state?.place):null;
  if(!place&&type!=="reload"&&returns(new URL(location.href),document.referrer)){
    try{place=unpack(JSON.parse(sessionStorage.getItem(key)));}catch{/* open at the list */}
    if(place)history.replaceState(history.state,"",reopen(location.href,place.search));
  }
  if(history.state?.place){
    const {place:_,...state}=history.state;
    history.replaceState(state,"");
  }
  forget();
  return place;
}
export function settle(place){
  const node=document.querySelector(place.at);
  if(!node)return;
  history.scrollRestoration="manual";
  let moved=false;
  const align=()=>{
    if(!moved)scrollTo({top:scrollY+node.getBoundingClientRect().top-place.top,behavior:"instant"});
  };
  const stop=()=>{moved=true;};
  for(const type of ["wheel","touchstart","pointerdown","keydown"])addEventListener(type,stop,{once:true,passive:true});
  align();
  node.closest("article")?.setAttribute("data-last","");
  (node.matches("a")?node:node.querySelector("a")).focus({preventScroll:true});
  const finish=()=>{align();history.scrollRestoration="auto";};
  if(document.readyState==="complete")finish();else addEventListener("load",()=>requestAnimationFrame(finish),{once:true});
}
