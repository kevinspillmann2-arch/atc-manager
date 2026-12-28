/* ATC Manager als Windows-Programm: eigenes Fenster, läuft ohne Internet und holt neue Spielversionen selbst (siehe spiel.js). */
const{app,BrowserWindow,Menu,ipcMain,net,protocol,session,shell}=require('electron');
const fs=require('fs'),path=require('path'),Spiel=require('./spiel.js');
/* Nur für Tests: eigener Datenordner und eigene Update-Adresse, nie im fertigen Programm */
const T=!app.isPackaged&&process.env.ATC_TEST_DIR;if(T)app.setPath('userData',T);
const BASE=(T&&process.env.ATC_TEST_URL)||'https://kevinspillmann2-arch.github.io/atc-manager/';
const HOME='app://atc/index.html',MIME={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',json:'application/json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',glb:'model/gltf-binary',gz:'application/octet-stream'};
let win=null,game=null;
app.setAppUserModelId('ch.atcmanager.zrh');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
function serve(req){const u=new URL(req.url);if(u.host!=='atc')return new Response('',{status:404});
 let f;try{f=decodeURIComponent(u.pathname).slice(1)||'index.html'}catch(e){return new Response('',{status:400})}
 if(f==='index.html')game.begin();
 const x=game.file(f);if(!x)return new Response('',{status:404});
 return new Response(x.data||fs.readFileSync(x.path),{headers:{'content-type':MIME[f.split('.').pop()]||'application/octet-stream','cache-control':'no-store'}})}
const inGame=u=>{try{const x=new URL(u);return x.protocol==='app:'&&x.host==='atc'}catch(e){return false}};
function open(){
 win=new BrowserWindow({width:1500,height:940,minWidth:380,minHeight:500,show:false,backgroundColor:'#0b0f0e',title:'ATC Manager',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false,backgroundThrottling:false}});
 win.once('ready-to-show',()=>{win.maximize();win.show()});
 win.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return{action:'deny'}});
 win.webContents.on('will-navigate',(e,u)=>{if(!inGame(u))e.preventDefault()});
 win.on('closed',()=>{win=null});win.loadURL(HOME)}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
 app.whenReady().then(()=>{
  game=Spiel({app:path.join(__dirname,'app'),data:path.join(app.getPath('userData'),'spiel'),base:BASE,get:(u,o)=>net.fetch(u,o)});
  protocol.handle('app',serve);
  const s=session.defaultSession,ok=p=>p==='media'||p==='fullscreen'||p==='clipboard-sanitized-write';
  s.setPermissionRequestHandler((wc,p,cb,d)=>cb(ok(p)&&inGame(d.requestingUrl||wc.getURL())&&!(d.mediaTypes||[]).includes('video')));
  s.setPermissionCheckHandler((wc,p,origin)=>ok(p)&&/^app:\/\/atc\/?$/.test(origin||''));
  // the speech model comes from Hugging Face, which has to accept the program's own address
  s.webRequest.onHeadersReceived({urls:['https://huggingface.co/*','https://*.huggingface.co/*','https://*.hf.co/*','https://cdn.jsdelivr.net/*']},(d,cb)=>{const h={};for(const[k,v]of Object.entries(d.responseHeaders||{}))if(!/^access-control-allow-origin$/i.test(k))h[k]=v;h['Access-Control-Allow-Origin']=['*'];cb({responseHeaders:h})});
  ipcMain.on('gestartet',e=>{if(e.senderFrame&&inGame(e.senderFrame.url))game.started()});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Ansicht',submenu:[{role:'reload',label:'Neu laden'},{role:'togglefullscreen',label:'Vollbild'},{type:'separator'},{role:'zoomIn',label:'Grösser'},{role:'zoomOut',label:'Kleiner'},{role:'resetZoom',label:'Normale Grösse'}]},{role:'editMenu',label:'Bearbeiten'}]));
  open();
  const up=()=>game.update().then(r=>console.log('Update:',r));setTimeout(up,T?500:4000);setInterval(up,T?5000:6e5)});
 app.on('window-all-closed',()=>app.quit())}
