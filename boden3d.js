/* ATC Manager – jet bridges, control tower and roof equipment (models/flughafen/boden.gz, made by tools/flughafen/boden.py).
   Everything is drawn instanced: one draw call per part, however many there are. */
(function(){
'use strict';
const D2R=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
/** paint with roughness and metalness stored per vertex (attribute rm) */
function pbr(env){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,envMap:env||null,envMapIntensity:.62,side:THREE.DoubleSide});
 m.onBeforeCompile=s=>{s.uniforms.uNi=Licht.U.uNi;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 rm;varying vec2 vRM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRM=rm;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRM;uniform float uNi;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(vRM.x<.02)totalEmissiveRadiance+=diffuseColor.rgb*(vRM.x<.004?.6+2.2*uNi:.05+.22*uNi);').replace('#include <roughnessmap_fragment>','float roughnessFactor=max(vRM.x,.04);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vRM.y;')};m.customProgramCacheKey=()=>'rm';return Licht.schmutz(m,'fahrzeug',.85)}
async function load(){if(typeof DecompressionStream==='undefined')throw new Error('DecompressionStream fehlt');const r=await fetch('models/flughafen/boden.gz');if(!r.ok)throw new Error('boden.gz');
 const b=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),h=new Uint32Array(b,0,1)[0],J=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,h)));let n=0;for(const k in J)n+=J[k][1];
 const o=4+h,P=new Int16Array(b,o,n*3),N=new Int8Array(b,o+n*6,n*3),C=new Uint8Array(b,o+n*9,n*5),L=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;L[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}
 const G={};for(const k in J){const[s,m]=J[k],p=new Float32Array(m*3),q=new Float32Array(m*3),c=new Float32Array(m*3),rm=new Float32Array(m*2);
  for(let i=0;i<m;i++){for(let j=0;j<3;j++){p[i*3+j]=P[(s+i)*3+j]/600;q[i*3+j]=N[(s+i)*3+j]/127;c[i*3+j]=L[C[(s+i)*5+j]]}rm[i*2]=C[(s+i)*5+3]/255;rm[i*2+1]=C[(s+i)*5+4]/255}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('rm',new THREE.BufferAttribute(rm,2));G[k]=g}
 // far version of a tunnel: a plain box
 {const g=new THREE.BoxGeometry(2.7,2.95,1).toNonIndexed();g.translate(0,1.35,0);const m=g.attributes.position.count;g.deleteAttribute('uv');g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(m*3).map((_,i)=>[.42,.44,.44][i%3]),3));g.setAttribute('rm',new THREE.BufferAttribute(new Float32Array(m*2).map((_,i)=>i%2?.1:.5),2));G.tunnel_f=g}
 return G}
class Fleet{// instanced drawing of many copies; add() between begin() and end()
 constructor(scene,G,mat,cast=true){Object.assign(this,{scene,G,mat,cast,M:{},n:{}})}
 begin(){for(const k in this.n)this.n[k]=0}
 add(k,m){let I=this.M[k];const i=this.n[k]=(this.n[k]||0)+1;if(!I||i>I.cap){const cap=Math.max(16,Math.ceil(i*1.7)),J=new THREE.InstancedMesh(this.G[k],this.mat.isMaterial?this.mat:this.mat[k],cap);J.cap=cap;J.castShadow=this.cast&&!J.material.transparent;if(J.material.transparent)J.renderOrder=3;J.receiveShadow=true;J.frustumCulled=false;J.instanceMatrix.setUsage(THREE.DynamicDrawUsage);if(I){J.instanceMatrix.array.set(I.instanceMatrix.array.subarray(0,(i-1)*16));this.scene.remove(I);I.dispose()}this.scene.add(J);this.M[k]=I=J}
  m.toArray(I.instanceMatrix.array,(i-1)*16)}
 end(){for(const k in this.M){const I=this.M[k];I.count=this.n[k]||0;I.visible=I.count>0;I.instanceMatrix.needsUpdate=true}}
}
const E=new THREE.Euler(0,0,0,'YXZ'),Q=new THREE.Quaternion(),V=new THREE.Vector3(),K=new THREE.Vector3();
const T=(x,y,z,ry=0,rx=0,sx=1,sy=1,sz=1)=>new THREE.Matrix4().compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,0)),K.set(sx,sy,sz));

function create({scene,G,env,api,camera,SPEC,equip}){const mat=pbr(env),FB=new Fleet(scene,G,mat),FG=new Fleet(scene,G,Licht.scheibe(env,.12),false),W=new THREE.Matrix4();
 // ---- control tower
 const tower=new THREE.Mesh(G.tower,mat);tower.position.set(739.8,0,473.5);tower.rotation.y=6*D2R;tower.castShadow=tower.receiveShadow=true;scene.add(tower);
 // ---- roof equipment (static)
 if(equip){const S=new Fleet(scene,G,mat);S.begin();for(const[k,x,y,z,a]of equip)S.add(k,T(x,y,z,a));S.end()}
 // ---- jet bridges: fixed corridor, pivot, two telescoping tunnels, cab that turns towards the door
 const B=api.BRS().map(b=>({b,key:''})),HP=4.4;let camB=new THREE.Vector3(1e9,0,0);
 const run=(k,a,c,n0=4.2)=>{const dx=c[0]-a[0],dz=c[2]-a[2],L=Math.hypot(dx,dz);if(L<.3)return;const n=Math.max(1,Math.round(L/n0)),ry=Math.atan2(dx,dz),rx=-Math.atan2(c[1]-a[1],L),l=Math.hypot(L,c[1]-a[1])/n;for(let i=0;i<n;i++){const t=(i+.5)/n;FB.add(k,T(a[0]+dx*t,a[1]+(c[1]-a[1])*t,a[2]+dz*t,ry,rx,1,1,l));if(G[k+'_glas'])FG.add(k+'_glas',T(a[0]+dx*t,a[1]+(c[1]-a[1])*t,a[2]+dz*t,ry,rx,1,1,l))}};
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
 function bridges(){let dirty=camera.position.distanceTo(camB)>70;for(const o of B){const b=o.b,k=b.cur.toFixed(4)+(b.user?b.user.id:'');if(k!==o.key){o.key=k;dirty=true}}if(!dirty)return;camB.copy(camera.position);FB.begin();FG.begin();for(const o of B)bridge(o);FB.end();FG.end()}
 let FZ=null;// ground vehicles, see fahrzeuge3d.js
 function frame(dt,t,list){bridges();if(FZ)FZ.frame(t,list)}
 return{frame,tower,vehicles(z){FZ=z}}}
window.Boden3D={load,create,pbr,Fleet};
})();
