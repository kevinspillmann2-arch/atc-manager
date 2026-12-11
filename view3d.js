/* ATC Manager – 3D view (three.js r147). Reads the live simulation through the api object. */
(function(){
'use strict';
const D2R=Math.PI/180;
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ad=(a,b)=>((a-b+540)%360)-180;

// ---------- geometry helpers ----------
function colored(geo,hex,mat){const g=geo.index?geo.toNonIndexed():geo;if(mat)g.applyMatrix4(mat);const c=new THREE.Color(hex);const n=g.attributes.position.count;const a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}g.setAttribute('color',new THREE.BufferAttribute(a,3));if(!g.attributes.normal)g.computeVertexNormals();for(const k of Object.keys(g.attributes))if(!['position','normal','color'].includes(k))g.deleteAttribute(k);return g}
function merge(list){let n=0;for(const g of list)n+=g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;
 for(const g of list){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);C.set(g.attributes.color.array,o*3);o+=c}
 const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(P,3));m.setAttribute('normal',new THREE.BufferAttribute(N,3));m.setAttribute('color',new THREE.BufferAttribute(C,3));m.computeBoundingSphere();return m}
const M4=()=>new THREE.Matrix4();
function mat(px,py,pz,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){return M4().compose(new THREE.Vector3(px,py,pz),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(sx,sy,sz))}
function glowTex(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.2,'rgba(255,255,255,.85)');g.addColorStop(.5,'rgba(255,255,255,.25)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);return t}

// ---------- aircraft model ----------
// model frame: x = right wing, y = up (0 = ground), z = aft (nose at -L/2)
function aircraftParts(T,G,col){
 const L=T.L,S=T.S,fw=T.fw,wide=!!T.wide,half=S/2,h=L/2;
 const dih0=(G.rear?3:5.5)*D2R;let Hc=fw+(wide?1.75:1.15);if(!G.rear){let lo=99;for(const[ex,el,ed]of G.eng){const wy=Hc-fw*0.62+Math.sin(dih0)*ex-ed*1.05;lo=Math.min(lo,wy)}const need=wide?0.75:0.5;if(lo<need)Hc+=need-lo}
 const noseL=fw*(wide?2.6:2.4),tcS=h-L*(wide?0.22:0.24);
 const parts={static:[],gearN:[],gearL:[],gearR:[],flapsL:[],flapsR:[],spoilL:[],spoilR:[],info:{}};
 const P=parts.static;
 // fuselage (lathe)
 const prof=[];const steps=40;
 for(let i=0;i<=steps;i++){const z=-h+(i/steps)*L;let r;
  if(z<-h+noseL){const t=(z+h)/noseL;r=fw*Math.sqrt(Math.max(0,1-(1-t)*(1-t)))}
  else if(z>tcS){const t=(z-tcS)/(h-tcS);r=fw*(1-t*0.78)}else r=fw;
  prof.push(new THREE.Vector2(Math.max(r,0.02),z))}
 const fus=new THREE.LatheGeometry(prof,28);fus.rotateX(Math.PI/2);// lathe Y -> Z
 // LatheGeometry builds around Y with height = profile.y; after rotateX(+90) y->z (points height mapped to z)
 const pos=fus.attributes.position;for(let i=0;i<pos.count;i++){const z=pos.getZ(i),y=pos.getY(i);let yy=y*1.04+Hc;if(z>tcS)yy+=(z-tcS)/(h-tcS)*fw*0.55;pos.setY(i,yy)}
 fus.computeVertexNormals();P.push(colored(fus,0xf4f6f8));
 // cockpit windows & cabin window lines
 P.push(colored(new THREE.BoxGeometry(fw*1.15,0.42,0.9),0x1b2833,mat(0,Hc+fw*0.62,-h+fw*1.05,-0.45)));
 for(const s of[-1,1])P.push(colored(new THREE.BoxGeometry(0.05,0.24,(tcS-(-h+noseL))*0.92),0x2a3540,mat(s*fw*1.01,Hc+fw*0.28,(tcS+(-h+noseL))/2)));
 if(T.e===4&&L>70)for(const s of[-1,1])P.push(colored(new THREE.BoxGeometry(0.05,0.24,(tcS-(-h+noseL))*0.8),0x2a3540,mat(s*fw*0.98,Hc+fw*0.72,(tcS+(-h+noseL))/2)));
 // wing
 const le=-h+G.le*L,rc=G.rc,tanS=Math.tan(G.sw*D2R),kink=fw+(half-fw)*(wide?.36:.34);
 const leAt=x=>le+(x-fw)*tanS,tipLE=leAt(half),tipTE=tipLE+G.tc,teRoot=le+rc,teKink=teRoot+(kink-fw)*Math.tan(7*D2R);
 const wingY=Hc-fw*0.62,thick=wide?0.6:0.42,dih=(G.rear?3:5.5)*D2R;
 parts.info={Hc,le,rc,kink,half,tipLE,tipTE,teRoot,teKink,wingY,dih,noseZ:-h,tailZ:h};
 const wingShape=()=>{const s=new THREE.Shape();s.moveTo(fw*0.6,le);s.lineTo(half,tipLE);s.lineTo(half,tipTE);s.lineTo(kink,teKink);s.lineTo(fw*0.6,teRoot);s.lineTo(fw*0.6,le);return s};
 const wg=new THREE.ExtrudeGeometry(wingShape(),{depth:thick,bevelEnabled:false});wg.rotateX(Math.PI/2);wg.translate(0,thick,0);// shape y -> z
 for(const s of[-1,1]){const g=wg.clone();if(s<0){g.scale(-1,1,1);g.index&&g.index.array.reverse&&0}const m=mat(0,wingY,0,0,0,s*dih);P.push(colored(g,0xdde2e7,m));
  // winglet
  if(G.wl!=='raked'&&G.wl!=='curve'){const wl=new THREE.BoxGeometry(0.18,G.wl==='fence'?2.2:2.6,G.tc*0.8);const tip=new THREE.Vector3(s*half,wingY+thick,tipLE+G.tc*0.5).applyMatrix4(mat(0,0,0,0,0,s*dih));P.push(colored(wl,col,mat(tip.x,tip.y+1.1+half*Math.sin(dih)*0,tip.z,0,0,s*-0.22)))}}
 // belly fairing
 P.push(colored(new THREE.SphereGeometry(1,16,10),0xe6eaee,mat(0,wingY+0.2,le+rc*0.5,0,0,0,fw*1.02,fw*0.55,rc*0.62)));
 // horizontal stabiliser
 const hs=G.hs/2,hy=-h+G.hy*L,hsw=Math.tan((wide?34:31)*D2R),hrc=Math.max(2.4,G.hs*.27);
 const finH=S*(L>70&&T.e===4?0.2:wide?0.15:0.17),finRoot=L*0.17,finZ0=h-L*0.235;
 const stabY=G.rear?Hc+fw+finH*0.95:Hc+fw*0.25;
 const hsShape=new THREE.Shape();hsShape.moveTo(0.2,hy);hsShape.lineTo(hs,hy+hs*hsw);hsShape.lineTo(hs,hy+hs*hsw+hrc*0.38);hsShape.lineTo(0.2,hy+hrc);hsShape.lineTo(0.2,hy);
 const hg=new THREE.ExtrudeGeometry(hsShape,{depth:0.3,bevelEnabled:false});hg.rotateX(Math.PI/2);hg.translate(0,0.3,0);
 for(const s of[-1,1]){const g=hg.clone();if(s<0)g.scale(-1,1,1);P.push(colored(g,0xdde2e7,mat(0,stabY,0,0,0,s*5*D2R)))}
 // vertical fin (airline colour)
 const fz0=G.rear?finZ0-L*0.03:finZ0,fsw=Math.tan(40*D2R),ftc=finRoot*0.45;
 const fs=new THREE.Shape();fs.moveTo(fz0,0);fs.lineTo(fz0+finH*fsw,finH);fs.lineTo(fz0+finH*fsw+ftc,finH);fs.lineTo(Math.min(h,fz0+finRoot),0);fs.lineTo(fz0,0);
 const fg=new THREE.ExtrudeGeometry(fs,{depth:0.35,bevelEnabled:false});fg.rotateY(-Math.PI/2);fg.translate(0.175,0,0);
 const finBase=Hc+fw*0.6+(h-tcS>0?0:0);P.push(colored(fg,col,mat(0,finBase+0.2,0)));
 P.push(colored(new THREE.BoxGeometry(0.4,0.6,finRoot*0.5),col,mat(0,finBase+0.1,fz0+finRoot*0.1)));// dorsal
 // engines
 const engs=[];
 for(const[ex,el,ed]of G.eng)for(const s of[-1,1]){let x=s*ex,y,zc;
  if(G.rear){y=Hc+fw*0.45;zc=-h+L*0.74+el/2;x=s*(fw+ed*0.5+0.25)}
  else{const lz=leAt(ex);zc=lz;y=wingY+Math.sin(dih)*(ex)-ed*0.55}
  engs.push([x,y,zc,el,ed]);
  const cyl=new THREE.CylinderGeometry(ed*0.5,ed*0.42,el,22,1,false);cyl.rotateX(Math.PI/2);P.push(colored(cyl,0xc9ced3,mat(x,y,zc)));
  P.push(colored(new THREE.CylinderGeometry(ed*0.51,ed*0.51,el*0.22,22,1,true).rotateX(Math.PI/2),col,mat(x,y,zc-el*0.39)));
  P.push(colored(new THREE.CircleGeometry(ed*0.44,20).rotateY(Math.PI),0x2a3138,mat(x,y,zc-el*0.5-0.02)));
  P.push(colored(new THREE.ConeGeometry(ed*0.2,ed*0.6,14).rotateX(Math.PI/2),0x4a525a,mat(x,y,zc+el*0.5+ed*0.25)));
  if(!G.rear)P.push(colored(new THREE.BoxGeometry(0.35,ed*0.55,el*0.75),0xd4d9de,mat(x,y+ed*0.5,zc+el*0.1)));
  else P.push(colored(new THREE.BoxGeometry(Math.abs(x)-fw+0.2,0.4,el*0.5),0xd4d9de,mat((x+s*fw)/2,y,zc)))}
 parts.info.engs=engs;
 // landing gear (pivots at top)
 const gearTop=Hc-fw*0.75;
 const wheel=(r,w)=>new THREE.CylinderGeometry(r,r,w,16).rotateZ(Math.PI/2);
 const nz=-h+L*(wide?0.09:0.11);
 parts.gearN.push(colored(new THREE.CylinderGeometry(0.11,0.11,gearTop-0.45,8),0x9aa1a8,mat(0,-(gearTop-0.45)/2,0)));
 for(const s of[-1,1])parts.gearN.push(colored(wheel(0.42,0.26),0x1f2326,mat(s*0.22,-(gearTop-0.42),0)));
 parts.info.gearN=[0,gearTop,nz];
 const track=wide?(L>70?6:5.4):3.8,mz=le+rc*0.62;
 const wheels=wide?(L>70&&T.e===2?3:2):1;
 for(const[side,arr]of[[-1,parts.gearL],[1,parts.gearR]]){
  arr.push(colored(new THREE.CylinderGeometry(0.17,0.17,gearTop-0.6,8),0x9aa1a8,mat(0,-(gearTop-0.6)/2,0)));
  const r=wide?0.66:0.58;
  for(let k=0;k<wheels;k++){const zo=wheels===1?0:(k-(wheels-1)/2)*1.45;for(const s of[-1,1])arr.push(colored(wheel(r,0.42),0x1f2326,mat(s*0.42,-(gearTop-r),zo)))}
  if(wheels>1)arr.push(colored(new THREE.BoxGeometry(0.25,0.25,wheels*1.45),0x8a9198,mat(0,-(gearTop-r),0)))}
 parts.info.gearM=[track,gearTop,mz];
 if(T.cat==='F'||T.e===4&&L>70){parts.info.gearM2=[track*0.55,gearTop,mz-2.2]}
 // flaps (hinge at trailing edge), spoilers
 const fc=rc*0.22;
 const flapIn=new THREE.BoxGeometry(kink-fw*0.8,0.14,fc);flapIn.translate((kink-fw*0.8)/2,0,fc/2);
 const outLen=(half-kink)*0.72,teSw=Math.atan2(tipTE-teKink,half-kink);
 const flapOut=new THREE.BoxGeometry(outLen,0.12,fc*0.75);flapOut.translate(outLen/2,0,fc*0.37);
 parts.flap={inGeo:colored(flapIn,0xcfd5da),outGeo:colored(flapOut,0xcfd5da),inAt:[fw*0.8,teRoot-fc*0.6],outAt:[kink,teKink-fc*0.4],teSw};
 const sp=new THREE.BoxGeometry(outLen*0.8,0.08,fc*0.7);sp.translate(outLen*0.4,0,fc*0.35);
 parts.spoil={geo:colored(sp,0xbfc6cc),at:[kink*0.95,teKink-fc*1.3],teSw};
 // light positions
 parts.info.lights={navL:[-half,wingY+half*Math.sin(dih)+thick,tipLE+G.tc*0.4],navR:[half,wingY+half*Math.sin(dih)+thick,tipLE+G.tc*0.4],bcnT:[0,Hc+fw*1.05,le+rc*0.4],bcnB:[0,Hc-fw*1.0,le+rc*0.2],tail:[0,Hc+fw*0.6,h],land:[fw*1.4,wingY+0.2,le+0.5]};
 return parts}

// ---------- the 3D view ----------
window.View3D={create(api,host){
 if(THREE.ColorManagement)THREE.ColorManagement.legacyMode=false;
 const W=()=>host.clientWidth,H=()=>host.clientHeight;
 const renderer=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(W(),H());renderer.outputEncoding=THREE.sRGBEncoding;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const cv=renderer.domElement;cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';host.appendChild(cv);
 const scene=new THREE.Scene();
 const SKY=0xbcd3e8;scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(0xc6d6e4,5000,42000);
 const camera=new THREE.PerspectiveCamera(50,W()/H(),0.5,90000);
 // lights: low December sun from the south-south-west
 scene.add(new THREE.HemisphereLight(0xd8e8ff,0x6f7d52,0.62));
 const sun=new THREE.DirectionalLight(0xfff1dc,1.55);const sunDir=new THREE.Vector3(-Math.sin(200*D2R)*Math.cos(22*D2R),Math.sin(22*D2R),Math.cos(200*D2R)*Math.cos(22*D2R)).normalize();
 // sun azimuth 200° (SSW): direction toward sun in world (x east, z south)
 sunDir.set(Math.sin(200*D2R)*Math.cos(22*D2R),Math.sin(22*D2R),-Math.cos(200*D2R)*Math.cos(22*D2R)).normalize();
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-420;sc.right=420;sc.top=420;sc.bottom=-420;sc.near=10;sc.far=3000;sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.6;
 scene.add(sun);scene.add(sun.target);
 // sky dome gradient
 {const g=new THREE.SphereGeometry(80000,32,16);const c=[];const p=g.attributes.position;const top=new THREE.Color(0x6f9fd6),hor=new THREE.Color(0xd3e1ec);for(let i=0;i<p.count;i++){const y=p.getY(i)/80000;const t=clamp(y*2.2,0,1);const col=hor.clone().lerp(top,t);c.push(col.r,col.g,col.b)}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));m.renderOrder=-1;scene.add(m)}
 const ready={ground:false};
 const glow=glowTex();
 const status=t=>api.status&&api.status(t);

 // ---------- ground ----------
 const [MX,MY,MW,MH]=api.mapBox;
 const outer=new THREE.Mesh(new THREE.PlaneGeometry(160000,160000).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:0x8a9a60}));outer.position.y=-0.3;outer.receiveShadow=true;scene.add(outer);
 // distant hills
 {const segs=96,g=new THREE.BufferGeometry(),pos=[],col=[];const rnd=(i)=>{const x=Math.sin(i*12.9898)*43758.5453;return x-Math.floor(x)};
  for(let i=0;i<segs;i++){const a0=i/segs*Math.PI*2,a1=(i+1)/segs*Math.PI*2;const r0=13000+rnd(i)*5000,r1=13000+rnd(i+1)*5000;const h0=150+rnd(i*3)*420,h1=150+rnd((i+1)*3)*420;
   const p=[[Math.cos(a0)*r0,0,Math.sin(a0)*r0],[Math.cos(a1)*r1,0,Math.sin(a1)*r1],[Math.cos(a1)*(r1+3000),h1,Math.sin(a1)*(r1+3000)],[Math.cos(a0)*(r0+3000),h0,Math.sin(a0)*(r0+3000)],[Math.cos(a1)*(r1+9000),0,Math.sin(a1)*(r1+9000)],[Math.cos(a0)*(r0+9000),0,Math.sin(a0)*(r0+9000)]];
   for(const t of[[0,1,2],[0,2,3],[3,2,4],[3,4,5]])for(const k of t){pos.push(...p[k]);const c=p[k][1]>0?[0.42,0.5,0.4]:[0.52,0.58,0.42];col.push(...c)}}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));m.position.set(MX+MW/2,0,MY+MH/2);scene.add(m)}
 // map texture (2D map without buildings)
 (async()=>{try{status('Karte wird gerendert …');const txt=await fetch(api.svgUrl).then(r=>r.text());const doc=new DOMParser().parseFromString(txt,'image/svg+xml');
  doc.querySelectorAll('g.sh,g.bd,g.fn,g.lts,.jw').forEach(e=>e.remove());doc.querySelectorAll('.twr').forEach(e=>e.parentNode&&e.parentNode.remove());
  const maxT=renderer.capabilities.maxTextureSize;const big=(navigator.deviceMemory||8)>=8&&maxT>=8192;const TH=big?8192:4096,TW=Math.round(TH*MW/MH);
  const svg=doc.documentElement;svg.setAttribute('width',TW);svg.setAttribute('height',TH);
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)],{type:'image/svg+xml'}));
  const img=new Image();img.src=url;await img.decode();const c=document.createElement('canvas');c.width=TW;c.height=TH;const x=c.getContext('2d');x.drawImage(img,0,0,TW,TH);URL.revokeObjectURL(url);
  const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  const g=new THREE.Mesh(new THREE.PlaneGeometry(MW,MH).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:tex}));g.position.set(MX+MW/2,0,MY+MH/2);g.receiveShadow=true;scene.add(g);
  ready.ground=true;status('')}catch(e){console.error(e);status('Karte konnte nicht gerendert werden')}})();

 // ---------- buildings, tower, windsocks, PAPI ----------
 const BCOL={term:[0xc9cdd0,0x8c9eac],glass:[0xb5bec5,0x6f8ba2],office:[0xbfc2c5,0xc9c2b2],ware:[0xd9d5ca,0xc9c1b0],util:[0xc9c4ba,0xb6ae9f],util_red:[0xc45a4f,0xb04d43],park:[0x9c9ea0,0x8b8d8f],hangar_alu:[0xc9cdd1,0xaeb4ba],hangar_beige:[0xdcd6c9,0xcbc2ad],hangar_white:[0xe8eaec,0xd5d8db],hangar_blue:[0x86a0b9,0x6d87a1]};
 const socks=[];const papis=[];
 fetch(api.worldUrl).then(r=>r.json()).then(W3=>{
  const list=[];
  for(const[cat,hgt,f]of W3.b){const s=new THREE.Shape();for(let i=0;i<f.length;i+=2){const x=f[i],y=-f[i+1];if(i===0)s.moveTo(x,y);else s.lineTo(x,y)}
   let g;try{g=new THREE.ExtrudeGeometry(s,{depth:hgt,bevelEnabled:false})}catch(e){continue}g.rotateX(-Math.PI/2);
   const gg=g.toNonIndexed();const n=gg.attributes.position.count,nr=gg.attributes.normal,C=new Float32Array(n*3);const[rc,wc]=BCOL[cat]||BCOL.office;const roof=new THREE.Color(rc),wall=new THREE.Color(wc);
   for(let i=0;i<n;i++){const up=nr.getY(i)>0.5;const y=gg.attributes.position.getY(i);let c=up?roof:wall;if(!up&&(cat==='term'||cat==='glass'||cat==='office')&&y>1.5&&((Math.floor(y/3.4))%1===0)){c=wall}
    C[i*3]=c.r;C[i*3+1]=c.g;C[i*3+2]=c.b}
   gg.setAttribute('color',new THREE.BufferAttribute(C,3));gg.deleteAttribute('uv');list.push(gg)}
  const bm=new THREE.Mesh(merge(list),new THREE.MeshLambertMaterial({vertexColors:true}));bm.castShadow=true;bm.receiveShadow=true;scene.add(bm);
  // control tower (concrete shaft, glass cab)
  const[tx,ty,th]=W3.tower;const tw=new THREE.Group();tw.position.set(tx,0,ty);
  const conc=new THREE.MeshLambertMaterial({color:0xd8d8d2}),glass=new THREE.MeshPhongMaterial({color:0x2c4256,specular:0x9ab8d0,shininess:90,emissive:0x0a1520});
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(3.4,4.2,th-6,16),conc);shaft.position.y=(th-6)/2;
  const base=new THREE.Mesh(new THREE.BoxGeometry(18,8,14),conc);base.position.y=4;
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(7.8,4.5,3,12),conc);floor.position.y=th-6.5;
  const cab=new THREE.Mesh(new THREE.CylinderGeometry(7.6,6.6,5,12),glass);cab.position.y=th-2.5;
  const roof=new THREE.Mesh(new THREE.CylinderGeometry(6,8.2,1.2,12),conc);roof.position.y=th+0.6;
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.15,9,6),new THREE.MeshLambertMaterial({color:0xc03030}));mast.position.set(2,th+5,0);
  for(const m of[shaft,base,floor,cab,roof,mast]){m.castShadow=true;m.receiveShadow=true;tw.add(m)}scene.add(tw);api.tower=[tx,ty,th];
  // windsocks (wind 140° → sock points to 320°)
  for(const[sx,sy]of W3.socks){const g=new THREE.Group();g.position.set(sx,0,sy);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,6,6),new THREE.MeshLambertMaterial({color:0xdedede}));pole.position.y=3;g.add(pole);
   const sock=new THREE.Group();sock.position.y=5.8;const cg=new THREE.CylinderGeometry(0.45,0.2,3.6,12,5,true);cg.rotateZ(-Math.PI/2);cg.translate(1.8,0,0);
   const cc=[];const p=cg.attributes.position;for(let i=0;i<p.count;i++){const band=Math.floor(p.getX(i)/0.72);const c=band%2?[1,1,1]:[1,.38,.08];cc.push(...c)}cg.setAttribute('color',new THREE.Float32BufferAttribute(cc,3));
   sock.add(new THREE.Mesh(cg,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));sock.rotation.y=-(320-90)*D2R;g.add(sock);scene.add(g);socks.push(sock)}
  // PAPI units (4 lights, left of runway)
  for(const[px,py,hdg,ang]of W3.papi){const g=new THREE.Group();g.position.set(px,0,py);g.rotation.y=-hdg*D2R;const lights=[];
   for(let k=0;k<4;k++){const box=new THREE.Mesh(new THREE.BoxGeometry(1.6,0.8,1),new THREE.MeshLambertMaterial({color:0x5a5f63}));box.position.set(-(k-1.5)*9,0.4,0);g.add(box);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));sp.position.set(-(k-1.5)*9,0.7,-0.6);sp.scale.set(3.2,3.2,1);g.add(sp);lights.push(sp)}
   scene.add(g);papis.push({g,lights,ang,x:px,y:py,hdg})}
  status('')}).catch(e=>console.error(e));

 // ---------- runway, approach and taxiway lights ----------
 const lightPts=[],lightCol=[];const add=(x,y,c,h=0.35)=>{lightPts.push(x,h,y);const cc=new THREE.Color(c);lightCol.push(cc.r,cc.g,cc.b)};
 const rabbit=[];
 {const done=new Set();for(const r of Object.values(api.RW)){
  const o=api.RW[r.pair.split('/').find(n=>n!==r.n)];const w=r.w/2+1.5,nx=-r.dy,ny=r.dx;
  if(!done.has(r.pair)){done.add(r.pair);
   for(let s=0;s<=r.L;s+=60)for(const k of[-1,1])add(r.end[0]+r.dx*s+nx*k*w,r.end[1]+r.dy*s+ny*k*w,0xfff4d6);
   for(let s=r.disp+15;s<=r.L-o.disp-15;s+=15)add(r.end[0]+r.dx*s,r.end[1]+r.dy*s,(r.L-o.disp-s<300&&Math.floor(s/15)%2)?0xff4040:0xfff8e8,0.15)}
  // threshold (green) and runway end (red, seen from this direction)
  for(let k=-r.w/2;k<=r.w/2;k+=3)add(r.thr[0]+nx*k,r.thr[1]+ny*k,0x40ff70,0.2);
  const ex=r.end[0]+r.dx*r.L,ey=r.end[1]+r.dy*r.L;for(let k=-r.w/2;k<=r.w/2;k+=4)add(ex+nx*k,ey+ny*k,0xff3030,0.2);
  // touchdown zone lights
  for(let s=r.disp+60;s<r.disp+900;s+=60)for(const k of[-1,1])for(const j of[0,1.5,3])add(r.end[0]+r.dx*s+nx*k*(11+j),r.end[1]+r.dy*s+ny*k*(11+j),0xffffff,0.15);
  // approach lighting system (900 m, crossbar at 300 m) + sequenced flashers
  for(let s=30;s<=900;s+=30){const ax=r.thr[0]-r.dx*s,ay=r.thr[1]-r.dy*s;for(const k of[-2,-1,0,1,2])add(ax+nx*k*1.2,ay+ny*k*1.2,0xfff4d6,1.5+s*0.004);
   if(s===300)for(let k=-15;k<=15;k+=1.5)add(ax+nx*k,ay+ny*k,0xfff4d6,1.6);
   if(s>=330&&s%60===0)rabbit.push([ax,ay,1.8+s*0.004,s])}}
  // taxiway centreline lights (green) along the taxi network
  for(const e of api.Ed){if(e.rw)continue;const a=api.Nn[e.a],b=api.Nn[e.b],L=e.len;for(let s=0;s<L;s+=30){const t=s/L;add(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,0x2bff6a,0.1)}}}
 const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lightPts,3));lg.setAttribute('color',new THREE.Float32BufferAttribute(lightCol,3));
 const lmat=new THREE.PointsMaterial({size:3,opacity:0.75,sizeAttenuation:false,map:glow,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:true});
 scene.add(new THREE.Points(lg,lmat));
 const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(rabbit.flatMap(r=>[r[0],r[2],r[1]]),3));const rcol=new Float32Array(rabbit.length*3);rg.setAttribute('color',new THREE.BufferAttribute(rcol,3));
 const rpts=new THREE.Points(rg,new THREE.PointsMaterial({size:11,sizeAttenuation:false,map:glow,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(rpts);

 // ---------- jet bridges ----------
 const bmat=new THREE.MeshLambertMaterial({color:0xb9bec3}),bdark=new THREE.MeshLambertMaterial({color:0x6e757c}),bglass=new THREE.MeshLambertMaterial({color:0x8fa3b3});
 const B3=[];const unitBox=new THREE.BoxGeometry(1,1,1),unitCyl=new THREE.CylinderGeometry(1,1,1,14);
 function buildBridge(b){const g=new THREE.Group();const segs=[];for(let i=0;i<b.pts.length-1;i++){const m=new THREE.Mesh(unitBox,i===b.pts.length-2?bmat:bmat);m.castShadow=true;g.add(m);segs.push(m)}
  const rots=[];for(let i=1;i<b.pts.length-1;i++){const m=new THREE.Mesh(unitCyl,bdark);m.scale.set(2.3,4.2,2.3);m.position.set(b.pts[i][0],2.1,b.pts[i][1]);m.castShadow=true;g.add(m);rots.push(m)}
  const cab=new THREE.Mesh(unitBox,bglass);cab.castShadow=true;g.add(cab);const leg=new THREE.Mesh(unitCyl,bdark);g.add(leg);
  scene.add(g);return{b,g,segs,cab,leg,last:-1}}
 function updBridge(o){const b=o.b;const e=b.ext&&b.cur>0?[b.retr[0]+(b.ext[0]-b.retr[0])*b.cur,b.retr[1]+(b.ext[1]-b.retr[1])*b.cur]:b.retr;const key=e[0].toFixed(2)+e[1].toFixed(2);if(key===o.last)return;o.last=key;
  const pts=b.pts.slice(0,-1).concat([e]);const hEnd=b.user&&b.user.T.wide?5.4:3.9;
  for(let i=0;i<pts.length-1;i++){const a=pts[i],c=pts[i+1],dx=c[0]-a[0],dy=c[1]-a[1],L=Math.hypot(dx,dy);const h0=i===0?5.2:4.4,h1=i===pts.length-2?hEnd:4.4;const m=o.segs[i];
   m.scale.set(2.9,3,L+0.4);m.position.set((a[0]+c[0])/2,(h0+h1)/2+1.4,(a[1]+c[1])/2);m.rotation.set(0,0,0);m.rotation.y=Math.atan2(dx,dy);m.rotation.x=-Math.atan2(h1-h0,L)}
  const P=pts.at(-2);o.cab.scale.set(3.6,3.2,3.2);o.cab.position.set(e[0],hEnd+1.4,e[1]);o.cab.rotation.y=Math.atan2(e[0]-P[0],e[1]-P[1]);
  o.leg.scale.set(0.35,hEnd,0.35);o.leg.position.set(e[0]-(e[0]-P[0])*0.15,hEnd/2,e[1]-(e[1]-P[1])*0.15)}
 for(const b of api.BRS())B3.push(buildBridge(b));

 // ---------- aircraft ----------
 const acMat=new THREE.MeshPhongMaterial({vertexColors:true,shininess:55,specular:0x555555,side:THREE.DoubleSide});
 const CACHE={};
 function staticGeo(type,col,withGear){const k=type+col+(withGear?'g':'');if(CACHE[k])return CACHE[k];const T=api.TYPES[type],G=api.GEO[type]||api.GEO.A320;const p=aircraftParts(T,G,col);
  const list=p.static.slice();if(withGear){const[,gt,nz]=p.info.gearN;for(const g of p.gearN){const c=g.clone();c.applyMatrix4(mat(0,gt,nz));list.push(c)}const[tr,gt2,mz]=p.info.gearM;for(const[s,arr]of[[-1,p.gearL],[1,p.gearR]])for(const g of arr){const c=g.clone();c.applyMatrix4(mat(s*tr,gt2,mz));list.push(c)}
}
  const g=merge(list);CACHE[k]={geo:g,parts:p};return CACHE[k]}
 const AC3=new Map();
 function makeSprite(color,size){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.scale.set(size,size,1);return s}
 function build3(a){const col=new THREE.Color(a.al.col).getHex();const sg=staticGeo(a.type,col,!a.act);const p=sg.parts,I=p.info;
  const root=new THREE.Group(),pitch=new THREE.Group(),body=new THREE.Group();root.add(pitch);pitch.add(body);
  const pivotZ=I.gearM[2];pitch.position.z=0;body.position.z=0;
  const mesh=new THREE.Mesh(sg.geo,acMat);mesh.castShadow=true;mesh.receiveShadow=true;body.add(mesh);
  const o={a,root,pitch,body,mesh,detailed:false,I,st:{gear:1,flap:0,spoil:0,pitch:0,bank:0}};
  if(a.act)addDetail(o,p,col);
  scene.add(root);AC3.set(a,o);return o}
 function addDetail(o,p,col){const I=p.info;o.detailed=true;const mk=(geos)=>{const g=new THREE.Group();const m=new THREE.Mesh(merge(geos),acMat);m.castShadow=true;g.add(m);return g};
  o.gN=mk(p.gearN);o.gN.position.set(0,I.gearN[1],I.gearN[2]);o.body.add(o.gN);
  o.gL=mk(p.gearL);o.gL.position.set(-I.gearM[0],I.gearM[1],I.gearM[2]);o.body.add(o.gL);
  o.gR=mk(p.gearR);o.gR.position.set(I.gearM[0],I.gearM[1],I.gearM[2]);o.body.add(o.gR);
  // flaps and spoilers (hinged)
  o.flaps=[];o.spoils=[];const fl=p.flap,sp=p.spoil;
  for(const s of[-1,1]){
   const gi=new THREE.Group();gi.position.set(s*fl.inAt[0],I.wingY+0.05,fl.inAt[1]);const mi=new THREE.Mesh(fl.inGeo,acMat);if(s<0)mi.scale.x=-1;gi.add(mi);gi.rotation.z=s*I.dih;o.body.add(gi);
   const go=new THREE.Group();go.position.set(s*fl.outAt[0],I.wingY+0.05+Math.sin(I.dih)*fl.outAt[0],fl.outAt[1]);go.rotation.y=-s*fl.teSw;go.rotation.z=s*I.dih;const ho=new THREE.Group();go.add(ho);const mo=new THREE.Mesh(fl.outGeo,acMat);if(s<0)mo.scale.x=-1;ho.add(mo);o.body.add(go);
   o.flaps.push(gi,ho);
   const gs=new THREE.Group();gs.position.set(s*sp.at[0],I.wingY+0.5+Math.sin(I.dih)*sp.at[0],sp.at[1]);gs.rotation.y=-s*sp.teSw;gs.rotation.z=s*I.dih;const hs=new THREE.Group();gs.add(hs);const ms=new THREE.Mesh(sp.geo,acMat);if(s<0)ms.scale.x=-1;hs.add(ms);o.body.add(gs);o.spoils.push(hs)}
  // lights
  const Lp=I.lights;o.L={navL:makeSprite(0xff2020,3),navR:makeSprite(0x20ff50,3),bcnT:makeSprite(0xff2020,4),bcnB:makeSprite(0xff2020,4),strL:makeSprite(0xffffff,7),strR:makeSprite(0xffffff,7),strT:makeSprite(0xffffff,5),landL:makeSprite(0xfff6e0,3.5),landR:makeSprite(0xfff6e0,3.5)};
  const put=(s,p)=>{s.position.set(p[0],p[1],p[2]);o.body.add(s)};put(o.L.navL,Lp.navL);put(o.L.navR,Lp.navR);put(o.L.bcnT,Lp.bcnT);put(o.L.bcnB,Lp.bcnB);put(o.L.strL,Lp.navL);put(o.L.strR,Lp.navR);put(o.L.strT,Lp.tail);put(o.L.landL,[-Lp.land[0],Lp.land[1],Lp.land[2]]);put(o.L.landR,Lp.land)}
 function upgrade(o){// parked -> active: rebuild with movable parts
  scene.remove(o.root);AC3.delete(o.a);return build3(o.a)}
 // tug + ground vehicles
 const tugMat=new THREE.MeshLambertMaterial({color:0xf2c20f}),tugDark=new THREE.MeshLambertMaterial({color:0x2a3138});
 function makeTug(){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.3,5.6),tugMat);b.position.y=0.9;const c=new THREE.Mesh(new THREE.BoxGeometry(1.4,0.9,1.4),tugDark);c.position.set(0.5,1.9,1.4);const bar=new THREE.Mesh(new THREE.BoxGeometry(0.15,0.15,4),tugDark);bar.position.set(0,0.6,-4.6);for(const m of[b,c,bar]){m.castShadow=true;g.add(m)}scene.add(g);return g}
 const gseMat=new THREE.MeshLambertMaterial({vertexColors:true});
 function buildGSE3(o){const a=o.a,I=o.I,T=a.T,fw=T.fw,G=api.GEO[a.type]||api.GEO.A320,L=[];const box=(x,y,z,w,h,l,c,ry=0,rx=0)=>L.push(colored(new THREE.BoxGeometry(w,h,l),c,mat(x,y,z,rx,ry,0)));
  const r1=a.M.doors.R1[1],cf=a.M.doors.cargoF[1],ca=a.M.doors.cargoA[1];
  if(!G.rear){box(fw+4.4,1.3,r1,7,1.3,2.6,0x2d5aa0,0);box(fw+3.6,I.Hc+0.2,r1,5.6,2.6,2.6,0xf1f2f2,0)}
  box(fw+3.2,1.4,cf,1.6,0.4,7.2,0x3d4247,62*D2R,0.32);box(fw+3.2,(T.wide?ca:ca),ca,1.6,0.4,7,0x3d4247,62*D2R,0.32);
  for(let k=0;k<4;k++)box(fw+9.5,0.9,cf+1+k*3.4,1.8,k?1.6:1.4,2.8,k?0x8f979e:0xf2c20f);
  const ex=(G.eng[0]||[5])[0];box(ex+4.6,1.5,I.le+I.rc*0.55,2.5,2.4,T.wide?11:8.5,0xf1f2f2);box(ex+4.6,1.2,I.le+I.rc*0.55-(T.wide?6.6:5.4),2.4,1.8,2.2,0xc8312a);
  box(fw*0.4+2.2,0.8,-T.L/2+4.5,1.4,1.2,2.3,0xf2c20f);
  const g=new THREE.Mesh(merge(L),gseMat);g.castShadow=true;o.body.add(g);o.gse=g}
 function updAircraft(dt,t){const seen=new Set();
  for(const a of api.AC()){seen.add(a);let o=AC3.get(a);if(!o)o=build3(a);else if(a.act&&!o.detailed)o=upgrade(o);
   const S=o.st,T=a.T,st=a.st,FT=api.FT;
   // targets
   const air=a.alt>3;let gearT=1,flapT=0,spoilT=0,pitchT=0;
   if(st==='final'){gearT=a.alt<2100?1:0;flapT=a.d>8*1852?10:a.d>5*1852?20:35;pitchT=a.alt<40&&a.d<200?5:2.5}
   else if(st==='rollout'){flapT=35;spoilT=a.v>12?1:0.2;pitchT=Math.max(0,4-(api.simT()-(a.tdT||0))*1.5)}
   else if(st==='roll'){flapT=a.T.wide?15:10;pitchT=a.v>=a.T.vr*0.5144?Math.min(10,(a.v-a.T.vr*0.5144)*1.8):0}
   else if(st==='climb'){flapT=a.alt<1200?(a.T.wide?15:10):a.alt<2500?5:0;gearT=a.alt>60?0:1;pitchT=a.alt<1500?11:8}
   else if(st==='ga'){flapT=a.alt<1500?20:10;gearT=a.alt>150?0:1;pitchT=12}
   else if(a.kind==='dep'&&['taxi','holdDep','lineup','lined','stopped','holdCross','holdTwy'].includes(st))flapT=a.T.wide?15:10;
   if(!a.act){gearT=1;flapT=0}
   const k=Math.min(1,dt/8),kf=Math.min(1,dt/6);S.gear+=clamp(gearT-S.gear,-dt/9,dt/9);S.flap+=clamp(flapT-S.flap,-dt*4,dt*4);S.spoil+=clamp(spoilT-S.spoil,-dt*1.2,dt*2.5);S.pitch+=clamp(pitchT-S.pitch,-dt*2.2,dt*2.2);
   const turn=o.lastH==null?0:ad(a.h,o.lastH)/Math.max(dt,1e-3);o.lastH=a.h;S.bank=lerp(S.bank,air?clamp(-turn*3,-25,25):0,Math.min(1,dt*1.5));
   // place
   const alt=a.alt*0.3048;o.root.position.set(a.x,alt,a.y);o.root.rotation.set(0,-a.h*D2R,0);
   const pz=o.I.gearM[2];o.pitch.position.set(0,0,pz);o.body.position.set(0,0,-pz);o.pitch.rotation.set(S.pitch*D2R,0,S.bank*D2R,'YXZ');
   if(o.detailed){const g=S.gear;o.gN.rotation.x=-(1-g)*Math.PI/2;o.gL.rotation.z=(1-g)*Math.PI/2;o.gR.rotation.z=-(1-g)*Math.PI/2;o.gN.visible=o.gL.visible=o.gR.visible=g>0.02;
    for(const f of o.flaps)f.rotation.x=S.flap*D2R;for(const s of o.spoils)s.rotation.x=-S.spoil*45*D2R;
    const on=a.act&&st!=='parked'&&st!=='atStand';const L=o.L,tt=t+a.id*0.37;
    L.navL.visible=L.navR.visible=on;L.bcnT.visible=L.bcnB.visible=on&&(tt%1)<0.12;
    const ts=tt%1.3,strobe=on&&['roll','climb','final','rollout','ga','lined'].includes(st)&&(ts<0.05||(ts>0.14&&ts<0.19));L.strL.visible=L.strR.visible=L.strT.visible=strobe;
    L.landL.visible=L.landR.visible=on&&['final','rollout','roll','climb','ga','lined'].includes(st)&&a.alt<3000}
   // tug
   const tugOn=st==='pushwait'||st==='push'||(a.tugOff&&api.simT()-a.tugOff<14);
   if(tugOn){if(!o.tug)o.tug=makeTug();const hr=a.h*D2R,fx=Math.sin(hr),fy=-Math.cos(hr);let d=T.L/2+4.6,side=0,op=1;
    if(st==='pushwait')d+=clamp((a.pushT-api.simT())/10,0,1)*40;
    if(st!=='push'&&st!=='pushwait'){const k2=(api.simT()-a.tugOff)/14;d+=k2*10;side=k2*30}
    o.tug.position.set(a.x+fx*d+(-fy)*side,0,a.y+fy*d+fx*side);o.tug.rotation.y=-a.h*D2R+(side?0.6:0)}
   else if(o.tug){scene.remove(o.tug);o.tug=null}
   // ground vehicles at the stand
   const gv=(a.gseO||0)>0.5&&!a.act||st==='atStand';if(gv&&!o.gse&&a.M)buildGSE3(o);if(o.gse)o.gse.visible=gv}
  for(const[a,o]of AC3)if(!seen.has(a)){scene.remove(o.root);if(o.tug)scene.remove(o.tug);AC3.delete(a)}}

 // ---------- selection ring & labels ----------
 const ring=new THREE.Mesh(new THREE.RingGeometry(1,1.12,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x33e6ff,transparent:true,opacity:0.55,depthWrite:false}));scene.add(ring);
 const labels=document.createElement('div');labels.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';host.appendChild(labels);const LBL=new Map();
 function updLabels(){const v=new THREE.Vector3();const seen=new Set();
  for(const a of api.AC()){if(!a.act)continue;seen.add(a);let el=LBL.get(a);if(!el){el=document.createElement('div');el.style.cssText='position:absolute;transform:translate(14px,-50%);background:#0d1512cc;color:#e8f1ec;font:600 11.5px/1.25 "JetBrains Mono",monospace;padding:3px 6px;border-radius:5px;white-space:nowrap;pointer-events:auto;cursor:pointer';el.onpointerdown=e=>{e.stopPropagation();api.select(a)};labels.appendChild(el);LBL.set(a,el)}
   v.set(a.x,a.alt*0.3048+a.T.fw*2.5,a.y);const d=v.distanceTo(camera.position);v.project(camera);
   if(v.z>1||d>14000){el.style.display='none';continue}el.style.display='';el.style.left=((v.x+1)/2*W())+'px';el.style.top=((1-v.y)/2*H())+'px';
   const sel=api.sel()===a;const col=sel?'#fff':a.req?'#ffcf4a':a.kind==='arr'?'#7ee2a8':'#7cc4ff';const txt=`${a.req?'⚑ ':''}${a.cs} ${a.type}|${Math.round(Math.abs(a.v)/0.5144)} KT${a.alt>5?' · '+Math.round(a.alt)+' FT':''}`;
   if(el._t!==txt+col){el._t=txt+col;const[l1,l2]=txt.split('|');el.innerHTML='';const b1=document.createElement('div');b1.textContent=l1;b1.style.color=col;const b2=document.createElement('div');b2.textContent=l2;b2.style.color='#b9cbc2';b2.style.fontWeight='500';el.append(b1,b2)}}
  for(const[a,el]of LBL)if(!seen.has(a)){el.remove();LBL.delete(a)}}

 // ---------- camera ----------
 const C={mode:'tower',yaw:-62,pitch:-3,fov:42,tx:300,ty:-300,dist:1800,oyaw:20,opitch:32};
 function towerPos(){const t=api.tower||[738,472,42];return new THREE.Vector3(t[0],t[2]-2.6,t[1])}
 function applyCamera(){
  if(C.mode==='tower'){camera.position.copy(towerPos());camera.fov=C.fov;const y=C.yaw*D2R,p=C.pitch*D2R;const d=new THREE.Vector3(Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p));camera.lookAt(camera.position.clone().add(d))}
  else{let tx=C.tx,ty=C.ty,tz=0;if(C.mode==='follow'&&api.sel()){const a=api.sel();tx=a.x;ty=a.y;tz=a.alt*0.3048;C.tx=tx;C.ty=ty}
   camera.fov=50;const y=C.oyaw*D2R,p=C.opitch*D2R;camera.position.set(tx+Math.sin(y)*Math.cos(p)*C.dist,tz+Math.sin(p)*C.dist+2,ty-Math.cos(y)*Math.cos(p)*C.dist);camera.lookAt(tx,tz,ty)}
  camera.updateProjectionMatrix();
  const f=new THREE.Vector3();camera.getWorldDirection(f);const tgt=C.mode==='tower'?camera.position.clone().add(f.multiplyScalar(500)):new THREE.Vector3(C.tx,0,C.ty);tgt.y=0;
  sun.target.position.copy(tgt);sun.position.copy(tgt).add(sunDir.clone().multiplyScalar(1500));
  const span=C.mode==='tower'?520:clamp(C.dist*0.6,150,900);sc.left=-span;sc.right=span;sc.top=span;sc.bottom=-span;sc.updateProjectionMatrix()}
 // input
 const ptr=new Map();let drag=null,pinch=null,moved=0;
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=0;if(ptr.size===2){const[a,b]=[...ptr.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),fov:C.fov,dist:C.dist}}else drag={x:e.clientX,y:e.clientY,btn:e.button,shift:e.shiftKey,yaw:C.yaw,pitch:C.pitch,oyaw:C.oyaw,opitch:C.opitch,tx:C.tx,ty:C.ty}});
 cv.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptr.size===2&&pinch){const[a,b]=[...ptr.values()];const r=pinch.d/Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1]));if(C.mode==='tower')C.fov=clamp(pinch.fov*r,6,75);else C.dist=clamp(pinch.dist*r,40,30000);moved=99;return}
  if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;moved=Math.max(moved,Math.hypot(dx,dy));const k=C.mode==='tower'?C.fov/H():0.3;
  if(C.mode==='tower'){C.yaw=drag.yaw-dx*k;C.pitch=clamp(drag.pitch+dy*k,-60,30)}
  else if(drag.btn===2||drag.shift){C.mode='free';const y=C.oyaw*D2R,s=C.dist/H()*1.2;C.tx=drag.tx-(dx*Math.cos(y)+dy*Math.sin(y)*0)*s-dy*Math.sin(y)*s;C.ty=drag.ty-(dx*Math.sin(y))*s+dy*Math.cos(y)*s}
  else{C.oyaw=drag.oyaw-dx*0.3;C.opitch=clamp(drag.opitch+dy*0.25,3,85)}});
 const up=e=>{if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);if(ptr.size<2)pinch=null;if(ptr.size===0){if(moved<6&&drag){const r=cv.getBoundingClientRect();pick(e.clientX-r.left,e.clientY-r.top)}drag=null}};
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
 cv.addEventListener('wheel',e=>{e.preventDefault();const f=Math.exp(e.deltaY*0.0012);if(C.mode==='tower')C.fov=clamp(C.fov*f,6,75);else C.dist=clamp(C.dist*f,40,30000)},{passive:false});
 function pick(px,py){const v=new THREE.Vector3();let best=null,bd=40;for(const a of api.AC()){if(!a.act)continue;v.set(a.x,a.alt*0.3048+a.T.fw,a.y).project(camera);if(v.z>1)continue;const sx=(v.x+1)/2*W(),sy=(1-v.y)/2*H();const d=Math.hypot(sx-px,sy-py);if(d<bd){bd=d;best=a}}api.select(best)}
 // toolbar
 const bar=document.createElement('div');bar.style.cssText='position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:6px;z-index:3';
 const mk=(id,txt,fn)=>{const b=document.createElement('button');b.textContent=txt;b.dataset.m=id;b.style.cssText='min-height:36px;border-radius:9px;border:0;padding:0 12px;font:600 14px Barlow,sans-serif;background:#0d1512d9;color:#fff;cursor:pointer';b.onclick=fn;bar.appendChild(b);return b};
 const setMode=m=>{if(m==='follow'&&!api.sel()){api.status&&api.status('Zuerst ein Flugzeug auswählen');setTimeout(()=>api.status&&api.status(''),1800);return}C.mode=m;if(m==='free'){C.dist=Math.max(C.dist,600)}if(m==='follow'){C.dist=Math.min(C.dist,180);C.opitch=14}for(const b of bar.children)b.style.background=b.dataset.m===m?'#1f9d63':'#0d1512d9'};
 mk('tower','🗼 Tower',()=>setMode('tower'));mk('free','🛰 Frei',()=>setMode('free'));mk('follow','🎥 Folgen',()=>setMode('follow'));mk('x','2D',()=>api.exit());host.appendChild(bar);setMode('tower');
 const hint=document.createElement('div');hint.style.cssText='position:absolute;left:50%;bottom:62px;transform:translateX(-50%);background:#0d1512cc;color:#fff;font:500 13px Barlow;padding:5px 12px;border-radius:99px;pointer-events:none';hint.textContent='Ziehen: umsehen · Mausrad: Fernglas-Zoom · Flugzeug antippen: auswählen';host.appendChild(hint);setTimeout(()=>hint.remove(),7000);

 // ---------- loop ----------
 const ro=new ResizeObserver(()=>{renderer.setSize(W(),H());camera.aspect=W()/H();camera.updateProjectionMatrix()});ro.observe(host);
 let alive=true;
 function frame(dt){if(!alive)return;const t=performance.now()/1000;
  for(const o of B3)updBridge(o);
  updAircraft(dt,t);
  // windsocks sway, PAPI colours, approach "rabbit"
  for(let i=0;i<socks.length;i++){const s=socks[i];s.rotation.z=Math.sin(t*1.3+i)*0.05;s.rotation.y=-(230*D2R)+Math.sin(t*0.7)*0.06}
  for(const p of papis){const dx=camera.position.x-p.x,dz=camera.position.z-p.y;const ang=Math.atan2(camera.position.y,Math.hypot(dx,dz))/D2R;const th=[p.ang+0.5,p.ang+0.17,p.ang-0.17,p.ang-0.5];for(let k=0;k<4;k++)p.lights[k].material.color.setHex(ang>th[k]?0xffffff:0xff2a2a)}
  const ph=(t*2)%1;rabbit.forEach((r,i)=>{const on=Math.abs(1-(r[3]-330)/600-ph)<0.04;rcol[i*3]=rcol[i*3+1]=rcol[i*3+2]=on?1:0});rg.attributes.color.needsUpdate=true;
  const s=api.sel();if(s&&s.act){ring.visible=true;ring.position.set(s.x,s.alt*0.3048+0.3,s.y);const r=s.T.S*0.62;ring.scale.set(r,1,r)}else ring.visible=false;
  applyCamera();renderer.render(scene,camera);updLabels()}
 return{C,scene,frame,destroy(){alive=false;ro.disconnect();renderer.dispose();cv.remove();labels.remove();bar.remove();hint.remove()},setMode};
}};
})();
