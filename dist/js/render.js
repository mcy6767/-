(function(){
"use strict";
// Shared camera depth transform for scene geometry, footprints and particles.
const cameraDepth = `float cameraDepth(float z){
  const float nearPlane=.07, farPlane=1200.;
  return ((farPlane+nearPlane)*z-2.*nearPlane*farPlane)/(farPlane-nearPlane);
}`;
const renderWidths=[3840,2560,2240,1920,1664,1472,1360,1280,1152,1024,896];
  const phoneWidths=[1680,1536,1440,1344,1248,1152,1056,972,880,776,672];
const tintCache=new Map();
function rgb(hex){
  if(!tintCache.has(hex)){const n=parseInt(hex.slice(1),16);tintCache.set(hex,[(n>>16)/255,(n>>8&255)/255,(n&255)/255]);}
  return tintCache.get(hex);
}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function unit(a){const length=Math.hypot(...a)||1;return a.map(k=>k/length);}
function spatialMesh(data,stride,padding,groundEnd){
  const triangleSize=stride*3, tiles=new Map();
  for(let i=0;i<data.length;i+=triangleSize){
    const tileSize=i<groundEnd?78:22;
    const b=i+stride,c=b+stride;
    const x=Math.floor((data[i]+data[b]+data[c])/(3*tileSize));
    const z=Math.floor((data[i+2]+data[b+2]+data[c+2])/(3*tileSize));
    const key=x+z*1024+(i<groundEnd?0:10000000);
    let tile=tiles.get(key);
    if(!tile){
      tile={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],triangles:[]};
      tiles.set(key,tile);
    }
    tile.triangles.push(i);
    for(let axis=0;axis<3;axis++){
      tile.min[axis]=Math.min(tile.min[axis],data[i+axis],data[b+axis],data[c+axis]);
      tile.max[axis]=Math.max(tile.max[axis],data[i+axis],data[b+axis],data[c+axis]);
    }
  }
  const vertices=new Float32Array(data.length),chunks=[];
  const ground=groundEnd?new Uint8Array(data.length/stride):null;
  let cursor=0;
  for(const key of [...tiles.keys()].sort((a,b)=>a-b)){
    const {min,max,triangles}=tiles.get(key),start=cursor/stride;
    for(const i of triangles){
      if(i<groundEnd)ground.fill(1,cursor/stride,cursor/stride+3);
      for(let j=i;j<i+triangleSize;j++)vertices[cursor++]=data[j];
    }
    chunks.push({
      ground:key<5000000,start,end:cursor/stride,
      center:min.map((n,axis)=>(n+max[axis])*.5),
      radius:min.map((n,axis)=>(max[axis]-n)*.5+padding),
    });
  }
  return {vertices,chunks,ground};
}
function clipPlane(normal,origin,limit=0){
  const [x,y,z]=normal;
  return {normal,len:Math.hypot(x,y,z),extent:normal.map(Math.abs),offset:limit-(x*origin[0]+y*origin[1]+z*origin[2])};
}
function intersectsView(chunk,planes){
  const [x,y,z]=chunk.center,[rx,ry,rz]=chunk.radius;
  for(const {normal:[a,b,c],extent:[u,v,w],offset} of planes){
    if(a*x+b*y+c*z+offset+u*rx+v*ry+w*rz<0)return false;
  }
  return true;
}
  // The GPU needs 32-bit attributes. Keep a separate, precise XYZ stream
  // while building walkable surfaces, then let the collision grid own it.
  class SceneBuffer {
    constructor(vertexCount,stride){
      this.length=0;
      this.values=new Float32Array(vertexCount*stride);
      if(stride===9)this.positions=new Float64Array(vertexCount*3);
    }
    grow(array,size){
      const larger=new array.constructor(Math.max(size,Math.ceil(array.length*1.25)));
      larger.set(array);
      return larger;
    }
    push(...values){
      const size=this.length+values.length;
      if(size>this.values.length)this.values=this.grow(this.values,size);
      this.values.set(values,this.length);
      if(this.positions){
        if(size/3>this.positions.length)this.positions=this.grow(this.positions,size/3);
        let k=this.length/3;
        for(let j=0;j<values.length;j+=9){
          this.positions[k++]=values[j];
          this.positions[k++]=values[j+1];
          this.positions[k++]=values[j+2];
        }
      }
      this.length=size;
    }
    view(){return this.values.subarray(0,this.length);}
  }
class Builder {
  constructor(){this.data=[];}
  tri(a,b,c,color){const n=unit(cross(b.map((x,i)=>x-a[i]),c.map((x,i)=>x-a[i])));const t=rgb(color);for(const p of [a,b,c])this.data.push(...p,...n,...t);}
  triSmooth(a,b,c,na,nb,nc,ca,cb,cc){
    const ta=Array.isArray(ca)?ca:rgb(ca);
    const tb=cb?(Array.isArray(cb)?cb:rgb(cb)):ta;
    const tc=cc?(Array.isArray(cc)?cc:rgb(cc)):ta;
    this.data.push(...a,...na,...ta,...b,...nb,...tb,...c,...nc,...tc);
  }
  quad(a,b,c,d,color){this.tri(a,b,c,color);this.tri(a,c,d,color);}
  box(x,y,z,w,h,d,color,yaw=0){
    const s=Math.sin(yaw),c=Math.cos(yaw);
    const p=(i,j,k)=>[x+i*w*c+k*d*s,y+j*h,z-i*w*s+k*d*c];
    const a=p(-.5,0,-.5),b=p(.5,0,-.5),e=p(.5,0,.5),f=p(-.5,0,.5);
    const A=p(-.5,1,-.5),B=p(.5,1,-.5),E=p(.5,1,.5),F=p(-.5,1,.5);
    this.quad(a,A,B,b,color);this.quad(b,B,E,e,color);this.quad(e,E,F,f,color);this.quad(f,F,A,a,color);this.quad(A,F,E,B,color);this.quad(a,b,e,f,color);
  }
  column(x,y,z,r,R,h,sides,color,yaw=0){
    for(let i=0;i<sides;i++){const a=yaw+i*2*Math.PI/sides,b=yaw+(i+1)*2*Math.PI/sides;
      const p=(v,t,H)=>[x+Math.cos(v)*t,y+H,z+Math.sin(v)*t];
      const a0=p(a,r,0),a1=p(a,R,h),b0=p(b,r,0),b1=p(b,R,h);
      this.quad(a0,a1,b1,b0,color);this.tri([x,y+h,z],b1,a1,color);
    }
  }
  beam(a,b,width,color){
    const f=unit(b.map((x,i)=>x-a[i])),u=unit(cross(f,Math.abs(f[1])>.95?[1,0,0]:[0,1,0])),v=cross(f,u);
    const ring=p=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([s,t])=>p.map((x,i)=>x+(s*u[i]+t*v[i])*width/2));
    const A=ring(a),B=ring(b);for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(A[i],B[i],B[j],A[j],color);}this.quad(...A,color);this.quad(...B.reverse(),color);
  }
}
class SwayBuilder extends Builder {
  constructor(){super();this.weights=[0,0,0];this.phase=0;}
  setSway(weights,phase=0){
    this.weights=Array.isArray(weights)?weights:[weights,weights,weights];
    this.phase=phase;
  }
  tri(a,b,c,color){
    const n=unit(cross(b.map((x,i)=>x-a[i]),c.map((x,i)=>x-a[i])));const t=rgb(color);
    const pts=[a,b,c];
    for(let i=0;i<3;i++)this.data.push(...pts[i],...n,...t,this.weights[i]||0,this.phase);
  }
}

// Shared by the color and depth passes so deformed leaves cast matching shadows.
const foliageSway=`
vec2 swayFoliage(inout vec3 p,out float gust){
  float windStrength=1.+haze*2.1;
  gust=sin(time*2.15+p.x*.15+p.z*.13+aSway.y)*.55
    +sin(time*5.1+p.x*.42+p.z*.31+aSway.y*1.7)*.32+.24;
  float amp=aSway.x*aSway.x*(.075+.14*windStrength);
  vec2 relXZ=p.xz-traveler.xz;
  float height=p.y-traveler.y, distance2=dot(relXZ,relXZ);
  vec2 deflect=vec2(0.);
  // The smoothstep envelope is zero outside this volume.
  if(distance2<1.48*1.48 && height>-.35 && height<2.25){
    float dXZ=sqrt(distance2);
    float inHeight=smoothstep(-.35,.25,height)*(1.-smoothstep(1.35,2.25,height));
    float prox=(1.-smoothstep(.18,1.48,dXZ))*inHeight;
    float speed=length(travelerVel.xz);
    vec2 pushDir=dXZ>.02?relXZ/dXZ:normalize(travelerVel.xz+vec2(.01,1.));
    vec2 moveDir=speed>.15?travelerVel.xz/speed:vec2(0.);
    float wake=sin(time*10.2-dXZ*4.0+aSway.y)*exp(-dXZ*.85)*min(speed*.15,1.);
    float bend=prox*(.48+.30*min(speed*.18,1.))*aSway.x;
    deflect=pushDir*bend+moveDir*prox*(.24*min(speed*.2,1.)+.18*wake)*aSway.x;
  }
  p.x+=gust*amp*.65+deflect.x;
  p.z+=gust*amp*1.25+deflect.y;
  p.y-=abs(gust)*amp*.18+length(deflect)*.42;
  return deflect;
}`;
const meshRotation=`
mat3 meshRotation(){
  float s=sin(angle),c=cos(angle),st=sin(tilt),ct=cos(tilt),sb=sin(bank),cb=cos(bank);
  mat3 rot=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
  mat3 joint=mat3(cb,sb,0.,-sb,cb,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,ct,st,0.,-st,ct);
  return rot*joint;
}`;

const shadowVert=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=3) in vec2 aSway;
uniform vec3 offset,traveler,travelerVel,shCenter,lRight,lUp,lDir;
uniform float angle,tilt,bank,time,haze;uniform int mode;
${meshRotation}
${foliageSway}
void main(){
  vec3 pos=aPos+offset;
  if(angle!=0. || tilt!=0. || bank!=0.)pos=meshRotation()*aPos+offset;
  if(mode==7 && aSway.x>.001){
    float gust;
    swayFoliage(pos,gust);
  }
  vec3 r=pos-shCenter;
  gl_Position=vec4(dot(r,lRight)/52.,dot(r,lUp)/52.,-dot(r,lDir)/95.,1.);
}`;

const shadowFrag=`#version 300 es
precision highp float;
void main(){}`;

const sceneVert=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec3 aColor; layout(location=3) in vec2 aSway;
layout(location=4) in float aGround;
uniform vec3 eye,forward,right,up,offset,traveler,travelerVel,shCenter,lRight,lUp,lDir;uniform vec2 lens,spring;uniform float angle,tilt,bank,time,haze,riftOpen;uniform int mode;uniform float firePulse;uniform vec2 foxPose;
out vec3 pos,norm,col,vShadowCoord;
flat out float trackId,terrainFace;
${cameraDepth}
${meshRotation}
${foliageSway}
void main(){
  trackId=aSway.x;
  terrainFace=aGround;
  pos=aPos+offset;norm=aNormal;col=aColor;
  if(mode==22) {
    vec3 local=aPos;
    vec2 neck=local.xz-vec2(0.,-.33);
    float look=foxPose.x*smoothstep(.25,.56,-local.z)*smoothstep(.31,.55,local.y);
    local.xz=mat2(cos(look),sin(look),-sin(look),cos(look))*neck+vec2(0.,-.33);
    float leg=(1.-smoothstep(.08,.36,local.y))*sign(local.x*local.z);
    local.z+=foxPose.y*leg*.17;
    local.y+=max(0.,foxPose.y*leg)*.09;
    local.x+=smoothstep(.4,1.3,local.z)*sin(time*3.4)*.13;
    pos=local+offset;
  }
  if(mode==23)pos.y+=aPos.x*sin(time*2.6+aPos.z)*.11*sign(aPos.x);
  if(angle!=0. || tilt!=0. || bank!=0.){
    mat3 rotation=meshRotation();
    pos=rotation*(pos-offset)+offset;
    norm=rotation*aNormal;
  }
  if(mode==15)col=vec3(aSway,0.);
  if(mode==7 && aSway.x>.001){
    float gust;
    vec2 deflect=swayFoliage(pos,gust);
    norm=normalize(norm+vec3(gust*aSway.x*.22+deflect.x*.75,0.,gust*aSway.x*.34+deflect.y*.75));
  }
  if(mode==10){
    float side=sign(aPos.x-6.);
    float curl=time*4.2+aPos.y*2.1+abs(aPos.x-6.)*.85;
    pos.x+=side*(4.4*riftOpen+.14*sin(curl));
    pos.y+=.11*sin(curl)+riftOpen*.42*cos(curl);
    pos.z+=.26*cos(curl)+riftOpen*.8*sin(curl);
  }
  if(mode==5){
    float radius=length(pos.xz-spring);
    pos.y+=.012*sin(radius*10.-time*3.2)+.007*sin(dot(pos.xz,vec2(4.,2.))+time);
  }
  if(mode==8){
    float hNorm=clamp(aPos.y/.96,0.,1.);
    float wave=sin(time*11.5+aPos.y*6.2+aPos.x*8.0)*.085*hNorm;
    float waveZ=cos(time*9.8+aPos.y*5.4+aPos.z*7.5)*.075*hNorm;
    pos.x+=wave; pos.z+=waveZ;
    pos.y+=sin(time*14.+aPos.x*5.)*.04*hNorm;
    if(offset.z>-30.)pos.y+=firePulse*hNorm*.87;
  }
  vec3 rSh=pos-shCenter;
  vShadowCoord=vec3(dot(rSh,lRight)/104.+.5,dot(rSh,lUp)/104.+.5,(-dot(rSh,lDir)/95.)*.5+.5);
  vec3 rel=pos-eye;float depth=dot(rel,forward);
  gl_Position=vec4(dot(rel,right)*lens.x,dot(rel,up)*lens.y,cameraDepth(depth),depth);
}`;

// Shared Journey-inspired atmospheric scattering, horizon mist, and moving desert dust bank.
const desertAtmosphere=`
float sandTransmission(float dist,float wind,float time){
  float density=.122+.018*sin(time*.73)+.009*sin(time*1.61);
  float cover=1.-pow(1.-wind,3.);
  return mix(1.,exp(-max(0.,dist-5.)*density*wind),cover);
}
vec3 sandBank(vec3 ray,vec3 eye,float time,float tod){
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 dust=mix(vec3(.86,.60,.36),vec3(.74,.40,.22),dusk);
  dust=mix(dust,vec3(.14,.15,.22),night);
  float across=ray.x*8.+ray.z*2.+eye.x*.057+eye.z*.012-time*.57;
  float billow=sin(across+sin(ray.y*9.-time*.31))*.055
              +sin(across*2.7+ray.y*14.-time*.36)*.024;
  return dust*(1.+billow+.09*ray.y);
}
vec3 biomeHorizonColor(float desert,float gobi,float haze,float dusk,float night){
  vec3 h=mix(vec3(.78,.89,.97),vec3(1.02,.79,.56),desert);
  h=mix(h,vec3(.96,.70,.56),gobi);
  h=mix(h,vec3(1.06,.56,.34),dusk*.82);
  h=mix(h,vec3(.96,.74,.48),haze*.55);
  h=mix(h,vec3(.08,.13,.25),night*.94);
  return h;
}`;

const sceneFrag=`#version 300 es
precision highp float;precision highp int;
in vec3 pos,norm,col,vShadowCoord;
flat in float trackId,terrainFace;
uniform vec3 trailWindow,offset;
uniform sampler2D uShadowMap;
uniform vec3 eye,scanOrigin,feet[2],traveler,chest,relicPos,firePos,sundialPos,gatePos;
uniform vec2 spring;
uniform vec3 sandPlane;
uniform float time,haze,sandWind,scanAge,waterFill,shadowY,tod,hasShadow,heartPulse;
uniform float avatarFade;
uniform float firePulse,iceSpan,iceFlash,detailLevel;
uniform float seepFill,channelFill,springScale;
uniform int mode;
out vec4 pixel;
${desertAtmosphere}
float hash(vec2 v){return fract(sin(dot(v,vec2(23.14,91.7)))*4313.7);}
vec2 hash22(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.xx+p3.yz)*p3.zy);
}
float noise2(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
// Single-pass analytical value noise + exact (dx, dz) gradient for artifact-free procedural normal maps
vec3 noiseGrad(vec2 p){
  vec2 i=floor(p), f=fract(p);
  vec2 u=f*f*(3.-2.*f);
  vec2 du=6.*f*(1.-f);
  float a=hash(i), b=hash(i+vec2(1.,0.)), c=hash(i+vec2(0.,1.)), d=hash(i+1.);
  float k1=b-a, k2=c-a, k3=a-b-c+d;
  return vec3(a+k1*u.x+k2*u.y+k3*u.x*u.y, du.x*(k1+k3*u.y), du.y*(k2+k3*u.x));
}
float fbm2(vec2 p){return noise2(p)*.58+noise2(p*2.07+vec2(3.7,1.9))*.28+noise2(p*4.19-vec2(1.4,5.2))*.14;}
// Fast Voronoi cell-edge distance & analytical world-space bevel direction for Gobi dry-earth cracks
vec3 dryEarthVoronoi(vec2 p){
  vec2 n=floor(p), f=fract(p);
  float md1=8., md2=8.;
  vec2 mr1=vec2(0.), mr2=vec2(1.,0.);
  for(int j=-1;j<=1;j++){
    for(int i=-1;i<=1;i++){
      vec2 g=vec2(float(i),float(j));
      vec2 o=.14+.72*hash22(n+g);
      vec2 r=g+o-f;
      float d=dot(r,r);
      if(d<md1){md2=md1;mr2=mr1;md1=d;mr1=r;}
      else if(d<md2){md2=d;mr2=r;}
    }
  }
  vec2 bevelDir=normalize(mr2-mr1+vec2(1e-5));
  return vec3(sqrt(md2)-sqrt(md1),bevelDir);
}
void main(){
  if(avatarFade>0. && hash(floor(gl_FragCoord.xy))<avatarFade)discard;
  if(mode==20){
    float progress=1.-abs(pos.x+4.)*.1;
    float edge=iceSpan-progress;
    if(edge<0.)discard;
    if(iceSpan<1. && hash(floor(gl_FragCoord.xy))>smoothstep(-.01,.105,edge))discard;
    float u=abs(pos.z+46.);
    float cell=abs(fract((pos.x+14.)*.6)-.5);
    float etch=1.-smoothstep(.009,.034,abs(cell+u*.28-.39));
    float gold=max(step(.09,col.r-col.b),max(etch*.88,step(1.37,u)));
    float wave=.5+.5*sin(pos.x*2.8+time*2.5+2.*sin(pos.z*6.));
    vec3 crystal=mix(vec3(.048,.265,.409),vec3(.22,.77,.86),.28+.49*wave);
    crystal+=vec3(.06,.19,.22)*(1.-smoothstep(.008,.047,.5-cell));
    vec3 edgeCol=mix(crystal,vec3(1.19,.87,.34),gold);
    edgeCol+=vec3(.065,.149,.224)*pow(1.-abs(dot(normalize(norm),normalize(eye-pos))),3.);
    edgeCol+=vec3(.52,.94,1.27)*(1.-smoothstep(.01,.12,edge))*(1.-step(.9999,iceSpan));
    pixel=vec4(edgeCol+iceFlash*vec3(.34,.62,.7),1.);return;
  }
  if(mode==21){
    float y=pos.y-offset.y;
    float tail=sin(1.85*y-time*6.+5.*col.r);
    float alpha=smoothstep(-.15,.42,y)*(1.-smoothstep(7.5,11.3,y));
    alpha*=.42+.31*tail;
    pixel=vec4(mix(vec3(.29,1.2,1.33),vec3(1.26,1.08,.56),col.r),alpha);return;
  }
  if(mode==15){
    float h=col.x,phase=col.y,flow=pos.x-time*8.4;
    float cloud=noise2(vec2(flow*.10+phase,pos.z*.28+h*1.25));
    float filaments=noise2(vec2(flow*.29+phase,h*5.1+pos.z*.36));
    float wispDetail=noise2(vec2(flow*.56+phase*1.7,h*7.8-pos.z*.22));
    float core=.31+.16*sin(flow*.31+phase)+.11*(filaments-.5);
    float vertical=(h-core)*4.2;
    float plume=exp(-vertical*vertical)*smoothstep(0.,.11,h)*(1.-smoothstep(.72,1.,h));
    float envelope=smoothstep(.20,.68,cloud)*(.42+.42*filaments+.16*wispDetail);
    float range=length(pos.xz-eye.xz);
    float fade=smoothstep(1.3,4.5,range)*(1.-smoothstep(29.,55.,range));
    float sunlit=smoothstep(.28,.68,filaments*.72+wispDetail*.28);
    vec3 dustColor=mix(vec3(.56,.34,.18),vec3(1.64,1.22,.69),sunlit);
    dustColor=mix(dustColor,mix(vec3(.18,.20,.30),vec3(.66,.62,.72),sunlit),smoothstep(.45,1.,tod));
    float incidence=abs(dot(normalize(norm),normalize(eye-pos)));
    pixel=vec4(dustColor,sandWind*fade*plume*envelope*sandTransmission(range,sandWind,time)*(.40+.56*smoothstep(.025,.25,incidence)));
    return;
  }
  vec3 n=normalize(norm);if(!gl_FrontFacing)n=-n;
  vec3 geomN=n;
  vec3 baseCol=col;
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 sunDir=normalize(mix(mix(vec3(-.44,.46,-.74),vec3(-.68,.15,-.72),dusk),vec3(.32,.56,-.76),night));
  vec3 skySunDir=normalize(mix(vec3(-.44,.29,-.78),vec3(-.68,.09,-.72),dusk));
  vec3 viewDir=normalize(eye-pos);
  float dist=length(eye-pos);
  float zoneWarp=(noise2(pos.xz*.03)-.5)*14.;
  float snowZone=smoothstep(-158.,-108.,pos.z+zoneWarp);
  float gobiZone=1.-smoothstep(-388.,-320.,pos.z+zoneWarp*.9);
  float sandZone=(1.-snowZone)*(1.-gobiZone);

  // Material classification from vertex color & smooth slope
  float minC=min(baseCol.r,min(baseCol.g,baseCol.b));
  float maxC=max(baseCol.r,max(baseCol.g,baseCol.b));
  float isSnowSurf=snowZone*smoothstep(.52,.70,minC)*smoothstep(.24,.50,geomN.y);
  float isSandSurf=sandZone*smoothstep(.08,.22,baseCol.r-baseCol.b)*smoothstep(.24,.52,geomN.y);
  float isGobiGround=gobiZone*smoothstep(.42,.74,geomN.y)*(1.-smoothstep(.76,.94,minC));
  // Bronze/brass strictly on saturated low-blue metallic colors; terrain gravel/sand/strata never qualify
  float isBronze=smoothstep(.58,.72,baseCol.r)*smoothstep(.34,.46,baseCol.g)*(1.-smoothstep(.34,.43,baseCol.b))*smoothstep(.34,.44,baseCol.r-baseCol.b)*(1.-isSandSurf)*(1.-gobiZone*step(.0,geomN.y)*smoothstep(.7,.95,geomN.y));
  float isVerdigris=smoothstep(.06,.16,baseCol.g-baseCol.r)*smoothstep(.04,.14,baseCol.b-baseCol.r)*(1.-smoothstep(.72,.92,maxC));
  float isRockWall=(1.-smoothstep(.44,.82,geomN.y))*(1.-isBronze*.85)*(1.-isSnowSurf*.85);

  // Next-level Journey procedural world-space ground materials & derivative normal maps
  float rippleCrest=0.;
  float snowRidge=0.;
  float gobiRough=0.;
  float slopeBaseAO=1.;
  if(mode==0&&detailLevel>.5){
    float macroFade=1.-smoothstep(28.,92.,dist);
    float nearFade=1.-smoothstep(9.,46.,dist);
    float closeFade=1.-smoothstep(6.,28.,dist);

    // 1. SNOWFIELD: Wind-sculpted sastrugi drifts, powder micro-grain & subtle windward ice-crust ridges
    if(isSnowSurf>.10 && macroFade>.01){
      vec3 swWarp=noiseGrad(pos.xz*.11);
      // Sweeping asymmetric wind-packed snowdrifts (sastrugi)
      vec2 driftDir=vec2(.84,.54);
      float sPhase=dot(pos.xz,driftDir)*1.15+swWarp.x*3.6+sin(pos.z*.08)*.9;
      float sWave=sin(sPhase)+.28*sin(2.*sPhase-.5);
      float sDeriv=cos(sPhase)+.56*cos(2.*sPhase-.5);
      vec2 sGrad=(driftDir*1.15+swWarp.yz*3.6)*sDeriv;
      // Secondary wind-etched ripples + fine crisp powder grain
      vec3 fineSnow=nearFade>.01?noiseGrad(pos.xz*2.4+vec2(swWarp.x*1.2)):vec3(.5,0.,0.);
      vec3 microPow=closeFade>.01?noiseGrad(pos.xz*7.2):vec3(.5,0.,0.);
      vec2 totalGrad=sGrad*.062*macroFade+fineSnow.yz*.055*nearFade+microPow.yz*.032*closeFade;
      n=normalize(n+vec3(-totalGrad.x,0.,-totalGrad.y)*isSnowSurf);
      snowRidge=smoothstep(.15,.85,sWave*.5+.5)*isSnowSurf*macroFade;
      // Subtle icy-cerulean hollow tint vs sunlit powdery cream ridge
      vec3 snowMicro=mix(vec3(.92,.97,1.04),vec3(1.03,1.02,1.00),smoothstep(-.6,.75,sWave)*.65+fineSnow.x*.35);
      baseCol*=mix(vec3(1.),snowMicro,isSnowSurf*(.55*macroFade+.25*nearFade));
    }

    // 2. DESERT SAND: Organic two-scale domain-warped curved wind ripples (zero parallel-stripe look!)
    if(isSandSurf>.10 && macroFade>.01){
      vec3 wMacro=noiseGrad(pos.xz*.075+vec2(2.3,-1.7));
      // Broad sweeping sand swells bending with the dune wind
      vec2 broadDir=vec2(.76,.65);
      float bPhase=dot(pos.xz,broadDir)*.62+wMacro.x*4.4+sin(pos.x*.055-pos.z*.045)*1.5;
      float bWave=sin(bPhase)+.24*sin(2.*bPhase-.65);
      float bDeriv=cos(bPhase)+.48*cos(2.*bPhase-.65);
      vec2 bGrad=(broadDir*.62+wMacro.yz*4.4)*bDeriv*.078*macroFade;

      // Fine organic branching wind-ripples with asymmetric sunlit/slip-face profile
      vec2 rGrad=vec2(0.);
      float rTrough=.5;
      if(nearFade>.01){
        vec3 wFine=noiseGrad(pos.xz*.34+vec2(wMacro.x*1.8,-wMacro.x*1.4));
        // Gently curve ripple angle across the basin so ripples sweep organically


        float rPhase=dot(pos.xz,vec2(4.65,2.16))+wMacro.x*6.2+wFine.x*3.4+sin(pos.x*.22+pos.z*.31)*2.8;
        float rWave=sin(rPhase)+.32*sin(2.*rPhase-.58);
        float rDeriv=cos(rPhase)+.64*cos(2.*rPhase-.58);
        // Distance-smooth anti-aliasing attenuation for crisp, Moire-free ripples
        float rippleAA=nearFade*(1.-smoothstep(18.,44.,dist));
        vec2 dp=vec2(4.65,2.16)+wMacro.yz*6.2+wFine.yz*3.4;
        rGrad=dp*(rDeriv*.028*rippleAA);
        rTrough=rWave*.5+.5;
        rippleCrest=smoothstep(.2,.85,rTrough)*isSandSurf*rippleAA;
        // Subtle warm golden crest vs richer apricot slip-trough micro-albedo
        baseCol*=mix(vec3(.946,.90,.84),vec3(1.05,1.02,.96),mix(.5,rTrough,rippleAA*.85));
      }
      // Subtle micro-grain wind sand texture very close to feet
      vec2 gGrad=closeFade>.01?noiseGrad(pos.xz*9.5).yz*.024*closeFade:vec2(0.);
      vec2 sandGrad=bGrad+rGrad+gGrad;
      n=normalize(n+vec3(-sandGrad.x,0.,-sandGrad.y)*isSandSurf);
      baseCol*=mix(.965,1.035,smoothstep(-.7,.8,bWave)*macroFade*isSandSurf);
    }

    // 3. GOBI GROUND: Gravel pavement with compact sand between the stones.
    if(terrainFace>.5 && isGobiGround>.10 && macroFade>.01){
      vec3 gMacro=noiseGrad(pos.xz*.095-vec2(1.4,3.2));
      float driftPatch=smoothstep(.46,.80,gMacro.x*.72+noise2(pos.xz*.26)*.28);
      baseCol*=mix(vec3(1.),mix(vec3(.94,.96,.98),vec3(1.10,1.05,.94),driftPatch),macroFade*isGobiGround);

      if(nearFade>.01){
        vec3 aggregate=noiseGrad(pos.xz*2.85);
        float silt=1.-smoothstep(2.4,7.2,length((pos.xz-spring)*vec2(.83,1.12)));
        silt*=smoothstep(.87,.99,geomN.y)*smoothstep(.26,.65,gMacro.x*.55+aggregate.x*.45);
        float gravel=(1.-driftPatch*.65)*(1.-silt*.78)*isGobiGround;
        vec2 relief=aggregate.yz*.095*nearFade*gravel;
        baseCol*=1.+(aggregate.x-.5)*.15*gravel*nearFade;
        gobiRough=gravel*nearFade*.66;

        if(closeFade>.01){
          // Jittered stone centers leave gaps of fine grit rather than connecting into a network.
          mat2 grainAxes=mat2(.91,-.414,.414,.91);
          vec2 uv=grainAxes*pos.xz*6.2;
          vec2 cell=floor(uv),seed=hash22(cell+vec2(17.3,5.2));
          vec2 offset=(fract(uv)-(.34+.32*seed))*vec2(.9+.35*seed.y,1.12);
          float radius=mix(.12,.24,seed.x),f=length(offset);
          float flake=(1.-smoothstep(radius-.045,radius+.028,f))*smoothstep(.28,.47,fract(seed.x+seed.y));
          float stone=flake*gravel*closeFade;
          vec3 chips=mix(vec3(.67,.72,.77),vec3(1.22,1.13,.98),smoothstep(.15,.85,seed.y));
          baseCol*=mix(vec3(1.),chips,stone*.80);
          baseCol*=1.+(noise2(pos.xz*16.)-.5)*.13*closeFade;
          relief-=transpose(grainAxes)*offset*(stone*1.18);

          // Only the exposed silt directly around the spring can show shallow cracks.
          float clay=silt*closeFade*(1.-smoothstep(.02,.6,waterFill));
          if(clay>.075){
            vec3 edge=dryEarthVoronoi(pos.xz*1.95+vec2(gMacro.x*.48,-gMacro.x*.38));
            float fineCrack=1.-smoothstep(.018,.06,edge.x);
            baseCol*=mix(vec3(1.),vec3(.74,.68,.60),fineCrack*clay*.70);
            relief-=edge.yz*(smoothstep(.015,.055,edge.x)*(1.-smoothstep(.055,.12,edge.x))*clay*.09);
          }
        }
        n=normalize(n+vec3(-relief.x,0.,-relief.y));
      }
    }

    // 4. CANYON WALLS & MESAS: Crisp triplanar-like sedimentary sandstone strata & erosion rills
    if(isRockWall>.10){
      float wallFade=1.-smoothstep(45.,220.,dist);
      float strataWarp=fbm2(pos.xz*.095)*2.9+sin(pos.x*.14-pos.z*.11)*.65;
      float yCoord=pos.y*1.95+strataWarp;
      // Macro mineral strata + crisp thin shale laminations
      float sMacro=sin(yCoord)*.55+sin(yCoord*2.35+1.1)*.30+sin(yCoord*4.9-.7)*.15;
      float sFine=nearFade>.01?sin(yCoord*7.5+noise2(pos.xz*.45)*2.2):0.;
      float canyonMask=max(gobiZone,sandZone*.82)*(1.-snowZone*.75);
      vec3 strataLow=mix(vec3(.82,.78,.82),vec3(.84,.72,.68),canyonMask);
      vec3 strataHigh=mix(vec3(1.06,1.04,1.02),vec3(1.12,1.03,.92),canyonMask);
      float bandT=smoothstep(-.65,.78,sMacro);
      baseCol*=mix(vec3(1.),mix(strataLow,strataHigh,bandT)*(1.+sFine*.045*nearFade),isRockWall*(.45+.55*canyonMask)*wallFade);
      // Vertical wind/water erosion rills along rock faces (triplanar horizontal coord = x+z)
      vec3 rill=nearFade>.01?noiseGrad(vec2((pos.x+pos.z)*.48,pos.y*.14)):vec3(.5,0.,0.);
      float groove=(cos(yCoord)*.11+cos(yCoord*2.35+1.1)*.055)*isRockWall*wallFade;
      vec3 wallPerturb=vec3(rill.y*.065*nearFade,groove,rill.z*.045*nearFade);
      n=normalize(n+wallPerturb*isRockWall);
      // Subtle ambient occlusion darkening where steep slopes meet the basin floor
      slopeBaseAO=1.-.14*smoothstep(.25,.75,isRockWall)*smoothstep(.35,.75,geomN.y);
    }
  }

  float ndl=dot(n,sunDir);
  float wrapLight=clamp((ndl+.30)/1.30,0.,1.);
  float sharpLight=max(ndl,0.);
  float ndv=max(0.,dot(n,viewDir));
  vec3 halfVec=normalize(sunDir+viewDir);
  float ndh=max(0.,dot(n,halfVec));

  // Soft 9-tap rotated disk PCF directional shadow lookup (Sun & Night Moon)
  float dirShadow=1.;
  if(hasShadow>.5 && mode!=5 && mode!=8 && mode!=19 && dist<62.){
    vec2 suv=vShadowCoord.xy;
    float boxFade=1.-smoothstep(.80,.97,max(abs(suv.x-.5),abs(suv.y-.5))*2.);
    if(boxFade>.01 && vShadowCoord.z>.001 && vShadowCoord.z<.999){
      float bias=max(.0022,.0056*(1.-sharpLight));
      float cur=vShadowCoord.z-bias;
      vec2 tx=vec2(1.25/1536.);
      float sh=step(cur,texture(uShadowMap,suv).r)*1.4;
      sh+=step(cur,texture(uShadowMap,suv+vec2(tx.x,0.)).r);
      sh+=step(cur,texture(uShadowMap,suv-vec2(tx.x,0.)).r);
      sh+=step(cur,texture(uShadowMap,suv+vec2(0.,tx.y)).r);
      sh+=step(cur,texture(uShadowMap,suv-vec2(0.,tx.y)).r);
      sh+=step(cur,texture(uShadowMap,suv+vec2(tx.x,tx.y)*.72).r)*.85;
      sh+=step(cur,texture(uShadowMap,suv+vec2(-tx.x,tx.y)*.72).r)*.85;
      sh+=step(cur,texture(uShadowMap,suv+vec2(tx.x,-tx.y)*.72).r)*.85;
      sh+=step(cur,texture(uShadowMap,suv+vec2(-tx.x,-tx.y)*.72).r)*.85;
      float pcf=sh/8.8;
      dirShadow=mix(1.,mix(.28,1.,pcf),boxFade);
    }
  }

  // Painterly Journey hemisphere GI: warm sun key + cool colored shadows + warm desert bounce
  vec3 skyFill=mix(vec3(.50,.62,.84),vec3(.48,.68,.88),snowZone);
  skyFill=mix(skyFill,vec3(.52,.50,.76),gobiZone);
  skyFill=mix(skyFill,vec3(.64,.42,.50),dusk*.65);
  skyFill=mix(skyFill,vec3(.12,.19,.36),night);

  vec3 groundBounce=mix(vec3(.58,.38,.22),vec3(.34,.48,.62),snowZone);
  groundBounce=mix(groundBounce,vec3(.46,.30,.26),gobiZone);
  groundBounce=mix(groundBounce,vec3(.52,.28,.20),dusk*.55);
  groundBounce=mix(groundBounce,vec3(.07,.10,.18),night);

  vec3 hemi=mix(groundBounce,skyFill,n.y*.5+.5);

  vec3 sunTint=mix(vec3(.94,.68,.38),vec3(.80,.78,.70),snowZone);
  sunTint=mix(sunTint,vec3(.96,.62,.38),gobiZone*.45);
  sunTint=mix(sunTint,vec3(1.18,.58,.28),dusk*.78);
  sunTint=mix(sunTint,vec3(.24,.34,.56),night);

  // Colored atmospheric shadow tint (glacial cerulean on snow, warm violet-plum on desert, deep indigo in Gobi)
  vec3 shadowTint=mix(vec3(.66,.48,.58),vec3(.44,.64,.90),snowZone);
  shadowTint=mix(shadowTint,vec3(.52,.44,.64),gobiZone);
  shadowTint=mix(shadowTint,vec3(.44,.48,.68),night);
  vec3 shadowMix=mix(shadowTint,vec3(1.),dirShadow);

  // Stylized Fresnel rim lighting so characters & monumental silhouettes glow against the sky
  float backlit=pow(clamp(dot(viewDir,-sunDir)*.5+.5,0.,1.),2.2);
  float rimPow=mode==6?2.35:3.1;
  float rim=pow(1.-ndv,rimPow);
  vec3 rimTint=mix(vec3(.58,.36,.18),vec3(.34,.54,.72),snowZone)*(.35+.85*backlit);
  rimTint=mix(rimTint,vec3(.74,.40,.24),gobiZone*.5);
  rimTint=mix(rimTint,vec3(.92,.44,.20),dusk*.75);
  rimTint=mix(rimTint,vec3(.26,.44,.76),night);

  vec3 lit=hemi*.86*mix(vec3(.76,.80,.92),vec3(1.),dirShadow*.5+.5)+sunTint*wrapLight*shadowMix;
  vec3 color=baseCol*lit*slopeBaseAO+rimTint*rim*(mode==6?.82:.44*(1.-isGobiGround*.55))*mix(.38,1.,dirShadow);

  // Biome-specific Journey surface physics
  if(mode==0){
    // Snow: translucent glacial-blue subsurface scatter in shadows & rims + windward ice-crust sheen
    if(isSnowSurf>.10){
      float sss=pow(clamp(dot(-viewDir,sunDir),0.,1.),2.4);
      float rimIce=pow(1.-ndv,2.8)*(.35+.65*wrapLight);
      float coolShade=(1.-sharpLight*dirShadow)*isSnowSurf;
      color+=vec3(.14,.38,.60)*sss*isSnowSurf*(.40+.60*wrapLight)*dirShadow*(1.-night*.62);
      color+=vec3(.18,.44,.68)*rimIce*isSnowSurf*(.35+.35*night);
      color=mix(color,color*vec3(.80,.93,1.14),coolShade*.50*(1.-night*.35));
      // Subtle glossy ice-crust sheen on sunlit windward sastrugi ridges
      float iceCrust=pow(ndh,28.)*snowRidge*dirShadow*(1.-night*.75);
      color+=vec3(.42,.62,.82)*iceCrust*.55;
    }
    // Sand: Journey golden-apricot velvet grazing sheen + warm bounced shadow fill + soft ripple highlight
    if(isSandSurf>.10){
      float velvet=pow(1.-ndv,2.15)*(.35+.65*wrapLight)*dirShadow;
      float forwardSheen=pow(clamp(dot(viewDir,-sunDir),0.,1.),2.0)*pow(1.-ndv,1.65);
      vec3 sandSheenCol=mix(vec3(.48,.28,.11),vec3(.66,.30,.12),dusk);
      color+=sandSheenCol*(velvet*.44+forwardSheen*.34)*isSandSurf*(1.-night*.82);
      // Warm orange-apricot bounced light inside shaded dune troughs so shadows glow like Journey
      float sandShade=(1.-sharpLight*dirShadow)*isSandSurf*(1.-night*.85);
      color+=vec3(.14,.065,.028)*sandShade;
      // Soft noise-modulated sunlit ripple crest sheen (smooth normal, clamped)
      float anisoSpec=pow(ndh,16.)*(.38+.62*rippleCrest)*isSandSurf*dirShadow*(.65+.35*noise2(pos.xz*1.4));
      color+=vec3(.46,.32,.14)*min(anisoSpec,.52)*(1.-night*.85);
    }
    // Gobi gravel subtle sunlit mineral dry-stone roughness micro-sheen (clamped, zero flat-face artifacts)
    if(gobiRough>.10){
      float drySpec=pow(ndh,20.)*gobiRough*dirShadow*(1.-night*.82)*(.4+.6*noise2(pos.xz*3.8));
      color+=vec3(.20,.15,.11)*min(drySpec,.24);
    }
    // Weathered Bronze / Brass & Verdigris metallic specular + sky reflection
    if(isBronze>.15 || isVerdigris>.2){
      float metal=max(isBronze,isVerdigris*.55);
      float specExp=mix(26.,52.,isBronze);
      float metalSpec=pow(ndh,specExp)*dirShadow*(.65+.55*metal);
      float metalFres=pow(1.-ndv,3.4);
      vec3 metalCol=mix(vec3(.46,.82,.78),vec3(1.18,.88,.46),isBronze);
      color+=metalCol*metalSpec*(.75+.45*dusk)*(1.-night*.55);
      color+=mix(skyFill,metalCol,.45)*metalFres*metal*.32;
    }
  }

  // Traveler (mode 6): warm silk/wool cloak sheen, golden trim glint, iconic backlit silhouette
  if(mode==6){
    float cloakRim=pow(1.-ndv,2.15);
    vec3 heroRim=mix(vec3(.56,.42,.28),vec3(.42,.62,.82),snowZone);
    heroRim=mix(heroRim,vec3(.92,.54,.28),dusk*.7);
    heroRim=mix(heroRim,vec3(.34,.58,.92),night);
    color=mix(color,baseCol*lit*1.08,.20)+heroRim*cloakRim*(.46+.38*backlit);
    if(isBronze>.25){
      float trimSpec=pow(ndh,34.)*dirShadow;
      color+=vec3(1.25,.96,.52)*trimSpec*.78;
    }
    color+=baseCol*vec3(.71,.46,.39)*night+vec3(.15,.026,.018)*max(0.,baseCol.r-baseCol.b);
    color+=baseCol*.13;
  }

  // Foliage & prayer flags (mode 7): warm backlit subsurface translucency
  if(mode==7){
    float foliageSSS=pow(clamp(dot(viewDir,-sunDir),0.,1.),2.4)*dirShadow*(1.-night*.8);
    color+=baseCol*vec3(1.15,.98,.72)*foliageSSS*.48;
  }

  // Subtle world-space surface grain
  float textureScale=mix(.028,.010,smoothstep(18.,95.,dist));
  color+=textureScale*(noise2(pos.xz*2.1+pos.y*.45)-.5);

  // Journey signature micro-glitter: crisp snow diamond crystals & sunlit desert quartz sparkles
  if(mode==0 && geomN.y>.34 && sharpLight>.14 && dist<42. && dirShadow>.40){
    float sparkleFade=(1.-smoothstep(22.,42.,dist))*(1.-night*.74)*dirShadow;
    // Scale 1: Crisp dancing micro-facets shifted slightly by view direction for genuine sparkle parallax
    vec2 cell1=pos.xz*12.5+vec2(pos.y*2.3);
    vec2 id1=floor(cell1);
    vec2 h1=hash22(id1);
    vec2 fp1=fract(cell1)-(.25+.5*h1);
    float dot1=1.-smoothstep(0.,.24,length(fp1));
    vec3 facetN1=normalize(n+vec3(h1.x-.5,0.,h1.y-.5)*.58);
    float spec1=pow(max(0.,dot(reflect(-sunDir,facetN1),viewDir)),22.);
    float twinkle1=.55+.45*sin(time*2.9+h1.x*31.4);
    float glint1=smoothstep(.84,1.,h1.y)*dot1*(.28*pow(ndh,12.)+.92*spec1)*twinkle1*sparkleFade;

    // Scale 2: Fine pinpoints of glittering diamond/quartz micro-grains
    vec2 cell2=pos.xz*22.5+vec2(7.3,3.1);
    vec2 h2=hash22(floor(cell2));
    float dot2=1.-smoothstep(0.,.22,length(fract(cell2)-(.28+.44*h2)));
    float glint2=smoothstep(.88,1.,h2.x)*dot2*pow(ndh,14.)*(.5+.5*sin(time*4.1+h2.y*43.))*sparkleFade;

    if(isSnowSurf>.22){
      vec3 prism=mix(vec3(.72,.96,1.38),vec3(1.22,1.18,1.34),h1.x);
      color+=prism*min(glint1*1.15+glint2*.95,1.65)*isSnowSurf;
    }else if(isSandSurf>.22){
      vec3 quartz=mix(vec3(1.42,1.08,.56),vec3(1.38,1.22,.82),h1.x);
      color+=quartz*min(glint1*1.02+glint2*.82,1.45)*isSandSurf;
    }
  }

  // Painterly indigo-tinted traveler contact shadow
  if(mode==0){
    float height=max(0.,traveler.y-shadowY);
    float spread=smoothstep(0.,1.6,height);
    float radius=mix(.64,.92,spread);
    float shade=mix(.28,.12,spread)*(1.-smoothstep(.05,radius,length((pos.xz-traveler.xz)*vec2(1.,.86))));
    for(int i=0;i<2;i++){
      float contact=1.-smoothstep(.035,.24,length(pos.xz-feet[i].xz));
      shade+=.32*contact*(1.-smoothstep(.04,.34,abs(pos.y-feet[i].y)));
    }
    float receiver=(1.-smoothstep(.25,.68,abs(pos.y-shadowY)))*smoothstep(.12,.65,geomN.y);
    color*=mix(vec3(1.),vec3(.26,.37,.61),min(shade*1.35,.8)*receiver);
  }

  // Active relic radial aura & campfire / brazier / sundial dynamic local lighting
  if(mode<5 && relicPos.y>-500.){
    float rd=length(pos-relicPos);
    float aura=exp(-rd*rd*.075)*(.68+.32*sin(time*2.6));
    color+=vec3(.38,.34,.18)*aura;
  }
  if(mode<7 && firePos.y>-500.){
    vec3 fVec=firePos-pos;
    float fd=length(fVec);
    vec3 fDir=fVec/max(fd,.001);
    float fNdl=max(0.,dot(n,fDir));
    float fShadow=1.;
    if(mode==0){
      vec2 toP=pos.xz-firePos.xz, toT=traveler.xz-firePos.xz;
      float dT=length(toT);
      if(dT>.25 && length(toP)>dT){
        float proj=dot(toP,toT/dT);
        float perp=length(toP-(toT/dT)*proj);
        if(proj>dT)fShadow=smoothstep(.22,.58,perp);
      }
    }
    float flicker=.86+.14*sin(time*11.3+pos.x)+.06*cos(time*17.1+pos.z);
    float fireLight=exp(-fd*fd*.058)*flicker*fNdl*fShadow*(.66+1.26*night+firePulse*2.8);
    color+=vec3(1.32,.56,.19)*fireLight;
  }
  if(mode<7 && night>.22 && sundialPos.y>-500.){
    float sd=length(pos-sundialPos);
    vec3 sDir=normalize(sundialPos-pos);
    float sGlow=exp(-sd*sd*.085)*max(0.,dot(n,sDir)+.25)*(.68+.32*sin(time*2.2))*night;
    color+=vec3(.30,.72,1.28)*sGlow*.92;
  }
  if(mode<7 && (dusk>.18 || night>.18) && gatePos.y>-500.){
    for(float side=-1.;side<=1.;side+=2.){
      vec3 bPos=gatePos+vec3(side*2.40,.55,1.05);
      float bd=length(pos-bPos);
      vec3 bDir=normalize(bPos-pos);
      float bGlow=exp(-bd*bd*.12)*max(0.,dot(n,bDir))*(.82+.18*sin(time*9.5+side*3.))*(dusk*.55+night*1.05);
      color+=vec3(1.18,.66,.26)*bGlow;
    }
  }
  if(mode==0 && waterFill>.02){
    float wd=length(pos.xz-spring);
    float wet=1.-smoothstep(waterFill*2.4,waterFill*3.6,wd/springScale);
    if(wet>.01){
      color*=1.-wet*.30;
      color+=vec3(.28,.62,.66)*wet*pow(max(0.,dot(reflect(-sunDir,n),viewDir)),20.)*.75;
    }
  }

  // Campfire & brazier flames (mode 8): HDR emissive for warm bloom halo
  if(mode==8){
    color=baseCol*(1.62+.42*sin(time*13.+pos.y*6.))+vec3(.32,.12,.02);
  }

  // Relics, Ice Seal, Shards & Locked Bronze Mechanisms (mode 1..3): HDR glow + ice crystal branch
  if(mode>=1 && mode<=3){
    float fres=pow(1.-abs(dot(n,viewDir)),1.85);
    bool isIceCrystal=(mode==2 && baseCol.b>baseCol.r+.07);
    if(isIceCrystal){
      float iceSpec=pow(ndh,42.)*dirShadow;
      float iceInner=.5+.5*sin(pos.y*3.2+pos.x*2.4+time*1.4);
      vec3 iceRefl=mix(vec3(.34,.72,.96),vec3(.88,.98,1.25),fres);
      color=mix(baseCol*(.92+.35*sharpLight),iceRefl,.42)+vec3(.55,.94,1.32)*fres*.68+vec3(1.35,1.48,1.65)*iceSpec*.72+vec3(.12,.30,.46)*iceInner*.25;
    }else{
      float relicSpec=pow(ndh,32.)*dirShadow;
      vec3 glow=mode==1?vec3(.48,.82,.96):mode==2?vec3(.88,.62,.26):vec3(.92,.24,.30);
      color=baseCol*(1.05+.36*sharpLight)+glow*(.24+.86*fres)*(.86+.20*sin(time*3.2))+vec3(1.1,.95,.72)*relicSpec*.42;
    }
  }

  // Bioluminescent emissive (mode 4): prism beams, star bridge, runes, awaken beams, glowing flora/wildlife
  if(mode==4){
    float fres=pow(1.-abs(dot(n,viewDir)),1.7);
    float pulse=.88+.18*sin(time*3.4+pos.x*.35+pos.z*.35);
    vec3 auraTint=baseCol.r>baseCol.b+.12?vec3(.44,.30,.08):vec3(.18,.52,.56);
    color=baseCol*(1.38+.32*pulse)+auraTint*(.55+.65*fres);
  }

  // Dreamy Oasis Spring Water (mode 5): dual ripples, sky/sunset/night reflection, caustics & HDR glints
  if(mode==5){
    vec2 radial=pos.xz-spring;
    float radius=length(radial);
    float edge=waterFill*2.65*springScale;
    vec2 jointA=vec2(.92388,.38268),jointB=vec2(-.7071,.7071),jointC=vec2(.38268,-.92388);
    float seam=min(length(radial-jointA*clamp(dot(radial,jointA),0.,seepFill*2.56)),
               min(length(radial-jointB*clamp(dot(radial,jointB),0.,seepFill*1.97)),
                   length(radial-jointC*clamp(dot(radial,jointC),0.,seepFill*2.38))));
    bool inSeam=seam<(.104+.034*sin(radius*9.))*smoothstep(0.,.15,seepFill);
    if(radius>edge && !inSeam)discard;
    float ripple=radius*8.3-time*3.3+.24*sin(radial.x*1.8+radial.y*1.2);
    float secondary=dot(pos.xz,vec2(4.2,2.1))+time*1.35;
    float micro=sin(pos.x*9.5-time*2.4)*cos(pos.z*8.8+time*2.1);
    vec2 slope=.085*cos(ripple)*radial/max(radius,.1)+.016*cos(secondary)*vec2(4.2,2.1)+vec2(micro*.04,-micro*.035);
    vec3 waterNormal=normalize(vec3(-slope.x,1.,-slope.y));
    float reflection=pow(1.-max(0.,dot(waterNormal,viewDir)),3.2);
    float glint=pow(max(0.,dot(reflect(-sunDir,waterNormal),viewDir)),88.);
    float broadGlint=pow(max(0.,dot(reflect(-sunDir,waterNormal),viewDir)),18.);
    float shore=edge-radius;
    float foamBreak=.65+.35*sin(radial.x*9.+time)*cos(radial.y*7.-time);
    float foam=(1.-smoothstep(.015,.15,shore))*foamBreak*.76*step(0.,shore);
    float crest=pow(max(0.,cos(ripple)),11.)*exp(-radius*.82)*smoothstep(.03,.26,shore);
    float coreGlow=exp(-radius*radius*.72)*(.42+.22*sin(time*3.));
    float caust1=sin(pos.x*5.2+time*2.6+sin(pos.z*3.4-time*1.4));
    float caust2=cos(pos.z*5.6-time*2.2+cos(pos.x*3.8+time*1.7));
    float caustics=pow(max(0.,caust1*caust2),.8)*.34;
    vec3 deepCol=mix(vec3(.03,.32,.44),vec3(.08,.56,.58),clamp(radius/(2.65*springScale),0.,1.));
    vec3 reflSky=mix(mix(vec3(.74,.92,.98),vec3(1.06,.76,.52),dusk),vec3(.18,.32,.58),night);
    color=mix(deepCol,reflSky,.18+reflection*.78);
    vec3 glintCol=mix(vec3(1.65,1.28,.76),vec3(.72,.92,1.35),night);
    color+=vec3(.14,.46,.42)*crest+vec3(.025,.075,.065)*sin(ripple)+glintCol*(glint*.70+broadGlint*.12)+vec3(.62,.92,.88)*foam+vec3(.28,.82,.78)*coreGlow+vec3(.40,.92,.88)*caustics;
  }

  // Flowing Aqueduct Channel Water (mode 19): animated current ripples, sky reflections & sparkles
  if(mode==19){
    vec2 delta=pos.xz-spring;
    float along=dot(delta,vec2(.8,-.6))-2.47*springScale;
    float across=dot(delta,vec2(.6,.8));
    float behind=channelFill*4.54-along-.10*pow(abs(across)/.32,2.);
    if(behind<0.)discard;
    float ripple=along*8.4-time*5.4+.75*sin(across*12.+along);
    float crossWave=sin(across*14.-time*3.2+along*2.1);
    vec3 cNorm=normalize(vec3(-.14*cos(ripple),1.,-.09*crossWave));
    float cFres=pow(1.-max(0.,dot(cNorm,viewDir)),3.0);
    float cGlint=pow(max(0.,dot(reflect(-sunDir,cNorm),viewDir)),64.);
    float crest=pow(.5+.5*cos(ripple),7.);
    float front=(1.-smoothstep(.015,.18,behind))*(1.-smoothstep(.94,1.,channelFill));
    vec3 reflSky=mix(mix(vec3(.72,.92,.98),vec3(1.04,.74,.48),dusk),vec3(.18,.34,.58),night);
    vec3 baseWater=mix(vec3(.03,.34,.42),vec3(.28,.80,.78),crest);
    color=mix(baseWater,reflSky,cFres*.62)+vec3(1.45,1.18,.78)*cGlint*(1.-night*.45)+vec3(.68,.92,.86)*front;
  }

  // Expanding Q scan wave + trailing iridescent shimmer
  if(scanAge>=0. && scanAge<3.5 && mode<5){
    float waveR=scanAge*17.;
    float range=length(pos.xz-scanOrigin.xz)-waveR;
    float ring=1.-smoothstep(.08,1.15,abs(range));
    float trail=smoothstep(-5.5,0.,range)*(1.-smoothstep(0.,.18,range));
    float fade=1.-smoothstep(2.4,3.5,scanAge);
    float lineWidth=clamp(fwidth(range),.035,.32);
    float leadingEdge=1.-smoothstep(.055,.055+lineWidth,abs(range));
    float echoBand=1.-smoothstep(.08,.48+lineWidth,abs(range+2.1));
    color+=(vec3(.42,.82,.72)*leadingEdge+vec3(.20,.58,.52)*ring
           +vec3(.10,.30,.34)*echoBand+vec3(.06,.20,.22)*trail)*fade;
  }

  // Height-based Exponential Aerial Perspective Fog tuned per biome + solar in-scattering
  float desert=smoothstep(108.,168.,-eye.z);
  float gobiCam=smoothstep(320.,390.,-eye.z);
  vec3 rayDir=normalize(pos-eye);
  vec3 mist=biomeHorizonColor(desert,gobiCam,haze,dusk,night);
  float sunScatter=pow(max(0.,dot(rayDir,skySunDir)),4.5)*(1.-night);
  vec3 scatterTint=mix(vec3(.30,.24,.18),vec3(.56,.34,.14),max(desert,gobiCam*.8));
  scatterTint=mix(scatterTint,vec3(.68,.28,.12),dusk*.85);
  mist+=scatterTint*sunScatter*(1.-haze*.35);
  if(night>.15){
    float moonScatter=pow(max(0.,dot(rayDir,normalize(vec3(.32,.48,-.78)))),6.);
    mist+=vec3(.10,.18,.34)*moonScatter*night;
  }

  vec2 windCoordinates=vec2(pos.x*.28+pos.z*.065,(pos.z-time*8.)*.10);
  float gust=smoothstep(.32,.78,noise2(windCoordinates));
  float relY=max(0.,pos.y-min(eye.y,traveler.y)-4.);
  float heightAtten=mix(.58,1.,exp(-relY*.022));
  float baseFogRate=mix(.00165,.00195,desert);
  baseFogRate=mix(baseFogRate,.00185,gobiCam);
  float distFog=1.-exp(-max(0.,dist-3.)*(baseFogRate*heightAtten+haze*(.025+.020*gust)));
  float fog=min(distFog,.95);

  if(sandWind>.001){
    vec2 flow=pos.xz-vec2(4.4,.9)*time;
    float bands=smoothstep(.44,.76,noise2(vec2(flow.x*.061,flow.y*.39)));
    float floorY=sandPlane.z+dot(clamp(pos.xz-traveler.xz,vec2(-10.),vec2(10.)),sandPlane.xy);
    float low=1.-smoothstep(1.2,6.0,pos.y-floorY);
    float blown=sandWind*low*bands;
    vec3 grit=mix(vec3(.84,.58,.32),vec3(.20,.20,.26),night);
    if(mode==0)color=mix(color,grit,blown*.23*max(0.,geomN.y));
    color=mix(color,grit,blown*smoothstep(5.,36.,dist)*.23);
  }
  if(mode==6){
    fog=min(fog,.14);
    vec3 chestDelta=(pos-chest)*vec3(1.,1.25,.56);
    color+=vec3(1.65,.42,.18)*heartPulse*exp(-dot(chestDelta,chestDelta)*18.);
  }
  if(mode==9){
    float light;
    if(trailWindow.x>=0.){
      float ahead=trackId-trailWindow.x;
      float reach=min(10.,1.+trailWindow.y*12.);
      light=smoothstep(-3.,-.5,ahead)*(1.-smoothstep(reach-4.,reach,ahead));
      light*=1.-smoothstep(9.,16.,length(pos.xz-traveler.xz));
      light*=1.-smoothstep(2.7,3.5,trailWindow.y);
      if(trackId>trailWindow.z || light<hash(floor(pos.xz*90.))*.95)discard;
    }else{
      float arrival=scanAge-length(pos.xz-scanOrigin.xz)/17.;
      if(arrival<0. || arrival>3.5)discard;
      light=smoothstep(0.,.13,arrival)*(1.-smoothstep(2.72,3.5,scanAge));
    }
    if(light<.025)discard;
    color=baseCol*(.68+1.52*light);fog*=.14;
  }
  if(mode==10){
    float grain=noise2(vec2(pos.x*.46+time*2.4,pos.y*3.8+pos.z*.54+.56*sin(pos.x*.67+time*2.8)));
    if(grain<.28)discard;
    color=baseCol*(.60+1.08*grain)*(1.-night*.38);
    fog*=.60;
  }
  if(mode==11){color=vec3(1.05,.52,.30)*(.70+heartPulse*1.55);fog*=.36;}
  if(mode==12||mode==13){
    color=mode==13?vec3(2.05,1.28,.46):baseCol*(1.24+.18*sin(time*2.4));
    fog*=.25;
  }
  if(mode==14){
    // Blooming Bronze Altar petals: carved sandstone + inlaid weathered bronze highlight
    float ripple=sin(pos.x*8.5+pos.z*2.1+1.3*sin(pos.z*1.7));
    float petalSpec=pow(ndh,28.)*dirShadow*(.35+.65*isBronze);
    color=mix(color,baseCol*vec3(.88,.70,.52),.18)*(1.+.055*ripple)+vec3(1.12,.84,.46)*petalSpec*.55;
  }
  if(mode==22)color+=baseCol*(.20+.47*night);
  if(mode==23)color=baseCol*(.78+.30*sin(time*1.8))+.22*vec3(.24,1.,.96);
  if(mode==0 && pos.z>-58. && pos.z<-35. && pos.y>26. && isBronze>.1)
    color+=night*baseCol*(.48+.16*sin(time*1.9+pos.x))+.12*iceFlash;
  color=mix(color,mist,fog);
  float clarity=1.;
  if(sandWind>.001){
    float scatter=1.-sandTransmission(dist,sandWind,time);
    if(mode==9)scatter*=mix(.16,1.,smoothstep(13.,27.,dist));
    color=mix(color,sandBank(rayDir,eye,time,tod),scatter);
    clarity=1.-sandWind*smoothstep(14.,31.,dist);
  }
  pixel=vec4(color,clarity);
}`;

const skyVert=`#version 300 es
out vec2 uv;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;uv=p;gl_Position=vec4(p,1.,1.);}`;

const skyFrag=`#version 300 es
precision highp float;
in vec2 uv;uniform vec3 forward,up,right,eye;uniform vec2 lens;uniform float haze,time,tod,sandWind;out vec4 pixel;
${desertAtmosphere}
float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.54+noise(p*2.07+3.1)*.29+noise(p*4.13+7.4)*.17;}
float miePhase(float cosTheta,float g){
  float g2=g*g;
  return (1.-g2)/(4.*3.14159*pow(max(.08,1.+g2-2.*g*cosTheta),1.5));
}
void main(){
  vec3 d=normalize(forward+right*uv.x/lens.x+up*uv.y/lens.y);
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  float sand=smoothstep(108.,170.,-eye.z);
  float gobi=smoothstep(320.,390.,-eye.z);

  vec3 horizon=biomeHorizonColor(sand,gobi,haze*.35,dusk,night);

  vec3 midSky=mix(vec3(.44,.68,.88),vec3(.62,.72,.84),sand);
  midSky=mix(midSky,vec3(.58,.52,.74),gobi);
  midSky=mix(midSky,vec3(.62,.36,.48),dusk*.76);
  midSky=mix(midSky,vec3(.06,.10,.22),night*.96);

  vec3 zenith=mix(vec3(.16,.38,.68),vec3(.18,.42,.72),sand);
  zenith=mix(zenith,vec3(.20,.28,.54),gobi);
  zenith=mix(zenith,vec3(.16,.15,.36),dusk*.72);
  zenith=mix(zenith,vec3(.022,.042,.115),night*.96);

  float elev=max(d.y,0.);
  vec3 c=mix(horizon,midSky,smoothstep(0.,.24,elev));
  c=mix(c,zenith,smoothstep(.16,.82,elev));

  float horizonBand=exp(-abs(d.y)*11.5);
  vec3 bandCol=mix(vec3(.14,.18,.22),vec3(.36,.22,.10),max(sand,gobi*.8));
  bandCol=mix(bandCol,vec3(.48,.20,.08),dusk);
  bandCol=mix(bandCol,vec3(.04,.08,.16),night);
  c+=bandCol*horizonBand*(1.-haze*.45);

  vec3 sun=normalize(mix(vec3(-.44,.29,-.78),vec3(-.46,.065,-.89),dusk));
  float cosSun=dot(d,sun);
  float dotSun=max(0.,cosSun);
  float dayVis=1.-smoothstep(.48,.68,tod);
  float mieWide=miePhase(cosSun,.62)*.26;
  float mieTight=miePhase(cosSun,.88)*.09;
  vec3 mieCol=mix(vec3(1.08,.76,.42),vec3(1.26,.58,.24),dusk);
  vec3 aura=mieCol*(mieWide*(1.-haze*.4)+mieTight)
           +vec3(.52,.36,.18)*pow(dotSun,12.)*(1.-haze*.45)
           +vec3(1.10,.82,.42)*pow(dotSun,72.)
           +vec3(2.85,2.30,1.52)*smoothstep(.9984,.99955,dotSun);
  c+=aura*dayVis*(.74+.26*dusk);

  float sunAzimuth=max(0.,dot(normalize(vec2(d.x,d.z)+vec2(1e-5)),normalize(vec2(sun.x,sun.z))));
  c+=mix(vec3(.36,.22,.10),vec3(.62,.28,.10),dusk)*pow(sunAzimuth,3.5)*exp(-abs(d.y)*6.2)*dayVis*(.35+.65*max(sand,dusk));

  vec3 moon=normalize(vec3(.18,.335,-.89));
  float dotMoon=max(0.,dot(d,moon));
  c+=(vec3(.07,.12,.24)*pow(dotMoon,8.)+vec3(.28,.42,.75)*pow(dotMoon,58.)+vec3(1.85,2.05,2.35)*smoothstep(.9987,.9996,dotMoon))*night;

  if(d.y>.02){
    float horizonFade=smoothstep(.02,.22,d.y);
    vec2 uv1=d.xz/(d.y+.20)*1.18+vec2(time*.009,time*.0045);
    float n1=fbm(uv1+vec2(fbm(uv1*.65)*.45,0.));
    float cl1=smoothstep(.45,.80,n1);
    vec2 uv2=d.xz/(d.y+.34)*2.15+vec2(time*.016,-time*.007);
    float cl2=smoothstep(.54,.86,fbm(uv2*vec2(1.6,.75)))*.52;

    float silverLining=pow(dotSun,4.5)*dayVis;
    vec3 cloudLit=mix(vec3(.96,.94,.96),vec3(1.18,.88,.62),clamp(.28+silverLining*.95+dusk*.55,0.,1.));
    vec3 cloudShade=mix(vec3(.64,.74,.86),vec3(.68,.54,.62),max(sand*.5,dusk));
    cloudLit=mix(cloudLit,vec3(.24,.34,.56),night*.82);
    cloudShade=mix(cloudShade,vec3(.09,.14,.28),night*.88);

    float densityLit=smoothstep(.42,.82,fbm(uv1+sun.xz*.09));
    vec3 col1=mix(cloudShade,cloudLit,clamp(.45+.55*(1.-densityLit)+silverLining*.55,0.,1.));
    col1+=vec3(.78,.46,.18)*pow(dotSun,10.)*(1.-cl1*.55)*dayVis*.45;

    float vis=(1.-haze*.68)*(1.-night*.42);
    c=mix(c,col1,cl1*horizonFade*.48*vis);
    c=mix(c,cloudLit,cl2*horizonFade*.28*vis);

    if(night>.12){
      float snowBias=1.-sand*.62;
      float northness=(1.-smoothstep(-.58,.42,d.z))*snowBias;
      if(northness>.01){
        float x=atan(d.x,-d.z);
        float slope=.115*sin(1.9*x+time*.078)+.06*sin(4.4*x-time*.12);
        float crest=.265+slope+.022*sin(x*11.+time*.19);
        float layer=d.y-crest;
        float detail=noise(vec2(x*76.+1.8*sin(12.*x+time*.26),time*.2));
        float shafts=.45+detail*.55;
        float band=exp(-abs(layer)*mix(32.,8.,smoothstep(-.02,.04,layer)));
        float rim=exp(-abs(layer)*84.);
        vec3 lower=vec3(.015,.88,.65);
        vec3 upper=vec3(.27,.21,.85);
        vec3 silk=mix(lower,upper,smoothstep(.015,.28,layer))*(.57*band+.23*rim);
        float second=d.y-.46+.096*sin(x*2.8-time*.095+.7)-slope*.52;
        silk+=vec3(.13,.51,.76)*exp(-abs(second)*14.)*.5;
        float mask=smoothstep(.055,.175,d.y)*(1.-smoothstep(.58,.87,d.y));
        c+=silk*mask*shafts*northness*night*(1.-haze*.8);











      }
    }
  }

  if(d.y>.015){
    float skyMask=smoothstep(.015,.20,d.y)*(1.-haze*.82);
    vec3 sd1=d*145.;
    vec3 cell1=floor(sd1), f1=fract(sd1)-.5;
    float h1=hash(cell1.xy+cell1.z*19.3);
    if(h1>.962){
      float star1=1.-smoothstep(.03,.23,length(f1));
      float tw1=.62+.38*sin(time*2.4+h1*95.);
      vec3 sCol=mix(vec3(.78,.88,1.15),vec3(1.18,.98,.74),fract(h1*37.7));
      float bright=smoothstep(.962,1.,h1);
      c+=sCol*star1*(.75+.85*bright)*tw1*skyMask*mix(.12,2.25,night);
    }
    vec3 sd2=d*270.;
    vec3 cell2=floor(sd2), f2=fract(sd2)-.5;
    float h2=hash(cell2.xy*1.7+cell2.z*31.1);
    if(h2>.974){
      float star2=1.-smoothstep(.025,.19,length(f2));
      float tw2=.7+.3*sin(time*3.3+h2*130.);
      c+=vec3(.88,.95,1.12)*star2*tw2*smoothstep(.04,.28,d.y)*(1.-haze*.82)*night*.92;
    }
    if(night>.14){
      float mwAxis=d.x*.66-d.z*.42+d.y*.18-.14;
      float coreBand=exp(-mwAxis*mwAxis*11.56);
      float wideGlow=exp(-mwAxis*mwAxis*2.4025)*.42;
      float mwNoise=fbm(d.xz*3.8+vec2(d.y*2.2,1.2));
      float dustRift=smoothstep(.36,.64,fbm(d.xz*7.2-vec2(2.1,d.y*3.1)));
      vec3 mwCol=mix(vec3(.09,.14,.28),vec3(.24,.22,.36),mwNoise);
      c+=mwCol*(coreBand*(.55+.75*mwNoise)*(.55+.45*dustRift)+wideGlow)*smoothstep(.04,.34,d.y)*night*(1.-haze*.85)*.85;
    }
  }

  c=mix(c,mix(vec3(.92,.70,.46),vec3(.16,.16,.24),night),haze*.75);
  if(sandWind>.001){
    float skyCover=1.-.18*smoothstep(.10,.88,d.y);
    c=mix(c,sandBank(d,eye,time,tod),skyCover*(1.-pow(1.-sandWind,3.)));
  }
  pixel=vec4(c,1.-sandWind);
}`;

const dustVert=`#version 300 es
precision highp float;
uniform vec3 eye,forward,right,up,traveler;uniform vec2 lens;uniform float time,haze,dpr,sandWind;
uniform vec3 sandPlane;
out float opacity,isSnow,isMote,motePhase,isSalt,isWisp,isGroundDrift;
out vec2 grainAxis;
float rand(float x){return fract(sin(x)*4375.5453);}
${cameraDepth}
void main(){
  float id=float(gl_VertexID)+1.;
  isSnow=1.-smoothstep(108.,162.,-traveler.z);
  isMote=step(.74+.22*sandWind,fract(id*.381966));
  isSalt=(1.-isMote)*step(.54-.31*sandWind,fract(id*.618034));
  float dw=sandWind*(1.-isSnow);
  // Ground-skimming snow-drift wisps & sunlit sand-streamers even in calm winds
  float groundRibbon=isSalt*step(.88,rand(id*2.47))*(1.-sandWind*.5);
  isGroundDrift=groundRibbon;
  isWisp=max(isSalt*step(mix(.945,.90,dw),rand(id*1.81))*sandWind,groundRibbon*.72);
  motePhase=id*1.73;
  vec3 seed=vec3(rand(id*1.3),rand(id*5.76+7.),rand(id*9.14+2.))*vec3(22,11,22);
  vec3 drift=mix(vec3(1.6+haze*2.4,-.15,.45+haze*6.5),vec3(.55,-.65,.28),isSnow);
  vec3 saltDrift=mix(vec3(3.1+haze*4.2,sin(time*3.2+id)*.24,1.5+haze*11.),vec3(2.4,.06*sin(time*3.6+id),1.4),isSnow);
  vec3 moteDrift=vec3(sin(time*.35+id)*.22,.28+.15*rand(id*3.1),cos(time*.28+id)*.22);
  vec3 speed=mix(mix(drift,saltDrift,isSalt),moteDrift,isMote);
  vec3 windVec=mix(vec3(7.8,0.,.9),vec3(3.2,0.,1.7),isSnow*(1.-sandWind));
  vec2 projected=vec2(dot(windVec,right)*lens.x,-dot(windVec,up)*lens.y);
  grainAxis=projected/max(.3,length(projected));
  speed=mix(speed,vec3(7.8,0.,.9)*(.8+.35*rand(id*2.2)),sandWind*(1.-isMote));
  vec3 anchor=eye+forward*(3.8*dw);
  vec3 wrap=mod(seed+speed*time-anchor,vec3(22,11,22))-vec3(11,5.5,11);
  vec3 rel=wrap+(anchor-eye);
  if(isSalt>.5){
    float lowSkim=mix(.12+rand(id*4.13)*1.55-.20,.08+rand(id*4.13)*.52,groundRibbon);
    rel.y=(traveler.y-eye.y)+lowSkim;
  }
  float floorY=sandPlane.z+dot(eye.xz+rel.xz-traveler.xz,sandPlane.xy);
  float skim=.12+rand(id*4.13)*.94+abs(sin(time*2.8+id))*.21;
  float loft=smoothstep(.53,.97,rand(id*3.61))*(2.9+.65*sin(time*1.2+id));
  rel.y=mix(rel.y,floorY-eye.y+skim+loft,sandWind*(1.-isMote));
  float z=dot(rel,forward);
  gl_Position=vec4(dot(rel,right)*lens.x,dot(rel,up)*lens.y,cameraDepth(z),z);
  float baseSize=mix(mix(8.8,6.8,isSalt),13.5,isMote)*(1.-.35*haze*isMote);
  baseSize+=dw*isSalt*(28.+18.*rand(id*7.1))+groundRibbon*92.;
  gl_PointSize=clamp((baseSize+isWisp*175.)/max(z,1.),1.4,11.+isSalt*dw*10.+isWisp*68.)*dpr;
  vec3 sight=traveler+vec3(0.,1.,0.)-eye;
  float along=clamp(dot(rel,sight)/max(.01,dot(sight,sight)),0.,1.);
  float clearView=smoothstep(.45,1.4,length(rel-along*sight));
  float twinkle=mix(.82+.18*sin(time*3.1+motePhase),.55+.45*sin(time*2.4+motePhase),isMote);
  float saltVis=(.24*isSnow+.26*(1.-isSnow)+.58*haze+groundRibbon*.22)*isSalt;
  float baseAlpha=mix(max(.38*isSnow+.50*haze,saltVis),.44,isMote);
  baseAlpha+=sandWind*(1.-isMote)*(.23+.13*sin(time*.73));
  float radius=length(rel-forward*(3.8*dw));
  float clearTraveler=smoothstep(1.8,4.0,length(rel-sight));
  opacity=baseAlpha*twinkle*clearView*clearTraveler*.86*smoothstep(.5,2.2,z)*(1.-smoothstep(7.5,10.8,radius));
}`;

const dustFrag=`#version 300 es
precision mediump float;
in float opacity,isSnow,isMote,motePhase,isSalt,isWisp,isGroundDrift;in vec2 grainAxis;uniform highp float sandWind;uniform float tod;out vec4 pixel;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=length(q);
  float snowSoft=exp(-d*d*14.)*.72+(1.-smoothstep(.16,.5,d))*.36;
  float grain=mix(1.-smoothstep(.18,.5,d),snowSoft,isSnow);
  float starCross=exp(-abs(q.x)*20.-abs(q.y)*5.5)+exp(-abs(q.y)*20.-abs(q.x)*5.5);
  float bokeh=exp(-d*d*10.)*.76+exp(-d*d*34.)*.52+starCross*.24*(1.-smoothstep(.18,.5,d));
  float mask=mix(grain,bokeh,isMote);
  float perpendicular=dot(q,vec2(-grainAxis.y,grainAxis.x));
  float streak=1.-smoothstep(.20,.5,sqrt(dot(q,q)+17.*perpendicular*perpendicular));
  mask=mix(mask,streak,max(sandWind*isSalt,isGroundDrift*.45));
  float along=dot(q,grainAxis);
  float curling=perpendicular+.045*sin(along*10.+motePhase);
  float veil=exp(-along*along*9.5-curling*curling*230.)*(1.-smoothstep(.36,.5,d));
  mask=mix(mask,veil*mix(.64,.42,isGroundDrift),isWisp);
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 grainCol=mix(vec3(1.06,.86,.56),vec3(.92,.98,1.08),isSnow);
  grainCol=mix(grainCol,vec3(1.16,.74,.44),dusk*(1.-isSnow)*.65);
  grainCol=mix(grainCol,vec3(.42,.56,.82),night*.75);
  float glint=fract(motePhase*.618);
  vec3 sunGrain=mix(vec3(.30,.18,.09),vec3(1.56,1.16,.72),smoothstep(.28,.70,glint));
  vec3 moonGrain=mix(vec3(.26,.26,.34),vec3(.88,.76,.68),glint);
  grainCol=mix(grainCol,mix(sunGrain,moonGrain,night),sandWind);
  vec3 moteCol=mix(vec3(.78,1.08,1.25),vec3(1.28,1.04,.64),glint);
  float alpha=opacity*mask;
  if(alpha<=.004)discard;
  pixel=vec4(mix(grainCol,moteCol,isMote),alpha);
}`;

const burstVert=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aColor;
layout(location=2) in vec2 aMeta;
uniform vec3 eye,forward,right,up;uniform vec2 lens;uniform float dpr;
out vec3 vColor;out float vAlpha;
${cameraDepth}
void main(){
  vec3 rel=aPos-eye;
  float z=dot(rel,forward);
  gl_Position=vec4(dot(rel,right)*lens.x,dot(rel,up)*lens.y,cameraDepth(z),z);
  gl_PointSize=clamp(aMeta.x*18./max(z,.6),2.2,28.)*dpr;
  vColor=aColor;
  vAlpha=aMeta.y*smoothstep(.25,.9,z);
}`;

const burstFrag=`#version 300 es
precision mediump float;
in vec3 vColor;in float vAlpha;out vec4 pixel;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=length(q);
  float outerGlow=exp(-d*d*11.)*.64;
  float softDisc=pow(max(0.,1.-d*2.),2.0)*.48;
  float bright=smoothstep(.88,1.22,max(vColor.r,max(vColor.g,vColor.b)));
  float starFlare=(exp(-abs(q.x)*22.-abs(q.y)*5.2)+exp(-abs(q.y)*22.-abs(q.x)*5.2))*.34*bright*(1.-smoothstep(.22,.5,d));
  float core=exp(-d*d*36.)*.75;
  float a=vAlpha*(outerGlow+softDisc+starFlare);
  if(a<=.004)discard;
  pixel=vec4(vColor*(1.+core*(.65+.45*bright)),min(a,1.));
}`;

const footVert=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUv;
layout(location=2) in vec4 aMeta;
uniform vec3 eye,forward,right,up;uniform vec2 lens;
out vec3 vPos;out vec2 vUv;out vec4 vMeta;
${cameraDepth}
void main(){
  vPos=aPos;vUv=aUv;vMeta=aMeta;
  vec3 rel=aPos-eye;
  float depth=dot(rel,forward);
  gl_Position=vec4(dot(rel,right)*lens.x,dot(rel,up)*lens.y,cameraDepth(depth),depth);
}`;

const footFrag=`#version 300 es
precision highp float;
in vec3 vPos;in vec2 vUv;in vec4 vMeta;
uniform vec3 eye;uniform float haze,tod,time,sandWind;
out vec4 pixel;
${desertAtmosphere}
float hashF(vec2 v){return fract(sin(dot(v,vec2(23.14,91.7)))*4313.7);}
float smin(float a,float b,float k){
  float h=clamp(.5+.5*(b-a)/k,0.,1.);
  return mix(b,a,h)-k*h*(1.-h);
}
float soleHeight(vec2 p){
  float fore=length(vec2(p.x/.56,(p.y+.24)/.58));
  float heel=length(vec2(p.x/.46,(p.y-.46)/.36));
  float d=smin(fore,heel,.22);
  float arch=1.-.34*exp(-pow((p.y-.16)*6.4,2.));
  float cavity=(smoothstep(.22,.62,d)-1.)*arch;
  float rim=.42*exp(-pow((d-.69)*5.6,2.));
  return cavity+rim;
}
void main(){
  float h0=soleHeight(vUv);
  float eps=.03;
  float gx=(soleHeight(vUv+vec2(eps,0.))-h0)/eps;
  float gz=(soleHeight(vUv+vec2(0.,eps))-h0)/eps;
  float s=sin(vMeta.z), c=cos(vMeta.z);
  vec2 wGrad=vec2(c*gx+s*gz,-s*gx+c*gz);
  vec3 relNorm=normalize(vec3(-wGrad.x,.68,-wGrad.y));
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 sunDir=normalize(mix(mix(vec3(-.44,.46,-.74),vec3(-.68,.15,-.72),dusk),vec3(.32,.56,-.76),night));
  float shade=dot(relNorm,sunDir);

  float kind=vMeta.x;
  float lifeAlpha=vMeta.y;
  float depth=vMeta.w;
  float grain=.92+.16*hashF(floor(vPos.xz*28.));
  float mask=smoothstep(0.,.13,abs(h0)+max(0.,-h0)*.88)*(1.-smoothstep(.76,1.,max(abs(vUv.x),abs(vUv.y))));

  // Crisper recessed cavity & sunlit displaced rim contrast per biome
  vec3 snowDeep=vec3(.28,.48,.78), snowRim=vec3(1.04,1.06,1.10);
  vec3 sandDeep=vec3(.48,.28,.15), sandRim=vec3(1.06,.88,.58);
  vec3 gobiDeep=vec3(.36,.25,.21), gobiRim=vec3(.88,.74,.60);
  vec3 deepCol=kind<.5?snowDeep:(kind<1.5?sandDeep:gobiDeep);
  vec3 rimCol=kind<.5?snowRim:(kind<1.5?sandRim:gobiRim);

  float inCavity=1.-smoothstep(-.44,.01,h0);
  float onRim=smoothstep(.05,.28,h0);
  vec3 col=mix(rimCol,deepCol,inCavity)*grain;
  col*=mix(.74,1.24,clamp(shade*.5+.5,0.,1.));
  col+=rimCol*onRim*max(0.,shade)*.34*(1.-night*.75);
  col*=mix(1.,.32,night);

  float dist=length(eye-vPos);
  float desert=smoothstep(108.,168.,-eye.z);
  float gobiCam=smoothstep(320.,390.,-eye.z);
  vec3 mist=biomeHorizonColor(desert,gobiCam,haze,dusk,night);
  float fog=1.-exp(-max(0.,dist-3.)*(.0020+haze*.028));
  col=mix(col,mist,min(fog,.95));

  float a=(inCavity*.92+onRim*.52)*mask*lifeAlpha*depth;
  if(sandWind>.001)a*=sandTransmission(dist,sandWind,time);
  if(a<=.01)discard;
  pixel=vec4(col,min(a,1.));
}`;

const quadVert=`#version 300 es
out vec2 texUv;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;texUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;

// Soft-knee HDR bright pass with firefly dampening for smooth Journey bloom
const brightFrag=`#version 300 es
precision mediump float;
in vec2 texUv;uniform sampler2D uScene;out vec4 pixel;
void main(){
  vec3 c=texture(uScene,texUv).rgb;
  float peak=max(c.r,max(c.g,c.b));
  float lum=dot(c,vec3(.2126,.7152,.0722));
  float energy=max(lum,peak*.85);
  const float threshold=.82;
  const float knee=.34;
  float soft=clamp(energy-threshold+knee,0.,2.*knee);
  soft=soft*soft/(4.*knee+1e-4);
  float contrib=max(soft,energy-threshold)/max(energy,1e-4);
  vec3 bloom=c*contrib*1.35;
  bloom=min(bloom,vec3(2.8));
  pixel=vec4(bloom,1.);
}`;

const downFrag=`#version 300 es
precision mediump float;
in vec2 texUv;uniform sampler2D uTex;uniform vec2 uStep;out vec4 pixel;
void main(){
  vec3 s=texture(uTex,texUv+vec2(-uStep.x,-uStep.y)).rgb;
  s+=texture(uTex,texUv+vec2(uStep.x,-uStep.y)).rgb;
  s+=texture(uTex,texUv+vec2(-uStep.x,uStep.y)).rgb;
  s+=texture(uTex,texUv+vec2(uStep.x,uStep.y)).rgb;
  pixel=vec4(s*.25,1.);
}`;

const blurFrag=`#version 300 es
precision mediump float;
in vec2 texUv;uniform sampler2D uTex;uniform vec2 uStep;out vec4 pixel;
void main(){
  vec3 s=texture(uTex,texUv).rgb*.227027;
  s+=texture(uTex,texUv+uStep*1.384615).rgb*.316216;
  s+=texture(uTex,texUv-uStep*1.384615).rgb*.316216;
  s+=texture(uTex,texUv+uStep*3.230769).rgb*.070270;
  s+=texture(uTex,texUv-uStep*3.230769).rgb*.070270;
  pixel=vec4(s,1.);
}`;

const postFrag=`#version 300 es
precision highp float;
in vec2 texUv;
uniform sampler2D uScene,uBloom,uBloom2,uBloom3;
uniform bool reduced;uniform vec3 forward,right,up,edgeCol;uniform vec2 lens;uniform float haze,scanAge,edgeWrap,time,sandWind,tod;
out vec4 pixel;
float hash2(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
float noise2d(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);}
float fbm2(vec2 p){return noise2d(p)*.55+noise2d(p*2.13+3.1)*.30+noise2d(p*4.31+7.4)*.15;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec4 center=texture(uScene,texUv);
  vec3 sceneCol=center.rgb;
  if(scanAge>=0. && scanAge<1.1){
    float pulse=sin(scanAge*5.5)*.004*(1.-scanAge/1.1);
    vec2 dir=normalize(texUv-.5+vec2(.0001));
    sceneCol.r=texture(uScene,texUv+dir*pulse).r;
    sceneCol.b=texture(uScene,texUv-dir*pulse).b;
  }
  if(sandWind>.001 && center.a<.99){
    float blur=1.-center.a;
    vec2 stepUV=(1.+2.*blur)/vec2(textureSize(uScene,0));
    vec3 sum=sceneCol;
    float weight=1.;
    const vec2 taps[4]=vec2[4](vec2(.9,.4),vec2(-.9,-.4),vec2(.4,-.9),vec2(-.4,.9));
    for(int i=0;i<4;i++){
      vec4 tap=texture(uScene,texUv+taps[i]*stepUV);
      sum+=tap.rgb*(1.-tap.a);
      weight+=1.-tap.a;
    }
    sceneCol=mix(sceneCol,sum/weight,blur);
  }

  vec3 b1=texture(uBloom,texUv).rgb;
  vec3 b2=texture(uBloom2,texUv).rgb;
  vec3 b3=texture(uBloom3,texUv).rgb;
  vec3 bloomCol=b1*.34+b2*.42+b3*.32;

  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 sunDir=normalize(mix(vec3(-.44,.29,-.78),vec3(-.68,.09,-.72),dusk));
  vec3 moonDir=normalize(vec3(.32,.48,-.78));
  vec3 lightDir=night>.55?moonDir:sunDir;
  float sz=dot(lightDir,forward);
  vec3 shafts=vec3(0.);
  if(sz>.05){
    vec2 sunTex=vec2(dot(lightDir,right)*lens.x,dot(lightDir,up)*lens.y)/max(.08,sz)*.5+.5;
    vec2 delta=(sunTex-texUv)*(reduced?.18375:.105);
    vec2 sampleUv=texUv;
    float radialFade=1.-smoothstep(.06,.98,length((texUv-sunTex)*vec2(lens.y/lens.x,1.)));
    float decay=1.;
    for(int i=0;i<(reduced?4:7);i++){
      sampleUv+=delta;
      shafts+=texture(uBloom2,clamp(sampleUv,0.,1.)).rgb*decay;
      decay*=reduced?.772:.86;
    }
    float lightFade=night>.55?night*.65:(1.-night);
    shafts*=(reduced?1./2.83:1./4.8)*radialFade*smoothstep(.05,.42,sz)*(1.-haze*.52)*lightFade*.44;
  }

  float scanBoost=(scanAge>=0. && scanAge<3.5)?(1.-smoothstep(2.2,3.5,scanAge))*.24:0.;
  float bloomGain=mix(.36,.52,night)+scanBoost+dusk*.10;
  vec3 col=sceneCol+bloomCol*bloomGain+shafts*.52;

  float exposure=mix(.90,1.02,night)-dusk*.04;
  col=aces(col*exposure);
  float lum=dot(col,vec3(.299,.587,.114));
  vec3 shadowLift=mix(vec3(.012,.014,.028),vec3(.008,.015,.034),night);
  vec3 hiWarm=mix(vec3(1.02,.995,.965),vec3(.96,.99,1.04),night);
  col=mix(col*vec3(.95,.98,1.04)+shadowLift,col*hiWarm,smoothstep(.08,.72,lum));

  float rDist=length(texUv-.5);
  float vig=1.-smoothstep(.30,1.08,rDist);
  col*=mix(.86,1.02,vig);
  if(edgeWrap>.01){
    vec2 wUv=texUv*vec2(2.6,1.8)+vec2(-time*1.35,time*.32);
    float gustTex=fbm2(wUv)*.65+fbm2(wUv*2.3-vec2(time*.9,0.))*.35;
    float tunnel=1.-smoothstep(.12,.66-edgeWrap*.38,rDist);
    float wrapMask=clamp((1.-tunnel)*edgeWrap*(.55+.65*gustTex),0.,.94);
    col=mix(col,edgeCol*(.78+.32*gustTex),wrapMask);
  }
  pixel=vec4(clamp(col,0.,1.),1.);
}`;

const landVert=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec3 aColor; layout(location=3) in vec2 aSway;
layout(location=4) in float aGround;
uniform vec3 eye,forward,right,up,offset,traveler,travelerVel,shCenter,lRight,lUp,lDir;uniform vec2 lens,spring;uniform float angle,tilt,bank,time,haze,riftOpen;uniform int mode;uniform float firePulse;uniform vec2 foxPose;
out vec3 pos,norm,col,vShadowCoord;
flat out float trackId,terrainFace;
${cameraDepth}
${foliageSway}
void main(){
  trackId=aSway.x;
  terrainFace=aGround;
  pos=aPos+offset;norm=aNormal;col=aColor;
  if(mode==7 && aSway.x>.001){
    float gust;
    vec2 deflect=swayFoliage(pos,gust);
    norm=normalize(norm+vec3(gust*aSway.x*.22+deflect.x*.75,0.,gust*aSway.x*.34+deflect.y*.75));
  }
  vec3 rSh=pos-shCenter;
  vShadowCoord=vec3(dot(rSh,lRight)/104.+.5,dot(rSh,lUp)/104.+.5,(-dot(rSh,lDir)/95.)*.5+.5);
  vec3 rel=pos-eye;float depth=dot(rel,forward);
  gl_Position=vec4(dot(rel,right)*lens.x,dot(rel,up)*lens.y,cameraDepth(depth),depth);
}`;
const landFrag=`#version 300 es
precision highp float;precision highp int;
in vec3 pos,norm,col,vShadowCoord;
flat in float trackId,terrainFace;
uniform vec3 trailWindow,offset;
uniform sampler2D uShadowMap;
uniform vec3 eye,scanOrigin,feet[2],traveler,chest,relicPos,firePos,sundialPos,gatePos;
uniform vec2 spring;
uniform vec3 sandPlane;
uniform float time,haze,sandWind,scanAge,waterFill,shadowY,tod,hasShadow,heartPulse;
uniform float avatarFade;
uniform float firePulse,iceSpan,iceFlash,detailLevel;
uniform float seepFill,channelFill,springScale;
uniform int mode;
out vec4 pixel;
${desertAtmosphere}
float hash(vec2 v){return fract(sin(dot(v,vec2(23.14,91.7)))*4313.7);}
vec2 hash22(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.xx+p3.yz)*p3.zy);
}
float noise2(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
// Single-pass analytical value noise + exact (dx, dz) gradient for artifact-free procedural normal maps
vec3 noiseGrad(vec2 p){
  vec2 i=floor(p), f=fract(p);
  vec2 u=f*f*(3.-2.*f);
  vec2 du=6.*f*(1.-f);
  float a=hash(i), b=hash(i+vec2(1.,0.)), c=hash(i+vec2(0.,1.)), d=hash(i+1.);
  float k1=b-a, k2=c-a, k3=a-b-c+d;
  return vec3(a+k1*u.x+k2*u.y+k3*u.x*u.y, du.x*(k1+k3*u.y), du.y*(k2+k3*u.x));
}
float fbm2(vec2 p){return noise2(p)*.58+noise2(p*2.07+vec2(3.7,1.9))*.28+noise2(p*4.19-vec2(1.4,5.2))*.14;}
// Fast Voronoi cell-edge distance & analytical world-space bevel direction for Gobi dry-earth cracks
vec3 dryEarthVoronoi(vec2 p){
  vec2 n=floor(p), f=fract(p);
  float md1=8., md2=8.;
  vec2 mr1=vec2(0.), mr2=vec2(1.,0.);
  for(int j=-1;j<=1;j++){
    for(int i=-1;i<=1;i++){
      vec2 g=vec2(float(i),float(j));
      vec2 o=.14+.72*hash22(n+g);
      vec2 r=g+o-f;
      float d=dot(r,r);
      if(d<md1){md2=md1;mr2=mr1;md1=d;mr1=r;}
      else if(d<md2){md2=d;mr2=r;}
    }
  }
  vec2 bevelDir=normalize(mr2-mr1+vec2(1e-5));
  return vec3(sqrt(md2)-sqrt(md1),bevelDir);
}
void main(){
  vec3 n=normalize(norm);if(!gl_FrontFacing)n=-n;
  vec3 geomN=n;
  vec3 baseCol=col;
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 sunDir=normalize(mix(mix(vec3(-.44,.46,-.74),vec3(-.68,.15,-.72),dusk),vec3(.32,.56,-.76),night));
  vec3 skySunDir=normalize(mix(vec3(-.44,.29,-.78),vec3(-.68,.09,-.72),dusk));
  vec3 viewDir=normalize(eye-pos);
  float dist=length(eye-pos);
  float zoneWarp=(noise2(pos.xz*.03)-.5)*14.;
  float snowZone=smoothstep(-158.,-108.,pos.z+zoneWarp);
  float gobiZone=1.-smoothstep(-388.,-320.,pos.z+zoneWarp*.9);
  float sandZone=(1.-snowZone)*(1.-gobiZone);

  // Material classification from vertex color & smooth slope
  float minC=min(baseCol.r,min(baseCol.g,baseCol.b));
  float maxC=max(baseCol.r,max(baseCol.g,baseCol.b));
  float isSnowSurf=snowZone*smoothstep(.52,.70,minC)*smoothstep(.24,.50,geomN.y);
  float isSandSurf=sandZone*smoothstep(.08,.22,baseCol.r-baseCol.b)*smoothstep(.24,.52,geomN.y);
  float isGobiGround=gobiZone*smoothstep(.42,.74,geomN.y)*(1.-smoothstep(.76,.94,minC));
  // Bronze/brass strictly on saturated low-blue metallic colors; terrain gravel/sand/strata never qualify
  float isBronze=smoothstep(.58,.72,baseCol.r)*smoothstep(.34,.46,baseCol.g)*(1.-smoothstep(.34,.43,baseCol.b))*smoothstep(.34,.44,baseCol.r-baseCol.b)*(1.-isSandSurf)*(1.-gobiZone*step(.0,geomN.y)*smoothstep(.7,.95,geomN.y));
  float isVerdigris=smoothstep(.06,.16,baseCol.g-baseCol.r)*smoothstep(.04,.14,baseCol.b-baseCol.r)*(1.-smoothstep(.72,.92,maxC));
  float isRockWall=(1.-smoothstep(.44,.82,geomN.y))*(1.-isBronze*.85)*(1.-isSnowSurf*.85);

  // Next-level Journey procedural world-space ground materials & derivative normal maps
  float rippleCrest=0.;
  float snowRidge=0.;
  float gobiRough=0.;
  float slopeBaseAO=1.;
  if(mode==0){
    float macroFade=1.-smoothstep(28.,92.,dist);
    float nearFade=1.-smoothstep(9.,46.,dist);
    float closeFade=1.-smoothstep(6.,28.,dist);

    // 1. SNOWFIELD: Wind-sculpted sastrugi drifts, powder micro-grain & subtle windward ice-crust ridges
    if(isSnowSurf>.10 && macroFade>.01){
      vec3 swWarp=noiseGrad(pos.xz*.11);
      // Sweeping asymmetric wind-packed snowdrifts (sastrugi)
      vec2 driftDir=vec2(.84,.54);
      float sPhase=dot(pos.xz,driftDir)*1.15+swWarp.x*3.6+sin(pos.z*.08)*.9;
      float sWave=sin(sPhase)+.28*sin(2.*sPhase-.5);
      float sDeriv=cos(sPhase)+.56*cos(2.*sPhase-.5);
      vec2 sGrad=(driftDir*1.15+swWarp.yz*3.6)*sDeriv;
      // Secondary wind-etched ripples + fine crisp powder grain
      vec3 fineSnow=nearFade>.01?noiseGrad(pos.xz*2.4+vec2(swWarp.x*1.2)):vec3(.5,0.,0.);
      vec3 microPow=closeFade>.01?noiseGrad(pos.xz*7.2):vec3(.5,0.,0.);
      vec2 totalGrad=sGrad*.062*macroFade+fineSnow.yz*.055*nearFade+microPow.yz*.032*closeFade;
      n=normalize(n+vec3(-totalGrad.x,0.,-totalGrad.y)*isSnowSurf);
      snowRidge=smoothstep(.15,.85,sWave*.5+.5)*isSnowSurf*macroFade;
      // Subtle icy-cerulean hollow tint vs sunlit powdery cream ridge
      vec3 snowMicro=mix(vec3(.92,.97,1.04),vec3(1.03,1.02,1.00),smoothstep(-.6,.75,sWave)*.65+fineSnow.x*.35);
      baseCol*=mix(vec3(1.),snowMicro,isSnowSurf*(.55*macroFade+.25*nearFade));
    }

    // 2. DESERT SAND: Organic two-scale domain-warped curved wind ripples (zero parallel-stripe look!)
    if(isSandSurf>.10 && macroFade>.01){
      vec3 wMacro=noiseGrad(pos.xz*.075+vec2(2.3,-1.7));
      // Broad sweeping sand swells bending with the dune wind
      vec2 broadDir=vec2(.76,.65);
      float bPhase=dot(pos.xz,broadDir)*.62+wMacro.x*4.4+sin(pos.x*.055-pos.z*.045)*1.5;
      float bWave=sin(bPhase)+.24*sin(2.*bPhase-.65);
      float bDeriv=cos(bPhase)+.48*cos(2.*bPhase-.65);
      vec2 bGrad=(broadDir*.62+wMacro.yz*4.4)*bDeriv*.078*macroFade;

      // Fine organic branching wind-ripples with asymmetric sunlit/slip-face profile
      vec2 rGrad=vec2(0.);
      float rTrough=.5;
      if(nearFade>.01){
        vec3 wFine=noiseGrad(pos.xz*.34+vec2(wMacro.x*1.8,-wMacro.x*1.4));
        // Gently curve ripple angle across the basin so ripples sweep organically


        float rPhase=dot(pos.xz,vec2(4.65,2.16))+wMacro.x*6.2+wFine.x*3.4+sin(pos.x*.22+pos.z*.31)*2.8;
        float rWave=sin(rPhase)+.32*sin(2.*rPhase-.58);
        float rDeriv=cos(rPhase)+.64*cos(2.*rPhase-.58);
        // Distance-smooth anti-aliasing attenuation for crisp, Moire-free ripples
        float rippleAA=nearFade*(1.-smoothstep(18.,44.,dist));
        vec2 dp=vec2(4.65,2.16)+wMacro.yz*6.2+wFine.yz*3.4;
        rGrad=dp*(rDeriv*.028*rippleAA);
        rTrough=rWave*.5+.5;
        rippleCrest=smoothstep(.2,.85,rTrough)*isSandSurf*rippleAA;
        // Subtle warm golden crest vs richer apricot slip-trough micro-albedo
        baseCol*=mix(vec3(.946,.90,.84),vec3(1.05,1.02,.96),mix(.5,rTrough,rippleAA*.85));
      }
      // Subtle micro-grain wind sand texture very close to feet
      vec2 gGrad=closeFade>.01?noiseGrad(pos.xz*9.5).yz*.024*closeFade:vec2(0.);
      vec2 sandGrad=bGrad+rGrad+gGrad;
      n=normalize(n+vec3(-sandGrad.x,0.,-sandGrad.y)*isSandSurf);
      baseCol*=mix(.965,1.035,smoothstep(-.7,.8,bWave)*macroFade*isSandSurf);
    }

    // 3. GOBI GROUND: Gravel pavement with compact sand between the stones.
    if(terrainFace>.5 && isGobiGround>.10 && macroFade>.01){
      vec3 gMacro=noiseGrad(pos.xz*.095-vec2(1.4,3.2));
      float driftPatch=smoothstep(.46,.80,gMacro.x*.72+noise2(pos.xz*.26)*.28);
      baseCol*=mix(vec3(1.),mix(vec3(.94,.96,.98),vec3(1.10,1.05,.94),driftPatch),macroFade*isGobiGround);

      if(nearFade>.01){
        vec3 aggregate=noiseGrad(pos.xz*2.85);
        float silt=1.-smoothstep(2.4,7.2,length((pos.xz-spring)*vec2(.83,1.12)));
        silt*=smoothstep(.87,.99,geomN.y)*smoothstep(.26,.65,gMacro.x*.55+aggregate.x*.45);
        float gravel=(1.-driftPatch*.65)*(1.-silt*.78)*isGobiGround;
        vec2 relief=aggregate.yz*.095*nearFade*gravel;
        baseCol*=1.+(aggregate.x-.5)*.15*gravel*nearFade;
        gobiRough=gravel*nearFade*.66;

        if(closeFade>.01){
          // Jittered stone centers leave gaps of fine grit rather than connecting into a network.
          mat2 grainAxes=mat2(.91,-.414,.414,.91);
          vec2 uv=grainAxes*pos.xz*6.2;
          vec2 cell=floor(uv),seed=hash22(cell+vec2(17.3,5.2));
          vec2 offset=(fract(uv)-(.34+.32*seed))*vec2(.9+.35*seed.y,1.12);
          float radius=mix(.12,.24,seed.x),f=length(offset);
          float flake=(1.-smoothstep(radius-.045,radius+.028,f))*smoothstep(.28,.47,fract(seed.x+seed.y));
          float stone=flake*gravel*closeFade;
          vec3 chips=mix(vec3(.67,.72,.77),vec3(1.22,1.13,.98),smoothstep(.15,.85,seed.y));
          baseCol*=mix(vec3(1.),chips,stone*.80);
          baseCol*=1.+(noise2(pos.xz*16.)-.5)*.13*closeFade;
          relief-=transpose(grainAxes)*offset*(stone*1.18);

          // Only the exposed silt directly around the spring can show shallow cracks.
          float clay=silt*closeFade*(1.-smoothstep(.02,.6,waterFill));
          if(clay>.075){
            vec3 edge=dryEarthVoronoi(pos.xz*1.95+vec2(gMacro.x*.48,-gMacro.x*.38));
            float fineCrack=1.-smoothstep(.018,.06,edge.x);
            baseCol*=mix(vec3(1.),vec3(.74,.68,.60),fineCrack*clay*.70);
            relief-=edge.yz*(smoothstep(.015,.055,edge.x)*(1.-smoothstep(.055,.12,edge.x))*clay*.09);
          }
        }
        n=normalize(n+vec3(-relief.x,0.,-relief.y));
      }
    }

    // 4. CANYON WALLS & MESAS: Crisp triplanar-like sedimentary sandstone strata & erosion rills
    if(isRockWall>.10){
      float wallFade=1.-smoothstep(45.,220.,dist);
      float strataWarp=fbm2(pos.xz*.095)*2.9+sin(pos.x*.14-pos.z*.11)*.65;
      float yCoord=pos.y*1.95+strataWarp;
      // Macro mineral strata + crisp thin shale laminations
      float sMacro=sin(yCoord)*.55+sin(yCoord*2.35+1.1)*.30+sin(yCoord*4.9-.7)*.15;
      float sFine=nearFade>.01?sin(yCoord*7.5+noise2(pos.xz*.45)*2.2):0.;
      float canyonMask=max(gobiZone,sandZone*.82)*(1.-snowZone*.75);
      vec3 strataLow=mix(vec3(.82,.78,.82),vec3(.84,.72,.68),canyonMask);
      vec3 strataHigh=mix(vec3(1.06,1.04,1.02),vec3(1.12,1.03,.92),canyonMask);
      float bandT=smoothstep(-.65,.78,sMacro);
      baseCol*=mix(vec3(1.),mix(strataLow,strataHigh,bandT)*(1.+sFine*.045*nearFade),isRockWall*(.45+.55*canyonMask)*wallFade);
      // Vertical wind/water erosion rills along rock faces (triplanar horizontal coord = x+z)
      vec3 rill=nearFade>.01?noiseGrad(vec2((pos.x+pos.z)*.48,pos.y*.14)):vec3(.5,0.,0.);
      float groove=(cos(yCoord)*.11+cos(yCoord*2.35+1.1)*.055)*isRockWall*wallFade;
      vec3 wallPerturb=vec3(rill.y*.065*nearFade,groove,rill.z*.045*nearFade);
      n=normalize(n+wallPerturb*isRockWall);
      // Subtle ambient occlusion darkening where steep slopes meet the basin floor
      slopeBaseAO=1.-.14*smoothstep(.25,.75,isRockWall)*smoothstep(.35,.75,geomN.y);
    }
  }

  float ndl=dot(n,sunDir);
  float wrapLight=clamp((ndl+.30)/1.30,0.,1.);
  float sharpLight=max(ndl,0.);
  float ndv=max(0.,dot(n,viewDir));
  vec3 halfVec=normalize(sunDir+viewDir);
  float ndh=max(0.,dot(n,halfVec));

  // Soft 9-tap rotated disk PCF directional shadow lookup (Sun & Night Moon)
  float dirShadow=1.;
  if(hasShadow>.5 && mode!=5 && mode!=8 && mode!=19 && dist<62.){
    vec2 suv=vShadowCoord.xy;
    float boxFade=1.-smoothstep(.80,.97,max(abs(suv.x-.5),abs(suv.y-.5))*2.);
    if(boxFade>.01 && vShadowCoord.z>.001 && vShadowCoord.z<.999){
      float bias=max(.0022,.0056*(1.-sharpLight));
      float cur=vShadowCoord.z-bias;
      vec2 tx=vec2(1.25/1536.);
      float sh=step(cur,texture(uShadowMap,suv).r)*1.4;
      sh+=step(cur,texture(uShadowMap,suv+vec2(tx.x,0.)).r);
      sh+=step(cur,texture(uShadowMap,suv-vec2(tx.x,0.)).r);
      sh+=step(cur,texture(uShadowMap,suv+vec2(0.,tx.y)).r);
      sh+=step(cur,texture(uShadowMap,suv-vec2(0.,tx.y)).r);
      sh+=step(cur,texture(uShadowMap,suv+vec2(tx.x,tx.y)*.72).r)*.85;
      sh+=step(cur,texture(uShadowMap,suv+vec2(-tx.x,tx.y)*.72).r)*.85;
      sh+=step(cur,texture(uShadowMap,suv+vec2(tx.x,-tx.y)*.72).r)*.85;
      sh+=step(cur,texture(uShadowMap,suv+vec2(-tx.x,-tx.y)*.72).r)*.85;
      float pcf=sh/8.8;
      dirShadow=mix(1.,mix(.28,1.,pcf),boxFade);
    }
  }

  // Painterly Journey hemisphere GI: warm sun key + cool colored shadows + warm desert bounce
  vec3 skyFill=mix(vec3(.50,.62,.84),vec3(.48,.68,.88),snowZone);
  skyFill=mix(skyFill,vec3(.52,.50,.76),gobiZone);
  skyFill=mix(skyFill,vec3(.64,.42,.50),dusk*.65);
  skyFill=mix(skyFill,vec3(.12,.19,.36),night);

  vec3 groundBounce=mix(vec3(.58,.38,.22),vec3(.34,.48,.62),snowZone);
  groundBounce=mix(groundBounce,vec3(.46,.30,.26),gobiZone);
  groundBounce=mix(groundBounce,vec3(.52,.28,.20),dusk*.55);
  groundBounce=mix(groundBounce,vec3(.07,.10,.18),night);

  vec3 hemi=mix(groundBounce,skyFill,n.y*.5+.5);

  vec3 sunTint=mix(vec3(.94,.68,.38),vec3(.80,.78,.70),snowZone);
  sunTint=mix(sunTint,vec3(.96,.62,.38),gobiZone*.45);
  sunTint=mix(sunTint,vec3(1.18,.58,.28),dusk*.78);
  sunTint=mix(sunTint,vec3(.24,.34,.56),night);

  // Colored atmospheric shadow tint (glacial cerulean on snow, warm violet-plum on desert, deep indigo in Gobi)
  vec3 shadowTint=mix(vec3(.66,.48,.58),vec3(.44,.64,.90),snowZone);
  shadowTint=mix(shadowTint,vec3(.52,.44,.64),gobiZone);
  shadowTint=mix(shadowTint,vec3(.44,.48,.68),night);
  vec3 shadowMix=mix(shadowTint,vec3(1.),dirShadow);

  // Stylized Fresnel rim lighting so characters & monumental silhouettes glow against the sky
  float backlit=pow(clamp(dot(viewDir,-sunDir)*.5+.5,0.,1.),2.2);
  float rimPow=mode==6?2.35:3.1;
  float rim=pow(1.-ndv,rimPow);
  vec3 rimTint=mix(vec3(.58,.36,.18),vec3(.34,.54,.72),snowZone)*(.35+.85*backlit);
  rimTint=mix(rimTint,vec3(.74,.40,.24),gobiZone*.5);
  rimTint=mix(rimTint,vec3(.92,.44,.20),dusk*.75);
  rimTint=mix(rimTint,vec3(.26,.44,.76),night);

  vec3 lit=hemi*.86*mix(vec3(.76,.80,.92),vec3(1.),dirShadow*.5+.5)+sunTint*wrapLight*shadowMix;
  vec3 color=baseCol*lit*slopeBaseAO+rimTint*rim*(mode==6?.82:.44*(1.-isGobiGround*.55))*mix(.38,1.,dirShadow);

  // Biome-specific Journey surface physics
  if(mode==0){
    // Snow: translucent glacial-blue subsurface scatter in shadows & rims + windward ice-crust sheen
    if(isSnowSurf>.10){
      float sss=pow(clamp(dot(-viewDir,sunDir),0.,1.),2.4);
      float rimIce=pow(1.-ndv,2.8)*(.35+.65*wrapLight);
      float coolShade=(1.-sharpLight*dirShadow)*isSnowSurf;
      color+=vec3(.14,.38,.60)*sss*isSnowSurf*(.40+.60*wrapLight)*dirShadow*(1.-night*.62);
      color+=vec3(.18,.44,.68)*rimIce*isSnowSurf*(.35+.35*night);
      color=mix(color,color*vec3(.80,.93,1.14),coolShade*.50*(1.-night*.35));
      // Subtle glossy ice-crust sheen on sunlit windward sastrugi ridges
      float iceCrust=pow(ndh,28.)*snowRidge*dirShadow*(1.-night*.75);
      color+=vec3(.42,.62,.82)*iceCrust*.55;
    }
    // Sand: Journey golden-apricot velvet grazing sheen + warm bounced shadow fill + soft ripple highlight
    if(isSandSurf>.10){
      float velvet=pow(1.-ndv,2.15)*(.35+.65*wrapLight)*dirShadow;
      float forwardSheen=pow(clamp(dot(viewDir,-sunDir),0.,1.),2.0)*pow(1.-ndv,1.65);
      vec3 sandSheenCol=mix(vec3(.48,.28,.11),vec3(.66,.30,.12),dusk);
      color+=sandSheenCol*(velvet*.44+forwardSheen*.34)*isSandSurf*(1.-night*.82);
      // Warm orange-apricot bounced light inside shaded dune troughs so shadows glow like Journey
      float sandShade=(1.-sharpLight*dirShadow)*isSandSurf*(1.-night*.85);
      color+=vec3(.14,.065,.028)*sandShade;
      // Soft noise-modulated sunlit ripple crest sheen (smooth normal, clamped)
      float anisoSpec=pow(ndh,16.)*(.38+.62*rippleCrest)*isSandSurf*dirShadow*(.65+.35*noise2(pos.xz*1.4));
      color+=vec3(.46,.32,.14)*min(anisoSpec,.52)*(1.-night*.85);
    }
    // Gobi gravel subtle sunlit mineral dry-stone roughness micro-sheen (clamped, zero flat-face artifacts)
    if(gobiRough>.10){
      float drySpec=pow(ndh,20.)*gobiRough*dirShadow*(1.-night*.82)*(.4+.6*noise2(pos.xz*3.8));
      color+=vec3(.20,.15,.11)*min(drySpec,.24);
    }
    // Weathered Bronze / Brass & Verdigris metallic specular + sky reflection
    if(isBronze>.15 || isVerdigris>.2){
      float metal=max(isBronze,isVerdigris*.55);
      float specExp=mix(26.,52.,isBronze);
      float metalSpec=pow(ndh,specExp)*dirShadow*(.65+.55*metal);
      float metalFres=pow(1.-ndv,3.4);
      vec3 metalCol=mix(vec3(.46,.82,.78),vec3(1.18,.88,.46),isBronze);
      color+=metalCol*metalSpec*(.75+.45*dusk)*(1.-night*.55);
      color+=mix(skyFill,metalCol,.45)*metalFres*metal*.32;
    }
  }
  // Foliage & prayer flags (mode 7): warm backlit subsurface translucency
  if(mode==7){
    float foliageSSS=pow(clamp(dot(viewDir,-sunDir),0.,1.),2.4)*dirShadow*(1.-night*.8);
    color+=baseCol*vec3(1.15,.98,.72)*foliageSSS*.48;
  }

  // Subtle world-space surface grain
  float textureScale=mix(.028,.010,smoothstep(18.,95.,dist));
  color+=textureScale*(noise2(pos.xz*2.1+pos.y*.45)-.5);

  // Journey signature micro-glitter: crisp snow diamond crystals & sunlit desert quartz sparkles
  if(mode==0 && geomN.y>.34 && sharpLight>.14 && dist<42. && dirShadow>.40){
    float sparkleFade=(1.-smoothstep(22.,42.,dist))*(1.-night*.74)*dirShadow;
    // Scale 1: Crisp dancing micro-facets shifted slightly by view direction for genuine sparkle parallax
    vec2 cell1=pos.xz*12.5+vec2(pos.y*2.3);
    vec2 id1=floor(cell1);
    vec2 h1=hash22(id1);
    vec2 fp1=fract(cell1)-(.25+.5*h1);
    float dot1=1.-smoothstep(0.,.24,length(fp1));
    vec3 facetN1=normalize(n+vec3(h1.x-.5,0.,h1.y-.5)*.58);
    float spec1=pow(max(0.,dot(reflect(-sunDir,facetN1),viewDir)),22.);
    float twinkle1=.55+.45*sin(time*2.9+h1.x*31.4);
    float glint1=smoothstep(.84,1.,h1.y)*dot1*(.28*pow(ndh,12.)+.92*spec1)*twinkle1*sparkleFade;

    // Scale 2: Fine pinpoints of glittering diamond/quartz micro-grains
    vec2 cell2=pos.xz*22.5+vec2(7.3,3.1);
    vec2 h2=hash22(floor(cell2));
    float dot2=1.-smoothstep(0.,.22,length(fract(cell2)-(.28+.44*h2)));
    float glint2=smoothstep(.88,1.,h2.x)*dot2*pow(ndh,14.)*(.5+.5*sin(time*4.1+h2.y*43.))*sparkleFade;

    if(isSnowSurf>.22){
      vec3 prism=mix(vec3(.72,.96,1.38),vec3(1.22,1.18,1.34),h1.x);
      color+=prism*min(glint1*1.15+glint2*.95,1.65)*isSnowSurf;
    }else if(isSandSurf>.22){
      vec3 quartz=mix(vec3(1.42,1.08,.56),vec3(1.38,1.22,.82),h1.x);
      color+=quartz*min(glint1*1.02+glint2*.82,1.45)*isSandSurf;
    }
  }

  // Painterly indigo-tinted traveler contact shadow
  if(mode==0){
    float height=max(0.,traveler.y-shadowY);
    float spread=smoothstep(0.,1.6,height);
    float radius=mix(.64,.92,spread);
    float shade=mix(.28,.12,spread)*(1.-smoothstep(.05,radius,length((pos.xz-traveler.xz)*vec2(1.,.86))));
    for(int i=0;i<2;i++){
      float contact=1.-smoothstep(.035,.24,length(pos.xz-feet[i].xz));
      shade+=.32*contact*(1.-smoothstep(.04,.34,abs(pos.y-feet[i].y)));
    }
    float receiver=(1.-smoothstep(.25,.68,abs(pos.y-shadowY)))*smoothstep(.12,.65,geomN.y);
    color*=mix(vec3(1.),vec3(.26,.37,.61),min(shade*1.35,.8)*receiver);
  }

  // Active relic radial aura & campfire / brazier / sundial dynamic local lighting
  if(mode<5 && relicPos.y>-500.){
    float rd=length(pos-relicPos);
    float aura=exp(-rd*rd*.075)*(.68+.32*sin(time*2.6));
    color+=vec3(.38,.34,.18)*aura;
  }
  if(mode<7 && firePos.y>-500.){
    vec3 fVec=firePos-pos;
    float fd=length(fVec);
    vec3 fDir=fVec/max(fd,.001);
    float fNdl=max(0.,dot(n,fDir));
    float fShadow=1.;
    if(mode==0){
      vec2 toP=pos.xz-firePos.xz, toT=traveler.xz-firePos.xz;
      float dT=length(toT);
      if(dT>.25 && length(toP)>dT){
        float proj=dot(toP,toT/dT);
        float perp=length(toP-(toT/dT)*proj);
        if(proj>dT)fShadow=smoothstep(.22,.58,perp);
      }
    }
    float flicker=.86+.14*sin(time*11.3+pos.x)+.06*cos(time*17.1+pos.z);
    float fireLight=exp(-fd*fd*.058)*flicker*fNdl*fShadow*(.66+1.26*night+firePulse*2.8);
    color+=vec3(1.32,.56,.19)*fireLight;
  }
  if(mode<7 && night>.22 && sundialPos.y>-500.){
    float sd=length(pos-sundialPos);
    vec3 sDir=normalize(sundialPos-pos);
    float sGlow=exp(-sd*sd*.085)*max(0.,dot(n,sDir)+.25)*(.68+.32*sin(time*2.2))*night;
    color+=vec3(.30,.72,1.28)*sGlow*.92;
  }
  if(mode<7 && (dusk>.18 || night>.18) && gatePos.y>-500.){
    for(float side=-1.;side<=1.;side+=2.){
      vec3 bPos=gatePos+vec3(side*2.40,.55,1.05);
      float bd=length(pos-bPos);
      vec3 bDir=normalize(bPos-pos);
      float bGlow=exp(-bd*bd*.12)*max(0.,dot(n,bDir))*(.82+.18*sin(time*9.5+side*3.))*(dusk*.55+night*1.05);
      color+=vec3(1.18,.66,.26)*bGlow;
    }
  }
  if(mode==0 && waterFill>.02){
    float wd=length(pos.xz-spring);
    float wet=1.-smoothstep(waterFill*2.4,waterFill*3.6,wd/springScale);
    if(wet>.01){
      color*=1.-wet*.30;
      color+=vec3(.28,.62,.66)*wet*pow(max(0.,dot(reflect(-sunDir,n),viewDir)),20.)*.75;
    }
  }
  // Expanding Q scan wave + trailing iridescent shimmer
  if(scanAge>=0. && scanAge<3.5 && mode<5){
    float waveR=scanAge*17.;
    float range=length(pos.xz-scanOrigin.xz)-waveR;
    float ring=1.-smoothstep(.08,1.15,abs(range));
    float trail=smoothstep(-5.5,0.,range)*(1.-smoothstep(0.,.18,range));
    float fade=1.-smoothstep(2.4,3.5,scanAge);
    float lineWidth=clamp(fwidth(range),.035,.32);
    float leadingEdge=1.-smoothstep(.055,.055+lineWidth,abs(range));
    float echoBand=1.-smoothstep(.08,.48+lineWidth,abs(range+2.1));
    color+=(vec3(.42,.82,.72)*leadingEdge+vec3(.20,.58,.52)*ring
           +vec3(.10,.30,.34)*echoBand+vec3(.06,.20,.22)*trail)*fade;
  }

  // Height-based Exponential Aerial Perspective Fog tuned per biome + solar in-scattering
  float desert=smoothstep(108.,168.,-eye.z);
  float gobiCam=smoothstep(320.,390.,-eye.z);
  vec3 rayDir=normalize(pos-eye);
  vec3 mist=biomeHorizonColor(desert,gobiCam,haze,dusk,night);
  float sunScatter=pow(max(0.,dot(rayDir,skySunDir)),4.5)*(1.-night);
  vec3 scatterTint=mix(vec3(.30,.24,.18),vec3(.56,.34,.14),max(desert,gobiCam*.8));
  scatterTint=mix(scatterTint,vec3(.68,.28,.12),dusk*.85);
  mist+=scatterTint*sunScatter*(1.-haze*.35);
  if(night>.15){
    float moonScatter=pow(max(0.,dot(rayDir,normalize(vec3(.32,.48,-.78)))),6.);
    mist+=vec3(.10,.18,.34)*moonScatter*night;
  }

  vec2 windCoordinates=vec2(pos.x*.28+pos.z*.065,(pos.z-time*8.)*.10);
  float gust=haze<.001?.5:smoothstep(.32,.78,noise2(windCoordinates));
  float relY=max(0.,pos.y-min(eye.y,traveler.y)-4.);
  float heightAtten=mix(.58,1.,exp(-relY*.022));
  float baseFogRate=mix(.00165,.00195,desert);
  baseFogRate=mix(baseFogRate,.00185,gobiCam);
  float distFog=1.-exp(-max(0.,dist-3.)*(baseFogRate*heightAtten+haze*(.025+.020*gust)));
  float fog=min(distFog,.95);

  if(sandWind>.001){
    vec2 flow=pos.xz-vec2(4.4,.9)*time;
    float bands=smoothstep(.44,.76,noise2(vec2(flow.x*.061,flow.y*.39)));
    float floorY=sandPlane.z+dot(clamp(pos.xz-traveler.xz,vec2(-10.),vec2(10.)),sandPlane.xy);
    float low=1.-smoothstep(1.2,6.0,pos.y-floorY);
    float blown=sandWind*low*bands;
    vec3 grit=mix(vec3(.84,.58,.32),vec3(.20,.20,.26),night);
    if(mode==0)color=mix(color,grit,blown*.23*max(0.,geomN.y));
    color=mix(color,grit,blown*smoothstep(5.,36.,dist)*.23);
  }
  if(mode==0 && pos.z>-58. && pos.z<-35. && pos.y>26. && isBronze>.1)
    color+=night*baseCol*(.48+.16*sin(time*1.9+pos.x))+.12*iceFlash;
  color=mix(color,mist,fog);
  float clarity=1.;
  if(sandWind>.001){
    float scatter=1.-sandTransmission(dist,sandWind,time);
    if(mode==9)scatter*=mix(.16,1.,smoothstep(13.,27.,dist));
    color=mix(color,sandBank(rayDir,eye,time,tod),scatter);
    clarity=1.-sandWind*smoothstep(14.,31.,dist);
  }
  pixel=vec4(color,clarity);
}`;
const liteFrag=`#version 300 es
precision highp float;precision highp int;
in vec3 pos,norm,col,vShadowCoord;
flat in float trackId,terrainFace;
uniform vec3 trailWindow,offset;
uniform sampler2D uShadowMap;
uniform vec3 eye,scanOrigin,feet[2],traveler,chest,relicPos,firePos,sundialPos,gatePos;
uniform vec2 spring;
uniform vec3 sandPlane;
uniform float time,haze,sandWind,scanAge,waterFill,shadowY,tod,hasShadow,heartPulse;
uniform float avatarFade;
uniform float firePulse,iceSpan,iceFlash,detailLevel;
uniform float seepFill,channelFill,springScale;
uniform int mode;
out vec4 pixel;
${desertAtmosphere}
float hash(vec2 v){return fract(sin(dot(v,vec2(23.14,91.7)))*4313.7);}
vec2 hash22(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.xx+p3.yz)*p3.zy);
}
float noise2(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
  vec3 n=normalize(norm);if(!gl_FrontFacing)n=-n;
  vec3 geomN=n;
  vec3 baseCol=col;
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 sunDir=normalize(mix(mix(vec3(-.44,.46,-.74),vec3(-.68,.15,-.72),dusk),vec3(.32,.56,-.76),night));
  vec3 skySunDir=normalize(mix(vec3(-.44,.29,-.78),vec3(-.68,.09,-.72),dusk));
  vec3 viewDir=normalize(eye-pos);
  float dist=length(eye-pos);
  float zoneWarp=0.;
  float snowZone=smoothstep(-158.,-108.,pos.z+zoneWarp);
  float gobiZone=1.-smoothstep(-388.,-320.,pos.z+zoneWarp*.9);
  float sandZone=(1.-snowZone)*(1.-gobiZone);

  // Material classification from vertex color & smooth slope
  float minC=min(baseCol.r,min(baseCol.g,baseCol.b));
  float maxC=max(baseCol.r,max(baseCol.g,baseCol.b));
  float isSnowSurf=snowZone*smoothstep(.52,.70,minC)*smoothstep(.24,.50,geomN.y);
  float isSandSurf=sandZone*smoothstep(.08,.22,baseCol.r-baseCol.b)*smoothstep(.24,.52,geomN.y);
  float isGobiGround=gobiZone*smoothstep(.42,.74,geomN.y)*(1.-smoothstep(.76,.94,minC));
  float isBronze=smoothstep(.58,.72,baseCol.r)*smoothstep(.34,.46,baseCol.g)*(1.-smoothstep(.34,.43,baseCol.b))*smoothstep(.34,.44,baseCol.r-baseCol.b)*(1.-isSandSurf)*(1.-isGobiGround);
  float nearFade=1.-smoothstep(12.,46.,dist);
  float crystal=0.;
  if(mode==0 && nearFade>.001){
    float grit=noise2(pos.xz*2.1+pos.y*.45)-.5;
    float wave=sin(dot(pos.xz,vec2(3.68,8.73))+2.6*sin(pos.x*.76+pos.z*.19)+1.28*sin(pos.z*.45+pos.x*.083));
    float ridge=sin(dot(pos.xz,vec2(.84,1.43))+.83*sin(pos.x*2.));
    baseCol+=nearFade*(grit*.042+wave*.046*isSandSurf*(1.-smoothstep(12.,30.,dist))+ridge*.011*isSnowSurf);
    n.xz+=vec2(.32,.82)*nearFade*(.058*ridge*isSnowSurf+.058*wave*isSandSurf);
    n=normalize(n);
    if(isSnowSurf+isSandSurf>.4){
      vec2 uv=pos.xz*11.+pos.y*2.;
      vec2 h=hash22(floor(uv));
      vec2 p=fract(uv)-(.25+.5*h);
      crystal=(1.-smoothstep(0.,.052,dot(p,p)))*smoothstep(.85,1.,h.y)*(.55+.45*sin(time*2.9+h.x*31.4));
    }
  }
  float ndl=dot(n,sunDir);
  float wrapLight=clamp((ndl+.30)/1.30,0.,1.);
  float sharpLight=max(ndl,0.);
  float ndv=clamp(dot(n,viewDir),0.,1.);
  vec3 halfVec=normalize(sunDir+viewDir);
  float ndh=max(0.,dot(n,halfVec));

  // Soft 9-tap rotated disk PCF directional shadow lookup (Sun & Night Moon)
  float dirShadow=1.;
  if(hasShadow>.5 && mode!=5 && mode!=8 && mode!=19 && dist<62.){
    vec2 suv=vShadowCoord.xy;
    float boxFade=1.-smoothstep(.80,.97,max(abs(suv.x-.5),abs(suv.y-.5))*2.);
    if(boxFade>.01 && vShadowCoord.z>.001 && vShadowCoord.z<.999){
      float bias=max(.0022,.0056*(1.-sharpLight));
      float cur=vShadowCoord.z-bias;
      vec2 tx=vec2(1.25/1536.);
      float sh=step(cur,texture(uShadowMap,suv).r)*1.4;
      sh+=step(cur,texture(uShadowMap,suv+vec2(tx.x,0.)).r);
      sh+=step(cur,texture(uShadowMap,suv-vec2(tx.x,0.)).r);
      sh+=step(cur,texture(uShadowMap,suv+vec2(0.,tx.y)).r);
      sh+=step(cur,texture(uShadowMap,suv-vec2(0.,tx.y)).r);
      float pcf=sh/5.4;
      dirShadow=mix(1.,mix(.28,1.,pcf),boxFade);
    }
  }

  // Painterly Journey hemisphere GI: warm sun key + cool colored shadows + warm desert bounce
  vec3 skyFill=mix(vec3(.50,.62,.84),vec3(.48,.68,.88),snowZone);
  skyFill=mix(skyFill,vec3(.52,.50,.76),gobiZone);
  skyFill=mix(skyFill,vec3(.64,.42,.50),dusk*.65);
  skyFill=mix(skyFill,vec3(.12,.19,.36),night);

  vec3 groundBounce=mix(vec3(.58,.38,.22),vec3(.34,.48,.62),snowZone);
  groundBounce=mix(groundBounce,vec3(.46,.30,.26),gobiZone);
  groundBounce=mix(groundBounce,vec3(.52,.28,.20),dusk*.55);
  groundBounce=mix(groundBounce,vec3(.07,.10,.18),night);

  vec3 hemi=mix(groundBounce,skyFill,n.y*.5+.5);

  vec3 sunTint=mix(vec3(.94,.68,.38),vec3(.80,.78,.70),snowZone);
  sunTint=mix(sunTint,vec3(.96,.62,.38),gobiZone*.45);
  sunTint=mix(sunTint,vec3(1.18,.58,.28),dusk*.78);
  sunTint=mix(sunTint,vec3(.24,.34,.56),night);

  // Colored atmospheric shadow tint (glacial cerulean on snow, warm violet-plum on desert, deep indigo in Gobi)
  vec3 shadowTint=mix(vec3(.66,.48,.58),vec3(.44,.64,.90),snowZone);
  shadowTint=mix(shadowTint,vec3(.52,.44,.64),gobiZone);
  shadowTint=mix(shadowTint,vec3(.44,.48,.68),night);
  vec3 shadowMix=mix(shadowTint,vec3(1.),dirShadow);

  // Stylized Fresnel rim lighting so characters & monumental silhouettes glow against the sky
  float backlit=pow(clamp(dot(viewDir,-sunDir)*.5+.5,0.,1.),2.2);
  float rimPow=mode==6?2.35:3.1;
  float rim=(1.-ndv)*(1.-ndv)*(1.-ndv);
  vec3 rimTint=mix(vec3(.58,.36,.18),vec3(.34,.54,.72),snowZone)*(.35+.85*backlit);
  rimTint=mix(rimTint,vec3(.74,.40,.24),gobiZone*.5);
  rimTint=mix(rimTint,vec3(.92,.44,.20),dusk*.75);
  rimTint=mix(rimTint,vec3(.26,.44,.76),night);

  vec3 lit=hemi*.86*mix(vec3(.76,.80,.92),vec3(1.),dirShadow*.5+.5)+sunTint*wrapLight*shadowMix;
  float fresnel=1.-ndv;
  vec3 color=baseCol*lit+rimTint*rim*(.44-.24*isGobiGround)*mix(.38,1.,dirShadow);
  float sss=clamp(dot(-viewDir,sunDir),0.,1.);
  sss*=sss;
  if(mode==7){
    color+=baseCol*vec3(1.15,.98,.72)*sss*dirShadow*(1.-night*.8)*.48;
  }else{
    float shine=ndh*ndh;shine*=shine;shine*=shine;shine*=shine;
    float back=sss*dirShadow*(1.-night*.62);
    float shadow=(1.-sharpLight*dirShadow);
    if(isSnowSurf>.10){
      color+=vec3(.14,.38,.60)*back*isSnowSurf*(.4+.6*wrapLight);
      color+=vec3(.18,.44,.68)*rim*isSnowSurf*(.35+.35*night)*(.35+.65*wrapLight);
      color*=mix(vec3(1.),vec3(.8,.93,1.14),shadow*isSnowSurf*.50*(1.-night*.35));
      color+=vec3(.28,.42,.58)*shine*shine*isSnowSurf*.26*nearFade*dirShadow;
    }
    if(isSandSurf>.10){
      float velvet=fresnel*fresnel*(.35+.65*wrapLight+sss*.77)*dirShadow;
      color+=vec3(.48,.28,.11)*velvet*.44*isSandSurf*(1.-night*.82);
      color+=vec3(.14,.065,.028)*shadow*isSandSurf*(1.-night*.85);
      color+=vec3(.28,.18,.084)*shine*isSandSurf*dirShadow*(1.-night*.85);
    }
    color+=vec3(1.1,1.,1.04)*crystal*shine*nearFade*dirShadow*(1.-night*.7);
    if(isBronze>.15){
      color+=vec3(1.18,.88,.46)*(shine*shine*dirShadow*(1.-night*.52)+rim*.26)*isBronze;
      if(pos.z>-58. && pos.z<-35. && pos.y>26.)color+=night*baseCol*(.48+.16*sin(time*1.9+pos.x))+.12*iceFlash;
    }
  }
  // Painterly indigo-tinted traveler contact shadow
  if(mode==0 && abs(pos.z-traveler.z)<1.3){
    float height=max(0.,traveler.y-shadowY);
    float spread=smoothstep(0.,1.6,height);
    float radius=mix(.64,.92,spread);
    float shade=mix(.28,.12,spread)*(1.-smoothstep(.05,radius,length((pos.xz-traveler.xz)*vec2(1.,.86))));
    for(int i=0;i<2;i++){
      float contact=1.-smoothstep(.035,.24,length(pos.xz-feet[i].xz));
      shade+=.32*contact*(1.-smoothstep(.04,.34,abs(pos.y-feet[i].y)));
    }
    float receiver=(1.-smoothstep(.25,.68,abs(pos.y-shadowY)))*smoothstep(.12,.65,geomN.y);
    color*=mix(vec3(1.),vec3(.26,.37,.61),min(shade*1.35,.8)*receiver);
  }

  // Active relic radial aura & campfire / brazier / sundial dynamic local lighting
  if(mode<5 && relicPos.y>-500. && abs(pos.z-relicPos.z)<14.){
    float rd=length(pos-relicPos);
    float aura=exp(-rd*rd*.075)*(.68+.32*sin(time*2.6));
    color+=vec3(.38,.34,.18)*aura;
  }
  if(mode<7 && firePos.y>-500. && abs(pos.z-firePos.z)<16.){
    vec3 fVec=firePos-pos;
    float fd=length(fVec);
    vec3 fDir=fVec/max(fd,.001);
    float fNdl=max(0.,dot(n,fDir));
    float fShadow=1.;
    if(mode==0){
      vec2 toP=pos.xz-firePos.xz, toT=traveler.xz-firePos.xz;
      float dT=length(toT);
      if(dT>.25 && length(toP)>dT){
        float proj=dot(toP,toT/dT);
        float perp=length(toP-(toT/dT)*proj);
        if(proj>dT)fShadow=smoothstep(.22,.58,perp);
      }
    }
    float flicker=.86+.14*sin(time*11.3+pos.x)+.06*cos(time*17.1+pos.z);
    float fireLight=exp(-fd*fd*.058)*flicker*fNdl*fShadow*(.66+1.26*night+firePulse*2.8);
    color+=vec3(1.32,.56,.19)*fireLight;
  }
  if(mode<7 && night>.22 && sundialPos.y>-500. && abs(pos.z-sundialPos.z)<14.){
    float sd=length(pos-sundialPos);
    vec3 sDir=normalize(sundialPos-pos);
    float sGlow=exp(-sd*sd*.085)*max(0.,dot(n,sDir)+.25)*(.68+.32*sin(time*2.2))*night;
    color+=vec3(.30,.72,1.28)*sGlow*.92;
  }
  if(mode<7 && (dusk>.18 || night>.18) && gatePos.y>-500. && abs(pos.z-gatePos.z)<14.){
    for(float side=-1.;side<=1.;side+=2.){
      vec3 bPos=gatePos+vec3(side*2.40,.55,1.05);
      float bd=length(pos-bPos);
      vec3 bDir=normalize(bPos-pos);
      float bGlow=exp(-bd*bd*.12)*max(0.,dot(n,bDir))*(.82+.18*sin(time*9.5+side*3.))*(dusk*.55+night*1.05);
      color+=vec3(1.18,.66,.26)*bGlow;
    }
  }
  if(mode==0 && waterFill>.02){
    float wd=length(pos.xz-spring);
    float wet=1.-smoothstep(waterFill*2.4,waterFill*3.6,wd/springScale);
    if(wet>.01){
      color*=1.-wet*.30;
      color+=vec3(.28,.62,.66)*wet*pow(max(0.,dot(reflect(-sunDir,n),viewDir)),20.)*.75;
    }
  }
  // Expanding Q scan wave + trailing iridescent shimmer
  if(scanAge>=0. && scanAge<3.5 && mode<5){
    float waveR=scanAge*17.;
    float range=length(pos.xz-scanOrigin.xz)-waveR;
    float ring=1.-smoothstep(.08,1.15,abs(range));
    float trail=smoothstep(-5.5,0.,range)*(1.-smoothstep(0.,.18,range));
    float fade=1.-smoothstep(2.4,3.5,scanAge);
    float lineWidth=clamp(fwidth(range),.035,.32);
    float leadingEdge=1.-smoothstep(.055,.055+lineWidth,abs(range));
    float echoBand=1.-smoothstep(.08,.48+lineWidth,abs(range+2.1));
    color+=(vec3(.42,.82,.72)*leadingEdge+vec3(.20,.58,.52)*ring
           +vec3(.10,.30,.34)*echoBand+vec3(.06,.20,.22)*trail)*fade;
  }

  // Height-based Exponential Aerial Perspective Fog tuned per biome + solar in-scattering
  float desert=smoothstep(108.,168.,-eye.z);
  float gobiCam=smoothstep(320.,390.,-eye.z);
  vec3 rayDir=normalize(pos-eye);
  vec3 mist=biomeHorizonColor(desert,gobiCam,haze,dusk,night);
  float sunScatter=pow(max(0.,dot(rayDir,skySunDir)),4.5)*(1.-night);
  vec3 scatterTint=mix(vec3(.30,.24,.18),vec3(.56,.34,.14),max(desert,gobiCam*.8));
  scatterTint=mix(scatterTint,vec3(.68,.28,.12),dusk*.85);
  mist+=scatterTint*sunScatter*(1.-haze*.35);
  if(night>.15){
    float moonScatter=pow(max(0.,dot(rayDir,normalize(vec3(.32,.48,-.78)))),6.);
    mist+=vec3(.10,.18,.34)*moonScatter*night;
  }

  vec2 windCoordinates=vec2(pos.x*.28+pos.z*.065,(pos.z-time*8.)*.10);
  float gust=haze<.001?.5:smoothstep(.32,.78,noise2(windCoordinates));
  float relY=max(0.,pos.y-min(eye.y,traveler.y)-4.);
  float heightAtten=mix(.58,1.,exp(-relY*.022));
  float baseFogRate=mix(.00165,.00195,desert);
  baseFogRate=mix(baseFogRate,.00185,gobiCam);
  float distFog=1.-exp(-max(0.,dist-3.)*(baseFogRate*heightAtten+haze*(.025+.020*gust)));
  float fog=min(distFog,.95);

  if(sandWind>.001){
    vec2 flow=pos.xz-vec2(4.4,.9)*time;
    float bands=smoothstep(.44,.76,noise2(vec2(flow.x*.061,flow.y*.39)));
    float floorY=sandPlane.z+dot(clamp(pos.xz-traveler.xz,vec2(-10.),vec2(10.)),sandPlane.xy);
    float low=1.-smoothstep(1.2,6.0,pos.y-floorY);
    float blown=sandWind*low*bands;
    vec3 grit=mix(vec3(.84,.58,.32),vec3(.20,.20,.26),night);
    if(mode==0)color=mix(color,grit,blown*.23*max(0.,geomN.y));
    color=mix(color,grit,blown*smoothstep(5.,36.,dist)*.23);
  }
  color=mix(color,mist,fog);
  float clarity=1.;
  if(sandWind>.001){
    float scatter=1.-sandTransmission(dist,sandWind,time);
    if(mode==9)scatter*=mix(.16,1.,smoothstep(13.,27.,dist));
    color=mix(color,sandBank(rayDir,eye,time,tod),scatter);
    clarity=1.-sandWind*smoothstep(14.,31.,dist);
  }
  pixel=vec4(color,clarity);
}`;
class Renderer{
  constructor(canvas){
    const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"high-performance"});if(!gl)throw Error("此浏览器未能启动 WebGL 2，请开启硬件加速后重试。");
    this.canvas=canvas;this.gl=gl;
    this.multiDraw=gl.getExtension('WEBGL_multi_draw');
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const model=debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)||'';
    this.software=/swiftshader|llvmpipe|software|basic render/i.test(model);
    this.integrated=/Intel.*(HD Graphics|Iris|UHD)|AMD Radeon\(TM\) Graphics|Radeon.*[678]\d\dM\b|Mali|Adreno/i.test(model);
    this.discrete=/GeForce|Radeon RX|Intel.*Arc/i.test(model);
    this.gpuName=this.software?'软件渲染':/Intel.*UHD/i.test(model)?'Intel UHD':/Intel/i.test(model)?'Intel':/NVIDIA/i.test(model)?'NVIDIA':/AMD|Radeon/i.test(model)?'AMD':'WebGL 2';
    this.floatColor=!!gl.getExtension("EXT_color_buffer_float");











    this.maxPrints=128;
    this.footData=new Float32Array(this.maxPrints*54);
    this.footVao=gl.createVertexArray();this.footBuf=gl.createBuffer();
    gl.bindVertexArray(this.footVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.footBuf);
    gl.bufferData(gl.ARRAY_BUFFER,this.footData.byteLength,gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,36,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,36,12);
    gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,36,20);
    gl.bindVertexArray(null);

    this.maxParticles=1200;
    this.particleData=new Float32Array(this.maxParticles*8);
    this.particleVao=gl.createVertexArray();this.particleBuf=gl.createBuffer();
    gl.bindVertexArray(this.particleVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.particleBuf);
    gl.bufferData(gl.ARRAY_BUFFER,this.particleData.byteLength,gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);
    gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,32,24);
    gl.bindVertexArray(null);

    this.fbos=null;
    this.fboW=0;this.fboH=0;
    this.quality=2;this.scaleLevel=0;
    this.frameTiming={last:null,count:0,total:0,readyAt:0,fastSince:null};

    this.shadowSize=document.documentElement.classList.contains("touch-ui")?1024:1536;
    this.shadowTex=gl.createTexture();
    this.shadowFbo=gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,this.shadowSize,this.shadowSize,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.shadowTex,0);
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
      gl.deleteFramebuffer(this.shadowFbo);gl.deleteTexture(this.shadowTex);
      this.shadowFbo=null;this.shadowTex=null;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    // Submit all programs together so shader compilation can overlap world construction.
    gl.getExtension("KHR_parallel_shader_compile");
    this.pendingPrograms=[];
    this.shaderCache=new Map();
    this.scene=this.program(sceneVert,sceneFrag);
    this.liteLand=this.program(landVert,liteFrag);
    this.land=this.program(landVert,landFrag);
    this.shadowProg=this.program(shadowVert,shadowFrag);
    this.sky=this.program(skyVert,skyFrag);
    this.dust=this.program(dustVert,dustFrag);
    this.burst=this.program(burstVert,burstFrag);
    this.foot=this.program(footVert,footFrag);
    this.bright=this.program(quadVert,brightFrag);
    this.down=this.program(quadVert,downFrag);
    this.blur=this.program(quadVert,blurFrag);
    this.post=this.program(quadVert,postFrag);
    gl.flush();
  }
  static lightBasis(tod=0){
    const s=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
    const m=(a,b,t)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*t);
    const dusk=s(0,.5,tod)*(1-s(.5,1,tod)),night=s(.45,1,tod);
    const d=unit(m(m([-.44,.46,-.74],[-.68,.15,-.72],dusk),[.32,.56,-.76],night));
    const r=unit(cross([0,1,0],d)), u=cross(d,r);
    return {lRight:r,lUp:u,lDir:d};
  }
  shadowFrame(c){
    const basis=Renderer.lightBasis(c.tod||0);
    const step=104/this.shadowSize, t=c.traveler||[0,0,0];
    const px=Math.round((t[0]*basis.lRight[0]+t[1]*basis.lRight[1]+t[2]*basis.lRight[2])/step)*step;
    const py=Math.round((t[0]*basis.lUp[0]+t[1]*basis.lUp[1]+t[2]*basis.lUp[2])/step)*step;
    const pz=t[0]*basis.lDir[0]+t[1]*basis.lDir[1]+t[2]*basis.lDir[2];
    const shCenter=[0,1,2].map(i=>px*basis.lRight[i]+py*basis.lUp[i]+pz*basis.lDir[i]);
    return {...basis,shCenter};
  }
  beginShadow(c,frameTime){
    if(!this.shadowFbo||!this.quality)return false;
    const last=this.lastShadow;
    // Keep the depth map and light projection together between shadow updates.
    if(last&&Math.abs(c.tod-last.tod)<.018){
      const movement=Math.hypot(c.traveler[0]-last.x,c.traveler[1]-last.y,c.traveler[2]-last.z);
      const interval=movement<.15?72:this.quality===1?48:this.scaleLevel>0?32:15;
      if(movement<.7&&frameTime-last.time<interval)return false;
    }
    const [x,y,z]=c.traveler;
    this.lastShadow={time:frameTime,tod:c.tod,x,y,z};
    const gl=this.gl,u=this.shadowProg.u;
    this._sh=this.shadowFrame(c);
    const {shCenter,lRight,lUp,lDir}=this._sh;
    // The light's orthographic bounds are independent of the camera frustum.
    this.shadowPlanes=[[lRight,52],[lUp,52],[lDir,95]].flatMap(([axis,limit])=>[
      clipPlane(axis,shCenter,limit),clipPlane(axis.map(v=>-v),shCenter,limit),
    ]);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFbo);
    gl.viewport(0,0,this.shadowSize,this.shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);
    gl.useProgram(this.shadowProg.p);
    gl.vertexAttrib2f(3,0,0);
    gl.uniform3fv(u.shCenter,this._sh.shCenter);
    gl.uniform3fv(u.lRight,this._sh.lRight);gl.uniform3fv(u.lUp,this._sh.lUp);gl.uniform3fv(u.lDir,this._sh.lDir);
    if(u.time)gl.uniform1f(u.time,c.time);if(u.haze)gl.uniform1f(u.haze,c.haze);
    if(u.traveler)gl.uniform3fv(u.traveler,c.traveler);
    if(u.travelerVel)gl.uniform3fv(u.travelerVel,c.travelerVel||[0,0,0]);
    return true;
  }
  drawShadow(mesh,mode=0,offset=[0,0,0],angle=0,tilt=0,bank=0){
    if(!this.shadowFbo)return;
    const gl=this.gl,u=this.shadowProg.u;
    gl.uniform1i(u.mode,mode);gl.uniform3fv(u.offset,offset);gl.uniform1f(u.angle,angle);gl.uniform1f(u.tilt,tilt);gl.uniform1f(u.bank,bank);
    this.drawMesh(mesh,this.shadowPlanes);
  }
  program(vs,fs){
    const gl=this.gl,p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      let shader=this.shaderCache.get(source);
      if(!shader){
        shader=gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        this.shaderCache.set(source,shader);
      }
      gl.attachShader(p,shader);
    }
    gl.linkProgram(p);
    const entry={p,u:{}};
    this.pendingPrograms.push(entry);
    return entry;
  }
  finishPrograms(){
    const gl=this.gl;
    for(const {p,u} of this.pendingPrograms){
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
        for(const shader of this.shaderCache.values()){
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        }
        throw Error(gl.getProgramInfoLog(p));
      }
      const count=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
      for(let i=0;i<count;i++){
        const name=gl.getActiveUniform(p,i).name;
        u[name]=gl.getUniformLocation(p,name);
      }
    }
    for(const shader of this.shaderCache.values())gl.deleteShader(shader);
    this.shaderCache.clear();
    this.pendingPrograms.length=0;
  }







  makeTarget(w,h,withDepth){
    const gl=this.gl,tex=gl.createTexture(),fbo=gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    const ifmt=this.floatColor?gl.RGBA16F:gl.RGBA8;
    const type=this.floatColor?gl.HALF_FLOAT:gl.UNSIGNED_BYTE;
    gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,gl.RGBA,type,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    let depth=null;
    if(withDepth){
      depth=gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    }
    const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {fbo,tex,depth,ok,w,h};
  }
  disposeTargets(){
    const gl=this.gl;if(!this.fbos)return;
    for(const t of this.fbos.all){
      if(t.fbo)gl.deleteFramebuffer(t.fbo);
      if(t.tex)gl.deleteTexture(t.tex);
      if(t.depth)gl.deleteRenderbuffer(t.depth);
    }
    this.fbos=null;
  }
  ensureTargets(w,h){
    if(this.fbos&&this.fboW===w&&this.fboH===h&&this.smallBloom===(this.quality===0))return;
    this.disposeTargets();
    this.smallBloom=this.quality===0;
    const bw=Math.max(1,w>>(this.quality===0?2:1)),bh=Math.max(1,h>>(this.quality===0?2:1));
    const qw=Math.max(1,w>>(this.quality===0?3:2)),qh=Math.max(1,h>>(this.quality===0?3:2));
    const ew=Math.max(1,w>>(this.quality===0?4:3)),eh=Math.max(1,h>>(this.quality===0?4:3));
    const buildAll=()=>({
      scene:this.makeTarget(w,h,true),
      bloomA:this.makeTarget(bw,bh,false),bloomB:this.makeTarget(bw,bh,false),
      bloom2A:this.makeTarget(qw,qh,false),bloom2B:this.makeTarget(qw,qh,false),
      bloom3A:this.makeTarget(ew,eh,false),bloom3B:this.makeTarget(ew,eh,false)
    });
    let t=buildAll();
    let list=[t.scene,t.bloomA,t.bloomB,t.bloom2A,t.bloom2B,t.bloom3A,t.bloom3B];
    if(list.some(x=>!x.ok)&&this.floatColor){
      for(const x of list){
        if(x.fbo)this.gl.deleteFramebuffer(x.fbo);if(x.tex)this.gl.deleteTexture(x.tex);if(x.depth)this.gl.deleteRenderbuffer(x.depth);
      }
      this.floatColor=false;
      t=buildAll();
      list=[t.scene,t.bloomA,t.bloomB,t.bloom2A,t.bloom2B,t.bloom3A,t.bloom3B];
    }
    if(list.every(x=>x.ok)){
      this.fbos={...t,bw,bh,qw,qh,ew,eh,all:list};
      this.fboW=w;this.fboH=h;
    }else{
      for(const x of list){
        if(x.fbo)this.gl.deleteFramebuffer(x.fbo);if(x.tex)this.gl.deleteTexture(x.tex);if(x.depth)this.gl.deleteRenderbuffer(x.depth);
      }
    }
  }
  mesh(build,chunked=false){
    const builder=new Builder();
      if(chunked&&this.touchDisplay)builder.data=new SceneBuffer(1280000,9);
    build(builder);
    return this.uploadMesh(builder.data,9,chunked,builder.groundEnd);
  }
  dynamicMesh(){
    const mesh=this.uploadMesh([],9,false);
    mesh.vertices=new Float32Array(0);
    return mesh;
  }
  updateMesh(mesh,data){
    const gl=this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);
    if(mesh.vertices.length!==data.length){
      mesh.vertices=new Float32Array(data.length);
      gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices.byteLength,gl.DYNAMIC_DRAW);
    }
    mesh.vertices.set(data);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.vertices);
    mesh.count=data.length/9;
  }
  swayMesh(build,chunked=false){
    const builder=new SwayBuilder();
      if(chunked&&this.touchDisplay)builder.data=new SceneBuffer(320000,11);
    build(builder);
    return this.uploadMesh(builder.data,11,chunked);
  }
  uploadMesh(data,stride,chunked,groundEnd=0){
      if(data instanceof SceneBuffer)data=data.view();
    const gl=this.gl,vao=gl.createVertexArray(),buf=gl.createBuffer(),bytes=stride*4;
    // Foliage can extend beyond the unanimated vertex bounds.
    const {vertices,chunks,ground}=chunked?spatialMesh(data,stride,stride===11?2:.05,groundEnd):{vertices:new Float32Array(data)};
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,bytes,i*12);}
    if(stride===11){gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.FLOAT,false,bytes,36);}
    if(ground){
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,ground,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,1,gl.UNSIGNED_BYTE,false,0,0);
    }
    gl.bindVertexArray(null);
    const mesh={vao,buf,count:vertices.length/stride,chunks};
    if(chunks){
      mesh.visible=[];mesh.vegetation=stride===11;
      mesh.starts=new Int32Array(chunks.length);mesh.counts=new Int32Array(chunks.length);
    }else if(data.length){
      let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
      for(let i=0;i<data.length;i+=stride){
        minX=Math.min(minX,data[i]);maxX=Math.max(maxX,data[i]);
        minY=Math.min(minY,data[i+1]);maxY=Math.max(maxY,data[i+1]);
        minZ=Math.min(minZ,data[i+2]);maxZ=Math.max(maxZ,data[i+2]);
      }
      const cx=(minX+maxX)*.5,cy=(minY+maxY)*.5,cz=(minZ+maxZ)*.5;
      mesh.bounds={cx,cy,cz,r:Math.hypot(maxX-cx,maxY-cy,maxZ-cz)+1.6};
    }
    return mesh;
  }
  visibleObject(bounds,offset,angle,tilt,bank){
    const {cx,cy,cz,r}=bounds;
    let x=cx,y=cy,z=cz;
    if(angle||tilt||bank){
      const ca=Math.cos(angle),sa=Math.sin(angle),cb=Math.cos(bank),sb=Math.sin(bank);
      const ct=Math.cos(tilt),st=Math.sin(tilt),ty=cy*ct-cz*st,tz=cy*st+cz*ct;
      const bx=cx*cb-ty*sb;
      x=bx*ca+tz*sa;y=cx*sb+ty*cb;z=tz*ca-bx*sa;
    }
    x+=offset[0];y+=offset[1];z+=offset[2];
    for(const p of this.viewPlanes){
      const n=p.normal;
      if(n[0]*x+n[1]*y+n[2]*z+p.offset+p.len*r<0)return false;
    }
    return true;
  }
  // Cull complete tiles, then draw near geometry first to reject hidden fragments early.
  drawMesh(mesh,planes){
    const gl=this.gl;
    gl.bindVertexArray(mesh.vao);
    if(!mesh.chunks){gl.drawArrays(gl.TRIANGLES,0,mesh.count);return;}
    const visible=mesh.visible, color=planes===this.viewPlanes;
    const eye=color?this.camPos:null, vegetation=mesh.vegetation;
    const range=vegetation?(this.quality===0?95:170):(this.quality===0?155:260);
    visible.length=0;
    for(const tile of mesh.chunks){
      if(!intersectsView(tile,planes))continue;
      if(color){
        const x=tile.center[0]-eye[0],z=tile.center[2]-eye[2];
        const dx=Math.max(0,Math.abs(x)-tile.radius[0]),dz=Math.max(0,Math.abs(z)-tile.radius[2]);
        const d=dx*dx+dz*dz;
        if(this.quality<2&&!tile.ground&&d>range*range&&tile.radius[0]<42)continue;
        tile.depth=d;
      }
      visible.push(tile);
    }
    if(color)visible.sort((a,b)=>a.depth-b.depth);
    const {starts,counts}=mesh;
    let n=0,prev=-1;
    for(const tile of visible){
      if(prev===tile.start)counts[n-1]+=tile.end-tile.start;
      else{starts[n]=tile.start;counts[n]=tile.end-tile.start;n++;}
      prev=tile.end;
    }
    if(n&&this.multiDraw)this.multiDraw.multiDrawArraysWEBGL(gl.TRIANGLES,starts,0,counts,0,n);
    else for(let i=0;i<n;i++)gl.drawArrays(gl.TRIANGLES,starts[i],counts[i]);
  }














  prepareCamera(c){
    this.camPos=c.eye;const {yaw,pitch,eye}=c;
    this.camState=c;
    const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    const forward=[sy*cp,sp,-cy*cp],right=[cy,0,sy],up=[-sy*sp,cp,cy*sp];
    const lens=[(c.lens||1.43)*this.canvas.height/this.canvas.width,c.lens||1.43];
    const side=(axis,scale)=>forward.map((n,i)=>n+axis[i]*scale);
    this.viewAxes={forward,right,up,lens};
    this.viewPlanes=[
      clipPlane(forward,eye,-.07),clipPlane(forward.map(v=>-v),eye,1200),
      clipPlane(side(right,lens[0]),eye),clipPlane(side(right,-lens[0]),eye),
      clipPlane(side(up,lens[1]),eye),clipPlane(side(up,-lens[1]),eye),
    ];
  }
  camera(program,c){
    const gl=this.gl,u=program.u,{forward,right,up,lens}=this.viewAxes;
    gl.useProgram(program.p);
    gl.uniform3fv(u.forward,forward);gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);
    gl.uniform2f(u.lens,lens[0],lens[1]);if(u.eye)gl.uniform3fv(u.eye,c.eye);if(u.haze)gl.uniform1f(u.haze,c.haze);if(u.time)gl.uniform1f(u.time,c.time);if(u.tod)gl.uniform1f(u.tod,c.tod||0);
    if(u.traveler)gl.uniform3fv(u.traveler,c.traveler);
    if(u.travelerVel)gl.uniform3fv(u.travelerVel,c.travelerVel||[0,0,0]);
    if(u.firePos)gl.uniform3fv(u.firePos,c.firePos||[0,-999,0]);
    if(u.sandWind)gl.uniform1f(u.sandWind,c.sandWind);
    if(u.sandPlane)gl.uniform3fv(u.sandPlane,c.sandPlane);
  }
  // Windowed feedback, with a longer recovery interval to avoid resizing every few frames.
  sampleFrame(time,frozen){
    const t=this.frameTiming;
    if(frozen||document.hidden||t.last===null||time-t.last>500){
      t.last=frozen||document.hidden?null:time;
      t.count=t.total=t.worst=t.slow=0;t.fastSince=null;t.readyAt=time+450;
      return;
    }
    const delta=time-t.last;t.last=time;
    if(delta<=0||time<t.readyAt)return;
    t.total+=delta;t.worst=Math.max(t.worst,delta);
    if(++t.count<6||t.total<820)return;
    // Ignore one-off stalls for adaptation, but show the full average on the meter.
    const ms=(t.total-t.worst)/(t.count-1);
    this.fps=Math.round(1000*t.count/t.total);
    const meter=this.meter;
    if(meter&&!meter.hidden)meter.textContent=this.fps+' FPS  ·  '+this.canvas.width+'×'+this.canvas.height+'  ·  '+this.gpuName;
    t.count=t.total=t.worst=0;
    let next=this.scaleLevel;
    t.slow=ms>18.65?t.slow+1:0;
    if(ms>24||t.slow>=2){
      t.slow=0;
      t.fastSince=null;
      next+=ms>40?3:ms>29?2:1;
    }else if(ms<14.9||ms<17.1&&Math.abs(this.fps-60)<2){
      t.fastSince??=time;
      if(time-t.fastSince>(ms<12?3800:9600)&&time>t.recoverAt){next--;t.fastSince=null;}
    }else t.fastSince=null;
    next=Math.min(this.maxStep,Math.max(this.minStep,next));
    if(next===this.scaleLevel)return;
    if(next>this.scaleLevel)t.recoverAt=time+10500;
    this.setRenderStep(next);
    t.readyAt=time+620;
  }
  setRenderStep(n){
    const level=this.autoQuality?(n<5?2:n<7?1:0):this.preference;
    if(this.quality!==level){
      this.lastShadow=null;
      this.quality=level;
    }
    this.scaleLevel=n;
    this.maxParticles=[570,860,1200][level];
  }
  qualityLevel(value){
    this.preference=value;
      this.autoQuality=value===3;
      const touch=document.documentElement.classList.contains('touch-ui');
      this.touchDisplay=touch;this.sceneWidths=touch?phoneWidths:renderWidths;
      if(touch){
        this.minStep=[9,6,2,this.software?9:5][value];
        this.maxStep=[10,9,8,10][value];
        this.setRenderStep([9,7,3,this.software?10:8][value]);
      }else{
        this.minStep=[7,4,0,this.software?8:0][value];
        this.maxStep=[10,9,7,this.software?10:9][value];
        this.setRenderStep([7,4,0,this.software?9:this.integrated?7:this.discrete?1:4][value]);
      }



    this.frameTiming={last:null,count:0,total:0,readyAt:0,fastSince:null,recoverAt:0};
    this.lastShadow=null;
  }
  renderRatio(){
    const area=Math.max(1,this.canvas.clientWidth*this.canvas.clientHeight);
      const width=this.sceneWidths[this.scaleLevel];
    return Math.min(this.deviceRatio||1,1.6,Math.sqrt((width*width*9/16)/area));
  }


































  needsResize(){
    const {canvas,dpr}=this;
    return dpr!==this.renderRatio()||canvas.width!==Math.max(1,Math.round(canvas.clientWidth*dpr))
      ||canvas.height!==Math.max(1,Math.round(canvas.clientHeight*dpr))
      ||this.deviceRatio!==window.devicePixelRatio;
  }
  begin(c){
    const gl=this.gl,canvas=this.canvas;
    this.deviceRatio=window.devicePixelRatio;
    this.dpr=this.renderRatio();
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const w=Math.max(1,Math.round(canvas.clientWidth*this.dpr)),h=Math.max(1,Math.round(canvas.clientHeight*this.dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    this.ensureTargets(w,h);
    this.prepareCamera(c);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbos?this.fbos.scene.fbo:null);
    gl.viewport(0,0,w,h);
    gl.clearColor(.4,.55,.6,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);this.camera(this.scene,c);
    gl.vertexAttrib2f(3,0,0);
    const su=this.scene.u, sh=this._sh||this.shadowFrame(c);
    gl.uniform1f(su.firePulse,c.firePulse||0);gl.uniform1f(su.iceSpan,c.span??1);
    gl.uniform1f(su.iceFlash,c.flash||0);gl.uniform1f(su.detailLevel,this.quality);
    gl.uniform1f(su.riftOpen,c.riftOpen);gl.uniform1f(su.heartPulse,c.heartPulse);gl.uniform3fv(su.chest,c.chest);
    gl.uniform1f(su.scanAge,c.scanAge);gl.uniform3fv(su.scanOrigin,c.scanOrigin);
    gl.uniform3fv(su['feet[0]'],c.feet);
    gl.uniform1f(su.shadowY,c.shadowY);
    gl.uniform3fv(su.relicPos,c.relicPos||[0,-999,0]);
    if(su.sundialPos)gl.uniform3fv(su.sundialPos,c.sundialPos||[0,-999,0]);
    if(su.gatePos)gl.uniform3fv(su.gatePos,c.gatePos||[0,-999,0]);
    if(su.shCenter)gl.uniform3fv(su.shCenter,sh.shCenter);
    if(su.lRight)gl.uniform3fv(su.lRight,sh.lRight);
    if(su.lUp)gl.uniform3fv(su.lUp,sh.lUp);
    if(su.lDir)gl.uniform3fv(su.lDir,sh.lDir);
    if(this.shadowTex&&su.uShadowMap){
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);
      gl.uniform1i(su.uShadowMap,2);if(su.hasShadow)gl.uniform1f(su.hasShadow,this.quality===0?0:1);
      gl.activeTexture(gl.TEXTURE0);
    }else if(su.hasShadow){gl.uniform1f(su.hasShadow,0);}
  }
  drawLand(mesh,mode){
    const c=this.camState,gl=this.gl,program=this.quality===2?this.land:this.liteLand,su=program.u,sh=this._sh||this.shadowFrame(c);
    this.camera(program,c);
    gl.uniform1i(su.mode,mode);
    gl.uniform1f(su.firePulse,c.firePulse||0);
    gl.uniform1f(su.iceFlash,c.flash||0);

    gl.uniform2f(su.spring,this.spring.x,this.spring.z);
    gl.uniform1f(su.springScale,this.spring.scale);
    gl.uniform1f(su.waterFill,this.fill);
    gl.uniform1f(su.scanAge,c.scanAge);gl.uniform3fv(su.scanOrigin,c.scanOrigin);
    gl.uniform3fv(su['feet[0]'],c.feet);
    gl.uniform1f(su.shadowY,c.shadowY);
    gl.uniform3fv(su.relicPos,c.relicPos||[0,-999,0]);
    if(su.sundialPos)gl.uniform3fv(su.sundialPos,c.sundialPos||[0,-999,0]);
    if(su.gatePos)gl.uniform3fv(su.gatePos,c.gatePos||[0,-999,0]);
    if(su.shCenter)gl.uniform3fv(su.shCenter,sh.shCenter);
    if(su.lRight)gl.uniform3fv(su.lRight,sh.lRight);
    if(su.lUp)gl.uniform3fv(su.lUp,sh.lUp);
    if(su.lDir)gl.uniform3fv(su.lDir,sh.lDir);
    if(this.shadowTex&&su.uShadowMap){
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);
      gl.uniform1i(su.uShadowMap,2);if(su.hasShadow)gl.uniform1f(su.hasShadow,this.quality===0?0:1);
      gl.activeTexture(gl.TEXTURE0);
    }else if(su.hasShadow){gl.uniform1f(su.hasShadow,0);}
    this.drawMesh(mesh,this.viewPlanes);
    gl.useProgram(this.scene.p);
  }
  draw(mesh,mode=0,offset=[0,0,0],angle=0,tilt=0,bank=0){
    if(mesh.chunks&&(mode===0||mode===7)){this.drawLand(mesh,mode);return;}
    if(!mesh.count)return;
    if(mesh.bounds&&mode!==10&&mode!==15&&mode!==21&&!this.visibleObject(mesh.bounds,offset,angle,tilt,bank))return;
    const gl=this.gl,u=this.scene.u;gl.uniform1i(u.mode,mode);gl.uniform3fv(u.offset,offset);gl.uniform1f(u.angle,angle);gl.uniform1f(u.tilt,tilt);gl.uniform1f(u.bank,bank);
    this.drawMesh(mesh,this.viewPlanes);
  }
  fadeAvatar(amount){
    this.gl.uniform1f(this.scene.u.avatarFade,amount);
  }
  setSpring(spring,fill,seep,channel){
    this.spring=spring;this.fill=fill;
    const gl=this.gl,u=this.scene.u;
    gl.uniform2f(u.spring,spring.x,spring.z);
    gl.uniform1f(u.springScale,spring.scale);
    gl.uniform1f(u.waterFill,fill);
    gl.uniform1f(u.seepFill,seep);gl.uniform1f(u.channelFill,channel);
  }
  drawFootprints(list,c){
    if(!list||!list.length)return;
    const gl=this.gl,count=Math.min(list.length,this.maxPrints),data=this.footData;
    const corners=[[-.17,-.27,-1,-1],[.17,-.27,1,-1],[.17,.27,1,1],[-.17,-.27,-1,-1],[.17,.27,1,1],[-.17,.27,-1,1]];
    let k=0;
    for(let i=0;i<count;i++){
      const fp=list[i];
      const angle=-fp.yaw, sa=Math.sin(angle), ca=Math.cos(angle);
      const st=Math.sin(fp.tilt), ct=Math.cos(fp.tilt), sb=Math.sin(fp.bank), cb=Math.cos(fp.bank);
      const lifeAlpha=Math.max(0,1-fp.age/fp.life);
      for(let v=0;v<6;v++){
        const lx=corners[v][0]*(fp.paw?.5:1), lz=corners[v][1]*(fp.paw?.34:1), ly=.020;
        const tx=lx, ty=ly*ct-lz*st, tz=ly*st+lz*ct;
        const bx=tx*cb-ty*sb, by=tx*sb+ty*cb, bz=tz;
        data[k++]=ca*bx+sa*bz+fp.x;
        data[k++]=by+fp.y;
        data[k++]=-sa*bx+ca*bz+fp.z;
        data[k++]=corners[v][2];
        data[k++]=corners[v][3];
        data[k++]=fp.kind;
        data[k++]=lifeAlpha;
        data[k++]=angle;
        data[k++]=fp.depth;
      }
    }
    gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-4);
    this.camera(this.foot,c);
    gl.bindVertexArray(this.footVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.footBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,k));
    gl.drawArrays(gl.TRIANGLES,0,count*6);
    gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.BLEND);gl.depthMask(true);
    gl.useProgram(this.scene.p);
  }
  blurTier(a,b,radius){
    const gl=this.gl,u=this.blur.u;
    gl.viewport(0,0,a.w,a.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,b.fbo);gl.bindTexture(gl.TEXTURE_2D,a.tex);
    gl.uniform2f(u.uStep,radius/a.w,0);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,a.fbo);gl.bindTexture(gl.TEXTURE_2D,b.tex);
    gl.uniform2f(u.uStep,0,radius/a.h);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  finish(c,blowingSand){
    const gl=this.gl;
    // Use the scene depth buffer to shade the sky only where geometry left it visible.
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    this.camera(this.sky,c);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.depthFunc(gl.LESS);
    gl.useProgram(this.scene.p);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    if(c.current)this.draw(c.current,21,c.ventPos,c.time*1.93);

    if(c.sandWind>.001&&blowingSand)this.draw(blowingSand,15);
    if(c.particles&&c.particles.length){
      const count=Math.min(c.particles.length,this.maxParticles),data=this.particleData;
      for(let i=0;i<count;i++){
        const p=c.particles[i],k=i*8,a=Math.max(0,1-p.age/p.life);
        data[k]=p.x;data[k+1]=p.y;data[k+2]=p.z;data[k+3]=p.r;data[k+4]=p.g;data[k+5]=p.b;data[k+6]=p.size;data[k+7]=a*p.alpha;
      }
      this.camera(this.burst,c);gl.uniform1f(this.burst.u.dpr,this.dpr);
      gl.bindVertexArray(this.particleVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.particleBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,count*8));
      gl.drawArrays(gl.POINTS,0,count);
    }
    const dustCount=Math.round(((c.eye[2]>-124?330:70)+72*c.sandWind)*(this.quality===0?.53:1));
    this.camera(this.dust,c);gl.uniform1f(this.dust.u.dpr,this.dpr);gl.bindVertexArray(null);gl.drawArrays(gl.POINTS,0,dustCount);
    gl.disable(gl.BLEND);gl.depthMask(true);

    if(!this.fbos)return;
    const {scene,bloomA,bloomB,bloom2A,bloom2B,bloom3A,bloom3B,bw,bh,qw,qh,ew,eh}=this.fbos;
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0);

    gl.bindFramebuffer(gl.FRAMEBUFFER,bloomA.fbo);gl.viewport(0,0,bw,bh);
    gl.useProgram(this.bright.p);gl.bindTexture(gl.TEXTURE_2D,scene.tex);gl.uniform1i(this.bright.u.uScene,0);
    gl.drawArrays(gl.TRIANGLES,0,3);

    gl.useProgram(this.down.p);gl.uniform1i(this.down.u.uTex,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,bloom2A.fbo);gl.viewport(0,0,qw,qh);
    gl.bindTexture(gl.TEXTURE_2D,bloomA.tex);gl.uniform2f(this.down.u.uStep,.5/bw,.5/bh);
    gl.drawArrays(gl.TRIANGLES,0,3);

    gl.bindFramebuffer(gl.FRAMEBUFFER,bloom3A.fbo);gl.viewport(0,0,ew,eh);
    gl.bindTexture(gl.TEXTURE_2D,bloom2A.tex);gl.uniform2f(this.down.u.uStep,.5/qw,.5/qh);
    gl.drawArrays(gl.TRIANGLES,0,3);

    gl.useProgram(this.blur.p);gl.uniform1i(this.blur.u.uTex,0);
    if(this.quality>0)this.blurTier(bloomA,bloomB,1.0);
    if(this.quality>0)this.blurTier(bloom2A,bloom2B,1.25);
    this.blurTier(bloom3A,bloom3B,1.45);
    if(this.scaleLevel===0)this.blurTier(bloom3A,bloom3B,2.1);

    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.fboW,this.fboH);
    this.camera(this.post,c);
    gl.uniform1i(this.post.u.reduced,this.quality===0?1:0);
    gl.uniform1f(this.post.u.scanAge,c.scanAge);
    if(this.post.u.edgeWrap)gl.uniform1f(this.post.u.edgeWrap,c.edgeWrap||0);
    if(this.post.u.edgeCol)gl.uniform3fv(this.post.u.edgeCol,c.edgeCol||[.86,.82,.74]);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.tex);gl.uniform1i(this.post.u.uScene,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bloomA.tex);gl.uniform1i(this.post.u.uBloom,1);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,bloom2A.tex);gl.uniform1i(this.post.u.uBloom2,2);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,bloom3A.tex);gl.uniform1i(this.post.u.uBloom3,3);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST);
  }
}
window.TracesRenderer=Renderer;
})();

