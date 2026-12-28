/* Legt den fertigen Installer in Stücken nach desktop/setup/, zusammen mit Grösse und Prüfsumme */
const fs=require('fs'),path=require('path'),crypto=require('crypto');const OUT=path.join(__dirname,'setup');
const all=fs.readFileSync(path.join(__dirname,'dist','ATC-Manager-Setup.exe')),PART=20e6,parts=[];if(all.length<9e7)throw new Error('Installer unvollständig: '+all.length);
fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT);
for(let i=0;i<all.length;i+=PART){const n=`setup-${parts.length+1}.bin`;fs.writeFileSync(path.join(OUT,n),all.subarray(i,i+PART));parts.push(n)}
fs.writeFileSync(path.join(OUT,'programm.json'),JSON.stringify({version:require('./package.json').version,size:all.length,parts,sha256:crypto.createHash('sha256').update(all).digest('hex')}));
console.log('Installer',(all.length/1e6).toFixed(0),'MB in',parts.length,'Stücken');
