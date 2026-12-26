import * as THREE from 'three';
// RUST ISLAND - open world robot island. Full English.
const HALF=220;
const BUILDINGS=[
 ["Power Tower Peak",0,-185,20],["Guardian Gate",70,-150,14],["Samurai Shrine",-120,-140,15],
 ["Cannon Wall",170,-80,14],["Sky Dock",185,30,16],["Balloon Port",150,130,14],
 ["Robot Market",84,86,18],["Drum Stage",-42,110,15],["Courier Post",124,-44,12],
 ["Factory Shore",0,195,16],["Workshop Hills",-150,60,15],["Iron Garden",-170,-40,16],
 ["Parts Shop",43,136,11],["Paint Shop",-80,150,11],["Arena",-90,-86,17],
 ["Battery Bank",70,185,12],["Gear Museum",-20,-90,13],["Lamp Street",40,-58,11],
 ["Fountain Plaza",0,20,15],["Train Station",130,80,13],["Boat Dock",-60,200,12],
 ["Antenna Hill",-175,105,12],["Scrap Yard",115,165,13],["Observatory",-60,-185,12],
 ["Festival Ground",0,-60,18]];
const ZONES=[["Factory Shore",0,190],["Robot Market",84,90],["Workshop Hills",-150,50],
 ["Iron Garden",-165,-45],["Sky Dock",180,40],["Power Tower Peak",0,-180]];
const TOWERS=[[18,178],[-128,-118],[-95,128],[70,110],[132,-152],[-118,6]];
let seed=7; const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x8a6bb8); scene.fog=new THREE.Fog(0xc98a7a,180,720);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,1600);
const sun=new THREE.DirectionalLight(0xffd9a8,3.0);
sun.position.set(-180,190,-120); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.bias=-0.0004;sun.shadow.normalBias=.6;
sun.shadow.camera.left=-95;sun.shadow.camera.right=95;sun.shadow.camera.top=95;sun.shadow.camera.bottom=-95;
sun.shadow.camera.far=800; scene.add(sun); scene.add(sun.target);
scene.add(new THREE.HemisphereLight(0xbfa8e8,0x4a5a4a,1.05));
// sky dome gradient
const sky=new THREE.Mesh(new THREE.SphereGeometry(900,24,12),new THREE.ShaderMaterial({
 side:THREE.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 v;void main(){vec3 d=normalize(v);float h=d.y;
  vec3 horizon=vec3(.99,.58,.34);vec3 pink=vec3(.85,.45,.55);
  vec3 purple=vec3(.42,.32,.72);vec3 deep=vec3(.13,.16,.42);
  vec3 col=mix(horizon,pink,smoothstep(0.,.1,h));
  col=mix(col,purple,smoothstep(.08,.42,h));
  col=mix(col,deep,smoothstep(.4,.85,h));
  col=mix(vec3(.55,.38,.5),col,smoothstep(-.08,.005,h));
  vec3 sunDir=normalize(vec3(-.62,.07,-.4));
  float s=max(dot(d,sunDir),0.);
  col+=vec3(1.,.55,.25)*pow(s,18.)*.55+vec3(1.,.75,.45)*pow(s,160.)*.9;
  gl_FragColor=vec4(col,1.);}`}));
scene.add(sky);
// stars in the upper dusk sky (1 draw)
{const pos=[];let s=777;const r=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 for(let i=0;i<520;i++){const a=r()*Math.PI*2,e=.18+r()*1.25,rad=850;
  pos.push(Math.cos(a)*Math.cos(e)*rad,Math.sin(e)*rad,Math.sin(a)*Math.cos(e)*rad);}
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 const stars=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2,
  sizeAttenuation:false,transparent:true,opacity:.75,fog:false,depthWrite:false}));
 scene.add(stars);}
const MAT={};
function mat(color,rough=.55,metal=.45){const k=color+'_'+rough+'_'+metal;
 if(!MAT[k])MAT[k]=new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});return MAT[k];}
const GLOW={};
function glow(color,i=1.6){const k=color+'_'+i;
 if(!GLOW[k])GLOW[k]=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:i,roughness:.4});
 return GLOW[k];}
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(.5,.5,1,18),
 SPH=new THREE.SphereGeometry(.5,20,14),CONE=new THREE.ConeGeometry(.5,1,18);
function mesh(geo,material,x,y,z,sx,sy,sz,parent=scene){
 const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);
 const isGlow=material.emissive&&material.emissive.getHex()!==0;
 m.castShadow=!isGlow&&Math.max(sx,sy,sz)>=1.4&&sy>=.5;
 m.receiveShadow=true;parent.add(m);return m;}
// merge static children of a group by material: 1 draw call per material,
// not per part. Children with userData.keep (animated/material-swapped) stay.
function mergeGroup(g){
 const byMat=new Map(),keep=[];
 for(const child of[...g.children]){
  if(!child.isMesh||child.userData.keep){keep.push(child);continue;}
  child.updateMatrix();
  const geo=child.geometry.clone();geo.applyMatrix4(child.matrix);
  if(!byMat.has(child.material))byMat.set(child.material,{geos:[],cast:false});
  const slot=byMat.get(child.material);
  slot.geos.push(geo);slot.cast=slot.cast||child.castShadow;}
 g.clear();for(const k of keep)g.add(k);
 for(const[material,slot]of byMat){
  let vcount=0,icount=0;
  for(const geo of slot.geos){vcount+=geo.attributes.position.count;
   icount+=geo.index?geo.index.count:geo.attributes.position.count;}
  const pos=new Float32Array(vcount*3),nor=new Float32Array(vcount*3),
   uv=new Float32Array(vcount*2),idx=new Uint32Array(icount);
  let vo=0,io=0;
  for(const geo of slot.geos){
   pos.set(geo.attributes.position.array,vo*3);
   nor.set(geo.attributes.normal.array,vo*3);
   if(geo.attributes.uv)uv.set(geo.attributes.uv.array,vo*2);
   if(geo.index){for(let i=0;i<geo.index.count;i++)idx[io+i]=geo.index.array[i]+vo;
    io+=geo.index.count;}
   else{for(let i=0;i<geo.attributes.position.count;i++)idx[io+i]=i+vo;
    io+=geo.attributes.position.count;}
   vo+=geo.attributes.position.count;geo.dispose();}
  const merged=new THREE.BufferGeometry();
  merged.setAttribute('position',new THREE.BufferAttribute(pos,3));
  merged.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  merged.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  merged.setIndex(new THREE.BufferAttribute(idx,1));
  const m=new THREE.Mesh(merged,material);
  m.castShadow=slot.cast;m.receiveShadow=true;g.add(m);}
 return g;}
// one InstancedMesh from [x,y,z,sx,sy,sz,yaw,color?] items
function instanced(geo,material,items,cast=false){
 const m=new THREE.InstancedMesh(geo,material,Math.max(items.length,1));
 const m4=new THREE.Matrix4(),e=new THREE.Euler(),q=new THREE.Quaternion(),
  v=new THREE.Vector3(),sv=new THREE.Vector3(),col=new THREE.Color();
 items.forEach((it,i)=>{e.set(0,it[6]||0,0);q.setFromEuler(e);
  v.set(it[0],it[1],it[2]);sv.set(it[3],it[4],it[5]);
  m4.compose(v,q,sv);m.setMatrixAt(i,m4);
  if(it[7]!==undefined)m.setColorAt(i,col.setHex(it[7]));});
 m.count=items.length;m.castShadow=cast;m.receiveShadow=true;
 scene.add(m);return m;}
const box=(c,x,y,z,sx,sy,sz,p)=>mesh(BOX,typeof c==='number'?mat(c):c,x,y,z,sx,sy,sz,p);
const cyl=(c,x,y,z,sx,sy,sz,p)=>mesh(CYL,typeof c==='number'?mat(c):c,x,y,z,sx,sy,sz,p);
const sph=(c,x,y,z,sx,sy,sz,p)=>mesh(SPH,typeof c==='number'?mat(c):c,x,y,z,sx,sy,sz,p);
const cone=(c,x,y,z,sx,sy,sz,p)=>mesh(CONE,typeof c==='number'?mat(c):c,x,y,z,sx,sy,sz,p);
// terrain: island disc with raised centre, sea around
function groundH(x,z){const d=Math.hypot(x,z);
 return Math.max(0,(1-d/260))*10+Math.sin(x*.02)*Math.cos(z*.017)*2.2;}
const terrGeo=new THREE.CircleGeometry(255,72,0,Math.PI*2);
terrGeo.rotateX(-Math.PI/2);
{const p=terrGeo.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,groundH(x,z)-.4);}
 terrGeo.computeVertexNormals();}
// procedural ground texture so the island is not one flat green
function groundTexture(){
 const cv=document.createElement('canvas');cv.width=cv.height=512;
 const g=cv.getContext('2d');let s=12345;
 const r=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 g.fillStyle='#5f8a52';g.fillRect(0,0,512,512);
 for(let i=0;i<900;i++){const x=r()*512,y=r()*512,rad=8+r()*46;
  g.fillStyle=['#557f49','#67955a','#4e7a44','#71a061','#5c854e'][i%5];
  g.globalAlpha=.25+r()*.3;g.beginPath();g.ellipse(x,y,rad,rad*.55,r()*3,0,7);g.fill();}
 g.globalAlpha=1;
 for(let i=0;i<5200;i++){g.fillStyle=['#7fae6d','#476f3d','#8fbc7a','#6b9459'][i%4];
  g.fillRect(r()*512,r()*512,2.2,2.2);}
 for(let i=0;i<260;i++){g.fillStyle=['#c9b458','#8a7a4a','#a89a68'][i%3];
  g.globalAlpha=.5;g.fillRect(r()*512,r()*512,3,2);}
 g.globalAlpha=1;
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(44,44);
 t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
const terrain=new THREE.Mesh(terrGeo,
 new THREE.MeshStandardMaterial({map:groundTexture(),roughness:.95,metalness:.02}));
terrain.receiveShadow=true;scene.add(terrain);
const seaTex=(()=>{const cv=document.createElement('canvas');
 cv.width=cv.height=256;const g=cv.getContext('2d');
 g.fillStyle='#2a6b9e';g.fillRect(0,0,256,256);
 g.strokeStyle='rgba(190,230,250,.5)';g.lineWidth=3;
 for(let i=0;i<46;i++){const x=Math.random()*256,y=Math.random()*256;
  g.beginPath();g.arc(x,y,9+Math.random()*15,Math.PI*.15,Math.PI*.85);g.stroke();}
 g.strokeStyle='rgba(20,70,110,.45)';
 for(let i=0;i<30;i++){const x=Math.random()*256,y=Math.random()*256;
  g.beginPath();g.arc(x,y,12+Math.random()*18,Math.PI*1.15,Math.PI*1.85);g.stroke();}
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(26,26);return t;})();
const sea=new THREE.Mesh(new THREE.CircleGeometry(900,48),
 new THREE.MeshStandardMaterial({map:seaTex,color:0xbfd9ea,roughness:.25,metalness:.35,transparent:true,opacity:.94}));
sea.rotation.x=-Math.PI/2;sea.position.y=-1.6;scene.add(sea);
// winding ring road
const roadPts=[];
for(let i=0;i<16;i++){const a=i/16*Math.PI*2,r=108+Math.sin(i*2.3)*20;
 roadPts.push(new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r));}
const roadCurve=new THREE.CatmullRomCurve3(roadPts,true);
const roadSamples=roadCurve.getSpacedPoints(360);
function roadDist(x,z){let m=1e9;for(const p of roadSamples){const d=(p.x-x)**2+(p.z-z)**2;if(d<m)m=d;}return Math.sqrt(m);}
function ribbon(width,color,yOff,matOpts){
 const pos=[],idx=[],uv=[];
 for(let i=0;i<=360;i++){const p=roadSamples[i%360],q=roadSamples[(i+1)%360];
  let dx=q.x-p.x,dz=q.z-p.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  const nx=-dz,nz=dx;
  for(const s of[-1,1]){const x=p.x+nx*width/2*s,z=p.z+nz*width/2*s;
   pos.push(x,groundH(x,z)+yOff,z);uv.push(s*.5+.5,i/12);}
  if(i<360){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:.9,metalness:.05,side:THREE.DoubleSide,...matOpts}));
 m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m;}
ribbon(11,0x9aa0a8,.32); ribbon(8.6,0x4a4f5a,.46);
instanced(BOX,mat(0xffd34d,.6,.1),
 Array.from({length:60},(_,k)=>{const i=k*6,p=roadSamples[i];
  return [p.x,groundH(p.x,p.z)+.55,p.z,.5,.08,2.2,
   Math.atan2(roadSamples[(i+1)%360].x-p.x,roadSamples[(i+1)%360].z-p.z)];}));
// dirt spoke paths: plaza -> districts, so fields are crossed by routes
const fencePts=[];
function pathRibbon(pts,width,color,yOff,collect=false){
 const curve=new THREE.CatmullRomCurve3(
  pts.map(([x,z])=>new THREE.Vector3(x,0,z)));
 const samples=curve.getSpacedPoints(120),pos=[],idx=[],uv=[];
 for(let i=0;i<=120;i++){const p=samples[i],q=samples[Math.min(i+1,120)];
  let dx=q.x-p.x,dz=q.z-p.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  for(const sd of[-1,1]){const x=p.x-dz*width/2*sd,z=p.z+dx*width/2*sd;
   pos.push(x,groundH(x,z)+yOff,z);uv.push(sd*.5+.5,i/5);}
  if(i<120){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  if(collect&&i%4===0&&i>4&&i<116)for(const sd of[-1,1])
   fencePts.push([p.x-dz*(width/2+1.1)*sd,p.z+dx*(width/2+1.1)*sd,
    Math.atan2(dx,dz)]);}
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();
 if(!pathRibbon.tex){const cv=document.createElement('canvas');
  cv.width=cv.height=256;const gg=cv.getContext('2d');let sd2=2468;
  const rr=()=>{sd2=(sd2*16807)%2147483647;return sd2/2147483647;};
  gg.fillStyle='#e2d2b2';gg.fillRect(0,0,256,256);
  for(let i=0;i<2600;i++){gg.fillStyle=['#cbb28a','#b89a6e','#d8c49c','#a8895e'][i%4];
   gg.fillRect(rr()*256,rr()*256,3,2);}
  for(let i=0;i<130;i++){gg.fillStyle='rgba(120,96,64,.5)';
   gg.beginPath();gg.ellipse(rr()*256,rr()*256,4+rr()*9,3+rr()*5,rr()*3,0,7);gg.fill();}
  pathRibbon.tex=new THREE.CanvasTexture(cv);
  pathRibbon.tex.colorSpace=THREE.SRGBColorSpace;
  pathRibbon.tex.wrapS=pathRibbon.tex.wrapT=THREE.RepeatWrapping;}
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,map:pathRibbon.tex,roughness:.95,
  metalness:.02,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));
 m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m;}
const SPOKES=[
 [[0,20],[4,100],[0,182]],[[0,20],[44,54],[84,86]],
 [[0,20],[-70,44],[-150,60]],[[0,20],[-88,-8],[-170,-40]],
 [[0,20],[92,26],[185,30]],[[0,20],[-6,-84],[0,-182]],
 [[0,20],[24,-34],[40,-58],[58,-118],[70,-150]],
 [[0,20],[58,-14],[124,-44],[150,-6],[185,30]]];
for(const pts of SPOKES){pathRibbon(pts,6.4,0x9a8464,.14,true);
 pathRibbon(pts,5,0xc4a87e,.22);}
// fence posts + rails along paths (2 instanced draws)
{const posts=fencePts.filter(([x,z])=>Math.hypot(x,z)<218&&roadDist(x,z)>11&&
  !BUILDINGS.some(b=>Math.hypot(x-b[1],z-b[2])<b[3]+2));
 const post=new THREE.InstancedMesh(new THREE.BoxGeometry(.3,1.25,.3),
  mat(0x6b4a2e,.9,0),posts.length);
 const rail=new THREE.InstancedMesh(new THREE.BoxGeometry(.13,.15,5.8),
  mat(0x8a5a34,.9,0),posts.length*2);
 const m4=new THREE.Matrix4(),e=new THREE.Euler(),q=new THREE.Quaternion(),
  v=new THREE.Vector3(),sv=new THREE.Vector3(1,1,1);
 posts.forEach(([x,z,yaw],i)=>{const y=groundH(x,z);
  e.set(0,yaw,0);q.setFromEuler(e);
  v.set(x,y+.6,z);m4.compose(v,q,sv);post.setMatrixAt(i,m4);
  v.set(x,y+1.02,z);m4.compose(v,q,sv);rail.setMatrixAt(i*2,m4);
  v.set(x,y+.55,z);m4.compose(v,q,sv);rail.setMatrixAt(i*2+1,m4);});
 post.castShadow=true;post.receiveShadow=rail.receiveShadow=true;
 scene.add(post,rail);}
// mountains ring: jittered cones with snow caps, fog-exempt purple-blue
const mtnGeo=new THREE.ConeGeometry(.5,1,8,3);
{const p=mtnGeo.attributes.position;let s=31337;
 const r=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 for(let i=0;i<p.count;i++){const y=p.getY(i);
  if(y<.48){const j=.78+r()*.45;
   p.setX(i,p.getX(i)*j);p.setZ(i,p.getZ(i)*(.78+r()*.45));}}
 mtnGeo.computeVertexNormals();}
const mtnMat=c=>new THREE.MeshStandardMaterial({color:c,roughness:1,metalness:0,flatShading:true,fog:false});
const MTN=[mtnMat(0x453a6e),mtnMat(0x574a87),mtnMat(0x6a5a9e)],SNOW=mtnMat(0xf2ecfa);
for(let i=0;i<30;i++){const a=i/30*Math.PI*2+rnd()*.12,d=540+rnd()*210;
 const h=105+rnd()*125,w=230+rnd()*190,x=Math.cos(a)*d,z=Math.sin(a)*d;
 const m=mesh(mtnGeo,MTN[i%3],x,h/2-16,z,w,h,w);
 m.rotation.y=rnd()*Math.PI;m.castShadow=false;m.receiveShadow=false;
 const cap=mesh(mtnGeo,SNOW,x,h*.86-16,z,w*.3,h*.3,w*.3);
 cap.rotation.y=m.rotation.y;cap.castShadow=false;cap.receiveShadow=false;
 const a2=a+.1,d2=d+90,h2=h*.62; // farther paler ridge behind
 const m2=mesh(mtnGeo,MTN[2],Math.cos(a2)*d2,h2/2-16,Math.sin(a2)*d2,w*1.15,h2,w*1.15);
 m2.rotation.y=rnd()*Math.PI;m2.castShadow=false;m2.receiveShadow=false;}
// dusk clouds: flat warm puffs, not lit sausages
const clouds=[];
const cloudMats=[0xf7c8b8,0xeaa4bc,0xdd92b4].map(c=>new THREE.MeshBasicMaterial(
 {color:c,transparent:true,opacity:.62,fog:false}));
for(let i=0;i<22;i++){const g=new THREE.Group();
 const a=rnd()*Math.PI*2,d=260+rnd()*420;
 const x=Math.cos(a)*d,z=Math.sin(a)*d,y=105+rnd()*75;
 for(let j=0;j<5;j++)sph(cloudMats[(i+j)%3],(j-2)*15+rnd()*8,(j%2)*5+rnd()*4,rnd()*10,
  30+rnd()*24,13+rnd()*7,20+rnd()*10,g);
 g.position.set(x,y,z);g.lookAt(0,y,0);scene.add(g);clouds.push(g);}
const colliders=[],animated=[];
function sign(text,x,y,z,color='#ffd34d',w=256){
 const cv=document.createElement('canvas');cv.width=w;cv.height=64;
 const g=cv.getContext('2d');g.fillStyle='#141828';g.fillRect(0,0,w,64);
 g.strokeStyle=color;g.lineWidth=5;g.strokeRect(4,4,w-8,56);
 g.fillStyle=color;g.font='bold 30px Verdana';g.textAlign='center';g.textBaseline='middle';
 g.fillText(text,w/2,34);
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w/64*1.6,1.6),
  new THREE.MeshBasicMaterial({map:t}));
 m.position.set(x,y,z);scene.add(m);return m;}
// --- shore + sea life ---
{const pos=[],idx=[]; // sandy beach ring following the terrain slope
 for(let i=0;i<=96;i++){const a=i/96*Math.PI*2;
  for(const r of[222,252]){const x=Math.cos(a)*r,z=Math.sin(a)*r;
   pos.push(x,Math.max(groundH(x,z),-.9)+.06,z);}
  if(i<96){const b=i*2;idx.push(b,b+1,b+2,b+1,b+3,b+2);}}
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setIndex(idx);g.computeVertexNormals();
 const beach=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xd8c49c,
  roughness:.95,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));
 beach.receiveShadow=true;beach.frustumCulled=false;scene.add(beach);
 const foam=new THREE.Mesh(new THREE.RingGeometry(246,258,96),
  new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.32,
   side:THREE.DoubleSide,depthWrite:false}));
 foam.rotation.x=-Math.PI/2;foam.position.y=-.55;scene.add(foam);
 animated.push(t=>{const sc=1+Math.sin(t*.8)*.008;foam.scale.set(sc,sc,1);
  foam.material.opacity=.26+Math.sin(t*.8)*.1;});}
{const rocks=[]; // rocks in the shallows
 for(let i=0;i<42;i++){const a=rnd()*Math.PI*2,r=252+rnd()*55;
  const sc=.8+rnd()*2.2;
  rocks.push([Math.cos(a)*r,-1.1+rnd()*.7,Math.sin(a)*r,sc,sc*.62,sc,rnd()*3,
   [0x6b7280,0x7a7f8a,0x5d6470][i%3]]);}
 instanced(new THREE.IcosahedronGeometry(.8,0),
  new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95,flatShading:true}),rocks);}
for(let i=0;i<10;i++){const a=i/10*Math.PI*2+.3; // bobbing buoys
 const g=new THREE.Group();
 cyl(0xda1f28,0,.4,0,1.5,1.1,1.5,g);
 cone(0xf2f4f7,0,1.5,0,1.1,1.3,1.1,g);
 sph(glow(0xffc94d,2),0,2.35,0,.42,.42,.42,g);
 mergeGroup(g);
 const bx=Math.cos(a)*272,bz=Math.sin(a)*272;
 g.position.set(bx,-1.3,bz);scene.add(g);
 animated.push(t=>{g.position.y=-1.3+Math.sin(t*1.1+i*1.7)*.32;
  g.rotation.z=Math.sin(t*.9+i)*.12;});}
{ // pier at Boat Dock, planks on posts into the water
 const dirx=-60/209,dirz=200/209,g=new THREE.Group();
 g.position.set(-60,0,200);g.rotation.y=Math.atan2(dirx,dirz);scene.add(g);
 for(let i=0;i<9;i++){const zz=6+i*3.4;
  box(0x8a5a34,0,1.15,zz,4.4,.28,3.1,g);
  cyl(0x5a3d26,-1.9,.1,zz,.34,2.6,.34,g);
  cyl(0x5a3d26,1.9,.1,zz,.34,2.6,.34,g);}
 box(0x6b4a2e,0,1.45,20,5.6,.3,5.6,g); // pier head platform
 cyl(0x2c2c30,2.3,3.1,21.8,.2,3.6,.2,g);
 sph(glow(0xffc94d,2),2.3,5.1,21.8,.55,.55,.55,g);
 mergeGroup(g);}
for(let i=0;i<3;i++){ // distant sailboats circling the island
 const g=new THREE.Group();
 box(0x8a5a34,0,.4,0,2,1,6,g);
 cone(0x8a5a34,0,.4,3.8,2,2,1,g).rotation.x=Math.PI/2;
 cyl(0x6b4a2e,0,3,0,.16,5.4,.16,g);
 box(0xf2e8d5,.95,3.2,-.3,.08,3.6,2.4,g);
 box([0xe86a1e,0x2a9db8,0xe86a9e][i],.95,4.4,-.3,.1,1,2.42,g);
 mergeGroup(g);scene.add(g);
 const rad=350+i*55,phase=i*2.2,speed=.014+i*.004;
 animated.push(t=>{const a=phase+t*speed;
  g.position.set(Math.cos(a)*rad,-1.25+Math.sin(t+i*2)*.25,Math.sin(a)*rad);
  g.rotation.y=-a;g.rotation.z=Math.sin(t*.8+i)*.05;});}
// panelled wall texture so building walls are not flat colour
const WALLMAT={};
function wallMat(color){
 if(WALLMAT[color])return WALLMAT[color];
 if(!wallMat.tex){const cv=document.createElement('canvas');cv.width=cv.height=256;
  const g=cv.getContext('2d');g.fillStyle='#f4f4f4';g.fillRect(0,0,256,256);
  g.strokeStyle='rgba(20,24,40,.28)';g.lineWidth=3;
  for(let i=0;i<=256;i+=64){g.beginPath();g.moveTo(i,0);g.lineTo(i,256);g.stroke();
   g.beginPath();g.moveTo(0,i);g.lineTo(256,i);g.stroke();}
  g.fillStyle='rgba(20,24,40,.4)';
  for(let x=10;x<256;x+=64)for(let y=10;y<256;y+=64){
   g.beginPath();g.arc(x,y,3.4,0,7);g.fill();
   g.beginPath();g.arc(x+44,y+44,3.4,0,7);g.fill();}
  const gr=g.createLinearGradient(0,190,0,256);
  gr.addColorStop(0,'rgba(60,45,30,0)');gr.addColorStop(1,'rgba(60,45,30,.34)');
  g.fillStyle=gr;g.fillRect(0,190,256,66);
  wallMat.tex=new THREE.CanvasTexture(cv);
  wallMat.tex.colorSpace=THREE.SRGBColorSpace;
  wallMat.tex.wrapS=wallMat.tex.wrapT=THREE.RepeatWrapping;
  wallMat.tex.repeat.set(2,1.6);}
 return WALLMAT[color]=new THREE.MeshStandardMaterial(
  {color,map:wallMat.tex,roughness:.6,metalness:.35});}
// framed window texture: frame, cross bars, warm gradient (not a plain square)
const WINMAT={};
function winMat(color){
 if(WINMAT[color])return WINMAT[color];
 const cv=document.createElement('canvas');cv.width=cv.height=128;
 const g=cv.getContext('2d');
 g.fillStyle='#23242e';g.fillRect(0,0,128,128);
 const gr=g.createLinearGradient(0,10,0,118);
 gr.addColorStop(0,'#fff3cf');gr.addColorStop(.55,'#ffd98a');gr.addColorStop(1,'#e8a84d');
 g.fillStyle=color===0x9fe8ff?'#bdeefc':gr;g.fillRect(12,12,104,104);
 if(color===0x9fe8ff){const g2=g.createLinearGradient(0,12,0,116);
  g2.addColorStop(0,'#e2f7ff');g2.addColorStop(1,'#6fc4e8');
  g.fillStyle=g2;g.fillRect(12,12,104,104);}
 g.fillStyle='#23242e';g.fillRect(60,12,8,104);g.fillRect(12,60,104,8);
 g.fillStyle='rgba(255,255,255,.35)';g.fillRect(18,18,34,44);
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;
 return WINMAT[color]=new THREE.MeshBasicMaterial({map:t});}
const flatMat=(c,r=.92)=>new THREE.MeshStandardMaterial(
 {color:c,roughness:r,metalness:0,flatShading:true});
// ---- buildings: 25, each different ----
const PALETTES=[[0xf2f4f7,0x1753c9,0xda1f28],[0x8e1620,0x1c1e26,0xf2b81e],[0x5a6b3a,0xc95a1e,0x2c2c30],
 [0x2a9db8,0xf2e8d5,0xe86a1e],[0x7a4a9e,0xffd34d,0x2a2f4a],[0xe86a1e,0x3a3f55,0xf2f4f7]];
BUILDINGS.forEach(([name,x,z,r],bi)=>{
 const y=groundH(x,z),pal=PALETTES[bi%PALETTES.length],g=new THREE.Group();
 g.position.set(x,y,z);g.rotation.y=Math.atan2(-x,-z);scene.add(g);
 const w=r*1.15,h=7+(bi%5)*2.2;
 box(0x6b6f78,0,.1,0,w*1.14,2,w*.99,g); // foundation skirt, hides slope gap
 box(wallMat(pal[0]),0,h/2,0,w,h,w*.85,g);
 box(pal[1],0,h+.7,0,w*1.08,1.4,w*.92,g);
 const roof=mesh(new THREE.ConeGeometry(.74,1,4),mat(pal[2]),
  0,h+3.4,0,w*1.12,4.2,w*.96,g); // hip roof, not a cone hat
 roof.rotation.y=Math.PI/4;
 box(0x2c2c30,0,1.9,w*.51,3.2,3.8,.3,g);
 for(let i=-1;i<=1;i++){box(winMat(0xffd98a),i*w*.3,h*.62,w*.44,2.2,2.4,.25,g);
  box(winMat(0x9fe8ff),i*w*.3,h*.3,w*.44,2,2,.25,g);
  box(winMat(0xffd98a),i*w*.3,h*.5,-w*.44,2,2.2,.25,g);}
 cyl(pal[1],-w*.42,h+2.4,-w*.3,1.6,5,1.6,g);
 sph(glow(pal[2],1.3),-w*.42,h+5.4,-w*.3,1.5,1.5,1.5,g);
 // back/side detail so no wall is plain: drain pipe, AC unit, vent
 cyl(0x8a8f98,w*.46,h/2,-w*.3,.42,h,.42,g);
 box(0xb8bcc4,-w*.52,h*.45,0,.9,2.6,3.4,g);
 const fan=cyl(0x3a3f55,-w*.52-.5,h*.45,0,2.1,.25,2.1,g);fan.rotation.z=Math.PI/2;
 for(let v=0;v<3;v++)box(0x3a3f55,-w*.3,h*.78+v*.55,-w*.44,3.4,.3,.22,g);
 box(pal[2],w*.55,2.2,w*.3,3.4,4.4,3.4,g);
 // --- facade detail on every side (merged by material, ~0 extra draws) ---
 for(const qx of[-1,1])for(const qz of[-1,1])
  box(pal[1],qx*w*.5,h/2,qz*w*.425,.75,h,.75,g); // corner pillars
 box(pal[2],0,h+.05,0,w*1.04,.5,w*.9,g); // eave trim under roof slab
 box(pal[1],0,.95,0,w*1.03,.55,w*.88,g); // plinth trim
 for(const qx of[-1,1])for(const zz of[-w*.2,w*.2]) // side windows
  box(winMat(zz<0?0xffd98a:0x9fe8ff),qx*w*.51,h*.56,zz,.25,2.2,2,g);
 for(const qx of[-1,1]) // side wall lanterns
  sph(glow(0xffc94d,1.8),qx*w*.56,h*.78,0,.42,.42,.42,g);
 // door frame, glowing door window, handle, steps, striped awning on posts
 box(pal[1],0,2.05,w*.5,3.9,4.3,.22,g);
 box(winMat(0xffd98a),0,2.9,w*.53,1.5,1.5,.18,g);
 sph(0xf2b81e,1.05,1.85,w*.56,.22,.22,.22,g);
 box(0x9aa0a8,0,.32,w*.62,4.6,.64,1.9,g);
 box(0xb8bcc4,0,.1,w*.78,5.4,.3,2.6,g);
 for(const qx of[-1,1])cyl(0x2c2c30,qx*2.5,2.1,w*.78,.16,4.2,.16,g);
 for(let j=-2;j<=2;j++)
  box(j%2?pal[0]:pal[2],j*1.05,4.45,w*.62,1.05,.18,2.5,g).rotation.x=.42;
 // back wall banner on a rod + hanging lantern string
 cyl(0x2c2c30,w*.26,h*.92,-w*.48,.14,3.2,.14,g).rotation.z=Math.PI/2;
 box(pal[2],w*.26,h*.62,-w*.47,2.4,h*.56,.16,g);
 sph(glow(0xffd34d,1.7),w*.26,h*.66,-w*.58,.55,.55,.55,g);
 for(let j=0;j<5;j++)
  sph(glow([0xffc94d,0xe86a9e,0x39d6e8][j%3],1.7),
   -w*.42+j*w*.21,h*.88-Math.sin(j/4*Math.PI)*.5,-w*.5,.34,.34,.34,g);
 // roof ridge + gutter pipes front
 box(pal[1],0,h+5.15,0,w*.34,.55,w*.3,g);
 cyl(0x8a8f98,0,h+.35,w*.47,.3,w*1.02,.3,g).rotation.z=Math.PI/2;
 box(0x2c2c30,-w*.28,h+1.9,w*.42,.24,1.8,.24,g); // sign posts, not floating
 box(0x2c2c30,w*.28,h+1.9,w*.42,.24,1.8,.24,g);
 const s=sign(name.toUpperCase(),0,h+2.7,w*.42,'#ffd34d',512);
 s.position.set(0,h+2.7,w*.42);g.add(s);scene.remove(s);
 colliders.push({x,z,r:r*.82});
 if(bi===0){ // power tower peak landmark
  cyl(0x3a3f55,0,26,-6,7,52,7,g);
  for(let i=0;i<4;i++){const ring=mesh(new THREE.TorusGeometry(6.5-i,.55,10,36),glow(0x39d6e8,1.8),0,14+i*11,-6,1,1,1,g);
   ring.rotation.x=Math.PI/2;ring.userData.keep=true;animated.push(t=>{ring.rotation.z=t*.4+i;});}
  const orb=sph(glow(0xffd34d,2.4),0,55,-6,7,7,7,g);orb.userData.keep=true;
  animated.push(t=>{orb.scale.setScalar(7+Math.sin(t*2)*.5);});
 }
 if(name==='Train Station'){box(0x8a8f98,0,1.2,14,34,2.4,5,g);}
 if(name==='Fountain Plaza'){cyl(0x9aa0a8,0,1,10,11,2,11,g);
  const jet=cyl(glow(0x7ad6f5,1),0,5.5,10,1.4,8,1.4,g);jet.userData.keep=true;
  animated.push(t=>{jet.scale.y=8+Math.sin(t*3)*1.2;});}
 mergeGroup(g); // static building: ~28 parts -> ~8 material draws
});
// lamps + trees + crates (density)
let lampCount=0,treeCount=0;
const SPOKE_SAMPLES=SPOKES.flatMap(pts=>
 new THREE.CatmullRomCurve3(pts.map(([x,z])=>new THREE.Vector3(x,0,z)))
  .getSpacedPoints(60));
function pathDist(x,z){let m=1e9;
 for(const p of SPOKE_SAMPLES){const d=(p.x-x)**2+(p.z-z)**2;if(d<m)m=d;}
 return Math.sqrt(m);}
function clearSpot(x,z,pad=3){
 if(Math.hypot(x,z)>215)return false;
 if(pad>=0&&(Math.hypot(x-3,z-102)<17||Math.hypot(x-2,z-46)<14||
  Math.hypot(x-118,z+62)<16))return false; // keep viewpoints clear
 if(roadDist(x,z)<11+pad)return false;
 if(pathDist(x,z)<5.5+Math.max(pad,0))return false; // not on dirt paths either
 for(const b of BUILDINGS)if(Math.hypot(x-b[1],z-b[2])<b[3]+pad)return false;
 return true;}
const CAM_SPOTS=[[6,110],[5,62],[132,-59],[0,163],[3,102],[2,46],[118,-62]];
{const bases=[],poles=[],globes=[],caps=[];
 for(let i=0;i<360;i+=12){const p=roadSamples[i],q=roadSamples[(i+1)%360];
  let dx=q.x-p.x,dz=q.z-p.z;const l=Math.hypot(dx,dz)||1;
  const x=p.x-dz/l*8.5,z=p.z+dx/l*8.5,y=groundH(x,z);
  if(CAM_SPOTS.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<13))continue;
  bases.push([x,y+.35,z,.62,.7,.62]);poles.push([x,y+3,z,.3,6,.3]);
  globes.push([x,y+6.35,z,.95,.95,.95]);caps.push([x,y+7.05,z,1.25,.65,1.25]);
  lampCount++;}
 instanced(CYL,mat(0x2c2c30),bases);instanced(CYL,mat(0x2c2c30),poles,true);
 instanced(SPH,glow(0xffc94d,2),globes);instanced(CONE,mat(0x2c2c30),caps);}
const trunkGeo=new THREE.CylinderGeometry(.22,.34,2.6,7);
const leafGeo=new THREE.IcosahedronGeometry(1.45,1);
const trunks=new THREE.InstancedMesh(trunkGeo,mat(0x6b4a2e,.9,0),240);
const leaves=new THREE.InstancedMesh(leafGeo,flatMat(0xffffff,.9),240);
// extra canopy lobes + branches + root flares so trees are not lollipops (4 draws)
const lobe2=new THREE.InstancedMesh(leafGeo,flatMat(0xffffff,.9),240);
const lobe3=new THREE.InstancedMesh(leafGeo,flatMat(0xffffff,.9),240);
const branches=new THREE.InstancedMesh(
 new THREE.CylinderGeometry(.07,.13,1.9,6),mat(0x6b4a2e,.9,0),480);
const roots=new THREE.InstancedMesh(
 new THREE.ConeGeometry(.55,.7,8),mat(0x5a3d26,.95,0),240);
{const m4=new THREE.Matrix4(),col=new THREE.Color(),e=new THREE.Euler(),
  q=new THREE.Quaternion(),v=new THREE.Vector3(),sv=new THREE.Vector3();
 let n=0,guard=0;
 while(n<240&&guard++<6000){const a=rnd()*Math.PI*2,d=30+rnd()*185;
  const x=Math.cos(a)*d,z=Math.sin(a)*d;if(!clearSpot(x,z,1))continue;
  const y=groundH(x,z),s=.8+rnd()*.9,ts=s*(.85+rnd()*.6),th=2.6*ts;
  const hue=.29+rnd()*.09,lit=.27+rnd()*.13,ang=rnd()*Math.PI*2;
  m4.makeScale(s,ts,s);m4.setPosition(x,y+th/2-.15,z);trunks.setMatrixAt(n,m4);
  m4.makeScale(s,s,s);m4.setPosition(x,y+.28*s,z);roots.setMatrixAt(n,m4);
  m4.makeScale(s*(.85+rnd()*.5),s*(.85+rnd()*.65),s*(.85+rnd()*.5));
  m4.setPosition(x,y+th+1.15*s,z);leaves.setMatrixAt(n,m4);
  leaves.setColorAt(n,col.setHSL(hue,.55,lit));
  const ox=Math.cos(ang)*.95*s,oz=Math.sin(ang)*.95*s;
  m4.makeScale(s*.62,s*.58,s*.62);
  m4.setPosition(x+ox,y+th+.72*s,z+oz);lobe2.setMatrixAt(n,m4);
  lobe2.setColorAt(n,col.setHSL(hue+.015,.58,lit+.045));
  m4.makeScale(s*.5,s*.46,s*.5);
  m4.setPosition(x-ox*.8,y+th+1.72*s,z-oz*.8);lobe3.setMatrixAt(n,m4);
  lobe3.setColorAt(n,col.setHSL(hue-.015,.52,lit+.08));
  for(let b=0;b<2;b++){const ba=ang+b*2.4;
   e.set(Math.sin(ba)*.75,0,-Math.cos(ba)*.75);q.setFromEuler(e);
   v.set(x+Math.cos(ba)*.5*s,y+th-.35*s,z+Math.sin(ba)*.5*s);
   sv.set(s,s,s);m4.compose(v,q,sv);branches.setMatrixAt(n*2+b,m4);}
  n++;}
 treeCount=n;trunks.count=leaves.count=lobe2.count=lobe3.count=roots.count=n;
 branches.count=n*2;
 trunks.castShadow=leaves.castShadow=lobe2.castShadow=lobe3.castShadow=true;
 scene.add(trunks,leaves,lobe2,lobe3,branches,roots);}
{const crates=[],barrels=[],balls=[];
 for(let i=0;i<90;i++){const a=rnd()*Math.PI*2,d=25+rnd()*190;
  const x=Math.cos(a)*d,z=Math.sin(a)*d;if(!clearSpot(x,z,0))continue;
  const y=groundH(x,z),yaw=rnd()*Math.PI;
  if(i%3===0)crates.push([x,y+.8,z,1.6,1.6,1.6,yaw,
   [0xe8a06a,0x7ad0e8,0xffd97a][Math.floor(i/3)%3]]);
  else if(i%3===1)barrels.push([x,y+.9,z,1.3,1.8,1.3,yaw]);
  else balls.push([x,y+.55,z,1.1,1.1,1.1,0,
   [0xe86a9e,0xffd34d,0x9e6be8][Math.floor(i/3)%3]]);}
 // crate texture: planks + frame + cross brace, tinted per instance
 const cv=document.createElement('canvas');cv.width=cv.height=128;
 const gg=cv.getContext('2d');gg.fillStyle='#c8a878';gg.fillRect(0,0,128,128);
 gg.strokeStyle='rgba(90,60,30,.55)';gg.lineWidth=3;
 for(let yy=32;yy<128;yy+=32){gg.beginPath();gg.moveTo(0,yy);gg.lineTo(128,yy);gg.stroke();}
 gg.strokeStyle='#7a5230';gg.lineWidth=14;gg.strokeRect(7,7,114,114);
 gg.lineWidth=10;gg.beginPath();gg.moveTo(10,118);gg.lineTo(118,10);gg.stroke();
 const crateTex=new THREE.CanvasTexture(cv);
 crateTex.colorSpace=THREE.SRGBColorSpace;
 instanced(BOX,new THREE.MeshStandardMaterial({map:crateTex,roughness:.85}),
  crates,true);
 instanced(CYL,mat(0x8a5a34,.85,.05),barrels,true);
 instanced(SPH,mat(0xffffff,.5,.2),balls,true);}

// market stalls along road (density)
const STALL_NAMES=['BOLTS','CELLS','PAINT','GEARS','LAMPS','TOYS','PARTS','RIBBONS'];
for(let i=0;i<24;i++){const p=roadSamples[(i*15+7)%360],q=roadSamples[(i*15+8)%360];
 let dx=q.x-p.x,dz=q.z-p.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
 const side=i%2?1:-1,x=p.x-dz*13.5*side,z=p.z+dx*13.5*side,y=groundH(x,z);
 const pal=PALETTES[i%PALETTES.length],g=new THREE.Group();
 g.position.set(x,y,z);g.rotation.y=Math.atan2(dx*side,dz*side);scene.add(g);
 box(0x6b4a2e,0,.05,0,5.1,1.1,3.7,g); // base skirt on the slope
 box(0x8a5a34,0,1.1,0,4.6,2.2,3,g);
 for(const px of[-2.1,2.1])for(const pz of[-1.35,1.75])
  cyl(0x5a3d26,px,1.55,pz,.17,3.1,.17,g); // awning posts, not floating
 for(const px of[-2.1,2.1])box(0x5a3d26,px,3.02,.2,.18,.18,3.9,g).rotation.x=.28;
 box(0x5a3d26,0,2.62,1.95,4.5,.2,.2,g); // awning front beam on the posts
 for(let j=-2;j<=2;j++)box(j%2?pal[0]:pal[2],j*.95,3.1,.4,.95,.22,4.2,g).rotation.x=.28;
 box(pal[1],0,1.35,1.56,4.6,1.1,.14,g); // painted counter front
 box(0xf2e8d5,0,2.28,1.2,4.7,.16,1.1,g); // counter top slab
 for(const q of[-1,1])box(0x8a5a34,q*2.28,1.55,0,.14,3.1,3.1,g); // side panels
 box(0x6b4a2e,0,1.55,-1.52,4.6,3.1,.14,g); // back panel
 for(let j=-2;j<=2;j++) // awning valance hanging at the front edge
  box(j%2?pal[2]:pal[0],j*.95,2.42,2.28,.95,.55,.1,g);
 box(0xc98a4a,-3.1,.55,1.4,1.1,1.1,1.1,g); // goods crates beside the stall
 box(0x8a5a34,-3.1,1.55,1.4,.85,.85,.85,g);
 cyl(0x8a5a34,3.1,.7,1.2,1,1.4,1,g);
 box(glow(0xffc94d,1.6),-1.8,2.6,1.7,.45,.45,.45,g);
 box(glow(0xffc94d,1.6),1.8,2.6,1.7,.45,.45,.45,g);
 for(let j=0;j<4;j++)sph([0xe86a1e,0x39d6e8,0xf2b81e,0xe86a9e][j],-1.5+j,2.45,1.2,.62,.62,.62,g);
 cyl(0x5a3d26,-1.4,3.55,1.2,.13,1.3,.13,g); // sign posts
 cyl(0x5a3d26,1.4,3.55,1.2,.13,1.3,.13,g);
 const sg=sign(STALL_NAMES[i%8],0,4.1,1.2,'#ffd34d',256);
 sg.rotation.y=Math.PI;g.add(sg);scene.remove(sg);
 mergeGroup(g);colliders.push({x,z,r:3});}


// centre plaza density: flower beds, benches, banners
{ // flower beds, fully instanced (5 draw calls for all beds)
 const beds=[];
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,d=18+(i%3)*14;
  const x=Math.cos(a)*d,z=20+Math.sin(a)*d;
  if(clearSpot(x,z,0))beds.push([x,groundH(x,z),z]);}
 const mk=(geo,material,count)=>{const m=new THREE.InstancedMesh(geo,material,count);
  m.castShadow=false;m.receiveShadow=true;scene.add(m);return m;};
 const soil=mk(new THREE.CylinderGeometry(.5,.5,1,14),mat(0x4a3421,.95,0),beds.length);
 const rim=mk(new THREE.CylinderGeometry(.5,.5,1,14),mat(0x8a5a34,.9,0),beds.length);
 const mound=mk(new THREE.IcosahedronGeometry(.5,1),flatMat(0x3f7a3a),beds.length*4);
 const stem=mk(new THREE.CylinderGeometry(.5,.5,1,5),mat(0x2f6b34,.9,0),beds.length*6);
 const head=mk(new THREE.IcosahedronGeometry(.5,0),flatMat(0xffffff,.8),beds.length*6);
 const m4=new THREE.Matrix4(),col=new THREE.Color();
 const hcols=[0xe86a9e,0xffd34d,0x9e6be8,0xe86a1e];
 beds.forEach(([x,y,z],bi)=>{
  m4.makeScale(3.4,.65,3.4);m4.setPosition(x,y+.3,z);soil.setMatrixAt(bi,m4);
  m4.makeScale(3.55,.22,3.55);m4.setPosition(x,y+.62,z);rim.setMatrixAt(bi,m4);
  for(let j=0;j<4;j++){m4.makeScale(1.5,.62,1.5);
   m4.setPosition(x+Math.cos(j*1.7+.5)*.85,y+.82,z+Math.sin(j*1.7+.5)*.85);
   mound.setMatrixAt(bi*4+j,m4);}
  for(let j=0;j<6;j++){const fx=x+Math.cos(j*2.4)*1.15,fz=z+Math.sin(j*2.4)*1.15;
   m4.makeScale(.14,.7,.14);m4.setPosition(fx,y+1.05,fz);stem.setMatrixAt(bi*6+j,m4);
   m4.makeScale(.42,.42,.42);m4.setPosition(fx,y+1.48,fz);head.setMatrixAt(bi*6+j,m4);
   head.setColorAt(bi*6+j,col.setHex(hcols[j%4]));}});}
{const seats=[],benchBases=[];
 for(let i=0;i<20;i++){const p=roadSamples[(i*18+3)%360];
  const x=p.x*1.14,z=p.z*1.14,y=groundH(x,z),yaw=Math.atan2(p.x,p.z);
  seats.push([x,y+.75,z,3.4,.28,1.1,yaw]);
  benchBases.push([x,y+.35,z,3,.7,.9,yaw]);}
 instanced(BOX,mat(0x8a5a34,.85,.05),seats,true);
 instanced(BOX,mat(0x6b4a2e,.9,0),benchBases);}
{const bpoles=[],bulbs=[];
 for(let i=0;i<16;i++){const p=roadSamples[(i*22+11)%360],
   q=roadSamples[(i*22+12)%360];
  let dx=q.x-p.x,dz=q.z-p.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  const ax=p.x-dz*9.5,az=p.z+dx*9.5,bx=p.x+dz*9.5,bz=p.z-dx*9.5;
  if(CAM_SPOTS.some(([cx,cz])=>Math.hypot(ax-cx,az-cz)<11||
   Math.hypot(bx-cx,bz-cz)<11))continue;
  const y1=groundH(ax,az),y2=groundH(bx,bz);
  bpoles.push([ax,y1+4.5,az,.32,9,.32],[bx,y2+4.5,bz,.32,9,.32]);
  for(let j=0;j<7;j++){const t=j/6;
   bulbs.push([ax+(bx-ax)*t,(y1+9)*(1-t)+(y2+9)*t-Math.sin(t*Math.PI)*1.6,
    az+(bz-az)*t,.5,.5,.5,0,[0xffc94d,0xe86a9e,0x39d6e8][j%3]]);}}
 instanced(CYL,mat(0x2c2c30),bpoles,true);
 instanced(SPH,new THREE.MeshBasicMaterial({color:0xffffff}),bulbs);}

// instanced ground density: bushes, grass tufts, stones (3 draw calls total)
function scatter(geo,material,count,minS,maxS,yScale,cast,hue,sat,lit){
 const inst=new THREE.InstancedMesh(geo,material,count);
 const m4=new THREE.Matrix4(),col=new THREE.Color(),e=new THREE.Euler(),q=new THREE.Quaternion(),v=new THREE.Vector3(),sv=new THREE.Vector3();
 let n=0,guard=0;
 while(n<count&&guard++<count*14){
  const a=rnd()*Math.PI*2,d=14+Math.pow(rnd(),.72)*198;
  const x=Math.cos(a)*d,z=Math.sin(a)*d;
  if(!clearSpot(x,z,-4))continue;
  const s=minS+rnd()*(maxS-minS);
  e.set(0,rnd()*Math.PI*2,0);q.setFromEuler(e);
  v.set(x,groundH(x,z)+s*yScale*.42,z);sv.set(s,s*yScale,s);
  m4.compose(v,q,sv);inst.setMatrixAt(n,m4);
  inst.setColorAt(n,col.setHSL(hue+rnd()*.07,sat,lit+rnd()*.13));
  n++;}
 inst.count=n;inst.castShadow=cast;inst.receiveShadow=true;scene.add(inst);return n;}
// bush geometry: jittered, flattened base so it reads as foliage, not a rock
const bushGeo=new THREE.IcosahedronGeometry(1,1);
{const p=bushGeo.attributes.position;let s=999;
 const r=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 for(let i=0;i<p.count;i++){const j=.9+r()*.2;
  p.setXYZ(i,p.getX(i)*j,Math.max(p.getY(i)*j,-.42),p.getZ(i)*j);}
 bushGeo.computeVertexNormals();}
const bushCount=scatter(bushGeo,flatMat(0xffffff),420,.5,1.05,.72,true,.31,.52,.23);
// grass tufts are cones (spiky), stones stay grey lumps: different silhouettes
const tuftCount=scatter(new THREE.ConeGeometry(.45,.85,7),flatMat(0xffffff,.95),700,.45,.9,.8,false,.29,.58,.27);
const stoneCount=scatter(new THREE.IcosahedronGeometry(.55,0),flatMat(0xffffff,.9),140,.35,.95,.62,false,.08,.08,.42);
// tall grass blades + worn dirt patches: fill the wide empty foreground (2 draws)
{const blade=new THREE.InstancedMesh(new THREE.ConeGeometry(.07,.85,5),flatMat(0xffffff,.95),1700);
 const m4=new THREE.Matrix4(),col=new THREE.Color(),e=new THREE.Euler(),
  q=new THREE.Quaternion(),v=new THREE.Vector3(),sv=new THREE.Vector3();
 let n=0,guard=0;
 while(n<1700&&guard++<24000){const a=rnd()*Math.PI*2,d=12+Math.pow(rnd(),.7)*200;
  const x=Math.cos(a)*d,z=Math.sin(a)*d;if(!clearSpot(x,z,-4))continue;
  const s=.55+rnd()*.7;
  e.set((rnd()-.5)*.45,rnd()*Math.PI*2,(rnd()-.5)*.45);q.setFromEuler(e);
  v.set(x,groundH(x,z)+.36*s,z);sv.set(s,s,s);m4.compose(v,q,sv);
  blade.setMatrixAt(n,m4);
  blade.setColorAt(n,col.setHSL(.25+rnd()*.08,.55,.26+rnd()*.14));n++;}
 blade.count=n;blade.receiveShadow=true;scene.add(blade);}
{const patchGeo=new THREE.CircleGeometry(1,18);
 {const p=patchGeo.attributes.position;let s=4242; // irregular worn edge, not an ellipse
  const r=()=>{s=(s*16807)%2147483647;return s/2147483647;};
  for(let i=1;i<p.count;i++){const j=.62+r()*.55;
   p.setXY(i,p.getX(i)*j,p.getY(i)*j);}}
 patchGeo.rotateX(-Math.PI/2);
 const patchMat=flatMat(0xffffff,.98);patchMat.transparent=true;patchMat.opacity=.5;
 patchMat.polygonOffset=true;
 patchMat.polygonOffsetFactor=-2;
 const patch=new THREE.InstancedMesh(patchGeo,patchMat,240);
 const m4=new THREE.Matrix4(),col=new THREE.Color(),e=new THREE.Euler(),
  q=new THREE.Quaternion(),v=new THREE.Vector3(),sv=new THREE.Vector3();
 let n=0,guard=0;
 while(n<240&&guard++<6000){const a=rnd()*Math.PI*2,d=14+Math.pow(rnd(),.72)*196;
  const x=Math.cos(a)*d,z=Math.sin(a)*d;if(!clearSpot(x,z,-2))continue;
  const s=1.1+rnd()*2.1;
  e.set(0,rnd()*Math.PI*2,0);q.setFromEuler(e);
  v.set(x,groundH(x,z)+.07,z);sv.set(s,1,s*(.55+rnd()*.5));m4.compose(v,q,sv);
  patch.setMatrixAt(n,m4);
  patch.setColorAt(n,col.setHSL(.13+rnd()*.1,.3+rnd()*.18,.24+rnd()*.1));n++;}
 patch.count=n;patch.receiveShadow=true;scene.add(patch);}
// instanced flower dots across the grass (1 draw call)
{const inst=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.17,0),flatMat(0xffffff,.8),360);
 const m4=new THREE.Matrix4(),col=new THREE.Color();
 const cols=[0xe86a9e,0xffd34d,0xffffff,0x9e6be8,0xe86a1e,0x7ad6f5];
 let n=0,guard=0;
 while(n<360&&guard++<6000){const a=rnd()*Math.PI*2,d=14+Math.pow(rnd(),.72)*198;
  const x=Math.cos(a)*d,z=Math.sin(a)*d;if(!clearSpot(x,z,-4))continue;
  const s=.8+rnd()*.9;m4.makeScale(s,s,s);
  m4.setPosition(x,groundH(x,z)+.34,z);inst.setMatrixAt(n,m4);
  inst.setColorAt(n,col.setHex(cols[n%6]));n++;}
 inst.count=n;scene.add(inst);}
// pine trees: second tree family, instanced
const pineTrunks=new THREE.InstancedMesh(trunkGeo,mat(0x5a3d26,.9,0),90);
const pines=new THREE.InstancedMesh(new THREE.ConeGeometry(1.45,3.4,8),flatMat(0xffffff),90);
const pineTops=new THREE.InstancedMesh(new THREE.ConeGeometry(.95,2.6,8),flatMat(0xffffff),90);
let pineCount=0;
{const m4=new THREE.Matrix4(),col=new THREE.Color();let n=0,guard=0;
 while(n<90&&guard++<4000){const a=rnd()*Math.PI*2,d=35+rnd()*178;
  const x=Math.cos(a)*d,z=Math.sin(a)*d;if(!clearSpot(x,z,1))continue;
  const y=groundH(x,z),s=.6+rnd()*.55;
  m4.makeScale(s,s*1.1,s);m4.setPosition(x,y+1.35*s,z);pineTrunks.setMatrixAt(n,m4);
  m4.makeScale(s,s,s);m4.setPosition(x,y+4.1*s,z);pines.setMatrixAt(n,m4);
  m4.makeScale(s,s,s);m4.setPosition(x,y+6.2*s,z);pineTops.setMatrixAt(n,m4);
  col.setHSL(.36+rnd()*.05,.52,.18+rnd()*.12);
  pines.setColorAt(n,col);pineTops.setColorAt(n,col);n++;}
 pineCount=n;pineTrunks.count=n;pines.count=n;pineTops.count=n;
 pineTrunks.castShadow=pines.castShadow=pineTops.castShadow=true;
 scene.add(pineTrunks,pines,pineTops);}
// centre density: gear ring + orb lamps around Fountain Plaza
const gearGeo=new THREE.TorusGeometry(1.55,.4,8,20);
for(let i=0;i<10;i++){const a=i/10*Math.PI*2,x=Math.cos(a)*17,z=20+Math.sin(a)*17;
 const y=groundH(x,z),gc=[0xc95a1e,0xf2b81e,0x2a9db8][i%3];
 cyl(0x6b6f78,x,y+.35,z,1.7,.7,1.7); // stone base
 cyl(0x3a3f55,x,y+2.4,z,.5,4.8,.5); // thick pole into the hub
 const gear=new THREE.Group();gear.position.set(x,y+5.6,z);gear.rotation.y=-a;
 scene.add(gear);
 mesh(gearGeo,mat(gc,.45,.7),0,0,0,1,1,1,gear);
 for(let j=0;j<8;j++){const ta=j/8*Math.PI*2; // gear teeth, not a donut
  const tooth=box(gc,Math.cos(ta)*1.95,Math.sin(ta)*1.95,0,.62,.85,.62,gear);
  tooth.rotation.z=ta-Math.PI/2;}
 const hub=cyl(0x2c2c30,0,0,0,.95,.8,.95,gear);hub.rotation.x=Math.PI/2;
 for(let j=0;j<4;j++){const ta=j/4*Math.PI*2+.4; // spokes
  const sp=box(gc,Math.cos(ta)*.78,Math.sin(ta)*.78,0,.34,1.5,.4,gear);
  sp.rotation.z=ta-Math.PI/2;}
 mergeGroup(gear);
 animated.push(t=>{gear.rotation.set(0,-a,0);gear.rotateZ(t*.35+i);});
 colliders.push({x,z,r:1.1});}
for(let i=0;i<12;i++){const a=i/12*Math.PI*2+.26,x=Math.cos(a)*21.5,z=20+Math.sin(a)*21.5;
 const y=groundH(x,z);
 cyl(0x2c2c30,x,y+1.5,z,.26,3,.26);
 sph(glow(0xffc94d,2),x,y+3.3,z,.85,.85,.85);}

// ---- district landmarks: each place reads at a glance ----
function landmark(x,z,build,passThrough=false){
 const g=new THREE.Group();
 g.position.set(x,groundH(x,z),z);g.rotation.y=Math.atan2(-x,-z);
 scene.add(g);build(g);mergeGroup(g);
 if(!passThrough)colliders.push({x,z,r:3.2}); // arches stay walk-through
 return g;}
landmark(-98,-114,g=>{ // torii gate, Samurai Shrine
 for(const q of[-1,1]){cyl(0xb01e28,q*4.2,4.6,0,.85,9.2,.85,g);
  cyl(0x2c2c30,q*4.2,.5,0,1.3,1,1.3,g);}
 box(0xb01e28,0,9.6,0,13.5,1,1.3,g);
 box(0x8e1620,0,10.35,0,14.6,.55,1.7,g);
 box(0xb01e28,0,7.6,0,10.5,.75,1,g);
 box(0xf2b81e,0,8.6,0,.9,1.5,.5,g);
 for(const q of[-1,1])sph(glow(0xffc94d,1.8),q*4.2,6.7,.8,.5,.62,.5,g);},true);
landmark(73,73,g=>{ // market arch, Robot Market
 for(const q of[-1,1]){box(0x1753c9,q*5,4.4,0,1.3,8.8,1.3,g);
  box(0xf2b81e,q*5,8.2,0,1.7,1,1.7,g);
  sph(glow(0xffc94d,1.9),q*5,9.3,0,.6,.6,.6,g);}
 box(0xda1f28,0,9.2,0,12.6,1.5,1.5,g);
 for(let j=0;j<7;j++)sph(glow([0xffc94d,0xe86a9e,0x39d6e8][j%3],1.8),
  -4.8+j*1.6,8.15-Math.sin(j/6*Math.PI)*.7,.9,.4,.4,.4,g);},true);
landmark(152,25,g=>{ // dock crane, Sky Dock
 for(const qx of[-1,1])for(const qz of[-1,1])
  box(0xf2b81e,qx*1.8,7,qz*1.8,.55,14,.55,g);
 for(let j=0;j<4;j++)box(0xe86a1e,0,2.5+j*3.6,0,4.2,.4,4.2,g);
 box(0x3a3f55,0,14.6,0,4.6,1.4,4.6,g);
 box(0xf2b81e,5.5,15.6,0,15,.8,.8,g).rotation.z=.16; // jib
 box(0x3a3f55,-3.4,15.2,0,3,2,3,g); // counterweight cab
 cyl(0x2c2c30,11.8,11,0,.09,8.6,.09,g); // cable
 box(0xc95a1e,11.8,6.2,0,2.6,2.6,2.6,g); // hanging crate
 sph(glow(0xff2a1e,2.2),0,15.9,0,.45,.45,.45,g);});
landmark(140,-66,g=>{ // cannon, Cannon Wall
 box(0x6b6f78,0,.6,0,7,1.2,7,g);
 for(const q of[-1,1]){
  cyl(0x5a3d26,q*2.1,1.7,-.6,3.2,.6,3.2,g).rotation.z=Math.PI/2;
  cyl(0xf2b81e,q*2.1,1.7,-.6,.9,.7,.9,g).rotation.z=Math.PI/2;}
 const barrel=cyl(0x2c2c30,0,3.6,.6,1.7,8.5,1.7,g);
 barrel.rotation.x=Math.PI/2-.42;
 const muzzle=cyl(0x8e1620,0,5.35,4.15,2.15,1.5,2.15,g);
 muzzle.rotation.x=Math.PI/2-.42;
 sph(0x1c1e26,-3.4,.85,2.6,1.7,1.7,1.7,g); // cannonballs
 sph(0x1c1e26,-3.4,.85,4.2,1.7,1.7,1.7,g);
 sph(0x1c1e26,-3.4,2.2,3.4,1.7,1.7,1.7,g);});
landmark(-35,94,g=>{ // great drum, Drum Stage
 for(const q of[-1,1])box(0x5a3d26,q*2.6,1.4,0,.6,2.8,2.6,g);
 const drum=cyl(0xb01e28,0,4.1,0,6.4,2.6,6.4,g);drum.rotation.x=Math.PI/2;
 const face=cyl(0xf2e8d5,0,4.1,1.36,5.6,.18,5.6,g);face.rotation.x=Math.PI/2;
 sph(0xf2b81e,0,4.1,1.55,.8,.8,.4,g);
 for(const q of[-1,1]){
  const stick=cyl(0xd8b98a,q*3.4,5.6,1.8,.16,4.2,.16,g);
  stick.rotation.z=q*.8;sph(0xe86a9e,q*4.9,7.2,1.8,.55,.55,.55,g);}});
landmark(-49,-152,g=>{ // observatory dish
 cyl(0x6b6f78,0,2.2,0,4.6,4.4,4.6,g);
 cyl(0x3a3f55,0,6,0,1.4,4,1.4,g);
 const dish=cone(0xf2f4f7,0,9.6,1.2,10.5,3.4,10.5,g);
 dish.rotation.x=Math.PI-.62;
 cyl(0x2c2c30,0,10.6,3.4,.18,4.6,.18,g).rotation.x=1.05;
 sph(glow(0x39d6e8,2.2),0,11.9,5,.55,.55,.55,g);});
landmark(-140,-33,g=>{ // iron flowers, Iron Garden
 for(let j=0;j<7;j++){const fx=(j%4-1.5)*3.4,fz=(Math.floor(j/4)-.5)*4.4,
   fh=3.4+(j%3)*1.3;
  cyl(0x3a3f55,fx,fh/2,fz,.16,fh,.16,g);
  for(let p=0;p<6;p++){const a=p/6*Math.PI*2;
   sph([0xe86a9e,0xf2b81e,0x9e6be8][j%3],
    fx+Math.cos(a)*.95,fh+.35,fz+Math.sin(a)*.95,.85,.4,.85,g);}
  sph(glow(0xffd34d,1.6),fx,fh+.55,fz,.55,.55,.55,g);}});
landmark(58,152,g=>{ // battery stacks, Battery Bank
 for(let j=0;j<6;j++){const bx=(j%3-1)*3.6,bz=(Math.floor(j/3)-.5)*3.8;
  cyl(0x1753c9,bx,1.9,bz,2.5,3.8,2.5,g);
  cyl(0xf2b81e,bx,4.05,bz,1.1,.5,1.1,g);
  box(glow(0x39d6e8,1.7),bx,2.2,bz+1.28,1.5,.5,.1,g);
  box(glow(0x39d6e8,1.7),bx,1.3,bz+1.28,1.5,.5,.1,g);}});
landmark(-15,-71,g=>{ // great gear arch, Gear Museum
 for(const q of[-1,1])box(0x6b6f78,q*5.4,2.4,0,2.2,4.8,2.2,g);
 const gear=new THREE.Group();gear.position.set(0,8.6,0);g.add(gear);
 mesh(new THREE.TorusGeometry(4.6,1,10,28),mat(0xc95a1e,.45,.7),0,0,0,1,1,1,gear);
 for(let j=0;j<10;j++){const a=j/10*Math.PI*2;
  const tooth=box(0xc95a1e,Math.cos(a)*5.7,Math.sin(a)*5.7,0,1.5,1.9,1.5,gear);
  tooth.rotation.z=a-Math.PI/2;}
 const hub=cyl(0x2c2c30,0,0,0,2.2,1.6,2.2,gear);hub.rotation.x=Math.PI/2;
 mergeGroup(gear);
 animated.push(t=>{gear.rotation.z=t*.22;});},true);
landmark(-66,124,g=>{ // paint cans, Paint Shop
 const cols=[0xe86a1e,0x2a9db8,0xe86a9e,0xf2b81e,0x7ac74f,0x9e6be8];
 for(let j=0;j<6;j++){const bx=(j%3-1)*3.8,bz=(Math.floor(j/3)-.5)*4;
  cyl(0xb8bcc4,bx,1.5,bz,2.7,3,2.7,g);
  cyl(cols[j],bx,3.12,bz,2.45,.3,2.45,g);
  box(cols[j],bx,1.7,bz+1.38,1.9,1.5,.12,g);}
 const brush=cyl(0x8a5a34,5.6,3.4,0,.3,6.4,.3,g);brush.rotation.z=.5;
 box(0xe86a1e,7.15,.8,0,1.5,2.2,.7,g);});
landmark(-74,-74,g=>{ // arena ring
 cyl(0xd8c49c,0,.35,0,15,.7,15,g);
 const ring=mesh(new THREE.TorusGeometry(6.6,.42,8,36),
  mat(0xda1f28,.6,.2),0,.85,0,1,1,1,g);
 ring.rotation.x=Math.PI/2;
 for(let j=0;j<8;j++){const a=j/8*Math.PI*2;
  cyl(0x2c2c30,Math.cos(a)*7.6,2.6,Math.sin(a)*7.6,.24,5.2,.24,g);
  sph(glow(0xffc94d,1.8),Math.cos(a)*7.6,5.5,Math.sin(a)*7.6,.48,.48,.48,g);}});
landmark(-124,50,g=>{ // workbenches + anvil, Workshop Hills
 for(const q of[-1,1]){box(0x8a5a34,q*4,1.5,0,5.6,.5,2.6,g);
  for(const lx of[-2.4,2.4])box(0x5a3d26,q*4+lx,.65,0,.45,1.3,2.2,g);
  box(0x3a3f55,q*4,2.15,0,1.7,.8,1.1,g);
  cone(0x3a3f55,q*4+1.5,2.15,0,.8,1.6,.8,g).rotation.z=-Math.PI/2;}
 sph(glow(0xffc94d,1.9),0,4.6,0,.6,.6,.6,g);
 cyl(0x2c2c30,0,2.3,0,.22,4.6,.22,g);});
// festival ground: stage, light ring, banners (finale set dressing)
{const g=new THREE.Group();g.position.set(0,groundH(0,-60),-60);scene.add(g);
 box(0x8a5a34,0,.8,0,20,1.6,13,g); // stage deck
 box(0xda1f28,0,1.75,0,20.6,.3,13.6,g); // red carpet trim
 for(const qx of[-1,1])for(const qz of[-1,1])
  cyl(0x2c2c30,qx*9.4,5.4,qz*5.9,.32,10.8,.32,g);
 box(0x1753c9,0,11.2,0,20.6,1.1,13.6,g); // canopy roof
 for(let j=0;j<9;j++)sph(glow([0xffc94d,0xe86a9e,0x39d6e8][j%3],1.9),
  -8.8+j*2.2,10.35,6.9,.42,.42,.42,g);
 for(const q of[-1,1]){box(0x2c2c30,q*7.6,3.4,-4.6,3.4,6.8,1.8,g); // speakers
  cyl(0x3a3f55,q*7.6,4.6,-3.62,2.2,.3,2.2,g).rotation.x=Math.PI/2;
  cyl(0x3a3f55,q*7.6,2.2,-3.62,1.5,.3,1.5,g).rotation.x=Math.PI/2;}
 mergeGroup(g);
 const poles=[],bulbs=[];
 for(let i=0;i<14;i++){const a=i/14*Math.PI*2;
  const x=Math.cos(a)*30,z=-60+Math.sin(a)*30,y=groundH(x,z);
  poles.push([x,y+4.2,z,.3,8.4,.3]);
  const a2=(i+1)/14*Math.PI*2,x2=Math.cos(a2)*30,z2=-60+Math.sin(a2)*30,
   y2=groundH(x2,z2);
  for(let j=0;j<6;j++){const t=j/6;
   bulbs.push([x+(x2-x)*t,(y+8.4)*(1-t)+(y2+8.4)*t-Math.sin(t*Math.PI)*1.8,
    z+(z2-z)*t,.46,.46,.46,0,[0xffc94d,0xe86a9e,0x39d6e8,0x9e6be8][j%4]]);}}
 instanced(CYL,mat(0x2c2c30),poles,true);
 instanced(SPH,new THREE.MeshBasicMaterial({color:0xffffff}),bulbs);}
// fireworks for the Festival of Light (stage 8), 6 cycling bursts
const fireworks=[];
for(let b=0;b<6;b++){
 const N=90,pos=new Float32Array(N*3),vel=[];
 for(let i=0;i<N;i++){const th=Math.random()*Math.PI*2,
   ph=Math.acos(2*Math.random()-1),sp=13+Math.random()*13;
  vel.push([Math.sin(ph)*Math.cos(th)*sp,Math.cos(ph)*sp,
   Math.sin(ph)*Math.sin(th)*sp]);}
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const pts=new THREE.Points(geo,new THREE.PointsMaterial({
  color:[0xffd34d,0xe86a9e,0x39d6e8,0x9e6be8,0xe86a1e,0x7af2ff][b],
  size:1.15,transparent:true,opacity:0,depthWrite:false}));
 pts.frustumCulled=false;pts.visible=false;scene.add(pts);
 fireworks.push({pts,pos,vel,phase:b/6});}
// plaza paving disc following terrain + spawn welcome arch
{const pos=[],idx=[],uv=[];
 for(let ring=0;ring<=4;ring++){const r=ring*6.5;
  for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;
   const x=Math.cos(a)*r,z=20+Math.sin(a)*r;
   pos.push(x,groundH(x,z)+.09,z);uv.push(x/9,z/9);
   if(ring<4&&i<48){const b=ring*49+i;
    idx.push(b,b+49,b+1,b+1,b+49,b+50);}}}
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();
 const cv=document.createElement('canvas');cv.width=cv.height=256;
 const gg=cv.getContext('2d');gg.fillStyle='#b8bcc4';gg.fillRect(0,0,256,256);
 gg.strokeStyle='rgba(70,76,92,.6)';gg.lineWidth=4;
 for(let i=0;i<=256;i+=64){gg.beginPath();gg.moveTo(i,0);gg.lineTo(i,256);gg.stroke();
  gg.beginPath();gg.moveTo(0,i);gg.lineTo(256,i);gg.stroke();}
 gg.fillStyle='rgba(90,96,112,.35)';
 for(let i=0;i<500;i++)gg.fillRect(Math.random()*256,Math.random()*256,3,3);
 const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 const plaza=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tex,
  roughness:.9,polygonOffset:true,polygonOffsetFactor:-1}));
 plaza.receiveShadow=true;plaza.frustumCulled=false;scene.add(plaza);}
landmark(0,168,g=>{ // welcome arch at the spawn path
 for(const q of[-1,1]){box(0x1753c9,q*5.2,4.2,0,1.2,8.4,1.2,g);
  sph(glow(0xffc94d,1.9),q*5.2,8.9,0,.6,.6,.6,g);}
 box(0xe86a1e,0,8.6,0,12.4,1.4,1.4,g);
 for(let j=0;j<7;j++)sph(glow([0xffc94d,0xe86a9e,0x39d6e8][j%3],1.8),
  -4.8+j*1.6,7.7-Math.sin(j/6*Math.PI)*.6,.85,.4,.4,.4,g);},true);
sign('RUST ISLAND',0,groundH(0,168)+8.6,169.2,'#ffd34d',512); // faces spawn
// dusk fireflies drifting over the grass (1 draw)
{const N=240,pos=new Float32Array(N*3),base=[];
 for(let i=0;i<N;i++){const a=rnd()*Math.PI*2,d=15+Math.pow(rnd(),.7)*195;
  const x=Math.cos(a)*d,z=Math.sin(a)*d;
  base.push([x,groundH(x,z)+1+rnd()*2.6,z,rnd()*9]);}
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const flies=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffe89a,
  size:.55,transparent:true,opacity:.85,depthWrite:false}));
 flies.frustumCulled=false;scene.add(flies);
 animated.push(t=>{for(let i=0;i<N;i++){const b=base[i];
   pos[i*3]=b[0]+Math.sin(t*.5+b[3])*2.2;
   pos[i*3+1]=b[1]+Math.sin(t*.9+b[3]*2)*.7;
   pos[i*3+2]=b[2]+Math.cos(t*.42+b[3])*2.2;}
  geo.attributes.position.needsUpdate=true;
  flies.material.opacity=.6+Math.sin(t*1.7)*.3;});}
// dusk birds circling the island (merged bodies, flapping wing groups)
for(let i=0;i<9;i++){
 const g=new THREE.Group();scene.add(g);
 sph(0x2c2c30,0,0,0,.55,.45,1.15,g);
 cone(0xf2b81e,0,.05,.75,.28,.55,.28,g).rotation.x=Math.PI/2;
 const wings=[];
 for(const q of[-1,1]){const w=new THREE.Group();g.add(w);
  const wing=box(0x3a3f55,q*1.05,0,0,2.1,.09,.75,w);
  wing.rotation.y=q*.25;wings.push([w,q]);}
 mergeGroup(g); // body merged, wing groups kept as children
 const rad=120+i*22,phase=i*1.35,height=52+(i%4)*9,speed=.035+(i%3)*.008;
 animated.push(t=>{const a=phase+t*speed;
  g.position.set(Math.cos(a)*rad,height+Math.sin(t*.8+i)*2.4,Math.sin(a)*rad);
  g.rotation.y=-a;
  for(const[w,q]of wings)w.rotation.z=q*Math.sin(t*7+i*2)*.55;});}
// ---- robots: every one different ----
function robot(kind,pal,scale=1){
 const g=new THREE.Group();const [a,b,c]=pal;
 const eyeM=glow(0x7af2ff,2.2);
 if(kind==='volt'){
  sph(0xf2f4f7,0,1.62,0,.78,.72,.72,g);
  box(0xe86a1e,0,1.92,-.02,.2,.14,.66,g); // head stripe, reads from behind
  cyl(0x2a9db8,-.4,1.62,0,.3,.16,.3,g).rotation.z=Math.PI/2; // ear discs
  cyl(0x2a9db8,.4,1.62,0,.3,.16,.3,g).rotation.z=Math.PI/2;
  sph(eyeM,-.14,1.66,.34,.17,.2,.08,g);sph(eyeM,.14,1.66,.34,.17,.2,.08,g);
  box(0x3a3f55,0,1.44,.34,.3,.09,.06,g); // mouth grille
  cyl(0xe86a1e,0,2.12,0,.07,.28,.07,g);sph(glow(0xffc94d,2),0,2.32,0,.19,.19,.19,g);
  const scarf=mesh(new THREE.TorusGeometry(.3,.11,8,20),mat(0xda1f28,.8,.05),0,1.34,0,1,1,1,g);
  scarf.rotation.x=Math.PI/2;
  box(0xe86a1e,0,1.02,0,.62,.62,.5,g);box(glow(0xffd34d,1.6),0,1.06,.27,.26,.26,.06,g);
  box(0x1753c9,0,.82,.27,.4,.12,.05,g); // belt stripe
  // battery backpack: the back view is what the player sees most
  box(0x2c2c30,0,1.08,-.38,.54,.78,.26,g);
  box(0x1753c9,0,1.08,-.53,.42,.62,.05,g);
  for(let i=0;i<3;i++)box(glow(0x39d6e8,1.9),0,.9+i*.19,-.57,.3,.1,.04,g);
  cyl(0xf2b81e,-.16,1.56,-.38,.12,.18,.12,g);cyl(0xf2b81e,.16,1.56,-.38,.12,.18,.12,g);
  for(const q of[-1,1]){
   sph(0x1753c9,.46*q,1.3,0,.34,.3,.34,g); // shoulder pads
   box(0x2a9db8,.46*q,1.0,0,.22,.5,.26,g);
   sph(0xf2f4f7,.46*q,.68,0,.24,.22,.24,g); // hands
   box(0x3a3f55,.17*q,.48,0,.26,.55,.3,g);
   box(0xf2b81e,.17*q,.56,.17,.24,.2,.07,g); // knee pads
   box(0xe86a1e,.17*q,.08,.06,.32,.16,.46,g);
   box(0x2c2c30,.17*q,.02,.06,.34,.06,.48,g);}
 }else if(kind==='gundam'){
  box(a,0,2.5,0,1.15,.9,.68,g);box(c,0,2.68,.36,.68,.36,.1,g);
  box(0x1c1e26,0,1.95,0,.66,.45,.5,g);box(a,0,1.62,0,.92,.45,.6,g);
  box(b,0,1.38,.38,.86,.5,.1,g);
  for(const q of[-1,1]){
   box(a,1.02*q,2.86,0,.8,.68,.86,g);box(b,1.02*q,3.26,0,.72,.16,.78,g);
   box(c,1.02*q,2.86,.45,.48,.3,.07,g);
   box(a,1.08*q,2.15,0,.44,.68,.5,g);box(a,1.12*q,1.38,0,.54,.8,.6,g);
   box(c,1.12*q,1.5,.33,.36,.42,.07,g);box(0x1c1e26,1.12*q,.85,0,.32,.3,.36,g);
   box(a,.36*q,1.02,0,.54,.85,.6,g);box(0xf2b81e,.36*q,.66,.34,.42,.32,.12,g);
   box(a,.38*q,.4,0,.6,.72,.66,g);box(b,.38*q,.07,.24,.52,.15,.9,g);
   const wing=box(b,1.3*q,2.4,-.85,.14,2.6,.95,g);wing.rotation.set(.12,.3*q,-.18*q);
   const trim=box(a,1.38*q,2.45,-.9,.08,2.1,.7,g);trim.rotation.set(.12,.3*q,-.18*q);
   box(0xf2b81e,.26*q,3.95,.18,.06,.72,.11,g).rotation.z=-.5*q;
   box(glow(0xffd34d,2.2),.18*q,3.42,.32,.12,.07,.04,g);
  }
  box(a,0,3.4,0,.56,.58,.58,g);box(0x1c1e26,0,3.32,.3,.4,.36,.08,g);
  box(c,0,3.16,.34,.18,.18,.1,g);box(c,0,3.82,.14,.14,.3,.36,g);
  box(0xd6e2ef,1.12,.1,.55,.06,1.9,.22,g).rotation.x=.5;
 }else if(kind==='samurai'){
  box(a,0,2.1,0,1.15,.85,.68,g);box(0xf2b81e,0,2.2,.37,.3,.3,.07,g).rotation.z=Math.PI/4;
  box(0x1c1e26,0,1.58,0,.82,.26,.62,g);
  for(let i=0;i<3;i++){const w=.98+i*.22,y=1.36-i*.27;
   box(i%2?0x1c1e26:a,0,y,.16+i*.08,w,.26,.1,g).rotation.x=.35;
   box(i%2?a:0x1c1e26,0,y,-.16-i*.08,w,.26,.1,g).rotation.x=-.35;}
  for(const q of[-1,1]){
   for(let i=0;i<3;i++)box(i%2?0x1c1e26:a,(.92+i*.11)*q,2.42-i*.3,0,.84+i*.16,.27,.95,g).rotation.z=.22*q;
   box(0x1c1e26,1.05*q,1.65,.08,.42,.66,.48,g);
   box(a,.96*q,1.18,.28,.48,.54,.54,g);
   box(0x23283e,.42*q,.68,0,.66,.98,.72,g);
   box(0x1c1e26,.44*q,.14,.12,.54,.28,.8,g);
  }
  box(0x1c1e26,0,2.92,0,.58,.55,.58,g);
  box(eyeM,-.15,2.98,.3,.12,.07,.04,g);box(eyeM,.15,2.98,.3,.12,.07,.04,g);
  cyl(a,0,3.28,0,.95,.36,.95,g);
  const cres=mesh(new THREE.TorusGeometry(.55,.07,10,32,Math.PI*1.25),mat(0xf2b81e,.22,.92),0,3.78,.18,1,1,1,g);
  cres.rotation.z=Math.PI*.87;
  box(0xe2ecf6,-.25,.85,.85,.05,2.3,.18,g).rotation.z=1.05;
 }else if(kind==='cannon'){
  box(a,0,2.05,0,1.8,1.15,1.1,g);box(c,0,2.2,.58,1.1,.62,.11,g);
  cyl(glow(0xff2a1e,2.6),0,2.25,.68,.3,.1,.3,g).rotation.x=Math.PI/2;
  box(0x2c2c30,0,1.38,0,1.1,.4,.86,g);box(b,0,1.08,0,1.34,.36,.95,g);
  for(const q of[-1,1]){
   box(a,1.22*q,2.48,0,.8,.98,1.02,g);box(c,1.22*q,3.04,0,.7,.2,.9,g);
   box(0x2c2c30,1.22*q,2.48,.54,.56,.46,.08,g);
   box(a,.54*q,.62,0,.7,.86,.82,g);box(c,.54*q,.76,.44,.54,.46,.1,g);
   box(0x2c2c30,.54*q,.24,0,.8,.38,1.15,g);
  }
  box(b,-1.3,1.4,0,.56,.86,.66,g);
  box(0x2c2c30,-1.5,.82,.12,.16,.54,.26,g).rotation.z=.35;
  box(0x2c2c30,-1.1,.82,.12,.16,.54,.26,g).rotation.z=-.35;
  box(b,1.3,1.5,0,.6,.7,.7,g);
  cyl(0x2c2c30,1.3,1.1,.4,.55,1.1,.55,g).rotation.x=Math.PI/2.4;
  cyl(0x9aa0a6,1.3,.76,.86,.42,.86,.42,g).rotation.x=Math.PI/2.4;
  cyl(c,1.3,.48,1.26,.5,.22,.5,g).rotation.x=Math.PI/2.4;
 }else if(kind==='drum'){
  cyl(0xb01e28,0,1.85,0,1.55,1.25,1.55,g).rotation.x=Math.PI/2;
  cyl(0xf2e8d5,0,1.85,.66,1.34,.1,1.34,g).rotation.x=Math.PI/2;
  sph(0xf2b81e,0,3.05,0,.72,.66,.66,g);
  sph(eyeM,-.16,3.12,.3,.15,.17,.07,g);sph(eyeM,.16,3.12,.3,.15,.17,.07,g);
  cone(0xf2b81e,0,3.72,0,.5,.7,.5,g);
  for(const q of[-1,1]){
   box(0x2a9db8,.98*q,2.05,.25,.3,.85,.34,g).rotation.z=.5*q;
   cyl(0xd8b98a,1.28*q,1.62,.62,.09,.85,.09,g).rotation.z=.7*q;
   box(0x23283e,.36*q,.62,0,.44,1.05,.5,g);
   box(0x1c1e26,.36*q,.09,.1,.5,.18,.72,g);
  }
  const umb=cone(0xe86a9e,0,4.35,-.25,2.5,.85,2.5,g);umb.userData.keep=true;
  animated.push(t=>{umb.rotation.y=t*1.2;});
 }else if(kind==='courier'){
  sph(a,0,1.95,0,.95,.9,.85,g);
  sph(eyeM,-.19,2.02,.4,.2,.23,.09,g);sph(eyeM,.19,2.02,.4,.2,.23,.09,g);
  box(b,0,1.18,0,.78,.78,.62,g);box(glow(0xffd34d,1.5),0,1.22,.34,.34,.34,.07,g);
  for(const q of[-1,1]){
   const w1=box(0xf2f4f7,1.05*q,2.15,-.35,1.7,.09,.75,g);w1.rotation.z=.42*q;
   const w2=box(b,1.25*q,1.78,-.42,1.9,.08,.62,g);w2.rotation.z=.18*q;
   box(a,.52*q,1.2,.3,.26,.62,.3,g).rotation.x=-.7;
   box(0x3a3f55,.22*q,.58,0,.3,.68,.34,g);
   cyl(0x1c1e26,.22*q,.18,.05,.42,.18,.42,g).rotation.z=Math.PI/2;
  }
  box(0xc98a4a,0,.92,.62,.72,.58,.58,g);box(0xb01e28,0,.92,.93,.74,.14,.04,g);
  box(0xb01e28,0,1.22,.62,.14,.04,.6,g);
 }else{ // resident: many shapes/colours/jobs
  const v=Math.floor(rnd()*4);
  if(v===0){sph(a,0,1.85,0,.82,.78,.76,g);
   sph(eyeM,-.16,1.9,.36,.16,.19,.07,g);sph(eyeM,.16,1.9,.36,.16,.19,.07,g);
   cyl(b,0,2.42,0,.62,.34,.62,g);}
  else if(v===1){box(a,0,1.92,0,.78,.72,.7,g);
   box(eyeM,-.16,1.98,.37,.15,.1,.05,g);box(eyeM,.16,1.98,.37,.15,.1,.05,g);
   box(c,0,2.42,0,.5,.3,.5,g);}
  else if(v===2){cyl(a,0,1.92,0,.78,.78,.78,g);
   sph(glow(0xffc94d,2),0,1.98,.4,.3,.3,.12,g);
   sph(b,0,2.5,0,.4,.36,.4,g);}
  else{cone(a,0,2.0,0,.85,.95,.85,g);
   sph(eyeM,0,1.92,.36,.24,.24,.1,g);}
  box(b,0,1.12,0,.84,.78,.64,g);
  box(glow(c,1.2),0,1.16,.34,.34,.3,.06,g);
  const acc=Math.floor(rnd()*5); // accessory so residents differ at a glance
  if(acc===0){cyl(c,0,2.62,0,.07,.42,.07,g);
   sph(glow(c,1.8),0,2.9,0,.17,.17,.17,g);} // antenna
  else if(acc===1){cyl(c,0,2.38,0,.95,.14,.95,g);
   sph(c,0,2.52,0,.62,.42,.62,g);} // cap with brim
  else if(acc===2){box(c,0,1.18,-.44,.6,.72,.26,g);
   box(glow(0xffd34d,1.4),0,1.3,-.59,.34,.16,.05,g);} // backpack
  else if(acc===3){const sc=mesh(new THREE.TorusGeometry(.32,.12,8,18),
    mat(c,.8,.05),0,1.52,0,1,1,1,g);sc.rotation.x=Math.PI/2;
   box(c,.24,1.18,.36,.24,.55,.08,g);} // scarf + tail
  else{box(0x8a5a34,.72,.78,.3,.5,.62,.5,g);
   box(0xf2b81e,.72,1.02,.3,.52,.12,.52,g);} // carried crate
  for(const q of[-1,1]){
   box(a,.58*q,1.14,0,.28,.72,.32,g);
   box(0x3a3f55,.24*q,.5,0,.32,.72,.38,g);
   box(c,.24*q,.09,.07,.4,.18,.6,g);
  }
 }
 mergeGroup(g);g.scale.setScalar(scale);return g;
}
const NAMES=['MIA','LEO','SOFIA','BEN','AVA','NOAH','EMMA','LIAM','ZOE','ELI','LILY','OWEN','RUBY','MAX','IVY','SAM','NINA','HUGO','TARA','FINN','GINA','KAI','MILA','OTTO','PIPPA','REX','LUNA','JUDE','CARA','DANTE'];
const JOBS=['market keeper','lamp lighter','gear smith','battery runner','paint mixer','boat captain','stage drummer','courier','shrine guard','wall watcher','tower keeper','scrap sorter','ticket seller','garden tender','train driver'];
const npcs=[];
function placeRobot(kind,name,x,z,scale=1,job='resident'){
 const pal=PALETTES[Math.floor(rnd()*PALETTES.length)];
 const g=robot(kind,pal,scale);
 g.position.set(x,groundH(x,z),z);g.rotation.y=rnd()*Math.PI*2;scene.add(g);
 const npc={name,job,kind,g,x,z,homeX:x,homeZ:z,phase:rnd()*9,dist:0,speed:.9+rnd()*.8,
  tx:x,tz:z,wait:rnd()*4,scale};
 npcs.push(npc);return npc;}
placeRobot('gundam','GUARDIAN',58,-128,1.35,'tower guardian');
placeRobot('samurai','RONIN',-108,-122,1.15,'shrine guard');
placeRobot('cannon','BASTION',156,-66,1.1,'wall watcher');
placeRobot('drum','GEMA',-30,96,1.05,'stage drummer');
placeRobot('courier','KILAT',112,-32,1,'courier');
NAMES.forEach((n,i)=>{
 const a=i/NAMES.length*Math.PI*2,d=45+((i*37)%130);
 let x=Math.cos(a)*d,z=Math.sin(a)*d;
 if(n==='MIA'){x=7;z=174;} // quest giver waits by the spawn, as the objective says
 if(!clearSpot(x,z,0)){let a2=a;
  for(let k=0;k<24;k++){a2+=.26;x=Math.cos(a2)*70;z=Math.sin(a2)*70;
   if(clearSpot(x,z,0))break;}}
 placeRobot('resident',n,x,z,.92+((i*13)%20)/100,JOBS[i%JOBS.length]);});
for(let i=0;i<15;i++){const p=roadSamples[(i*24)%360],
  q=roadSamples[(i*24+1)%360];
 let dx=q.x-p.x,dz=q.z-p.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
 const sd=i%2?1:-1;
 placeRobot('resident','BOT-'+(i+1),p.x-dz*15*sd,p.z+dx*15*sd,
  .9+rnd()*.25,'wanderer');}
// power towers (quest)
const towerObjs=TOWERS.map(([x,z],i)=>{
 const y=groundH(x,z),g=new THREE.Group();g.position.set(x,y,z);scene.add(g);
 cyl(0x6b6f78,0,.5,0,9.5,1,9.5,g); // stone platform
 cyl(0x8a8f98,0,1.15,0,7.6,.5,7.6,g);
 for(let j=0;j<3;j++){const a=j/3*Math.PI*2+.5; // angled support legs
  const leg=cyl(0x3a3f55,Math.cos(a)*2.6,4.2,Math.sin(a)*2.6,.55,9.5,.55,g);
  leg.rotation.set(Math.sin(a)*.42,0,-Math.cos(a)*.42);
  box(0x6b6f78,Math.cos(a)*4.4,.4,Math.sin(a)*4.4,1.6,.8,1.6,g);}
 cyl(0x3a3f55,0,7,0,3.4,14,3.4,g);
 cyl(0x8e1620,0,10.5,0,4.2,2.2,4.2,g);
 cyl(0xf2b81e,0,5.2,0,3.9,.7,3.9,g); // brass collar
 for(let j=0;j<7;j++)box(0x9aa0a6,0,1.8+j*1.55,1.85,1.3,.18,.18,g); // ladder rungs
 box(0x2c2c30,-.75,6.2,1.85,.16,10.4,.16,g);
 box(0x2c2c30,.75,6.2,1.85,.16,10.4,.16,g);
 box(0x1753c9,2.6,2.2,2.2,1.7,3,1.1,g); // control panel
 for(let j=0;j<3;j++)box(glow(0x39d6e8,1.6),2.6,1.6+j*.7,2.78,1.1,.32,.08,g);
 cyl(0x2c2c30,-3.4,2.6,3.2,.14,5.2,.14,g); // sign posts, not floating
 cyl(0x2c2c30,3.4,2.6,3.2,.14,5.2,.14,g);
 const orb=sph(glow(0x555f6e,.4),0,15.6,0,3.6,3.6,3.6,g);orb.userData.keep=true;
 const ring=mesh(new THREE.TorusGeometry(4.4,.32,10,36),mat(0x8a8f98,.4,.7),0,12.6,0,1,1,1,g);
 ring.rotation.x=Math.PI/2;ring.userData.keep=true;
 mergeGroup(g);
 sign('TOWER '+(i+1),x,y+5.4,z+3.2,'#9fe8ff',256);
 colliders.push({x,z,r:3.6});
 const light=new THREE.PointLight(0xffd34d,0,46,1.6);
 light.position.set(0,15.6,0);g.add(light);
 return {x,z,y,orb,ring,light,on:false};});
// vehicles
const vehicles=[];
function vehicle(kind,x,z){
 const g=new THREE.Group();g.position.set(x,groundH(x,z),z);scene.add(g);
 if(kind==='scooter'){
  box(0xe86a1e,0,.75,0,.7,.35,2.2,g);
  box(0xda1f28,0,.95,.55,.66,.3,.9,g); // leg shield
  sph(glow(0xfff3cf,2),0,1.55,1.02,.34,.34,.2,g); // headlamp
  cyl(0x1c1e26,0,.42,1.15,.84,.3,.84,g).rotation.z=Math.PI/2;
  cyl(0x1c1e26,0,.42,-1.15,.84,.3,.84,g).rotation.z=Math.PI/2;
  cyl(0xf2b81e,0,.42,1.15,.36,.34,.36,g).rotation.z=Math.PI/2; // hub caps
  cyl(0xf2b81e,0,.42,-1.15,.36,.34,.36,g).rotation.z=Math.PI/2;
  cyl(0x9aa0a6,0,1.35,.85,.09,1.15,.09,g).rotation.x=.35;
  cyl(0x2c2c30,0,1.82,.68,.09,1.15,.09,g).rotation.z=Math.PI/2; // handlebar
  sph(0x2c2c30,-.6,1.82,.68,.17,.17,.17,g);sph(0x2c2c30,.6,1.82,.68,.17,.17,.17,g);
  box(0x2c2c30,0,1.05,-.45,.62,.22,.8,g); // seat
  cyl(0x9aa0a6,.42,.55,-.95,.17,1.1,.17,g).rotation.x=Math.PI/2; // exhaust
  box(0xf2b81e,0,.62,-1.28,.6,.34,.14,g); // rear plate
 }else if(kind==='boat'){
  box(0x8a5a34,0,.55,0,2.4,1,5.2,g);cone(0x8a5a34,0,.55,3.4,2.4,1.8,1,g).rotation.x=Math.PI/2;
  box(0xda1f28,0,1.08,0,2.55,.22,5.35,g); // gunwale rim
  box(0xc98a4a,0,.95,-1.4,2,.18,.7,g);box(0xc98a4a,0,.95,1.2,2,.18,.7,g); // benches
  cyl(0x6b4a2e,0,2.6,0,.16,4.2,.16,g);
  box(0xf2e8d5,.75,2.9,0,.08,2.6,1.7,g); // sail
  box(0xe86a1e,.75,3.6,0,.1,.7,1.72,g); // sail stripe
  sph(glow(0xffc94d,1.8),0,4.85,0,.3,.3,.3,g); // mast lantern
  cyl(0x8a5a34,-.8,1,-2.2,.5,.8,.5,g); // barrel cargo
 }else{ // balloon
  sph(0xe86a1e,0,5.2,0,4.6,5.2,4.6,g);
  sph(0xf2e8d5,0,5.2,0,4.75,2.2,4.75,g);
  sph(0x1753c9,0,6.9,0,3.4,1.6,3.4,g); // top cap band
  for(const qx of[-1,1])for(const qz of[-1,1]){
   const rope=cyl(0x5a3d26,qx*1.25,2.9,qz*1.25,.07,2.6,.07,g);
   rope.rotation.set(qz*.38,0,-qx*.38);}
  box(0x8a5a34,0,1.5,0,1.9,1.3,1.9,g);
  box(0x6b4a2e,0,2.2,0,2.05,.22,2.05,g); // basket rim
  sph(0xc9b18a,-1.15,1.15,0,.55,.7,.55,g); // sandbags
  sph(0xc9b18a,1.15,1.15,0,.55,.7,.55,g);
  sph(glow(0xffc94d,1.8),0,2.75,0,.34,.34,.34,g); // burner glow
 }
 mergeGroup(g);const v={kind,g,x,z,yaw:0,speed:0};vehicles.push(v);return v;}
vehicle('scooter',8,182);vehicle('scooter',66,58);vehicle('scooter',-96,120);
vehicle('boat',-52,214);vehicle('boat',214,72); // boats in the water
vehicle('balloon',142,118);
// train on elevated ring
const train=new THREE.Group();scene.add(train);
for(let i=0;i<3;i++){box(i?0xf2f4f7:0xe86a1e,0,1.6,-i*7.5,3.2,3,6.8,train);
 box(glow(0x9fe8ff,1),0,2.1,-i*7.5,3.3,1.1,5.6,train);
 box(0x1753c9,0,3.35,-i*7.5,3.4,.5,7,train); // roof
 box(0xda1f28,0,.55,-i*7.5,3.3,.6,6.9,train); // skirt stripe
 for(const qz of[-2.2,2.2])for(const qx of[-1.25,1.25])
  cyl(0x1c1e26,qx,.05,-i*7.5+qz,.85,.35,.85,train).rotation.z=Math.PI/2;}
sph(glow(0xfff3cf,2.4),0,1.9,3.55,.6,.6,.35,train); // headlamp
box(0x2c2c30,0,3.9,2.2,1.2,.7,1.6,train); // roof horn box
// elevated track: twin rails + sleepers on the pillar ring (train had no track)
{const sleepers=[];
 for(const off of[-1.35,1.35]){const pos=[],idx=[];
  for(let i=0;i<=360;i++){const p=roadSamples[i%360],q=roadSamples[(i+1)%360];
   let dx=q.x-p.x,dz=q.z-p.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
   const cx=p.x*1.22-dz*off,cz=p.z*1.22+dx*off;
   const y=groundH(p.x*1.22,p.z*1.22)+10.35;
   pos.push(cx-dz*.22,y,cz+dx*.22,cx+dz*.22,y,cz-dx*.22);
   if(i<360){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);g.computeVertexNormals();
  const rail=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x9aa0a6,
   roughness:.35,metalness:.8,side:THREE.DoubleSide}));
  rail.frustumCulled=false;scene.add(rail);}
 for(let i=0;i<360;i+=3){const p=roadSamples[i],q=roadSamples[(i+1)%360];
  sleepers.push([p.x*1.22,groundH(p.x*1.22,p.z*1.22)+10.18,p.z*1.22,
   3.6,.22,.9,Math.atan2(q.x-p.x,q.z-p.z)]);}
 instanced(BOX,mat(0x5a3d26,.9,0),sleepers);}
mergeGroup(train);
{const pillars=[];
 for(let i=0;i<360;i+=18){const p=roadSamples[i];
  if(CAM_SPOTS.some(([cx,cz])=>Math.hypot(p.x*1.22-cx,p.z*1.22-cz)<13))continue;
  pillars.push([p.x*1.22,groundH(p.x*1.22,p.z*1.22)+5,p.z*1.22,.55,11,.55]);}
 instanced(CYL,mat(0x6b7280,.6,.4),pillars,true);}
let trainT=0;
// collectibles 65
const collectibles=[];
const KINDS=[['Golden Bolt',0xf2b81e],['Power Cell',0x39d6e8],['Robot Sticker',0xe86a9e]];
for(let i=0;i<65;i++){const a=rnd()*Math.PI*2,d=25+rnd()*185;
 let x=Math.cos(a)*d,z=Math.sin(a)*d;
 if(!clearSpot(x,z,0)){x=Math.cos(a)*70;z=Math.sin(a)*70;}
 const kind=i%3,y=groundH(x,z)+1.3;
 let m;
 if(kind===0){ // golden bolt: hex head geometry
  m=new THREE.Mesh(new THREE.CylinderGeometry(.36,.36,.66,6),
   glow(KINDS[kind][1],1.7));m.position.set(x,y,z);scene.add(m);}
 else if(kind===1){ // power cell: tall capsule-ish cylinder
  m=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.85,12),
   glow(KINDS[kind][1],1.7));m.position.set(x,y,z);scene.add(m);}
 else{ // robot sticker: flat star
  const shape=new THREE.Shape();
  for(let j=0;j<10;j++){const a=j/10*Math.PI*2-Math.PI/2,
    r=j%2?.2:.44,px=Math.cos(a)*r,py=Math.sin(a)*r;
   j?shape.lineTo(px,py):shape.moveTo(px,py);}
  shape.closePath();
  m=new THREE.Mesh(new THREE.ShapeGeometry(shape),
   new THREE.MeshBasicMaterial({color:KINDS[kind][1],side:THREE.DoubleSide}));
  m.position.set(x,y,z);scene.add(m);}
 collectibles.push({id:i,kind,x,z,y,m,taken:false});}
// shops
const SHOPS=[
 {name:'Parts Shop',x:43,z:136,items:[['Golden Bolt',40],['Power Cell',55],['Festival Ribbon',30]]},
 {name:'Paint Shop',x:-80,z:150,items:[['Sunset Paint',60],['Sky Paint',60],['Festival Ribbon',30]]},
 {name:'Arena Prizes',x:-90,z:-70,items:[['Champion Sticker',80],['Power Cell',55],['Golden Bolt',40]]}];
// ---- player + state ----
const playerG=robot('volt',PALETTES[0],1.18);scene.add(playerG);
// objective beacon: light pillar + ground ring at the current target
const beam=new THREE.Mesh(new THREE.CylinderGeometry(1.6,2.6,60,18,1,true),
 new THREE.MeshBasicMaterial({color:0xffd34d,transparent:true,opacity:.32,
  side:THREE.DoubleSide,depthWrite:false}));
beam.frustumCulled=false;scene.add(beam);
const beamRing=new THREE.Mesh(new THREE.TorusGeometry(3.4,.28,8,36),
 glow(0xffd34d,1.8));
beamRing.rotation.x=Math.PI/2;scene.add(beamRing);
// tower-restore shockwave ring
const shock=new THREE.Mesh(new THREE.TorusGeometry(1,.16,8,48),
 new THREE.MeshBasicMaterial({color:0x7af2ff,transparent:true,opacity:0,
  depthWrite:false}));
shock.rotation.x=Math.PI/2;shock.visible=false;scene.add(shock);
let shockT=-9,shockX=0,shockZ=0;
const SAVE_KEY='rust-island-save-v1';
let state={stage:0,coins:120,towers:[false,false,false,false,false,false],
 side:{},collect:[],pos:[0,182],yaw:0,items:{}};
try{const s=localStorage.getItem(SAVE_KEY);
 if(s){state={...state,...JSON.parse(s)};
  // sanitize a damaged/old save instead of crashing on load
  state.stage=Math.max(0,Math.min(8,state.stage|0));
  state.coins=Number.isFinite(state.coins)?state.coins:120;
  if(!Array.isArray(state.towers)||state.towers.length!==6)
   state.towers=[false,false,false,false,false,false];
  if(!Array.isArray(state.collect))state.collect=[];
  if(!state.side||typeof state.side!=='object')state.side={};
  if(!state.items||typeof state.items!=='object')state.items={};
  if(!Array.isArray(state.pos)||!state.pos.every(Number.isFinite))
   state.pos=[0,182];
  if(!Number.isFinite(state.yaw))state.yaw=0;}}catch(e){}
const player={x:state.pos[0],z:state.pos[1],y:0,vy:0,yaw:state.yaw,pitch:.32,dist:19,
 vx:0,vz:0,vehicle:null,grounded:true};
player.y=groundH(player.x,player.z);
collectibles.forEach(c=>{if(state.collect.includes(c.id)){c.taken=true;c.m.visible=false;}});
towerObjs.forEach((t,i)=>{if(state.towers[i])setTower(t,true);});
function setTower(t,on){t.on=on;if(t.light)t.light.intensity=on?900:0;
 t.orb.material=glow(on?0xffd34d:0x555f6e,on?2.4:.4);
 t.ring.material=on?glow(0x39d6e8,1.8):mat(0x8a8f98,.4,.7);}
function save(){state.pos=[player.x,player.z];state.yaw=player.yaw;
 try{localStorage.setItem(SAVE_KEY,JSON.stringify(state));}catch(e){}}
const OBJECTIVES=[
 ['Wake up, VOLT','Talk to MIA at Factory Shore'],
 ['Tower 1 of 6','Restore the Factory Shore tower'],
 ['Tower 2 of 6','Restore the Samurai Shrine tower'],
 ['Tower 3 of 6','Restore the Paint Shop tower'],
 ['Tower 4 of 6','Restore the Robot Market tower'],
 ['Tower 5 of 6','Restore the Guardian Gate tower'],
 ['Tower 6 of 6','Restore the Iron Garden tower'],
 ['The Festival of Light','Light the Power Tower Peak'],
 ['Free roam','The island is shining. Explore!']];
function objectiveTarget(){
 if(state.stage===0){const m=npcs.find(n=>n.name==='MIA');return m?[m.x,m.z]:null;}
 if(state.stage>=1&&state.stage<=6){const t=TOWERS[state.stage-1];return t;}
 if(state.stage===7)return[0,-185];
 return null;}
const SIDE=[
 ['Lost Bolt','ZOE','Find my lost golden bolt near the fountain.'],
 ['Battery Run','LILY','Carry a power cell to the market.'],
 ['Drum Warm-Up','GEMA','Dance with the drum robot.'],
 ['Courier Dash','KILAT','Race the courier to Sky Dock.'],
 ['Missing Keys','REX','Find the arena keys.'],
 ['Photo Spots','EMMA','Photograph three landmarks.'],
 ['Golden Hunt','MIA','Collect five golden bolts.'],
 ['Festival Prep','LUNA','Help prepare the festival ground.']];
// audio procedural
let AC=null;
function beep(f=660,d=.12,type='square',v=.05){try{
 AC=AC||new (window.AudioContext||window.webkitAudioContext)();
 const o=AC.createOscillator(),g=AC.createGain();
 o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,AC.currentTime);
 g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+d);
 o.connect(g).connect(AC.destination);o.start();o.stop(AC.currentTime+d);}catch(e){}}
let ambienceOn=false,ambienceGain=null,muted=false;
function startAmbience(){if(ambienceOn)return;ambienceOn=true;
 try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  if(AC.state==='suspended')AC.resume();
  const master=AC.createGain();master.gain.value=muted?0:.035;
  ambienceGain=master;master.connect(AC.destination);
  const chords=[[220,261.6,329.6],[174.6,220,261.6],[196,246.9,293.7],[164.8,196,246.9]];
  let step=0;
  const playChord=()=>{if(!ambienceOn)return;
   const t0=AC.currentTime;
   for(const f of chords[step%4]){const o=AC.createOscillator(),g=AC.createGain();
    o.type='triangle';o.frequency.value=f;
    g.gain.setValueAtTime(0,t0);
    g.gain.linearRampToValueAtTime(.5,t0+1.2);
    g.gain.linearRampToValueAtTime(0,t0+4.4);
    o.connect(g).connect(master);o.start(t0);o.stop(t0+4.5);}
   step++;setTimeout(playChord,4000);};
  playChord();
 }catch(e){}}
function toast(msg){const t=document.getElementById('toast');
 t.textContent=msg;t.style.opacity=1;clearTimeout(t._h);
 t._h=setTimeout(()=>t.style.opacity=0,3200);}
// dialog
let dialogQueue=null;
function showDialog(name,lines,onDone){
 dialogQueue={name,lines:[...lines],onDone};
 const d=document.getElementById('dialog');d.classList.remove('hidden');
 document.getElementById('dname').textContent=name;
 document.getElementById('dtext').textContent=dialogQueue.lines[0];}
function advanceDialog(){if(!dialogQueue)return false;
 dialogQueue.lines.shift();
 if(!dialogQueue.lines.length){document.getElementById('dialog').classList.add('hidden');
  const f=dialogQueue.onDone;dialogQueue=null;if(f)f();}
 else document.getElementById('dtext').textContent=dialogQueue.lines[0];
 return true;}
// ---- interaction ----
function nearest(list,maxD,getXZ){let best=null,bd=maxD;
 for(const it of list){const[x,z]=getXZ(it);const d=Math.hypot(x-player.x,z-player.z);
  if(d<bd){bd=d;best=it;}}return best;}
function currentPrompt(){
 const t=objectiveTarget();
 if(state.stage>=1&&state.stage<=6&&t&&Math.hypot(t[0]-player.x,t[1]-player.z)<6)
  return 'E — Restore Tower '+state.stage;
 if(state.stage===7&&Math.hypot(player.x,player.z+185)<22)return 'E — Light the Festival';
 const npc=nearest(npcs,4.2,n=>[n.x,n.z]);if(npc)return 'E — Talk to '+npc.name;
 const shop=nearest(SHOPS,14,s=>[s.x,s.z]); // outside building colliderif(shop)return 'E — '+shop.name;
 const v=nearest(vehicles,5,v=>[v.x,v.z]);
 if(v&&!player.vehicle)return 'F — Ride '+v.kind;
 if(player.vehicle)return 'F — Leave '+player.vehicle.kind;
 return '';}
function interact(){
 if(advanceDialog())return;
 const t=objectiveTarget();
 if(state.stage>=1&&state.stage<=6&&t&&Math.hypot(t[0]-player.x,t[1]-player.z)<6){
  const i=state.stage-1;state.towers[i]=true;setTower(towerObjs[i],true);
  shockT=clock.elapsedTime;shockX=t[0];shockZ=t[1];shock.visible=true;
  state.coins+=60;state.stage++;beep(880,.25,'square',.07);
  setTimeout(()=>beep(1320,.3,'square',.06),140);
  toast('Tower '+(i+1)+' restored! +60 coins — next: '+
   OBJECTIVES[state.stage][1]);save();updateHUD();return;}
 if(state.stage===7&&Math.hypot(player.x,player.z+185)<22){
  state.stage=8;state.coins+=200;beep(1046,.4,'square',.08);
  showDialog('RUST ISLAND',['The Festival of Light begins!',
   'Every robot on the island is shining again. Thank you, VOLT.']);
  toast('Festival complete! +200 coins');save();updateHUD();return;}
 const npc=nearest(npcs,4.2,n=>[n.x,n.z]);
 if(npc){
  if(npc.name==='MIA'&&state.stage===0){
   showDialog('MIA',['VOLT! You are awake at last.',
    'The island is running out of power. Restore the six towers,',
    'then light the Power Tower Peak for the Festival of Light.'],
    ()=>{state.stage=1;save();updateHUD();toast('Quest: restore Tower 1');});
   return;}
  const side=SIDE.find(s=>s[1]===npc.name);
  if(side&&!state.side[side[0]]){
   showDialog(npc.name,[side[2],'Can you help?'],
    ()=>{state.side[side[0]]='done';state.coins+=70;
     toast(side[0]+' complete! +70 coins');beep(990,.2);save();updateHUD();});
   return;}
  showDialog(npc.name,['Beep! I am '+npc.name+', '+npc.job+'.',
   state.stage>=8?'The island is shining again!':'Please restore the towers, VOLT.']);
  return;}
 const shop=nearest(SHOPS,14,s=>[s.x,s.z]); // outside building collider
 if(shop)openShop(shop);}
function openShop(shop){
 const el=document.getElementById('shop');el.classList.remove('hidden');
 const inv=Object.entries(state.items).filter(([,n])=>n>0)
  .map(([k,n])=>k+' x'+n).join(', ')||'empty';
 el.innerHTML='<h2>'+shop.name+'</h2><p>Coins: <b>'+state.coins+
  '</b></p><p>Bag: '+inv+'</p>';
 shop.items.forEach(([item,price])=>{
  const b=document.createElement('button');
  b.textContent='Buy '+item+' — '+price;
  b.onclick=()=>{if(state.coins>=price){state.coins-=price;
    state.items[item]=(state.items[item]||0)+1;beep(1180,.15);
    toast('Bought '+item);save();openShop(shop);updateHUD();}
   else toast('Not enough coins');};
  el.appendChild(b);el.appendChild(document.createElement('br'));});
 const sell=document.createElement('button');sell.textContent='Sell Golden Bolt — 25';
 sell.onclick=()=>{if(state.items['Golden Bolt']>0){state.items['Golden Bolt']--;
   state.coins+=25;toast('Sold Golden Bolt');save();openShop(shop);updateHUD();}
  else toast('No Golden Bolt to sell');};
 el.appendChild(sell);el.appendChild(document.createElement('br'));
 const close=document.createElement('button');close.textContent='Close';
 close.onclick=()=>el.classList.add('hidden');el.appendChild(close);}
// ---- input ----
const keys={};let mode='menu';
addEventListener('keydown',e=>{keys[e.code]=true;
 if(e.code==='KeyE'&&mode==='play')interact();
 if(e.code==='KeyF'&&mode==='play')toggleVehicle();
 if(e.code==='KeyM'&&mode==='play')toggleMap();
 if(e.code==='Escape'){
  const shopEl=document.getElementById('shop'),mapEl=document.getElementById('bigmap');
  if(!shopEl.classList.contains('hidden'))shopEl.classList.add('hidden');
  else if(!mapEl.classList.contains('hidden'))mapEl.classList.add('hidden');
  else if(mode==='play'){mode='pause';
   document.getElementById('pause').classList.remove('hidden');}
  else if(mode==='pause')resume();}});
addEventListener('keyup',e=>keys[e.code]=false);
let dragging=false,lx=0,ly=0;
const touchVec={x:0,y:0,id:null,ox:0,oy:0};
if('ontouchstart'in window){ // phone controls: joystick + action buttons
 const mkBtn=(label,right,bottom,fn)=>{const b=document.createElement('div');
  b.textContent=label;
  b.style.cssText='position:fixed;right:'+right+'px;bottom:'+bottom+'px;'+
   'width:58px;height:58px;border-radius:50%;background:#141828bb;'+
   'border:2px solid #ffd34d;color:#ffd34d;font:bold 20px Verdana;'+
   'display:flex;align-items:center;justify-content:center;z-index:9;'+
   'touch-action:none;user-select:none';
  b.addEventListener('pointerdown',e=>{e.preventDefault();fn(true);});
  b.addEventListener('pointerup',()=>fn(false));
  document.body.appendChild(b);return b;};
 mkBtn('E',24,150,down=>{if(down&&mode==='play')interact();});
 mkBtn('F',96,110,down=>{if(down&&mode==='play')toggleVehicle();});
 mkBtn('▲',24,76,down=>{keys.Space=down;});
 mkBtn('M',96,190,down=>{if(down&&mode==='play')toggleMap();});}
addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&e.clientX<innerWidth*.45&&mode==='play'){
  touchVec.id=e.pointerId;touchVec.ox=e.clientX;touchVec.oy=e.clientY;
  touchVec.x=touchVec.y=0;return;}
 dragging=true;lx=e.clientX;ly=e.clientY;
 if(dialogQueue)advanceDialog();});
addEventListener('pointerup',e=>{dragging=false;
 if(e.pointerId===touchVec.id){touchVec.id=null;touchVec.x=touchVec.y=0;}});
addEventListener('pointermove',e=>{
 if(e.pointerId===touchVec.id){
  touchVec.x=Math.max(-1,Math.min(1,(e.clientX-touchVec.ox)/55));
  touchVec.y=Math.max(-1,Math.min(1,(e.clientY-touchVec.oy)/55));return;}
 if(!dragging||mode!=='play')return;
 player.yaw+=(e.clientX-lx)*.005; // drag right = look right
 player.pitch=Math.max(.05,Math.min(1.2,player.pitch+(e.clientY-ly)*.004));
 lx=e.clientX;ly=e.clientY;});
addEventListener('wheel',e=>{player.dist=Math.max(6,Math.min(30,player.dist+e.deltaY*.02));});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;
 camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
function toggleVehicle(){
 if(player.vehicle){player.vehicle=null;toast('On foot');return;}
 const v=nearest(vehicles,5,v=>[v.x,v.z]);
 if(v){player.vehicle=v;toast('Riding '+v.kind);beep(520,.15);}}
function toggleMap(){const m=document.getElementById('bigmap');
 m.classList.toggle('hidden');if(!m.classList.contains('hidden'))drawBigMap();}
function resume(){mode='play';document.getElementById('pause').classList.add('hidden');}
document.getElementById('resume').onclick=resume;
{const muteBtn=document.createElement('button');
 muteBtn.textContent='Sound: On';
 muteBtn.onclick=()=>{muted=!muted;
  muteBtn.textContent='Sound: '+(muted?'Off':'On');
  if(ambienceGain)ambienceGain.gain.value=muted?0:.035;};
 document.getElementById('pause').appendChild(muteBtn);}
document.getElementById('reset').onclick=()=>{localStorage.removeItem(SAVE_KEY);location.reload();};
function startGame(fresh){
 if(fresh){state={stage:0,coins:120,towers:[false,false,false,false,false,false],
   side:{},collect:[],pos:[0,182],yaw:0,items:{}};
  player.x=0;player.z=182;player.yaw=0; // face north into the island
  collectibles.forEach(c=>{c.taken=false;c.m.visible=true;});
  towerObjs.forEach(t=>setTower(t,false));}
 player.vehicle=null;dialogQueue=null;
 document.getElementById('dialog').classList.add('hidden');
 document.getElementById('shop').classList.add('hidden');
 document.getElementById('bigmap').classList.add('hidden');
 mode='play';document.getElementById('menu').style.display='none';startAmbience();
 updateHUD();toast('Welcome to RUST ISLAND');}
document.getElementById('start').onclick=()=>startGame(true);
document.getElementById('continue').onclick=()=>startGame(false);
// ---- HUD + maps ----
const arrowEl=document.createElement('div');
arrowEl.style.cssText='position:absolute;left:50%;top:64px;transform:translateX(-50%);'+
 'width:44px;height:44px;border-radius:50%;background:#141828cc;'+
 'border:2px solid #ffd34d;display:flex;align-items:center;justify-content:center;'+
 'font-size:24px;color:#ffd34d;pointer-events:none';
arrowEl.textContent='▲';
document.getElementById('hud').appendChild(arrowEl);
function updateHUD(){
 const o=OBJECTIVES[state.stage];
 document.getElementById('qobj').textContent=o[0];
 document.getElementById('qsub').textContent=o[1];
 const got=state.collect.length;
 document.getElementById('counters').textContent=
  'Coins '+state.coins+' · Towers '+state.towers.filter(Boolean).length+'/6 · Collectibles '+got+'/65';
 const t=objectiveTarget();
 document.getElementById('route').textContent=t?
  'Route '+Math.round(Math.hypot(t[0]-player.x,t[1]-player.z))+'m':'Free roam';
 if(t){const dx=t[0]-player.x,dz=t[1]-player.z;
  const fx=Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  const ang=Math.atan2(fx*dz-fz*dx,fx*dx+fz*dz);
  arrowEl.style.display='flex';
  arrowEl.style.transform='translateX(-50%) rotate('+(ang*180/Math.PI)+'deg)';
 }else arrowEl.style.display='none';
 let best=ZONES[0],bd=1e9;
 for(const z of ZONES){const d=Math.hypot(z[1]-player.x,z[2]-player.z);
  if(d<bd){bd=d;best=z;}}
 document.getElementById('zone').textContent=best[0];}
function drawMap(cv,big){
 const g=cv.getContext('2d'),W=cv.width,H=cv.height;
 const mapW=big?515:W,cx=big?270:W/2,cy=big?280:H/2,scale=(big?500:170)/470;
 g.clearRect(0,0,W,H);
 if(big){g.fillStyle='#f2e8d5';g.fillRect(0,0,W,H);}
 g.save();if(!big){g.beginPath();g.arc(cx,cy,92,0,7);g.clip();}
 const seaGrad=g.createRadialGradient(cx,cy,80*scale*2,cx,cy,300*scale*2);
 seaGrad.addColorStop(0,'#3580b5');seaGrad.addColorStop(1,'#1e4f78');
 g.fillStyle=seaGrad;g.fillRect(0,0,mapW,H);
 g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=big?2:1.2;
 for(let i=0;i<(big?26:10);i++){const a=i*2.399,d=(262+(i%4)*16)*scale;
  const wx=cx+Math.cos(a)*d,wy=cy+Math.sin(a)*d;
  g.beginPath();g.arc(wx,wy,(big?9:5),a,a+1.5);g.stroke();} // sea waves
 g.fillStyle='#d8c49c';g.beginPath();g.arc(cx,cy,258*scale,0,7);g.fill(); // shore
 const landGrad=g.createRadialGradient(cx,cy,10,cx,cy,255*scale);
 landGrad.addColorStop(0,'#6d9a5e');landGrad.addColorStop(1,'#527a48');
 g.fillStyle=landGrad;g.beginPath();g.arc(cx,cy,248*scale,0,7);g.fill();
 // dirt spoke paths under the ring road
 g.strokeStyle='#d8bc94';g.lineWidth=big?5:2.5;g.lineCap='round';
 for(const pts of SPOKES){g.beginPath();
  pts.forEach(([px,pz],i)=>{const x=cx+px*scale,y=cy+pz*scale;
   i?g.lineTo(x,y):g.moveTo(x,y);});g.stroke();}
 g.strokeStyle='#fff';g.lineWidth=big?7:4;g.beginPath();
 roadSamples.forEach((p,i)=>{const x=cx+p.x*scale,y=cy+p.z*scale;
  i?g.lineTo(x,y):g.moveTo(x,y);});g.closePath();g.stroke();
 const t=objectiveTarget();
 if(t){g.strokeStyle='#e02030';g.lineWidth=big?5:4;g.setLineDash(big?[10,7]:[]);
  g.beginPath();g.moveTo(cx+player.x*scale,cy+player.z*scale);
  g.lineTo(cx+t[0]*scale,cy+t[1]*scale);g.stroke();g.setLineDash([]);}
 BUILDINGS.forEach((b,i)=>{g.fillStyle='#ffd34d';g.beginPath();
  g.arc(cx+b[1]*scale,cy+b[2]*scale,big?7:3,0,7);g.fill();
  g.strokeStyle='#141828';g.lineWidth=1;g.stroke();
  if(big){g.fillStyle='#141828';g.font='bold 9px Verdana';
   g.textAlign='center';g.fillText(i+1,cx+b[1]*scale,cy+b[2]*scale+3);
   g.textAlign='left';}});
 towerObjs.forEach((tw,i)=>{g.fillStyle=tw.on?'#39d6e8':'#888';
  g.beginPath();g.arc(cx+tw.x*scale,cy+tw.z*scale,big?8:5,0,7);g.fill();});
 g.fillStyle='#fff';
 for(const n of npcs){g.fillRect(cx+n.x*scale-1.5,cy+n.z*scale-1.5,3,3);}
 // player arrow
 g.save();g.translate(cx+player.x*scale,cy+player.z*scale);
 g.rotate(Math.atan2(Math.sin(player.yaw),Math.cos(player.yaw))); // heading, north up
 g.fillStyle='#e02030';g.beginPath();g.moveTo(0,-11);g.lineTo(7,8);g.lineTo(-7,8);
 g.closePath();g.fill();g.restore();
 // compass north (map north = -z = up)
 const nx=big?500:W-22,ny=big?34:24;
 g.fillStyle='rgba(20,24,40,.75)';g.beginPath();g.arc(nx,ny,big?17:13,0,7);g.fill();
 g.fillStyle='#e02030';g.beginPath();
 g.moveTo(nx,ny-(big?12:9));g.lineTo(nx+5,ny+3);g.lineTo(nx-5,ny+3);
 g.closePath();g.fill();
 g.fillStyle='#fff';g.font='bold '+(big?12:10)+'px Verdana';
 g.textAlign='center';g.fillText('N',nx,ny+(big?14:11));g.textAlign='left';
 g.restore();
 if(big){g.fillStyle='#141828';g.font='bold 24px Verdana';
  g.fillText('RUST ISLAND',545,44);g.font='15px Verdana';
  BUILDINGS.forEach((b,i)=>g.fillText((i+1)+'. '+b[0],545,78+i*17));
  g.font='13px Verdana';
  const legend=[['#ffd34d','Places'],['#39d6e8','Towers lit'],['#888','Towers dark'],
   ['#fff','Robots'],['#e02030','You + route']];
  legend.forEach(([c,label],i)=>{const lx=545+(i%2)*105,ly=516+Math.floor(i/2)*20;
   g.fillStyle=c;g.beginPath();g.arc(lx+6,ly-4,6,0,7);g.fill();
   g.strokeStyle='#141828';g.lineWidth=1;g.stroke();
   g.fillStyle='#141828';g.fillText(label,lx+17,ly);});}}
function drawBigMap(){drawMap(document.getElementById('bigmap'),true);}
// labels
const labelSprites=BUILDINGS.map(([name,x,z])=>{
 const s=sign(name,x,groundH(x,z)+17,z,'#ffffff',384);
 s.scale.setScalar(.8);return {s,x,z};});
// ---- main loop ----
const clock=new THREE.Clock();let frames=0,fpsT=0,saveT=0,mapT=0;
function animate(){
 requestAnimationFrame(animate);
 const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
 for(const f of animated)f(t);
 clouds.forEach((c,i)=>{c.position.x+=dt*(1.2+i%3*.4);
  if(c.position.x>520)c.position.x=-520;});
 sea.position.y=-1.6+Math.sin(t*.7)*.14;
 seaTex.offset.set(t*.006,t*.004);
 trainT=(trainT+dt*.012)%1;
 {const p=roadCurve.getPointAt(trainT),q=roadCurve.getPointAt((trainT+.01)%1);
  train.position.set(p.x*1.22,groundH(p.x*1.22,p.z*1.22)+10.5,p.z*1.22);
  train.lookAt(q.x*1.22,train.position.y,q.z*1.22);}
 collectibles.forEach(c=>{if(c.taken)return;
  c.m.rotation.y=t*2.4;c.m.position.y=c.y+Math.sin(t*2.6+c.id)*.22;});
 towerObjs.forEach((tw,i)=>{tw.ring.rotation.z=t*(tw.on?1.4:.25)+i;});
 for(const fw of fireworks){ // festival fireworks only after the finale
  fw.pts.visible=state.stage>=8&&mode==='play';
  if(!fw.pts.visible)continue;
  const age=((t*.16+fw.phase)%1),life=age*3.2;
  const ox=Math.sin(fw.phase*40)*70,oz=-60+Math.cos(fw.phase*31)*55,
   oy=58+((fw.phase*97)%1)*26;
  for(let i=0;i<fw.vel.length;i++){const v=fw.vel[i];
   fw.pos[i*3]=ox+v[0]*life;
   fw.pos[i*3+1]=oy+v[1]*life-4.6*life*life;
   fw.pos[i*3+2]=oz+v[2]*life;}
  fw.pts.geometry.attributes.position.needsUpdate=true;
  fw.pts.material.opacity=Math.max(0,1-age*1.15);}
 {const age=t-shockT;
  if(age<1.6){const sc=2+age*26;
   shock.position.set(shockX,groundH(shockX,shockZ)+1.2,shockZ);
   shock.scale.set(sc,sc,1);
   shock.material.opacity=.85*(1-age/1.6);}
  else shock.visible=false;}
 {const ot=mode==='play'?objectiveTarget():null;
  beam.visible=beamRing.visible=!!ot;
  if(ot){const gy=groundH(ot[0],ot[1]);
   beam.position.set(ot[0],gy+30,ot[1]);
   beam.material.opacity=.26+Math.sin(t*2.6)*.09;
   beamRing.position.set(ot[0],gy+.5+Math.sin(t*2.6)*.25,ot[1]);
   beamRing.rotation.z=t*.8;}}
 // NPC wander + bob
 for(const n of npcs){
  n.wait-=dt;
  const dx=n.tx-n.x,dz=n.tz-n.z,d=Math.hypot(dx,dz);
  if(d<1.2){if(n.wait<=0){for(let k=0;k<10;k++){
     const a=rnd()*Math.PI*2,r=6+rnd()*22;
     const tx=n.homeX+Math.cos(a)*r,tz=n.homeZ+Math.sin(a)*r;
     if(roadDist(tx,tz)>9&&pathDist(tx,tz)>6){n.tx=tx;n.tz=tz;break;}}
    n.wait=2+rnd()*5;}}
  else{const sp=n.speed*dt,nx=n.x+dx/d*sp,nz=n.z+dz/d*sp;
   if(roadDist(nx,nz)>7.5&&pathDist(nx,nz)>5){
    n.x=nx;n.z=nz;n.dist+=sp;n.g.rotation.y=Math.atan2(dx,dz);}
   else{n.tx=n.x;n.tz=n.z;n.wait=.5;}}
  for(const c of colliders){const dx=n.x-c.x,dz=n.z-c.z,d=Math.hypot(dx,dz);
   if(d<c.r&&d>.01){n.x=c.x+dx/d*c.r;n.z=c.z+dz/d*c.r;}}
  const bob=Math.abs(Math.sin(n.dist*2.6+n.phase))*.14;
  const near=Math.hypot(n.x-player.x,n.z-player.z)<7;
  const greet=near?Math.abs(Math.sin(t*5+n.phase))*.22:0;
  n.g.position.set(n.x,groundH(n.x,n.z)+bob+greet,n.z);
  n.g.rotation.z=Math.sin(n.dist*2.6+n.phase)*.045+
   (near?Math.sin(t*5+n.phase)*.09:0);}
 if(mode==='menu'){
  const a=t*.07;camera.position.set(Math.cos(a)*95,42,Math.sin(a)*95+40);
  camera.lookAt(0,16,-40);
 }else if(mode==='play'){
  let mx=0,mz=0;
  if(keys.KeyW||keys.ArrowUp)mz-=1;if(keys.KeyS||keys.ArrowDown)mz+=1;
  if(keys.KeyA||keys.ArrowLeft)mx-=1;if(keys.KeyD||keys.ArrowRight)mx+=1;
  if(Math.hypot(touchVec.x,touchVec.y)>.15){mx=touchVec.x;mz=touchVec.y;}
  const sprint=keys.ShiftLeft||keys.ShiftRight;
  const speed=player.vehicle?
   {scooter:30,boat:22,balloon:24}[player.vehicle.kind]:(sprint?15:8.5);
  if(mx||mz){const l=Math.hypot(mx,mz);mx/=l;mz/=l;
   const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
   const wx=mx*cos-mz*sin,wz=mx*sin+mz*cos; // W = camera heading (sin,-cos)
   player.x+=wx*speed*dt;player.z+=wz*speed*dt;
   playerG.rotation.y=Math.atan2(wx,wz);
   player.odo=(player.odo||0)+speed*dt;} // odometer, NOT camera dist
  const dc=Math.hypot(player.x,player.z);
  if(dc>232){player.x*=232/dc;player.z*=232/dc;}
  for(const c of colliders){const dx=player.x-c.x,dz=player.z-c.z,d=Math.hypot(dx,dz);
   if(d<c.r&&d>.01){player.x=c.x+dx/d*c.r;player.z=c.z+dz/d*c.r;}}
  const gy=groundH(player.x,player.z);
  if(keys.Space&&player.grounded){player.vy=8.5;player.grounded=false;beep(700,.1);}
  player.vy-=24*dt;player.y+=player.vy*dt;
  const floorY=player.vehicle&&player.vehicle.kind==='balloon'?gy+7:gy;
  if(player.y<=floorY){player.y=floorY;player.vy=0;player.grounded=true;}
  const bob=(mx||mz)?Math.abs(Math.sin((player.odo||0)*2.8))*.16:Math.sin(t*2)*.03;
  playerG.position.set(player.x,player.y+bob,player.z);
  playerG.rotation.x=(mx||mz)?.14:Math.sin(t*2)*.02; // lean into the walk
  const sq=(mx||mz)?1+Math.sin((player.odo||0)*5.6)*.045:1;
  playerG.scale.set(1.18,1.18*sq,1.18);
  if(player.vehicle){const v=player.vehicle;
   v.x=player.x;v.z=player.z;v.yaw=playerG.rotation.y;
   v.g.position.set(v.x,player.y+(v.kind==='balloon'?-1.4:0),v.z);
   v.g.rotation.y=v.yaw;}
  // collect
  for(const c of collectibles){if(c.taken)continue;
   if(Math.hypot(c.x-player.x,c.z-player.z)<2.3){
    c.taken=true;c.m.visible=false;state.collect.push(c.id);
    state.coins+=12;beep(1240,.14);toast(KINDS[c.kind][0]+' +12 coins');
    save();updateHUD();}}
  document.getElementById('prompt').textContent=currentPrompt();
  const cx=player.x-Math.sin(player.yaw)*Math.cos(player.pitch)*player.dist;
  const cz=player.z+Math.cos(player.yaw)*Math.cos(player.pitch)*player.dist;
  const cy=player.y+2+Math.sin(player.pitch)*player.dist;
  let camY=Math.max(cy,groundH(cx,cz)+2.2);
  for(const c of colliders)if(Math.hypot(cx-c.x,cz-c.z)<c.r)
   camY=Math.max(camY,groundH(c.x,c.z)+15); // lift over roofs, no wall clip
  camera.position.lerp(new THREE.Vector3(cx,camY,cz),.16);
  camera.lookAt(player.x,player.y+2.4,player.z);
  sun.position.set(player.x-180,190,player.z-120);
  sun.target.position.set(player.x,0,player.z);
  mapT-=dt;if(mapT<=0){mapT=.25;drawMap(document.getElementById('minimap'),false);
   updateHUD();}
  saveT-=dt;if(saveT<=0){saveT=4;save();}
 }
 for(const l of labelSprites){
  const d=Math.hypot(l.x-player.x,l.z-player.z);
  l.s.visible=d<110&&mode==='play';
  if(l.s.visible){l.s.lookAt(camera.position);
   l.s.material.transparent=true;
   l.s.material.opacity=d<55?1:Math.max(0,1-(d-55)/55);}}
 frames++;fpsT+=dt;
 if(fpsT>=1&&location.search.includes('debug')){
  document.getElementById('fps').textContent=
  frames+' FPS · '+renderer.info.render.calls+' draws · '+
  Math.round(renderer.info.render.triangles/1000)+'k tris';
  frames=0;fpsT=0;}
 renderer.render(scene,camera);
}
updateHUD();animate();
// shot staging + test hooks
const shot=new URLSearchParams(location.search).get('shot');
if(shot){
 document.getElementById('menu').style.display='none';mode='play';
 state.stage=2;state.towers[0]=true;setTower(towerObjs[0],true);state.coins=460;
 const spots={1:[3,102,-.3,.16,8.8],2:[2,46,-.2,.2,15],
  3:[118,-62,-1.37,.24,14],4:[0,182,0,.32,19],
  5:[6,158,3,.22,9],6:[-96,-112,-.64,.22,11],
  7:[16,-34,.3,.22,11],8:[-46,182,-2.5,.22,11]};
 const s=spots[shot]||spots[1];
 player.x=s[0];player.z=s[1];player.yaw=s[2];player.pitch=s[3];player.dist=s[4];
 player.y=groundH(player.x,player.z);
 playerG.position.set(player.x,player.y,player.z);
 playerG.rotation.y=Math.PI-player.yaw; // back to camera, any yaw
 camera.position.set(player.x-Math.sin(player.yaw)*player.dist,
  player.y+8,player.z+Math.cos(player.yaw)*player.dist);
 if(shot==='4'){state.stage=8;toggleMap();}
 updateHUD();drawMap(document.getElementById('minimap'),false);
}
window.RUST={scene,get state(){return state;},player,
 counts:{buildings:BUILDINGS.length,robots:npcs.length+1,vehicles:vehicles.length,
  collectibles:collectibles.length,trees:treeCount+pineCount,lamps:lampCount,colliders:colliders.length},
 teleport(x,z){player.x=x;player.z=z;player.y=groundH(x,z);},
 start(){startGame(true);},interact,
 advance(){if(state.stage===0){state.stage=1;}
  else if(state.stage>=1&&state.stage<=6){
   state.towers[state.stage-1]=true;setTower(towerObjs[state.stage-1],true);state.stage++;}
  else if(state.stage===7)state.stage=8;updateHUD();return state.stage;},
 renderInfo:()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles})};
