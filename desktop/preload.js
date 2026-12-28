/* Das Spiel erkennt daran, dass es im Windows-Programm läuft, und meldet, wenn es fertig gestartet ist */
const{contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('atcDesktop',{started:()=>ipcRenderer.send('gestartet')});
