/* ATC Manager – detailed 3D aircraft models built from real dimensions.
   Model frame: x = right wing, y = up (0 = ground), z = aft, nose tip at z = -L/2. Units: metres. */
(function(){
'use strict';
const D2R=Math.PI/180,tan=x=>Math.tan(x*D2R);
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const g=(u,p,q)=>Math.pow(Math.max(0,1-Math.pow(1-clamp(u,0,1),p)),1/q);

/* ---------------- real-world specifications ----------------
 L length, S span, H height, W/Hf fuselage width/height, c0 belly clearance at the wing,
 nose:{l length of nose taper, tip y of nose tip rel. centre (in R), ps/pt/pb shape powers, ck cockpit style}
 tail:{l length of tail cone, ey end height (R), er APU radius}
 wing:{le root LE from nose, cr root chord at fuselage, ct tip chord, bt structural semispan, sw 25% sweep, dih, k kink (fraction), tei inboard TE sweep, y root height (R), tc thickness, tip:'shark'|'blend'|'winglet'|'raked'|'curve'|'fence', wh winglet height}
 eng:{x:[spanwise], d nacelle diameter, l length, cl ground clearance (inner), f share ahead of LE, k:'cfm'|'cfm7'|'leap'|'gtf'|'tf'|'ge90'|'b787'|'xwb'|'rr', rear}
 vt:{c root chord, ct tip chord, sw LE sweep, z root LE from tail end}
 ht:{s span, c root chord, ct tip chord, sw LE sweep, dih, z root LE from tail end, y height (R) | tee}
 gear:{nz nose gear from nose, wb wheelbase, tr main track, w wheels per main (2/4/6), dm/dn wheel dia, c centre gear [wheels,dz], b body gears [track,wheels,dz]}
 win:{p pitch, rows:[[y in R, from, to (m from nose)]]}
 doors:[m from nose], ud upper deck doors
*/
const AIRBUS_NB_NOSE={l:5.8,tip:-.24,ps:2.35,pt:1.7,pb:2.5,ck:'airbus'};
const SPEC={
 BCS1:{L:35.0,S:35.1,H:11.5,W:3.70,Hf:3.70,c0:1.15,nose:{l:5.6,tip:-.22,ps:1.9,pt:1.45,pb:2.4,ck:'a220'},tail:{l:9.5,ey:.42,er:.2},
  wing:{le:13.0,cr:5.6,ct:1.45,bt:17.4,sw:25,dih:5,k:.34,tei:4,y:-.62,tc:.14,tip:'raked',wh:0},
  eng:{x:[5.3],d:2.2,l:4.4,cl:.62,f:.62,k:'gtf'},vt:{c:5.4,ct:2.0,sw:39,z:6.8},ht:{s:11.6,c:3.3,ct:1.25,sw:33,dih:4,z:5.0,y:.18},
  gear:{nz:4.3,wb:12.9,tr:6.6,w:2,dm:1.17,dn:.7},win:{p:.56,rows:[[.12,3.9,27.4]]},doors:[2.9,29.6]},
 BCS3:{L:38.7,S:35.1,H:11.5,W:3.70,Hf:3.70,c0:1.15,nose:{l:5.6,tip:-.22,ps:1.9,pt:1.45,pb:2.4,ck:'a220'},tail:{l:9.5,ey:.42,er:.2},
  wing:{le:15.0,cr:5.6,ct:1.45,bt:17.4,sw:25,dih:5,k:.34,tei:4,y:-.62,tc:.14,tip:'raked',wh:0},
  eng:{x:[5.3],d:2.2,l:4.4,cl:.62,f:.62,k:'gtf'},vt:{c:5.4,ct:2.0,sw:39,z:6.8},ht:{s:11.6,c:3.3,ct:1.25,sw:33,dih:4,z:5.0,y:.18},
  gear:{nz:4.3,wb:15.4,tr:6.6,w:2,dm:1.17,dn:.7},win:{p:.56,rows:[[.12,3.9,31.1]]},doors:[2.9,15.9,33.3]},
 A319:{L:33.84,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.2,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:11.9,cr:6.1,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.6,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.1,l:4.4,cl:.56,f:.68,k:'cfm'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:11.04,tr:7.59,w:2,dm:1.14,dn:.76},win:{p:.533,rows:[[.12,4.2,26.6]]},doors:[3.0,28.6]},
 A320:{L:37.57,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.2,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:13.7,cr:6.1,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.6,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.1,l:4.4,cl:.56,f:.68,k:'cfm'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:12.64,tr:7.59,w:2,dm:1.14,dn:.76},win:{p:.533,rows:[[.12,4.2,30.3]]},doors:[3.0,14.0,15.0,32.3]},
 A20N:{L:37.57,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.2,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:13.7,cr:6.1,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.6,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.45,l:4.9,cl:.48,f:.7,k:'leap'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:12.64,tr:7.59,w:2,dm:1.14,dn:.76},win:{p:.533,rows:[[.12,4.2,30.3]]},doors:[3.0,14.0,15.0,32.3]},
 A321:{L:44.51,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.2,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:17.3,cr:6.3,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.6,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.1,l:4.4,cl:.56,f:.68,k:'cfm'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:16.9,tr:7.59,w:2,dm:1.27,dn:.76},win:{p:.533,rows:[[.12,4.2,37.2]]},doors:[3.0,12.7,23.1,39.3]},
 A21N:{L:44.51,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.2,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:17.3,cr:6.3,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.6,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.45,l:4.9,cl:.48,f:.7,k:'leap'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:16.9,tr:7.59,w:2,dm:1.27,dn:.76},win:{p:.533,rows:[[.12,4.2,37.2]]},doors:[3.0,12.7,23.1,39.3]},
 B738:{L:39.47,S:35.79,H:12.55,W:3.76,Hf:4.01,c0:.95,nose:{l:6.6,tip:-.36,ps:1.6,pt:1.22,pb:2.0,ck:'boeing'},tail:{l:10.8,ey:.40,er:.24},
  wing:{le:14.9,cr:6.6,ct:1.25,bt:17.15,sw:25,dih:6,k:.30,tei:0,y:-.62,tc:.15,tip:'winglet',wh:2.47},
  eng:{x:[4.9],d:2.05,l:4.3,cl:.46,f:.9,k:'cfm7'},vt:{c:6.6,ct:2.0,sw:38,z:8.0,df:1.7,dh:.1},ht:{s:14.35,c:4.3,ct:1.4,sw:33,dih:7,z:6.6,y:.12},
  gear:{nz:3.3,wb:15.6,tr:5.72,w:2,dm:1.13,dn:.69},win:{p:.508,rows:[[.12,4.1,32.0]]},doors:[3.1,16.6,17.4,34.6]},
 E190:{L:36.24,S:28.72,H:10.57,W:3.01,Hf:3.35,c0:1.0,nose:{l:5.2,tip:-.26,ps:1.6,pt:1.35,pb:1.9,ck:'ejet'},tail:{l:9.2,ey:.42,er:.18},
  wing:{le:14.2,cr:5.3,ct:1.3,bt:13.65,sw:23.5,dih:5,k:.36,tei:5,y:-.62,tc:.14,tip:'blend',wh:1.55},
  eng:{x:[5.0],d:1.75,l:3.7,cl:.72,f:.7,k:'tf'},vt:{c:5.0,ct:1.9,sw:42,z:6.2},ht:{s:10.0,c:3.0,ct:1.1,sw:33,dih:7,z:5.0,y:.25},
  gear:{nz:3.3,wb:14.6,tr:5.94,w:2,dm:1.0,dn:.62},win:{p:.56,rows:[[.12,3.9,28.6]]},doors:[2.6,30.8]},
 E195:{L:38.65,S:28.72,H:10.55,W:3.01,Hf:3.35,c0:1.0,nose:{l:5.2,tip:-.26,ps:1.6,pt:1.35,pb:1.9,ck:'ejet'},tail:{l:9.2,ey:.42,er:.18},
  wing:{le:15.5,cr:5.3,ct:1.3,bt:13.65,sw:23.5,dih:5,k:.36,tei:5,y:-.62,tc:.14,tip:'blend',wh:1.55},
  eng:{x:[5.0],d:1.75,l:3.7,cl:.72,f:.7,k:'tf'},vt:{c:5.0,ct:1.9,sw:42,z:6.2},ht:{s:10.0,c:3.0,ct:1.1,sw:33,dih:7,z:5.0,y:.25},
  gear:{nz:3.3,wb:16.0,tr:5.94,w:2,dm:1.0,dn:.62},win:{p:.56,rows:[[.12,3.9,31.0]]},doors:[2.6,33.2]},
 E295:{L:41.5,S:35.12,H:10.9,W:3.01,Hf:3.35,c0:1.15,nose:{l:5.2,tip:-.26,ps:1.6,pt:1.35,pb:1.9,ck:'ejet'},tail:{l:9.4,ey:.42,er:.18},
  wing:{le:16.6,cr:5.6,ct:1.15,bt:17.56,sw:27,dih:5,k:.32,tei:4,y:-.62,tc:.14,tip:'raked',wh:0},
  eng:{x:[5.4],d:2.25,l:4.3,cl:.6,f:.66,k:'gtf'},vt:{c:5.0,ct:1.9,sw:42,z:6.2},ht:{s:10.2,c:3.0,ct:1.1,sw:33,dih:7,z:5.0,y:.25},
  gear:{nz:3.3,wb:17.4,tr:6.6,w:2,dm:1.1,dn:.65},win:{p:.56,rows:[[.12,3.9,33.6]]},doors:[2.6,36.0]},
 CRJ9:{L:36.2,S:24.85,H:7.51,W:2.69,Hf:2.69,c0:.62,nose:{l:5.4,tip:-.1,ps:1.5,pt:1.25,pb:1.7,ck:'crj'},tail:{l:9.8,ey:.38,er:.16},
  wing:{le:16.6,cr:4.8,ct:1.1,bt:11.9,sw:26.5,dih:2.5,k:.34,tei:6,y:-.6,tc:.13,tip:'blend',wh:1.2},
  eng:{x:[0],d:1.45,l:3.9,cl:0,f:0,k:'tf',rear:{z:27.3,y:.45}},vt:{c:4.6,ct:2.6,sw:44,z:6.3,te:4.0},ht:{s:8.54,c:2.4,ct:1.0,sw:33,dih:-2,z:2.6,tee:1},
  gear:{nz:2.7,wb:17.3,tr:4.05,w:2,dm:.87,dn:.6},win:{p:.51,rows:[[.12,3.3,27.0]]},doors:[2.3,29.0]},
 B763:{L:54.94,S:47.57,H:15.85,W:5.03,Hf:5.41,c0:1.6,nose:{l:8.6,tip:-.3,ps:1.8,pt:1.35,pb:2.1,ck:'b767'},tail:{l:14.5,ey:.38,er:.3},
  wing:{le:20.9,cr:9.8,ct:2.3,bt:22.3,sw:31.5,dih:6,k:.33,tei:2,y:-.6,tc:.15,tip:'winglet',wh:3.4},
  eng:{x:[7.85],d:2.85,l:5.6,cl:.9,f:.72,k:'cf6'},vt:{c:8.6,ct:3.0,sw:40,z:10.4},ht:{s:18.62,c:5.8,ct:1.9,sw:36,dih:7,z:8.8,y:.12},
  gear:{nz:6.1,wb:22.76,tr:9.30,w:4,dm:1.17,dn:.95},win:{p:.508,rows:[[.12,5.6,47.2]]},doors:[4.1,15.2,27.3,48.8]},
 A333:{L:63.69,S:60.3,H:16.79,W:5.64,Hf:5.64,c0:1.75,nose:{l:9.5,tip:-.28,ps:2.1,pt:1.55,pb:2.3,ck:'airbus'},tail:{l:16.5,ey:.36,er:.3},
  wing:{le:23.6,cr:10.6,ct:2.3,bt:29.0,sw:30,dih:5.6,k:.35,tei:3,y:-.6,tc:.15,tip:'winglet',wh:2.74},
  eng:{x:[9.37],d:3.0,l:5.7,cl:.9,f:.72,k:'rr'},vt:{c:9.0,ct:3.3,sw:43,z:11.8},ht:{s:19.4,c:6.3,ct:2.1,sw:34,dih:6,z:10.5,y:.05},
  gear:{nz:6.6,wb:25.6,tr:10.69,w:4,dm:1.4,dn:1.05},win:{p:.533,rows:[[.12,6.2,56.0]]},doors:[4.6,17.9,38.4,57.6]},
 A343:{L:63.69,S:60.3,H:16.91,W:5.64,Hf:5.64,c0:1.75,nose:{l:9.5,tip:-.28,ps:2.1,pt:1.55,pb:2.3,ck:'airbus'},tail:{l:16.5,ey:.36,er:.3},
  wing:{le:23.6,cr:10.6,ct:2.3,bt:29.0,sw:30,dih:5.6,k:.35,tei:3,y:-.6,tc:.15,tip:'winglet',wh:2.74},
  eng:{x:[9.9,17.9],d:2.15,l:5.0,cl:.95,f:.72,k:'cfm56c'},vt:{c:9.0,ct:3.3,sw:43,z:11.8},ht:{s:19.4,c:6.3,ct:2.1,sw:34,dih:6,z:10.5,y:.05},
  gear:{nz:6.6,wb:25.4,tr:10.69,w:4,dm:1.4,dn:1.05,c:[2,-.3]},win:{p:.533,rows:[[.12,6.2,56.0]]},doors:[4.6,17.9,38.4,57.6]},
 A359:{L:66.8,S:64.75,H:17.05,W:5.96,Hf:6.09,c0:1.8,nose:{l:10.2,tip:-.3,ps:1.8,pt:1.38,pb:2.1,ck:'a350'},tail:{l:17.0,ey:.36,er:.32},
  wing:{le:25.4,cr:11.6,ct:2.0,bt:30.6,sw:31.9,dih:6,k:.34,tei:2,y:-.6,tc:.14,tip:'curve',wh:2.4},
  eng:{x:[10.5],d:3.55,l:6.4,cl:.95,f:.74,k:'xwb'},vt:{c:9.6,ct:3.2,sw:44,z:12.2},ht:{s:18.8,c:6.6,ct:2.0,sw:36,dih:7,z:11.0,y:.05},
  gear:{nz:6.9,wb:28.7,tr:10.6,w:4,dm:1.4,dn:1.05},win:{p:.533,rows:[[.12,6.6,59.0]]},doors:[4.9,18.6,41.5,61.1]},
 B77W:{L:73.86,S:64.8,H:18.5,W:6.19,Hf:6.2,c0:1.9,nose:{l:10.4,tip:-.26,ps:2.0,pt:1.5,pb:2.2,ck:'b777'},tail:{l:18.3,ey:.38,er:.36},
  wing:{le:28.9,cr:12.8,ct:2.4,bt:29.6,sw:31.6,dih:6,k:.30,tei:2,y:-.62,tc:.15,tip:'raked',wh:0},
  eng:{x:[9.75],d:4.1,l:7.4,cl:.9,f:.66,k:'ge90'},vt:{c:10.4,ct:3.7,sw:42,z:13.6},ht:{s:21.5,c:7.2,ct:2.3,sw:36,dih:7,z:12.1,y:.08},
  gear:{nz:7.4,wb:31.2,tr:10.97,w:6,dm:1.32,dn:1.1},win:{p:.508,rows:[[.12,6.3,66.2]]},doors:[5.2,16.8,34.0,47.6,67.9]},
 B789:{L:62.81,S:60.12,H:17.02,W:5.77,Hf:5.97,c0:1.75,nose:{l:9.0,tip:-.18,ps:1.55,pt:1.2,pb:1.8,ck:'b787'},tail:{l:16.0,ey:.38,er:.3},
  wing:{le:23.7,cr:10.4,ct:1.8,bt:27.5,sw:32.2,dih:6.5,k:.33,tei:2,y:-.62,tc:.14,tip:'raked',wh:0},
  eng:{x:[9.85],d:3.35,l:6.3,cl:.95,f:.74,k:'b787'},vt:{c:9.2,ct:3.0,sw:44,z:11.3},ht:{s:19.0,c:6.2,ct:1.9,sw:37,dih:7,z:10.2,y:.08},
  gear:{nz:6.7,wb:25.6,tr:9.8,w:4,dm:1.32,dn:1.0},win:{p:.61,rows:[[.12,6.4,55.4]]},doors:[4.9,16.0,39.0,57.0]},
 A388:{L:72.72,S:79.75,H:24.09,W:7.14,Hf:8.41,c0:2.0,nose:{l:11.5,tip:-.5,ps:2.2,pt:2.3,pb:2.4,ck:'a380'},tail:{l:20.0,ey:.30,er:.36},
  wing:{le:26.4,cr:17.0,ct:4.1,bt:39.75,sw:33.5,dih:5.6,k:.36,tei:5,y:-.66,tc:.14,tip:'fence',wh:1.6},
  eng:{x:[14.4,25.6],d:3.35,l:5.9,cl:1.85,f:.72,k:'rr'},vt:{c:14.6,ct:5.3,sw:40,z:16.4},ht:{s:30.37,c:10.2,ct:3.2,sw:36,dih:7,z:14.6,y:.0},
  gear:{nz:7.6,wb:33.6,tr:12.46,w:4,dm:1.4,dn:1.27,b:[5.26,6,-3.2]},win:{p:.533,rows:[[-.16,6.3,64.6],[.5,9.0,62.0]]},doors:[5.0,16.6,30.2,44.0,57.4],ud:[11.5,40.0,60.0]}
};

/* ---------------- geometry helpers ---------------- */
function mkGeo(pos,idx,cols){const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setIndex(idx);G.computeVertexNormals();const n=G.toNonIndexed();
 if(cols){const c=new Float32Array(n.attributes.position.count*3);const ii=idx;for(let k=0;k<ii.length;k++){c[k*3]=cols[ii[k]*3];c[k*3+1]=cols[ii[k]*3+1];c[k*3+2]=cols[ii[k]*3+2]}n.setAttribute('color',new THREE.BufferAttribute(c,3))}
 return n}
function paint(geo,hex){const c=new THREE.Color(hex);const n=geo.attributes.position.count;const a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}geo.setAttribute('color',new THREE.BufferAttribute(a,3));return geo}
function std(geo,hex,m){let G=geo.index?geo.toNonIndexed():geo;if(m)G.applyMatrix4(m);for(const k of Object.keys(G.attributes))if(!['position','normal'].includes(k))G.deleteAttribute(k);if(!G.attributes.normal)G.computeVertexNormals();return paint(G,hex)}
// loft rings (arrays of [x,y,z]) into a surface; closed = ring wraps
function loft(rings,closed,hex,capA,capB){const pos=[],idx=[];const n=rings[0].length;for(const r of rings)for(const p of r)pos.push(p[0],p[1],p[2]);
 const m=closed?n:n-1;for(let i=0;i<rings.length-1;i++)for(let j=0;j<m;j++){const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+j,d=(i+1)*n+(j+1)%n;idx.push(a,c,b,b,c,d)}
 const cap=(ri,flip)=>{const base=pos.length/3;let cx=0,cy=0,cz=0;for(const p of rings[ri]){cx+=p[0];cy+=p[1];cz+=p[2]}pos.push(cx/n,cy/n,cz/n);for(let j=0;j<n;j++){const a=ri*n+j,b=ri*n+(j+1)%n;flip?idx.push(base,b,a):idx.push(base,a,b)}};
 if(capA)cap(0,false);if(capB)cap(rings.length-1,true);
 const G=mkGeo(pos,idx);return paint(G,hex)}
const M=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(sx,sy,sz));
// NACA 4-digit style section, returns [x along chord 0..1, y] closed loop (upper TE->LE->lower TE)
function airfoil(t,camber=0.02,N=12){const up=[],lo=[];for(let i=0;i<=N;i++){const x=(1-Math.cos(i/N*Math.PI))/2;const yt=5*t*(0.2969*Math.sqrt(x)-0.126*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x);const yc=camber*4*x*(1-x);up.push([x,yc+yt]);lo.push([x,yc-yt])}
 return up.slice().reverse().concat(lo.slice(1,-1))}
const AFH={wing:airfoil(1,0.022),tail:airfoil(1,0)},AFL={wing:airfoil(1,0.022,4),tail:airfoil(1,0,3)};let AF=AFH;

/* ---------------- builder ---------------- */
function build(type,tailHex,lo){AF=lo?AFL:AFH;
 const P=SPEC[type]||SPEC.A320;const L=P.L,h=L/2,W=P.W,Hf=P.Hf,R=Hf/2,Rw=W/2,Hc=P.c0+R;
 const WHITE=0xf3f5f7,GREY=0xd2d7dc,METAL=0xb8bec4,DARK=0x1c2731,TYRE=0x1e2124,HUB=0xa9b0b6;
 const out={static:[],gears:[],flaps:[],spoils:[],info:{}};const S=out.static;
 /* ----- fuselage ----- */
 const n=P.nose,tl=P.tail,zt0=L-tl.l;
 function sec(z){const zn=z+h;// distance from nose tip
  if(zn<n.l){const u=zn/n.l,tip=n.tip*R;const top=tip+(R-tip)*g(u,n.pt,n.pt),bot=tip-(R+tip)*g(u,n.pb,n.pb),hw=Rw*g(u,n.ps,n.ps);const cy=tip*Math.pow(1-u,1.6);return[cy,top,bot,hw]}
  if(zn>zt0){const u=(zn-zt0)/tl.l,ey=tl.ey*R,er=tl.er;const top=lerp(R,ey+er,Math.pow(u,2.1)),bot=lerp(-R,ey-er,Math.pow(u,1.15)),hw=lerp(Rw,er,Math.pow(u,1.45));const cy=clamp(lerp(0,ey,Math.pow(u,1.3)),bot+0.01,top-0.01);return[cy,top,bot,hw]}
  return[0,R,-R,Rw]}
 const fp=(z,th,off=0)=>{const[cy,top,bot,hw]=sec(z);const s=Math.sin(th),c=Math.cos(th);const x=(hw+off)*s,y=c>=0?cy+(top-cy+off)*c:cy+(cy-bot+off)*c;return[x,Hc+y,z]};
 out.fp=fp;out.sec=sec;
 {const zs=[];const nN=lo?9:34,nT=lo?7:26;for(let i=0;i<=nN;i++)zs.push(-h+Math.pow(i/nN,1.7)*n.l);const mid=Math.max(2,Math.round((zt0-n.l)/6));for(let i=1;i<mid;i++)zs.push(-h+n.l+(zt0-n.l)*i/mid);for(let i=0;i<=nT;i++)zs.push(-h+zt0+tl.l*i/nT);
  const SEG=lo?14:44;const rings=zs.map((z,i)=>{const r=[];for(let j=0;j<SEG;j++){const th=j/SEG*Math.PI*2;const p=fp(z,th);if(i===0){p[0]*=0.001}r.push(p)}return r});
  S.push(loft(rings,true,WHITE,false,true))}
 /* surface patches (windows, doors) */
 const patch=(z0,z1,a0,a1,off,hex,nz=3,na=3)=>{const rings=[];for(let i=0;i<=nz;i++){const z=lerp(z0,z1,i/nz);const r=[];for(let j=0;j<=na;j++)r.push(fp(z,lerp(a0,a1,j/na)*D2R,off));rings.push(r)}return loft(rings,false,hex)};
 const quad=(pts,off,hex)=>{// pts: 4 corners [zFromNose, angleDeg] in order
  const rings=[];for(let i=0;i<=2;i++){const t=i/2;const A=[lerp(pts[0][0],pts[3][0],t),lerp(pts[0][1],pts[3][1],t)],B=[lerp(pts[1][0],pts[2][0],t),lerp(pts[1][1],pts[2][1],t)];const r=[];for(let j=0;j<=4;j++){const s=j/4;r.push(fp(-h+lerp(A[0],B[0],s),lerp(A[1],B[1],s)*D2R,off))}rings.push(r)}return loft(rings,false,hex)};
 // cockpit windows per family (z in units of R from nose tip, angle from top)
 const CK={
  airbus:[[[1.17,4],[1.17,33],[1.45,37],[1.45,4]],[[1.5,41],[1.5,62],[1.92,62],[1.92,45]],[[1.97,47],[1.97,62],[2.3,62],[2.3,50]]],
  a220:[[[1.12,4],[1.12,32],[1.42,38],[1.42,4]],[[1.47,42],[1.47,64],[1.95,64],[1.95,46]],[[2.0,48],[2.0,64],[2.25,64],[2.25,52]]],
  a350:'mask',a380:[[[1.0,4],[1.0,30],[1.24,35],[1.24,4]],[[1.28,38],[1.28,56],[1.62,56],[1.62,40]],[[1.66,41],[1.66,56],[1.9,56],[1.9,44]]],
  boeing:[[[1.25,5],[1.25,30],[1.5,35],[1.5,5]],[[1.53,38],[1.53,60],[1.86,58],[1.86,43]],[[1.9,45],[1.9,57],[2.18,56],[2.18,48]]],
  b767:[[[1.2,4],[1.2,32],[1.48,36],[1.48,4]],[[1.52,40],[1.52,62],[1.9,61],[1.9,45]],[[1.95,47],[1.95,61],[2.25,60],[2.25,50]]],
  b777:[[[1.12,4],[1.12,33],[1.42,37],[1.42,4]],[[1.46,41],[1.46,62],[1.86,61],[1.86,45]],[[1.9,47],[1.9,61],[2.2,60],[2.2,50]]],
  b787:[[[1.18,3],[1.18,36],[1.5,42],[1.5,3]],[[1.54,45],[1.54,64],[1.92,62],[1.92,49]]],
  ejet:[[[1.28,4],[1.28,32],[1.6,36],[1.6,4]],[[1.65,40],[1.65,62],[2.05,61],[2.05,45]],[[2.1,47],[2.1,61],[2.4,60],[2.4,50]]],
  crj:[[[1.5,4],[1.5,32],[1.95,36],[1.95,4]],[[2.0,40],[2.0,62],[2.5,61],[2.5,45]],[[2.56,47],[2.56,60],[2.9,59],[2.9,50]]]};
 const ck=CK[n.ck]||CK.airbus;if(!lo){
 if(ck==='mask'){for(const s of[-1,1]){S.push(quad([[1.14,0],[1.14,s*50],[1.52,s*56],[1.52,0]].map(p=>[p[0]*R,p[1]]),0.03,DARK));S.push(quad([[1.55,s*44],[1.55,s*63],[2.05,s*62],[2.05,s*50]].map(p=>[p[0]*R,p[1]]),0.03,DARK))}}
 else for(const s of[-1,1])for(const w of ck)S.push(quad(w.map(p=>[p[0]*R,p[1]*s]),0.03,DARK));
 // cabin windows (dark) and doors
 for(const[ry,z0,z1]of P.win.rows){const y=ry*R;// angle at which the surface reaches this height on the cylinder
  const th=Math.acos(clamp(y/R,-1,1));const da=0.22/R/D2R,dz=0.36;
  for(let z=z0;z<=z1;z+=P.win.p){if(P.doors.some(d=>Math.abs(d-z)<0.75)&&ry<0.4)continue;if(P.ud&&ry>=0.4&&P.ud.some(d=>Math.abs(d-z)<0.75))continue;
   for(const s of[-1,1])S.push(patch(-h+z-0.13,-h+z+0.13,s*(th/D2R-da*0.8),s*(th/D2R+da*0.8),0.02,0x26313b,1,1))}}
 for(const s of[-1,1]){for(const d of P.doors){const th=Math.acos(0.02)/D2R,da=1.95/R/D2R/2;S.push(patch(-h+d-0.48,-h+d+0.48,s*(th-da*0.88),s*(th+da*1.05),0.012,0xaeb5bb,1,2));S.push(patch(-h+d-0.42,-h+d+0.42,s*(th-da*0.82),s*(th+da*0.98),0.02,WHITE,1,2));S.push(patch(-h+d-0.11,-h+d+0.11,s*(th-da*0.32),s*(th-da*0.08),0.028,0x26313b,1,1))}
  if(P.ud)for(const d of P.ud){const th=Math.acos(.5)/D2R,da=1.9/R/D2R/2;S.push(patch(-h+d-0.48,-h+d+0.48,s*(th-da),s*(th+da),0.012,0xaeb5bb,1,2));S.push(patch(-h+d-0.42,-h+d+0.42,s*(th-da*.94),s*(th+da*.94),0.02,WHITE,1,2))}}
 }
 // belly / wing-body fairing
 const wg=P.wing,yW=Hc+wg.y*R;
 {const cz=-h+wg.le+wg.cr*0.5,len=wg.cr*1.45,rings=[];for(let i=0;i<=14;i++){const t=i/14,z=cz-len/2+t*len,f=Math.sin(Math.PI*Math.pow(t,0.85));const r=[];for(let j=0;j<=16;j++){const a=Math.PI/2+j/16*Math.PI;const x=Math.cos(a)*-1;r.push([Math.sin(a)*Rw*0.98*(0.75+0.25*f),Hc-R*0.25+Math.cos(a)*(R*0.85+0.2*f),z])}rings.push(r)}
  S.push(loft(rings,false,0xe9ecef))}
 /* ----- wing ----- */
 const b=wg.bt,x0=Rw,d1=(b-x0)*wg.k,d2=(b-x0)-d1,xk=x0+d1,t25=tan(wg.sw),tTe=tan(wg.tei);
 const tLE=(t25-0.25*(wg.ct-wg.cr-d1*tTe)/d2)/(1+0.25*d1/d2);
 const LEz=x=>-h+wg.le+Math.max(0,x-x0)*tLE;const ck_=wg.cr+d1*tTe-d1*tLE;
 const TEz=x=>x<=xk?-h+wg.le+wg.cr+Math.max(0,x-x0)*tTe:-h+wg.le+wg.cr+d1*tTe+(x-xk)*((LEz(b)+wg.ct)-(-h+wg.le+wg.cr+d1*tTe))/d2;
 const chord=x=>TEz(x)-LEz(x),wy=x=>yW+Math.max(0,x-x0)*tan(wg.dih),thick=x=>lerp(wg.tc,wg.tc*0.72,clamp((x-x0)/(b-x0),0,1));
 out.wingAt={LEz,TEz,chord,wy,thick,xk,b,x0};
 for(const s of[-1,1]){const xs=[0.2,x0,x0+d1*0.5,xk,xk+d2*0.35,xk+d2*0.7,b];const rings=xs.map(x=>{const c=chord(x),t=thick(x),le=LEz(x),y=wy(x);return AF.wing.map(([u,v])=>[s*x,y+v*c*t,le+u*c])});
  // tip devices
  const tipLE=LEz(b),ct=wg.ct,tY=wy(b);
  if(wg.tip==='raked'){const ext=P.S/2-b;rings.push(AF.wing.map(([u,v])=>{const c=ct*0.32;return[s*(b+ext),tY+ext*tan(wg.dih)+v*c*0.09,tipLE+ext*tan(wg.sw+24)+u*c]}))}
  S.push(loft(rings,true,0xdfe3e7,true,wg.tip!=='raked'));
  if(['shark','blend','winglet','curve'].includes(wg.tip)){const H=wg.wh,ext=P.S/2-b;// path from tip outward and up
   const cfg={shark:[0.45,78,.62,38],blend:[0.9,72,.45,36],winglet:[0.25,84,.5,40],curve:[2.6,62,.38,32]}[wg.tip];const[rad,ang,cTip,swp]=cfg;
   const pts=[];const N=10;for(let i=0;i<=N;i++){const t=i/N;let dx,dy,phi;const arc=rad*ang*D2R,len=Math.max(0.01,H/Math.sin(ang*D2R)-rad*0.9),tot=arc+len,sArc=t*tot;
    if(sArc<=arc){phi=sArc/rad;dx=rad*Math.sin(phi);dy=rad*(1-Math.cos(phi))}else{phi=ang*D2R;dx=rad*Math.sin(phi)+(sArc-arc)*Math.cos(phi);dy=rad*(1-Math.cos(phi))+(sArc-arc)*Math.sin(phi)}
    pts.push([dx,dy,phi,sArc])}
   const sc=ext>0?clamp(ext/Math.max(0.01,pts[N][0]),0.3,3):1;
   const rings2=pts.map(([dx,dy,phi,sl],i)=>{const t=i/N,c=lerp(ct,ct*cTip,Math.pow(t,0.8)),le=tipLE+sl*tan(swp)*0.9;
    return AF.wing.map(([u,v])=>{const th=v*c*0.09;return[s*(b+dx*sc-Math.sin(phi)*th),tY+dy+Math.cos(phi)*th,le+u*c]})});
   S.push(loft(rings2,true,wg.tip==='curve'?0xdfe3e7:tailHex,false,true))}
  if(wg.tip==='fence'){const c=ct*1.15;for(const[dy,hh]of[[0,wg.wh],[0,-0.8]]){const r=[];for(const k of[0,1]){r.push(AF.tail.map(([u,v])=>[s*(b+0.05+v*c*0.08),tY+(k?hh:0),tipLE-0.4+u*c+(k?Math.abs(hh)*0.9:0)]))}S.push(loft(r,true,tailHex,true,true))}}
  // flap track fairings
  if(!lo)for(const f of[0.22,0.42,0.6,0.76]){const x=x0+(b-x0)*f;const te=TEz(x),y=wy(x)-chord(x)*thick(x)*0.35,len=chord(x)*0.55;const rings3=[];for(let i=0;i<=8;i++){const t=i/8,z=te-len*0.55+t*len,r=0.22*Math.sin(Math.PI*Math.pow(t,0.6))+0.02;const rr=[];for(let j=0;j<10;j++){const a=j/10*Math.PI*2;rr.push([s*x+Math.cos(a)*r*0.7,y-r*0.9+Math.sin(a)*r*1.4,z])}rings3.push(rr)}S.push(loft(rings3,true,0xd7dce0))}
  // flaps (inboard + outboard) and spoilers as hinged panels
  const flap=(xa,xb,fr)=>{const za=TEz(xa),zb=TEz(xb),ca=chord(xa)*fr,cb=chord(xb)*fr;const ya=wy(xa)-chord(xa)*thick(xa)*0.1,yb=wy(xb)-chord(xb)*thick(xb)*0.1;
   const A=[s*xa,ya,za-ca],B=[s*xb,yb,zb-cb],At=[s*xa,ya,za],Bt=[s*xb,yb,zb];const th=0.09;
   const pts=[[A,th],[B,th],[Bt,th*0.3],[At,th*0.3],[A,-th],[B,-th],[Bt,-th*0.3],[At,-th*0.3]];const pos=[];for(const[p,o]of pts)pos.push(p[0]-A[0],p[1]-A[1]+o,p[2]-A[2]);
   const idx=[0,3,1,1,3,2,4,5,7,5,6,7,0,1,4,1,5,4,3,7,2,2,7,6,0,4,3,3,4,7,1,2,5,2,6,5];
   const geo=paint(mkGeo(pos,idx),0xd4d9de);const ax=new THREE.Vector3((B[0]-A[0])*s,(B[1]-A[1])*s,(B[2]-A[2])*s).normalize();
   return{geo,pos:A,axis:ax}};
  const xf1=x0+0.15,xf2=xk,xf3=xk+0.25,xf4=xk+d2*0.72;
  out.flaps.push(flap(xf1,xf2,0.24),flap(xf3,xf4,0.22));
  const sp=(xa,xb)=>{const f=flap(xa,xb,0.16);f.pos[1]+=chord(xa)*thick(xa)*0.55;f.pos[2]-=chord(xa)*0.16;return f};
  out.spoils.push(sp(xk+0.4,xk+d2*0.55));if(P.L>45)out.spoils.push(sp(x0+0.6,xk-0.2))}
 /* ----- engines ----- */
 const E=P.eng,engs=[];
 const nacelle=(xc,yc,zf,ek)=>{const r=E.d/2,l=E.l,prof=[];const flat=ek==='cfm7';
  const outer=[[0.86,0],[0.95,0.03],[0.99,0.1],[1,0.24],[0.985,0.42],[0.93,0.62],[0.84,0.8],[0.76,0.9]];
  const core=ek==='rr'||ek==='cfm56c'?[[0.62,1],[0.42,1.04],[0.2,1.1]]:[[0.62,0.9],[0.56,1.0],[0.5,1.08],[0.38,1.14],[0.18,1.2],[0.02,1.24]];
  const SEG=lo?10:26;const ring=(rr,zz,flatten)=>{const out=[];for(let j=0;j<SEG;j++){const a=j/SEG*Math.PI*2;let y=Math.cos(a)*rr*r,x=Math.sin(a)*rr*r;if(flatten&&y<0)y*=0.82;out.push([xc+x,yc+y,zf+zz*l])}return out};
  const geos=[];
  // lip (metal), cowl (white), inner duct (dark)
  geos.push(loft([ring(0.80,0.012,flat),ring(0.86,0,flat),ring(0.95,0.03,flat)],true,METAL));
  geos.push(loft(outer.slice(1).map(([rr,zz])=>ring(rr,zz,flat)),true,WHITE));
  geos.push(loft([ring(0.8,0.012,flat),ring(0.78,0.09,flat)],true,0x2a3035,false,false));
  // fan face + spinner
  geos.push(std(new THREE.CircleGeometry(r*0.78,26),0x30363c,M(xc,yc,zf+0.09*l,0,Math.PI,0)));
  const spin=new THREE.ConeGeometry(r*0.26,r*0.55,18);spin.rotateX(-Math.PI/2);geos.push(std(spin,0xe9ecef,M(xc,yc,zf+0.09*l-r*0.27)));
  // core cowl and exhaust plug
  geos.push(loft([ring(0.76,0.9,false),ring(0.64,0.9,false)].concat(core.map(([rr,zz])=>ring(rr,zz,false))),true,0x9aa1a7,false,true));
  if(ek==='b787'&&!lo){// chevrons: small dark teeth at the fan nozzle
   for(let j=0;j<12;j++){const a=j/12*Math.PI*2;const tri=new THREE.ConeGeometry(0.12,0.35,3);tri.rotateX(Math.PI/2);geos.push(std(tri,0xc4cacf,M(xc+Math.sin(a)*r*0.75,yc+Math.cos(a)*r*0.75,zf+0.92*l)))}}
  return geos};
 for(const ex of E.x)for(const s of[-1,1]){
  if(E.rear){const xc=s*(Rw+E.d/2+0.45),yc=Hc+E.rear.y*R,zf=-h+E.rear.z;for(const gg of nacelle(xc,yc,zf,E.k))S.push(gg);engs.push([xc,yc,zf+E.l/2,E.l,E.d]);
   // horizontal pylon stub
   const py=new THREE.BoxGeometry(Math.abs(xc)-Rw*0.6,0.35,E.l*0.5);S.push(std(py,0xdfe3e7,M((xc+s*Rw*0.6)/2,yc,zf+E.l*0.55)));continue}
  const xc=s*ex;const dihUp=(ex-E.x[0])*tan(wg.dih);const yc=E.cl+E.d/2+dihUp;const le=LEz(ex),zf=le-E.f*E.l;
  for(const gg of nacelle(xc,yc,zf,E.k))S.push(gg);engs.push([xc,yc,zf+E.l/2,E.l,E.d]);
  // pylon: side profile in (z,y), extruded in x
  const yTop=yc+E.d/2*0.88,yWl=wy(ex)-chord(ex)*thick(ex)*0.45;const c=chord(ex);
  const prof=[[zf+E.l*0.18,yTop],[zf+E.l*0.95,yTop],[le+c*0.42,yWl+0.05],[le+c*0.02,yWl+0.3],[Math.min(le,zf+E.l*0.5),yWl+0.25]];
  const w=Math.max(0.35,E.d*0.16);const pos=[],idx=[];for(const sx of[-1,1])for(const[pz,py]of prof)pos.push(xc+sx*w/2,py,pz);const m=prof.length;
  for(let i=1;i<m-1;i++){idx.push(0,i,i+1,m,m+i+1,m+i)}for(let i=0;i<m;i++){const j=(i+1)%m;idx.push(i,m+i,j,j,m+i,m+j)}
  S.push(paint(mkGeo(pos,idx),0xe2e6ea))}
 out.info.engs=engs;
 /* ----- tail ----- */
 const V=P.vt;const topAt=z=>{const[cy,top]=sec(z);return Hc+top};
 // place the fin so that its tip trailing edge ends just ahead of the tail cone end (te)
 let zV=h-V.z,vRootY,vH;for(let it=0;it<4;it++){vRootY=Math.min(topAt(zV),topAt(zV+V.c))-0.15;vH=P.H-vRootY;zV=h-(V.te??0.4)-V.ct-vH*tan(V.sw)}
 vRootY=Math.min(topAt(zV),topAt(zV+V.c))-0.15;vH=P.H-vRootY;const vtipLE=zV+vH*tan(V.sw);
 const vt=[];for(let i=0;i<=4;i++){const t=i/4,y=vRootY+t*vH,c=lerp(V.c,V.ct,t),le=lerp(zV,vtipLE,t);vt.push(AF.tail.map(([u,v])=>[v*c*0.11,y,le+u*c]))}
 S.push(loft(vt,true,tailHex,true,true));
 // dorsal fillet
 {const r=[];const dl=V.df||0.75,dh=V.dh||0.18;for(let i=0;i<=6;i++){const t=i/6,z=zV-V.c*(dl-0.2)+t*V.c*dl,hh=Math.pow(t,1.6)*vH*dh;const top=topAt(z)-0.05;r.push([[-0.12,top,z],[0,top+hh,z],[0.12,top,z]])}S.push(loft(r,false,tailHex))}
 const Ht=P.ht,zH=h-Ht.z;const hRootY=Ht.tee?P.H-0.25:Hc+sec(zH+Ht.c*0.4)[0]+Ht.y*R;
 for(const s of[-1,1]){const rings=[];for(let i=0;i<=4;i++){const t=i/4,x=lerp(Ht.tee?0:Rw*0.25,Ht.s/2,t),c=lerp(Ht.c,Ht.ct,t),le=(Ht.tee?vtipLE+V.ct*0.12-x*0:zH)+x*tan(Ht.sw)-(Ht.tee?0:0);rings.push(AF.tail.map(([u,v])=>[s*x,hRootY+x*tan(Ht.dih)+v*c*0.1,le+u*c]))}
  S.push(loft(rings,true,Ht.tee?tailHex:0xdfe3e7,true,true))}
 // APU exhaust
 S.push(std(new THREE.CircleGeometry(tl.er*0.8,14),0x3a3f44,M(0,Hc+tl.ey*R,h+0.01)));
 /* ----- landing gear ----- */
 const G=P.gear,zN=-h+G.nz,zMn=zN+G.wb;
 const wheel=(d,w,x,y,z)=>{const t=new THREE.CylinderGeometry(d/2,d/2,w,lo?8:18);t.rotateZ(Math.PI/2);const hb=new THREE.CylinderGeometry(d*0.28,d*0.28,w+0.02,lo?6:12);hb.rotateZ(Math.PI/2);return[std(t,TYRE,M(x,y,z)),std(hb,HUB,M(x,y,z))]};
 const strut=(x,y0,y1,z,r)=>std(new THREE.CylinderGeometry(r,r*0.85,y0-y1,8),0x9ea5ab,M(x,(y0+y1)/2,z));
 // nose gear (pivot at top, retracts forward)
 {const top=Hc-R*0.8,ax=G.dn/2,geos=[strut(0,0,-(top-ax),0,0.1)];for(const s of[-1,1])geos.push(...wheel(G.dn,0.28,s*0.27,-(top-ax),0.18));geos.push(std(new THREE.BoxGeometry(0.62,0.12,0.5),0x9ea5ab,M(0,-(top-ax)+G.dn*0.52,0.18)));
  out.gears.push({geos,pivot:[0,top,zN],axis:'x',dir:1})}
 // main gear legs (pivot inside wing, retract inwards)
 const legTop=xx=>wy(xx)-0.2;
 const mainLeg=(x,z,wheels,dm,sideways)=>{const top=sideways?legTop(Math.abs(x)):Hc-R*0.7,geos=[];const ax=dm/2;const drop=-(top-ax);geos.push(strut(0,0,drop+0.1,0,wheels>2?0.2:0.15));
  const axles=wheels/2,spacing=dm*1.2;const bl=(axles-1)*spacing;if(axles>1)geos.push(std(new THREE.BoxGeometry(0.28,0.28,bl+0.4),0x8c939a,M(0,drop,0)));
  for(let a=0;a<axles;a++){const zz=(a-(axles-1)/2)*spacing;for(const s of[-1,1])geos.push(...wheel(dm,dm*0.38,s*(dm*0.33+0.1),drop,zz))}
  return{geos,pivot:[x,top,z]}};
 for(const s of[-1,1]){const g1=mainLeg(s*G.tr/2,zMn,G.w,G.dm,true);out.gears.push({...g1,axis:'z',dir:-s})}
 if(G.c){const g2=mainLeg(0,zMn+G.c[1],G.c[0],G.dm,false);out.gears.push({...g2,axis:'x',dir:-1})}
 if(G.b)for(const s of[-1,1]){const g3=mainLeg(s*G.b[0]/2,zMn+G.b[2],G.b[1],G.dm,false);out.gears.push({...g3,axis:'x',dir:-1})}
 /* ----- info for the scene ----- */
 const tipY=wy(b)+(wg.tip==='raked'?(P.S/2-b)*tan(wg.dih):0);
 out.info={Hc,le:-h+wg.le,rc:wg.cr,half:P.S/2,wingY:yW,dih:wg.dih*D2R,noseZ:-h,tailZ:h,engs,
  lights:{navL:[-P.S/2,tipY+0.1,LEz(b)+0.3],navR:[P.S/2,tipY+0.1,LEz(b)+0.3],bcnT:[0,Hc+R+0.15,-h+wg.le+wg.cr*0.4],bcnB:[0,Hc-R-0.15,-h+wg.le],tail:[0,Hc+tl.ey*R+0.2,h+0.1],land:[Rw+1.2,yW-0.2,LEz(Rw+1.2)+0.3]},
  gearMainZ:zMn,P};
 return out}

window.AC3D={SPEC,build};
})();
