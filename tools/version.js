/* Schreibt version.json: Versionsnummer, alle Spieldateien mit SHA-256 und Grösse.
   Das Windows-Programm und die Web-App erkennen daran neue Versionen.
   Vor jedem Veröffentlichen aufrufen:  node tools/version.js      nur prüfen:  node tools/version.js --pruefen */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const R=path.join(__dirname,'..'),OUT=path.join(R,'version.json');
const list=[];const add=f=>{const p=path.join(R,f);if(fs.statSync(p).isDirectory())return fs.readdirSync(p).sort().forEach(x=>add(f+'/'+x));list.push(f)};
fs.readdirSync(R).sort().filter(f=>/\.(html|js|json|svg|png)$/.test(f)&&f!=='version.json').forEach(add);add('models');
const files={};for(const f of list){const b=fs.readFileSync(path.join(R,f));files[f]=[crypto.createHash('sha256').update(b).digest('hex'),b.length]}
let old={version:0,files:{}};try{old=JSON.parse(fs.readFileSync(OUT,'utf8'))}catch(e){}
const same=JSON.stringify(old.files)===JSON.stringify(files);
if(process.argv.includes('--pruefen')){console.log(same?'version.json ist aktuell':'version.json ist VERALTET: node tools/version.js');process.exit(same?0:1)}
if(!same)fs.writeFileSync(OUT,JSON.stringify({version:old.version+1,files}));
console.log('Version',same?old.version:old.version+1,list.length,'Dateien',(Object.values(files).reduce((a,b)=>a+b[1],0)/1e6).toFixed(1),'MB');
