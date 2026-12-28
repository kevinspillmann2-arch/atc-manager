/* ATC Manager – ground vehicles (models/fahrzeuge/*.glb, one Blender model each, made by tools/fahrzeuge).
   Vehicle frame: x = right, y = up, front = -z. Parts are drawn instanced; far away a light version with vertex colours is used. */
(function(){
'use strict';
const NAMES=['treppe','foerderband','gepaeckschlepper','gepaeckwagen','containerwagen','lader','catering','tankwagen','strom','schlepper','bus','wcwagen','person'];
const D2R=Math.PI/180,Y=Math.PI/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=k=>k*k*(3-2*k);
const E=new THREE.Euler(0,0,0,'YXZ'),Q=new THREE.Quaternion(),V=new THREE.Vector3(),K=new THREE.Vector3();
const T=(x,y,z,ry=0,rx=0,sx=1,sy=1,sz=1)=>new THREE.Matrix4().compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,0)),K.set(sx,sy,sz)),mul=(a,b)=>new THREE.Matrix4().multiplyMatrices(a,b);
const DN=new Map([[Int8Array,127],[Uint8Array,255],[Int16Array,32767],[Uint16Array,65535]]),lin=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
function floats(a,m=a.itemSize){const n=a.count,k=a.itemSize,o=new Float32Array(n*m),s=a.isInterleavedBufferAttribute?a.data.array:a.array,st=a.isInterleavedBufferAttribute?a.data.stride:k,of=a.isInterleavedBufferAttribute?a.offset:0,d=a.normalized?DN.get(s.constructor)||1:1;for(let i=0;i<n;i++)for(let j=0;j<m;j++)o[i*m+j]=s[i*st+of+j]/d;return new THREE.BufferAttribute(o,m)}
// driver's places: x of the driver, side of the middle console, dash (forward, top), height of the windscreen's upper edge; trucks: measured from the front end
const CAB={gepaeckschlepper:[-.28,1,1.27,1.07,1.74],treppe:[0,1,2.47,1.20,1.80],schlepper:[.78,-1,6.05,1.16,1.95],bus:[-.78,1,6.35,1.26,2.45],catering:[-.63,1,.22,1.45,2.36,1],tankwagen:[-.60,1,.22,1.45,2.29,1],wcwagen:[-.47,1,.22,1.45,2.02,1]};
/** instruments, screens, radio, levers and sun visors of a cab as one small mesh */
function instrumente(c,yf){const[x,d,y0,h,top,t]=c,y=t?yf-y0:y0,P=[],N=[],C=[],E=[];
 const box=(px,py,pz,sx,sy,sz,col,em,rx=0)=>{const g=new THREE.BoxGeometry(sx,sy,sz).toNonIndexed();g.applyMatrix4(T(px,py,-pz,0,rx));P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);for(let i=0;i<36;i++){C.push(...col);E.push(...em)}};
 const K=[.022,.023,.026],G=[.10,.105,.11],B=[.03,.17,.28],W=[.72,.73,.70],n0=[.014,0],on=[.35,.9],w=t||h>1.2?.38:.30;
 box(x,h+.045,y-.03,w,.13,.17,K,n0);box(x,h+.05,y-.122,w*.84,.085,.012,B,on,-.2);box(x-w*.2,h+.052,y-.13,.055,.055,.008,W,[.15,.12],-.2);box(x+w*.2,h+.052,y-.13,.055,.055,.008,W,[.15,.12],-.2);
 const m=x+d*(w*.5+.17);box(m,h+.075,y-.05,.25,.17,.035,K,n0,-.25);box(m,h+.075,y-.070,.215,.135,.012,B,on,-.25);
 box(m,h-.07,y-.17,.24,.10,.06,G,n0);for(let i=0;i<5;i++)box(m-.08+i*.04,h-.07,y-.204,.022,.022,.012,i===2?[.75,.10,.05]:W,[.3,i===2?.35:.03]);box(m+d*.10,h-.02,y-.20,.035,.12,.035,K,n0);
 box(x+d*.30,h-.36,y-.52,.13,.10,.34,G,n0);box(x+d*.30,h-.22,y-.50,.022,.22,.022,K,n0,.15);box(x+d*.30,h-.10,y-.52,.05,.06,.05,K,n0);
 box(x-d*.02,h+.012,y+.09,.21,.012,.15,W,n0,-.05);box(x,top+.045,y-.10-(top-h)*.18,.36,.07,.018,G,n0,-.8);
 const g=new THREE.BufferGeometry(),f=(a,k)=>new THREE.BufferAttribute(new Float32Array(a),k);g.setAttribute('position',f(P,3));g.setAttribute('normal',f(N,3));g.setAttribute('color',f(C,3));g.setAttribute('em',f(E,2));return g}
/** all vehicles; result {G: geometry by key, M: material by key, meta} with keys name.part, name.part_f (far), name.part_glas */
async function load(env,big){const L=new THREE.GLTFLoader();L.setMeshoptDecoder(MeshoptDecoder);const G={},M={},far=Boden3D.pbr(env),glas=Licht.scheibe(env,.14);
 const[meta]=await Promise.all([fetch('models/fahrzeuge/teile.json').then(r=>{if(!r.ok)throw new Error('teile.json');return r.json()}),...NAMES.map(async n=>{const g=await L.loadAsync('models/fahrzeuge/'+n+'.glb');let mat=null;g.scene.updateMatrixWorld(true);
  g.scene.traverse(o=>{if(!o.isMesh)return;let p=o;while(p&&!p.name)p=p.parent;const part=p.name,k=n+'.'+part,q=new THREE.BufferGeometry(),A=o.geometry.attributes;q.setAttribute('position',floats(A.position));q.setAttribute('normal',floats(A.normal));if(o.geometry.index)q.setIndex(o.geometry.index);
   if(part.endsWith('_f')){const c=floats(A._farbe,3);for(let i=0;i<c.array.length;i++)c.array[i]=lin(c.array[i]);q.setAttribute('color',c);q.setAttribute('rm',floats(A._rm));M[k]=far}
   else if(part.endsWith('_glas'))M[k]=glas;
   else{q.setAttribute('uv',floats(A.uv));if(!mat){const s=o.material,small=t=>{if(!t||big||!t.image||t.image.width<=1024)return t;const c=document.createElement('canvas');c.width=c.height=t.image.width/2;c.getContext('2d').drawImage(t.image,0,0,c.width,c.height);t.image=c;return t};mat=new THREE.MeshStandardMaterial({map:small(s.map),roughnessMap:small(s.roughnessMap),metalnessMap:s.metalnessMap,normalMap:s.normalMap||null,normalScale:s.normalScale.clone(),roughness:1,metalness:1,envMap:env,envMapIntensity:.55,side:THREE.DoubleSide});if(mat.map)mat.map.anisotropy=8;Licht.schmutz(mat,'fahrzeug',.5)}M[k]=mat}
   q.applyMatrix4(o.matrixWorld);G[k]=q})})]);
 const drin=Licht.innen(env);for(const n in CAB){const g=G[n+'.basis_glas'];if(!g)continue;g.computeBoundingBox();G[n+'.basis_innen']=instrumente(CAB[n],-g.boundingBox.min.z);M[n+'.basis_innen']=drin}
 return{G,M,meta}}

function create({scene,api,camera,SPEC,kit}){const{G,M,meta}=kit,F=new Boden3D.Fleet(scene,G,M),SETS={},A=new THREE.Matrix4(),R1=(m,x,y,z)=>mul(m,T(x,y,z));
 let near=true;const add=(k,m)=>{if(near){F.add(k,m);if(G[k+'_glas'])F.add(k+'_glas',m);if(G[k+'_innen'])F.add(k+'_innen',m)}else F.add(G[k+'_f']?k+'_f':k,m)};
 const wheels=(n,m,s)=>{const W=meta[n].wheels;for(const p in W)for(const[x,f,r]of W[p])add(n+'.'+p,mul(m,T(x,r,-f,0,-s/r)))};
 /** scissor lift: crossed bars between two heights, l = bar length */
 const lift=(n,m,f,xs,h0,h1,l)=>{const c=Math.max(1,Math.ceil((h1-h0)/(l*.86))),h=(h1-h0)/c,a=Math.asin(clamp(h/l,-.95,.95));for(const x of xs)for(let i=0;i<c;i++)for(const s of[-1,1])add(n+'.strebe',mul(m,T(x+s*.06*Math.sign(x),h0+h*(i+.5),-f,0,s*a,1,1,l)))};
 const mt=meta.treppe,ml=meta.lader,mc=meta.catering,mw=meta.tankwagen,mb=meta.foerderband;
 /** places for one aircraft type; the cab or front of every vehicle is on its -z side. Turning by +Y points the front to the left (vehicle on the right side of the aircraft). */
 function setFor(type,remote){const id=type+remote;if(SETS[id])return SETS[id];const P=SPEC[type]||SPEC.A320,h=P.L/2,R=P.Hf/2,Hc=P.c0+R,rx=P.W/2,wide=R>2.3,S=[],q=(k,m)=>S.push([k,m]),sillC=P.cs?P.cs[0]+.04:Hc-R*.62,cx=P.cs?P.cs[1]:rx,sill=Hc-.42,cg=P.cg||[P.L*.25,P.L*.65],nz=-h+P.gear.nz,man=(k,x,z,r=0)=>q('person.'+k,T(x,0,z,r)),o={S,belts:[],loaders:[],cat:null,fuel:null};
  for(const c of cg){const z=-h+c;
   if(!wide){const a=Math.asin(clamp((sillC-mb.pivot[1])/mb.boom,-.03,.5)),x=cx-.12+mb.pivot[0]+mb.boom*Math.cos(a),m=T(x,0,z+mb.x,Y),b=mul(m,T(mb.x,mb.pivot[1],-mb.pivot[0],0,a));q('foerderband.basis',m);q('foerderband.ausleger',b);o.belts.push(b);man('lader',x+3.9,z+.3,Y);man('techniker',x-1.2,z-1.7,2.6)}
   else{const m=T(cx+.10+ml.bridge+1.40,0,z,Y);q('lader.basis',m);q('lader.bruecke',R1(m,0,sillC,-ml.bridge));o.loaders.push(m)}}
  if(sill>2.75)o.cat={m:T(rx+.14+mc.body+5.99,0,-h+P.doors[P.doors.length-1]-.15,Y),sill};
  const en=P.eng,ex=en.rear?rx+4.2:Math.max(...en.x)+(en.d||2)*.5+2.6,zf=-h+P.wing.le+P.wing.cr*.55,wy=Hc+P.wing.y*R+Math.max(0,ex-rx)*.09,mF=T(ex,0,zf,0);q('tankwagen.basis',mF);if(wy>3.45)o.fuel={m:mF,y:clamp(wy-2.42,1.1,3.6)};else man('techniker',ex+1.6,zf+.7,-Y);
  q('strom.basis',T(4.73,0,nz-.6,1.1));q('person.keil',T(0,0,nz));
  for(const[x,z]of[[0,-h-1.6],[-P.S/2-.3,-h+P.wing.le+P.wing.cr*.9+P.S*.12],[P.S/2+.3,-h+P.wing.le+P.wing.cr*.9+P.S*.12],[0,h+1.4],[ex-.5,zf-5.2],[-(ex-1.2),zf-4.6]])man('huetchen',x,z);
  man('techniker',2.3,nz-3.0,.4);if(wide)man('techniker',rx+3.2,-h+cg[0]-3.4,Math.PI);
  if(remote){let back=0;const n=Math.round((sill-mt.foot[1])/mt.rise);
   if(n>=13)for(const d of[P.doors[0],P.doors[P.doors.length-1]]){const tip=Math.max(mt.foot[0]+n*mt.run+2.63,2.48),m=T(-(rx+.05+tip),0,-h+d,-Y),at=(i,e)=>R1(m,0,mt.foot[1]+i*mt.rise+e,-(mt.foot[0]+i*mt.run)),i2=n-12,i1=Math.round(i2/2);back=rx+tip+4.8;q('treppe.basis',m);q('treppe.mitte',at(i1,.012));q('treppe.oben',at(i2,.024));q('treppe.plattform',at(n,.024))}
   q('bus.basis',T(-Math.max(back+3.6,rx+9),0,-h+P.doors[0]+5,0))}
  else if(P.L>30)q('wcwagen.basis',T(-(rx*.72+3.0),0,-h+P.L*.79,Y)),q('wcwagen.buehne',mul(T(-(rx*.72+3.0),0,-h+P.L*.79,Y),T(0,.82,2.45)));
  o.loop={x:rx+(wide?13.5:10.6),z:-h+cg[0]+(wide?4.9:3.6),l:wide?26:22,r:4.8,car:wide?'containerwagen':'gepaeckwagen'};return SETS[id]=o}
 const oval=(c,s)=>{const U=2*c.l+2*Math.PI*c.r;s=((s%U)+U)%U;if(s<c.l)return[c.x+s,c.z,Math.PI*1.5];s-=c.l;const A=Math.PI*c.r;if(s<A){const a=s/c.r;return[c.x+c.l+Math.sin(a)*c.r,c.z+c.r-Math.cos(a)*c.r,Math.PI*1.5-a]}s-=A;if(s<c.l)return[c.x+c.l-s,c.z+2*c.r,Math.PI*.5];s-=c.l;const a=s/c.r;return[c.x-Math.sin(a)*c.r,c.z+c.r+Math.cos(a)*c.r,Math.PI*.5-a]};
 const BAGS=['koffer_a','koffer_b','koffer_c'];
 function frame(t,list){F.begin();const zoom=Math.tan(camera.fov*D2R/2)/.466;
  for(const o of list){const a=o.a,st=a.st,p=o.root.position,d=p.distanceTo(camera.position)*zoom;if(d>2600)continue;A.compose(p,o.root.quaternion,K.set(1,1,1));near=d<130;const P=SPEC[a.type]||SPEC.A320,nz=-P.L/2+P.gear.nz;
   // pushback tractor: backs up to the nose wheel with its arms, pushes, then drives away forwards
   const sT=api.simT();if(st==='pushwait'||st==='push'||(a.tugOff&&sT-a.tugOff<16)){let z=0,x=0,ry=0;if(st==='pushwait'){const k=clamp((a.pushT-sT)/11,0,1);z=-k*k*42}else if(st!=='push'){const k=clamp((sT-a.tugOff)/16,0,1);z=-Math.min(1,k*3)*6-k*k*26;x=k*k*38;ry=-clamp((k-.2)*2.2,0,1)*1.05}else ry=o.steer||0;
    add('schlepper.basis',mul(A,T(x,0,nz+z,ry)));if(st==='pushwait')add('person.lotse',mul(A,T(-P.W/2-5,0,nz-2,2.7)))}
   const gv=((a.gseO||0)>.5&&!a.act)||st==='atStand';if(!gv||d>1300)continue;const remote=!(a.brs&&a.brs.length)&&!(a.stand&&a.stand.kind==='GATE'),q=setFor(a.type,remote);
   if(o.gM!==q||o.gx!==p.x||o.gz!==p.z){o.gM=q;o.gx=p.x;o.gz=p.z;o.gL=q.S.map(([k,m])=>[k,mul(A,m)])}
   for(const[k,m]of o.gL)if(d<520||k[0]!=='p')add(k,m);
   if(q.cat){const lo=1.35,y=lerp(lo,Math.max(lo,q.cat.sill),smooth(.5+.5*clamp(Math.sin(t*.06+a.id)*2.2,-1,1))),m=mul(A,q.cat.m);add('catering.basis',m);add('catering.koffer',R1(m,0,y,-mc.body));lift('catering',m,mc.body,[-.62,.62],1.12,y-.14,4.2)}
   if(q.fuel&&d<520){const m=mul(A,q.fuel.m);add('tankwagen.buehne',R1(m,0,q.fuel.y,-mw.lift[0]));lift('tankwagen',m,mw.lift[0],[-.6,.6],1.0,q.fuel.y-.07,.95)}
   q.belts.forEach((b,i)=>{if(d>420)return;for(let j=0;j<4;j++){const s=(t*.32+j*2.05+i+a.id)%8.2;if(s<7.3)add('person.'+BAGS[(j+a.id+i)%3],mul(A,mul(b,T(0,.02,-(7.5-s),((j*37)%7-3)*.06))))}});
   q.loaders.forEach((l,i)=>{const m=mul(A,l),dk=(q.S.find(e=>e[0]==='lader.bruecke')||[0,T(0,2.5,0)])[1].elements[13],c=(t*.018+i*.5+a.id*.21)%1,y=lerp(.98,dk,c<.3?smooth(c/.3):c<.5?1:c<.8?1-smooth((c-.5)/.3):0),mv=m;// goes up empty, takes a container, brings it down
    add('lader.plattform',R1(mv,0,y,-ml.main));lift('lader',mv,ml.main,[-.95,.95],.58,y-.29,3.7);lift('lader',mv,ml.bridge-.1,[-.95,.95],1.32,dk-.28,1.75);
    if(c>.36){const k=clamp((c-.36)/.12,0,1);add('containerwagen.container',R1(mv,-.25,(k<1?dk:y)+.04,-lerp(ml.bridge,ml.main,smooth(k))))}});
   if(d<900){const c=q.loop,U=2*c.l+2*Math.PI*c.r,k=(t*.011+a.id*.137)%1,e=k<.42?0:(k-.42)/.58,s=U*smooth(e)-2,g=meta[c.car],gap=g.front-g.back;// waits at the hold, then drives a round
    for(let i=0;i<4;i++){const off=i?-meta.gepaeckschlepper.hitch+g.front+(i-1)*gap:0,[x,z,r]=oval(c,s-off),m=mul(A,T(x,0,z,r)),n=i?c.car:'gepaeckschlepper';add(n+'.basis',m);if(d<420)wheels(n,m,s);if(n==='containerwagen')add('containerwagen.container',R1(m,0,.50,0))}}}
  F.end()}
 return{frame,setFor,F,lift}}
window.Fahrzeuge3D={load,create,NAMES};
})();
