/* ATC Manager – time of day and wear, shared by everything in the 3D view: where sun and moon stand over Zürich, how bright and which colour
   their light is, the lamps of the airport as a light map, and the shader code for dirt. */
(function(){'use strict';
const D=Math.PI/180,V=(x,y,z)=>new THREE.Vector3(x,y,z),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=(a,b,x)=>{const t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const LAT=47.46*D,DEC=-14*D,NOON=12.43,HOUR={morgen:8.1,mittag:13,abend:16.65,nacht:22};
// uSD direction to the shining body, uSR true sun (also below the horizon), uSC its colour, uDay brightness and tint of the sky light, uAC light on trees from the sky, uNi 0 day … 1 night
const U={uSD:{value:V(0,.4,1)},uSR:{value:V(0,.4,1)},uSC:{value:V(1,1,1)},uDay:{value:V(1,1,1)},uTS:{value:V(1,1,1)},uTA:{value:V(1,1,1)},uIA:{value:1},uNi:{value:0},uT:{value:0}};
const S={hour:13,el:20,night:0,day:1,map:null};
function dir(el,az,o){return o.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el)).normalize()}
/** hour = local time 0…24 */
function set(hour){S.hour=hour;const H=(hour-NOON)*15*D,el=Math.asin(Math.sin(LAT)*Math.sin(DEC)+Math.cos(LAT)*Math.cos(DEC)*Math.cos(H));
 const az=Math.atan2(-Math.cos(DEC)*Math.sin(H),Math.sin(DEC)*Math.cos(LAT)-Math.cos(DEC)*Math.sin(LAT)*Math.cos(H)),e=el/D;S.el=e;dir(el,az,U.uSR.value);
 const mass=e=>1/(Math.sin(Math.max(e,-1)*D)+.15*Math.pow(Math.max(e,-1)+3.885,-1.253)),m=mass(e)-mass(22),on=sm(-1.2,3.5,e),moon=sm(-6.5,-11,e);
 if(e>-5){U.uSD.value.copy(U.uSR.value);if(e<1.2)dir(1.2*D,az,U.uSD.value);U.uSC.value.set(Math.min(1.06,Math.exp(-.045*m)),Math.min(1.08,Math.exp(-.095*m)),Math.min(1.1,Math.exp(-.2*m))).multiplyScalar(on)}
 else{dir(36*D,152*D,U.uSD.value);U.uSC.value.set(.55,.72,1).multiplyScalar(.0022*moon)}
 const d=Math.pow(sm(-9,17,e),1.35),tw=sm(9,-2,e)*sm(-11,-3,e);S.day=d;S.night=U.uNi.value=1-sm(-5,3.5,e);
 U.uDay.value.set(d*(1+.10*tw)+.006,d*(1-.10*tw)+.0072,d*(1+.12*tw)+.0102)}
// ---------- dirt: value noise in the frame of the object, so that it stays on a moving part
const NOISE=`float dh(vec3 p){p=fract(p*vec3(.1031,.1130,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float dn3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
const KIND={
 // aircraft: grime on the belly, thin streaks drawn aft by the air, soot and oil around the wheels
 flug:`float un=smoothstep(.45,-.75,vDn.y),st=dn3(vDp*vec3(3.1,3.1,.20)),fi=dn3(vDp*vec3(11.,11.,1.1)),bl=dn3(vDp*vec3(.7,.7,.35)+7.);
  dirt=un*(.03+.16*st*st+.06*fi*st)+.03*bl*fi;`,
 // vehicles, bridges, roof equipment: dust from below, run marks, rubbed edges
 fahrzeug:`float lo=smoothstep(2.3,.2,vDp.y),ru=dn3(vDp*vec3(7.,.55,7.)),bl=dn3(vDp*2.1+3.),fi=dn3(vDp*17.);
  dirt=lo*(.22+.60*bl)+.50*smoothstep(.42,.8,ru*.7+bl*.3)*(1.-abs(vDn.y))+.30*max(vDn.y,0.)*bl*fi+.12*fi*bl;`};
/** adds dirt to a standard material; amt 0…1 */
function schmutz(m,kind,amt){const old=m.onBeforeCompile,key=m.customProgramCacheKey?m.customProgramCacheKey():'';m.userData.dirt=kind+amt;
 m.onBeforeCompile=(s,r)=>{old&&old.call(m,s,r);s.uniforms.uDirt={value:amt};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDp,vDn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDp=position;vDn=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vDp,vDn;uniform float uDirt;'+NOISE).replace('#include <color_fragment>','#include <color_fragment>\nfloat dirt=0.;{'+KIND[kind]+'dirt=clamp(dirt*uDirt*1.35,0.,.85);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.40,.36,.30)+vec3(.012,.011,.009),dirt);}').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,max(roughnessFactor,.72),dirt);')
   .replace('float metalnessFactor=vRM.y;','float metalnessFactor=vRM.y;roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.72),dirt);')};
 m.customProgramCacheKey=()=>key+'|d'+kind;return m}
/** walls: rain marks below the edges, splashes near the ground, and lit windows after dark. nx,ny = windows per texture, on = share of lit rooms */
function wand(m,nx,ny,on){m.onBeforeCompile=s=>{s.uniforms.uNi=U.uNi;s.uniforms.uWin={value:new THREE.Vector3(nx,ny,on)};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDp=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vDp;uniform float uNi;uniform vec3 uWin;'+NOISE).replace('#include <color_fragment>',`#include <color_fragment>
   {float ru=dn3(vec3((vDp.x+vDp.z*.7)*1.7,vDp.y*.07,vDp.z*.4)),f2=dn3(vec3((vDp.x-vDp.z)*5.3,vDp.y*.16,3.)),bl=dn3(vDp*.13);float d=.55*smoothstep(.42,.9,ru*.6+f2*.4)*(.4+.6*bl)+.35*smoothstep(2.2,.0,vDp.y+bl)*step(-1.,vDp.y);diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.49,.43),clamp(d,0.,.7));diffuseColor.rgb*=.90+.16*bl;}`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   if(uNi>.01){vec4 q=texture2D(metalnessMap,vUv);float gl=smoothstep(.62,.74,q.b)*(1.-smoothstep(.16,.26,q.g));vec2 c=floor(vUv*uWin.xy);float a=dh(vec3(c,1.7)),b=dh(vec3(c.yx,9.1)),w=step(a,uWin.z)*smoothstep(.15+.7*b,.3+.7*b,uNi);totalEmissiveRadiance+=mix(vec3(1.,.70,.38),vec3(.92,.95,1.),step(.62,b))*gl*w*(.10+.26*b)*(.75+.5*dn3(vec3(vUv*uWin.xy*4.,2.)));}`)};
 m.customProgramCacheKey=()=>'wand';return m}
/** light map: what floodlights and street lamps throw on the ground, box as in airport3d.js. L = [x, z, radius, [r,g,b], strength] */
function lampen(L){const c=document.createElement('canvas');c.width=1180;c.height=1400;const x=c.getContext('2d'),k=.2;x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.globalCompositeOperation='lighter';
 for(const[px,pz,r,q,s]of L){const X=(px+2600)*k,Z=(pz+4000)*k,R=r*k;if(X<-R||Z<-R||X>c.width+R||Z>c.height+R)continue;const g=x.createRadialGradient(X,Z,0,X,Z,R),C=a=>`rgba(${q.map(v=>Math.round(v*255)).join()},${(a*s).toFixed(3)})`;g.addColorStop(0,C(1));g.addColorStop(.3,C(.62));g.addColorStop(.6,C(.22));g.addColorStop(1,C(0));x.fillStyle=g;x.fillRect(X-R,Z-R,2*R,2*R)}
 const t=new THREE.CanvasTexture(c);t.flipY=false;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;S.map&&S.map.dispose();S.map=t}
/** window glass: see-through, only its reflections are added; dark = share of light it swallows */
function scheibe(env,dark=.20){const m=new THREE.MeshStandardMaterial({color:0x0b1113,roughness:.035,metalness:0,transparent:true,depthWrite:false,envMap:env,envMapIntensity:.75,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
 m.onBeforeCompile=s=>{s.uniforms.uGl={value:dark};s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uGl;').replace('#include <output_fragment>',`float gF=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),5.);gl_FragColor=vec4(reflectedLight.directSpecular+reflectedLight.indirectSpecular+(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*uGl,clamp(uGl+gF*.75,0.,1.));`)};
 m.customProgramCacheKey=()=>'scheibe';m.userData.dirt='scheibe'+dark;return m}
/** cabins and flight decks behind the glass: little daylight, own light after dark; attribute em = (after dark, always) */
function innen(env){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0,envMap:env||null,envMapIntensity:.12,side:THREE.DoubleSide});
 m.onBeforeCompile=s=>{s.uniforms.uNi=U.uNi;s.uniforms.uIA=U.uIA;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 em;varying vec2 vEm;varying float vRi;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEm=em;vRi=.50+.42*abs(normal.z)+.30*normal.y;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vEm;varying float vRi;uniform float uNi,uIA;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*(vec3(1.,.80,.56)*vEm.x*vRi*uNi*.75+vEm.y);').replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=.42*vRi;reflectedLight.directDiffuse*=.05;reflectedLight.indirectSpecular*=.5;').replace('#include <output_fragment>','#include <output_fragment>\ngl_FragColor.a=uIA;')};
 m.customProgramCacheKey=()=>'innen';return m}
const EM={in_wall:[1,0],in_bin:[1,0],in_seat:[.9,0],in_head:[.9,0],in_floor:[.5,0],in_hold:[.7,0],in_rim:[.5,0],in_door:[.8,0],in_box:[.6,0],in_bag1:[.6,0],in_bag2:[.6,0],in_bag3:[.6,0],in_screen:[.5,.9],in_light:[.06,0]};
/** draw call attributes of the interior parts */
const glimm=n=>EM[n]||[.014,0];
set(13);window.Licht={U,S,HOUR,set,schmutz,wand,lampen,scheibe,innen,glimm,NOISE};
})();
