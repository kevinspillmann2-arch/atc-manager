// Pilot voices: Kokoro runs in this worker, so the 3D view never waits for it
import{KokoroTTS,env}from'./kokoro.web.js';
env.wasmPaths={mjs:new URL('./ort.js',import.meta.url).href,wasm:new URL('./ort.wasm',import.meta.url).href};
const ID='onnx-community/Kokoro-82M-v1.0-ONNX',TEST='Tower, good morning.';let tts=null;
const good=a=>{let e=0;for(const x of a)e+=x*x;e=Math.sqrt(e/a.length);return a.length>9000&&e>.01&&e<.5};// NaN fails too
const NET=/fetch|network|\(\d{3}\)|occurred while trying to load|Unable to connect|locate file/i,WAIT=[5,15,30,60,120,300];
async function load(force,tries=0){let gpu=false;try{const a=!force&&navigator.gpu&&await navigator.gpu.requestAdapter({powerPreference:'high-performance'});gpu=!!a&&!(a.isFallbackAdapter||a.info&&a.info.isFallbackAdapter)}catch(e){}
 for(const dev of gpu?['webgpu','wasm']:['wasm'])try{
  tts=await KokoroTTS.from_pretrained(ID,{device:dev,dtype:dev==='webgpu'?'fp32':'q8',progress_callback:p=>{if(p.status==='progress'&&/onnx$/.test(p.file||''))postMessage({t:'lade',p:p.total?p.loaded/p.total:0,mb:(p.total||0)/1e6})}});
  postMessage({t:'probe',dev});
  const r=await tts.generate(TEST,{voice:'am_michael'});if(!good(r.audio))throw new Error('Ton fehlerhaft');
  const s=performance.now();const q=await tts.generate(TEST,{voice:'bm_george'});postMessage({t:'bereit',dev,rtf:(performance.now()-s)/1000/(q.audio.length/q.sampling_rate)});return}
 catch(e){tts=null;const m=String(e&&e.message||e);
  if(NET.test(m)){if(tries>=WAIT.length){postMessage({t:'fehler',e:m});return}await new Promise(r=>setTimeout(r,WAIT[tries]*1000));return load(force,tries+1)}// no connection or server busy: the files loaded so far stay cached
  if(dev==='wasm')postMessage({t:'fehler',e:m})}}
let line=Promise.resolve();
onmessage=({data:d})=>{if(d.t==='start'){line=line.then(()=>load(d.wasm));return}
 line=line.then(async()=>{try{const r=await tts.generate(d.text,{voice:d.voice,speed:d.speed});const a=new Float32Array(r.audio);postMessage({t:'ton',id:d.id,a,rate:r.sampling_rate},[a.buffer])}catch(e){postMessage({t:'ton',id:d.id})}})};
