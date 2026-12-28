// node compress.mjs in.glb out.glb   (npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp)
import{NodeIO}from'@gltf-transform/core';import{ALL_EXTENSIONS}from'@gltf-transform/extensions';import{dedup,prune,weld,meshopt,simplify,textureCompress}from'@gltf-transform/functions';import{MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier}from'meshoptimizer';import sharp from'sharp';
const[,,a,b]=process.argv;await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});const d=await io.read(a);
// quantising changes node transforms: keep the pivots of moving parts on a parent of their own
for(const n of d.getRoot().listNodes()){const m=n.getMesh();if(m){n.setMesh(null);n.addChild(d.createNode().setMesh(m))}}
const size=[[/body_n/,[2048,512]],[/body/,[4096,1024]],[/wing_n/,[1024,512]],[/wing/,[1536,1024]]];
for(const t of d.getRoot().listTextures()){const k=t.getName()||t.getURI();const s=size.find(([r])=>r.test(k));if(!s)throw Error('texture '+k);t.setImage(await sharp(t.getImage()).resize(s[1][0],s[1][1],{fit:'fill'}).webp({quality:/_n/.test(k)?80:84}).toBuffer()).setMimeType('image/webp')}
const{EXTTextureWebP}=await import('@gltf-transform/extensions');d.createExtension(EXTTextureWebP).setRequired(true);
await d.transform(dedup(),prune({keepLeaves:true,keepAttributes:true}),weld(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeNormal:10,quantizeTexcoord:14}));await io.write(b,d);
// far version (built without openings and interior): geometry only, same material names, about a tenth of the triangles
const f=await io.read(a.replace('.glb','_far.glb'));await MeshoptSimplifier.ready;for(const n of f.getRoot().listNodes()){const m=n.getMesh();if(m){n.setMesh(null);n.addChild(f.createNode().setMesh(m))}}
for(const t of f.getRoot().listTextures())t.dispose();
for(const m of f.getRoot().listMeshes())for(const p of m.listPrimitives()){const k=p.getMaterial().getName();if(/^(seal|hyd|metal_)$/.test(k)&&/body|fin|stab|engine/.test(m.getName())){p.dispose()}}
await f.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:.10,error:.004}),prune({keepLeaves:true,keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:14,quantizeNormal:8,quantizeTexcoord:12}));await io.write(b.replace('.glb','_f.glb'),f);
let T=0;for(const m of f.getRoot().listMeshes())for(const p of m.listPrimitives())T+=p.getIndices().getCount()/3;console.log('far',b.split('/').pop(),T);
