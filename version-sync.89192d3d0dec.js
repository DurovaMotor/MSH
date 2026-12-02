export const UPDATE_INTERVAL_MS=60000;
export function validRelease(value){
  return value?.format===1&&/^\d+\.\d+\.\d+$/.test(value.version)&&/^[a-f0-9]{12}$/.test(value.buildId)
    &&/^app\.[a-f0-9]{12}\.js$/.test(value.entry)&&/^style\.[a-f0-9]{12}\.css$/.test(value.style);
}
export async function fetchLatestRelease(base,{fetcher=fetch,now=Date.now}={}){
  const url=new URL('version.json',base);url.searchParams.set('_',String(now()));
  const response=await fetcher(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('Release check failed');
  const value=await response.json();if(!validRelease(value))throw new Error('Invalid release');return value;
}
export function restoreKey(base){return `msh:restore:${new URL(base).pathname}`;}
export function readRestoreState(base,storage=sessionStorage,now=Date.now){
  try{
    const key=restoreKey(base),value=storage.getItem(key);storage.removeItem(key);
    if(!value)return null;
    const state=JSON.parse(value);
    if(!Number.isFinite(state.expires)||state.expires<now()||!Number.isFinite(state.zoom)||state.zoom<.25||state.zoom>2||!Number.isFinite(state.x)||!Number.isFinite(state.y))return null;
    return state;
  }catch{return null;}
}
export function startVersionSync({base,currentBuild,captureState,storage=sessionStorage,navigate=url=>location.replace(url),locationUrl=()=>location.href,fetcher=fetch,lifecycle=document,page=window,pollMs=UPDATE_INTERVAL_MS}){
  let checking=false,updating=false,stopped=false;
  async function check(){
    if(checking||updating||stopped||lifecycle.hidden)return;
    checking=true;
    try{
      const release=await fetchLatestRelease(base,{fetcher});
      if(stopped||release.buildId===currentBuild)return;
      updating=true;
      try{storage.setItem(restoreKey(base),JSON.stringify({...captureState(),expires:Date.now()+15*60*1000}));}catch{}
      const url=new URL(locationUrl());url.searchParams.set('v',release.buildId);
      navigate(url.href);
    }catch{/* Keep the current usable document when offline; the next check retries. */}
    finally{checking=false;}
  }
  const interval=setInterval(check,pollMs);
  const onVisible=()=>{if(!lifecycle.hidden)check();};
  lifecycle.addEventListener('visibilitychange',onVisible);
  for(const event of ['pageshow','focus','online'])page.addEventListener(event,check);
  return {check,stop(){stopped=true;clearInterval(interval);lifecycle.removeEventListener('visibilitychange',onVisible);for(const event of ['pageshow','focus','online'])page.removeEventListener(event,check);}};
}
