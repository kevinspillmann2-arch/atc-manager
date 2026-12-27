/* ATC Manager – ground vehicles, jet bridges, control tower and roof equipment (models/flughafen/boden.gz, made by tools/flughafen/boden.py).
   Everything is drawn instanced: one draw call per part, however many there are. */
(function(){
'use strict';
const D2R=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
/** paint with roughness and metalness stored per vertex (attribute rm) */
function pbr(env){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,envMap:env||null,envMapIntensity:.62,side:THREE.DoubleSide});
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 rm;varying vec2 vRM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRM=rm;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRM;').replace('#include <roughnessmap_fragment>','float roughnessFactor=max(vRM.x,.04);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vRM.y;')};m.customProgramCacheKey=()=>'rm';return m}
async function load(){if(typeof DecompressionStream==='undefined')throw new Error('DecompressionStream fehlt');const r=await fetch('models/flughafen/boden.gz');if(!r.ok)throw new Error('boden.gz');
 const b=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),h=new Uint32Array(b,0,1)[0],J=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,h)));let n=0;for(const k in J)n+=J[k][1];
 const o=4+h,P=new Int16Array(b,o,n*3),N=new Int8Array(b,o+n*6,n*3),C=new Uint8Array(b,o+n*9,n*5),L=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;L[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}
 const G={};for(const k in J){const[s,m]=J[k],p=new Float32Array(m*3),q=new Float32Array(m*3),c=new Float32Array(m*3),rm=new Float32Array(m*2);
  for(let i=0;i<m;i++){for(let j=0;j<3;j++){p[i*3+j]=P[(s+i)*3+j]/600;q[i*3+j]=N[(s+i)*3+j]/127;c[i*3+j]=L[C[(s+i)*5+j]]}rm[i*2]=C[(s+i)*5+3]/255;rm[i*2+1]=C[(s+i)*5+4]/255}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('rm',new THREE.BufferAttribute(rm,2));G[k]=g}
 // far version of a tunnel: a plain box
 {const g=new THREE.BoxGeometry(2.7,2.95,1).toNonIndexed();g.translate(0,1.35,0);const m=g.attributes.position.count;g.deleteAttribute('uv');g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(m*3).map((_,i)=>[.045,.066,.056][i%3]),3));g.setAttribute('rm',new THREE.BufferAttribute(new Float32Array(m*2).map((_,i)=>i%2?.1:.5),2));G.tunnel_f=g}
 return G}
class Fleet{// instanced drawing of many copies; add() between begin() and end()
 constructor(scene,G,mat,cast=true){Object.assign(this,{scene,G,mat,cast,M:{},n:{}})}
 begin(){for(const k in this.n)this.n[k]=0}
 add(k,m){let I=this.M[k];const i=this.n[k]=(this.n[k]||0)+1;if(!I||i>I.cap){const cap=Math.max(16,Math.ceil(i*1.7)),J=new THREE.InstancedMesh(this.G[k],this.mat,cap);J.cap=cap;J.castShadow=this.cast;J.receiveShadow=true;J.frustumCulled=false;J.instanceMatrix.setUsage(THREE.DynamicDrawUsage);if(I){J.instanceMatrix.array.set(I.instanceMatrix.array.subarray(0,(i-1)*16));this.scene.remove(I);I.dispose()}this.scene.add(J);this.M[k]=I=J}
  m.toArray(I.instanceMatrix.array,(i-1)*16)}
 end(){for(const k in this.M){const I=this.M[k];I.count=this.n[k]||0;I.visible=I.count>0;I.instanceMatrix.needsUpdate=true}}
}
const E=new THREE.Euler(0,0,0,'YXZ'),Q=new THREE.Quaternion(),V=new THREE.Vector3(),K=new THREE.Vector3();
const T=(x,y,z,ry=0,rx=0,sx=1,sy=1,sz=1)=>new THREE.Matrix4().compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,0)),K.set(sx,sy,sz));

function create({scene,G,env,api,camera,SPEC,equip}){const mat=pbr(env),F=new Fleet(scene,G,mat),FB=new Fleet(scene,G,mat),A=new THREE.Matrix4(),W=new THREE.Matrix4();
 // ---- control tower
 const tower=new THREE.Mesh(G.tower,mat);tower.position.set(739.8,0,473.5);tower.rotation.y=6*D2R;tower.castShadow=tower.receiveShadow=true;scene.add(tower);
 // ---- roof equipment (static)
 if(equip){const S=new Fleet(scene,G,mat);S.begin();for(const[k,x,y,z,a]of equip)S.add(k,T(x,y,z,a));S.end()}
 // ---- jet bridges: fixed corridor, pivot, two telescoping tunnels, cab that turns towards the door
 const B=api.BRS().map(b=>({b,key:''})),HP=4.4;let camB=new THREE.Vector3(1e9,0,0);
 const run=(k,a,c,n0=4.2)=>{const dx=c[0]-a[0],dz=c[2]-a[2],L=Math.hypot(dx,dz);if(L<.3)return;const n=Math.max(1,Math.round(L/n0)),ry=Math.atan2(dx,dz),rx=-Math.atan2(c[1]-a[1],L),l=Math.hypot(L,c[1]-a[1])/n;for(let i=0;i<n;i++){const t=(i+.5)/n;FB.add(k,T(a[0]+dx*t,a[1]+(c[1]-a[1])*t,a[2]+dz*t,ry,rx,1,1,l))}};
 function bridge(o){const b=o.b,u=b.user;
  if(u&&b.tgt===1&&(o.u!==u||o.st!==u.stand)){o.u=u;o.st=u.stand;const P=SPEC[u.type]||SPEC.A320,i=Math.max(0,(u.brs||[]).indexOf(b)),s=P.doors[Math.min(i,P.doors.length-1)]-P.L/2,h=u.h*D2R,r=P.W/2+1.98;o.ext=[u.x-Math.cos(h)*r-Math.sin(h)*s,u.y-Math.sin(h)*r+Math.cos(h)*s];o.yaw=Math.atan2(-Math.cos(h),-Math.sin(h));o.sill=P.c0+P.Hf/2-.42}
  const c=b.cur,k=c*c*(3-2*c),R=b.retr,e=c>0&&o.ext?[lerp(R[0],o.ext[0],k),lerp(R[1],o.ext[1],k)]:R,hE=c>0&&o.ext?lerp(3.9,o.sill,Math.min(1,k*1.4)):3.9,p=b.pts,n=p.length,near=Math.hypot(e[0]-camera.position.x,e[1]-camera.position.z)<850;
  for(let i=0;i<n-2;i++)run(near?'gang':'tunnel_f',[p[i][0],i?HP:5.0,p[i][1]],[p[i+1][0],HP,p[i+1][1]],3.6);
  const Pv=p[n-2],dx=e[0]-Pv[0],dz=e[1]-Pv[1],L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L,Lr=Math.hypot(R[0]-Pv[0],R[1]-Pv[1]),at=t=>[Pv[0]+ux*t,lerp(HP,hE,clamp(t/L,0,1)),Pv[1]+uz*t];
  if(!near){run('tunnel_f',at(0),at(L),20);FB.add('tunnel_f',T(e[0],hE,e[1],Math.atan2(-ux,-uz),0,1.2,1.05,3));return}
  if(n>2||Lr>6){FB.add('rotunde',T(Pv[0],HP,Pv[1]));FB.add('saeule',T(Pv[0],0,Pv[1],0,0,1,HP-.4,1));FB.add('sockel',T(Pv[0],0,Pv[1]))}
  const lB=Math.max(3,Math.min((Lr+7)*.6,Lr-2.6)),lA=Math.max(3,Math.min((Lr+7)*.6,Lr-3.2),L-lB-1);run('tunnel_a',at(1.9),at(1.9+lA));run('tunnel_b',at(Math.max(.5,L-lB)),at(L-.6));
  const y0=Math.atan2(-ux,-uz),ya=o.yaw==null?y0:y0+wrap(o.yaw-y0)*clamp(k*1.25-.25,0,1),cab=T(e[0],hE,e[1],ya);FB.add('kabine',cab);FB.add('bruecken_treppe',W.multiplyMatrices(cab,T(2.2,-hE,1.8,0,0,1,hE,hE*1.05)).clone());
  const g=at(L-4.6);FB.add('bruecken_bein',T(g[0],1.0,g[2],y0,0,1,g[1]-1.1,1));const mv=o.pe?Math.atan2(e[0]-o.pe[0],e[1]-o.pe[1]):null;if(mv!==null&&Math.hypot(e[0]-o.pe[0],e[1]-o.pe[1])>.02){o.dr=mv;o.pe=e}else if(!o.pe){o.pe=e;o.dr=y0}FB.add('bruecken_fahrwerk',T(g[0],0,g[2],o.dr))}
 function bridges(){let dirty=camera.position.distanceTo(camB)>70;for(const o of B){const b=o.b,k=b.cur.toFixed(4)+(b.user?b.user.id:'');if(k!==o.key){o.key=k;dirty=true}}if(!dirty)return;camB.copy(camera.position);FB.begin();for(const o of B)bridge(o);FB.end()}
 // ---- vehicles around a parked aircraft: [part, local matrix] plus the moving ones
 const SETS={};
 function setFor(type,remote){const id=type+remote;if(SETS[id])return SETS[id];const P=SPEC[type]||SPEC.A320,h=P.L/2,R=P.Hf/2,Hc=P.c0+R,rx=P.W/2,wide=R>2.3,S=[],sillC=Hc-R*.62,sill=Hc-.42,q=(...a)=>S.push(a),cg=P.cg||[P.L*.25,P.L*.65],Y=Math.PI/2;
  const o={S,wide,rx,sill};
  for(const c of cg){const z=-h+c;
   if(!wide){const l=7.6,a=Math.asin(clamp((sillC-.95)/l,-.1,.6)),x0=rx+.12,m=(t,y)=>[x0+Math.cos(a)*l*t,lerp(sillC+.04,.98,t)+y,z];q('foerderband',T(...m(.5,0),Y,a,1,1,l));for(const t of[.62,.85])q('gelaender',T(...m(t,0),Y,a,1,1,1.7));q('foerderband_wagen',T(x0+Math.cos(a)*l*.66,0,z+.25,Y))}
   else{const px=rx+2.75;q('lader',T(px+1.5,0,z,Y));q('ladeplattform',T(px,sillC,z,Y));q('schere',T(px,.75,z,Y,0,1,sillC-1.05,1));q('container',T(px-.1,sillC-.55,z,0,0,.98,1,.82))}}
  const zc=-h+P.doors[P.doors.length-1];if(sill>2.95){const x=rx+4.0;q('catering',T(x,0,zc,Y));o.cat=[x,zc]}
  const en=P.eng,ex=en.rear?rx+4:Math.max(...en.x)+(P.eng.d||2)*.5+2.6,zf=-h+P.wing.le+P.wing.cr*.55,wy=Hc+P.wing.y*R+Math.max(0,ex-rx)*.09;q('tanker',T(ex,0,zf,0));if(wy>3.2)q('tankbuehne',T(ex,Math.min(wy-2.3,3.4),zf+1.4));
  q('strom',T(3.1,0,-h+P.gear.nz-1.4,2.7));for(const[x,z]of[[0,-h-1.6],[-P.S/2-.3,-h+P.wing.le+P.wing.cr*.9+P.S*.12],[P.S/2+.3,-h+P.wing.le+P.wing.cr*.9+P.S*.12],[0,h+1.4],[ex-.4,zf-4.6],[-(ex-1.2),zf-4.6]])q('huetchen',T(x,0,z));
  for(const[x,z,r]of[[rx+2.4,-h+cg[0]-2.1,1.2],[3.9,-h+P.gear.nz+1.2,-.6],[ex-1.9,zf+2.2,2.1]])q('lotse',T(x,0,z,r));
  if(remote){for(const d of[P.doors[0],P.doors[P.doors.length-1]]){const z=-h+d,r=sill*1.35;q('podest',T(-(rx+.9),sill,z,-Y));q('treppe',T(-(rx+1.7),0,z,-Y,0,1,sill,r));q('treppe_wagen',T(-(rx+.6+r*.5),0,z,-Y))}q('bus',T(-(rx+13.5+sill),0,-h+P.doors[0]+7,0))}
  // baggage train: an oval beside the forward hold
  o.loop={x:rx+(wide?12:10.6),z:-h+cg[0]+(wide?4.6:3.2),l:wide?26:22,r:4.6,car:wide?'container':'gepaeckwagen',gap:wide?4.1:3.6};return SETS[id]=o}
 const oval=(c,s)=>{const U=2*c.l+2*Math.PI*c.r;s=((s%U)+U)%U;// starts beside the hold, runs outwards
  if(s<c.l)return[c.x+s,c.z,Math.PI*1.5];s-=c.l;const A=Math.PI*c.r;if(s<A){const a=s/c.r;return[c.x+c.l+Math.sin(a)*c.r,c.z+c.r-Math.cos(a)*c.r,Math.PI*1.5-a]}s-=A;if(s<c.l)return[c.x+c.l-s,c.z+2*c.r,Math.PI*.5];s-=c.l;const a=s/c.r;return[c.x-Math.sin(a)*c.r,c.z+c.r+Math.cos(a)*c.r,Math.PI*.5-a]};
 const MM=new THREE.Matrix4();
 function frame(dt,t,list){bridges();F.begin();
  for(const o of list){const a=o.a,st=a.st,px=o.root.position,d=Math.hypot(px.x-camera.position.x,px.z-camera.position.z);if(d>2600)continue;A.compose(px,o.root.quaternion,K.set(1,1,1));
   // pushback tractor: comes to the nose wheel, pushes, drives away
   const sT=api.simT();if(st==='pushwait'||st==='push'||(a.tugOff&&sT-a.tugOff<16)){const P=SPEC[a.type]||SPEC.A320,nz=-P.L/2+P.gear.nz;let z=0,x=0,ry=0;if(st==='pushwait'){const k=clamp((a.pushT-sT)/11,0,1);z=-k*k*42}else if(st!=='push'){const k=clamp((sT-a.tugOff)/16,0,1);z=-Math.min(1,k*3)*6-k*k*26;x=k*k*38;ry=-clamp((k-.2)*2.2,0,1)*1.05}else ry=o.steer||0;
     F.add('schlepper',MM.multiplyMatrices(A,T(x,0,nz+z,ry)))}
   const gv=((a.gseO||0)>.5&&!a.act)||st==='atStand';if(!gv||d>1300)continue;const remote=!(a.brs&&a.brs.length)&&!(a.stand&&a.stand.kind==='GATE'),q=setFor(a.type,remote);
   if(o.gM!==q||o.gx!==px.x){o.gM=q;o.gx=px.x;o.gL=q.S.map(([k,m])=>[k,new THREE.Matrix4().multiplyMatrices(A,m)])}
   for(const[k,m]of o.gL)if(d<520||!/huetchen|lotse|gelaender|tankbuehne/.test(k))F.add(k,m);
   if(q.cat){const lo=2.8,y=lerp(lo,Math.max(lo,q.sill),.5+.5*clamp(Math.sin(t*.06+a.id)*2.2,-1,1));F.add('cateringbox',MM.multiplyMatrices(A,T(q.cat[0],y,q.cat[1],Math.PI/2)));for(const z of[0,1])F.add('schere',MM.multiplyMatrices(A,T(q.cat[0]+.2,.95+z*(y-1)/2,q.cat[1],Math.PI/2,0,.95,(y-1)/2,1)))}
   if(d<900){const c=q.loop,U=2*c.l+2*Math.PI*c.r,k=(t*.011+a.id*.137)%1,e=k<.42?0:(k-.42)/.58,s=U*(e*e*(3-2*e))-2;// waits at the hold, then drives a round
     for(let i=0;i<4;i++){const[x,z,r]=oval(c,s-i*c.gap-(i?.5:0));F.add(i?c.car:'gepaeckzug',MM.multiplyMatrices(A,T(x,0,z,r)))}}}
  F.end()}
 return{frame,tower,hold(v){tower.visible=v}}}
window.Boden3D={load,create,pbr};
})();
