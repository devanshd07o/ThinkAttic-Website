/* Optional GIS / FedCM account entry. Official GIS script is hosted by Google and loaded here only.
 * Request contract: Supabase Auth signInWithIdToken REST transport, no SDK bundled.
 * https://supabase.com/docs/guides/auth/social-sign-in/auth-google
 * https://developers.google.com/identity/gsi/web/reference/js-reference
 */
(() => {
'use strict';
const config=window.THINKATTIC_WEB_AUTH||{};
const $=id=>document.getElementById(id);
const card=$('account-card');if(!card)return;
const status=$('account-status'), statusTitle=$('account-status-title'), statusDetail=$('account-status-detail'), statusIcon=$('account-status-icon');
const cardInfo=$('account-card-info'), googleSlot=$('google-slot'), oneTap=$('account-one-tap'), retry=$('account-retry'), signOut=$('account-sign-out'), profile=$('account-profile'), profileName=$('account-profile-name'), profilePhoto=$('account-profile-photo'), initials=$('account-profile-initials');
let service=null, scriptPromise=null, attempt=null, generation=0, busy=false, token=null, expiryTimer=null, destroyed=false;
const show=(node,visible)=>node.hidden=!visible;
const setStatus=(state,title,detail,icon='•')=>{status.dataset.state=state;statusTitle.textContent=title;statusDetail.textContent=detail;statusIcon.textContent=icon};
const decodePayload=value=>{
 const segment=value.split('.')[1];if(!segment||segment.length>16000)throw Error('Invalid token');
 const base64=segment.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(segment.length/4)*4,'=');
 return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64),c=>c.charCodeAt(0))));
};
function publicKeyAllowed(key){
 if(/^sb_publishable_[A-Za-z0-9_-]{16,}$/.test(key))return true;
 if(!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key))return false;
 try{return decodePayload(key).role==='anon'}catch{return false}
}
function validateConfig(){
 if(config.enabled!==true||window.top!==window.self||!window.isSecureContext||window.location.origin!==config.allowedOrigin)return null;
 if(!/^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(config.googleClientId||''))return null;
 if(!publicKeyAllowed(config.publicKey||''))return null;
 try{
  const origin=new URL(config.supabaseOrigin);
  if(origin.protocol!=='https:'||! /^[a-z0-9]{20}\.supabase\.co$/.test(origin.hostname)||origin.port||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)return null;
  return Object.freeze({origin:origin.origin,key:config.publicKey,clientId:config.googleClientId});
 }catch{return null}
}
const active=validateConfig();
function clearProfile(){
 profileName.textContent='';profilePhoto.removeAttribute('src');profilePhoto.hidden=true;initials.hidden=false;initials.textContent='?';profile.hidden=true;
}
function cancelGoogle(){
 try{service?.cancel()}catch{}
}
function turnOffAttempt(){
 generation++;attempt=null;busy=false;cancelGoogle();googleSlot.replaceChildren();show(oneTap,false);
}
function signOutLocally(){
 turnOffAttempt();if(expiryTimer)clearTimeout(expiryTimer);expiryTimer=null;token=null;clearProfile();show(signOut,false);
 try{service?.disableAutoSelect()}catch{}
}
function networkError(){
 signOutLocally();setStatus('error','Could not sign in','Try again using the official Google sign-in controls.','!');cardInfo.textContent='Sign-in could not be completed. Your workspace was not accessed.';show(retry,true);
}
function loadGoogle(){
 if(service)return Promise.resolve(service);
 if(scriptPromise)return scriptPromise;
 scriptPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.referrerPolicy='no-referrer';
  let settled=false;const timeout=setTimeout(()=>finish(false),15000);
  function finish(ok){if(settled)return;settled=true;clearTimeout(timeout);if(ok&&window.google?.accounts?.id){service=window.google.accounts.id;resolve(service)}else{script.remove();scriptPromise=null;reject(Error('Google sign-in unavailable'))}}
  script.onload=()=>finish(true);script.onerror=()=>finish(false);document.head.append(script);
 });
 return scriptPromise;
}
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
async function freshNonce(){
 const raw=hex(crypto.getRandomValues(new Uint8Array(32)));
 const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))));
 return {raw,hash};
}
function credentialValid(value,challenge){
 if(typeof value!=='string'||value.length>20000||! /^[\w-]+\.[\w-]+\.[\w-]+$/.test(value))return false;
 try{
  const claims=decodePayload(value);
  const audiences=Array.isArray(claims.aud)?claims.aud:[claims.aud];
  // Client-side checks reject stale/mismatched challenges; the Auth server alone verifies the actual identity.
  return claims.nonce===challenge.hash&&audiences.includes(active.clientId)&&['accounts.google.com','https://accounts.google.com'].includes(claims.iss)&&Number.isFinite(claims.exp)&&claims.exp*1000>Date.now();
 }catch{return false}
}
function apiUrl(path){return new URL('/auth/v1/'+path,active.origin).href}
async function request(path,options){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{return await fetch(apiUrl(path),{...options,redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal})}finally{clearTimeout(timer)}
}
function setProfile(user){
 const data=user.user_metadata||{};
 const supplied=typeof data.full_name==='string'?data.full_name:typeof data.name==='string'?data.name:'ThinkAttic account';
 const name=supplied.trim().slice(0,100)||'ThinkAttic account';
 profileName.textContent=name;initials.textContent=name.trim().split(/\s+/).slice(0,2).map(n=>n.charAt(0).toUpperCase()).join('')||'?';
 // Only an official Google-hosted HTTPS avatar; the name fallback needs no remote image.
 const photo=typeof data.avatar_url==='string'?data.avatar_url:typeof data.picture==='string'?data.picture:'';
 try{
  const url=new URL(photo);
  if(url.protocol==='https:'&&/^lh[0-9]+\.googleusercontent\.com$/.test(url.hostname)&&!url.username&&!url.password&&!url.port){
   profilePhoto.src=url.href;profilePhoto.hidden=false;initials.hidden=true;
  }
 }catch{}
 show(profile,true);show(signOut,true);
}
profilePhoto.addEventListener('error',()=>{profilePhoto.hidden=true;profilePhoto.removeAttribute('src');initials.hidden=false});
async function acceptCredential(result,challenge){
 if(destroyed||busy||token||attempt!==challenge||challenge.id!==generation)return;
 const credential=result?.credential;
 if(Date.now()-challenge.created>5*60*1000||!credentialValid(credential,challenge)){networkError();return}
 // One use only: consume the challenge before the network request.
 attempt=null;busy=true;cancelGoogle();googleSlot.replaceChildren();show(oneTap,false);show(retry,false);
 setStatus('working','Connecting securely','Checking your Google identity with ThinkAttic.','…');
 const checkGeneration=generation;
 try{
  const response=await request('token?grant_type=id_token',{method:'POST',headers:{'apikey':active.key,'Content-Type':'application/json'},body:JSON.stringify({provider:'google',id_token:credential,nonce:challenge.raw})});
  if(!response.ok)throw Error('Authorization rejected');
  const session=await response.json();
  if(destroyed||checkGeneration!==generation)return;
  if(typeof session.access_token!=='string'||!session.access_token||session.token_type?.toLowerCase()!=='bearer'||typeof session.user?.id!=='string'||!session.user.id)throw Error('Invalid session');
  // Keep only the short-lived access token in this page's memory for logout. Refresh and provider tokens are neither retained nor used.
  token=session.access_token;
  const expires=Number(session.expires_at)*1000||Date.now()+Number(session.expires_in)*1000;
  if(!Number.isFinite(expires)||expires<=Date.now())throw Error('Expired session');
  busy=false;setProfile(session.user);
  setStatus('signed-in','Signed in','Verified account · this page only','✓');
  cardInfo.textContent='You are signed in to your ThinkAttic account. The website profile is read-only and does not open your notes, projects, Vault or team content.';
  expiryTimer=setTimeout(()=>{signOutLocally();setStatus('expired','Session ended','For privacy, sign in again when needed.');cardInfo.textContent='The session ended. Continue browsing or sign in again.';show(retry,true)},Math.min(expires-Date.now(),2147483647));
 }catch{if(!destroyed&&checkGeneration===generation)networkError()}
}
async function prepare(prompt){
 if(!active||busy||token||destroyed)return;
 turnOffAttempt();show(retry,false);setStatus('working','Preparing Google sign-in','Loading Google’s official account controls.','…');
 cardInfo.textContent='The official Google controls let you choose your account. The browser or Google decides where One Tap is displayed.';
 const id=generation;
 try{
  const api=await loadGoogle(), nonce=await freshNonce();
  if(destroyed||id!==generation)return;
  const challenge={...nonce,id,created:Date.now()};attempt=challenge;
  api.initialize({client_id:active.clientId,callback:result=>acceptCredential(result,challenge),nonce:nonce.hash,auto_select:false,button_auto_select:false,ux_mode:'popup',context:'signin',use_fedcm_for_prompt:true,use_fedcm_for_button:true});
  api.renderButton(googleSlot,{type:'standard',theme:'outline',size:'large',shape:'rectangular',text:'signin_with',logo_alignment:'left',width:Math.min(300,Math.max(200,Math.floor(card.clientWidth-55)))});
  show(oneTap,true);setStatus('ready','Choose your account','Use Google’s own sign-in button or One Tap.','○');
  if(prompt)api.prompt();
 }catch{if(!destroyed&&id===generation)networkError()}
}
async function logout(){
 const access=token;signOutLocally();const logoutGeneration=generation;show(retry,true);setStatus('signed-out','Signed out','This page no longer holds account access.','○');cardInfo.textContent='You are signed out. Your installed app sessions and local records are not changed.';
 if(!access)return;
 try{
  const result=await request('logout?scope=local',{method:'POST',headers:{'apikey':active.key,'Authorization':'Bearer '+access}});
  if(!result.ok&&!token&&generation===logoutGeneration&&!destroyed)setStatus('signed-out','Signed out locally','The remote session could not be revoked; this page cleared its access.','○');
 }catch{if(!token&&generation===logoutGeneration&&!destroyed)setStatus('signed-out','Signed out locally','The remote session could not be revoked; this page cleared its access.','○')}
}
oneTap.addEventListener('click',()=>prepare(true));retry.addEventListener('click',()=>prepare(false));signOut.addEventListener('click',logout);
window.addEventListener('pagehide',()=>{destroyed=true;signOutLocally()});
window.addEventListener('pageshow',event=>{if(event.persisted){destroyed=false;setStatus('signed-out','Signed out','Sign in again to access your website profile.','○');show(retry,Boolean(active));cardInfo.textContent='Your account session is not retained when you leave this page.'}});
if(!active){cardInfo.textContent='Website account sign-in is being prepared. You can explore ThinkAttic without an account.';setStatus('unavailable','Sign-in not yet available','The Google and ThinkAttic account configuration is not enabled.','○');return}
prepare(false);
})();