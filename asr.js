// ATC Manager – Whisper speech recognition (runs in the browser, model from Hugging Face, cached after first download)
(function(){
'use strict';
const TJS='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
const MODELS={base:'onnx-community/whisper-base.en',tiny:'onnx-community/whisper-tiny.en',small:'onnx-community/whisper-small.en'};
const W={status:'off',progress:0,device:'',model:'',err:'',onStatus:null,lastMs:0};
let asr=null,loading=null,tf=null,SOP=0,SOT=0,NOTS=0;
function set(st,extra){W.status=st;Object.assign(W,extra||{});try{W.onStatus&&W.onStatus(W)}catch(_){}}

async function pickDevice(){try{if(!navigator.gpu)return'wasm';const ad=await navigator.gpu.requestAdapter();return ad?'webgpu':'wasm'}catch(_){return'wasm'}}
W.load=function(size){size=MODELS[size]?size:'base';if(loading&&W.model===size)return loading;W.model=size;
 loading=(async()=>{set('loading',{progress:0,err:''});
  try{tf=tf||await import(TJS);tf.env.allowLocalModels=false;
   const files={};const prog=p=>{if(p&&p.file&&p.status==='progress'){files[p.file]=[p.loaded||0,p.total||0];let a=0,b=0,u=false;for(const[x,y]of Object.values(files)){a+=x;b+=y;if(!y)u=true}W.mb=a/1e6;W.progress=(!u&&b)?a/b:-1;set('loading')}};
   let dev=await pickDevice();
   const mk=d=>tf.pipeline('automatic-speech-recognition',MODELS[size],{dtype:{encoder_model:'fp32',decoder_model_merged:'q4'},device:d,progress_callback:prog});
   try{asr=await mk(dev)}catch(e){if(dev==='wasm')throw e;dev='wasm';asr=await mk(dev)}
   const tk=asr.tokenizer,id=t=>tk.model.tokens_to_ids.get(t);SOP=id('<|startofprev|>');SOT=id('<|startoftranscript|>');NOTS=id('<|notimestamps|>');
   // warm-up so the first real transmission is fast
   await run(new Float32Array(16000*1.2),'');
   set('ready',{device:dev,progress:1})}
  catch(e){asr=null;loading=null;set('error',{err:String(e&&e.message||e)});throw e}})();
 return loading};

// ---------- microphone with pre-roll ----------
let ctx=null,stream=null,node=null,src=null,ring=[],ringLen=0,rec=null,idleT=0,lvl=0;
const PRE=0.45;// seconds kept before the key press so the first syllable is never cut
async function openMic(){if(stream&&ctx&&ctx.state!=='closed'){if(ctx.state==='suspended')await ctx.resume();return}
 stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
 ctx=new (window.AudioContext||window.webkitAudioContext)();src=ctx.createMediaStreamSource(stream);
 const rate=ctx.sampleRate,ratio=rate/16000;let acc=0,accN=0,pos=0;
 node=ctx.createScriptProcessor(2048,1,1);
 node.onaudioprocess=ev=>{const x=ev.inputBuffer.getChannelData(0);const out=[];let e=0;
  // box-filter downsampling to 16 kHz
  for(let i=0;i<x.length;i++){acc+=x[i];accN++;e+=x[i]*x[i];pos+=1;if(pos>=ratio){pos-=ratio;out.push(acc/accN);acc=0;accN=0}}
  lvl=Math.sqrt(e/x.length);const f=Float32Array.from(out);
  if(rec)rec.push(f);else{ring.push(f);ringLen+=f.length;while(ring.length&&ringLen-ring[0].length>PRE*16000){ringLen-=ring[0].length;ring.shift()}}};
 const mute=ctx.createGain();mute.gain.value=0;src.connect(node);node.connect(mute);mute.connect(ctx.destination)}
function closeMic(){try{node&&node.disconnect();src&&src.disconnect();stream&&stream.getTracks().forEach(t=>t.stop());ctx&&ctx.close()}catch(_){}stream=ctx=node=src=null;ring=[];ringLen=0}
W.level=()=>lvl;
W.start=async function(){clearTimeout(idleT);await openMic();rec=ring.slice();ring=[];ringLen=0};
W.cancel=function(){rec=null};
W.stop=async function(prompt){const chunks=rec||[];rec=null;clearTimeout(idleT);idleT=setTimeout(closeMic,5*60*1000);
 let n=0;for(const c of chunks)n+=c.length;const a=new Float32Array(n);let o=0;for(const c of chunks){a.set(c,o);o+=c.length}
 const t0=performance.now();const text=await transcribe(a,prompt);W.lastMs=Math.round(performance.now()-t0);return text};

// ---------- recognition ----------
function trim(a){// cut leading/trailing silence, keep a little margin; normalise volume
 const F=320;let mx=0;const en=[];for(let i=0;i<a.length;i+=F){let e=0;for(let k=i;k<Math.min(a.length,i+F);k++)e+=a[k]*a[k];e=Math.sqrt(e/F);en.push(e);if(e>mx)mx=e}
 if(mx<0.004)return null;// nothing said
 const th=Math.max(0.0035,mx*0.08);let s=0,e=en.length-1;while(s<en.length&&en[s]<th)s++;while(e>s&&en[e]<th)e--;
 const b=a.slice(Math.max(0,(s-8)*F),Math.min(a.length,(e+12)*F));let pk=0;for(const v of b)pk=Math.max(pk,Math.abs(v));
 if(pk>0&&pk<0.5){const g=Math.min(6,0.7/pk);for(let i=0;i<b.length;i++)b[i]*=g}
 if(b.length<16000*0.35)return null;return b}
async function run(a,prompt){const tk=asr.tokenizer;let pids=[];
 if(prompt){pids=Array.from(tk(' '+prompt.trim(),{add_special_tokens:false}).input_ids.data||[]).map(Number);if(pids.length>200)pids=pids.slice(pids.length-200)}
 const feats=await asr.processor(a);const dec=pids.length?[SOP,...pids,SOT,NOTS]:[SOT,NOTS];
 const o=await asr.model.generate({inputs:feats.input_features,decoder_input_ids:dec,max_new_tokens:96,no_repeat_ngram_size:0});
 const arr=Array.from(o.tolist()[0]).map(Number).slice(dec.length);return tk.decode(arr,{skip_special_tokens:true}).trim()}
let busy=Promise.resolve();
async function transcribe(a,prompt){if(!asr)throw new Error('not ready');const b=trim(a);if(!b)return'';
 const p=busy.then(()=>run(b.length>16000*28?b.slice(0,16000*28):b,prompt));busy=p.catch(()=>{});let t=await p;
 // typical hallucinations on noise / silence
 if(/^(thank you\.?|thanks for watching\.?|you\.?|bye\.?|\.+|\[.*\]|\(.*\))$/i.test(t))t='';
 return t}
W.transcribe=async(a,prompt)=>transcribe(a,prompt);
window.WASR=W;
})();
