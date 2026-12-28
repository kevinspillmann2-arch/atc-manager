/* Ruft electron-builder unter Linux ohne Wine auf: Den Deinstaller liest es dann selbst aus dem Installer, wie auf dem Mac */
if(process.platform==='linux'){const m=require('app-builder-lib/out/util/macosVersion');if(typeof m.isMacOsCatalina!=='function')throw new Error('electron-builder hat sich geändert, isMacOsCatalina fehlt');m.isMacOsCatalina=()=>true}
const{build,Platform,Arch}=require('electron-builder');
build({targets:Platform.WINDOWS.createTarget('nsis',Arch.x64),publish:'never'}).catch(e=>{console.error(e);process.exit(1)});
