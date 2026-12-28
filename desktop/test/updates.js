/* Prüft spiel.js ohne Fenster: Update, Prüfsummen, Rückfall auf die letzte gute Version, neuer Installer.  node test/updates.js */
const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),A=require('assert');const Spiel=require('../spiel.js');
const T=fs.mkdtempSync(path.join(os.tmpdir(),'atc-'));const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const mk=(version,files)=>({version,files:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,[sha(v),Buffer.byteLength(v)]]))});
const bundle=(n,v,files)=>{const d=path.join(T,n);fs.mkdirSync(d);for(const[k,x]of Object.entries(files))fs.writeFileSync(path.join(d,k),x);fs.writeFileSync(path.join(d,'version.json'),JSON.stringify(mk(v,files)));return d};
let live={v:null,files:{}},log=[],online=true;const get=async u=>{if(!online)throw new Error('offline');const f=u.replace('x://','').split('?')[0];log.push(f);if(f==='version.json')return{ok:true,json:async()=>live.v};const b=live.files[f];return b===undefined?{ok:false,status:404}:{ok:true,arrayBuffer:async()=>Buffer.from(b)}};
const app=bundle('a',1,{'index.html':'eins','x.js':'x'}),data=path.join(T,'d');const start=(a=app)=>Spiel({app:a,data,base:'x://',get});const page=g=>{g.begin();const r=g.file('index.html');return fs.readFileSync(r.path,'utf8')};
(async()=>{
 let g=start();A.equal(page(g),'eins');g.started();
 live={files:{'index.html':'zwei','x.js':'x'}};live.v=mk(2,live.files);
 A.match(await g.update(),/^neu 2 \(1 Datei/);A.ok(!log.includes('x.js'),'nur Geändertes laden');
 A.equal(fs.readFileSync(g.file('index.html').path,'utf8'),'eins','laufendes Spiel bleibt');A.equal(JSON.parse(g.file('version.json').data).version,2);
 A.equal(page(g),'zwei');g.started();A.equal(await g.update(),'aktuell');
 online=false;g=start();A.equal(page(g),'zwei','ohne Internet');g.started();A.match(await g.update(),/später/);online=true;
 live.v=mk(3,{'index.html':'drei','x.js':'x'});A.match(await g.update(),/stimmt noch nicht/);A.equal(page(g),'zwei','beschädigt wird nicht benutzt');g.started();
 live.files={'index.html':'kaputt'};live.v=mk(4,live.files);A.match(await g.update(),/^neu 4/);
 for(const e of ['kaputt','kaputt','zwei','zwei']){g=start();A.equal(page(g),e);if(e==='zwei')g.started()}
 A.equal(await g.update(),'aktuell','kaputte Version nicht nochmals');
 live.files={'index.html':'fünf'};live.v=mk(5,live.files);A.match(await g.update(),/^neu 5/);A.equal(page(g),'fünf');g.started();
 g=start(bundle('b',9,{'index.html':'neun'}));A.equal(page(g),'neun','neuer Installer geht vor');
 live.v={version:10,files:{'index.html':[sha('a'),1],'../boese.js':[sha('a'),1]}};A.equal(await g.update(),'ungültig');A.equal(g.file('../main.js'),null);A.equal(g.file('constructor'),null);
 fs.rmSync(T,{recursive:true});console.log('Updates: alles in Ordnung')})().catch(e=>{console.error(e);process.exit(1)});
