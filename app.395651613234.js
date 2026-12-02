import {assertVisitorAllowed} from './access-policy.224f9585c0b9.js';
import {startVersionSync,readRestoreState} from './version-sync.89192d3d0dec.js';
const viewport=document.querySelector('#viewport');
const surface=document.querySelector('#surface');
const sheet=document.querySelector('#sheet');
const tools=document.querySelector('#zoom-tools');
const message=document.querySelector('#message');
const messageText=document.querySelector('#message-text');
const retry=document.querySelector('#retry');
const base=new URL('./',import.meta.url);
const adamPath=new URL('Adam',base).pathname;
const adam=location.pathname===adamPath||location.pathname===adamPath+'/';
const build=document.documentElement.dataset.appBuild;
const chinaZones=new Set(['Asia/Shanghai','Asia/Chongqing','Asia/Chungking','Asia/Harbin','Asia/Urumqi','PRC','Etc/GMT-8']);
let zoom=1,metadata;

function profile(){return {timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,languages:[...(navigator.languages?.length?navigator.languages:[navigator.language])].filter(Boolean)};}
function restricted(data){return chinaZones.has(data.timezone)||data.languages.some(value=>/^zh(?:-|$)/i.test(value));}
async function splashComplete(){
  if(document.documentElement.dataset.splashComplete==='true')return;
  await new Promise(resolve=>document.addEventListener('msh:splash-complete',resolve,{once:true}));
}
async function showError(text,canRetry=false){
  await splashComplete();
  viewport.hidden=true;tools.hidden=true;message.hidden=false;messageText.textContent=text;retry.hidden=!canRetry;
}
async function request(url){
  const target=new URL(url);target.searchParams.set('v',build);
  const response=await fetch(target,{credentials:'omit',cache:'no-store'});
  if(!response.ok)throw new Error('unavailable');
  return response;
}
const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){const tile=entry.target;if(!tile.dataset.loaded){tile.dataset.loaded='loading';paint(tile).catch(error=>{
    if(error.message==='restricted')return;
    tile.dataset.loaded='error';const fallback=document.createElement('div');fallback.className='tile-error';
    const button=document.createElement('button');button.type='button';button.textContent='Retry';
    button.addEventListener('click',()=>{fallback.remove();tile.dataset.loaded='loading';paint(tile).catch(()=>{tile.dataset.loaded='error';tile.append(fallback);});});
    fallback.append(button);tile.append(fallback);
  });}}
},{root:viewport,rootMargin:'1400px 700px'});
async function paint(element){
  const index=Number(element.dataset.index),tile=metadata.tiles[index];
  const response=await request(new URL(`tiles/${tile.file}`,base));
  const bitmap=await createImageBitmap(await response.blob());
  const canvas=document.createElement('canvas');canvas.width=tile.pixelWidth;canvas.height=tile.pixelHeight;canvas.setAttribute('aria-hidden','true');
  canvas.getContext('2d',{alpha:false}).drawImage(bitmap,0,0);bitmap.close();element.append(canvas);element.dataset.loaded='yes';
}
function applyZoom(value){
  const next=Math.min(2,Math.max(.25,value));
  if(!metadata)return;
  const x=viewport.scrollLeft/zoom,y=viewport.scrollTop/zoom;
  zoom=next;sheet.style.transform=`scale(${zoom})`;surface.style.width=`${metadata.width*zoom}px`;
  surface.style.height=`${metadata.height*zoom+82}px`;
  document.querySelector('#zoom-reset').textContent=`${Math.round(zoom*100)}%`;
  document.querySelector('#zoom-out').disabled=zoom<=.25;document.querySelector('#zoom-in').disabled=zoom>=2;
  viewport.scrollLeft=x*zoom;viewport.scrollTop=y*zoom;
}
document.querySelector('#zoom-out').addEventListener('click',()=>applyZoom(zoom-.25));
document.querySelector('#zoom-in').addEventListener('click',()=>applyZoom(zoom+.25));
document.querySelector('#zoom-reset').addEventListener('click',()=>applyZoom(1));
for(const name of ['contextmenu','dragstart','selectstart','copy','cut'])document.addEventListener(name,event=>event.preventDefault());
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&['s','p','c','u'].includes(event.key.toLowerCase()))event.preventDefault();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!adam&&restricted(profile())){sheet.replaceChildren();showError('Access unavailable.');}});
retry.addEventListener('click',()=>location.reload());

async function start(){
  await assertVisitorAllowed(profile(),adam);
  metadata=await (await request(new URL('sheet.json',base))).json();
  sheet.style.width=`${metadata.width}px`;sheet.style.height=`${metadata.height}px`;
  for(const [index,tile]of metadata.tiles.entries()){
    const element=document.createElement('div');element.className='tile';element.dataset.index=index;
    element.style.width=`${tile.width}px`;element.style.height=`${tile.height}px`;
    sheet.append(element);observer.observe(element);
  }
  const firstTile=sheet.firstElementChild;
  firstTile.dataset.loaded='loading';
  await paint(firstTile);
  await splashComplete();
  message.hidden=true;viewport.hidden=false;tools.hidden=false;applyZoom(1);
  const restored=readRestoreState(base);
  if(restored){applyZoom(restored.zoom);viewport.scrollLeft=restored.x;viewport.scrollTop=restored.y;}
}
startVersionSync({base,currentBuild:build,captureState:()=>({zoom,x:viewport.scrollLeft,y:viewport.scrollTop})});
start().catch(error=>showError(error.message==='restricted'?'Access unavailable.':'Unable to load the document. Please try again.',error.message!=='restricted'));
