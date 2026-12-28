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
function glowTex(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.12,'rgba(255,255,255,.72)');g.addColorStop(.28,'rgba(255,255,255,.26)');g.addColorStop(.55,'rgba(255,255,255,.07)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);return t}

// ---------- the 3D view ----------
window.View3D={create(api,host){
 if(THREE.ColorManagement)THREE.ColorManagement.legacyMode=false;
 const W=()=>host.clientWidth,H=()=>host.clientHeight;
 const renderer=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
 // picture quality: ultra, hoch and mittel use the pipeline in grafik.js, niedrig draws directly
 const GX=window.Grafik,WEAK=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)||(navigator.deviceMemory||8)<8;let want=api.gfx?api.gfx():'auto',tier=want==='auto'?(WEAK?'niedrig':(api.gfxLast&&api.gfxLast())||'hoch'):want;if(!GX)tier='niedrig';
 // resolution: a fixed factor from the settings, or automatic: starts with the screen's own pixels and goes finer while the picture stays smooth
 const DPR=()=>devicePixelRatio||1,fits=p=>Math.min(p,Math.sqrt(14.8e6/Math.max(1,W()*H()))),resOf=()=>api.res?api.res():'auto';let res=resOf(),PR_MAX=1,PR=1;
 const setPR=pr=>{if(res==='auto'){PR_MAX=fits(Math.max(DPR()>1?Math.min(DPR(),pr):1,WEAK?1:pr));PR=Math.min(DPR(),PR_MAX)}else PR=PR_MAX=fits(DPR()*res)};setPR(1.5);renderer.setPixelRatio(PR);renderer.setSize(W(),H());renderer.outputEncoding=THREE.sRGBEncoding;
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const cv=renderer.domElement;cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';host.appendChild(cv);
 const scene=new THREE.Scene();
 const SKY=0xbcd3e8;scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(0xc6d6e4,5000,42000);
 const camera=new THREE.PerspectiveCamera(50,W()/H(),0.5,90000);
 // lights: low December sun from the south-south-west
 const hemi=new THREE.HemisphereLight(0xd8e8ff,0x6f7d52,0.62);scene.add(hemi);
 const sun=new THREE.DirectionalLight(0xfff1dc,1.55);const sunDir=new THREE.Vector3(-Math.sin(200*D2R)*Math.cos(22*D2R),Math.sin(22*D2R),Math.cos(200*D2R)*Math.cos(22*D2R)).normalize();
 // sun azimuth 200° (SSW): direction toward sun in world (x east, z south)
 sunDir.set(Math.sin(200*D2R)*Math.cos(22*D2R),Math.sin(22*D2R),-Math.cos(200*D2R)*Math.cos(22*D2R)).normalize();
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-420;sc.right=420;sc.top=420;sc.bottom=-420;sc.near=10;sc.far=3000;sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.6;
 scene.add(sun);scene.add(sun.target);
 const sun2=new THREE.DirectionalLight(0xffffff,0);sun2.castShadow=true;sun2.visible=false;sun2.shadow.mapSize.set(2048,2048);sun2.shadow.bias=-0.0008;sun2.shadow.normalBias=2.4;sun2.shadow.autoUpdate=false;{const s2=sun2.shadow.camera;s2.left=s2.bottom=-2600;s2.right=s2.top=2600;s2.near=10;s2.far=9000}scene.add(sun2);scene.add(sun2.target);const far2={x:1e9,z:0,n:0};
 // sky dome gradient
 {const g=new THREE.SphereGeometry(80000,32,16);const c=[];const p=g.attributes.position;const top=new THREE.Color(0x6f9fd6),hor=new THREE.Color(0xd3e1ec);for(let i=0;i<p.count;i++){const y=p.getY(i)/80000;const t=clamp(y*2.2,0,1);const col=hor.clone().lerp(top,t);c.push(col.r,col.g,col.b)}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));m.renderOrder=-1;scene.add(m);scene.userData.dome=m}
 const ready={ground:false};let towerG=null,alive=true;
 let HB=GX&&GX.LEVEL[tier]?3:1;// lamps are brighter than white, so that they bloom
 const glow=glowTex();
 const status=t=>api.status&&api.status(t);

 // ---------- ground ----------
 const [MX,MY,MW,MH]=api.mapBox;
 const holed=(x0,z0,w,h,hole,uvBox)=>{const sh=new THREE.Shape();sh.moveTo(x0,-z0);sh.lineTo(x0+w,-z0);sh.lineTo(x0+w,-(z0+h));sh.lineTo(x0,-(z0+h));sh.lineTo(x0,-z0);
  if(hole){const[hx,hz,hw,hh]=hole;const p=new THREE.Path();p.moveTo(hx,-hz);p.lineTo(hx,-(hz+hh));p.lineTo(hx+hw,-(hz+hh));p.lineTo(hx+hw,-hz);p.lineTo(hx,-hz);sh.holes.push(p)}
  const g=new THREE.ShapeGeometry(sh);g.rotateX(-Math.PI/2);if(uvBox){const[ux,uz,uw,uh]=uvBox,P=g.attributes.position,U=g.attributes.uv;for(let i=0;i<P.count;i++)U.setXY(i,(P.getX(i)-ux)/uw,1-(P.getZ(i)-uz)/uh);U.needsUpdate=true}return g};
 const CX=-500,CY=-1150,CW=2500,CH=2700;
 const outer=new THREE.Mesh(holed(-80000,-80000,160000,160000,[MX+1,MY+1,MW-2,MH-2]),new THREE.MeshLambertMaterial({color:0x8a9a60}));outer.position.y=-0.3;outer.receiveShadow=true;scene.add(outer);
 // distant hills
 {const segs=96,g=new THREE.BufferGeometry(),pos=[],col=[];const rnd=(i)=>{const x=Math.sin(i*12.9898)*43758.5453;return x-Math.floor(x)};
  for(let i=0;i<segs;i++){const a0=i/segs*Math.PI*2,a1=(i+1)/segs*Math.PI*2;const r0=13000+rnd(i)*5000,r1=13000+rnd(i+1)*5000;const h0=150+rnd(i*3)*420,h1=150+rnd((i+1)*3)*420;
   const p=[[Math.cos(a0)*r0,0,Math.sin(a0)*r0],[Math.cos(a1)*r1,0,Math.sin(a1)*r1],[Math.cos(a1)*(r1+3000),h1,Math.sin(a1)*(r1+3000)],[Math.cos(a0)*(r0+3000),h0,Math.sin(a0)*(r0+3000)],[Math.cos(a1)*(r1+9000),0,Math.sin(a1)*(r1+9000)],[Math.cos(a0)*(r0+9000),0,Math.sin(a0)*(r0+9000)]];
   for(const t of[[0,1,2],[0,2,3],[3,2,4],[3,4,5]])for(const k of t){pos.push(...p[k]);const c=p[k][1]>0?[0.42,0.5,0.4]:[0.52,0.58,0.42];col.push(...c)}}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));m.position.set(MX+MW/2,0,MY+MH/2);scene.add(m);outer.userData.hills=m}
 // ---------- ground detail: tiling noise blended into the map colours (asphalt grain, grass tufts, large-scale variation) ----------
 const noiseTex=(()=>{const N=512,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');const im=x.createImageData(N,N);
  const H=(i,j,s)=>{const v=Math.sin(i*127.1+j*311.7+s*74.7)*43758.5453;return v-Math.floor(v)};
  const vn=(u,v,f,s)=>{const X=u*f,Y=v*f,i=Math.floor(X),j=Math.floor(Y),fx=X-i,fy=Y-j,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);const m=f;const a=H(i%m,j%m,s),b=H((i+1)%m,j%m,s),c2=H(i%m,(j+1)%m,s),d=H((i+1)%m,(j+1)%m,s);return a+(b-a)*sx+(c2-a)*sy+(a-b-c2+d)*sx*sy};
  for(let y=0;y<N;y++)for(let x2=0;x2<N;x2++){const u=x2/N,v=y/N;
   const fine=vn(u,v,128,1)*0.5+vn(u,v,256,2)*0.5;// grain
   const mid=vn(u,v,16,3)*0.6+vn(u,v,32,4)*0.4;// patches
   const big=vn(u,v,4,5)*0.6+vn(u,v,8,6)*0.4;// large variation
   const k=(y*N+x2)*4;im.data[k]=fine*255;im.data[k+1]=mid*255;im.data[k+2]=big*255;im.data[k+3]=255}
  x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t})();
 function withDetail(mat){mat.onBeforeCompile=sh=>{sh.uniforms.detailMap={value:noiseTex};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWPos;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWPos=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWPos;\nuniform sampler2D detailMap;').replace('#include <map_fragment>',`#include <map_fragment>
   {vec2 p=vWPos.xz;float g1=texture2D(detailMap,p/9.0).r;float g2=texture2D(detailMap,p/2.3).r;float pm=texture2D(detailMap,p/70.0).g;float bg=texture2D(detailMap,p/900.0).b;
    vec3 c=diffuseColor.rgb;float green=clamp((c.g-max(c.r,c.b))*9.0,0.0,1.0);float grey=1.0-green;float lum=dot(c,vec3(0.3,0.59,0.11));
    float asphalt=grey*(0.88+0.16*g1+0.08*g2)*(0.94+0.12*pm);
    float grass=(0.80+0.28*g2*g1+0.06*g1)*(0.88+0.24*pm);
    float f=mix(asphalt,grass,green)*(0.95+0.1*bg);
    // concrete aprons: slab joints every 5 m (anti-aliased, fade out in the distance)
    float conc=grey*smoothstep(0.2,0.3,lum);vec2 q=p/5.0;vec2 gw=fwidth(q);vec2 gl=abs(fract(q-0.5)-0.5)/max(gw,vec2(1e-4));float line=1.0-min(min(gl.x,gl.y),1.0);
    float fade=1.0-smoothstep(0.08,0.35,max(gw.x,gw.y));f*=1.0-conc*line*0.16*fade;f*=1.0-conc*0.05*(texture2D(detailMap,floor(q)/37.0).g-0.5);
    diffuseColor.rgb=c*f;diffuseColor.rgb+=green*vec3(0.03,0.04,0.0)*(pm-0.5);}`)};return mat}
 // outer countryside: grass with the same detail
 outer.material=withDetail(new THREE.MeshLambertMaterial({color:new THREE.Color(0x8b9a5f)}));
 // the real airport (airport3d.js); if it cannot be loaded, the simple map and buildings below are used
 if(window.ACGLB)ACGLB.setup(renderer);
 let GR=null,town=null;const BIG=(navigator.deviceMemory||8)>=8&&renderer.capabilities.maxTextureSize>=8192&&!/Android|iPhone|iPad/.test(navigator.userAgent);const airport=window.Airport3D?Airport3D.create({scene,renderer,noise:noiseTex,status,big:BIG,stands:api.stands,clear:(x,z)=>{for(const e of api.Ed){const a=api.Nn[e.a],b=api.Nn[e.b],dx=b[0]-a[0],dz=b[1]-a[1],k=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);if(Math.hypot(x-a[0]-dx*k,z-a[1]-dz*k)<(e.rw?90:26))return false}for(const s of api.stands||[]){const a=s.h*D2R,dx=x-s.p[0],dz=z-s.p[1],l=dx*Math.sin(a)-dz*Math.cos(a),q=Math.abs(dx*Math.cos(a)+dz*Math.sin(a)),w=s.sz>'C'?34:19,L=s.sz>'C'?39:23;if(q<w&&Math.abs(l)<L)return false}return true}}).then(g=>{outer.visible=false;outer.userData.hills.visible=false;ready.ground=true;GR=g.userData.gras||null;if(g.userData.lampen){town=new THREE.Points(g.userData.lampen,new THREE.PointsMaterial({size:7,sizeAttenuation:false,map:glow,vertexColors:true,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));town.frustumCulled=false;scene.add(town)}const q=document.createElement('div');q.textContent='Geodaten © swisstopo';q.style.cssText='position:absolute;left:50%;transform:translateX(-50%);bottom:1px;white-space:nowrap;font:10px Arial,sans-serif;color:#fff;opacity:.75;text-shadow:0 1px 2px #000;pointer-events:none;z-index:2';host.appendChild(q);return g}).catch(e=>{console.warn('Echter Flughafen nicht geladen, einfache Version wird benutzt',e);return null}):Promise.resolve(null);
 // map texture (2D map without buildings) + a sharper texture for the airport core
 (async()=>{if(await airport)return;try{status('Karte wird gerendert …');const txt=await fetch(api.svgUrl).then(r=>r.text());const doc=new DOMParser().parseFromString(txt,'image/svg+xml');
  doc.querySelectorAll('g.sh,g.bd,g.fn,g.lts,.jw').forEach(e=>e.remove());doc.querySelectorAll('.twr').forEach(e=>e.parentNode&&e.parentNode.remove());
  const maxT=renderer.capabilities.maxTextureSize;const big=(navigator.deviceMemory||8)>=8&&maxT>=8192;
  const svg=doc.documentElement;
  // tyre rubber on the touchdown zones, drawn on top of the map in world coordinates
  const rubber=(x)=>{let seed=1;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
   for(const r of Object.values(api.RW)){const nx=-r.dy,ny=r.dx;for(let k=0;k<260;k++){const s0=r.disp+120+Math.pow(R(),1.6)*850,len=15+R()*70,off=(R()-0.5)*r.w*0.55;
    x.strokeStyle=`rgba(25,25,27,${0.05+R()*0.1})`;x.lineWidth=0.35+R()*1.1;x.beginPath();x.moveTo(r.end[0]+r.dx*s0+nx*off,r.end[1]+r.dy*s0+ny*off);x.lineTo(r.end[0]+r.dx*(s0+len)+nx*(off+(R()-0.5)*0.8),r.end[1]+r.dy*(s0+len)+ny*(off+(R()-0.5)*0.8));x.stroke()}}};
  const raster=async(vx,vy,vw,vh,px)=>{svg.setAttribute('viewBox',`${vx} ${vy} ${vw} ${vh}`);const W=Math.round(px*Math.min(1,vw/vh)),H=Math.round(px*Math.min(1,vh/vw));svg.setAttribute('width',W);svg.setAttribute('height',H);
   const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)],{type:'image/svg+xml'}));const img=new Image();img.src=url;await img.decode();
   const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.drawImage(img,0,0,W,H);URL.revokeObjectURL(url);
   x.setTransform(W/vw,0,0,H/vh,-vx*W/vw,-vy*H/vh);rubber(x);
   const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;return tex};
  const t1=await raster(MX,MY,MW,MH,big?6144:4096);
  const g=new THREE.Mesh(holed(MX,MY,MW,MH,[CX+1,CY+1,CW-2,CH-2],[MX,MY,MW,MH]),withDetail(new THREE.MeshLambertMaterial({map:t1})));g.receiveShadow=true;scene.add(g);
  ready.ground=true;status('');
  // sharp core (terminals, aprons, central runways): about 0.3 m per pixel on capable devices
  const t2=await raster(CX,CY,CW,CH,big?8192:4096);
  const m2=withDetail(new THREE.MeshLambertMaterial({map:t2,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  const g2=new THREE.Mesh(new THREE.PlaneGeometry(CW,CH).rotateX(-Math.PI/2),m2);g2.position.set(CX+CW/2,0.0,CY+CH/2);g2.receiveShadow=true;scene.add(g2)
  }catch(e){console.error(e);status('Karte konnte nicht gerendert werden')}})();

 // ---------- buildings, tower, windsocks, PAPI ----------
 const BCOL={term:[0xc9cdd0,0x8c9eac],glass:[0xb5bec5,0x6f8ba2],office:[0xbfc2c5,0xc9c2b2],ware:[0xd9d5ca,0xc9c1b0],util:[0xc9c4ba,0xb6ae9f],util_red:[0xc45a4f,0xb04d43],park:[0x9c9ea0,0x8b8d8f],hangar_alu:[0xc9cdd1,0xaeb4ba],hangar_beige:[0xdcd6c9,0xcbc2ad],hangar_white:[0xe8eaec,0xd5d8db],hangar_blue:[0x86a0b9,0x6d87a1]};
 const socks=[];const papis=[];
 fetch(api.worldUrl).then(r=>r.json()).then(async W3=>{const real=await airport;
  // ----- facade textures (procedural, tiled in metres) -----
  const mkTex=(w,h,draw,mW,mH)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=4;t.repeat.set(1/mW,1/mH);return t};
  const rnd=(a)=>{const x=Math.sin(a*91.7)*43758.5;return x-Math.floor(x)};
  const TX={
   glass:mkTex(256,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#6f8ea3');g.addColorStop(.5,'#58778d');g.addColorStop(1,'#7695a8');x.fillStyle=g;x.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){x.fillStyle=`rgba(255,255,255,${0.04+rnd(i)*0.08})`;x.fillRect(i*64,0,64,h)}x.fillStyle='#c9d0d5';for(let i=0;i<=4;i++)x.fillRect(i*64-2,0,4,h);x.fillStyle='#d8dcdf';x.fillRect(0,0,w,14);x.fillRect(0,h/2-7,w,14)},6,8),
   glassDark:mkTex(256,256,(x,w,h)=>{x.fillStyle='#4d6577';x.fillRect(0,0,w,h);for(let i=0;i<8;i++){x.fillStyle=`rgba(200,225,240,${0.05+rnd(i+3)*0.1})`;x.fillRect(i*32,0,32,h)}x.fillStyle='#b7c0c6';for(let i=0;i<=8;i++)x.fillRect(i*32-1,0,2,h);for(let k=0;k<3;k++)x.fillRect(0,k*h/3-3,w,6)},6,11),
   term:mkTex(256,256,(x,w,h)=>{x.fillStyle='#d9dcdd';x.fillRect(0,0,w,h);for(let k=0;k<2;k++){x.fillStyle='#4f6676';x.fillRect(0,k*128+36,w,52);x.fillStyle='#9aaab5';for(let i=0;i<=8;i++)x.fillRect(i*32-1,k*128+36,2,52)}},8,8),
   office:mkTex(256,256,(x,w,h)=>{x.fillStyle='#cfccc4';x.fillRect(0,0,w,h);for(let k=0;k<3;k++)for(let i=0;i<4;i++){x.fillStyle=rnd(k*7+i)>0.15?'#4b5d6a':'#6b7c88';x.fillRect(i*64+10,k*85+22,44,46)}},6,9.6),
   hangar:mkTex(128,256,(x,w,h)=>{x.fillStyle='#c4c9cd';x.fillRect(0,0,w,h);for(let i=0;i<w;i+=8){x.fillStyle='#a9afb4';x.fillRect(i,0,3,h);x.fillStyle='#d6dadd';x.fillRect(i+4,0,2,h)}},2.4,8),
   door:mkTex(256,64,(x,w,h)=>{x.fillStyle='#7d878f';x.fillRect(0,0,w,h);x.fillStyle='#5f6870';for(let i=0;i<w;i+=32)x.fillRect(i,0,3,h);x.fillStyle='#93a0a8';x.fillRect(0,0,w,4)},10,4),
   ware:mkTex(128,256,(x,w,h)=>{x.fillStyle='#d8d3c6';x.fillRect(0,0,w,h);for(let i=0;i<w;i+=8){x.fillStyle='#c3bdae';x.fillRect(i,0,3,h)}x.fillStyle='#8d9aa3';x.fillRect(0,40,w,10)},2.4,8),
   park:mkTex(256,128,(x,w,h)=>{x.fillStyle='#c4c3bd';x.fillRect(0,0,w,h);x.fillStyle='#5b6164';x.fillRect(0,46,w,60);x.fillStyle='#c4c3bd';for(let i=0;i<w;i+=128)x.fillRect(i,46,10,60);x.fillStyle='#d6d5cf';x.fillRect(0,40,w,6)},16,3.2),
   util:mkTex(128,128,(x,w,h)=>{x.fillStyle='#cfc9bd';x.fillRect(0,0,w,h);x.fillStyle='#596a76';x.fillRect(20,40,30,26);x.fillRect(78,40,30,26)},6,4),
   roof:mkTex(128,128,(x,w,h)=>{x.fillStyle='#b9bcbd';x.fillRect(0,0,w,h);for(let i=0;i<600;i++){x.fillStyle=`rgba(${rnd(i)>0.5?255:60},${rnd(i)>0.5?255:60},${rnd(i)>0.5?255:60},0.08)`;x.fillRect(rnd(i*3)*w,rnd(i*5)*h,2,2)}x.fillStyle='rgba(90,95,98,0.35)';x.fillRect(0,0,w,2);x.fillRect(0,0,2,h)},12,12)};
  const WALLC={glass:0xffffff,glassDark:0xffffff,term:0xffffff,office:0xffffff,hangar:0xffffff,ware:0xffffff,park:0xffffff,util:0xffffff};
  // building identification (index in world3d.json) – see notes in the answer
  const inBox=(f,x0,y0,x1,y1)=>{let cx=0,cy=0,n=f.length/2;for(let i=0;i<f.length;i+=2){cx+=f[i];cy+=f[i+1]}cx/=n;cy/=n;return cx>x0&&cx<x1&&cy>y0&&cy<y1};
  const PARK=new Set([428,430,431,432]),CIRCLE=new Set([406,407,408,409,410,411]),AIRSIDE=95;
  const styleOf=(i,cat,f)=>{if(CIRCLE.has(i))return'glassDark';if(PARK.has(i))return'park';
   if(inBox(f,230,-500,920,-170))return'glass';// Dock E
   if(cat==='term'&&(inBox(f,700,420,1010,860)))return'glass';// Docks A/B piers + Airside
   if(cat.startsWith('hangar'))return'hangar';if(cat==='ware')return'ware';if(cat==='glass')return'glass';if(cat==='office')return'office';if(cat.startsWith('util'))return'util';return'term'};
  const CIRC_C=[1515,880];
  const walls={},roofs={},extra=[];
  const pushG=(dict,k,g)=>{(dict[k]=dict[k]||[]).push(g)};
  const slice=(g,grp)=>{const o=new THREE.BufferGeometry();for(const a of['position','normal','uv']){const A=g.attributes[a],sz=A.itemSize;o.setAttribute(a,new THREE.BufferAttribute(A.array.slice(grp.start*sz,(grp.start+grp.count)*sz),sz))}return o};
  (real?[]:W3.b).forEach(([cat,hgt,f],idx)=>{if(idx===AIRSIDE)return;const st=styleOf(idx,cat,f);
   const s=new THREE.Shape();for(let i=0;i<f.length;i+=2){const x=f[i],y=-f[i+1];if(i===0)s.moveTo(x,y);else s.lineTo(x,y)}
   let g;try{g=new THREE.ExtrudeGeometry(s,{depth:hgt,bevelEnabled:false})}catch(e){return}g.rotateX(-Math.PI/2);
   if(CIRCLE.has(idx)){// inclined outer facade of The Circle: top edge leans outwards (up to ~15 m)
    let maxD=0;for(let i=0;i<f.length;i+=2)maxD=Math.max(maxD,Math.hypot(f[i]-CIRC_C[0],f[i+1]-CIRC_C[1]));
    const P=g.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);if(y<hgt-0.01)continue;const d=Math.hypot(x-CIRC_C[0],z-CIRC_C[1]);if(d<maxD-9)continue;const k=11/d;P.setX(i,x+(x-CIRC_C[0])*k);P.setZ(i,z+(z-CIRC_C[1])*k)}
    g.computeVertexNormals()}
   const gs=g.groups;pushG(roofs,st==='park'?'park':'r',slice(g,gs[0]));pushG(walls,st,slice(g,gs[1]));
   // hangar doors on the apron side (edge facing west/north-west)
   if(st==='hangar'){let best=null,bv=-1e9;const n=f.length/2;let area=0;for(let i=0;i<n;i++){const j=(i+1)%n;area+=f[i*2]*f[j*2+1]-f[j*2]*f[i*2+1]}const sg=Math.sign(area)||1;
    for(let i=0;i<n;i++){const j=(i+1)%n;const ax=f[i*2],ay=f[i*2+1],bx=f[j*2],by=f[j*2+1],L=Math.hypot(bx-ax,by-ay);if(L<25)continue;const nx=(by-ay)/L*sg,ny=-(bx-ax)/L*sg;const v=-nx*0.8-ny*0.6+L*0.002;if(v>bv){bv=v;best=[ax,ay,bx,by,L,nx,ny]}}
    if(best){const[ax,ay,bx,by,L,nx,ny]=best;const w=L*0.86,hd=hgt*0.78;const pg=new THREE.PlaneGeometry(w,hd);const m=new THREE.Mesh(pg,new THREE.MeshLambertMaterial({map:TX.door.clone(),side:THREE.DoubleSide}));m.material.map.needsUpdate=true;m.material.map.repeat.set(w/10,1);
     m.position.set((ax+bx)/2+nx*0.15,hd/2,(ay+by)/2+ny*0.15);m.rotation.y=Math.atan2(nx,ny);extra.push(m)}}});
  // Airside Center: 250 m long glass hall under a curved steel roof, 25 m high
  if(!real){const f=W3.b[AIRSIDE][2];const n=f.length/2;let cx=0,cy=0;for(let i=0;i<n;i++){cx+=f[i*2];cy+=f[i*2+1]}cx/=n;cy/=n;
   let sxx=0,syy=0,sxy=0;for(let i=0;i<n;i++){const dx=f[i*2]-cx,dy=f[i*2+1]-cy;sxx+=dx*dx;syy+=dy*dy;sxy+=dx*dy}const ang=0.5*Math.atan2(2*sxy,sxx-syy);const ux=Math.cos(ang),uy=Math.sin(ang),vx=-uy,vy=ux;
   let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(let i=0;i<n;i++){const dx=f[i*2]-cx,dy=f[i*2+1]-cy;const a=dx*ux+dy*uy,b=dx*vx+dy*vy;a0=Math.min(a0,a);a1=Math.max(a1,a);b0=Math.min(b0,b);b1=Math.max(b1,b)}
   const Lh=Math.max(a1-a0,240),Wd=Math.max(b1-b0,44),bm=(b0+b1)/2,am=(a0+a1)/2;const H0=15,H1=25,ov=3.5;
   const toW=(a,b,y)=>[cx+ux*(am+a)+vx*(bm+b),y,cy+uy*(am+a)+vy*(bm+b)];
   const roofY=b=>H0+(H1-H0)*(1-Math.pow(2*b/(Wd+2*ov),2));const NA=24,NB=16;const pos=[],uv=[],idx=[];
   for(let i=0;i<=NA;i++)for(let j=0;j<=NB;j++){const a=-Lh/2-4+(Lh+8)*i/NA,b=-(Wd/2+ov)+(Wd+2*ov)*j/NB;const ends=1-0.35*Math.pow(Math.abs(2*a/(Lh+8)),6);pos.push(...toW(a,b,H0+(roofY(b)-H0)*ends));uv.push(a/12,b/12)}
   for(let i=0;i<NA;i++)for(let j=0;j<NB;j++){const p=i*(NB+1)+j;idx.push(p,p+1,p+NB+1,p+1,p+NB+2,p+NB+1)}
   const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));rg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));rg.setIndex(idx);rg.computeVertexNormals();
   const roofM=new THREE.Mesh(rg,new THREE.MeshPhongMaterial({color:0xc9ced2,shininess:40,specular:0x666666,side:THREE.DoubleSide}));roofM.castShadow=roofM.receiveShadow=true;extra.push(roofM);
   // glass walls: long sides up to the eaves, ends follow the roof curve
   const wp=[],wu=[],wi=[];const quad=(A,B,C,D,u0,u1,v0,v1)=>{const k=wp.length/3;wp.push(...A,...B,...C,...D);wu.push(u0,v0,u1,v0,u1,v1,u0,v1);wi.push(k,k+1,k+2,k,k+2,k+3)};
   for(const sb of[-1,1]){const b=sb*Wd/2,yE=roofY(b);quad(toW(-Lh/2,b,0),toW(Lh/2,b,0),toW(Lh/2,b,yE),toW(-Lh/2,b,yE),0,Lh,0,yE)}
   for(const sa of[-1,1]){const a=sa*Lh/2;for(let j=0;j<NB;j++){const b0_=-Wd/2+Wd*j/NB,b1_=-Wd/2+Wd*(j+1)/NB;quad(toW(a,b0_,0),toW(a,b1_,0),toW(a,b1_,roofY(b1_)*0.98),toW(a,b0_,roofY(b0_)*0.98),b0_,b1_,0,roofY(b1_))}}
   const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));wg.setAttribute('uv',new THREE.Float32BufferAttribute(wu,2));wg.setIndex(wi);wg.computeVertexNormals();
   const gt=TX.glass.clone();gt.needsUpdate=true;gt.repeat.set(1/6,1/8);const wm=new THREE.Mesh(wg,new THREE.MeshLambertMaterial({map:gt,side:THREE.DoubleSide}));wm.castShadow=true;extra.push(wm);
   // A-frame supports along the apron side
   for(let k=0;k<=10;k++){const a=-Lh/2+Lh*k/10;for(const sb of[-1,1]){const b=sb*(Wd/2+ov*0.6);const p0=toW(a,sb*(Wd/2+0.5),0),p1=toW(a,b,roofY(b)-0.4);const len=Math.hypot(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]);const c=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.3,len,6),new THREE.MeshLambertMaterial({color:0xd5d9dc}));c.position.set((p0[0]+p1[0])/2,(p0[1]+p1[1])/2,(p0[2]+p1[2])/2);c.lookAt(p1[0],p1[1],p1[2]);c.rotateX(Math.PI/2);extra.push(c)}}}
  const merge3=list=>{let n=0;for(const g of list)n+=g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;for(const g of list){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);U.set(g.attributes.uv.array,o*2);o+=c}const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(P,3));m.setAttribute('normal',new THREE.BufferAttribute(N,3));m.setAttribute('uv',new THREE.BufferAttribute(U,2));m.computeBoundingSphere();return m};
  for(const[k,list]of Object.entries(walls)){const m=new THREE.Mesh(merge3(list),new THREE.MeshLambertMaterial({map:TX[k],color:WALLC[k]}));m.castShadow=m.receiveShadow=true;scene.add(m)}
  for(const[k,list]of Object.entries(roofs)){const m=new THREE.Mesh(merge3(list),new THREE.MeshLambertMaterial({map:TX.roof,color:k==='park'?0xb0b0ab:0xffffff}));m.castShadow=m.receiveShadow=true;scene.add(m)}
  for(const m of extra){m.receiveShadow=true;m.castShadow=true;scene.add(m)}
  // control tower (concrete shaft, glass cab)
  const[tx,ty,th]=W3.tower;const tw=new THREE.Group();tw.position.set(tx,0,ty);
  const conc=new THREE.MeshLambertMaterial({color:0xd8d8d2}),glass=new THREE.MeshPhongMaterial({color:0x2c4256,specular:0x9ab8d0,shininess:90,emissive:0x0a1520});
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(3.4,4.2,th-6,16),conc);shaft.position.y=(th-6)/2;
  const base=new THREE.Mesh(new THREE.BoxGeometry(18,8,14),conc);base.position.y=4;
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(7.8,4.5,3,12),conc);floor.position.y=th-6.5;
  const cab=new THREE.Mesh(new THREE.CylinderGeometry(7.6,6.6,5,12),glass);cab.position.y=th-2.5;
  const roof=new THREE.Mesh(new THREE.CylinderGeometry(6,8.2,1.2,12),conc);roof.position.y=th+0.6;
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.15,9,6),new THREE.MeshLambertMaterial({color:0xc03030}));mast.position.set(2,th+5,0);
  for(const m of[shaft,base,floor,cab,roof,mast]){m.castShadow=true;m.receiveShadow=true;tw.add(m)}if(real){api.tower=[739.8,473.5,41.4]}/* the real tower is part of the building model */else{scene.add(tw);towerG=tw;api.tower=[tx,ty,th]}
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
 const lmat=new THREE.PointsMaterial({size:2.4,opacity:0.38,sizeAttenuation:false,map:glow,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:true});
 scene.add(new THREE.Points(lg,lmat));
 const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(rabbit.flatMap(r=>[r[0],r[2],r[1]]),3));const rcol=new Float32Array(rabbit.length*3);rg.setAttribute('color',new THREE.BufferAttribute(rcol,3));
 const rpts=new THREE.Points(rg,new THREE.PointsMaterial({size:11,sizeAttenuation:false,map:glow,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(rpts);

 // ---------- jet bridges ----------
 const bmat=new THREE.MeshLambertMaterial({color:0xb9bec3}),bdark=new THREE.MeshLambertMaterial({color:0x6e757c}),bglass=new THREE.MeshLambertMaterial({color:0x8fa3b3});
 const B3=[];const unitBox=new THREE.BoxGeometry(1,1,1),unitCyl=new THREE.CylinderGeometry(1,1,1,14);
 const glassStrip=new THREE.MeshLambertMaterial({color:0x56738a}),canopyM=new THREE.MeshLambertMaterial({color:0x2d3236}),tyreM=new THREE.MeshLambertMaterial({color:0x1e2124});
 function buildBridge(b){const g=new THREE.Group();const segs=[];
  for(let i=0;i<b.pts.length-1;i++){const m=new THREE.Mesh(unitBox,bmat);m.castShadow=true;
   // glass window band on both sides and a darker floor edge (children scale with the tunnel)
   for(const sx of[-1,1]){const w=new THREE.Mesh(unitBox,glassStrip);w.scale.set(0.02,0.36,0.94);w.position.set(sx*0.505,0.1,0);m.add(w);const r=new THREE.Mesh(unitBox,bdark);r.scale.set(0.02,0.08,1);r.position.set(sx*0.505,-0.46,0);m.add(r)}
   g.add(m);segs.push(m)}
  for(let i=1;i<b.pts.length-1;i++){const m=new THREE.Mesh(unitCyl,bdark);m.scale.set(2.3,4.2,2.3);m.position.set(b.pts[i][0],2.1,b.pts[i][1]);m.castShadow=true;g.add(m)}
  const cab=new THREE.Mesh(unitBox,bglass);cab.castShadow=true;g.add(cab);
  const canopy=new THREE.Mesh(unitBox,canopyM);g.add(canopy);
  // drive unit: two legs, cross beam and wheel bogie
  const drive=new THREE.Group();for(const sx of[-1,1]){const l=new THREE.Mesh(unitCyl,bdark);l.scale.set(0.22,1,0.22);l.position.x=sx*0.9;l.userData.leg=1;drive.add(l);
   for(const sz of[-1,1]){const wh=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,0.35,12).rotateZ(Math.PI/2),tyreM);wh.position.set(sx*0.9,0.45,sz*0.55);drive.add(wh)}}
  const beam=new THREE.Mesh(unitBox,bdark);beam.scale.set(2.2,0.35,1.6);beam.position.y=0.75;drive.add(beam);g.add(drive);
  scene.add(g);return{b,g,segs,cab,canopy,drive,last:-1}}
 function updBridge(o){const b=o.b;const e=b.ext&&b.cur>0?[b.retr[0]+(b.ext[0]-b.retr[0])*b.cur,b.retr[1]+(b.ext[1]-b.retr[1])*b.cur]:b.retr;const key=e[0].toFixed(2)+e[1].toFixed(2);if(key===o.last)return;o.last=key;
  const pts=b.pts.slice(0,-1).concat([e]);const hEnd=b.user&&b.user.T.wide?5.4:3.9;
  for(let i=0;i<pts.length-1;i++){const a=pts[i],c=pts[i+1],dx=c[0]-a[0],dy=c[1]-a[1],L=Math.hypot(dx,dy);const h0=i===0?5.2:4.4,h1=i===pts.length-2?hEnd:4.4;const m=o.segs[i];
   m.scale.set(2.9,3,L+0.4);m.position.set((a[0]+c[0])/2,(h0+h1)/2+1.4,(a[1]+c[1])/2);m.rotation.set(0,0,0);m.rotation.y=Math.atan2(dx,dy);m.rotation.x=-Math.atan2(h1-h0,L)}
  const P=pts.at(-2);o.cab.scale.set(3.6,3.2,3.2);o.cab.position.set(e[0],hEnd+1.4,e[1]);o.cab.rotation.y=Math.atan2(e[0]-P[0],e[1]-P[1]);
  const dx=e[0]-P[0],dz=e[1]-P[1],dl=Math.hypot(dx,dz)||1;const ang=Math.atan2(dx,dz);
  o.canopy.scale.set(3.3,3.0,0.7);o.canopy.position.set(e[0]+dx/dl*1.9,hEnd+1.4,e[1]+dz/dl*1.9);o.canopy.rotation.y=ang;
  o.drive.position.set(e[0]-dx/dl*5,0,e[1]-dz/dl*5);o.drive.rotation.y=ang;const top=hEnd-0.1;for(const c of o.drive.children)if(c.userData.leg){c.scale.y=top;c.position.y=top/2}}
 let ground=null;const oldBridges=()=>{for(const b of api.BRS())B3.push(buildBridge(b))};
 (window.Boden3D&&window.ACGLB?Boden3D.load():Promise.reject(new Error('boden3d.js fehlt'))).then(async G=>{const real=await airport;if(!alive)return;ground=Boden3D.create({scene,G,env:ACGLB.env(),api,camera,SPEC:AC3D.SPEC,equip:real&&real.userData.equip});if(window.Fahrzeuge3D)Fahrzeuge3D.load(ACGLB.env(),BIG).then(kit=>{if(alive)ground.vehicles(Fahrzeuge3D.create({scene,api,camera,SPEC:AC3D.SPEC,kit}))}).catch(e=>console.warn('Bodenfahrzeuge nicht geladen',e));if(!real)ground.tower.visible=false,ground.noTower=true}).catch(e=>{console.warn('Neue Brücken und Fahrzeuge nicht geladen, einfache Version wird benutzt',e);oldBridges()});

 // ---------- aircraft (detailed models from models3d.js) ----------
 const acMat=new THREE.MeshPhongMaterial({vertexColors:true,shininess:55,specular:0x555555,side:THREE.DoubleSide});
 const CACHE={};
 // generic airline colour schemes (colours only, no logos or lettering)
 const LIV={SWR:{eng:0xd9dde1},EDW:{fin:'root',tail2:0xffffff,eng:0xb8202c},OAW:{fin:'band',tail2:0xffffff,eng:0x7a1430},DLH:{eng:0x0b2240,belly:0xd5d9de},CLH:{eng:0x0b2240},
  AUA:{fin:'top',tail2:0xffffff,eng:0xe30613},BAW:{fin:'band',tail2:0xc8102e,belly:0x1f3d7a,eng:0x1f3d7a},EZY:{eng:0xff6600,line:0xff6600},AFR:{fin:'band',tail2:0xd22630,eng:0xffffff},
  KLM:{eng:0x00a1de,belly:0x00a1de,fin:'top',tail2:0x003d7a},UAE:{fin:'root',tail2:0x0b7a3e,eng:0xe9e9e9,line:0xc8102e},QTR:{eng:0x5c0632},SIA:{fin:'top',tail2:0xf1a200,line:0x1d3767,eng:0x1d3767},
  THY:{eng:0xc70a0c,fin:'root',tail2:0xffffff},UAL:{belly:0x7a8ea3,eng:0x002244,fin:'band',tail2:0x2e5aa8},ACA:{eng:0xd22630,belly:0x1b1b1b},SAS:{eng:0xc1272d,fin:'band',tail2:0xc1272d},VLG:{eng:0xf5c400,line:0xf5c400}};
 function livFor(a){const col=new THREE.Color(a.al.col).getHex();return{tail:col,...(LIV[a.al.c]||{})}}
 function staticGeo(type,liv,withGear,lo,key){const k=type+key+(withGear?'g':'')+(lo?'l':'');if(CACHE[k])return CACHE[k];const p=AC3D.build(type,liv,lo);
  const list=p.static.slice();if(withGear){for(const g of p.gears)for(const x of g.geos){const c=x.clone();c.applyMatrix4(mat(g.pivot[0],g.pivot[1],g.pivot[2]));list.push(c)}
   for(const f of p.flaps.concat(p.spoils)){const c=f.geo.clone();c.applyMatrix4(mat(f.pos[0],f.pos[1],f.pos[2]));list.push(c)}}
  const g=merge(list);CACHE[k]={geo:g,parts:p};return CACHE[k]}
 const AC3=new Map();
 function makeSprite(color,size){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.material.color.multiplyScalar(Math.sqrt(HB));s.scale.set(size,size,1);return s}
 function build3(a){const liv=livFor(a),col=liv.tail;const glb=window.ACGLB&&ACGLB.make(a.type,liv,a.al.c,a.act);if(glb)return build3glb(a,liv,glb);if(window.ACGLB)ACGLB.want(a.type,()=>{if(alive)for(const[b,o]of[...AC3])if(b.type===a.type){scene.remove(o.root);AC3.delete(b)}});const hi=staticGeo(a.type,liv,!a.act,false,a.al.c),lo=staticGeo(a.type,liv,true,true,a.al.c);const p=hi.parts,I=p.info;
  const root=new THREE.Group(),pitch=new THREE.Group(),body=new THREE.Group();root.add(pitch);pitch.add(body);
  let mesh;
  if(a.act){mesh=new THREE.Mesh(hi.geo,acMat);mesh.castShadow=true;mesh.receiveShadow=true;body.add(mesh);const ml=new THREE.Mesh(staticGeo(a.type,liv,false,true,a.al.c).geo,acMat);ml.castShadow=true;ml.visible=false;body.add(ml);mesh.userData.lo=ml}
  else{mesh=new THREE.LOD();const mh=new THREE.Mesh(hi.geo,acMat),ml=new THREE.Mesh(lo.geo,acMat);mh.castShadow=mh.receiveShadow=true;ml.castShadow=true;mesh.addLevel(mh,0);mesh.addLevel(ml,110+a.T.L*2.2);body.add(mesh)}
  const o={a,root,pitch,body,mesh,detailed:false,I,st:{gear:1,flap:0,spoil:0,pitch:0,bank:0}};
  if(a.act)addDetail(o,p,col);
  scene.add(root);AC3.set(a,o);return o}
 // Blender model (aircraft-glb.js): near and far version look alike, a light copy casts the shadow
 // distant aircraft: equal parts with an equal look are drawn together in one go (instancing)
 const PG={},PMt={},SG={},SMt={};let pool=null,poolS=null;
 const look=m=>[m.type,m.color?m.color.getHexString():'',m.map?m.map.uuid:'',m.normalMap?m.normalMap.uuid:'',m.roughnessMap?m.roughnessMap.uuid:'',m.roughness,m.metalness,m.userData.dirt,m.userData.e0??m.envMapIntensity,m.opacity,m.transparent,m.side,m.vertexColors].join('|');
 function drawFar(){if(!window.Boden3D||!Boden3D.Fleet)return;if(!pool){pool=new Boden3D.Fleet(scene,PG,PMt,false);poolS=new Boden3D.Fleet(scene,SG,SMt,true)}pool.begin();poolS.begin();
  for(const o of AC3.values()){if(!o.glb||!o.isFar)continue;o.root.updateMatrixWorld(true);for(const m of o.far.children){const k=m.userData.pk||(m.userData.pk=m.geometry.uuid+look(m.material));if(!PG[k]){PG[k]=m.geometry;PMt[k]=m.material}pool.add(k,m.matrixWorld)}const h=o.sh,k=h.geometry.uuid;if(!SG[k]){SG[k]=h.geometry;SMt[k]=h.material}poolS.add(k,h.matrixWorld)}
  pool.end();poolS.end()}
 function build3glb(a,liv,glb){const I=AC3D.build(a.type,liv,true).info;const root=new THREE.Group(),pitch=new THREE.Group(),body=new THREE.Group();root.add(pitch);pitch.add(body);body.add(glb.mesh,glb.far,glb.shadow);glb.far.visible=false;
  const o={a,root,pitch,body,mesh:glb.mesh,far:glb.far,sh:glb.shadow,doors:glb.doors,isFar:false,glb:true,detailed:false,I,H:a.h,steer:0,st:{gear:1,flap:0,spoil:0,pitch:0,bank:0}};
  if(a.act){o.detailed=true;o.gears=glb.gears;o.flaps=glb.flaps;o.spoils=glb.spoils;o.bay=glb.bay;o.wheels=glb.wheels;o.steerG=glb.steer;if(o.bay)body.add(o.bay);for(const q of[...o.gears,...o.flaps,...o.spoils])body.add(q.G);addLights(o)}
  scene.add(root);AC3.set(a,o);return o}
 function addDetail(o,p,col){o.detailed=true;
  o.gears=p.gears.map(g=>{const G=new THREE.Group();G.position.set(...g.pivot);const m=new THREE.Mesh(merge(g.geos),acMat);m.castShadow=true;G.add(m);o.body.add(G);return{G,axis:g.axis,dir:g.dir}});
  const hinge=f=>{const G=new THREE.Group();G.position.set(...f.pos);const m=new THREE.Mesh(f.geo,acMat);m.castShadow=true;G.add(m);o.body.add(G);return{G,axis:f.axis}};
  o.flaps=p.flaps.map(hinge);o.spoils=p.spoils.map(hinge);addLights(o)}
 function addLights(o){const I=o.I;const Lp=I.lights;o.L={navL:makeSprite(0xff2020,3),navR:makeSprite(0x20ff50,3),bcnT:makeSprite(0xff2020,4),bcnB:makeSprite(0xff2020,4),strL:makeSprite(0xffffff,7),strR:makeSprite(0xffffff,7),strT:makeSprite(0xffffff,5),landL:makeSprite(0xfff6e0,2.2),landR:makeSprite(0xfff6e0,2.2)};
  const put=(s,p)=>{s.position.set(p[0],p[1],p[2]);o.body.add(s)};put(o.L.navL,Lp.navL);put(o.L.navR,Lp.navR);put(o.L.bcnT,Lp.bcnT);put(o.L.bcnB,Lp.bcnB);put(o.L.strL,Lp.navL);put(o.L.strR,Lp.navR);put(o.L.strT,Lp.tail);put(o.L.landL,[-Lp.land[0],Lp.land[1],Lp.land[2]]);put(o.L.landR,Lp.land)}
 function upgrade(o){// parked -> active: rebuild with movable parts
  scene.remove(o.root);AC3.delete(o.a);const n=build3(o.a);n.dk=o.dk;return n}
 // tug + ground vehicles
 const tugMat=new THREE.MeshLambertMaterial({color:0xf2c20f}),tugDark=new THREE.MeshLambertMaterial({color:0x2a3138});
 function makeTug(){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.3,5.6),tugMat);b.position.y=0.9;const c=new THREE.Mesh(new THREE.BoxGeometry(1.4,0.9,1.4),tugDark);c.position.set(0.5,1.9,1.4);const bar=new THREE.Mesh(new THREE.BoxGeometry(0.15,0.15,4),tugDark);bar.position.set(0,0.6,-4.6);for(const m of[b,c,bar]){m.castShadow=true;g.add(m)}scene.add(g);return g}
 const gseMat=new THREE.MeshLambertMaterial({vertexColors:true});
 // ---------- ground support equipment (positions from the aircraft's real door / wing geometry) ----------
 const GSEC={};
 function gseParts(type,remote){const k=type+(remote?'r':'g');if(GSEC[k])return GSEC[k];
  const P=AC3D.SPEC[type]||AC3D.SPEC.A320,L=P.L,h=L/2,R=P.Hf/2,Hc=P.c0+R,rx=P.W/2,wide=R>2.3;const info=AC3D.build(type,0xffffff,true).info;
  const S=[],TR=[],LIFT=[];const box=(arr,w,hh,d,col,x,y,z,ry=0,rx_=0,rz=0)=>arr.push(colored(new THREE.BoxGeometry(w,hh,d),col,mat(x,y,z,rx_,ry,rz)));
  const cyl=(arr,r,len,col,x,y,z,rx_=0,ry=0,rz=0,seg=10)=>arr.push(colored(new THREE.CylinderGeometry(r,r,len,seg),col,mat(x,y,z,rx_,ry,rz)));
  const wheels=(arr,x,z,w,l,r=0.35,ry=0)=>{const c=Math.cos(ry),s_=Math.sin(ry);for(const sx of[-1,1])for(const sz of[-1,1]){const lx=sx*w/2,lz=sz*l/2;cyl(arr,r,0.25,0x1e2124,x+lx*c+lz*s_,r,z-lx*s_+lz*c,0,ry,Math.PI/2,10)}};
  const YEL=0xf2c20f,WHT=0xeeeeee,GRY=0x8c949b,DRK=0x2d3236,BELT=0x23272a;
  const sillCargo=Hc-R*0.62,sillPax=Hc-R*0.3;const cg=P.cg||[L*0.25,L*0.65];
  // cargo: belt loaders (narrowbody) or container loaders with ULDs (widebody), right side
  for(const c of cg){const z=-h+c;
   if(!wide){const len=7.6,ang=Math.atan2(sillCargo-0.7,len*0.92);const ry=-0.35;const bx=rx+0.25+Math.cos(ang)*len/2*Math.cos(ry),bz=z-Math.sin(ry)*Math.cos(ang)*len/2;
    const pivot=new THREE.Matrix4();const belt=new THREE.BoxGeometry(len,0.16,1.15);
    S.push(colored(belt,BELT,mat(bx,(sillCargo+0.7)/2,bz,0,ry,ang)));
    for(const sd of[-1,1])S.push(colored(new THREE.BoxGeometry(len,0.3,0.08),WHT,mat(bx-Math.sin(ry)*0*sd,(sillCargo+0.7)/2+0.18,bz+sd*0.6*Math.cos(ry),0,ry,ang)));
    const cx=rx+0.6+len*0.62*Math.cos(ry),cz=z-Math.sin(ry)*len*0.62;box(S,4.2,0.8,1.9,WHT,cx,0.75,cz,ry);box(S,1.3,1.0,1.6,0x36474f,cx+1.7*Math.cos(ry),1.55,cz-1.7*Math.sin(ry),ry);wheels(S,cx,cz,1.5,3.0,0.32,ry+Math.PI/2)}
   else{// container loader: platform at sill height on scissors
    const px=rx+2.4;box(S,4.2,0.35,3.4,WHT,px,sillCargo-0.25,z);box(S,5.6,0.7,3.6,GRY,px+0.8,0.7,z);for(const sz of[-1,1]){cyl(S,0.07,sillCargo*1.15,DRK,px,sillCargo/2,z+sz*1.2,0,0,0.45);cyl(S,0.07,sillCargo*1.15,DRK,px,sillCargo/2,z+sz*1.2,0,0,-0.45)}
    box(S,1.4,1.5,2.0,0x36474f,px+3.6,1.6,z);wheels(S,px+0.8,z,2.6,4.4,0.35,Math.PI/2);box(S,1.6,1.6,1.5,0xc5cbd0,px,sillCargo+0.75,z)}}
  // baggage train (animated): tug + 3 carts / container dollies, drives out and back along +x
  {const T0=0;box(TR,1.6,1.0,2.6,YEL,T0,0.75,0);box(TR,1.2,0.9,1.0,DRK,T0,1.6,0.5);wheels(TR,T0,0,1.4,1.8,0.32,Math.PI/2);
   for(let k=1;k<=3;k++){const x=T0-k*3.3;box(TR,2.6,0.25,1.6,GRY,x,0.55,0);wheels(TR,x,0,1.3,1.9,0.22,Math.PI/2);cyl(TR,0.03,0.7,DRK,x+1.6,0.55,0,0,0,Math.PI/2,4);
    if(wide){box(TR,1.55,1.6,1.5,0xc9cfd4,x,1.5,0);box(TR,1.55,0.05,1.52,0x9aa2a8,x,2.31,0)}else{box(TR,2.4,1.3,1.5,0x2f6aa3,x,1.35,0);for(let b=0;b<5;b++)box(TR,0.5+((b*7)%3)*0.1,0.35,0.45,[0x333333,0x6b3d1f,0x1c3f6e,0x4d4d4d,0x7a1d1d][b],x-0.9+b*0.42,2.18,((b%2)-0.5)*0.5)}}}
  // catering truck at the rear right door: box raised on scissors to the sill (LIFT animates)
  const zCat=-h+P.doors[P.doors.length-1];const tx=rx+4.4;
  box(S,7.2,0.8,2.4,WHT,tx+1.5,0.8,zCat);box(S,1.9,1.6,2.3,0x2d5aa0,tx+4.6,1.7,zCat);wheels(S,tx+1.5,zCat,2.0,5.2,0.42,Math.PI/2);
  box(LIFT,5.4,2.5,2.4,0xf4f4f4,tx-0.1,1.25+1.25,zCat);box(LIFT,1.2,0.12,2.2,GRY,rx+0.85,1.3,zCat);box(LIFT,5.42,0.25,2.42,0x2d5aa0,tx-0.1,3.6,zCat);
  const SC=[];for(const sz of[-1,1])for(const sg of[-1,1])SC.push(colored(new THREE.BoxGeometry(0.1,1.0,0.1),0x3a4046,mat(tx-0.1,0.5,zCat+sz*1.0,0,0,sg*0.75)));
  // hydrant dispenser under the right wing, ground power unit at the nose
  const ex=(info.engs[0]?Math.abs(info.engs.find(e=>e[0]>0)?.[0]||info.engs[0][0]):5)+3.6;const zF=info.le+info.rc*0.7;
  box(S,2.4,1.2,6.0,0xd9dcde,ex,1.0,zF);box(S,2.2,0.3,3.0,0xc8312a,ex,Math.min(3.2,info.wingY-0.9),zF-0.6);cyl(S,0.08,Math.min(3.2,info.wingY-0.9)-1.2,DRK,ex,1.6+(Math.min(3.2,info.wingY-0.9)-1.6)/2,zF-0.6);wheels(S,ex,zF+0.5,2.0,4.0,0.4);
  box(S,1.3,1.1,2.0,YEL,2.6,0.85,-h+P.gear.nz-2.5);cyl(S,0.05,2.6,DRK,1.6,0.5,-h+P.gear.nz-2.0,0,0,Math.PI/2.4);
  // remote stand: passenger stairs at L1 and the last left door, plus a bus
  if(remote){for(const d of[info.door1,P.doors[P.doors.length-1]]){const z=-h+d,top=sillPax,run=top*1.25,steps=Math.round(top/0.2);
    for(let k=0;k<steps;k++){const t=(k+0.5)/steps;box(S,1.25,0.06,0.28,GRY,-(rx+0.4+run*(1-t)),top*t,z)}
    for(const sd of[-1,1])S.push(colored(new THREE.BoxGeometry(Math.hypot(run,top),0.08,0.06),WHT,mat(-(rx+0.4+run/2),top/2+0.9,z+sd*0.65,0,0,-Math.atan2(top,run))));
    box(S,1.3,0.1,1.4,GRY,-(rx+0.7),top,z);box(S,run+2.5,0.9,2.2,WHT,-(rx+1.5+run/2),0.7,z);box(S,1.6,1.4,2.0,0x2d5aa0,-(rx+run+2.4),1.6,z);wheels(S,-(rx+1.5+run/2),z,1.8,run+1.5,0.38,Math.PI/2)}
   const bz=-h+info.door1+6;box(S,2.5,2.9,12,0x2d6b3f,-(rx+14),1.75,bz);for(let k=0;k<5;k++)box(S,2.52,0.9,1.6,0x1f2a33,-(rx+14),2.4,bz-4.8+k*2.3);wheels(S,-(rx+14),bz,2.1,8.5,0.5)}
  // cones at nose, wingtips and tail
  const cone=(x,z)=>{S.push(colored(new THREE.ConeGeometry(0.2,0.75,8),0xff6a13,mat(x,0.375,z)));S.push(colored(new THREE.CylinderGeometry(0.13,0.15,0.12,8),0xffffff,mat(x,0.45,z)))};
  cone(0,-h-1.5);cone(-P.S/2,info.lights.navL[2]+0.5);cone(P.S/2,info.lights.navR[2]+0.5);cone(0,h+1.2);
  const r={s:merge(S),t:merge(TR),l:merge(LIFT),sc:merge(SC),sill:sillPax,catBase:1.3,zCat,rx,cg0:-h+cg[0]};GSEC[k]=r;return r}
 function buildGSE3(o){const a=o.a;const remote=!(a.brs&&a.brs.length)&&!(a.stand&&a.stand.kind==='GATE');const g=gseParts(a.type,remote);
  const G=new THREE.Group();const ms=new THREE.Mesh(g.s,gseMat);ms.castShadow=true;G.add(ms);
  const tr=new THREE.Group();const mt=new THREE.Mesh(g.t,gseMat);mt.castShadow=true;tr.add(mt);tr.position.set(g.rx+9,0,g.cg0+3.5);G.add(tr);
  const lf=new THREE.Mesh(g.l,gseMat);lf.castShadow=true;G.add(lf);
  const sc=new THREE.Mesh(g.sc,gseMat);sc.position.y=1.25;G.add(sc);
  o.body.add(G);o.gse=G;o.gseT=tr;o.gseL=lf;o.gseSc=sc;o.gseG=g;o.gseRemote=remote}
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
   // place: the shown heading follows softly, nose wheel angle and wheel speed follow from the motion
   const sp=api.speed?api.speed():1,dS=dt*sp;let hd=a.h;
   if(o.glb&&a.act){const e=ad(a.h,o.H);if(Math.abs(e)>25)o.H=a.h;else{const b=o.H;o.H=o.H+e*(1-Math.exp(-dS/.28));if(dS>0){const w=ad(o.H,b)*D2R/dS,P=AC3D.SPEC[a.type]||AC3D.SPEC.A320,v=a.v;const want=air?0:Math.abs(v)>.25?clamp(Math.atan(P.gear.wb*w/v),-1.15,1.15):o.steer;o.steer+=clamp(want-o.steer,-dS*.7,dS*.7)*Math.min(1,dS*9+.02);
      o.acc=lerp(o.acc||0,clamp((v-(o.v0??v))/dS,-3,3),Math.min(1,dS*2.2));o.v0=v;o.roll=(air?(o.roll||0)*(1-dS*.25):v)}}hd=o.H;
    if(o.steerG)o.steerG.rotation.y=-o.steer;for(const w of o.wheels)w.G.rotation.x-=(o.roll||0)*dS/w.r}
   const nod=o.glb&&!air?clamp(-(o.acc||0)*.42,-.7,.7):0;
   const alt=a.alt*0.3048;o.root.position.set(a.x,alt,a.y);o.root.rotation.set(0,-hd*D2R,0);
   const pz=o.I.gearMainZ;o.pitch.position.set(0,0,pz);o.body.position.set(0,0,-pz);o.pitch.rotation.set((S.pitch-nod*-1)*D2R,0,S.bank*D2R,'YXZ');
   if(o.glb){const D=camera.position.distanceTo(o.root.position)/(50/camera.fov),f=D>(o.isFar?165:180)+T.L*2.6;o.mesh.visible=!f;o.isFar=f;o.sh.visible=!f}
   // doors: open while the ground vehicles or the bridge are at the aircraft, shut before it is pushed back
   if(o.doors&&o.doors.length){const want=(a.gseO||0)>.5&&(!a.act||st==='atStand')?1:0,first=o.dk==null;if(first)o.dk=want;else if(o.dk!==want)o.dk=clamp(o.dk+Math.sign(want-o.dk)*dS/9,0,1);if(first||o.dkS!==o.dk){o.dkS=o.dk;const P=AC3D.SPEC[a.type]||AC3D.SPEC.A320,sill=P.c0+P.Hf/2-.42,far=!(a.brs&&a.brs.length)&&!(a.stand&&a.stand.kind==='GATE');o.doors.forEach((d,i)=>{const use=d.n==='tuerL2'?far&&sill>2.55:d.n==='tuerR2'?sill>2.75:true;/* the rear doors need stairs or the catering truck */ACGLB.openDoor(d,use?clamp(o.dk*1.5-(i%3)*.25,0,1):0)})}}
   if(o.detailed){const far=o.glb?o.isFar:camera.position.distanceTo(o.root.position)>140+T.L*2.5;if(o.mesh.userData.lo){o.mesh.visible=!far;o.mesh.userData.lo.visible=far}for(const f of o.flaps)f.G.visible=!far;for(const f of o.spoils)f.G.visible=!far;const g=S.gear;for(const q of o.gears){q.G.rotation[q.axis]=q.dir*(1-g)*Math.PI/2;q.G.visible=g>0.02}if(o.bay)o.bay.visible=g>0.02;
    for(const f of o.flaps)f.G.quaternion.setFromAxisAngle(f.axis,S.flap*D2R);for(const f of o.spoils)f.G.quaternion.setFromAxisAngle(f.axis,-S.spoil*45*D2R);
    const on=a.act&&st!=='parked'&&st!=='atStand';const L=o.L,tt=t+a.id*0.37;
    L.navL.visible=L.navR.visible=on;L.bcnT.visible=L.bcnB.visible=on&&(tt%1)<0.12;
    const ts=tt%1.3,strobe=on&&['roll','climb','final','rollout','ga','lined'].includes(st)&&(ts<0.05||(ts>0.14&&ts<0.19));L.strL.visible=L.strR.visible=L.strT.visible=strobe;
    L.landL.visible=L.landR.visible=on&&['final','rollout','roll','climb','ga','lined'].includes(st)&&a.alt<3000||on&&Licht.S.night>.4&&Math.abs(a.v)>.3}
   // tug
   const tugOn=st==='pushwait'||st==='push'||(a.tugOff&&api.simT()-a.tugOff<14);
   if(tugOn&&!ground){if(!o.tug)o.tug=makeTug();const hr=a.h*D2R,fx=Math.sin(hr),fy=-Math.cos(hr);let d=T.L/2+4.6,side=0,op=1;
    if(st==='pushwait')d+=clamp((a.pushT-api.simT())/10,0,1)*40;
    if(st!=='push'&&st!=='pushwait'){const k2=(api.simT()-a.tugOff)/14;d+=k2*10;side=k2*30}
    o.tug.position.set(a.x+fx*d+(-fy)*side,0,a.y+fy*d+fx*side);o.tug.rotation.y=-a.h*D2R+(side?0.6:0)}
   else if(o.tug){scene.remove(o.tug);o.tug=null}
   // ground vehicles at the stand
   const gv=(a.gseO||0)>0.5&&!a.act||st==='atStand';if(gv&&o.gse&&o.gseRemote!==(!(a.brs&&a.brs.length)&&!(a.stand&&a.stand.kind==='GATE'))){o.body.remove(o.gse);o.gse=null}
   if(ground&&o.gse){o.body.remove(o.gse);o.gse=null}if(gv&&!o.gse&&!ground)buildGSE3(o);if(o.gse){o.gse.visible=gv;if(gv){// baggage train shuttles out and back, catering box rises to the door
     const k=((t*0.018+a.id*0.137)%1),u=k<0.5?k*2:2-k*2,e=u*u*(3-2*u);o.gseT.position.x=o.gseG.rx+9+e*26;o.gseT.rotation.y=k<0.5?0:Math.PI;
     const lk=(Math.sin(t*0.05+a.id)+1)/2;const lh=Math.max(0,(o.gseG.sill-1.3)*Math.min(1,lk*1.6));o.gseL.position.y=lh;o.gseSc.scale.y=Math.max(0.05,lh);o.gseSc.visible=lh>0.1}}}
  for(const[a,o]of AC3)if(!seen.has(a)){scene.remove(o.root);if(o.tug)scene.remove(o.tug);AC3.delete(a)}}

 // ---------- selection ring & labels ----------
 const ring=new THREE.Mesh(new THREE.RingGeometry(1,1.12,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x33e6ff,transparent:true,opacity:0.55,depthWrite:false}));scene.add(ring);
 const labels=document.createElement('div');labels.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';host.appendChild(labels);const LBL=new Map();
 // ---------- display boards at the gates: number, flight, status ----------
 const GB=(()=>{const S=(api.stands||[]).filter(s=>/^Gate/.test(s.n));if(!S.length||!api.gateInfo)return null;const NX=8,TW=256,TH=160,NY=Math.ceil(S.length/NX),cv2=document.createElement('canvas');cv2.width=NX*TW;cv2.height=NY*TH;const x=cv2.getContext('2d'),tex=new THREE.CanvasTexture(cv2);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=8;
  const P=[],U=[],body=[],W2=2.1,H2=1.31,q=(o,r,u,y,l,h,a,b)=>[[-l,-h,a[0],b[1]],[l,-h,a[1],b[1]],[l,h,a[1],b[0]],[-l,-h,a[0],b[1]],[l,h,a[1],b[0]],[-l,h,a[0],b[0]]].forEach(([i,j,uu,vv])=>{P.push(o[0]+r[0]*i,y+j,o[1]+r[1]*i);U.push(uu,vv)});
  S.forEach((s,i)=>{const h=s.h*D2R,d=[Math.sin(h),-Math.cos(h)],r=[-d[1],d[0]],c=[s.p[0]+d[0]*12.5+r[0]*7.5,s.p[1]+d[1]*12.5+r[1]*7.5],cx=i%NX,cy=i/NX|0;/* the pilot sees it: front towards the stand */q([c[0]-d[0]*.17,c[1]-d[1]*.17],r,0,6.2,W2,H2,[cx/NX,(cx+1)/NX],[1-cy/NY,1-(cy+1)/NY]);
   const b=new THREE.BoxGeometry(W2*2+.24,H2*2+.24,.3),m=new THREE.BoxGeometry(.24,5.0,.24),f=new THREE.BoxGeometry(1.0,.35,1.0);b.translate(0,6.2,0);m.translate(0,2.5,.02);f.translate(0,.17,0);for(const g of[b,m,f]){g.rotateY(Math.atan2(r[1]*-1,r[0]));g.translate(c[0],0,c[1]);body.push(g)}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();const face=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,color:0xffffff}));face.name='gatetafel';scene.add(face);
  let n=0;for(const b of body)n+=b.index.count;const bp=new Float32Array(n*3),bn=new Float32Array(n*3);let k=0;for(const b of body){const a=b.toNonIndexed();bp.set(a.attributes.position.array,k);bn.set(a.attributes.normal.array,k);k+=a.attributes.position.array.length}const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(bp,3));bg.setAttribute('normal',new THREE.BufferAttribute(bn,3));const bm=new THREE.Mesh(bg,new THREE.MeshStandardMaterial({color:0x23282c,roughness:.6,metalness:.2}));bm.castShadow=true;scene.add(bm);
  const old=[],C={ab:'#ffb52e',an:'#58c8ff',frei:'#59d98a',ruhe:'#aab4ba'};let tm=-9;
  const upd=now=>{if(now-tm<1.5)return;tm=now;let ch=false;S.forEach((s,i)=>{const[a,b,c]=api.gateInfo(s.n),key=a+b+c;if(old[i]===key)return;old[i]=key;ch=true;const X=i%NX*TW,Y=(i/NX|0)*TH;x.fillStyle='#070a0c';x.fillRect(X,Y,TW,TH);x.fillStyle='#ffd21f';x.fillRect(X+8,Y+8,TW-16,72);x.fillStyle='#0a0a0a';x.textAlign='center';x.textBaseline='middle';x.font='700 66px Arial,sans-serif';x.fillText(s.n.replace('Gate ',''),X+TW/2,Y+47);x.fillStyle='#fff';x.font='700 29px Arial,sans-serif';x.fillText(a,X+TW/2,Y+103,TW-14);x.fillStyle=C[c];x.font='700 27px Arial,sans-serif';x.fillText(b,X+TW/2,Y+137,TW-14)});if(ch)tex.needsUpdate=true;const n=Licht.S.night||0;face.material.color.setScalar((.9-.55*n)*(post?1.6:1))};
  return{upd,face}})();
 const GOAL=new Map();function updLabels(){if(GB)GB.upd(performance.now()/1000);const v=new THREE.Vector3();const seen=new Set();
  for(const a of api.AC()){if(api.known?!api.known(a):!a.act)continue;const req=api.rq?api.rq(a):a.req;seen.add(a);let el=LBL.get(a);if(!el){el=document.createElement('div');el.style.cssText='position:absolute;transform:translate(14px,-50%);background:#0d1512cc;color:#e8f1ec;font:600 11.5px/1.25 "JetBrains Mono",monospace;padding:3px 6px;border-radius:5px;white-space:nowrap;pointer-events:auto;cursor:pointer';el.onpointerdown=e=>{e.stopPropagation();api.select(a)};labels.appendChild(el);LBL.set(a,el)}
   v.set(a.x,a.alt*0.3048+a.T.fw*2.5,a.y);const d=v.distanceTo(camera.position);v.project(camera);
   if(v.z>1||d>14000){el.style.display='none';continue}el.style.display='';el.style.left=((v.x+1)/2*W())+'px';el.style.top=((1-v.y)/2*H())+'px';
   const sel=api.sel()===a;const col=sel?'#fff':req?'#ffcf4a':a.kind==='arr'?'#7ee2a8':'#7cc4ff';const go=a.stand&&api.standText?(a.kind==='arr'?'➜ '+api.standText(a.stand):a.st==='atStand'||a.remote?api.standText(a.stand)+(a.remote?' · rollt selbst':' · Pushback'):''):'';const txt=`${req?'⚑ ':''}${a.cs} ${a.type}|${Math.round(Math.abs(a.v)/0.5144)} KT${a.alt>5?' · '+Math.round(a.alt)+' FT':''}|${go}|${a.stand&&a.stand.kind==='GATE'?1:0}`;
   if(el._t!==txt+col){el._t=txt+col;const[l1,l2,l3,l4]=txt.split('|');el.innerHTML='';const b1=document.createElement('div');b1.textContent=l1;b1.style.color=col;const b2=document.createElement('div');b2.textContent=l2;b2.style.color='#b9cbc2';b2.style.fontWeight='500';el.append(b1,b2);if(l3){const b3=document.createElement('div');b3.textContent=l3;b3.style.cssText='margin:2px -3px 0;padding:1px 5px;border-radius:3px;color:#fff;font-weight:700;background:'+(l4==='1'?'#1f6fc4':'#1f8a4c');el.append(b3)}}}
  // signs above the stands that arrivals on the ground are heading for
  const used=new Set();for(const a of api.AC()){if(!api.wantsGate||!(api.wantsGate(a)||a===api.sel()&&a.act&&a.kind==='arr'&&a.stand))continue;used.add(a);let el=GOAL.get(a);if(!el){el=document.createElement('div');el.style.cssText='position:absolute;transform:translate(-50%,-100%);color:#fff;font:700 13px/1.2 Barlow,sans-serif;padding:4px 9px;border-radius:6px;white-space:nowrap;pointer-events:none;text-align:center;box-shadow:0 2px 8px #0006;border:2px solid #fff';labels.appendChild(el);GOAL.set(a,el)}
   const s=a.stand;v.set(s.p[0],16,s.p[1]);const d=v.distanceTo(camera.position);v.project(camera);if(v.z>1||d>9000){el.style.display='none';continue}el.style.display='';el.style.left=((v.x+1)/2*W())+'px';el.style.top=((1-v.y)/2*H())+'px';const t=api.standText(s)+' ▾ '+a.cs;if(el._t!==t){el._t=t;el.textContent=t;el.style.background=s.kind==='GATE'?'#1f6fc4':'#1f8a4c'}}
  for(const[a,el]of GOAL)if(!used.has(a)){el.remove();GOAL.delete(a)}
  for(const[a,el]of LBL)if(!seen.has(a)){el.remove();LBL.delete(a)}}

 // ---------- camera ----------
 const C={mode:'tower',yaw:-62,pitch:-3,fov:42,tx:300,ty:-300,dist:1800,oyaw:20,opitch:32};
 function towerPos(){const t=api.tower||[738,472,42];return new THREE.Vector3(t[0],t[2]-2.6,t[1])}
 function applyCamera(){if(towerG)towerG.visible=C.mode!=='tower';if(ground&&!ground.noTower)ground.tower.visible=C.mode!=='tower';for(const k of['yaw','pitch','fov','tx','ty','dist','oyaw','opitch'])if(!isFinite(C[k]))C[k]={yaw:-62,pitch:-3,fov:42,tx:300,ty:-300,dist:1800,oyaw:20,opitch:32}[k];
  if(C.mode==='tower'){camera.position.copy(towerPos());camera.fov=C.fov;const y=C.yaw*D2R,p=C.pitch*D2R;const d=new THREE.Vector3(Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p));camera.lookAt(camera.position.clone().add(d))}
  else{let tx=C.tx,ty=C.ty,tz=0;if(C.mode==='follow'&&api.sel()){const a=api.sel();tx=a.x;ty=a.y;tz=a.alt*0.3048;C.tx=tx;C.ty=ty}
   {const q=clamp((70-C.dist)/50,0,1);tz+=3.9*q*q*(3-2*q)}// close up: aim at window height instead of the ground
   camera.fov=50;const y=C.oyaw*D2R,p=C.opitch*D2R;camera.position.set(tx+Math.sin(y)*Math.cos(p)*C.dist,tz+Math.sin(p)*C.dist+2,ty-Math.cos(y)*Math.cos(p)*C.dist);camera.lookAt(tx,tz,ty)}
  camera.updateProjectionMatrix();
  const f=new THREE.Vector3();camera.getWorldDirection(f);const tgt=C.mode==='tower'?camera.position.clone().add(f.multiplyScalar(500)):new THREE.Vector3(C.tx,0,C.ty);tgt.y=0;
  sun.target.position.copy(tgt);sun.position.copy(tgt).add(sunDir.clone().multiplyScalar(1500));
  const span=C.mode==='tower'?520:clamp(C.dist*0.6,150,900);sc.left=-span;sc.right=span;sc.top=span;sc.bottom=-span;sc.updateProjectionMatrix();
  // the wide map covers 5 km and is only redrawn when the view has moved on, or now and then for the moving aircraft
  if(sun2.visible&&(Math.hypot(tgt.x-far2.x,tgt.z-far2.z)>420||++far2.n>90)){far2.n=0;far2.x=tgt.x;far2.z=tgt.z;sun2.target.position.set(tgt.x,0,tgt.z);sun2.position.copy(sun2.target.position).add(sunDir.clone().multiplyScalar(4500));sun2.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true}}
 // input
 const ptr=new Map();let drag=null,pinch=null,moved=0;
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=0;if(ptr.size===2){const[a,b]=[...ptr.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),fov:C.fov,dist:C.dist}}else drag={x:e.clientX,y:e.clientY,btn:e.button,shift:e.shiftKey,yaw:C.yaw,pitch:C.pitch,oyaw:C.oyaw,opitch:C.opitch,tx:C.tx,ty:C.ty}});
 cv.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptr.size===2&&pinch){const[a,b]=[...ptr.values()];const r=pinch.d/Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1]));if(C.mode==='tower')C.fov=clamp(pinch.fov*r,6,75);else C.dist=clamp(pinch.dist*r,5,30000);moved=99;return}
  if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;moved=Math.max(moved,Math.hypot(dx,dy));if(e.pointerType==='mouse')return;const k=C.mode==='tower'?C.fov/H():0.3;
  if(C.mode==='tower'){C.yaw=drag.yaw-dx*k;C.pitch=clamp(drag.pitch+dy*k,-60,30)}
  else if(drag.btn===2||drag.shift){C.mode='free';const y=C.oyaw*D2R,s=C.dist/H()*1.2;C.tx=drag.tx-(dx*Math.cos(y)+dy*Math.sin(y)*0)*s-dy*Math.sin(y)*s;C.ty=drag.ty-(dx*Math.sin(y))*s+dy*Math.cos(y)*s}
  else{C.oyaw=drag.oyaw-dx*0.3;C.opitch=clamp(drag.opitch+dy*0.25,3,85)}});
 const up=e=>{if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);if(ptr.size<2)pinch=null;if(ptr.size===0){if(moved<6&&drag){const r=cv.getBoundingClientRect();pick(e.clientX-r.left,e.clientY-r.top)}drag=null}};
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
 cv.addEventListener('wheel',e=>{e.preventDefault();const f=Math.exp(e.deltaY*0.0012);if(C.mode==='tower')C.fov=clamp(C.fov*f,6,75);else C.dist=clamp(C.dist*f,5,30000)},{passive:false});
 function pick(px,py){const v=new THREE.Vector3();let best=null,bd=40;for(const a of api.AC()){if(!a.act)continue;v.set(a.x,a.alt*0.3048+a.T.fw,a.y).project(camera);if(v.z>1)continue;const sx=(v.x+1)/2*W(),sy=(1-v.y)/2*H();const d=Math.hypot(sx-px,sy-py);if(d<bd){bd=d;best=a}}api.select(best)}
 // ---------- picture pipeline, weather and particles ----------
 const WX=GX?GX.weather():null,PT=GX?GX.particles(scene):null;let post=null,postBusy=false;if(WX)WX.set(api.weather?api.weather():'schoen');
 const FOG0=scene.fog.color.clone(),FOGG=new THREE.Color(0x9aa2a8),SUN0=sun.color.clone(),SUNG=new THREE.Color(0xdfe6ee);
 async function setTier(k){if(postBusy||!alive)return;postBusy=true;tier=k;try{const old=post;const p=GX&&GX.LEVEL[k]?await GX.create({renderer,scene,camera,sunDir,noise:noiseTex,level:k}):null;if(!alive){p&&p.dispose();return}post=p;old&&old.dispose();HB=post?3:1;
   const m=post?post.L.shadow:2048;if(sun.shadow.mapSize.x!==m){sun.shadow.mapSize.set(m,m);sun.shadow.map&&sun.shadow.map.dispose();sun.shadow.map=null}sun2.visible=!!post;far2.x=1e9;renderer.toneMapping=post?THREE.NoToneMapping:THREE.ACESFilmicToneMapping;renderer.shadowMap.needsUpdate=true;
   lmat.color.setScalar(HB);rpts.material.color.setScalar(HB);setPR(post?post.L.pr:WEAK?1.5:DPR()>1?1.5:1);FR.cap=9;FR.size=true;api.gfxNow&&api.gfxNow(post?k:'niedrig',want==='auto')}
  catch(e){console.warn('Grafik',e);post=null;HB=1;sun2.visible=false;lmat.color.setScalar(1);rpts.material.color.setScalar(1);renderer.toneMapping=THREE.ACESFilmicToneMapping;api.gfxNow&&api.gfxNow('niedrig',false)}finally{postBusy=false}}
 let envK=1,envT=0;const E0=new THREE.Vector3(),HD=new THREE.Color(0xd8e8ff),HN=new THREE.Color(0xc3cfe8),J0=new THREE.Vector3(),JQ=new THREE.Quaternion();
 // time of day: sun and moon, sky light, lamps, reflections on paint and glass
 function daylight(t,s){const Z=Licht;Z.set(api.hour?api.hour():13);Z.U.uT.value=t%3600;const w0=Math.min(1,s.dark*1.4),n=Z.S.night,D=Z.U.uDay.value,C=Z.U.uSC.value;sunDir.copy(Z.U.uSD.value);
  sun.color.r*=C.x;sun.color.g*=C.y;sun.color.b*=C.z;const d=(D.x+D.y+D.z)/3,k=hemi.intensity;hemi.color.copy(HD).lerp(HN,n);const h=hemi.color;hemi.intensity=k*Math.max(d,post?.012+.012*w0:.10);h.r*=D.x/d;h.g*=D.y/d;h.b*=D.z/d;
  E0.set(h.r,h.g,h.b).multiplyScalar(hemi.intensity*.85);E0.x+=sun.color.r*sun.intensity*.35;E0.y+=sun.color.g*sun.intensity*.35;E0.z+=sun.color.b*sun.intensity*.35;
  Z.U.uTS.value.set(sun.color.r,sun.color.g,sun.color.b).multiplyScalar(sun.intensity*.92);Z.U.uTA.value.set(h.r,h.g,h.b).multiplyScalar(hemi.intensity*1.05);
  const w=Math.min(1,s.dark+s.fog*300),q=Math.max(w,n);lmat.opacity=.38+.55*q;if(post){lmat.color.setScalar(1+1.6*w*(1-n)+.6*n);lmat.size=(2.4+1.9*n)*Math.max(1,PR*.8);rpts.material.color.setScalar(1.5+1.5*w*(1-n)-.5*n)}if(town){town.visible=n>.03;town.material.opacity=n*.85;town.material.size=7*PR/1;town.material.color.setScalar(post?.9:1)}
  /* the edges of everything are mixed with the background: it has to be as dark as the sky */if(post)scene.background.multiplyScalar(.006+.994*d);ring.material.opacity=.55-.25*n;ring.material.color.setHex(0x33e6ff).multiplyScalar(1-.86*n);
  if(!post){const f=.05+.95*d;scene.fog.color.multiplyScalar(f);scene.background.copy(scene.fog.color);scene.userData.dome.material.color.multiplyScalar(f);renderer.toneMappingExposure=1.05+1.6*n}
  // reflections come from a picture of the day sky: dim them with the light
  const e=.012+.988*Math.min(1,d);if(Math.abs(e-envK)>.012||n>0&&t-envT>1||t-envT>5){envK=e;envT=t;const f=m=>{if(m.envMap){if(m.userData.e0==null)m.userData.e0=m.envMapIntensity;m.envMapIntensity=m.userData.e0*e}if(m.userData.nacht)m.emissiveIntensity=m.userData.nacht*n*(post?1:1.6)};scene.traverse(o=>{if(o.material)Array.isArray(o.material)?o.material.forEach(f):f(o.material)})}
  if(!post)return;
  // the nearest landing and taxi lights, and the nearest hot exhausts
  const L=post.lamps,X=post.jets;L.e0.copy(E0);L.n=X.n=0;const A=[];for(const o of AC3.values())if(o.a.act&&o.detailed)A.push([o.root.position.distanceToSquared(camera.position),o]);A.sort((a,b)=>a[0]-b[0]);
  for(const[r2,o]of A){const a=o.a,P=AC3D.SPEC[a.type]||AC3D.SPEC.A320,st=a.st,p=o.root.position,h=a.h*D2R,fx=Math.sin(h),fz=-Math.cos(h),half=P.L?P.L/2:a.T.L/2;
   if(n>.02&&L.n<10&&o.L&&o.L.landL.visible&&a.alt<900){const big=['final','rollout','roll','climb','ga','lined'].includes(st),i=L.n++;L.p[i].set(p.x+fx*half*.8,p.y+2.6,p.z+fz*half*.8,big?1.5:.7);const y=-.055,l=Math.hypot(1,y);L.d[i].set(fx/l,y/l,fz/l,big?.95:.90)}
   if(r2<810000&&P.eng&&X.n<8&&!['parked','atStand','pushwait','push'].includes(st)){const pw=['roll','climb','ga'].includes(st)?1:.42;JQ.copy(o.root.quaternion);for(const x of P.eng.x)for(const k of[-1,1]){if(X.n>=8)break;const i=X.n++;J0.set(k*x,P.eng.rear?a.T.fw*.35+2.6:P.eng.d*.5+P.eng.cl,P.eng.rear?half*.72:3.2).applyQuaternion(JQ).add(p);X.p[i].set(J0.x,J0.y,J0.z,pw);X.d[i].set(0,0,1).applyQuaternion(JQ)}}
   if(L.n>=10&&X.n>=8)break}}
 function applyWeather(dt){if(!WX)return;if(api.gfx&&api.gfx()!==want&&!postBusy){want=api.gfx();setTier(want==='auto'?(WEAK?'niedrig':'hoch'):want)}
  WX.step(api.weather?api.weather():'schoen',dt);const s=WX.s,g=Math.min(1,s.dark*1.5);sun.intensity=(post?1.95:1.55)*s.sun+.02;sun.color.copy(SUN0).lerp(SUNG,g);hemi.groundColor.setHex(post?0x6c675a:0x6f7d52);hemi.intensity=((post?.54:.62)+.62*(1-s.sun))*s.amb*(1-.35*s.dark)+s.flash*.9;
  scene.fog.color.copy(FOG0).lerp(FOGG,g);/* without the pipeline the scene's own fog has to show bad weather */scene.fog.far=post?1e9:Math.min(42000,3/(s.fog+7.2e-5));scene.fog.near=post?9e8:scene.fog.far*.05;scene.background.copy(scene.fog.color);
  const d=scene.userData.dome;d.visible=!post;d.material.color.setRGB(1-.22*g,1-.32*g,1-.4*g);const q=Math.min(1,s.dark+s.fog*300);lmat.opacity=.38+.55*q;if(post){lmat.color.setScalar(1+1.6*q);rpts.material.color.setScalar(1.5+1.5*q)}daylight(performance.now()/1000,s)}
 // toolbar
 const bar=document.createElement('div');bar.style.cssText='position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:6px;z-index:3';
 const mk=(id,txt,fn)=>{const b=document.createElement('button');b.textContent=txt;b.dataset.m=id;b.style.cssText='min-height:36px;border-radius:9px;border:0;padding:0 12px;font:600 14px Barlow,sans-serif;background:#0d1512d9;color:#fff;cursor:pointer';b.onclick=fn;bar.appendChild(b);return b};
 const setMode=m=>{if(m==='follow'&&!api.sel()){api.status&&api.status('Zuerst ein Flugzeug auswählen');setTimeout(()=>api.status&&api.status(''),1800);return}C.mode=m;if(m==='free'){C.dist=Math.max(C.dist,600)}if(m==='follow'){C.dist=Math.min(C.dist,180);C.opitch=14}for(const b of bar.children)b.style.background=b.dataset.m===m?'#1f9d63':'#0d1512d9'};
 mk('tower','🗼 Tower',()=>setMode('tower'));mk('free','🛰 Frei',()=>setMode('free'));mk('follow','🎥 Folgen',()=>setMode('follow'));mk('x','2D',()=>api.exit());host.appendChild(bar);setMode('tower');
 const hint=document.createElement('div');hint.dataset.k=1;hint.style.cssText='position:absolute;left:50%;bottom:62px;transform:translateX(-50%);background:#0d1512cc;color:#fff;font:500 13px Barlow;padding:5px 12px;border-radius:99px;pointer-events:none';hint.textContent='W/A/S/D: bewegen · Q/E: drehen · R/F: neigen · Shift: schneller · Mausrad: zoomen · Klick: Flugzeug wählen';host.appendChild(hint);setTimeout(()=>hint.remove(),12000);

 // ---------- loop ----------
 const ro=new ResizeObserver(()=>{FR.size=true});ro.observe(host);
 // keyboard camera: W/S forward/back, A/D sideways, Q/E rotate, R/F tilt, Shift = faster, mouse wheel = zoom
 const KEYS=new Set();const typing=()=>{const a=document.activeElement;return a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT'||a.isContentEditable)};
 const kd=e=>{if(typing()||e.ctrlKey||e.metaKey||e.altKey||(api.pttKey&&e.code===api.pttKey()))return;const k=e.key.toLowerCase();if('wasdqerf'.includes(k)&&k.length===1){KEYS.add(k);e.preventDefault()}if(e.key==='Shift')KEYS.add('shift')};
 const ku=e=>{const k=e.key.toLowerCase();KEYS.delete(k);if(e.key==='Shift')KEYS.delete('shift')};
 const blur=()=>KEYS.clear();addEventListener('keydown',kd);addEventListener('keyup',ku);addEventListener('blur',blur);
 function keyCam(dt){if(!KEYS.size||(KEYS.size===1&&KEYS.has('shift')))return;const f=(KEYS.has('w')?1:0)-(KEYS.has('s')?1:0),r=(KEYS.has('d')?1:0)-(KEYS.has('a')?1:0),rot=(KEYS.has('e')?1:0)-(KEYS.has('q')?1:0),tilt=(KEYS.has('r')?1:0)-(KEYS.has('f')?1:0);const fast=KEYS.has('shift')?3:1;
  if(C.mode==='tower'){// standing in the cab: Q/E and A/D look around, W/S and R/F tilt
   C.yaw+=(rot+r)*45*dt*fast*(C.fov/50);C.pitch=clamp(C.pitch+(f+tilt)*25*dt*(C.fov/50),-60,30);return}
  if(C.mode==='follow'&&(f||r))setMode('free');
  C.oyaw+=rot*70*dt*fast;C.opitch=clamp(C.opitch+tilt*35*dt,3,85);
  const v=Math.max(25,C.dist*0.9)*dt*fast,y=C.oyaw*D2R;// forward = from camera towards the target on the ground
  C.tx+=(-Math.sin(y)*f-Math.cos(y)*r)*v;C.ty+=(Math.cos(y)*f-Math.sin(y)*r)*v}
 const FR={n:0,acc:0,c:0,skip:0};renderer.shadowMap.needsUpdate=true;if(GX&&GX.LEVEL[tier])setTier(tier);
 function frame(dt){if(!alive)return;if(resOf()!==res){res=resOf();setPR(post?post.L.pr:1.5);FR.cap=9;FR.size=true}if(FR.size){FR.size=false;if(res!=='auto')setPR(1);api.resNow&&api.resNow(Math.round(W()*PR)+' × '+Math.round(H()*PR));renderer.setPixelRatio(PR);renderer.setSize(W(),H());camera.aspect=W()/H();camera.updateProjectionMatrix()}/* resizing clears the picture: only right before drawing */const t=performance.now()/1000;keyCam(Math.min(dt,0.1));
  for(const o of B3)updBridge(o);
  updAircraft(dt,t);drawFar();if(ground)ground.frame(dt*api.speed(),api.simT()+t*.05,AC3.values());
  // windsocks sway, PAPI colours, approach "rabbit"
  for(let i=0;i<socks.length;i++){const s=socks[i];s.rotation.z=Math.sin(t*1.3+i)*0.05;s.rotation.y=-(230*D2R)+Math.sin(t*0.7)*0.06}
  for(const p of papis){const dx=camera.position.x-p.x,dz=camera.position.z-p.y;const ang=Math.atan2(camera.position.y,Math.hypot(dx,dz))/D2R;const th=[p.ang+0.5,p.ang+0.17,p.ang-0.17,p.ang-0.5];for(let k=0;k<4;k++)p.lights[k].material.color.setHex(ang>th[k]?0xffffff:0xff2a2a).multiplyScalar(Math.sqrt(HB)*.8)}
  const ph=(t*2)%1;rabbit.forEach((r,i)=>{const on=Math.abs(1-(r[3]-330)/600-ph)<0.04;rcol[i*3]=rcol[i*3+1]=rcol[i*3+2]=on?1:0});rg.attributes.color.needsUpdate=true;
  const s=api.sel();if(s&&s.act){ring.visible=true;ring.position.set(s.x,s.alt*0.3048+0.3,s.y);const r=s.T.S*0.62;ring.scale.set(r,1,r)}else ring.visible=false;
  applyCamera();applyWeather(Math.min(dt,.1));if(GR)GR.update(camera,t,post?tier:'',WX?.3+.35*WX.s.dark:.35);if(PT)PT.step(dt*Math.min(4,api.speed()),t,WX,camera,AC3.values(),AC3D.SPEC);FR.n++;if(FR.n%2===0)renderer.shadowMap.needsUpdate=true;Licht.U.uIA.value=post?0:1;if(post)post.render(WX,t);else renderer.render(scene,camera);if(FR.n%2===0)updLabels();
  // adaptive resolution: keep the frame rate up on slower machines
  FR.acc+=dt;FR.c++;if(FR.acc>2){const fps=FR.c/FR.acc;FR.acc=0;FR.c=0;const low=fps<40;FR.lo=low?(FR.lo||0)+1:0;FR.hi=fps>58?(FR.hi||0)+1:0;let np=PR;if(res==='auto'){if(FR.up){if(fps<56){FR.cap=FR.up;np=FR.up}FR.up=0}else if(FR.lo>1)np=Math.max(0.7,PR-0.15);else if(FR.hi>4&&PR+.05<Math.min(PR_MAX,FR.cap||9)){np=Math.min(PR_MAX,PR+.15);FR.up=PR}}if(np!==PR)FR.lo=FR.hi=0;if(want==='auto'&&post&&PR<=.71&&FR.lo>2&&fps<32){FR.lo=0;setTier(tier==='hoch'?'mittel':'niedrig')}if(Math.abs(np-PR)>0.01){PR=np;FR.size=true}}}
 return{C,scene,camera,frame,get tier(){return post?tier:'niedrig'},wx:WX,parts:PT,get post(){return post},renderer,AC3:()=>AC3.values(),destroy(){alive=false;post&&post.dispose();PT&&PT.dispose();removeEventListener('keydown',kd);removeEventListener('keyup',ku);removeEventListener('blur',blur);ro.disconnect();renderer.dispose();cv.remove();labels.remove();bar.remove();hint.remove()},setMode};
}};
})();
