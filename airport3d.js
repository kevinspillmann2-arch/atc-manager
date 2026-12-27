/* ATC Manager – the real Zürich airport for the 3D view: buildings (swissBUILDINGS3D), relief (swissALTI3D, DHM25), trees (swissSURFACE3D)
   and aerial images (SWISSIMAGE), © swisstopo. Files in models/flughafen are made by tools/flughafen. World frame as in view3d.js: x east, y up, z south. */
(function(){
'use strict';
const P='models/flughafen/';
async function unzip(n){const r=await fetch(P+n);if(!r.ok)throw new Error(n);return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
function tex(n,o={}){return new Promise((res,rej)=>new THREE.TextureLoader().load(P+n,t=>{if(!o.data)t.encoding=THREE.sRGBEncoding;if(o.wrap){t.wrapS=THREE.RepeatWrapping;t.wrapT=o.clampV?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping}t.anisotropy=o.an||8;res(t)},undefined,()=>rej(new Error(n))))}
/* c = {scene, renderer, noise, status, big} */
async function create(c){if(typeof DecompressionStream==='undefined')throw new Error('DecompressionStream fehlt');
 const st=c.status||(()=>{}),AN=c.renderer.capabilities.getMaxAnisotropy();st('Echter Flughafen wird geladen …');
 const J=await fetch(P+'flughafen.json').then(r=>{if(!r.ok)throw new Error('flughafen.json');return r.json()});
 const[rfb,eqb,gb,hb,tb,rb,tCore,tEnv,tNorth,tReg,tTree]=await Promise.all([unzip('daecher.gz'),unzip('dachaufbauten.gz'),unzip('gebaeude.gz'),unzip('gelaende.gz'),unzip('baeume.gz'),unzip('region.gz'),tex(c.big?'flughafen.webp':'flughafen_s.webp',{an:AN}),tex('umgebung.webp',{an:AN}),tex('nord.webp',{an:AN}),tex('region.webp',{an:4}),tex('baum.webp',{an:4})]);
 const group=new THREE.Group(),mesh=(g,m,cast,rec)=>{const o=new THREE.Mesh(g,m);o.castShadow=!!cast;o.receiveShadow=!!rec;group.add(o);return o};
 // photo ground: fine grain keeps the surface sharp when the camera is close
 const photo=(map,k=1)=>{const m=new THREE.MeshLambertMaterial({map});m.onBeforeCompile=s=>{s.uniforms.dm={value:c.noise};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <fog_vertex>','#include <fog_vertex>\nvW=(modelMatrix*vec4(position,1.0)).xz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vW;uniform sampler2D dm;').replace('#include <map_fragment>',`#include <map_fragment>
   {float a=texture2D(dm,vW/2.3).r,b=texture2D(dm,vW/7.9).r,q=texture2D(dm,vW/31.0).g;vec3 d=diffuseColor.rgb;float gr=clamp((d.g-max(d.r,d.b))*12.0,0.0,1.0);diffuseColor.rgb=d*mix(0.93+0.10*a+0.04*b,0.72+0.34*a+0.14*b+0.08*q,gr)*${k.toFixed(2)};}`)};return m};
 // ---- terrain inside the map box, split by texture
 const[nx,ny,dx,X0,Z0]=J.grid,H=new Int16Array(hb),CORE=[-700,-1140,2000,1540],NORTH=[-1140,-2900,500,-1140];
 const part=(want,uv)=>{const id=new Int32Array(nx*ny).fill(-1),pos=[],u=[],ix=[];const v=(i,j)=>{const k=j*nx+i;if(id[k]<0){id[k]=pos.length/3;const x=X0+i*dx,z=Z0+j*dx;pos.push(x,H[k]/50,z);u.push(...uv(x,z))}return id[k]};
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){if(!want(X0+(i+.5)*dx,Z0+(j+.5)*dx))continue;const a=v(i,j),b=v(i+1,j),d=v(i,j+1),e=v(i+1,j+1);ix.push(a,d,b,b,d,e)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();return g};
 const inn=(R,x,z)=>x>R[0]&&x<R[2]&&z>R[1]&&z<R[3],uC=(x,z)=>[(x+700)/2700,1-(z+1150)/2700],uE=(x,z)=>[(x+2600)/5900,1-(z+4000)/7000];
 mesh(part((x,z)=>inn(CORE,x,z),uC),photo(tCore),0,1);mesh(part((x,z)=>inn(NORTH,x,z),(x,z)=>[(x+1150)/1650,1-(z+2900)/1750]),photo(tNorth),0,1);mesh(part((x,z)=>!inn(CORE,x,z)&&!inn(NORTH,x,z),uE),photo(tEnv),0,1);
 // ---- region up to the horizon
 {const[n,s,x0,z0]=J.region,R=new Int16Array(rb),U=J.ruv,pos=[],u=[],ix=[];const box=(x,z,m)=>x>-2600+m&&x<3300-m&&z>-4000+m&&z<2980-m;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=x0+i*s,z=z0+j*s;pos.push(x,R[j*n+i]/20-(box(x,z,0)?14:0),z);u.push(U[0]+U[1]*x+U[2]*z,U[3]+U[4]*x+U[5]*z)}
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const x=x0+i*s,z=z0+j*s;if(box(x,z,130)&&box(x+s,z+s,130))continue;const a=j*n+i;ix.push(a,a+n,a+1,a+1,a+n,a+n+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();mesh(g,photo(tReg),0,0)}
 // ---- buildings: Int16 columns x*8, y*16, z*8 per vertex, then one tint byte per triangle; sorted by class*2 + (0 roof, 1 wall)
 const nT=J.cls.reduce((a,b)=>a+b,0),nV=nT*3,ax=new Int16Array(gb,0,nV),ay=new Int16Array(gb,nV*2,nV),az=new Int16Array(gb,nV*4,nV),ti=new Uint8Array(gb,nV*6,nT);
 const env=window.ACGLB&&ACGLB.env&&ACGLB.env();
 const F={0:['f0',12,13.5],1:['f1',12,11.4],2:['f2',16,18],3:['f3',16,18],4:['f4',24,12,1],5:['f5',24,18],6:['f6',10,10],7:['f2',16,18],8:['f8',12,8.7],9:['f5',24,18]},TT={};
 await Promise.all([...new Set(Object.values(F).map(f=>f[0]))].map(async k=>{const o={wrap:1,clampV:k==='f4'};TT[k]=await Promise.all([tex(k+'.webp',o),tex(k+'_g.webp',{...o,data:1})])}));
 const PLASTER=[[1,1,1],[1,.97,.88],[.96,.93,.84],[.93,.94,.95],[1,.92,.78],[.9,.88,.84],[.98,.88,.8],[.86,.9,.92]].map(q=>new THREE.Color(...q));
 // split into 500 m tiles so that the parts out of view (or out of the shadow area) are skipped
 const tiles=(n,X,Z,s0=0)=>{const m=new Map();for(let t=0;t<n;t++){const v=(s0+t)*3,k=Math.floor((X[v]+X[v+1]+X[v+2])/24/500)*1000+Math.floor((Z[v]+Z[v+1]+Z[v+2])/24/500);let a=m.get(k);if(!a)m.set(k,a=[]);a.push(s0+t)}return[...m.values()]};
 let t0=0;
 J.cls.forEach((n0,k)=>{const s=t0;t0+=n0;if(!n0)return;const f=F[k>>1],[tm,tr]=TT[f[0]],house=(k>>1)===8,mat=new THREE.MeshStandardMaterial({map:tm,roughnessMap:tr,metalnessMap:tr,roughness:1,metalness:.62,envMap:env||null,envMapIntensity:.9,vertexColors:true,side:THREE.DoubleSide});
  for(const Q of tiles(n0,ax,az,s)){const n=Q.length,N=n*3,p=new Float32Array(N*3),nn=new Float32Array(N*3),u=new Float32Array(N*2),col=new Float32Array(N*3);
  for(let t=0;t<n;t++){const v=Q[t]*3,q=t*3;const A=[ax[v]/8,ay[v]/16,az[v]/8],B=[ax[v+1]/8,ay[v+1]/16,az[v+1]/8],C=[ax[v+2]/8,ay[v+2]/16,az[v+2]/8];
   let x=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),y=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]),z=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;
   const h=Math.hypot(x,z)||1,tx=z/h,tz=-x/h,b=ti[Q[t]],c3=house?PLASTER[b%8]:null,g=house?.9+.1*((b>>3)%8)/7:.93+.07*(b%16)/15;
   [A,B,C].forEach((V,i)=>{const o=(q+i)*3;p[o]=V[0];p[o+1]=V[1];p[o+2]=V[2];nn[o]=x;nn[o+1]=y;nn[o+2]=z;u[(q+i)*2]=(V[0]*tx+V[2]*tz)/f[1];u[(q+i)*2+1]=V[1]/f[2];col[o]=(c3?c3.r:1)*g;col[o+1]=(c3?c3.g:1)*g;col[o+2]=(c3?c3.b:1)*g})}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(p,3));G.setAttribute('normal',new THREE.BufferAttribute(nn,3));G.setAttribute('uv',new THREE.BufferAttribute(u,2));G.setAttribute('color',new THREE.BufferAttribute(col,3));mesh(G,mat,1,1)}});
 // ---- roofs: gravel, green roof, membrane, bitumen, metal, clay tiles, solar field; [texture metres along, across]
 {const n=J.roof.reduce((a,b)=>a+b,0),N=n*3,rx=new Int16Array(rfb,0,N),ry=new Int16Array(rfb,N*2,N),rz=new Int16Array(rfb,N*4,N),an=new Uint8Array(rfb,N*6,n),cc=new Uint8Array(rfb,N*6+n,n*3),SZ=[[4.2,4.2],[6.5,6.5],[8,16],[6,10],[4.8,4.8],[4.8,5.4],[7,7]];
  const RT=await Promise.all(SZ.map((_,i)=>Promise.all([tex('r'+i+'.webp',{wrap:1,an:AN}),tex('r'+i+'_g.webp',{wrap:1,data:1})])));let s=0;
  J.roof.forEach((m,k)=>{const s0=s;s+=m;if(!m)return;const[tm,tr]=RT[k],[su,sv]=SZ[k];
   const mat=new THREE.MeshStandardMaterial({map:tm,roughnessMap:tr,metalnessMap:tr,roughness:1,metalness:1,envMap:env||null,envMapIntensity:.55,vertexColors:true,side:THREE.DoubleSide});
   // large soft stains break up the repetition
   mat.onBeforeCompile=q=>{q.uniforms.dm={value:c.noise};q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <fog_vertex>','#include <fog_vertex>\nvW=(modelMatrix*vec4(position,1.0)).xz;');q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vW;uniform sampler2D dm;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=0.80+0.22*texture2D(dm,vW/57.0).g+0.18*texture2D(dm,vW/23.0).b;')};mat.customProgramCacheKey=()=>'roof';
   for(const Q of tiles(m,rx,rz,s0)){const L=Q.length*3,p=new Float32Array(L*3),nn=new Float32Array(L*3),u=new Float32Array(L*2),col=new Float32Array(L*3),K=new THREE.Color();
    Q.forEach((t,w)=>{const P=[0,1,2].map(i=>[rx[t*3+i]/8,ry[t*3+i]/16,rz[t*3+i]/8]),[A,B,C]=P;let x=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),y=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]),z=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;if(y<0){x=-x;y=-y;z=-z}
     // pitched roofs: texture runs down the slope; flat roofs: along the building
     let ux,uz;const h=Math.hypot(x,z);if(h>.05){ux=z/h;uz=-x/h}else{const a=an[t]/250*Math.PI/2;ux=Math.cos(a);uz=-Math.sin(a)}const vx=-uz,vz=ux,st=1/Math.max(.35,y);
     K.setRGB(cc[t*3]/147,cc[t*3+1]/150,cc[t*3+2]/160);P.forEach((V,i)=>{const o=(w*3+i)*3;p[o]=V[0];p[o+1]=V[1];p[o+2]=V[2];nn[o]=x;nn[o+1]=y;nn[o+2]=z;u[(w*3+i)*2]=(V[0]*ux+V[2]*uz)/su;u[(w*3+i)*2+1]=(V[0]*vx+V[2]*vz)*st/sv;col[o]=K.r;col[o+1]=K.g;col[o+2]=K.b})});
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(p,3));G.setAttribute('normal',new THREE.BufferAttribute(nn,3));G.setAttribute('uv',new THREE.BufferAttribute(u,2));G.setAttribute('color',new THREE.BufferAttribute(col,3));mesh(G,mat,1,1)}})}
 {const q=new Int16Array(eqb),m=q.length/4,KN=['dach_klima','dach_licht','dach_rohr','dach_kanal'];let i=0;const L=group.userData.equip=[];J.equip.forEach((e,k)=>{for(let w=0;w<e;w++,i++)L.push([KN[k],q[i]/8,q[m+i]/16,q[2*m+i]/8,q[3*m+i]/1000])})}
 // ---- trees: two crossed cards, instanced
 {const n=J.trees,A=new Int16Array(tb),sets=[[],[]];for(let i=0;i<n;i++)if(c.big||i%5<2)sets[A[n*3+i]<0?1:0].push(i);
  sets.forEach((S,w)=>{if(!S.length)return;const p=[],u=[],N=[],ix=[],W=w?.23:.44;for(let k=0;k<2;k++){const c0=k?0:W,s0=k?W:0,b=p.length/3;p.push(-c0,0,-s0,c0,0,s0,c0,1,s0,-c0,1,-s0);const a=w?.5:0;u.push(a+.004,0,a+.496,0,a+.496,1,a+.004,1);for(let i=0;i<4;i++)N.push(0,1,0);ix.push(b,b+1,b+2,b,b+2,b+3)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);
   const I=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({map:tTree,alphaTest:.42,side:THREE.DoubleSide}),S.length),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),V=new THREE.Vector3(),K=new THREE.Vector3(),cl=new THREE.Color();
   S.forEach((i,k)=>{const h=Math.abs(A[n*3+i])/16,r=((i*7919)%997)/997;Q.setFromAxisAngle(Y,r*Math.PI);const wd=h*(w?1.05:1)*(.85+.35*r);M.compose(V.set(A[i]/8,A[n+i]/16-.3,A[n*2+i]/8),Q,K.set(Math.min(wd,17),h,Math.min(wd,17)));I.setMatrixAt(k,M);const b=(w?.62:.60)+.26*(((i*104729)%991)/991);I.setColorAt(k,cl.setRGB(b*(1+.2*r),b*.93,b*.95))});I.frustumCulled=false;group.add(I)})}
 c.scene.add(group);st('');return group}
window.Airport3D={create};
})();
