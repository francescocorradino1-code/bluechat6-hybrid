'use strict';
// Shared wire protocol. Byte count, not character count.
const Wire=(()=>{
 const LIMIT=1024, HEADER=9, START=0xB1, DATA=0xB2, ACK=0xB3, PROBE=0xB4;
 const get=(a,i)=>new DataView(a.buffer,a.byteOffset,a.byteLength).getUint32(i,true);
 const put=(a,i,v)=>new DataView(a.buffer,a.byteOffset,a.byteLength).setUint32(i,v,true);
 function hash(a){let h=2166136261;for(const b of a)h=Math.imul(h^b,16777619)>>>0;return h;}
 function start(id,b){const a=new Uint8Array(13);a[0]=START;put(a,1,id);put(a,5,b.length);put(a,9,hash(b));return a;}
 function chunk(id,b,offset,size){const n=Math.min(size-HEADER,b.length-offset);const a=new Uint8Array(HEADER+n);a[0]=DATA;put(a,1,id);put(a,5,offset);a.set(b.subarray(offset,offset+n),HEADER);return a;}
 function ack(id){const a=new Uint8Array(5);a[0]=ACK;put(a,1,id);return a;}
 function probe(size){const a=new Uint8Array(size);a[0]=PROBE;put(a,1,size);return a;}
 class Receiver{
  constructor(){this.reset();}reset(){this.a=null;this.offset=0;}
  accept(f){if(f.length<5||f.length>512)throw Error('Frame non valido');if(f[0]===START){if(f.length!==13)throw Error('Header non valido');const n=get(f,5);if(n<1||n>LIMIT)throw Error('Lunghezza non valida');this.a=new Uint8Array(n);this.offset=0;this.id=get(f,1);this.h=get(f,9);this.last=Date.now();return null;}
   if(f[0]!==DATA||f.length<=HEADER||!this.a||Date.now()-this.last>60000||get(f,1)!==this.id||get(f,5)!==this.offset||f.length-HEADER>this.a.length-this.offset){this.reset();throw Error('Frammento mancante o fuori sequenza');}
   this.a.set(f.subarray(HEADER),this.offset);this.offset+=f.length-HEADER;this.last=Date.now();if(this.offset<this.a.length)return null;const a=this.a,id=this.id,h=this.h;this.reset();if(hash(a)!==h)throw Error('Controllo integrità fallito');return {id,text:new TextDecoder('utf-8',{fatal:true}).decode(a)};
  }
 }
 return {LIMIT,HEADER,start,chunk,ack,probe,hash,Receiver};
})();
if(typeof module!=='undefined')module.exports=Wire;
