/* Legt den aktuellen Stand des Spiels und das Symbol für das Programm bereit */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const R=path.join(__dirname,'..'),A=path.join(__dirname,'app');
execFileSync(process.execPath,[path.join(R,'tools','version.js')],{stdio:'inherit'});
fs.rmSync(A,{recursive:true,force:true});
const V=JSON.parse(fs.readFileSync(path.join(R,'version.json'),'utf8'));
for(const f of ['version.json',...Object.keys(V.files)]){fs.mkdirSync(path.dirname(path.join(A,f)),{recursive:true});fs.copyFileSync(path.join(R,f),path.join(A,f))}
fs.mkdirSync(path.join(__dirname,'build'),{recursive:true});fs.copyFileSync(path.join(R,'icon-512.png'),path.join(__dirname,'build','icon.png'));
