// node packen.mjs in.glb out.glb  -  webp textures, light far version of every part (name_f), meshopt compression
import{NodeIO}from'@gltf-transform/core';import{ALL_EXTENSIONS,EXTTextureWebP}from'@gltf-transform/extensions';import{dedup,prune,weld,meshopt,simplifyPrimitive}from'@gltf-transform/functions';import{MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier}from'meshoptimizer';import sharp from'sharp';
const[,,a,b]=process.argv;await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});const d=await io.read(a),R=d.getRoot(),cnt={};
const TX={},WANT={},px=(t,u,v)=>{const x=Math.min(t.w-1,Math.max(0,Math.floor(u*t.w))),y=Math.min(t.h-1,Math.max(0,Math.floor(v*t.h))),i=(y*t.w+x)*t.c;return[t.d[i],t.d[i+1],t.d[i+2]]};
for(const t of R.listTextures()){const nn=t.getName()||t.getURI(),nrm=/normal/.test(nn),orm=/orm/.test(nn),{data,info}=await sharp(t.getImage()).removeAlpha().raw().toBuffer({resolveWithObject:true});TX[nrm?'normal':orm?'orm':'farbe']={d:data,w:info.width,h:info.height,c:info.channels};if(nrm){// faces that point inwards were baked upside down
  for(let i=0;i<data.length;i+=info.channels)if(data[i+2]<128)for(let k=0;k<3;k++)data[i+k]=255-data[i+k]}
 t.setImage(await(nrm?sharp(data,{raw:{width:info.width,height:info.height,channels:info.channels}}).resize(Math.min(1024,info.width)):sharp(t.getImage())).webp({quality:nrm?80:orm?62:76}).toBuffer()).setMimeType('image/webp')}d.createExtension(EXTTextureWebP).setRequired(true);
await d.transform(weld());const S=R.listScenes()[0];
for(const n of [...R.listNodes()]){const m=n.getMesh();if(!m)continue;const N=n.getName(),glas=N.endsWith('_glas'),P=m.listPrimitives()[0],q=()=>P.getIndices().getCount()/3|0;const n0=q();
 if(glas)continue;
 // far version: free simplification, colour and roughness move from the texture to the vertices
 const pos=P.getAttribute('POSITION').getArray(),nor=P.getAttribute('NORMAL').getArray(),uv=P.getAttribute('TEXCOORD_0').getArray(),ix=new Uint32Array(P.getIndices().getArray()),want=Math.round(Math.min(ix.length/3,WANT[N]||260+n0*.045))*3;
 let[I]=ix.length/3<=300?[ix]:MeshoptSimplifier.simplifySloppy(ix,pos,3,null,want,.08);const map=new Map(),p=[],o=[],c=[],r=[],J=[];
 for(const v of I){let k=map.get(v);if(k===undefined){map.set(v,k=map.size);const A=px(TX.farbe,uv[v*2],uv[v*2+1]),B=px(TX.orm,uv[v*2],uv[v*2+1]);p.push(...pos.subarray(v*3,v*3+3));o.push(...nor.subarray(v*3,v*3+3));c.push(A[0]/255,A[1]/255,A[2]/255,1);r.push(B[1]/255,B[2]/255)}J.push(k)}
 const acc=(t,x)=>d.createAccessor().setType(t).setArray(x).setBuffer(R.listBuffers()[0]),F=d.createPrimitive().setIndices(acc('SCALAR',new Uint32Array(J))).setAttribute('POSITION',acc('VEC3',new Float32Array(p))).setAttribute('NORMAL',acc('VEC3',new Float32Array(o))).setAttribute('_FARBE',acc('VEC4',new Float32Array(c))).setAttribute('_RM',acc('VEC2',new Float32Array(r)));
 S.addChild(d.createNode(N+'_f').setMesh(d.createMesh(N+'_f').addPrimitive(F)));simplifyPrimitive(P,{simplifier:MeshoptSimplifier,ratio:n0>30000?.45:.62,error:.0006});cnt[N]=[n0,q(),J.length/3]}
await d.transform(dedup(),prune({keepLeaves:true,keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:14,quantizeNormal:8,quantizeTexcoord:13,quantizeGeneric:8}));await io.write(b,d);console.log(b.split('/').pop(),JSON.stringify(cnt));
