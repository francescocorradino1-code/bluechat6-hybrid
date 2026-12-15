'use strict';
// Public configuration only. No credentials, BLE code, profile or consent in links.
const EasySetup=(()=>{
 function relayOrigin(s){const u=new URL(s);if(u.protocol!=='https:'||!u.hostname.endsWith('.workers.dev')||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)throw Error('Indirizzo relay non valido: serve l’origine HTTPS workers.dev.');return u.origin;}
 function siteUrl(s){const u=new URL(s);if(u.protocol!=='https:'||!u.hostname.endsWith('.github.io')||u.username||u.password||u.port||u.search||u.hash||!/^\/(?:[A-Za-z0-9._-]+\/?)?$/.test(u.pathname))throw Error('Indirizzo sito non valido: usa la radice HTTPS GitHub Pages, senza parametri.');if(!u.pathname.endsWith('/'))u.pathname+='/';return u.href;}
 function make(site,relay,mode){if(!['remote','gateway'].includes(mode))throw Error('Modalità non valida.');const u=new URL(siteUrl(site));u.searchParams.set('v','050');u.searchParams.set('setup','1');u.searchParams.set('mode',mode);u.searchParams.set('relay',relayOrigin(relay));return u.href;}
 function parse(href){const u=new URL(href),q=u.searchParams;if(q.get('setup')!=='1')return null;for(const k of ['setup','mode','relay'])if(q.getAll(k).length!==1)throw Error('Configurazione incompleta o duplicata.');if(!['remote','gateway'].includes(q.get('mode')))throw Error('Modalità non valida.');return {mode:q.get('mode'),relay:relayOrigin(q.get('relay'))};}
 return Object.freeze({relayOrigin,siteUrl,make,parse});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=EasySetup;
if(typeof document!=='undefined'&&document.getElementById('setupOffer')){
 const panel=document.getElementById('setupOffer'),msg=document.getElementById('setupMessage'),applyButton=document.getElementById('setupApply');
 try{
  const p=EasySetup.parse(window.location.href);
  if(p){panel.hidden=false;msg.textContent='Modalità: '+(p.mode==='remote'?'Partecipante remoto':'iPhone gateway')+' · Relay: '+p.relay+'. Verifica l’indirizzo con il gestore prima di applicare.';
   applyButton.addEventListener('click',()=>{
    if(relay||enabling||busy||sending||device||!$('profileRestore').disabled){msg.textContent='Disattiva la sessione e blocca il profilo prima di applicare una nuova configurazione. Nessun dato modificato.';return;}
    if(!confirm('Applicare questa configurazione pubblica?\n'+p.relay+'\nI token eventualmente digitati verranno svuotati; i profili salvati non saranno modificati.'))return;
    if($('mode').value!==p.mode)resetRemoteView();
    $('mode').value=p.mode;$('url').value=p.relay;
    for(const id of ['token','key','bleCode'])$(id).value='';
    $('consent').checked=false;refresh();applyButton.disabled=true;
    msg.textContent='Configurazione applicata. Sblocca un profilo compatibile oppure inserisci le credenziali ricevute dal gestore e salva il profilo. Nessuna connessione è stata attivata.';
   });
  }
 }catch(e){panel.hidden=false;applyButton.disabled=true;msg.textContent='Configurazione non applicata: '+e.message;}
}
