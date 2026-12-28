/* Spielstände der Software: mitgelieferte Dateien, geladene Updates und der Wechsel zwischen ihnen.
   Jede Datei liegt unter ihrem SHA-256 im Ordner „dateien“. Ein Update lädt nur, was sich geändert hat, prüft jede Datei
   und gilt erst, wenn alles vollständig da ist. Eingesetzt wird es beim nächsten Laden der Seite. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const HASH=/^[0-9a-f]{64}$/,NAME=/^(?!.*\.\.)[A-Za-z0-9_\-][A-Za-z0-9_\-./]*$/;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const valid=v=>!!v&&Number.isInteger(v.version)&&v.version>0&&!!v.files&&!!v.files['index.html']&&Object.entries(v.files).every(([f,x])=>NAME.test(f)&&Array.isArray(x)&&HASH.test(x[0])&&Number.isInteger(x[1])&&x[1]<1e8);
module.exports=function(o){// {app: Ordner mit dem mitgelieferten Spiel, data: Ordner für Updates, base: Adresse, get: fetch}
 const dir=path.join(o.data,'dateien'),J=n=>path.join(o.data,n+'.json');fs.mkdirSync(dir,{recursive:true});
 const read=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){return null}};
 const write=(f,b)=>{fs.writeFileSync(f+'.neu',b);fs.renameSync(f+'.neu',f)};
 const built=read(path.join(o.app,'version.json'));if(!valid(built))throw new Error('Mitgeliefertes Spiel fehlt');
 const byHash={};for(const[f,x]of Object.entries(built.files))byHash[x[0]]=path.join(o.app,f);
 const where=x=>{if(byHash[x[0]])return byHash[x[0]];const p=path.join(dir,x[0]);try{return fs.statSync(p).size===x[1]?p:null}catch(e){return null}};
 const whole=v=>valid(v)&&Object.values(v.files).every(where);
 const st=Object.assign({bad:0,tries:0},read(J('zustand')));const keep=()=>write(J('zustand'),JSON.stringify(st));
 let cur=built,next=null,busy=null;
 const usable=v=>whole(v)&&v.version>built.version&&v.version!==st.bad;
 const S={
  get current(){return cur},get ready(){return next||cur},
  // called for every load of the page: take the newest complete version; one that failed to start twice is not used again
  begin(){const v=read(J('neu')),g=read(J('gut'));
   if(usable(v)){if(st.tries>=2){st.bad=v.version;st.tries=0;cur=usable(g)?g:built}else{st.tries++;cur=v}}else cur=usable(g)?g:built;
   next=null;keep();return cur},
  // the game reports that it runs
  started(){if(cur!==built&&st.tries){st.tries=0;keep();write(J('gut'),JSON.stringify(cur));S.clean()}},
  clean(){const use=new Set();for(const v of [cur,next,read(J('neu')),read(J('gut'))])if(v&&v.files)for(const x of Object.values(v.files))use.add(x[0]);for(const f of fs.readdirSync(dir))if(!use.has(f))try{fs.rmSync(path.join(dir,f))}catch(e){}},
  file(name){if(name==='version.json')return{data:Buffer.from(JSON.stringify(S.ready))};const x=Object.prototype.hasOwnProperty.call(cur.files,name)&&cur.files[name];const p=x&&where(x);return p?{path:p}:null},
  update(){return busy=busy||(async()=>{try{
    const r=await o.get(o.base+'version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return'nicht erreichbar';
    const v=await r.json();if(!valid(v))return'ungültig';if(v.version<=S.ready.version||v.version===st.bad)return'aktuell';
    const todo=Object.entries(v.files).filter(([,x])=>!where(x));let n=0;
    const one=async()=>{for(let t;(t=todo.shift());){const[f,x]=t;const q=await o.get(o.base+f+'?v='+x[0].slice(0,16));if(!q.ok)throw new Error(f+' '+q.status);const b=Buffer.from(await q.arrayBuffer());if(b.length!==x[1]||sha(b)!==x[0])throw new Error(f+' stimmt noch nicht');write(path.join(dir,x[0]),b);n++}};
    await Promise.all([one(),one(),one(),one()]);
    if(!whole(v))throw new Error('unvollständig');
    write(J('neu'),JSON.stringify(v));st.tries=0;keep();next=v;return'neu '+v.version+' ('+n+' Dateien)'}
   catch(e){return'später: '+e.message}finally{busy=null}})()}};
 return S};
module.exports.valid=valid;
