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
// meadow: base tone with dry patches, clover and mowing stripes; the ground and the blades of grass share it
const WIESE=`vec2 wr(vec2 p){return vec2(p.x*0.8-p.y*0.6,p.x*0.6+p.y*0.8);}
 vec3 wiese(vec2 p){vec3 t=texture2D(tTon,vec2((p.x+2600.0)/5900.0,(p.y+4000.0)/7000.0)).rgb;t=mix(vec3(dot(t,vec3(0.33))),t,1.12)*1.30;vec2 r=wr(p);float a=texture2D(dm,p/43.0).g,b=texture2D(dm,p/310.0).b,c=texture2D(dm,r/137.0).g,e=texture2D(dm,r/13.0).g,l=dot(t,vec3(0.3,0.55,0.15));
  t=mix(t,l*vec3(1.27,1.13,0.60),0.62*smoothstep(0.46,0.72,c*0.55+a*0.25+e*0.2));t*=mix(vec3(1.0),vec3(0.66,0.80,0.66),0.75*smoothstep(0.54,0.68,e*0.7+b*0.3));
  t*=vec3(1.06,0.86,0.74);
  float mow=smoothstep(-0.2,0.2,sin(r.x*0.42+a*0.5));return t*(0.72+0.32*a+0.20*b)*(1.0+(mow-0.5)*0.075);}`;
const GLSL=`varying vec3 vP;varying vec4 vU;uniform sampler2D dm,tMask,tTon,tAbn,tA,tB,tG,tE,nA,nB,nG,nE;uniform vec4 uR[3];const float ME=0.2158;vec3 gN=vec3(0.0);\n#if __VERSION__>=300\n#define texGrad textureGrad\n#else\n#define texGrad(t,u,x,y) texture2D(t,u)\n#endif
 float h21(vec2 p){p=fract(p*vec2(0.1031,0.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
 vec2 ro(vec2 p){return vec2(p.x*0.8-p.y*0.6,p.x*0.6+p.y*0.8);}
 // daisies and yarrow in loose patches
 vec3 blumen(vec2 p,vec3 t){vec2 r=ro(p);float fl=length(fwidth(p));if(fl<0.12){vec2 k=floor(p*7.0),f=p*7.0-k;float z=fract(sin(dot(k,vec2(127.1,311.7)))*43758.5),pa=smoothstep(0.50,0.66,texture2D(dm,r/27.0).g);t=mix(t,vec3(0.62,0.62,0.55),step(1.0-0.085*pa,z)*(1.0-smoothstep(0.10,0.22+fl*4.0,length(f-0.3-0.4*fract(z*91.0))))*(1.0-smoothstep(0.03,0.12,fl)));}return t;}
 vec3 dn(sampler2D t,vec2 uv){vec3 n=texture2D(t,uv).xyz*2.0-1.0;return vec3(n.x,0.0,n.y);}
 float rubber(vec2 p){float r=0.0;for(int i=0;i<3;i++){vec4 q=uR[i];float a=q.z,s=sin(a),k=cos(a);vec2 d=p-q.xy;float u=d.x*k+d.y*s,v=-d.x*s+d.y*k;if(u<0.0||u>q.w||abs(v)>24.0)continue;
   float e=min(u,q.w-u),z=smoothstep(180.0,360.0,e)*(1.0-smoothstep(620.0,1150.0,e)),l=exp(-pow((abs(v)-3.9)/2.0,2.0))+0.55*exp(-pow(v/8.0,2.0));
   float st=texture2D(dm,vec2(u/260.0,v/5.5)).r*0.6+texture2D(dm,vec2(u/90.0,v/17.0)).g*0.7;r+=l*(0.16+0.95*z)*(0.35+0.85*st);}return clamp(r,0.0,1.0);}
 // use leaves traces: repaired squares, oil and fuel spots, curved tyre marks, earth and moss from the edges
 float spots(vec2 p,float s,float pr){vec2 q=p/s,i=floor(q);float o=0.0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=i+vec2(float(x),float(y));float r=h21(k+3.7);if(r>pr)continue;vec2 c=k+0.2+0.6*vec2(h21(k+11.3),h21(k+29.1));float R=(0.05+0.24*h21(k+41.0)*h21(k+5.0));float d=length((q-c)*vec2(1.0,0.75+0.5*h21(k+71.0)))+(texture2D(dm,p/2.7).g-0.5)*0.13;o=max(o,(0.35+0.65*h21(k+17.0))*(1.0-smoothstep(R*0.55,R,d)));}return o;}
 float arcs(vec2 p){float o=0.0;for(int n=0;n<2;n++){vec2 g=n==0?p:ro(p)+31.0;vec2 k=floor(g/64.0),f=g-k*64.0;float r=h21(k+float(n)*9.1);if(r>0.6)continue;float R=14.0+16.0*h21(k+2.2),d=abs(length(f-32.0)-R),a=atan(f.y-32.0,f.x-32.0),w=smoothstep(0.25,0.75,sin(a+r*40.0));d=min(abs(d-0.0),abs(d-1.7));float q=max(length(fwidth(p)),0.001);o+=w*(1.0-smoothstep(0.10,0.17+q,d))*min(1.0,0.3/q);}return o;}
 vec3 used(vec2 p,vec3 c,float con){float L=length(fwidth(p)),n1=texture2D(dm,p/6.0).r,n2=texture2D(dm,ro(p)/29.0).g,n3=texture2D(dm,p/190.0).b,m=(texture2D(tMask,vec2((p.x+2600.0)/5900.0,(p.y+4000.0)/7000.0)).r-0.5)*20.0;
  if(con<0.5){vec2 k=floor(p/27.0),f=p-k*27.0;float r=h21(k+7.0);if(r<0.30){vec2 a=vec2(3.0)+vec2(h21(k+1.0),h21(k+2.0))*8.0,b=a+vec2(2.0+9.0*h21(k+3.0),1.2+3.5*h21(k+4.0));vec2 e=min(f-a,b-f);float d=min(e.x,e.y),aa=max(L,0.02),i=smoothstep(-aa,aa,d);c*=mix(1.0,mix(0.66,1.16,step(0.2,r)),i*0.8);c*=1.0-0.55*(1.0-smoothstep(0.03,0.07+aa,abs(d)))*min(1.0,0.10/aa);}}
  c*=0.86+0.30*smoothstep(0.30,0.70,n2*0.55+n3*0.45);
  if(L<0.6){float s=spots(p,5.3,0.30)*0.62+spots(ro(p)+19.0,1.9,0.16)*0.45;c=mix(c,c*vec3(0.30,0.29,0.28),clamp(s,0.0,0.8)*(1.0-smoothstep(0.2,0.6,L)));}
  c*=1.0-0.30*clamp(arcs(p),0.0,1.0)*(0.4+0.6*n1);
  float ed=(1.0-smoothstep(0.0,1.9,m+(n1-0.5)*1.4+(n2-0.5)*2.2))*step(-0.9,m);return mix(c,vec3(0.105,0.092,0.058),ed*0.62);}
 vec3 wear(vec2 p){return texture2D(tAbn,(p-vec2(-1200.0,-2950.0))/vec2(3200.0,5680.0)).rgb;}`;
function Boden({mesh,part,fb,c,T}){const N=!!T.nA,h=new Uint32Array(fb,0,1)[0],J=JSON.parse(new TextDecoder().decode(new Uint8Array(fb,4,h))),nt=J.f.reduce((a,b)=>a+b,0),F=new Float32Array(fb,4+h,nt*5);let o=4+h+nt*20;const LP=new Float32Array(fb,o,J.nv*2),LO=new Float32Array(fb,o+J.nv*8,J.nv*2),LI=new Uint32Array(fb,o+J.nv*16,J.ni),LC=new Uint8Array(fb,o+J.nv*16+J.ni*4,J.nv);
 {let i=J.f[0]+J.f[1];for(let k=0;k<3;k++)RWS[k][3]=F[nt*4+i+k*6]}// real runway lengths from the file
 const U={dm:{value:c.noise},uR:{value:RWS.map(r=>new THREE.Vector4(r[0],r[1],r[2]*Math.PI/180,r[3]))}};for(const k in T)U[k]={value:T[k]};
 const material=(body,o={},vert='')=>{const m=new THREE.MeshStandardMaterial({roughness:.94,metalness:0,envMapIntensity:0,...o});m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,m.userData.u||{});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;varying vec4 vU;'+(m.userData.vd||'')).replace('#include <begin_vertex>','#include <begin_vertex>\nvU=vec4(0.0);'+vert+'\nvP=(modelMatrix*vec4(transformed,1.0)).xyz;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+(N?'#define NM\n':'')+GLSL+WIESE).replace('#include <map_fragment>','{vec2 p=vP.xz;vec3 c=vec3(0.2);'+body+'diffuseColor.rgb=c;}')
    // the layers lie 3 to 10 mm apart, too little for the depth of triangles that are kilometres long: a fixed rank decides
    .replace('#include <logdepthbuf_fragment>','#include <logdepthbuf_fragment>'+(m.userData.rang?`\n#if defined(USE_LOGDEPTHBUF)&&defined(USE_LOGDEPTHBUF_EXT)\ngl_FragDepthEXT-=${(m.userData.rang*5e-5).toFixed(6)};\n#endif`:''))
    .replace('#include <normal_fragment_maps>',(m.userData.flat?'normal=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);\n':'')+'#ifdef NM\nnormal=normalize(normal+(viewMatrix*vec4(gN,0.0)).xyz);\n#endif').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>'+(m.userData.matt?'\nmaterial.specularColor*=0.2;material.specularF90=0.12;':''))};m.customProgramCacheKey=()=>body+vert+N+(m.userData.rang||0)+!!m.userData.flat+!!m.userData.matt;return m};
 // ---- terrain: grass, fields, forest floor, roads and yards
 const land=material(`vec2 q=vec2((p.x+2600.0)/5900.0,(p.y+4000.0)/7000.0);vec3 m=texture2D(tMask,q).rgb,t=blumen(p,wiese(p));float n1=texture2D(dm,p/9.0).r,n2=texture2D(dm,p/43.0).g,n3=texture2D(dm,p/310.0).b;
   float d=(m.r-0.5)*20.0+(n1-0.5)*0.5,aa=max(fwidth(d),0.12),hd=smoothstep(-aa,aa,d);float L=length(fwidth(p)),far=smoothstep(0.02,0.35,L);
   vec3 g1=texture2D(tG,p/5.0).rgb/ME,g2=texture2D(tG,ro(p)/21.0).rgb/ME;
   vec3 g=t*mix(g1,vec3(1.0),0.25+0.45*far)*mix(vec3(1.0),g2,0.55);
   vec3 e=texture2D(tE,p/6.0).rgb/ME;vec3 so=e*mix(vec3(0.17,0.125,0.075),t*1.1,0.45);g=mix(g,so,max(smoothstep(0.35,0.75,m.b+(n1-0.5)*0.25)*0.8,0.55*smoothstep(0.60,0.72,texture2D(dm,ro(p)/19.0).g*0.6+texture2D(dm,p/5.3).g*0.4)));
   vec3 fo=e*vec3(0.046,0.052,0.024);g=mix(g,fo,smoothstep(0.3,0.75,m.g)*0.85);
   float fr=smoothstep(-1.5,-0.1,d+(n2-0.5)*1.1)*(1.0-hd);g=mix(g,so*1.15,fr*0.65);
   vec3 a1=texture2D(tA,p/4.0).rgb/ME;float a2=texture2D(tA,ro(p)/15.0).g/ME;vec3 as=vec3(0.176,0.176,0.172)*mix(a1,vec3(1.0),0.3*far)*(0.62+0.38*a2)*(0.78+0.34*n3+0.16*n2);
   c=mix(g,as,hd);
   #ifdef NM
   gN=mix(dn(nG,p/5.0)*0.55,dn(nA,p/4.0)*0.35,hd)*(1.0-far);
   #endif
   `);
 land.userData.matt=1;mesh(part(()=>1,()=>[0,0]),land,0,1);
 // ---- pavement
 const asph=(base)=>`vec3 w=wear(p);float L=length(fwidth(p)),far=smoothstep(0.02,0.3,L),n2=texture2D(dm,p/37.0).g,n1=texture2D(dm,p/6.0).r;vec3 a1=texture2D(tA,p/4.0).rgb/ME;float a2=texture2D(tA,ro(p)/14.3).g/ME;
   c=${base}*mix(a1,vec3(1.0),0.25*far)*(0.66+0.34*a2)*(0.74+0.52*w.b)*(0.94+0.12*n2);`;
 const end=`c*=1.0-0.42*w.r*(0.7+0.5*n1);c=mix(c,vec3(0.022,0.020,0.018),clamp(w.g*(0.55+0.6*n1),0.0,0.8));c=used(p,c,KON);
   #ifdef NM
   gN*=1.0-far;
   #endif
   `;
 const uv='vU=vec4(uvq,0.0);',vd='attribute vec3 uvq;';
 const kinds=[asph('vec3(0.168,0.168,0.166)')+'gN=dn(nA,p/4.0)*0.42;'+end,
  // concrete slabs, 6 m: joints with sealant, every slab a little different
  `vec3 w=wear(p);float L=length(fwidth(p)),far=smoothstep(0.02,0.3,L),n2=texture2D(dm,p/37.0).g,n1=texture2D(dm,p/6.0).r;vec2 s=vU.xy/6.0,id=floor(s),f=fract(s),dx=dFdx(vU.xy)/5.0,dy=dFdy(vU.xy)/5.0;float r1=h21(id),r2=h21(id+57.3);vec2 of=vec2(r1,r2)*7.0;
   vec3 b=texGrad(tB,vU.xy/5.0+of,dx,dy).rgb/ME;c=vec3(0.355,0.350,0.334)*b*(0.90+0.16*r1)*mix(1.0,0.86,step(0.955,r2))*(0.80+0.34*w.b)*(0.95+0.1*n2);
   vec2 e=min(f,1.0-f)*6.0,wd=max(fwidth(vU.xy),vec2(1e-4));vec2 jl=clamp((vec2(0.014)-e)/wd+0.5,0.0,1.0)*min(vec2(1.0),vec2(0.028)/wd+0.12);float j=max(jl.x,jl.y);float ed=min(e.x,e.y);c*=1.0-0.13*(1.0-smoothstep(0.0,0.35,ed))*(0.5+n1);c=mix(c,mix(vec3(0.05,0.049,0.046),vec3(0.055,0.075,0.026),smoothstep(0.52,0.66,texture2D(dm,p/11.0).g)),j*0.85);
   #ifdef NM
   {vec3 q=texGrad(nB,vU.xy/5.0+of,dx,dy).xyz*2.0-1.0;gN=vec3(q.x,0.0,q.y)*0.30;}
   #endif
   `+end,
  // runway: paving lanes, grooves across, rubber in the touchdown zones
  asph('vec3(0.140,0.140,0.139)')+`{float v=vU.y,ln=abs(fract(v/7.5)-0.5)*7.5,q=fwidth(v);c*=1.0-0.20*(1.0-smoothstep(0.02,0.05+q,3.75-ln))*min(1.0,0.10/max(q,0.001));c*=0.95+0.10*h21(vec2(floor(v/7.5),floor(vU.x/420.0)));float gw=fwidth(vU.x);c*=1.0-0.10*(0.5+0.5*sin(vU.x*49.0))*(1.0-smoothstep(0.02,0.06,gw));c=mix(c,vec3(0.026,0.026,0.027),rubber(p)*0.80);}gN=dn(nA,p/4.0)*0.30;`+end,
  asph('vec3(0.185,0.183,0.176)')+'gN=dn(nA,p/4.0)*0.42;'+end,asph('vec3(0.160,0.159,0.155)')+'gN=dn(nA,p/4.0)*0.42;'+end];
 let s0=0;J.f.forEach((n,k)=>{const p=new Float32Array(n*3),q=new Float32Array(n*3),nn=new Float32Array(n*3),y=[.022,.022,.032,.026,.029][k];for(let i=0;i<n;i++){const j=s0+i;p[i*3]=F[j];p[i*3+1]=y;p[i*3+2]=F[nt+j];q[i*3]=F[nt*2+j];q[i*3+1]=F[nt*3+j];q[i*3+2]=F[nt*4+j];nn[i*3+1]=1}s0+=n;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nn,3));g.setAttribute('uvq',new THREE.BufferAttribute(q,3));const m=material(kinds[k].replace('KON',k===1?'1.0':'0.0'),{},uv);m.userData.vd=vd;m.userData.flat=1;m.userData.rang=[1,1,4,2,3][k];m.extensions={derivatives:true,shaderTextureLOD:true};m.side=THREE.DoubleSide;mesh(g,m,0,1)});
 // ---- painted lines: never thinner than about one pixel, instead they fade
 {const n=J.nv,p=new Float32Array(n*3),nn=new Float32Array(n*3),cl=new Float32Array(n*3),of=new Float32Array(n*2),K=[[.80,.47,.025],[.74,.74,.71],[.52,.030,.022],[.030,.030,.031],[.030,.030,.031],[.1,.1,.1]];for(let i=0;i<n;i++){p[i*3]=LP[i];of[i*2]=LO[i];of[i*2+1]=LO[n+i];p[i*3+1]=.045;p[i*3+2]=LP[n+i];nn[i*3+1]=1;cl.set(K[LC[i]],i*3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nn,3));g.setAttribute('farbe',new THREE.BufferAttribute(cl,3));g.setAttribute('off',new THREE.BufferAttribute(of,2));g.setIndex(new THREE.BufferAttribute(LI,1));
  const res=new THREE.Vector2(1280,720),m=material(`vec3 w=wear(p);float a=texture2D(tA,p/4.0).g/ME,n1=texture2D(dm,p/3.1).r,n2=texture2D(dm,p/19.0).g,far=smoothstep(0.02,0.2,length(fwidth(p)));c=vU.rgb*(0.86+0.14*a)*(0.90+0.16*n2);float ch=smoothstep(0.18,0.62,a*0.42+n1*0.55+n2*0.22);diffuseColor.a=vU.w*mix(0.52+0.44*ch,0.86,far)*(0.80+0.20*smoothstep(0.35,0.6,texture2D(dm,p/71.0).g));
    c*=1.0-0.38*w.r;c=mix(c,vec3(0.03),0.55*w.g);c=mix(c,vec3(0.030),rubber(p)*0.62);`,{transparent:true,depthWrite:false,side:THREE.DoubleSide},`{vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.0),b=projectionMatrix*modelViewMatrix*vec4(position+vec3(off.x,0.0,off.y),1.0);float k=1.0;if(dot(off,off)>0.0&&a.w>0.5&&b.w>0.5){float q=length((a.xy/a.w-b.xy/b.w)*uRes*0.5);k=clamp(0.62/max(q,1e-4),1.0,14.0);}transformed.xz+=off*k;vU=vec4(farbe,1.0/k);}`);m.userData.vd='attribute vec3 farbe;attribute vec2 off;uniform vec2 uRes;';m.userData.u={uRes:{value:res}};m.userData.rang=5;m.userData.flat=1;
  const o=mesh(g,m,0,1);o.frustumCulled=false;o.renderOrder=1;o.onBeforeRender=r=>r.getDrawingBufferSize(res)}
 return{material,WIESE}}
/** Blades of grass around the camera: two fields that travel with it, fine near by and coarser further out. The graphics card places every blade:
    on the relief, only where the ground map shows grass, in the tone of the meadow below. */
function Gras({mesh,material,H,grid}){const[nx,ny,dx,X0,Z0]=grid,h=new Float32Array(nx*ny);for(let i=0;i<h.length;i++)h[i]=H[i]/50;const tH=new THREE.DataTexture(h,nx,ny,THREE.RedFormat,THREE.FloatType);tH.minFilter=tH.magFilter=THREE.NearestFilter;tH.needsUpdate=true;
 const T={value:0},Cp={value:new THREE.Vector3()},Wd={value:.35},Px={value:.001},SET={ultra:[[320,.13],[330,.42]],hoch:[[230,.145],[230,.5]],mittel:[[150,.17],[150,.6]]};let F=[],now='';
 const vd=`attribute vec4 zelle;uniform sampler2D dm,tMask,tTon,tH;uniform float gT,gS,gN2,gW,gP,gB;uniform vec3 gC;uniform vec2 gM;
 `+WIESE+`
 float gh(ivec2 i){return texelFetch(tH,clamp(i,ivec2(0),ivec2(${nx-1},${ny-1})),0).r;}
 float hoehe(vec2 p){vec2 f=(p-vec2(${X0}.0,${Z0}.0))/${dx}.0;ivec2 i=ivec2(floor(f));f-=vec2(i);float b=gh(i+ivec2(1,0)),d=gh(i+ivec2(0,1));if(f.x+f.y<=1.0){float a=gh(i);return a+(b-a)*f.x+(d-a)*f.y;}float e=gh(i+ivec2(1,1));return e+(d-e)*(1.0-f.x)+(b-e)*(1.0-f.y);}
 float hh(float a,float b){return fract(sin(a*91.7+b*47.3)*4375.85);}`;
 const vert=`{float S=gS*gN2;vec2 g=(zelle.xy+zelle.zw)*gS,q=mod(g-gM,S)-S*0.5+gM;float r=zelle.z*17.0+zelle.w,k=position.z,r1=hh(r,k),r2=hh(r,k+7.0),r3=hh(r,k+13.0),r4=hh(r,k+19.0);q+=(vec2(r1,r2)-0.5)*gS*2.2;
  vec3 m=texture2D(tMask,vec2((q.x+2600.0)/5900.0,(q.y+4000.0)/7000.0)).rgb;float d=(m.r-0.5)*20.0,D=distance(vec3(q.x,0.0,q.y),gC),e=max(abs(q.x-gM.x),abs(q.y-gM.y))/(S*0.5);
  float n=texture2D(dm,q/7.0).g,n2=texture2D(dm,wr(q)/13.0).g,z=(1.0-smoothstep(0.65,1.0,e))*(1.0-smoothstep(-0.9,-0.25,d+(n-0.5)*0.9))*(1.0-smoothstep(0.35,0.6,m.g))*(1.0-smoothstep(0.35,0.6,m.b));
  float hb=min(0.24,(0.085+0.11*r3)*(0.45+1.1*n)*mix(0.85,1.6,smoothstep(0.50,0.66,n2)))*z;transformed=vec3(0.0,-9000.0,0.0);
  if(hb>0.012){float y=position.y,a=r4*6.283,w=max(0.0060+0.0045*r2,D*gP*1.25)*(1.0-y*0.86);vec2 s=vec2(cos(a),sin(a)),l=vec2(-s.y,s.x);float gu=texture2D(dm,q/60.0-gT*vec2(0.045,0.03)).g;vec2 wi=vec2(0.8,0.6)*gW*(gu*1.7-0.35+0.22*sin(gT*(2.4+r2)+q.x*1.3+q.y));vec2 b=(l*(0.25+0.75*r1)+wi)*hb*y*y;
   transformed=vec3(q.x+s.x*position.x*w+b.x,hoehe(q)+hb*y*(1.0-0.25*dot(b,b)/(hb*hb+1e-6)*y)-0.004,q.y+s.y*position.x*w+b.y);
   vec3 t=wiese(q);t=mix(t,dot(t,vec3(0.3,0.55,0.15))*vec3(1.75,1.42,0.72),step(0.88,r2)*0.8);vU=vec4(t*(0.78+0.5*r3),y);}}`;
 const seg=(B,fine)=>{const p=[],ix=[];for(let b=0;b<B;b++){const o=p.length/3;if(fine){p.push(-1,0,b,1,0,b,-1,.5,b,1,.5,b,0,1,b);ix.push(o,o+1,o+2,o+2,o+1,o+3,o+2,o+3,o+4)}else{p.push(-1,0,b,1,0,b,0,1,b);ix.push(o,o+1,o+2)}}return[p,ix]};
 function field(n,s,B,fine){const g=new THREE.InstancedBufferGeometry(),[p,ix]=seg(B,fine),z=new Float32Array(n*n*4);for(let i=0;i<n*n;i++){z[i*4]=i%n;z[i*4+1]=Math.floor(i/n);z[i*4+2]=Math.random()*.96;z[i*4+3]=Math.random()*.96}
  const N=new Float32Array(p.length);for(let i=1;i<N.length;i+=3)N[i]=1;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('zelle',new THREE.InstancedBufferAttribute(z,4));g.setIndex(ix);g.instanceCount=n*n;
  const M={value:new THREE.Vector2()},m=material('c=vU.rgb*mix(0.26,1.42,vU.w);',{side:THREE.DoubleSide},vert);m.userData.vd=vd;m.userData.flat=m.userData.matt=1;m.userData.u={tH:{value:tH},gT:T,gC:Cp,gW:Wd,gP:Px,gS:{value:s},gN2:{value:n},gM:M,gB:{value:0}};const o=mesh(g,m,0,1);o.frustumCulled=false;o.name='gras';return{o,M,R:n*s/2}}
 const f=new THREE.Vector3();
 return{/** level '' = off */update(cam,t,level,wind){const on=SET[level]&&cam.position.y<55;if(on&&now!==level){for(const q of F){q.o.parent.remove(q.o);q.o.geometry.dispose();q.o.material.dispose()}now=level;const[a,b]=SET[level];F=[field(a[0],a[1],4,true),field(b[0],b[1],5,false)]}
   for(const q of F)q.o.visible=!!on&&(q.R>30||cam.position.y<16);if(!on)return;cam.getWorldDirection(f);const l=Math.hypot(f.x,f.z)||1;T.value=t%3600;Cp.value.copy(cam.position);Cp.value.y=cam.position.y;Wd.value=wind;Px.value=Math.tan(cam.fov*Math.PI/360)*.0011;for(const q of F)q.M.value.set(cam.position.x+f.x/l*q.R*.72,cam.position.z+f.z/l*q.R*.72)}}}
/* c = {scene, renderer, noise, status, big} */
async function create(c){if(typeof DecompressionStream==='undefined')throw new Error('DecompressionStream fehlt');
 const st=c.status||(()=>{}),AN=c.renderer.capabilities.getMaxAnisotropy();st('Echter Flughafen wird geladen …');
 const J=await fetch(P+'flughafen.json').then(r=>{if(!r.ok)throw new Error('flughafen.json');return r.json()});
 const[rfb,eqb,gb,hb,tb,rb,tReg,tTree,tTreeN,fb,tMask,tTon,tAbn,tA,tB,tG,tE,nA,nB,nG,nE]=await Promise.all([unzip('daecher.gz'),unzip('dachaufbauten.gz'),unzip('gebaeude.gz'),unzip('gelaende.gz'),unzip('baeume.gz'),unzip('region.gz'),tex('region.webp',{an:4}),tex('baum.webp',{an:4}),tex('baum_n.webp',{an:2,data:1}),unzip('flaechen.gz'),...['g_maske'+(c.big?'':'_s'),'g_ton','g_abnutzung'].map((n,i)=>tex(n+'.webp',{an:8,data:i!==1,flat:1})),...['asphalt','beton','gras','erde'].map(n=>tex('b_'+n+'.webp',{an:AN,wrap:1,flat:1})),...['asphalt','beton','gras','erde'].map(n=>c.big?tex('b_'+n+'_n.webp',{an:4,wrap:1,flat:1,data:1}):null)]);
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
 const bo=Boden({mesh,part,fb,c,T:{tMask,tTon,tAbn,tA,tB,tG,tE,nA,nB,nG,nE}});if(c.big&&c.renderer.capabilities.isWebGL2)group.userData.gras=Gras({mesh,material:bo.material,H,grid:J.grid});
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
 J.cls.forEach((n0,k)=>{const s=t0;t0+=n0;if(!n0)return;const f=F[k>>1],[tm,tr,tn]=TT[f[0]],house=(k>>1)===8,mat=new THREE.MeshStandardMaterial({map:tm,roughnessMap:tr,metalnessMap:tr,normalMap:tn,roughness:1,metalness:.62,envMap:env||null,envMapIntensity:.9,vertexColors:true,side:THREE.DoubleSide});const GL={f0:[8,3,.6,1,.10],f1:[8,3,.55,0,.22],f3:[20,5,.5,0,.05],f4:[16,1,.5,0,0],f8:[4,3,.38,0,0]}[f[0]];if((k&1||house)&&c.big&&GL&&f[0]!=='f4'&&!house)Licht.glas(mat,{nx:GL[0],ny:GL[1],su:f[1],sv:f[2],on:GL[2],eg:GL[3],blind:GL[4]});else if(k&1||house)Licht.wand(mat,f[0]==='f4'?16:f[0]==='f8'?4:8,f[0]==='f4'?1:3,house?.38:f[0]==='f0'?.8:.5);
  for(const Q of tiles(n0,ax,az,s)){const n=Q.length,N=n*3,p=new Float32Array(N*3),nn=new Float32Array(N*3),u=new Float32Array(N*2),col=new Float32Array(N*3);
  for(let t=0;t<n;t++){const v=Q[t]*3,q=t*3;const A=[ax[v]/8,ay[v]/16,az[v]/8],B=[ax[v+1]/8,ay[v+1]/16,az[v+1]/8],C=[ax[v+2]/8,ay[v+2]/16,az[v+2]/8];
   let x=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),y=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]),z=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;
   const h=Math.hypot(x,z)||1,tx=z/h,tz=-x/h,b=ti[Q[t]],c3=house?PLASTER[b%8]:null,g=house?.9+.1*((b>>3)%8)/7:.93+.07*(b%16)/15;
   [A,B,C].forEach((V,i)=>{const o=(q+i)*3;p[o]=V[0];p[o+1]=V[1];p[o+2]=V[2];nn[o]=x;nn[o+1]=y;nn[o+2]=z;u[(q+i)*2]=(V[0]*tx+V[2]*tz)/f[1];u[(q+i)*2+1]=V[1]/f[2];col[o]=(c3?c3.r:1)*g;col[o+1]=(c3?c3.g:1)*g;col[o+2]=(c3?c3.b:1)*g})}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(p,3));G.setAttribute('normal',new THREE.BufferAttribute(nn,3));G.setAttribute('uv',new THREE.BufferAttribute(u,2));G.setAttribute('color',new THREE.BufferAttribute(col,3));mesh(G,mat,1,1)}});
 // ---- silver edge of its roof, follows the top of the curved wall
 {const M=new Map();for(let t=0;t<nT;t++){const v=t*3;for(let i=0;i<3;i++){const x=ax[v+i]/8,y=ay[v+i]/16,z=az[v+i]/8;if(z<512||z>744||y<17||Math.abs(x-(957-(z-520)*.105))>3.2)continue;const k=Math.round(z);if(!M.has(k)||M.get(k)[1]<y)M.set(k,[x,y,z])}}
  const Q=[...M.values()].sort((a,b)=>a[2]-b[2]);if(Q.length>5){const PR=[[.6,.35],[-1.9,.30],[-2.7,.05],[-3.0,-.45],[-2.7,-.95],[-1.9,-1.15],[.6,-1.0]],p=[],ix=[],m=PR.length;Q.forEach((q,i)=>{for(const[u,v]of PR)p.push(q[0]+u,q[1]+v,q[2]);if(i)for(let j=0;j<m-1;j++){const a=(i-1)*m+j,b=i*m+j;ix.push(a,b,a+1,a+1,b,b+1)}});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();mesh(g,new THREE.MeshStandardMaterial({color:0xb4babf,roughness:.36,metalness:.75,envMap:env||null,envMapIntensity:.9,side:THREE.DoubleSide}),1,1).name='dachkante'}}
 // ---- the name on the Airside Center, letters stand clear of the glass and are lit after dark
 {const k=document.createElement('canvas');k.width=1024;k.height=160;const x=k.getContext('2d');x.clearRect(0,0,1024,160);x.fillStyle='#fff';x.font='700 124px Arial,Helvetica,sans-serif';x.textAlign='center';x.textBaseline='alphabetic';x.fillText('Flughafen Zürich',512,122,1010);const t=new THREE.CanvasTexture(k);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
  const m=new THREE.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,color:0xdfe4e8,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0,roughness:.5,metalness:.1,envMap:env||null,envMapIntensity:.5,side:THREE.DoubleSide});
  for(let i=0;i<4;i++){const q=mesh(new THREE.PlaneGeometry(37,5.78),m,i===3,0);q.position.set(943.2-i*.10,20.9,620);q.rotation.y=-Math.PI/2-.1;q.name='schriftzug';if(!i)q.onBeforeRender=()=>{m.emissiveIntensity=(Licht.S.night||0)*.9}}}
 // ---- roofs: gravel, green roof, membrane, bitumen, metal, clay tiles, solar field; [texture metres along, across]
 {const n=J.roof.reduce((a,b)=>a+b,0),N=n*3,rx=new Int16Array(rfb,0,N),ry=new Int16Array(rfb,N*2,N),rz=new Int16Array(rfb,N*4,N),an=new Uint8Array(rfb,N*6,n),cc=new Uint8Array(rfb,N*6+n,n*3),SZ=[[4.2,4.2],[6.5,6.5],[8,16],[6,10],[4.8,4.8],[4.8,5.4],[7,7]];
  const RT=await Promise.all(SZ.map((_,i)=>Promise.all([tex('r'+i+'.webp',{wrap:1,an:AN}),tex('r'+i+'_g.webp',{wrap:1,data:1}),tex('r'+i+'_n.webp',{wrap:1,data:1}).catch(()=>null)])));let s=0;
  // the hall of the Airside Center has one single metal roof
  const inAC=t=>{const X=(rx[t*3]+rx[t*3+1]+rx[t*3+2])/24,Z=(rz[t*3]+rz[t*3+1]+rz[t*3+2])/24,Y=Math.min(ry[t*3],ry[t*3+1],ry[t*3+2])/16;return X>925&&X<990&&Z>510&&Z<746&&Y>13.5&&!(X>972&&Y<20)},AC=[];for(let t=0;t<n;t++)if(inAC(t)){AC.push(t);an[t]=250;cc[t*3]=150;cc[t*3+1]=154;cc[t*3+2]=166}
  const acS=new Set(AC);
  J.roof.forEach((m,k)=>{const s0=s;s+=m;if(!m)return;const[tm,tr,tn]=RT[k],[su,sv]=SZ[k];
   const mat=new THREE.MeshStandardMaterial({map:tm,roughnessMap:tr,metalnessMap:tr,normalMap:tn,roughness:1,metalness:1,envMap:env||null,envMapIntensity:.55,vertexColors:true,side:THREE.DoubleSide});
   // large soft stains break up the repetition
   mat.onBeforeCompile=q=>{q.uniforms.dm={value:c.noise};q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <fog_vertex>','#include <fog_vertex>\nvW=(modelMatrix*vec4(position,1.0)).xz;');q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vW;uniform sampler2D dm;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=0.80+0.22*texture2D(dm,vW/57.0).g+0.18*texture2D(dm,vW/23.0).b;')};mat.customProgramCacheKey=()=>'roof';
   for(let Q of[...tiles(m,rx,rz,s0),...(k===4&&AC.length?[AC]:[])]){if(Q!==AC)Q=Q.filter(t=>!acS.has(t));if(!Q.length)continue;const L=Q.length*3,p=new Float32Array(L*3),nn=new Float32Array(L*3),u=new Float32Array(L*2),col=new Float32Array(L*3),K=new THREE.Color();
    Q.forEach((t,w)=>{const P=[0,1,2].map(i=>[rx[t*3+i]/8,ry[t*3+i]/16,rz[t*3+i]/8]),[A,B,C]=P;let x=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),y=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]),z=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;if(y<0){x=-x;y=-y;z=-z}
     // pitched roofs: texture runs down the slope; flat roofs: along the building
     let ux,uz;const h=Math.hypot(x,z);if(h>.05){ux=z/h;uz=-x/h}else{const a=an[t]/250*Math.PI/2;ux=Math.cos(a);uz=-Math.sin(a)}const vx=-uz,vz=ux,st=1/Math.max(.35,y);
     K.setRGB(cc[t*3]/147,cc[t*3+1]/150,cc[t*3+2]/160);P.forEach((V,i)=>{const o=(w*3+i)*3;p[o]=V[0];p[o+1]=V[1];p[o+2]=V[2];nn[o]=x;nn[o+1]=y;nn[o+2]=z;u[(w*3+i)*2]=(V[0]*ux+V[2]*uz)/su;u[(w*3+i)*2+1]=(V[0]*vx+V[2]*vz)*st/sv;col[o]=K.r;col[o+1]=K.g;col[o+2]=K.b})});
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(p,3));G.setAttribute('normal',new THREE.BufferAttribute(nn,3));G.setAttribute('uv',new THREE.BufferAttribute(u,2));G.setAttribute('color',new THREE.BufferAttribute(col,3));mesh(G,mat,1,1)}})}
 {const q=new Int16Array(eqb),m=q.length/4,KN=['dach_klima','dach_licht','dach_rohr','dach_kanal'];let i=0;const L=group.userData.equip=[];J.equip.forEach((e,k)=>{for(let w=0;w<e;w++,i++)L.push([KN[k],q[i]/8,q[m+i]/16,q[2*m+i]/8,q[3*m+i]/1000])})}
 // ---- trees: cards that turn to the eye (to the sun for the shadow), 8 kinds, lit leaf by leaf and shining through against the sun
 {const n=J.trees,A=new Int16Array(tb),TI=new Map(),LU=Licht.U;for(let i=0;i<n;i++){if(!c.big&&i%5>1)continue;const k=Math.floor(A[i]/8/600)*1000+Math.floor(A[n*2+i]/8/600);let q=TI.get(k);if(!q)TI.set(k,q=[]);q.push(i)}
  const vd=`attribute vec4 baum;attribute vec4 art;uniform vec3 uSD;uniform float uT;varying vec2 vTu;varying vec3 vX,vU2,vV;varying vec3 vK;`,
   vert=`{vec3 C=baum.xyz;float hh=baum.w;
   #ifdef SCHATTEN
   vec3 v=normalize(vec3(uSD.x,max(uSD.y,.06),uSD.z));
   #else
   vec3 v=normalize(cameraPosition-(C+vec3(0.0,hh*.5,0.0)));
   #endif
   vec3 X=normalize(vec3(v.z,0.0,-v.x)+vec3(1e-5,0.0,0.0)),W=cross(v,X),up=normalize(mix(vec3(0.0,1.0,0.0),W,0.8*smoothstep(.12,.85,v.y)));float mi=sign(art.z);
   transformed=C+vec3(0.0,hh*.5,0.0)+X*position.x*hh*art.y+up*(position.y-.5)*hh;float sw=position.y*position.y*hh*.006;transformed.xz+=sw*vec2(sin(uT*1.1+C.x*.13),cos(uT*.9+C.z*.11));
   float r=floor(art.x*.25+.01),q=art.x-r*4.0;vTu=vec2((q+clamp(position.x*mi+.5,.004,.996))*.25,(1.0-r)*.5+clamp(position.y,.003,.997)*.5);vX=X*mi;vU2=up;vV=v;vK=vec3(abs(art.z),art.w,position.y);}`;
  const patch=(m,shadow)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uSD:LU.uSD,uT:LU.uT,uTS:LU.uTS,uTA:LU.uTA,nB:{value:tTreeN}});s.vertexShader=(shadow?'#define SCHATTEN\n':'')+s.vertexShader.replace('#include <common>','#include <common>\n'+vd).replace('#include <begin_vertex>','#include <begin_vertex>\n'+vert);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTu;varying vec3 vX,vU2,vV,vK;uniform sampler2D nB;uniform vec3 uSD,uTS,uTA;').replace('#include <map_fragment>',shadow?'diffuseColor.a=texture2D(map,vTu).a;':`{vec4 q=texture2D(map,vTu);float l=length(fwidth(vTu))*1450.0;q.a*=1.0+.28*max(0.0,log2(max(l,1e-3)));vec3 n=texture2D(nB,vTu).rgb;vec2 a=n.xy*2.0-1.0;vec3 N=normalize(vX*a.x+vU2*a.y+vV*sqrt(max(0.05,1.0-dot(a,a))));
     float d=max(0.0,dot(N,uSD)*.72+.28),tr=n.z*pow(max(0.0,dot(-vV,uSD)*.5+.5),3.0)*.95;vec3 t=mix(vec3(dot(q.rgb,vec3(.3,.55,.15))),q.rgb,.88)*vec3(.55,.60,.64)*(.62+.50*vK.x)*mix(vec3(1.0),vec3(1.28,1.0,.66),vK.y*.8);
     diffuseColor=vec4(t*(uTS*(vec3(d)+tr*vec3(1.25,1.2,.45))+uTA*(.62+.38*N.y))*(.72+.28*vK.z),q.a);}`)};m.customProgramCacheKey=()=>'baum'+shadow;return m};
  const mat=patch(new THREE.MeshBasicMaterial({map:tTree,alphaTest:.42,side:THREE.DoubleSide}),false),dep=patch(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tTree,alphaTest:.4,side:THREE.DoubleSide}),true);
  const pos=new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3),uv=new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2);
  for(const Q of TI.values()){const m=Q.length,B=new Float32Array(m*4),K=new Float32Array(m*4),bb=new THREE.Box3(),V=new THREE.Vector3();
   Q.forEach((i,k)=>{const h=Math.abs(A[n*3+i])/16,w=A[n*3+i]<0,r=((i*7919)%997)/997,r2=((i*104729)%991)/991,r3=((i*3571)%983)/983,x=A[i]/8,y=A[n+i]/16-.25,z=A[n*2+i]/8;B.set([x,y,z,h*1.04],k*4);
    // neighbours are often of the same kind
    const g=Math.sin(x*.011+1.3)*Math.cos(z*.013)+r*1.3,kind=w?5+(r2<.45?0:r2<.8?1:2):h>19&&r3<.12?4:g>1.25?2:g>.75?3:g>.15?0:1,wd=Math.min(h*(w?.95:.98)*(.88+.32*r),21);K.set([kind,wd/h,(r2>.5?1:-1)*(.05+.95*r3),w?0:Math.pow(((i*6151)%977)/977,3)],k*4);bb.expandByPoint(V.set(x,y,z));bb.expandByPoint(V.set(x,y+h,z))});
   const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',pos);g.setAttribute('uv',uv);g.setIndex([0,1,2,0,2,3]);g.setAttribute('baum',new THREE.InstancedBufferAttribute(B,4));g.setAttribute('art',new THREE.InstancedBufferAttribute(K,4));g.instanceCount=m;g.boundingSphere=bb.getBoundingSphere(new THREE.Sphere());g.boundingSphere.radius+=15;g.boundingBox=bb;
   const o=mesh(g,mat,c.big,0);o.customDepthMaterial=dep;o.name='baum'}}
 // ---- lamps: floodlight masts on the aprons, street lamps along the houses
 {const L=[],P=[],C=[],M=[],seen=new Set(),far=(x,z,d)=>{const i=Math.round(x/d),j=Math.round(z/d);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)if(seen.has(d+':'+(i+a)+','+(j+b)))return false;seen.add(d+':'+i+','+j);return true};
  for(const s of c.stands||[]){const a=s.h*Math.PI/180,f=s.sz>'C'?44:30,[x,z]=[[f,0],[f,24],[f,-24],[f+12,0],[f+12,30],[f+12,-30],[0,38],[0,-38],[-f,32],[-f,-32]].map(([u,v])=>[s.p[0]+Math.sin(a)*u+Math.cos(a)*v,s.p[1]-Math.cos(a)*u+Math.sin(a)*v]).find(q=>!c.clear||c.clear(...q))||[NaN,0];L.push([s.p[0]+Math.sin(a)*6,s.p[1]-Math.cos(a)*6,s.sz>'C'?95:78,[1,.64,.30],.21]);if(x===x&&far(x,z,38)){M.push([x,z,s.h]);for(const k of[-1,0,1]){P.push(x+Math.cos(a)*k*1.1,24.2,z+Math.sin(a)*k*1.1);C.push(1,.93,.80)}}}
  let q=0;J.cls.forEach((m,k)=>{const s=q;q+=m;if(!(k&1)&&k!==16)return;for(let t=s;t<s+m;t+=3){const v=t*3,x=ax[v]/8,z=az[v]/8,x2=ax[v+1]/8,z2=az[v+1]/8,l=Math.hypot(x2-x,z2-z);if(l<3)continue;const y=Math.min(ay[v],ay[v+1],ay[v+2])/16,X=(x+x2)/2+(z2-z)/l*8,Z=(z+z2)/2-(x2-x)/l*8;if(!far(X,Z,34))continue;const w=(t*37%10)<4;L.push([X,Z,24,w?[1,.62,.28]:[1,.86,.66],.34]);P.push(X,y+6.5,Z);C.push(...(w?[1,.55,.2]:[1,.82,.58]))}});
  Licht.lampen(L);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));group.userData.lampen=g;
  const pole=new THREE.CylinderGeometry(.16,.30,24,8).toNonIndexed(),head=new THREE.BoxGeometry(3.4,.5,.6).toNonIndexed(),mm=new THREE.MeshStandardMaterial({color:0x8a8f92,roughness:.6,metalness:.4,envMap:env||null,envMapIntensity:.5});pole.translate(0,12,0);head.translate(0,24.1,0);
  for(const G of[pole,head]){const I=new THREE.InstancedMesh(G,mm,M.length),X=new THREE.Matrix4();M.forEach((m,i)=>{X.makeRotationY(-m[2]*Math.PI/180);X.setPosition(m[0],0,m[1]);I.setMatrixAt(i,X)});I.castShadow=I.receiveShadow=true;I.frustumCulled=false;group.add(I)}}
 c.scene.add(group);st('');return group}
window.Airport3D={create};
})();
