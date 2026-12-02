const base=new URL('./',import.meta.url);
let splash=document.querySelector('#splash');
let splashStarted=false;
function startSplash(){
  if(splashStarted)return;
  splashStarted=true;
  document.documentElement.dataset.splashStarted=String(performance.now());
  document.documentElement.dataset.splashComplete='false';
  setTimeout(()=>splash?.classList.add('closing'),2800);
  setTimeout(()=>{
    if(splash)splash.hidden=true;
    document.documentElement.dataset.splashComplete='true';
    document.documentElement.dataset.splashFinished=String(performance.now());
    document.dispatchEvent(new Event('msh:splash-complete'));
  },3000);
}
if(splash)startSplash();
function validate(release){
  return release?.format===1&&/^\d+\.\d+\.\d+$/.test(release.version)&&/^[a-f0-9]{12}$/.test(release.buildId)
    &&/^app\.[a-f0-9]{12}\.js$/.test(release.entry)&&/^style\.[a-f0-9]{12}\.css$/.test(release.style)
    &&/^durova-logo\.[a-f0-9]{12}\.png$/.test(release.logo);
}
function showFailure(){
  const show=()=>{
    document.querySelector('#message').hidden=false;
    document.querySelector('#message-text').textContent='Unable to load the document. Please try again.';
    const retry=document.querySelector('#retry');retry.hidden=false;retry.onclick=()=>location.reload();
  };
  if(document.documentElement.dataset.splashComplete==='true')show();
  else document.addEventListener('msh:splash-complete',show,{once:true});
}
async function boot(){
  const url=new URL('version.json',base);url.searchParams.set('_',Date.now().toString());
  const response=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error('Release unavailable');
  const release=await response.json();if(!validate(release))throw new Error('Invalid release');
  document.documentElement.dataset.appBuild=release.buildId;
  document.documentElement.dataset.appVersion=release.version;
  let stylesheet=document.querySelector('#app-styles');
  if(!stylesheet){stylesheet=document.createElement('link');stylesheet.id='app-styles';stylesheet.rel='stylesheet';document.head.append(stylesheet);}
  const styleUrl=new URL(release.style,base).href;
  if(stylesheet.href!==styleUrl){
    await new Promise((resolve,reject)=>{stylesheet.addEventListener('load',resolve,{once:true});stylesheet.addEventListener('error',reject,{once:true});stylesheet.href=styleUrl;});
  }
  // Older cached HTML can enter through the original app.js and receive this shell.
  if(!splash){
    splash=document.createElement('section');splash.id='splash';splash.className='splash';splash.setAttribute('role','status');
    splash.setAttribute('aria-label','Durova Genuine Parts. Opening MSH.');
    splash.innerHTML='<div class="splash-grid" aria-hidden="true"></div><div class="splash-content"><p class="splash-kicker">Durova Genuine Parts</p><div class="splash-emblem" aria-hidden="true"><div class="splash-orbit"></div><div class="splash-panel"><img alt="" width="2048" height="2048" draggable="false"></div></div><h1 class="splash-title">MSH</h1><p class="splash-subtitle">Product Catalogue</p><div class="splash-progress" aria-hidden="true"><span></span></div><span class="splash-version"></span></div>';
    document.body.append(splash);startSplash();
  }
  splash.querySelector('img').src=new URL(release.logo,base).href;
  splash.querySelector('.splash-version').textContent=`v${release.version}`;
  let badge=document.querySelector('#site-version');
  if(!badge){const identity=document.createElement('span');identity.className='identity';const brand=document.querySelector('#zoom-tools .brand');brand.replaceWith(identity);identity.append(brand);badge=document.createElement('span');badge.id='site-version';badge.className='version';identity.append(badge);}
  badge.textContent=`v${release.version}`;badge.title=`Version ${release.version}`;
  const script=document.createElement('script');script.type='module';script.src=new URL(release.entry,base).href;
  script.addEventListener('error',showFailure,{once:true});document.head.append(script);
}
boot().catch(()=>{if(!splashStarted){document.documentElement.dataset.splashComplete='true';}showFailure();});
