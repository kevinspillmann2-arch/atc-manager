/* ATC Manager – the real Zürich airport for the 3D view: buildings (swissBUILDINGS3D), relief (swissALTI3D, DHM25), trees (swissSURFACE3D)
   © swisstopo; the ground is made by this file from the vector map and self-made textures. Files in models/flughafen are made by tools/flughafen. World frame as in view3d.js: x east, y up, z south. */
(function(){
'use strict';
const P='models/flughafen/';
async function unzip(n){const r=await fetch(P+n);if(!r.ok)throw new Error(n);return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
function tex(n,o={}){return new Promise((res,rej)=>new THREE.TextureLoader().load(P+n,t=>{if(!o.data)t.encoding=THREE.sRGBEncoding;if(o.wrap){t.wrapS=THREE.RepeatWrapping;t.wrapT=o.clampV?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping}t.anisotropy=o.an||8;if(o.flat)t.flipY=false;res(t)},undefined,()=>rej(new Error(n))))}
/** The ground, made without aerial images: grass, soil and hard ground on the terrain, asphalt and concrete surfaces, runways with rubber marks,
    and all painted lines as geometry, so that they stay sharp at any distance. */
const RWS=[[-803.8,-98.6,5.9,2504.3],[-1006.5,-2773.1,47.2,0],[-917.3,-1959.7,64.9,0]];
const GLSL=`varying vec3 vP;varying vec4 vU;uniform sampler2D dm,tMask,tTon,tAbn,tA,tB,tG,tE,nA,nB,nG,nE;uniform vec4 uR[3];const float ME=0.2158;vec3 gN=vec3(0.0);\n#if __VERSION__>=300\n#define texGrad textureGrad\n#else\n#define texGrad(t,u,x,y) texture2D(t,u)\n#endif
 float h21(vec2 p){p=fract(p*vec2(0.1031,0.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
 vec2 ro(vec2 p){return vec2(p.x*0.8-p.y*0.6,p.x*0.6+p.y*0.8);}
 vec3 dn(sampler2D t,vec2 uv){vec3 n=texture2D(t,uv).xyz*2.0-1.0;return vec3(n.x,0.0,n.y);}
 float rubber(vec2 p){float r=0.0;for(int i=0;i<3;i++){vec4 q=uR[i];float a=q.z,s=sin(a),k=cos(a);vec2 d=p-q.xy;float u=d.x*k+d.y*s,v=-d.x*s+d.y*k;if(u<0.0||u>q.w||abs(v)>24.0)continue;
   float e=min(u,q.w-u),z=smoothstep(180.0,360.0,e)*(1.0-smoothstep(620.0,1150.0,e)),l=exp(-pow((abs(v)-3.9)/2.0,2.0))+0.55*exp(-pow(v/8.0,2.0));
   float st=texture2D(dm,vec2(u/260.0,v/5.5)).r*0.6+texture2D(dm,vec2(u/90.0,v/17.0)).g*0.7;r+=l*(0.16+0.95*z)*(0.35+0.85*st);}return clamp(r,0.0,1.0);}
 vec3 wear(vec2 p){return texture2D(tAbn,(p-vec2(-1200.0,-2950.0))/vec2(3200.0,5680.0)).rgb;}`;
function Boden({mesh,part,fb,c,T}){const N=!!T.nA,h=new Uint32Array(fb,0,1)[0],J=JSON.parse(new TextDecoder().decode(new Uint8Array(fb,4,h))),nt=J.f.reduce((a,b)=>a+b,0),F=new Float32Array(fb,4+h,nt*5);let o=4+h+nt*20;const LP=new Float32Array(fb,o,J.nv*2),LO=new Float32Array(fb,o+J.nv*8,J.nv*2),LI=new Uint32Array(fb,o+J.nv*16,J.ni),LC=new Uint8Array(fb,o+J.nv*16+J.ni*4,J.nv);
 {let i=J.f[0]+J.f[1];for(let k=0;k<3;k++)RWS[k][3]=F[nt*4+i+k*6]}// real runway lengths from the file
 const U={dm:{value:c.noise},uR:{value:RWS.map(r=>new THREE.Vector4(r[0],r[1],r[2]*Math.PI/180,r[3]))}};for(const k in T)U[k]={value:T[k]};
 const material=(body,o={},vert='')=>{const m=new THREE.MeshStandardMaterial({roughness:.94,metalness:0,envMapIntensity:0,...o});m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,m.userData.u||{});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;varying vec4 vU;'+(m.userData.vd||'')).replace('#include <begin_vertex>','#include <begin_vertex>\nvU=vec4(0.0);'+vert+'\nvP=(modelMatrix*vec4(transformed,1.0)).xyz;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+(N?'#define NM\n':'')+GLSL).replace('#include <map_fragment>','{vec2 p=vP.xz;vec3 c=vec3(0.2);'+body+'diffuseColor.rgb=c;}')
    .replace('#include <normal_fragment_maps>',(m.userData.flat?'normal=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);\n':'')+'#ifdef NM\nnormal=normalize(normal+(viewMatrix*vec4(gN,0.0)).xyz);\n#endif')};m.customProgramCacheKey=()=>body+vert+N+!!m.userData.flat;return m};
 // ---- terrain: grass, fields, forest floor, roads and yards
 const land=material(`vec2 q=vec2((p.x+2600.0)/5900.0,(p.y+4000.0)/7000.0);vec3 m=texture2D(tMask,q).rgb,t=texture2D(tTon,q).rgb;float n1=texture2D(dm,p/9.0).r,n2=texture2D(dm,p/43.0).g,n3=texture2D(dm,p/310.0).b;
   float d=(m.r-0.5)*20.0+(n1-0.5)*0.5,aa=max(fwidth(d),0.12),hd=smoothstep(-aa,aa,d);float L=length(fwidth(p)),far=smoothstep(0.02,0.35,L);
   vec3 g1=texture2D(tG,p/5.0).rgb/ME,g2=texture2D(tG,ro(p)/21.0).rgb/ME;t=mix(vec3(dot(t,vec3(0.33))),t,1.12)*1.30;t=mix(t,t*vec3(1.16,1.02,0.72),0.35*n2);
   vec3 g=t*mix(g1,vec3(1.0),0.25+0.45*far)*mix(vec3(1.0),g2,0.45)*(0.78+0.30*n2+0.16*n3);
   vec2 ms=ro(p);float mow=smoothstep(-0.2,0.2,sin(ms.x*0.42+n2*0.5));g*=1.0+(mow-0.5)*0.055;
   vec3 e=texture2D(tE,p/6.0).rgb/ME;vec3 so=e*mix(vec3(0.17,0.125,0.075),t*1.1,0.45);g=mix(g,so,smoothstep(0.35,0.75,m.b+(n1-0.5)*0.25)*0.8);
   vec3 fo=e*vec3(0.046,0.052,0.024);g=mix(g,fo,smoothstep(0.3,0.75,m.g)*0.85);
   float fr=smoothstep(-1.5,-0.1,d+(n2-0.5)*1.1)*(1.0-hd);g=mix(g,so*1.15,fr*0.65);
   vec3 a1=texture2D(tA,p/4.0).rgb/ME;float a2=texture2D(tA,ro(p)/15.0).g/ME;vec3 as=vec3(0.176,0.176,0.172)*mix(a1,vec3(1.0),0.3*far)*(0.62+0.38*a2)*(0.78+0.34*n3+0.16*n2);
   c=mix(g,as,hd);
   #ifdef NM
   gN=mix(dn(nG,p/5.0)*0.55,dn(nA,p/4.0)*0.35,hd)*(1.0-far);
   #endif
   `);
 mesh(part(()=>1,()=>[0,0]),land,0,1);
 // ---- pavement
 const asph=(base)=>`vec3 w=wear(p);float L=length(fwidth(p)),far=smoothstep(0.02,0.3,L),n2=texture2D(dm,p/37.0).g,n1=texture2D(dm,p/6.0).r;vec3 a1=texture2D(tA,p/4.0).rgb/ME;float a2=texture2D(tA,ro(p)/14.3).g/ME;
   c=${base}*mix(a1,vec3(1.0),0.25*far)*(0.66+0.34*a2)*(0.74+0.52*w.b)*(0.94+0.12*n2);`;
 const end=`c*=1.0-0.42*w.r*(0.7+0.5*n1);c=mix(c,vec3(0.022,0.020,0.018),clamp(w.g*(0.55+0.6*n1),0.0,0.8));
   #ifdef NM
   gN*=1.0-far;
   #endif
   `;
 const uv='vU=vec4(uvq,0.0);',vd='attribute vec3 uvq;';
 const kinds=[asph('vec3(0.168,0.168,0.166)')+'gN=dn(nA,p/4.0)*0.42;'+end,
  // concrete slabs, 6 m: joints with sealant, every slab a little different
  `vec3 w=wear(p);float L=length(fwidth(p)),far=smoothstep(0.02,0.3,L),n2=texture2D(dm,p/37.0).g,n1=texture2D(dm,p/6.0).r;vec2 s=vU.xy/6.0,id=floor(s),f=fract(s),dx=dFdx(vU.xy)/5.0,dy=dFdy(vU.xy)/5.0;float r1=h21(id),r2=h21(id+57.3);vec2 of=vec2(r1,r2)*7.0;
   vec3 b=texGrad(tB,vU.xy/5.0+of,dx,dy).rgb/ME;c=vec3(0.355,0.350,0.334)*b*(0.90+0.16*r1)*mix(1.0,0.86,step(0.955,r2))*(0.80+0.34*w.b)*(0.95+0.1*n2);
   vec2 e=min(f,1.0-f)*6.0,wd=max(fwidth(vU.xy),vec2(1e-4));vec2 jl=clamp((vec2(0.014)-e)/wd+0.5,0.0,1.0)*min(vec2(1.0),vec2(0.028)/wd+0.12);float j=max(jl.x,jl.y);float ed=min(e.x,e.y);c*=1.0-0.13*(1.0-smoothstep(0.0,0.35,ed))*(0.5+n1);c=mix(c,vec3(0.05,0.049,0.046),j*0.85);
   #ifdef NM
   {vec3 q=texGrad(nB,vU.xy/5.0+of,dx,dy).xyz*2.0-1.0;gN=vec3(q.x,0.0,q.y)*0.30;}
   #endif
   `+end,
  // runway: paving lanes, grooves across, rubber in the touchdown zones
  asph('vec3(0.140,0.140,0.139)')+`{float v=vU.y,ln=abs(fract(v/7.5)-0.5)*7.5,q=fwidth(v);c*=1.0-0.20*(1.0-smoothstep(0.02,0.05+q,3.75-ln))*min(1.0,0.10/max(q,0.001));c*=0.95+0.10*h21(vec2(floor(v/7.5),floor(vU.x/420.0)));float gw=fwidth(vU.x);c*=1.0-0.10*(0.5+0.5*sin(vU.x*49.0))*(1.0-smoothstep(0.02,0.06,gw));c=mix(c,vec3(0.026,0.026,0.027),rubber(p)*0.80);}gN=dn(nA,p/4.0)*0.30;`+end,
  asph('vec3(0.185,0.183,0.176)')+'gN=dn(nA,p/4.0)*0.42;'+end,asph('vec3(0.160,0.159,0.155)')+'gN=dn(nA,p/4.0)*0.42;'+end];
 let s0=0;J.f.forEach((n,k)=>{const p=new Float32Array(n*3),q=new Float32Array(n*3),nn=new Float32Array(n*3),y=[.022,.022,.032,.026,.029][k];for(let i=0;i<n;i++){const j=s0+i;p[i*3]=F[j];p[i*3+1]=y;p[i*3+2]=F[nt+j];q[i*3]=F[nt*2+j];q[i*3+1]=F[nt*3+j];q[i*3+2]=F[nt*4+j];nn[i*3+1]=1}s0+=n;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nn,3));g.setAttribute('uvq',new THREE.BufferAttribute(q,3));const m=material(kinds[k],{},uv);m.userData.vd=vd;m.userData.flat=1;m.extensions={derivatives:true,shaderTextureLOD:true};m.side=THREE.DoubleSide;mesh(g,m,0,1)});
 // ---- painted lines: never thinner than about one pixel, instead they fade
 {const n=J.nv,p=new Float32Array(n*3),nn=new Float32Array(n*3),cl=new Float32Array(n*3),of=new Float32Array(n*2),K=[[.80,.47,.025],[.74,.74,.71],[.52,.030,.022],[.030,.030,.031],[.030,.030,.031],[.1,.1,.1]];for(let i=0;i<n;i++){p[i*3]=LP[i];of[i*2]=LO[i];of[i*2+1]=LO[n+i];p[i*3+1]=.045;p[i*3+2]=LP[n+i];nn[i*3+1]=1;cl.set(K[LC[i]],i*3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nn,3));g.setAttribute('farbe',new THREE.BufferAttribute(cl,3));g.setAttribute('off',new THREE.BufferAttribute(of,2));g.setIndex(new THREE.BufferAttribute(LI,1));
  const res=new THREE.Vector2(1280,720),m=material(`vec3 w=wear(p);float a=texture2D(tA,p/4.0).g/ME,n1=texture2D(dm,p/3.1).r,n2=texture2D(dm,p/19.0).g,far=smoothstep(0.02,0.2,length(fwidth(p)));c=vU.rgb*(0.86+0.14*a)*(0.90+0.16*n2);float ch=smoothstep(0.18,0.62,a*0.42+n1*0.55+n2*0.22);diffuseColor.a=vU.w*mix(0.70+0.30*ch,0.93,far);
    c*=1.0-0.38*w.r;c=mix(c,vec3(0.03),0.55*w.g);c=mix(c,vec3(0.030),rubber(p)*0.62);`,{transparent:true,depthWrite:false,side:THREE.DoubleSide},`{vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.0),b=projectionMatrix*modelViewMatrix*vec4(position+vec3(off.x,0.0,off.y),1.0);float k=1.0;if(dot(off,off)>0.0&&a.w>0.5&&b.w>0.5){float q=length((a.xy/a.w-b.xy/b.w)*uRes*0.5);k=clamp(0.62/max(q,1e-4),1.0,14.0);}transformed.xz+=off*k;vU=vec4(farbe,1.0/k);}`);m.userData.vd='attribute vec3 farbe;attribute vec2 off;uniform vec2 uRes;';m.userData.u={uRes:{value:res}};m.userData.flat=1;
  const o=mesh(g,m,0,1);o.frustumCulled=false;o.renderOrder=1;o.onBeforeRender=r=>r.getDrawingBufferSize(res)}}
/* c = {scene, renderer, noise, status, big} */
async function create(c){if(typeof DecompressionStream==='undefined')throw new Error('DecompressionStream fehlt');
 const st=c.status||(()=>{}),AN=c.renderer.capabilities.getMaxAnisotropy();st('Echter Flughafen wird geladen …');
 const J=await fetch(P+'flughafen.json').then(r=>{if(!r.ok)throw new Error('flughafen.json');return r.json()});
 const[rfb,eqb,gb,hb,tb,rb,tReg,tTree,fb,tMask,tTon,tAbn,tA,tB,tG,tE,nA,nB,nG,nE]=await Promise.all([unzip('daecher.gz'),unzip('dachaufbauten.gz'),unzip('gebaeude.gz'),unzip('gelaende.gz'),unzip('baeume.gz'),unzip('region.gz'),tex('region.webp',{an:4}),tex('baum.webp',{an:4}),unzip('flaechen.gz'),...['g_maske'+(c.big?'':'_s'),'g_ton','g_abnutzung'].map((n,i)=>tex(n+'.webp',{an:8,data:i!==1,flat:1})),...['asphalt','beton','gras','erde'].map(n=>tex('b_'+n+'.webp',{an:AN,wrap:1,flat:1})),...['asphalt','beton','gras','erde'].map(n=>c.big?tex('b_'+n+'_n.webp',{an:4,wrap:1,flat:1,data:1}):null)]);
 const group=new THREE.Group(),mesh=(g,m,cast,rec)=>{const o=new THREE.Mesh(g,m);o.castShadow=!!cast;o.receiveShadow=!!rec;group.add(o);return o};
 // far landscape beyond the map: coloured by the regional picture
 const photo=map=>{const m=new THREE.MeshLambertMaterial({map});m.onBeforeCompile=s=>{s.uniforms.dm={value:c.noise};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <fog_vertex>','#include <fog_vertex>\nvW=(modelMatrix*vec4(position,1.0)).xz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vW;uniform sampler2D dm;').replace('#include <map_fragment>',`#include <map_fragment>
   {float a=texture2D(dm,vW/2.3).r,b=texture2D(dm,vW/7.9).r,q=texture2D(dm,vW/31.0).g;vec3 d=diffuseColor.rgb;float gr=clamp((d.g-max(d.r,d.b))*12.0,0.0,1.0);diffuseColor.rgb=d*mix(0.93+0.10*a+0.04*b,0.72+0.34*a+0.14*b+0.08*q,gr);}`)};return m};
 // ---- terrain inside the map box, split by texture
 const[nx,ny,dx,X0,Z0]=J.grid,H=new Int16Array(hb);
 const part=(want,uv)=>{const id=new Int32Array(nx*ny).fill(-1),pos=[],u=[],ix=[];const v=(i,j)=>{const k=j*nx+i;if(id[k]<0){id[k]=pos.length/3;const x=X0+i*dx,z=Z0+j*dx;pos.push(x,H[k]/50,z);u.push(...uv(x,z))}return id[k]};
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){if(!want(X0+(i+.5)*dx,Z0+(j+.5)*dx))continue;const a=v(i,j),b=v(i+1,j),d=v(i,j+1),e=v(i+1,j+1);ix.push(a,d,b,b,d,e)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();return g};
 {const h=new Uint32Array(fb,0,1)[0];let i=0;for(let k=0;k<H.length;k++)H[k]-=13;for(const q of JSON.parse(new TextDecoder().decode(new Uint8Array(fb,4,h))).s)H[i+=q]-=45}// grass 26 cm below the pavement, about 1 m under it
 Boden({mesh,part,fb,c,T:{tMask,tTon,tAbn,tA,tB,tG,tE,nA,nB,nG,nE}});
 // ---- region up to the horizon
 {const[n,s,x0,z0]=J.region,R=new Int16Array(rb),U=J.ruv,pos=[],u=[],ix=[];const box=(x,z,m)=>x>-2600+m&&x<3300-m&&z>-4000+m&&z<2980-m;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=x0+i*s,z=z0+j*s;pos.push(x,R[j*n+i]/20-(box(x,z,0)?14:0),z);u.push(U[0]+U[1]*x+U[2]*z,U[3]+U[4]*x+U[5]*z)}
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const x=x0+i*s,z=z0+j*s;if(box(x,z,130)&&box(x+s,z+s,130))continue;const a=j*n+i;ix.push(a,a+n,a+1,a+1,a+n,a+n+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();mesh(g,photo(tReg),0,0)}
 // ---- buildings: Int16 columns x*8, y*16, z*8 per vertex, then one tint byte per triangle; sorted by class*2 + (0 roof, 1 wall)
 const nT=J.cls.reduce((a,b)=>a+b,0),nV=nT*3,ax=new Int16Array(gb,0,nV),ay=new Int16Array(gb,nV*2,nV),az=new Int16Array(gb,nV*4,nV),ti=new Uint8Array(gb,nV*6,nT);
 const env=window.ACGLB&&ACGLB.env&&ACGLB.env();
 const F={0:['f0',12,13.5],1:['f1',12,11.4],2:['f2',16,18],3:['f3',16,18],4:['f4',24,12,1],5:['f5',24,18],6:['f6',10,10],7:['f2',16,18],8:['f8',12,8.7],9:['f5',24,18]},TT={};
 await Promise.all([...new Set(Object.values(F).map(f=>f[0]))].map(async k=>{const o={wrap:1,clampV:k==='f4'};TT[k]=await Promise.all([tex(k+'.webp',o),tex(k+'_g.webp',{...o,data:1}),tex(k+'_n.webp',{...o,data:1}).catch(()=>null)])}));
 const PLASTER=[[1,1,1],[1,.97,.88],[.96,.93,.84],[.93,.94,.95],[1,.92,.78],[.9,.88,.84],[.98,.88,.8],[.86,.9,.92]].map(q=>new THREE.Color(...q));
 // split into 500 m tiles so that the parts out of view (or out of the shadow area) are skipped
 const tiles=(n,X,Z,s0=0)=>{const m=new Map();for(let t=0;t<n;t++){const v=(s0+t)*3,k=Math.floor((X[v]+X[v+1]+X[v+2])/24/500)*1000+Math.floor((Z[v]+Z[v+1]+Z[v+2])/24/500);let a=m.get(k);if(!a)m.set(k,a=[]);a.push(s0+t)}return[...m.values()]};
 let t0=0;
 J.cls.forEach((n0,k)=>{const s=t0;t0+=n0;if(!n0)return;const f=F[k>>1],[tm,tr,tn]=TT[f[0]],house=(k>>1)===8,mat=new THREE.MeshStandardMaterial({map:tm,roughnessMap:tr,metalnessMap:tr,normalMap:tn,roughness:1,metalness:.62,envMap:env||null,envMapIntensity:.9,vertexColors:true,side:THREE.DoubleSide});
  for(const Q of tiles(n0,ax,az,s)){const n=Q.length,N=n*3,p=new Float32Array(N*3),nn=new Float32Array(N*3),u=new Float32Array(N*2),col=new Float32Array(N*3);
  for(let t=0;t<n;t++){const v=Q[t]*3,q=t*3;const A=[ax[v]/8,ay[v]/16,az[v]/8],B=[ax[v+1]/8,ay[v+1]/16,az[v+1]/8],C=[ax[v+2]/8,ay[v+2]/16,az[v+2]/8];
   let x=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),y=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]),z=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;
   const h=Math.hypot(x,z)||1,tx=z/h,tz=-x/h,b=ti[Q[t]],c3=house?PLASTER[b%8]:null,g=house?.9+.1*((b>>3)%8)/7:.93+.07*(b%16)/15;
   [A,B,C].forEach((V,i)=>{const o=(q+i)*3;p[o]=V[0];p[o+1]=V[1];p[o+2]=V[2];nn[o]=x;nn[o+1]=y;nn[o+2]=z;u[(q+i)*2]=(V[0]*tx+V[2]*tz)/f[1];u[(q+i)*2+1]=V[1]/f[2];col[o]=(c3?c3.r:1)*g;col[o+1]=(c3?c3.g:1)*g;col[o+2]=(c3?c3.b:1)*g})}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(p,3));G.setAttribute('normal',new THREE.BufferAttribute(nn,3));G.setAttribute('uv',new THREE.BufferAttribute(u,2));G.setAttribute('color',new THREE.BufferAttribute(col,3));mesh(G,mat,1,1)}});
 // ---- roofs: gravel, green roof, membrane, bitumen, metal, clay tiles, solar field; [texture metres along, across]
 {const n=J.roof.reduce((a,b)=>a+b,0),N=n*3,rx=new Int16Array(rfb,0,N),ry=new Int16Array(rfb,N*2,N),rz=new Int16Array(rfb,N*4,N),an=new Uint8Array(rfb,N*6,n),cc=new Uint8Array(rfb,N*6+n,n*3),SZ=[[4.2,4.2],[6.5,6.5],[8,16],[6,10],[4.8,4.8],[4.8,5.4],[7,7]];
  const RT=await Promise.all(SZ.map((_,i)=>Promise.all([tex('r'+i+'.webp',{wrap:1,an:AN}),tex('r'+i+'_g.webp',{wrap:1,data:1}),tex('r'+i+'_n.webp',{wrap:1,data:1}).catch(()=>null)])));let s=0;
  J.roof.forEach((m,k)=>{const s0=s;s+=m;if(!m)return;const[tm,tr,tn]=RT[k],[su,sv]=SZ[k];
   const mat=new THREE.MeshStandardMaterial({map:tm,roughnessMap:tr,metalnessMap:tr,normalMap:tn,roughness:1,metalness:1,envMap:env||null,envMapIntensity:.55,vertexColors:true,side:THREE.DoubleSide});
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
