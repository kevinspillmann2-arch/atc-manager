/* ATC Manager – Blender aircraft (models/*.glb, built by tools/blender/aircraft.py) for the 3D view.
   Same frame as models3d.js: x = right wing, y = up, z = aft, origin on the ground at half length. */
(function(){
'use strict';
const TYPES=['BCS1','BCS3','A319','A320','A20N','A321','A21N','B738','E190','E195','E295','CRJ9','B763','A333','A343','A359','B77W','B789','A388'],BUSY={},SRC={},CACHE={};let env=null;
const MOVING=/^(gear|flap|spoiler|bay)/;
// only the types that are needed are fetched
async function load(types){const L=new THREE.GLTFLoader();L.setMeshoptDecoder(MeshoptDecoder);
 await Promise.all([...new Set(types)].filter(t=>TYPES.includes(t)&&!SRC[t]).map(async t=>{try{const g=await L.loadAsync('models/'+t+'.glb');g.scene.updateMatrixWorld(true);SRC[t]=g.scene}catch(e){console.warn('Modell '+t+' nicht geladen, einfache Version wird benutzt',e)}}))}
/** fetch a type that turned up later; cb runs once when it is ready */
function want(t,cb){if(!TYPES.includes(t)||BUSY[t])return;BUSY[t]=1;load([t]).then(()=>{if(SRC[t]){BUSY[t]=0;cb()}})}// a failed type stays on the simple model
// small sky/ground environment so that paint, glass and metal have something to reflect
function setup(renderer){const s=new THREE.Scene(),g=new THREE.SphereGeometry(50,48,24),c=[],p=g.attributes.position,C=(h,k)=>new THREE.Color(h).multiplyScalar(k);
 const top=C(0x5f93d2,.95),hor=C(0xe4edf3,1.15),gr=C(0x7d8076,.42),q=new THREE.Color();
 for(let i=0;i<p.count;i++){const y=p.getY(i)/50;y>=0?q.copy(hor).lerp(top,Math.min(1,y*1.7)):q.copy(hor).lerp(gr,Math.min(1,-y*9));c.push(q.r,q.g,q.b)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));s.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
 const pm=new THREE.PMREMGenerator(renderer);env=pm.fromScene(s,.01).texture;pm.dispose();for(const k in CACHE)delete CACHE[k]}
// compressed files store integers: back to floats
const DN=new Map([[Int8Array,127],[Uint8Array,255],[Int16Array,32767],[Uint16Array,65535]]);
function floats(a){const n=a.count,k=a.itemSize,o=new Float32Array(n*k),src=a.isInterleavedBufferAttribute?a.data.array:a.array,st=a.isInterleavedBufferAttribute?a.data.stride:k,of=a.isInterleavedBufferAttribute?a.offset:0,d=a.normalized?DN.get(src.constructor)||1:1;for(let i=0;i<n;i++)for(let j=0;j<k;j++)o[i*k+j]=src[i*st+of+j]/d;return new THREE.BufferAttribute(o,k)}
function plain(g){const G=new THREE.BufferGeometry();for(const k of['position','normal','uv'])if(g.attributes[k])G.setAttribute(k,floats(g.attributes[k]));if(g.index)G.setIndex(g.index);return G}
function merged(parts){let n=0;for(const[g]of parts)n+=g.index?g.index.count:g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
 for(const[g0,m]of parts){const g=(g=>g.index?g.toNonIndexed():g)(plain(g0)).applyMatrix4(m),k=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)U.set(g.attributes.uv.array,o*2);o+=k}
 const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,3));G.setAttribute('uv',new THREE.BufferAttribute(U,2));return G}
const css=h=>'#'+h.toString(16).padStart(6,'0');
function canvasTex(w,h,draw,like){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.flipY=false;t.encoding=THREE.sRGBEncoding;if(like){t.wrapS=like.wrapS;t.wrapT=like.wrapT}t.anisotropy=8;return t}
function materials(src,liv){const M={};const white=liv.body||0xf3f5f7,tail=liv.tail,t2=liv.tail2??tail;
 src.traverse(o=>{if(!o.isMesh||M[o.material.name])return;const m=M[o.material.name]=o.material.clone();m.envMap=env;m.envMapIntensity=/^(glass|cabin)$/.test(m.name)?1.15:m.metalness>.5?.95:.38;/* painted parts already get the hemisphere light */if(m.map)m.map.anisotropy=8});
 if(M.engine)M.engine.color.setHex(liv.eng||0xeef1f3);if(M.winglet)M.winglet.color.setHex(liv.wl??tail);
 // fin: colour bands along its height
 const B={band:[[0,.52,tail],[.52,.68,t2],[.68,1,tail]],top:[[0,.74,tail],[.74,1,t2]],root:[[0,.2,t2],[.2,1,tail]],white:[[0,.3,white],[.3,1,tail]]}[liv.fin]||[[0,1,tail]];
 M.tail.color.setHex(0xffffff);M.tail.map=canvasTex(4,512,(x,w,h)=>{for(const[a,b,c]of B){x.fillStyle=css(c);x.fillRect(0,Math.floor(a*h),w,Math.ceil((b-a)*h))}});
 // fuselage: belly and cheat line are multiplied onto the panel texture (v = angle around the fuselage, 0/1 = belly)
 M.body.color.setHex(white);
 if((liv.belly||liv.line)&&M.body.map){const base=M.body.map;M.body.color.setHex(0xffffff);M.body.map=canvasTex(base.image.width,base.image.height,(x,w,h)=>{x.drawImage(base.image,0,0,w,h);x.globalCompositeOperation='multiply';const bar=(a0,a1,u0,u1,c)=>{x.fillStyle=css(c);const v0=(180-a1)/360*h,v1=(180-a0)/360*h;x.fillRect(u0*w,v0,(u1-u0)*w,v1-v0);x.fillRect(u0*w,h-v1,(u1-u0)*w,v1-v0)};
   x.fillStyle=css(white);x.fillRect(0,0,w,h);if(liv.belly)bar(118,180,.055,1,liv.belly);if(liv.line)bar(97,104,.1,.82,liv.line)},base)}
 return M}
function group(parts,M){const G=new THREE.Group();for(const[name,list]of Object.entries(parts)){const m=new THREE.Mesh(merged(list),M[name]);m.castShadow=m.receiveShadow=true;G.add(m)}return G}
function prepare(type,liv,key){const k=type+key;if(CACHE[k])return CACHE[k];const src=SRC[type],M=materials(src,liv),st={},all={},mv=[];
 const add=(o,name,m)=>{(o[name]=o[name]||[]).push(m)};
 for(const node of src.children[0].children){const own={};let any=false;
  node.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;add(all,n,[o.geometry,o.matrixWorld]);any=true;
   if(MOVING.test(node.name))add(own,n,[o.geometry,new THREE.Matrix4().copy(node.matrixWorld).invert().multiply(o.matrixWorld)]);else add(st,n,[o.geometry,o.matrixWorld])});
  if(any&&MOVING.test(node.name))mv.push({name:node.name,pos:node.getWorldPosition(new THREE.Vector3()),axis:node.userData.axis&&new THREE.Vector3(...node.userData.axis),geo:group(own,M)})}
 const CK=(parts)=>{const g=group(parts,M);const t=g.children.find(m=>m.material===M.tail);if(t){const P=t.geometry.attributes.position,U=t.geometry.attributes.uv;t.geometry.computeBoundingBox();const b=t.geometry.boundingBox;for(let i=0;i<P.count;i++)U.setXY(i,.5,(P.getY(i)-b.min.y)/(b.max.y-b.min.y))}return g};
 return CACHE[k]={get parked(){return this._p||(this._p=CK(all))},get active(){return this._a||(this._a=CK(st))},moving:mv}}
/** parked: one rigid group; active: rigid airframe + hinged gears, flaps and spoilers */
function make(type,liv,key,active){if(!SRC[type]||!env)return null;const p=prepare(type,liv,key);if(!active)return{mesh:p.parked.clone()};
 const out={mesh:p.active.clone(),gears:[],flaps:[],spoils:[],bay:null};
 for(const m of p.moving){const G=m.geo.clone();G.position.copy(m.pos);if(m.name==='bay'){out.bay=G;continue}
  if(m.name.startsWith('gear')){const nose=m.name==='gearNose';out.gears.push({G,axis:nose||/^gear(Body|Centre)/.test(m.name)?'x':'z',dir:nose?1:/^gear(Body|Centre)/.test(m.name)?-1:m.name.endsWith('L')?1:-1})}
  else (m.name.startsWith('flap')?out.flaps:out.spoils).push({G,axis:m.axis})}
 return out}
window.ACGLB={env:()=>env,load,want,setup,make,has:t=>!!SRC[t]};
})();
