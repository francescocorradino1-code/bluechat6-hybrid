'use strict';
// Quick Connect: encrypted local profiles, no relay or BLE changes.
const ProfileVault=(()=>{
 const VERSION=1, ROUNDS=600000, encoder=new TextEncoder();
 const toHex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
 const fromHex=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
 const random=n=>toHex(crypto.getRandomValues(new Uint8Array(n)));
 function validate(p){
  if(!p||!['gateway','remote'].includes(p.mode)||typeof p.url!=='string'||typeof p.token!=='string'||typeof p.key!=='string'||typeof p.name!=='string')throw Error('Profilo non valido.');
  const u=new URL(p.url);if(u.protocol!=='https:'||!u.hostname.endsWith('.workers.dev')||u.username||u.password||u.search||u.hash||u.pathname!=='/'||u.port)throw Error('Indirizzo relay non valido.');
  if(!/^[a-f0-9]{64}$/.test(p.token)||!/^[a-f0-9]{64}$/.test(p.key)||p.token===p.key)throw Error('Token e ROOM_KEY devono essere distinti e avere 64 cifre esadecimali.');
  if(!/^[A-Za-z0-9 _.-]{1,24}$/.test(p.name))throw Error('Nome ASCII da 1 a 24 caratteri.');
  return {mode:p.mode,url:u.origin,token:p.token,key:p.key,name:p.name};
 }
 function checkRecord(r){if(!r||r.v!==VERSION||typeof r.label!=='string'||r.label.length<1||r.label.length>48||typeof r.id!=='string'||!/^[a-f0-9]{32}$/.test(r.id)||typeof r.salt!=='string'||!/^[a-f0-9]{32}$/.test(r.salt)||typeof r.iv!=='string'||!/^[a-f0-9]{24}$/.test(r.iv)||typeof r.cipher!=='string'||!/^(?:[a-f0-9]{2}){16,4096}$/.test(r.cipher))throw Error('Archivio profili non valido.');return r;}
 const aad=r=>encoder.encode(JSON.stringify(['BlueChat6 local profile',VERSION,r.id,r.label]));
 async function derive(password,salt){const base=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:fromHex(salt),iterations:ROUNDS},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
 async function seal(profile,password,label){const p=validate(profile);if(typeof password!=='string'||password.length<12)throw Error('Scegli una password di almeno 12 caratteri, lunga e unica.');label=label.trim();if(!label||label.length>48)throw Error('Inserisci un nome del profilo (max 48 caratteri).');const r={v:VERSION,id:random(16),label,salt:random(16),iv:random(12)};const k=await derive(password,r.salt);r.cipher=toHex(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:fromHex(r.iv),additionalData:aad(r)},k,encoder.encode(JSON.stringify(p)))));return r;}
 async function open(r,password){checkRecord(r);try{const k=await derive(password,r.salt);const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromHex(r.iv),additionalData:aad(r)},k,fromHex(r.cipher));return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain)));}catch(_){throw Error('Password errata o profilo danneggiato.');}}
 return Object.freeze({validate,checkRecord,seal,open});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ProfileVault;
if(typeof document!=='undefined'){
 const STORE='bluechat6-hybrid:profiles:v1';let unlocked=null,working=false,storageOK=false;
 const get=id=>document.getElementById(id);
 function say(s){get('profileStatus').textContent=s;}
 function read(){const raw=localStorage.getItem(STORE);if(!raw)return [];const records=JSON.parse(raw);if(!Array.isArray(records)||records.length>20)throw Error('Archivio profili non valido.');records.forEach(ProfileVault.checkRecord);return records;}
 function store(records){localStorage.setItem(STORE,JSON.stringify(records));}
 function selected(){return read().find(r=>r.id===get('profileList').value);}
 function fillList(id){const select=get('profileList');select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='Nessun profilo selezionato';select.append(blank);for(const r of read()){const opt=document.createElement('option');opt.value=r.id;opt.textContent=r.label;select.append(opt);}select.value=id||'';}
 function allowed(){return !relay&&!enabling&&!busy&&!sending&&!working;}
 function current(){return ProfileVault.validate({mode:get('mode').value,url:get('url').value.trim(),token:get('token').value.trim(),key:get('key').value.trim(),name:get('name').value.trim()});}
 function apply(p){if(relay||enabling||busy||sending)throw Error('Termina prima le operazioni di connessione.');if(device&&get('mode').value!==p.mode)throw Error('Disconnetti prima il Bluetooth per cambiare modalità.');get('mode').value=p.mode;get('url').value=p.url;get('token').value=p.token;get('key').value=p.key;get('name').value=p.name;get('consent').checked=false;refresh();}
 window.refreshProfiles=function(){const can=storageOK&&allowed(),has=!!get('profileList').value;for(const id of ['profileList','profileLabel','profilePassword','profileSave'])get(id).disabled=!can;get('profileUnlock').disabled=!can||!has;get('profileRestore').disabled=!can||!unlocked;get('profileLock').disabled=!allowed();get('profileDelete').disabled=!can||!has;};
 async function run(action){if(!storageOK||!allowed())return;working=true;refreshProfiles();try{await action();}catch(e){say(e.message||'Operazione non riuscita.');}finally{get('profilePassword').value='';working=false;refresh();}}
 get('profileSave').addEventListener('click',()=>run(async()=>{const p=current(),label=get('profileLabel').value.trim(),password=get('profilePassword').value;const records=read();if(records.length>=20)throw Error('Massimo 20 profili. Elimina un profilo non utilizzato.');if(records.some(r=>r.label.toLocaleLowerCase()===label.toLocaleLowerCase()))throw Error('Nome già utilizzato. Scegli un nome diverso o elimina il vecchio profilo.');say('Cifratura in corso…');const r=await ProfileVault.seal(p,password,label);store([...records,r]);unlocked={id:r.id,profile:p};fillList(r.id);say('Profilo salvato cifrato. Rimane sbloccato in questa pagina.');}));
 get('profileUnlock').addEventListener('click',()=>run(async()=>{const r=selected();if(!r)throw Error('Seleziona un profilo.');const password=get('profilePassword').value;if(!password)throw Error('Inserisci la password del profilo.');say('Sblocco in corso…');const p=await ProfileVault.open(r,password);apply(p);unlocked={id:r.id,profile:p};get('profileLabel').value=r.label;say('Profilo sbloccato. Completa il collegamento e autorizza la sessione.');}));
 get('profileRestore').addEventListener('click',()=>run(async()=>{if(!unlocked)return;apply(unlocked.profile);fillList(unlocked.id);say('Parametri ripristinati. Conferma nuovamente il consenso Internet.');}));
 get('profileLock').addEventListener('click',()=>{if(!allowed())return;unlocked=null;for(const id of ['token','key','profilePassword','bleCode'])get(id).value='';get('consent').checked=false;say('Profilo bloccato; credenziali rimosse dalla pagina.');refresh();});
 get('profileDelete').addEventListener('click',()=>run(async()=>{const r=selected();if(!r||!confirm('Eliminare il profilo selezionato da questo dispositivo?'))return;store(read().filter(x=>x.id!==r.id));if(unlocked&&unlocked.id===r.id){unlocked=null;for(const id of ['token','key','bleCode'])get(id).value='';get('consent').checked=false;}fillList('');get('profileLabel').value='';say('Profilo eliminato da questo browser.');}));
 get('profileList').addEventListener('change',()=>{get('profilePassword').value='';refreshProfiles();});
 window.addEventListener('pagehide',()=>{unlocked=null;for(const id of ['token','key','profilePassword','bleCode'])get(id).value='';get('consent').checked=false;});
 try{if(!window.isSecureContext||!crypto.subtle)throw Error('Web Crypto non disponibile. Apri la pagina HTTPS.');const probe=STORE+':probe';localStorage.setItem(probe,'1');localStorage.removeItem(probe);fillList('');storageOK=true;say('Salvataggio locale disponibile. Inserisci i parametri e salva un profilo.');}catch(e){say('Profili non disponibili: '+e.message+' Puoi ancora collegarti manualmente.');}refreshProfiles();
}
