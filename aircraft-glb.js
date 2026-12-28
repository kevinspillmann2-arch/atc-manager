/* ATC Manager – Blender aircraft (models/*.glb, built by tools/blender/aircraft.py) for the 3D view.
   Same frame as models3d.js: x = right wing, y = up, z = aft, origin on the ground at half length. */
(function(){
'use strict';
const TYPES=['BCS1','BCS3','A319','A320','A20N','A321','A21N','B738','E190','E195','E295','CRJ9','B763','A333','A343','A359','B77W','B789','A388'],BUSY={},SRC={},CACHE={};let env=null;
const MOVING=/^(gear|steer|wheel|flap|spoiler|bay)/,DOOR=/^(tuer|tor)/,OWN=new Set(['body','wing','tail','engine','winglet','glass']),FAR={};// materials with a draw call of their own, all others are merged with vertex colours
// only the types that are needed are fetched
async function load(types){const L=new THREE.GLTFLoader();L.setMeshoptDecoder(MeshoptDecoder);
 if(window.Lack)await Lack.ready;await Promise.all([...new Set(types)].filter(t=>TYPES.includes(t)&&!SRC[t]).map(async t=>{try{const[g,f]=await Promise.all([L.loadAsync('models/'+t+'.glb'),L.loadAsync('models/'+t+'_f.glb').catch(()=>null)]);g.scene.updateMatrixWorld(true);if(f){f.scene.updateMatrixWorld(true);FAR[t]=f.scene}SRC[t]=g.scene}catch(e){console.warn('Modell '+t+' nicht geladen, einfache Version wird benutzt',e)}}))}
/** fetch a type that turned up later; cb runs once when it is ready */
function want(t,cb){if(!TYPES.includes(t)||BUSY[t])return;BUSY[t]=1;load([t]).then(()=>{if(SRC[t]){BUSY[t]=0;cb()}})}// a failed type stays on the simple model
// small sky/ground environment so that paint, glass and metal have something to reflect
function setup(renderer){const s=new THREE.Scene(),g=new THREE.SphereGeometry(50,48,24),c=[],p=g.attributes.position,C=(h,k)=>new THREE.Color(h).multiplyScalar(k);
 const top=C(0x5f93d2,.95),hor=C(0xe4edf3,1.15),gr=C(0x7d8076,.42),q=new THREE.Color();
 for(let i=0;i<p.count;i++){const y=p.getY(i)/50;y>=0?q.copy(hor).lerp(top,Math.min(1,y*1.7)):q.copy(hor).lerp(gr,Math.min(1,-y*9));c.push(q.r,q.g,q.b)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));s.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
 const pm=new THREE.PMREMGenerator(renderer);env=pm.fromScene(s,.01).texture;pm.dispose();for(const k in CACHE)delete CACHE[k];mix=innen=glas=null}
// compressed files store integers: back to floats
const DN=new Map([[Int8Array,127],[Uint8Array,255],[Int16Array,32767],[Uint16Array,65535]]);
function floats(a){const n=a.count,k=a.itemSize,o=new Float32Array(n*k),src=a.isInterleavedBufferAttribute?a.data.array:a.array,st=a.isInterleavedBufferAttribute?a.data.stride:k,of=a.isInterleavedBufferAttribute?a.offset:0,d=a.normalized?DN.get(src.constructor)||1:1;for(let i=0;i<n;i++)for(let j=0;j<k;j++)o[i*k+j]=src[i*st+of+j]/d;return new THREE.BufferAttribute(o,k)}
function plain(g){const G=new THREE.BufferGeometry();for(const k of['position','normal','uv'])if(g.attributes[k])G.setAttribute(k,floats(g.attributes[k]));if(g.index)G.setIndex(g.index);return G}
function merged(parts){let n=0;for(const[g]of parts)n+=g.index?g.index.count:g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
 for(const[g0,m]of parts){const g=(g=>g.index?g.toNonIndexed():g)(plain(g0)).applyMatrix4(m),k=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)U.set(g.attributes.uv.array,o*2);o+=k}
 const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,3));G.setAttribute('uv',new THREE.BufferAttribute(U,2));return G}
const css=h=>'#'+h.toString(16).padStart(6,'0');
function canvasTex(w,h,draw,like){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.flipY=false;t.encoding=THREE.sRGBEncoding;if(like){t.wrapS=like.wrapS;t.wrapT=like.wrapT}t.anisotropy=8;return t}
function materials(src,liv,key,type){const M={};const white=liv.body||0xf3f5f7,tail=liv.tail,t2=liv.tail2??tail;
 src.traverse(o=>{if(!o.isMesh||M[o.material.name])return;const m=M[o.material.name]=o.material.clone();m.envMap=env;m.envMapIntensity=/^(glass|cabin)$/.test(m.name)?1.15:m.metalness>.5?.95:.38;/* painted parts already get the hemisphere light */if(m.map)m.map.anisotropy=8});
 if(M.engine)M.engine.color.setHex(liv.eng||0xeef1f3);if(M.winglet)M.winglet.color.setHex(liv.wl??tail);
 // fin: colour bands along its height
 const B={band:[[0,.52,tail],[.52,.68,t2],[.68,1,tail]],top:[[0,.74,tail],[.74,1,t2]],root:[[0,.2,t2],[.2,1,tail]],white:[[0,.3,white],[.3,1,tail]]}[liv.fin]||[[0,1,tail]];
 M.tail.color.setHex(0xffffff);M.tail.map=canvasTex(4,512,(x,w,h)=>{for(const[a,b,c]of B){x.fillStyle=css(c);x.fillRect(0,window.Lack?Math.floor((1-b)*h):Math.floor(a*h),w,Math.ceil((b-a)*h))}});
 // fuselage: belly and cheat line are multiplied onto the panel texture (v = angle around the fuselage, 0/1 = belly)
 M.body.color.setHex(white);
 if((liv.belly||liv.line)&&M.body.map){const base=M.body.map;M.body.color.setHex(0xffffff);M.body.map=canvasTex(base.image.width,base.image.height,(x,w,h)=>{x.drawImage(base.image,0,0,w,h);x.globalCompositeOperation='multiply';const bar=(a0,a1,u0,u1,c)=>{x.fillStyle=css(c);const v0=(180-a1)/360*h,v1=(180-a0)/360*h;x.fillRect(u0*w,v0,(u1-u0)*w,v1-v0);x.fillRect(u0*w,h-v1,(u1-u0)*w,v1-v0)};
   x.fillStyle=css(white);x.fillRect(0,0,w,h);if(liv.belly)bar(118,180,.055,1,liv.belly);if(liv.line)bar(97,104,.1,.82,liv.line)},base)}
 if(window.Lack&&Lack.has(key)&&M.body.map){const p=Lack.paint(key,...dims(src,type),M.body.map.image),tex=(c,like)=>{const t=new THREE.CanvasTexture(c);t.flipY=false;t.encoding=THREE.sRGBEncoding;t.anisotropy=8;if(like){t.wrapS=like.wrapS;t.wrapT=like.wrapT}return t};M.body.color.setHex(0xffffff);M.body.map=tex(p.body,M.body.map);M.tail.map.dispose();M.tail.map=tex(p.tail);M.tail.map.flipY=false;if(M.engine)M.engine.color.set(p.eng).convertSRGBToLinear();if(M.winglet)M.winglet.color.set(p.wl).convertSRGBToLinear()}
 // every airline washes its aircraft at another rate
 let w=0;for(const ch of key||'')w=(w*31+ch.charCodeAt(0))%97;w=.55+.6*w/97;for(const k of['body','wing','tail','engine','winglet'])if(M[k])Licht.schmutz(M[k],'flug',w*(k==='tail'||k==='winglet'?.7:1));
 // after dark: light in the cabin, logo lights on the fin
 if(M.glass){M.glass.emissive.setHex(0x8a6238);M.glass.userData.nacht=.5}if(M.tail.map){M.tail.emissiveMap=M.tail.map;M.tail.emissive.setHex(0xffffff);M.tail.userData.nacht=.075}for(const k in M)M[k].emissiveIntensity=M[k].userData.nacht?0:1;
 return M}
// measures of fuselage and fin for the liveries
function dims(src,type){const V=new THREE.Vector3(),b=[1e9,-1e9,0],T=[],S=[];src.traverse(o=>{if(!o.isMesh||!/^(body|tail)$/.test(o.material.name))return;const P=floats(o.geometry.attributes.position);for(let i=0;i<P.count;i++){V.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);if(o.material.name==='body'){b[0]=Math.min(b[0],V.z);b[1]=Math.max(b[1],V.z);S.push(V.z,Math.abs(V.x))}else T.push([V.z,V.y])}});
 for(let i=0;i<S.length;i+=2){const q=(S[i]-b[0])/(b[1]-b[0]);if(q>.14&&q<.24)b[2]=Math.max(b[2],S[i+1])}/* ahead of the wing: the round section */
 let z0=1e9,z1=-1e9,y0=1e9,y1=-1e9;for(const[z,y]of T){z0=Math.min(z0,z);z1=Math.max(z1,z);y0=Math.min(y0,y);y1=Math.max(y1,y)}const h=y1-y0,row=(a,c)=>{let l=1e9,r=-1e9,n=0,q=0;for(const[z,y]of T){const u=(y-y0)/h;if(u>=a&&u<c){l=Math.min(l,z+0);r=Math.max(r,z);q+=u;n++}}return[l-z0,r-z0,q/n]},A=row(.42,.54),B=row(.82,.94),lin=i=>{const m=(B[i]-A[i])/(B[2]-A[2]);return[A[i]-m*A[2],m]};
 return[{t:type,fr:z0-b[0]+lin(0)[0],L:b[1]-b[0],R:b[2],f0:z0-b[0],f1:z1-b[0]},{z0,z1,h,le:lin(0),te:lin(1)}]}
const GEO={};let mix=null,innen=null,glas=null;const own=n=>OWN.has(n)?n:n==='cabin'?'glass':/^in_/.test(n)?'innen':'mix';
// geometry is shared by all airlines: {static, all, moving} with one entry per draw call
function geos(src,type){const st={},all={},mv={},put=(o,k,e)=>(o[k]=o[k]||[]).push(e);
 for(const node of src.children[0].children){const inv=new THREE.Matrix4().copy(node.matrixWorld).invert(),dr=DOOR.test(node.name),m=dr||MOVING.test(node.name);node.traverse(o=>{if(!o.isMesh)return;const k=own(o.material.name),e=[o.geometry,o.matrixWorld,o.material];if(!dr)put(all,k,e);if(m){const v=mv[node.name]=mv[node.name]||{node,parts:{}};put(v.parts,k,[o.geometry,new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),o.material])}else put(st,k,e)})}
 const build=o=>{const r={};for(const k in o){const L=o[k],g=merged(L);if(k==='mix'){const n=g.attributes.position.count,c=new Float32Array(n*3),q=new Float32Array(n*2);let i=0;for(const[g0,,m]of L){const e=i+(g0.index?g0.index.count:g0.attributes.position.count);for(;i<e;i++){c[i*3]=m.color.r;c[i*3+1]=m.color.g;c[i*3+2]=m.color.b;q[i*2]=m.roughness;q[i*2+1]=m.metalness}}g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('rm',new THREE.BufferAttribute(q,2))}
   if(k==='innen'){const n=g.attributes.position.count,c=new Float32Array(n*3),q=new Float32Array(n*2);let i=0;for(const[g0,,m]of L){const e=i+(g0.index?g0.index.count:g0.attributes.position.count),l=Licht.glimm(m.name);for(;i<e;i++){c[i*3]=m.color.r;c[i*3+1]=m.color.g;c[i*3+2]=m.color.b;q[i*2]=l[0];q[i*2+1]=l[1]}}g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('em',new THREE.BufferAttribute(q,2))}
   if(k==='tail'){const P=g.attributes.position,U=g.attributes.uv;g.computeBoundingBox();const b=g.boundingBox;const lack=!!window.Lack;for(let i=0;i<P.count;i++){const s=P.getX(i-i%3)+P.getX(i-i%3+1)+P.getX(i-i%3+2)>0?.5:0;U.setXY(i,lack?s+.001+.498*(P.getZ(i)-b.min.z)/(b.max.z-b.min.z):.5,lack?1-(P.getY(i)-b.min.y)/(b.max.y-b.min.y):(P.getY(i)-b.min.y)/(b.max.y-b.min.y))}}r[k]=g}return r};
 return{st:build(st),all:build(all),mv:Object.values(mv).map(v=>({name:v.node.name,pos:v.node.getWorldPosition(new THREE.Vector3()),axis:v.node.userData.axis&&new THREE.Vector3(...v.node.userData.axis),door:v.node.userData.tuer,geo:build(v.parts)}))}}
const SHADOW=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
function kit(type){if(GEO[type])return GEO[type];const n=geos(SRC[type],type),f=FAR[type]?geos(FAR[type],type):n;const one=o=>{const L=Object.values(o).map(g=>[g,new THREE.Matrix4()]);return merged(L)};return GEO[type]={n,f,shadow:one(f.all)}}
function group(geo,M,near){const G=new THREE.Group();for(const k in geo){const m=new THREE.Mesh(geo[k],k==='mix'?mix:near&&k==='innen'?innen:near&&k==='glass'?glas:M[k]);m.receiveShadow=true;if(near&&k==='glass')m.renderOrder=3;G.add(m)}return G}
/** doors of one aircraft; set(d,k) opens a leaf from 0 (shut) to 1 */
function doors(q,M,mesh){const D=[];for(const m of q.n.mv)if(m.door){const[a,s,w,g]=m.door.split(','),G=group(m.geo,M,true);G.position.copy(m.pos);G.visible=true;mesh.add(G);D.push({n:m.name,G,pos:m.pos,art:a,s:+s,w:+w,g:+g*Math.PI/180,k:0,cargo:m.name[1]==='o'})}return D}
function openDoor(d,k){d.k=k;const e=k*k*(3-2*k);if(d.art==='schieben'){const o=Math.min(1,k/.38),f=Math.max(0,(k-.30)/.70),u=o*o*(3-2*o),v=f*f*(3-2*f);d.G.position.set(d.pos.x+d.s*.30*u,d.pos.y+.05*u,d.pos.z-(d.w+.07)*v)}else{d.G.rotation.z=d.g*e;if(d.g<0)d.G.position.set(d.pos.x-.24*Math.min(1,e*2.5),d.pos.y-.10*Math.min(1,e*2.5),d.pos.z)}}
/** parked: rigid near and far model; active: rigid airframe plus gears, steering, wheels, flaps and spoilers. A light copy casts the shadow. */
function make(type,liv,key,active){if(!SRC[type]||!env||!window.Boden3D)return null;if(!mix)mix=Boden3D.pbr(env);if(!innen){innen=Licht.innen(env);glas=Licht.scheibe(env)}const k=type+key,M=CACHE[k]||(CACHE[k]=materials(SRC[type],liv,key,type)),q=kit(type);const shadow=new THREE.Mesh(q.shadow,SHADOW);shadow.castShadow=true;
 if(!active){const mesh=group(q.n.all,M,true);return{mesh,far:group(q.f.all,M),shadow,doors:doors(q,M,mesh)}}
 const out={mesh:group(q.n.st,M,true),far:group(q.f.st,M),shadow,gears:[],flaps:[],spoils:[],wheels:[],steer:null,bay:null},by={};out.doors=doors(q,M,out.mesh);
 for(const m of q.n.mv){if(m.door)continue;const G=group(m.geo,M,true),n=m.name;G.position.copy(m.pos);by[n]={G,pos:m.pos};if(n==='bay')out.bay=G;
  else if(n.startsWith('gear')){const nose=n==='gearNose',c=/^gear(Body|Centre)/.test(n);out.gears.push({G,axis:nose||c?'x':'z',dir:nose?1:c?-1:n.endsWith('L')?1:-1})}
  else if(n.startsWith('flap')||n.startsWith('spoiler'))(n[0]==='f'?out.flaps:out.spoils).push({G,axis:m.axis})}
 const hang=(c,p)=>{const C=by[c],P=by[p];if(!C||!P)return;C.G.position.copy(C.pos).sub(P.pos);P.G.add(C.G)};
 hang('steerNose','gearNose');if(by.steerNose)out.steer=by.steerNose.G;
 for(const n in by)if(n.startsWith('wheel')){hang(n,n==='wheelNose'?'steerNose':'gear'+n.slice(5).replace(/\d+$/,''));out.wheels.push({G:by[n].G,r:by[n].pos.y})}
 return out}
window.ACGLB={openDoor,env:()=>env,load,want,setup,make,has:t=>!!SRC[t]};
})();
