// ATC Manager – English pilot voices (Kokoro, runs on the graphics card, model cached after the first download)
(function(){'use strict';
const V=window.STIMME={status:'aus',progress:0,mb:0,device:'',err:'',onStatus:null};
// the best English voices; UK callsigns get the British ones
const US=['am_michael','af_heart','am_fenrir','af_bella','am_puck','am_eric','af_sarah'],UK=['bm_george','bf_emma','bm_fable','bf_isabella','bm_lewis'],ALL=[...US,...UK];
V.pick=(id,uk)=>{const L=uk?UK:ALL;return L[(id*7)%L.length]};
let dog=0,w=null,n=0,ctx=null,src=null,end=null;const wait=new Map();
const set=(s,x)=>{V.status=s;Object.assign(V,x||{});try{V.onStatus&&V.onStatus()}catch(e){}};
const fail=e=>{clearTimeout(dog);set('fehler',{err:String(e)});for(const f of wait.values())f(null);wait.clear();if(w){w.terminate();w=null}};
V.load=()=>{if(w||V.status==='fehler')return;try{w=new Worker('models/stimme/arbeiter.js',{type:'module'})}catch(e){fail(e.message);return}
 set('lade',{progress:0});w.onerror=e=>fail(e.message||'Worker');
 w.onmessage=({data:d})=>{if(d.t==='lade')set('lade',{progress:d.p,mb:d.mb});else if(d.t==='probe'){clearTimeout(dog);// a graphics card that takes too long for one sentence: use the processor instead
   if(d.dev==='webgpu')dog=setTimeout(()=>{w.terminate();w=null;V.forceWasm=true;V.load()},45000)}
  else if(d.t==='bereit'){clearTimeout(dog);if(d.dev==='webgpu'&&d.rtf>1.5){w.terminate();w=null;V.forceWasm=true;V.load();return}set('bereit',{device:d.dev,rtf:d.rtf})}else if(d.t==='fehler')fail(d.e);else{const f=wait.get(d.id);wait.delete(d.id);f&&f(d.a?d:null)}};w.postMessage({t:'start',wasm:V.forceWasm})};
V.make=(text,voice,speed)=>new Promise(r=>{if(!w)return r(null);const id=++n;wait.set(id,r);w.postMessage({t:'ton',id,text,voice,speed})});
V.play=async d=>{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')await Promise.race([ctx.resume(),new Promise(r=>setTimeout(r,500))]);if(ctx.state!=='running')return false;
 let e=0;for(const x of d.a)e+=x*x;e=Math.sqrt(e/d.a.length)||1;const b=ctx.createBuffer(1,d.a.length,d.rate);b.copyToChannel(d.a,0);const g=ctx.createGain();g.gain.value=Math.min(2.2,.085/e);
 src=ctx.createBufferSource();src.buffer=b;src.connect(g);g.connect(ctx.destination);const s=src;await new Promise(r=>{end=r;s.onended=r;s.start();setTimeout(r,b.duration*1000+1500)});if(src===s)src=null;return true};
V.stop=()=>{try{src&&src.stop()}catch(e){}src=null;end&&end()};
})();
