const CHINA_ZONES=new Set(['Asia/Shanghai','Asia/Chongqing','Asia/Chungking','Asia/Harbin','Asia/Urumqi','PRC','Etc/GMT-8']);
export function blockedProfile(profile){return CHINA_ZONES.has(profile.timezone)||profile.languages.some(value=>/^zh(?:[-_]|$)/i.test(value));}
export async function assertVisitorAllowed(profile,bypass=false,fetcher=fetch){
  if(bypass)return;
  if(blockedProfile(profile))throw new Error('restricted');
  const response=await fetcher('https://api.country.is/',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)});
  if(!response.ok)throw new Error('unavailable');
  const result=await response.json();
  if(typeof result.country!=='string'||!/^[A-Z]{2}$/.test(result.country))throw new Error('unavailable');
  if(result.country==='CN')throw new Error('restricted');
}
