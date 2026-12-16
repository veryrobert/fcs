// Encrypts the single-file build (dist/index.html) with a password and
// replaces it with a small password page that decrypts it in the browser.
//
//   SITE_PASSWORD=… node scripts/protect.mjs [dist/index.html]
//
// AES-256-GCM, key from PBKDF2-SHA256 (600k iterations, random salt). A wrong
// password fails the GCM check, so nothing of the app can be read without it.
// "Remember me" keeps the derived key (not the password) in localStorage for
// 30 days; a new build has a new salt, so it asks again after each deploy.
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
import { gzipSync } from 'node:zlib';
// FoodCloud mark, shared with the app (src/mark.js).
const MARK_D = readFileSync(new URL('../src/mark.js', import.meta.url), 'utf8').match(/'([^']+)'/)[1];

const file = process.argv[2] || 'dist/index.html';
const password = process.env.SITE_PASSWORD;
if (!password) { console.error('SITE_PASSWORD is not set'); process.exit(1); }

const ITER = 600000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
// Gzip first: smaller download, and the browser un-gzips natively.
const plain = gzipSync(readFileSync(file));
const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
const b64 = (u) => Buffer.from(u).toString('base64');

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>FoodCloud pantry kit</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--blue:#0b4fae;--tint:#e9f0fa;--ink:#13233f;--mute:#5b6b85;--bad:#b42318}
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{background:var(--tint);color:var(--ink);font:16px/1.5 Poppins,system-ui,sans-serif;display:grid;place-items:center;padding:16px}
main{width:100%;max-width:360px;min-width:0}
@media (max-width:400px){form{padding:24px 20px}}
form{width:100%;background:#fff;border-radius:12px;padding:28px 24px;box-shadow:0 1px 3px rgba(19,35,63,.12)}
h1{font-size:22px;font-weight:500;margin:0 0 4px}
p{margin:0 0 20px;color:var(--mute);font-size:15px}
label.f{display:block;font-size:14px;font-weight:500;margin-bottom:6px}
#pw{width:100%;font:inherit;padding:11px 44px 11px 12px;border-radius:8px;border:1.5px solid rgba(11,79,174,.35);background:#fff;color:var(--ink)}
#pw:focus{outline:2px solid var(--blue);outline-offset:1px;border-color:var(--blue)}
.pwb{position:relative}
.eye{position:absolute;top:0;right:0;height:100%;width:44px;display:grid;place-items:center;border:0;background:none;color:var(--mute);cursor:pointer;border-radius:8px}
.eye:hover{color:var(--blue)}
.eye:focus-visible{outline:2px solid var(--blue);outline-offset:-4px}
.eye svg{width:20px;height:20px}
.eye .off,.eye.on .on{display:none}.eye.on .off{display:block}
.rem{display:flex;align-items:center;gap:8px;margin:12px 0 18px;font-size:13px;color:var(--mute);white-space:nowrap}
@media (max-width:340px){.rem{white-space:normal}}
.rem input{width:18px;height:18px;accent-color:var(--blue);margin:0}
#go{width:100%;font:inherit;font-weight:500;padding:12px;border:0;border-radius:8px;background:var(--blue);color:#fff;cursor:pointer}
#go:disabled{opacity:.7;cursor:progress}
.logo{display:flex;align-items:center;justify-content:center;gap:10px;font-weight:700;font-size:20px;color:var(--blue);letter-spacing:-.01em;margin:0 0 20px}
.logo svg{display:block}
.err{color:var(--bad);font-size:14px;margin:8px 0 0;min-height:0}
.err:empty{display:none}
</style>
</head>
<body>
<main>
<div class="logo"><svg width="27" height="24" viewBox="0 0 64 58" aria-hidden="true"><path d="${MARK_D}" fill="currentColor"/></svg>FoodCloud</div>
<form id="f" autocomplete="on">
<h1>Pantry kit builder</h1>
<p>Enter the password to open it.</p>
<input type="text" name="username" value="foodcloud.store" autocomplete="username" hidden>
<label class="f" for="pw">Password</label>
<div class="pwb"><input id="pw" type="password" autocomplete="current-password" required autofocus><button type="button" class="eye" id="eye" aria-label="Show password" aria-pressed="false"><svg class="on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg><svg class="off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg></button></div>
<div class="err" id="err" role="alert"></div>
<label class="rem"><input id="rem" type="checkbox"> Remember me on this device for 30 days</label>
<button id="go">Open</button>
</form>
</main>
<script>
(function(){
var S='${b64(salt)}',IV='${b64(iv)}',D='${b64(data)}',ITER=${ITER},K='fcs-key-'+S.slice(0,8),DAYS=30;
function u(s){var b=atob(s),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
var f=document.getElementById('f'),pw=document.getElementById('pw'),go=document.getElementById('go'),err=document.getElementById('err'),rem=document.getElementById('rem'),eye=document.getElementById('eye');
eye.addEventListener('click',function(){var show=pw.type==='password';pw.type=show?'text':'password';eye.classList.toggle('on',show);eye.setAttribute('aria-pressed',show);eye.setAttribute('aria-label',show?'Hide password':'Show password');pw.focus()});
function store(get,v){try{return get?localStorage.getItem(K):v===null?localStorage.removeItem(K):localStorage.setItem(K,v)}catch(e){return null}}
async function open(key){
  var buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:u(IV)},key,u(D));
  var html=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  document.open();document.write(html);document.close();
}
async function derive(p,extractable){
  var base=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:u(S),iterations:ITER},base,{name:'AES-GCM',length:256},extractable,['decrypt']);
}
if(!window.crypto||!crypto.subtle){err.textContent='This page needs a secure (https) connection. Open https://foodcloud.store instead.';go.disabled=true;return}
var saved=store(true);
if(saved){try{var o=JSON.parse(saved);if(o.exp>Date.now()){crypto.subtle.importKey('raw',u(o.k),'AES-GCM',false,['decrypt']).then(open).catch(function(){store(false,null)})}else store(false,null)}catch(e){store(false,null)}}
f.addEventListener('submit',async function(e){
  e.preventDefault();err.textContent='';go.disabled=true;go.textContent='Opening…';
  try{
    var key=await derive(pw.value,true);
    try{
      if(rem.checked){var raw=new Uint8Array(await crypto.subtle.exportKey('raw',key));var s='';for(var i=0;i<raw.length;i++)s+=String.fromCharCode(raw[i]);store(false,JSON.stringify({k:btoa(s),exp:Date.now()+DAYS*864e5}))}
      await open(key);
    }catch(x){store(false,null);throw x}
  }catch(x){
    err.textContent="That password isn't right. Try again.";go.disabled=false;go.textContent='Open';pw.select();
  }
});
})();
</script>
</body>
</html>
`;
writeFileSync(file, page);
console.log(`Protected ${file}: ${(page.length / 1e6).toFixed(2)} MB`);
