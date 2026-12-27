// node compress.mjs in.glb out.glb   (npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp)
import{NodeIO}from'@gltf-transform/core';import{ALL_EXTENSIONS}from'@gltf-transform/extensions';import{dedup,prune,weld,meshopt,textureCompress}from'@gltf-transform/functions';import{MeshoptEncoder,MeshoptDecoder}from'meshoptimizer';import sharp from'sharp';
const[,,a,b]=process.argv;await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});const d=await io.read(a);
// quantising changes node transforms: keep the pivots of moving parts on a parent of their own
for(const n of d.getRoot().listNodes()){const m=n.getMesh();if(m){n.setMesh(null);n.addChild(d.createNode().setMesh(m))}}
const size=[[/panes/,[768,512]],[/body_n/,[2048,512]],[/body/,[4096,1024]],[/wing_n/,[1024,512]],[/wing/,[1536,1024]]];
for(const t of d.getRoot().listTextures()){const k=t.getName()||t.getURI();const s=size.find(([r])=>r.test(k));if(!s)throw Error('texture '+k);t.setImage(await sharp(t.getImage()).resize(s[1][0],s[1][1],{fit:'fill'}).webp({quality:/_n/.test(k)?80:84}).toBuffer()).setMimeType('image/webp')}
const{EXTTextureWebP}=await import('@gltf-transform/extensions');d.createExtension(EXTTextureWebP).setRequired(true);
await d.transform(dedup(),prune({keepLeaves:true,keepAttributes:true}),weld(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeNormal:10,quantizeTexcoord:14}));await io.write(b,d);
