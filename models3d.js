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
const AIRBUS_NB_NOSE={l:6.3,tip:-.24,ps:2.2,pt:1.4,pb:2.5,ck:'airbus'};
const SPEC={
 BCS1:{L:35.0,S:35.1,H:11.5,W:3.70,Hf:3.70,c0:1.20,nose:{l:5.6,tip:-.22,ps:1.9,pt:1.45,pb:2.4,ck:'a220'},tail:{l:9.5,ey:.42,er:.2},
  wing:{le:12.84,cr:5.60,ct:1.45,bt:17.4,sw:25,dih:5,k:.34,tei:4,y:-.62,tc:.14,tip:'raked',wh:0},
  eng:{x:[5.30],d:2.2,l:4.4,cl:.62,f:.62,k:'gtf'},vt:{c:5.4,ct:2.0,sw:39,z:6.8},ht:{s:11.6,c:3.3,ct:1.25,sw:33,dih:4,z:5.0,y:.18},
  gear:{nz:4.30,wb:12.90,tr:6.6,w:2,dm:1.17,dn:.7},win:{p:.56,rows:[[0.26,6.8,27.4]]},doors:[5.45,29.60],cg:[7.0,22.0],cs:[1.61,1.17]},
 BCS3:{L:38.7,S:35.1,H:11.5,W:3.70,Hf:3.70,c0:1.20,nose:{l:5.6,tip:-.22,ps:1.9,pt:1.45,pb:2.4,ck:'a220'},tail:{l:9.5,ey:.42,er:.2},
  wing:{le:15.34,cr:5.60,ct:1.45,bt:17.4,sw:25,dih:5,k:.34,tei:4,y:-.62,tc:.14,tip:'raked',wh:0},
  eng:{x:[5.30],d:2.2,l:4.4,cl:.62,f:.62,k:'gtf'},vt:{c:5.4,ct:2.0,sw:39,z:6.8},ht:{s:11.6,c:3.3,ct:1.25,sw:33,dih:4,z:5.0,y:.18},
  gear:{nz:4.30,wb:15.40,tr:6.6,w:2,dm:1.17,dn:.7},win:{p:.56,rows:[[0.26,6.8,31.1]]},doors:[5.45,15.90,33.30],cg:[7.5,25.5],cs:[1.61,1.17]},
 A319:{L:33.84,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.73,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:11.30,cr:6.07,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.6,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.37,l:4.44,cl:.56,f:.68,k:'cfm'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:11.04,tr:7.59,w:2,dm:1.14,dn:.76},win:{p:.533,rows:[[0.27,6.5,25.2]]},doors:[5.07,12.85,25.95],cg:[8.2,20.6],cs:[2.17,1.23]},
 A320:{L:37.57,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.73,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:12.90,cr:6.07,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.54,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.37,l:4.44,cl:.56,f:.68,k:'cfm'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:12.64,tr:7.59,w:2,dm:1.14,dn:.76},win:{p:.533,rows:[[0.27,6.5,28.9]]},doors:[5.07,14.43,15.29,29.68],cg:[8.2,23.6],cs:[2.17,1.23]},
 A20N:{L:37.57,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.73,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:12.90,cr:6.07,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.54,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.5,l:4.9,cl:.48,f:.7,k:'leap'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:12.64,tr:7.59,w:2,dm:1.14,dn:.76},win:{p:.533,rows:[[0.27,6.5,28.9]]},doors:[5.07,14.43,15.29,29.68],cg:[8.2,23.6],cs:[2.17,1.23]},
 A321:{L:44.51,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.73,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:17.17,cr:6.07,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.6,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.37,l:4.44,cl:.56,f:.68,k:'cfm'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:16.91,tr:7.59,w:2,dm:1.27,dn:.76},win:{p:.533,rows:[[0.27,6.5,35.8]]},doors:[5.07,13.90,24.85,36.62],cg:[9.9,29.2],cs:[2.17,1.23]},
 A21N:{L:44.51,S:35.8,H:11.76,W:3.95,Hf:4.14,c0:1.73,nose:AIRBUS_NB_NOSE,tail:{l:10.6,ey:.36,er:.22},
  wing:{le:17.17,cr:6.07,ct:1.55,bt:17.05,sw:25,dih:5.1,k:.36,tei:3,y:-.6,tc:.15,tip:'shark',wh:2.43},
  eng:{x:[5.75],d:2.5,l:4.9,cl:.48,f:.7,k:'leap'},vt:{c:5.9,ct:2.1,sw:41,z:7.4},ht:{s:12.45,c:3.9,ct:1.4,sw:34,dih:6,z:6.3,y:.05},
  gear:{nz:5.07,wb:16.91,tr:7.59,w:2,dm:1.27,dn:.76},win:{p:.533,rows:[[0.27,6.5,35.8]]},doors:[5.07,13.90,24.85,36.62],cg:[9.9,29.2],cs:[2.17,1.23]},
 B738:{L:39.47,S:35.79,H:12.55,W:3.76,Hf:4.01,c0:1.08,nose:{l:6.6,tip:-.36,ps:1.6,pt:1.22,pb:2.0,ck:'boeing'},tail:{l:10.8,ey:.40,er:.24},
  wing:{le:15.76,cr:5.67,ct:1.25,bt:17.15,sw:25,dih:6,k:.30,tei:0,y:-.62,tc:.15,tip:'winglet',wh:2.47},
  eng:{x:[4.83],d:2.06,l:4.7,cl:.45,f:.88,k:'cfm7'},vt:{c:6.6,ct:2.0,sw:38,z:8.0,df:1.7,dh:.1},ht:{s:14.35,c:4.3,ct:1.4,sw:33,dih:7,z:6.6,y:.12},
  gear:{nz:3.95,wb:15.70,tr:5.72,w:2,dm:1.13,dn:.69},win:{p:.508,rows:[[0.23,6.3,29.8]]},doors:[5.12,16.70,17.80,30.55],cg:[8.6,28.1],cs:[1.59,1.25]},
 E190:{L:36.24,S:28.72,H:10.55,W:3.01,Hf:3.35,c0:1.53,nose:{l:5.2,tip:-.26,ps:1.6,pt:1.35,pb:1.9,ck:'ejet'},tail:{l:9.2,ey:.42,er:.18},
  wing:{le:13.78,cr:5.43,ct:1.3,bt:13.65,sw:23.5,dih:5,k:.36,tei:5,y:-.62,tc:.14,tip:'blend',wh:1.55},
  eng:{x:[4.45],d:1.75,l:3.7,cl:.72,f:.7,k:'tf'},vt:{c:5.0,ct:1.9,sw:42,z:6.2},ht:{s:12.08,c:3.2,ct:1.1,sw:33,dih:7,z:5.0,y:.25},
  gear:{nz:4.13,wb:13.83,tr:5.94,w:2,dm:1.0,dn:.62},win:{p:.56,rows:[[0.37,6.0,27.3]]},doors:[4.95,15.60,28.00],cg:[7.2,25.0],cs:[1.85,0.91]},
 E195:{L:38.65,S:28.72,H:10.55,W:3.01,Hf:3.35,c0:1.53,nose:{l:5.2,tip:-.26,ps:1.6,pt:1.35,pb:1.9,ck:'ejet'},tail:{l:9.2,ey:.42,er:.18},
  wing:{le:14.59,cr:5.43,ct:1.3,bt:13.65,sw:23.5,dih:5,k:.36,tei:5,y:-.62,tc:.14,tip:'blend',wh:1.55},
  eng:{x:[4.45],d:1.75,l:3.7,cl:.72,f:.7,k:'tf'},vt:{c:5.0,ct:1.9,sw:42,z:6.2},ht:{s:12.08,c:3.2,ct:1.1,sw:33,dih:7,z:5.0,y:.25},
  gear:{nz:4.13,wb:14.64,tr:5.94,w:2,dm:1.0,dn:.62},win:{p:.56,rows:[[0.37,6.0,29.7]]},doors:[4.95,16.41,30.41],cg:[7.2,26.9],cs:[1.85,0.91]},
 E295:{L:41.6,S:35.12,H:10.78,W:3.01,Hf:3.35,c0:1.68,nose:{l:5.2,tip:-.26,ps:1.6,pt:1.35,pb:1.9,ck:'ejet'},tail:{l:9.4,ey:.42,er:.18},
  wing:{le:15.21,cr:5.82,ct:1.15,bt:17.56,sw:27,dih:5,k:.32,tei:4,y:-.62,tc:.14,tip:'raked',wh:0},
  eng:{x:[4.82],d:2.25,l:4.3,cl:.45,f:.66,k:'gtf'},vt:{c:5.0,ct:1.9,sw:42,z:6.2},ht:{s:10.0,c:3.0,ct:1.1,sw:33,dih:7,z:5.0,y:.25},
  gear:{nz:4.55,wb:15.71,tr:6.6,w:2,dm:1.1,dn:.65},win:{p:.56,rows:[[0.38,6.6,32.2]]},doors:[5.15,16.65,17.65,33.25],cg:[7.4,30.3],cs:[2.00,0.89]},
 CRJ9:{L:36.2,S:24.85,H:7.51,W:2.69,Hf:2.69,c0:1.30,nose:{l:5.4,tip:-.1,ps:1.5,pt:1.25,pb:1.7,ck:'crj'},tail:{l:9.8,ey:.38,er:.16},
  wing:{le:15.47,cr:4.92,ct:1.1,bt:11.9,sw:26.5,dih:2.5,k:.34,tei:6,y:-.6,tc:.13,tip:'blend',wh:1.2},
  eng:{x:[0],d:1.45,l:3.9,cl:0,f:0,k:'tf',rear:{z:27.3,y:.45}},vt:{c:4.6,ct:2.6,sw:44,z:6.3,te:4.0},ht:{s:8.54,c:2.4,ct:1.0,sw:33,dih:-2,z:2.6,tee:1},
  gear:{nz:2.25,wb:17.35,tr:4.05,w:2,dm:.87,dn:.6},win:{p:.51,rows:[[0.37,5.8,24.8]]},doors:[4.60,17.20,18.25],cg:[25.9,25.9],cs:[1.48,0.63]},
 B763:{L:54.94,S:47.57,H:15.85,W:5.03,Hf:5.41,c0:1.75,nose:{l:8.6,tip:-.3,ps:1.8,pt:1.35,pb:2.1,ck:'b767'},tail:{l:14.5,ey:.38,er:.3},
  wing:{le:19.38,cr:10.17,ct:2.3,bt:22.3,sw:31.5,dih:6,k:.33,tei:2,y:-.6,tc:.15,tip:'winglet',wh:3.4},
  eng:{x:[7.90],d:2.68,l:6.22,cl:.9,f:.72,k:'cf6'},vt:{c:8.6,ct:3.0,sw:40,z:10.4},ht:{s:18.62,c:5.8,ct:1.9,sw:36,dih:7,z:8.8,y:.12},
  gear:{nz:4.72,wb:22.78,tr:9.30,w:4,dm:1.17,dn:.95},win:{p:.508,rows:[[0.26,7.2,41.4]]},doors:[5.93,30.60,42.70],cg:[12.5,37.4],cs:[2.19,1.37]},
 A333:{L:63.69,S:60.3,H:16.79,W:5.64,Hf:5.64,c0:2.13,nose:{l:9.5,tip:-.28,ps:2.1,pt:1.55,pb:2.3,ck:'airbus'},tail:{l:16.5,ey:.36,er:.3},
  wing:{le:22.80,cr:10.55,ct:2.3,bt:29.0,sw:30,dih:5.6,k:.35,tei:3,y:-.6,tc:.15,tip:'winglet',wh:2.74},
  eng:{x:[9.35],d:3.1,l:7.0,cl:.9,f:.66,k:'rr'},vt:{c:9.0,ct:3.3,sw:43,z:11.8},ht:{s:19.06,c:6.3,ct:2.1,sw:34,dih:6,z:10.5,y:.05},
  gear:{nz:6.60,wb:25.10,tr:10.69,w:4,dm:1.4,dn:1.05},win:{p:.533,rows:[[0.27,7.0,49.9]]},doors:[5.76,17.70,36.10,51.10],cg:[12.5,42.0],cs:[2.63,1.62]},
 A343:{L:63.69,S:60.3,H:16.91,W:5.64,Hf:5.64,c0:2.13,nose:{l:9.5,tip:-.28,ps:2.1,pt:1.55,pb:2.3,ck:'airbus'},tail:{l:16.5,ey:.36,er:.3},
  wing:{le:22.80,cr:10.55,ct:2.3,bt:29.0,sw:30,dih:5.6,k:.35,tei:3,y:-.6,tc:.15,tip:'winglet',wh:2.74},
  eng:{x:[9.40,19.45],d:2.37,l:4.95,cl:.95,f:.72,k:'cfm56c'},vt:{c:9.0,ct:3.3,sw:43,z:11.8},ht:{s:19.06,c:6.3,ct:2.1,sw:34,dih:6,z:10.5,y:.05},
  gear:{nz:6.60,wb:25.10,tr:10.69,w:4,dm:1.4,dn:1.05,c:[2,-.3]},win:{p:.533,rows:[[0.27,7.0,49.9]]},doors:[5.76,17.70,36.10,51.10],cg:[12.5,42.0],cs:[2.63,1.62]},
 A359:{L:66.8,S:64.75,H:17.05,W:5.96,Hf:6.09,c0:2.41,nose:{l:10.2,tip:-.3,ps:1.8,pt:1.38,pb:2.1,ck:'a350'},tail:{l:17.0,ey:.36,er:.32},
  wing:{le:22.30,cr:13.50,ct:2.0,bt:30.6,sw:31.9,dih:6,k:.34,tei:2,y:-.6,tc:.14,tip:'curve',wh:2.4},
  eng:{x:[10.50],d:3.55,l:6.4,cl:.95,f:.74,k:'xwb'},vt:{c:9.6,ct:3.2,sw:44,z:12.2},ht:{s:18.8,c:6.6,ct:2.0,sw:36,dih:7,z:11.0,y:.05},
  gear:{nz:4.63,wb:28.66,tr:10.6,w:4,dm:1.4,dn:1.05},win:{p:.533,rows:[[0.21,8.1,51.4]]},doors:[6.80,18.80,37.90,52.60],cg:[13.0,45.5],cs:[3.02,1.79]},
 B77W:{L:73.86,S:64.8,H:18.5,W:6.19,Hf:6.2,c0:2.20,nose:{l:10.4,tip:-.26,ps:2.0,pt:1.5,pb:2.2,ck:'b777'},tail:{l:18.3,ey:.38,er:.36},
  wing:{le:27.08,cr:13.06,ct:2.4,bt:29.6,sw:31.6,dih:6,k:.30,tei:2,y:-.62,tc:.15,tip:'raked',wh:0},
  eng:{x:[9.60],d:4.0,l:7.3,cl:.9,f:.66,k:'ge90'},vt:{c:10.4,ct:3.7,sw:42,z:13.6},ht:{s:21.35,c:7.2,ct:2.3,sw:36,dih:7,z:12.1,y:.08},
  gear:{nz:5.90,wb:31.20,tr:10.97,w:6,dm:1.32,dn:1.1},win:{p:.508,rows:[[0.18,8.2,66.0]]},doors:[6.80,17.10,33.00,46.50,59.70],cg:[11.8,51.5],cs:[2.84,1.88]},
 B789:{L:62.81,S:60.12,H:17.02,W:5.77,Hf:5.97,c0:1.97,nose:{l:9.0,tip:-.18,ps:1.55,pt:1.2,pb:1.8,ck:'b787'},tail:{l:16.0,ey:.38,er:.3},
  wing:{le:21.90,cr:11.92,ct:1.8,bt:27.5,sw:32.2,dih:6.5,k:.33,tei:2,y:-.62,tc:.14,tip:'raked',wh:0},
  eng:{x:[9.85],d:3.35,l:6.3,cl:.95,f:.74,k:'b787'},vt:{c:9.2,ct:3.0,sw:44,z:11.3},ht:{s:19.81,c:6.2,ct:1.9,sw:37,dih:7,z:10.2,y:.08},
  gear:{nz:5.47,wb:25.83,tr:9.8,w:4,dm:1.32,dn:1.0},win:{p:.61,rows:[[0.25,8.3,48.6]]},doors:[6.40,18.50,35.00,49.70],cg:[11.2,43.4],cs:[2.55,1.70]},
 A388:{L:72.72,S:79.75,H:24.09,W:7.14,Hf:8.41,c0:2.54,nose:{l:12.0,tip:-.34,ps:2.0,pt:1.45,pb:2.7,ck:'a380'},tail:{l:20.0,ey:.30,er:.36},
  wing:{le:28.11,cr:17.00,ct:4.1,bt:39.75,sw:33.5,dih:5.6,k:.36,tei:5,y:-.66,tc:.14,tip:'fence',wh:1.6},
  eng:{x:[13.90,27.00],d:3.2,l:6.4,cl:1.85,f:.72,k:'rr'},vt:{c:14.6,ct:5.3,sw:40,z:16.4},ht:{s:30.37,c:10.2,ct:3.2,sw:36,dih:7,z:14.6,y:.0},
  gear:{nz:7.60,wb:33.60,tr:12.46,w:4,dm:1.4,dn:1.27,b:[5.26,6,-3.2]},win:{p:.533,rows:[[-0.18,6.6,60.4],[.5,9.0,62.0]]},doors:[5.55,16.60,30.20,44.00,57.40],ud:[11.5,40.0,60.0],cg:[13.0,50.0],cs:[3.71,2.46]}
};

/* ---------------- geometry helpers ---------------- */
function mkGeo(pos,idx,cols){const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setIndex(idx);G.computeVertexNormals();const n=G.toNonIndexed();
 if(cols){const c=new Float32Array(n.attributes.position.count*3);const ii=idx;for(let k=0;k<ii.length;k++){c[k*3]=cols[ii[k]*3];c[k*3+1]=cols[ii[k]*3+1];c[k*3+2]=cols[ii[k]*3+2]}n.setAttribute('color',new THREE.BufferAttribute(c,3))}
 return n}
function paint(geo,hex){const c=new THREE.Color(hex);const n=geo.attributes.position.count;const a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}geo.setAttribute('color',new THREE.BufferAttribute(a,3));return geo}
function std(geo,hex,m){let G=geo.index?geo.toNonIndexed():geo;if(m)G.applyMatrix4(m);for(const k of Object.keys(G.attributes))if(!['position','normal'].includes(k))G.deleteAttribute(k);if(!G.attributes.normal)G.computeVertexNormals();return paint(G,hex)}
// loft rings (arrays of [x,y,z]) into a surface; closed = ring wraps
function loft(rings,closed,hex,capA,capB,colFn){const pos=[],idx=[];const n=rings[0].length;for(const r of rings)for(const p of r)pos.push(p[0],p[1],p[2]);let cols=null;if(colFn){cols=[];const C=new THREE.Color();for(let i=0;i<rings.length;i++)for(let j=0;j<n;j++){C.setHex(colFn(i,j));cols.push(C.r,C.g,C.b)}}
 const m=closed?n:n-1;for(let i=0;i<rings.length-1;i++)for(let j=0;j<m;j++){const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+j,d=(i+1)*n+(j+1)%n;idx.push(a,c,b,b,c,d)}
 const cap=(ri,flip)=>{const base=pos.length/3;let cx=0,cy=0,cz=0;for(const p of rings[ri]){cx+=p[0];cy+=p[1];cz+=p[2]}pos.push(cx/n,cy/n,cz/n);for(let j=0;j<n;j++){const a=ri*n+j,b=ri*n+(j+1)%n;flip?idx.push(base,b,a):idx.push(base,a,b)}};
 if(capA)cap(0,false);if(capB)cap(rings.length-1,true);
 if(cols){const C=new THREE.Color(hex);while(cols.length<pos.length)cols.push(C.r,C.g,C.b);return mkGeo(pos,idx,cols)}
 const G=mkGeo(pos,idx);return paint(G,hex)}
const M=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(sx,sy,sz));
// NACA 4-digit style section, returns [x along chord 0..1, y] closed loop (upper TE->LE->lower TE)
function airfoil(t,camber=0.02,N=12){const up=[],lo=[];for(let i=0;i<=N;i++){const x=(1-Math.cos(i/N*Math.PI))/2;const yt=5*t*(0.2969*Math.sqrt(x)-0.126*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x);const yc=camber*4*x*(1-x);up.push([x,yc+yt]);lo.push([x,yc-yt])}
 return up.slice().reverse().concat(lo.slice(1,-1))}
const AFH={wing:airfoil(1,0.022),tail:airfoil(1,0)},AFL={wing:airfoil(1,0.022,4),tail:airfoil(1,0,3)};let AF=AFH;

/* ---------------- builder ---------------- */
function build(type,liv,lo){AF=lo?AFL:AFH;if(typeof liv!=='object')liv={tail:liv};const tailHex=liv.tail;
 const P=SPEC[type]||SPEC.A320;const L=P.L,h=L/2,W=P.W,Hf=P.Hf,R=Hf/2,Rw=W/2,Hc=P.c0+R;
 const WHITE=liv.body||0xf3f5f7,GREY=0xd2d7dc,METAL=0xb8bec4,DARK=0x1c2731,TYRE=0x1e2124,HUB=0xa9b0b6;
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
  const colFn=(liv.belly||liv.line)?(i,j)=>{const th=j/SEG*Math.PI*2,c=Math.cos(th),zn=zs[i]+h;const a=Math.acos(c)/D2R;
   if(liv.line&&a>97&&a<104&&zn>n.l*0.55&&zn<L-tl.l*0.6)return liv.line;if(liv.belly&&c<-0.42&&zn>n.l*0.3)return liv.belly;return WHITE}:null;
  S.push(loft(rings,true,WHITE,false,true,colFn))}
 /* surface patches (windows, doors) */
 const patch=(z0,z1,a0,a1,off,hex,nz=3,na=3)=>{const rings=[];for(let i=0;i<=nz;i++){const z=lerp(z0,z1,i/nz);const r=[];for(let j=0;j<=na;j++)r.push(fp(z,lerp(a0,a1,j/na)*D2R,off));rings.push(r)}return loft(rings,false,hex)};
 const quad=(pts,off,hex)=>{// pts: 4 corners [zFromNose, angleDeg] in order
  const rings=[];for(let i=0;i<=2;i++){const t=i/2;const A=[lerp(pts[0][0],pts[3][0],t),lerp(pts[0][1],pts[3][1],t)],B=[lerp(pts[1][0],pts[2][0],t),lerp(pts[1][1],pts[2][1],t)];const r=[];for(let j=0;j<=4;j++){const s=j/4;r.push(fp(-h+lerp(A[0],B[0],s),lerp(A[1],B[1],s)*D2R,off))}rings.push(r)}return loft(rings,false,hex)};
 // ----- cockpit windows: designed like a drawing (front view + side view) and projected onto the nose -----
 const sideP=(zR,yR,s,off)=>{const z=-h+zR*R,[cy,top,bot]=sec(z),y=yR*R;const c=y>=cy?clamp((y-cy)/(top-cy),-1,1):clamp((y-cy)/(cy-bot),-1,1);return fp(z,s*Math.acos(c),off)};
 const frontZ=(xR,yR)=>{const x=Math.abs(xR)*R,y=yR*R;let a=-h,b=-h+n.l*1.05;for(let k=0;k<30;k++){const m=(a+b)/2,[cy,top,bot,hw]=sec(m);const v=y>=cy?(y-cy)/(top-cy):(y-cy)/(cy-bot);const g=(x/hw)*(x/hw)+v*v-1;if(g>0)a=m;else b=m}return(a+b)/2};
 const frontP=(xR,yR,s,off)=>{const z=frontZ(xR,yR),[cy,top,bot,hw]=sec(z),y=yR*R;const v=y>=cy?(y-cy)/(top-cy):(y-cy)/(cy-bot);const th=Math.atan2(Math.abs(xR)*R/hw,clamp(v,-1,1));return fp(z,s*th,off)};
 const panel=(corners,map,s,off,hex,grow=0)=>{// corners: 4 [u,v] in the drawing plane, bilinear 5x5 grid mapped to the surface
  let cu=0,cv=0;for(const c of corners){cu+=c[0];cv+=c[1]}cu/=4;cv/=4;const C=corners.map(([u,v])=>{const du=u-cu,dv=v-cv,l=Math.hypot(du,dv)||1;return[u+du/l*grow,v+dv/l*grow]});
  const rings=[];const N=4;for(let i=0;i<=N;i++){const t=i/N;const A=[lerp(C[0][0],C[3][0],t),lerp(C[0][1],C[3][1],t)],B=[lerp(C[1][0],C[2][0],t),lerp(C[1][1],C[2][1],t)];const r=[];for(let j=0;j<=N;j++){const q=j/N;r.push(map(lerp(A[0],B[0],q),lerp(A[1],B[1],q),s,off))}rings.push(r)}
  return loft(rings,false,hex)};
 // per family: front pane (x0..x1 at the bottom, slightly narrower at the top, yb..yt) and side windows [length, yb, yt, top slope]
 const CKP={airbus:{x0:.07,x1:.48,yb:.25,yt:.47,side:[[.34,.255,.48,0],[.2,.27,.45,-.04]],g:.04,rs:.1},
  a220:{x0:.07,x1:.48,yb:.26,yt:.49,side:[[.34,.27,.5,0],[.19,.28,.46,-.05]],g:.04,rs:.08},
  boeing:{x0:.06,x1:.45,yb:.3,yt:.54,side:[[.3,.31,.55,-.01],[.24,.32,.52,-.04]],g:.045,rs:.06},
  b767:{x0:.06,x1:.46,yb:.28,yt:.5,side:[[.3,.29,.51,0],[.22,.3,.48,-.04]],g:.04,rs:.08},
  b777:{x0:.06,x1:.47,yb:.27,yt:.49,side:[[.3,.28,.5,0],[.22,.29,.47,-.04]],g:.04,rs:.1},
  b787:{x0:.05,x1:.52,yb:.27,yt:.52,side:[[.46,.28,.53,-.04]],g:.045,rs:.16},
  a350:{x0:.07,x1:.5,yb:.25,yt:.48,side:[[.34,.26,.49,0],[.2,.27,.45,-.05]],g:.035,mask:1,rs:.12},
  a380:{x0:.05,x1:.3,yb:-.02,yt:.14,side:[[.2,-.01,.15,0],[.12,0,.12,-.03]],g:.025,rs:.05},
  ejet:{x0:.07,x1:.48,yb:.27,yt:.52,side:[[.34,.28,.53,0],[.2,.3,.48,-.05]],g:.045,rs:.1},
  crj:{x0:.07,x1:.46,yb:.24,yt:.48,side:[[.34,.25,.49,0],[.2,.27,.45,-.05]],g:.045,rs:.1}};
 const CKF=CKP[n.ck]||CKP.airbus;const D=P.doors.slice();
 {const F=CKF;const QC=lo?12:44,QV=lo?2:6;
  // one continuous glass band around the nose: front part follows the windscreen (front view), side part follows the side windows (side view);
  // every row runs along the same height line, so front and side meet seamlessly at the corner post
  const zc0=(frontZ(F.x1,(F.yb+F.yt)/2)+h)/R;const doorR=(P.doors[0]-(R>2.3?0.5:0.5)-0.35)/R;// side glazing must end ahead of door 1
  let LsRaw=F.side.reduce((a,w)=>a+w[0],0)+F.g*(F.side.length-1);const fit=Math.min(1.2,Math.max(0.85,(doorR-zc0)/LsRaw));
  const sides=F.side.map(w=>[w[0]*fit,w[1],w[2],w[3]]),gap=F.g*Math.max(0.6,fit),Ls=sides.reduce((a,w)=>a+w[0],0)+gap*(sides.length-1);const cf=0.42;const rs=Math.min((F.rs||0)*fit,Ls*0.4);
  const ybS=t=>lerp(sides[0][1],sides[sides.length-1][1],t),ytS=t=>{const last=sides[sides.length-1],first=sides[0];const tEnd=1-(last[0]/Ls);return t<tEnd?first[2]:lerp(first[2],last[2]+last[3],(t-tEnd)/(1-tEnd))};
  const ytF=x=>F.yt-(x/F.x1)*(F.yt-sides[0][2])*0.4-Math.pow(x/F.x1,2)*0.015;
  const band=(c,v,s,off)=>{if(c<=cf){const x=Math.max(0.0015,F.x1*c/cf);const y=lerp(F.yb,ytF(x),v);return frontP(x,y,s,off)}
   const t=(c-cf)/(1-cf);const y0=lerp(F.yb,ybS(t),Math.min(1,t*6)),y1=lerp(ytF(F.x1),ytS(t),Math.min(1,t*6));const y=lerp(y0,y1,v);const zc=(frontZ(F.x1,y)+h)/R;return sideP(zc+t*(Ls-rs*clamp(v,0,1)),y,s,off)};
  const strip=(c0,c1,v0,v1,off,col,NC=8,NV=5,colFn)=>{for(const s of[-1,1]){const rings=[];for(let i=0;i<=NV;i++){const v=lerp(v0,v1,i/NV);const r=[];for(let j=0;j<=NC;j++)r.push(band(lerp(c0,c1,j/NC),v,s,off));rings.push(r)}
   S.push(loft(rings,false,col,false,false,colFn?(i,j)=>colFn(i/NV,j/NC):null))}};
  const cAtSide=zOff=>cf+(1-cf)*(zOff/Ls);
  {let zr=0;for(let k=0;k<=8;k++){const p=band(1,k/8,1,0);zr=Math.max(zr,p[2]+h)}out.ckRear=zr;D[0]=Math.max(D[0],zr+0.4+0.5);}
  if(F.mask)strip(0,1.04,-0.3,1.22,0.016,0x0b1015,lo?10:30,lo?2:6);
  // glass: darker at the bottom, sky reflection towards the top
  const G0=new THREE.Color(0x111a22),G1=new THREE.Color(0x355063),tmp=new THREE.Color();
  strip(0,1,0,1,0.028,0x182430,QC,QV,(v)=>{tmp.copy(G0).lerp(G1,Math.pow(v,1.6));return tmp.getHex()});
  // frame: thin border along the top and the bottom edge
  const FR=F.mask?0x0b1015:0x5b646c;if(!lo){strip(0,1,-0.09,0,0.03,FR,44,1);strip(0,1,1,1.07,0.03,FR,44,1);}
  // posts: centre post, corner post, posts between the side windows, rear edge
  const post=(c,wdt)=>strip(c-wdt,c+wdt,-0.05,1.05,0.036,FR,2,6);
  if(!lo){post(0.0,0.012);post(cf,0.016);let z=0;for(let k=0;k<sides.length-1;k++){z+=sides[k][0];post(cAtSide(z+gap/2),gap/Ls*(1-cf)/2+0.004);z+=gap}post(1.0,0.012);}
 }
 if(lo){// far-away version: each window row is one dark band, broken where the doors are
 for(const[ry,z0,z1]of P.win.rows){const y=ry*R,th=Math.acos(clamp(y/R,-1,1)),da=0.2/R/D2R;let a0=null,last=null;
  const flush=()=>{if(a0!=null)for(const s of[-1,1])S.push(patch(-h+a0-0.12,-h+last+0.12,s*(th/D2R-da*0.8),s*(th/D2R+da*0.8),0.02,0x26313b,1,1));a0=null};
  for(let z=(ry<0.4?Math.max(z0,D[0]+0.8):z0);z<=z1;z+=P.win.p){const skip=(D.some(d=>Math.abs(d-z)<(R>2.3||d===D[0]||d===D[D.length-1]?0.8:0.5))&&ry<0.4)||(P.ud&&ry>=0.4&&P.ud.some(d=>Math.abs(d-z)<0.75));
   if(skip){flush();continue}if(a0==null)a0=z;last=z}flush()}
 for(const s of[-1,1])for(const d of D){const big=d===D[0]||d===D[D.length-1]||R>2.3,w=big?1.0:0.62,th=Math.acos(0.04)/D2R,da=(big?1.95:1.4)/R/D2R/2;S.push(patch(-h+d-w/2,-h+d+w/2,s*(th-da),s*(th+da),0.014,0xcdd3d8,1,3))}
 }
 if(!lo){
 // cabin windows (dark) and doors
 for(const[ry,z0,z1]of P.win.rows){const y=ry*R;// angle at which the surface reaches this height on the cylinder
  const th=Math.acos(clamp(y/R,-1,1));const da=0.22/R/D2R,dz=0.36;
  for(let z=(ry<0.4?Math.max(z0,D[0]+0.8):z0);z<=z1;z+=P.win.p){if(D.some(d=>Math.abs(d-z)<(R>2.3||d===D[0]||d===D[D.length-1]?0.8:0.5))&&ry<0.4)continue;if(P.ud&&ry>=0.4&&P.ud.some(d=>Math.abs(d-z)<0.75))continue;
   for(const s of[-1,1])S.push(patch(-h+z-0.13,-h+z+0.13,s*(th/D2R-da*0.8),s*(th/D2R+da*0.8),0.02,0x26313b,1,1))}}
 const door=(s,d,yc,w,hgt,win)=>{const th=Math.acos(clamp(yc,-1,1))/D2R,da=hgt/R/D2R/2,m=0.045/R/D2R;
  S.push(patch(-h+d-w/2,-h+d+w/2,s*(th-da),s*(th+da),0.012,0x9aa2aa,1,2));S.push(patch(-h+d-w/2+0.045,-h+d+w/2-0.045,s*(th-da+m),s*(th+da-m),0.02,WHITE,1,2));
  if(win)S.push(patch(-h+d-0.12,-h+d+0.12,s*(th-da*0.42),s*(th-da*0.16),0.028,0x26313b,1,1));
  S.push(patch(-h+d+w/2-0.22,-h+d+w/2-0.1,s*(th+da*0.02),s*(th+da*0.1),0.026,0x6d757d,1,1))};
 for(const s of[-1,1]){for(const d of D){const big=d===D[0]||d===D[D.length-1]||R>2.3;door(s,d,0.04,big?1.0:0.62,big?1.95:1.4,true)}
  if(s>0&&P.cg)for(const d of P.cg)door(s,d,-0.5,R>2.3?2.7:1.4,R>2.3?1.7:1.2,false);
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
   S.push(loft(rings2,true,wg.tip==='curve'?0xdfe3e7:(liv.wl??tailHex),false,true))}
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
  geos.push(loft(outer.slice(1).map(([rr,zz])=>ring(rr,zz,flat)),true,liv.eng||0xeef1f3));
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
 const finRing=t=>{const y=vRootY+t*vH,c=lerp(V.c,V.ct,t),le=lerp(zV,vtipLE,t);return AF.tail.map(([u,v])=>[v*c*0.11,y,le+u*c])};
 const T2=liv.tail2??tailHex;const bands={band:[[0,.52,tailHex],[.52,.68,T2],[.68,1,tailHex]],top:[[0,.74,tailHex],[.74,1,T2]],root:[[0,.2,T2],[.2,1,tailHex]],white:[[0,.3,WHITE],[.3,1,tailHex]]}[liv.fin]||[[0,1,tailHex]];
 for(const[t0,t1,col]of bands){const rr=[];for(let k=0;k<=3;k++)rr.push(finRing(lerp(t0,t1,k/3)));S.push(loft(rr,true,col,t0===0,t1===1))}
 // dorsal fillet
 {const r=[];const dl=V.df||0.75,dh=V.dh||0.18;for(let i=0;i<=6;i++){const t=i/6,z=zV-V.c*(dl-0.2)+t*V.c*dl,hh=Math.pow(t,1.6)*vH*dh;const top=topAt(z)-0.05;r.push([[-0.12,top,z],[0,top+hh,z],[0.12,top,z]])}S.push(loft(r,false,tailHex))}
 const Ht=P.ht,zH=h-Ht.z;const hRootY=Ht.tee?P.H-0.25:Hc+sec(zH+Ht.c*0.4)[0]+Ht.y*R;
 for(const s of[-1,1]){const rings=[];for(let i=0;i<=4;i++){const t=i/4,x=lerp(Ht.tee?0:Rw*0.25,Ht.s/2,t),c=lerp(Ht.c,Ht.ct,t),le=(Ht.tee?vtipLE+V.ct*0.12-x*0:zH)+x*tan(Ht.sw)-(Ht.tee?0:0);rings.push(AF.tail.map(([u,v])=>[s*x,hRootY+x*tan(Ht.dih)+v*c*0.1,le+u*c]))}
  S.push(loft(rings,true,Ht.tee?tailHex:0xdfe3e7,true,true))}
 // APU exhaust
 S.push(std(new THREE.CircleGeometry(tl.er*0.8,14),0x3a3f44,M(0,Hc+tl.ey*R,h+0.01)));
 /* ----- landing gear ----- */
 const G=P.gear,zN=-h+G.nz,zMn=zN+G.wb;const STRUT=0x8f979e,CHROME=0xd5dbe0,LINK=0x6f777e;
 const cyl=(r1,r2,len,col,x,y,z,rx=0,rz=0,seg=10)=>std(new THREE.CylinderGeometry(r1,r2,len,lo?6:seg),col,M(x,y,z,rx,0,rz));
 const box=(w,hh,d,col,x,y,z,rx=0,ry=0,rz=0)=>std(new THREE.BoxGeometry(w,hh,d),col,M(x,y,z,rx,ry,rz));
 const wheel=(d,w,x,y,z)=>{const t=new THREE.CylinderGeometry(d/2,d/2,w,lo?8:20);t.rotateZ(Math.PI/2);const out=[std(t,TYRE,M(x,y,z))];
  if(!lo){const sw=new THREE.CylinderGeometry(d*0.43,d*0.43,w+0.012,16);sw.rotateZ(Math.PI/2);out.push(std(sw,0x2c3034,M(x,y,z)));
   const hb=new THREE.CylinderGeometry(d*0.3,d*0.3,w+0.03,14);hb.rotateZ(Math.PI/2);out.push(std(hb,HUB,M(x,y,z)));
   const cap=new THREE.CylinderGeometry(d*0.1,d*0.1,w+0.06,8);cap.rotateZ(Math.PI/2);out.push(std(cap,0x7d858c,M(x,y,z)))}
  else{const hb=new THREE.CylinderGeometry(d*0.3,d*0.3,w+0.02,6);hb.rotateZ(Math.PI/2);out.push(std(hb,HUB,M(x,y,z)))}return out};
 // nose gear: strut, chrome piston, torque link, twin wheels, taxi light, two gear doors (pivot at top, retracts forward)
 {const top=Hc-R*0.82,ax=G.dn/2,drop=-(top-ax),geos=[];const mid=drop*0.45;
  geos.push(cyl(0.13,0.13,-mid,STRUT,0,mid/2,0),cyl(0.08,0.08,-(drop-mid)+0.05,CHROME,0,(mid+drop)/2,0.05));
  if(!lo){geos.push(box(0.06,0.5,0.06,LINK,0,drop*0.72,-0.14,0.5),box(0.1,0.1,0.32,LINK,0,drop*0.5,0.18),cyl(0.05,0.05,Math.abs(drop)*0.7,LINK,0,drop*0.35,-0.55,-0.6));
   geos.push(box(0.22,0.14,0.1,0xeeeeee,0,drop*0.38,-0.16),box(0.18,0.1,0.02,0xfff6c8,0,drop*0.38,-0.215));
   for(const sx of[-1,1])geos.push(box(0.03,Math.abs(drop)*0.42,G.dn*1.2,WHITE,sx*R*0.2,drop*0.16,0.25,0,0,sx*0.1))}
  geos.push(box(0.62,0.12,0.18,STRUT,0,drop,0.05));for(const sx of[-1,1])geos.push(...wheel(G.dn,G.dn*0.36,sx*(0.2+G.dn*0.18),drop,0.05));
  out.gears.push({geos,pivot:[0,top,zN],axis:'x',dir:1})}
 // main legs (pivot in the wing, retract inwards) and body gears
 const legTop=xx=>wy(xx)-0.15;
 const mainLeg=(x,z,wheels,dm,sideways)=>{const top=sideways?legTop(Math.abs(x)):Hc-R*0.7,geos=[];const ax=dm/2,drop=-(top-ax),sgn=Math.sign(x)||1;const r=wheels>2?0.2:0.15;
  const mid=drop*0.5;geos.push(cyl(r,r,-mid,STRUT,0,mid/2,0),cyl(r*0.68,r*0.68,-(drop-mid)+0.1,CHROME,0,(mid+drop)/2+0.05,0));
  const axles=wheels/2,spacing=dm*1.15;const bl=(axles-1)*spacing;
  if(axles>1){geos.push(box(0.26,0.26,bl+0.5,STRUT,0,drop,0));if(!lo)geos.push(box(0.08,0.5,0.08,LINK,0,drop*0.85,0.4,0.6))}
  else if(!lo)geos.push(box(0.4,0.16,0.18,STRUT,0,drop,0));
  for(let a=0;a<axles;a++){const zz=(a-(axles-1)/2)*spacing;for(const sx of[-1,1])geos.push(...wheel(dm,dm*0.36,sx*(dm*0.3+0.12),drop,zz))}
  if(!lo){// torque link, drag/side brace and the leg door
   geos.push(box(0.07,0.55,0.07,LINK,0,drop*0.62,-0.18,0.55));
   geos.push(cyl(0.06,0.06,Math.hypot(drop*0.55,1.3),LINK,0,drop*0.28,-0.62,-Math.atan2(1.3,-drop*0.55)));
   if(sideways){geos.push(cyl(0.05,0.05,Math.hypot(drop*0.5,1.1),LINK,-sgn*0.5,drop*0.25,0.1,0,sgn*Math.atan2(1.1,-drop*0.5)));
    geos.push(box(0.04,Math.abs(drop)*0.62,dm*1.25,WHITE,sgn*(r+0.12),drop*0.36,0))}}
  return{geos,pivot:[x,top,z]}};
 for(const s of[-1,1]){const g1=mainLeg(s*G.tr/2,zMn,G.w,G.dm,true);out.gears.push({...g1,axis:'z',dir:-s})}
 if(G.c){const g2=mainLeg(0,zMn+G.c[1],G.c[0],G.dm,false);out.gears.push({...g2,axis:'x',dir:-1})}
 if(G.b)for(const s of[-1,1]){const g3=mainLeg(s*G.b[0]/2,zMn+G.b[2],G.b[1],G.dm,false);out.gears.push({...g3,axis:'x',dir:-1})}
 /* ----- small details: antennas, pitot probes ----- */
 if(!lo){const ant=(z,top)=>{const y=Hc+(top?R:-R)+(top?0.18:-0.18);S.push(box(0.06,0.36,0.32,0x6a7279,0,y,z,0,0,0))};
  ant(-h+n.l+1.5,true);ant(-h+L*0.45,true);ant(-h+n.l+2.0,false);ant(-h+L*0.62,false);
  for(const s of[-1,1]){const p=fp(-h+n.l*0.42,s*(80)*D2R,0);S.push(cyl(0.025,0.025,0.3,0xb9bfc5,p[0]+s*0.06,p[1],p[2]-0.1,Math.PI/2,0,8))}}
 /* ----- info for the scene ----- */
 const tipY=wy(b)+(wg.tip==='raked'?(P.S/2-b)*tan(wg.dih):0);
 out.info={ckRear:out.ckRear,door1:D[0],Hc,le:-h+wg.le,rc:wg.cr,half:P.S/2,wingY:yW,dih:wg.dih*D2R,noseZ:-h,tailZ:h,engs,
  lights:{navL:[-P.S/2,tipY+0.1,LEz(b)+0.3],navR:[P.S/2,tipY+0.1,LEz(b)+0.3],bcnT:[0,Hc+R+0.15,-h+wg.le+wg.cr*0.4],bcnB:[0,Hc-R-0.15,-h+wg.le],tail:[0,Hc+tl.ey*R+0.2,h+0.1],land:[Rw+1.2,yW-0.2,LEz(Rw+1.2)+0.3]},
  gearMainZ:zMn,P};
 return out}

window.AC3D={SPEC,build};
})();
