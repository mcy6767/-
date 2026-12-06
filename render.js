(function(){
"use strict";
// Shared camera depth transform for scene geometry, footprints and particles.
const cameraDepth = `float cameraDepth(float z){
  const float nearPlane=.07, farPlane=1200.;
  return ((farPlane+nearPlane)*z-2.*nearPlane*farPlane)/(farPlane-nearPlane);
}`;
const tintCache=new Map();
function rgb(hex){
  if(!tintCache.has(hex)){const n=parseInt(hex.slice(1),16);tintCache.set(hex,[(n>>16)/255,(n>>8&255)/255,(n&255)/255]);}
  return tintCache.get(hex);
}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function unit(a){const length=Math.hypot(...a)||1;return a.map(k=>k/length);}
class Builder {
  constructor(){this.data=[];}
  tri(a,b,c,color){const n=unit(cross(b.map((x,i)=>x-a[i]),c.map((x,i)=>x-a[i])));const t=rgb(color);for(const p of [a,b,c])this.data.push(...p,...n,...t);}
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

const shadowVert=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=3) in vec2 aSway;
uniform vec3 offset,traveler,travelerVel,shCenter,lRight,lUp,lDir;
uniform float angle,tilt,bank,time,haze;uniform int mode;
void main(){
  float s=sin(angle), c=cos(angle);mat3 rot=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
  float st=sin(tilt), ct=cos(tilt);
  float sb=sin(bank), cb=cos(bank);
  mat3 joint=mat3(cb,sb,0.,-sb,cb,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,ct,st,0.,-st,ct);
  vec3 pos=rot*(joint*aPos)+offset;
  if(mode==7 && aSway.x>.001){
    float windStrength=1.+haze*2.1;
    float gust=sin(time*2.15+pos.x*.15+pos.z*.13+aSway.y)*.55
      +sin(time*5.1+pos.x*.42+pos.z*.31+aSway.y*1.7)*.32+.24;
    float amp=aSway.x*aSway.x*(.075+.14*windStrength);
    vec2 relXZ=pos.xz-traveler.xz;float dXZ=length(relXZ);
    float inHeight=smoothstep(-.35,.25,pos.y-traveler.y)*(1.-smoothstep(1.35,2.25,pos.y-traveler.y));
    float prox=(1.-smoothstep(.18,1.48,dXZ))*inHeight;float speed=length(travelerVel.xz);
    vec2 pushDir=dXZ>.02?relXZ/dXZ:normalize(travelerVel.xz+vec2(.01,1.));
    vec2 moveDir=speed>.15?travelerVel.xz/speed:vec2(0.);
    float wake=sin(time*10.2-dXZ*4.0+aSway.y)*exp(-dXZ*.85)*min(speed*.15,1.);
    float bend=prox*(.48+.30*min(speed*.18,1.))*aSway.x;
    vec2 deflect=pushDir*bend+moveDir*prox*(.24*min(speed*.2,1.)+.18*wake)*aSway.x;
    pos.x+=gust*amp*.65+deflect.x;pos.z+=gust*amp*1.25+deflect.y;
    pos.y-=abs(gust)*amp*.18+length(deflect)*.42;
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
uniform vec3 eye,forward,right,up,offset,traveler,travelerVel,shCenter,lRight,lUp,lDir;uniform vec2 lens,spring;uniform float angle,tilt,bank,time,haze,riftOpen;uniform int mode;
out vec3 pos,norm,col,vShadowCoord;
flat out float trackId;
${cameraDepth}
void main(){
  trackId=aSway.x;
  float s=sin(angle), c=cos(angle);mat3 rot=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
  float st=sin(tilt), ct=cos(tilt);
  float sb=sin(bank), cb=cos(bank);
  mat3 joint=mat3(cb,sb,0.,-sb,cb,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,ct,st,0.,-st,ct);
  pos=rot*(joint*aPos)+offset; norm=rot*(joint*aNormal);col=aColor;
  if(mode==15)col=vec3(aSway,0.);
  if(mode==7 && aSway.x>.001){
    float windStrength=1.+haze*2.1;
    float gust=sin(time*2.15+pos.x*.15+pos.z*.13+aSway.y)*.55
      +sin(time*5.1+pos.x*.42+pos.z*.31+aSway.y*1.7)*.32+.24;
    float amp=aSway.x*aSway.x*(.075+.14*windStrength);
    vec2 relXZ=pos.xz-traveler.xz;
    float dXZ=length(relXZ);
    float inHeight=smoothstep(-.35,.25,pos.y-traveler.y)*(1.-smoothstep(1.35,2.25,pos.y-traveler.y));
    float prox=(1.-smoothstep(.18,1.48,dXZ))*inHeight;
    float speed=length(travelerVel.xz);
    vec2 pushDir=dXZ>.02?relXZ/dXZ:normalize(travelerVel.xz+vec2(.01,1.));
    vec2 moveDir=speed>.15?travelerVel.xz/speed:vec2(0.);
    float wake=sin(time*10.2-dXZ*4.0+aSway.y)*exp(-dXZ*.85)*min(speed*.15,1.);
    float bend=prox*(.48+.30*min(speed*.18,1.))*aSway.x;
    vec2 deflect=pushDir*bend+moveDir*prox*(.24*min(speed*.2,1.)+.18*wake)*aSway.x;
    pos.x+=gust*amp*.65+deflect.x;
    pos.z+=gust*amp*1.25+deflect.y;
    pos.y-=abs(gust)*amp*.18+length(deflect)*.42;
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
  }
  vec3 rSh=pos-shCenter;
  vShadowCoord=vec3(dot(rSh,lRight)/104.+.5,dot(rSh,lUp)/104.+.5,(-dot(rSh,lDir)/95.)*.5+.5);
  vec3 rel=pos-eye;float depth=dot(rel,forward);
  gl_Position=vec4(dot(rel,right)*lens.x,dot(rel,up)*lens.y,cameraDepth(depth),depth);
}`;

// Sky and geometry converge on the same moving dust bank at long range.
const desertAtmosphere=`
float sandTransmission(float dist,float wind,float time){
  float density=.122+.018*sin(time*.73)+.009*sin(time*1.61);
  float cover=1.-pow(1.-wind,3.);
  return mix(1.,exp(-max(0.,dist-5.)*density*wind),cover);
}
vec3 sandBank(vec3 ray,vec3 eye,float time,float tod){
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 dust=mix(vec3(.78,.56,.34),vec3(.65,.37,.21),dusk);
  dust=mix(dust,vec3(.16,.145,.17),night);
  float across=ray.x*8.+ray.z*2.+eye.x*.057+eye.z*.012-time*.57;
  float billow=sin(across+sin(ray.y*9.-time*.31))*.052
              +sin(across*2.7+ray.y*14.-time*.36)*.022;
  return dust*(1.+billow+.085*ray.y);
}`;
const sceneFrag=`#version 300 es
precision highp float;precision highp int;
in vec3 pos,norm,col,vShadowCoord;
flat in float trackId;
uniform vec3 trailWindow;
uniform sampler2D uShadowMap;
uniform vec3 eye,scanOrigin,feet[2],traveler,chest,relicPos,firePos,sundialPos,gatePos;
uniform vec2 spring;
uniform vec3 sandPlane;
uniform float time,haze,sandWind,scanAge,waterFill,shadowY,tod,hasShadow,heartPulse;
uniform float seepFill,channelFill;
uniform int mode;
out vec4 pixel;
${desertAtmosphere}
float hash(vec2 v){return fract(sin(dot(v,vec2(23.14,91.7)))*4313.7);}
float noise2(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
  if(mode==15){
    float h=col.x,phase=col.y,flow=pos.x-time*7.8;
    float cloud=noise2(vec2(flow*.105+phase,pos.z*.30+h*1.25));
    float filaments=noise2(vec2(flow*.27+phase,h*4.8+pos.z*.38));
    float core=.33+.15*sin(flow*.31+phase)+.10*(filaments-.5);
    float vertical=(h-core)*4.3;
    float plume=exp(-vertical*vertical)*smoothstep(0.,.12,h)*(1.-smoothstep(.74,1.,h));
    float envelope=smoothstep(.22,.69,cloud)*(.46+.54*filaments);
    float range=length(pos.xz-eye.xz);
    float fade=smoothstep(1.3,4.5,range)*(1.-smoothstep(29.,55.,range));
    float sunlit=smoothstep(.32,.70,filaments);
    vec3 dustColor=mix(vec3(.48,.30,.16),vec3(1.70,1.17,.65),sunlit);
    dustColor=mix(dustColor,mix(vec3(.19,.18,.25),vec3(.62,.54,.49),sunlit),smoothstep(.45,1.,tod));
    float incidence=abs(dot(normalize(norm),normalize(eye-pos)));
    pixel=vec4(dustColor,sandWind*fade*plume*envelope*sandTransmission(range,sandWind,time)*(.38+.56*smoothstep(.025,.25,incidence)));
    return;
  }
  vec3 n=normalize(norm);if(!gl_FrontFacing)n=-n;
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 sunDir=normalize(mix(mix(vec3(-.44,.46,-.74),vec3(-.68,.15,-.72),dusk),vec3(.32,.56,-.76),night));
  vec3 viewDir=normalize(eye-pos);
  float dist=length(eye-pos);
  float zoneWarp=(noise2(pos.xz*.03)-.5)*14.;
  float snowZone=smoothstep(-158.,-108.,pos.z+zoneWarp);
  float gobiZone=1.-smoothstep(-388.,-320.,pos.z+zoneWarp*.9);
  float sandZone=(1.-snowZone)*(1.-gobiZone);

  // Micro-surface normal physics: wind-packed snow sastrugi, desert sand ripples, gobi gravel
  if(mode==0 && n.y>.32 && dist<42.){
    float nearFade=1.-smoothstep(8.,38.,dist);
    if(snowZone>.2){
      float sastrugi=sin(pos.x*1.85+pos.z*.95+noise2(pos.xz*.55)*4.2);
      n=normalize(n+vec3(sastrugi*.055,0.,sastrugi*.035)*snowZone*nearFade);
    }
    if(sandZone>.2){
      float warp=noise2(pos.xz*.68)*5.4;
      float ripple=cos(pos.x*6.2+pos.z*2.7+warp);
      n=normalize(n+vec3(ripple*.12,0.,ripple*.06)*sandZone*nearFade);
    }
    if(gobiZone>.25){
      float pebble=(noise2(pos.xz*6.8)-.5)*.16;
      float pebble2=(noise2(pos.xz*6.8+vec2(4.1,1.7))-.5)*.16;
      n=normalize(n+vec3(pebble,0.,pebble2)*gobiZone*nearFade);
    }
  }

  float ndl=dot(n,sunDir);
  float wrapLight=clamp((ndl+.28)/1.28,0.,1.);
  float sharpLight=max(ndl,0.);

  // Hemisphere ambient + warm golden key + pastel rim highlight + snow subsurface scattering
  vec3 skyFill=mix(vec3(.56,.64,.78),vec3(.52,.66,.82),snowZone);
  skyFill=mix(skyFill,vec3(.56,.54,.72),gobiZone);
  skyFill=mix(skyFill,vec3(.62,.44,.46),dusk*.65);
  skyFill=mix(skyFill,vec3(.14,.20,.34),night);
  vec3 groundBounce=mix(vec3(.44,.34,.28),vec3(.38,.47,.56),snowZone);
  groundBounce=mix(groundBounce,vec3(.08,.10,.16),night);
  vec3 hemi=mix(groundBounce,skyFill,n.y*.5+.5);
  vec3 sunTint=mix(vec3(.66,.52,.36),vec3(.62,.58,.49),snowZone);
  sunTint=mix(sunTint,vec3(.88,.48,.24),dusk*.75);
  sunTint=mix(sunTint,vec3(.22,.29,.44),night);
  float rim=pow(1.-max(0.,dot(n,viewDir)),3.2);
  vec3 rimTint=mix(vec3(.36,.24,.14),vec3(.24,.36,.44),snowZone)*(.35+.65*max(0.,dot(viewDir,-sunDir)*.5+.5));
  rimTint=mix(rimTint,vec3(.22,.34,.58),night);

  // 5-tap PCF directional shadow map lookup (tracks both Sun and Night Moon)
  float dirShadow=1.;
  if(hasShadow>.5 && mode!=5 && mode!=8){
    vec2 suv=vShadowCoord.xy;
    float boxFade=1.-smoothstep(.82,.98,max(abs(suv.x-.5),abs(suv.y-.5))*2.);
    if(boxFade>.01 && vShadowCoord.z>.001 && vShadowCoord.z<.999){
      float bias=max(.0024,.0060*(1.-max(0.,dot(n,sunDir))));
      float cur=vShadowCoord.z-bias;
      vec2 tx=vec2(1./1536.);
      float sh=step(cur,texture(uShadowMap,suv).r);
      sh+=step(cur,texture(uShadowMap,suv+vec2(tx.x,0.)).r);
      sh+=step(cur,texture(uShadowMap,suv-vec2(tx.x,0.)).r);
      sh+=step(cur,texture(uShadowMap,suv+vec2(0.,tx.y)).r);
      sh+=step(cur,texture(uShadowMap,suv-vec2(0.,tx.y)).r);
      dirShadow=mix(1.,mix(.36,1.,sh*.2),boxFade);
    }
  }
  vec3 color=col*(hemi*.92+sunTint*(wrapLight*mix(.42,1.,dirShadow)))+rimTint*rim*.55*mix(.4,1.,dirShadow);

  if(mode==0 && snowZone>.2){
    float sss=pow(clamp(dot(-viewDir,sunDir),0.,1.),3.);
    color+=vec3(.14,.32,.46)*sss*snowZone*(.35+.65*wrapLight)*dirShadow;
  }

  if(mode==6){
    color=mix(color,col,.22)+vec3(.24,.32,.40)*pow(1.-max(0.,dot(n,viewDir)),2.6)*.45;
  }

  float textureScale=mix(.038,.014,smoothstep(18.,90.,dist));
  color+=textureScale*(noise2(pos.xz*2.1+pos.y*.4)-.5);

  // Smooth view-dependent micro-crystal shimmer on snow & quartz (suppressed inside shadows)
  if(mode==0 && n.y>.42 && sharpLight>.24 && dist<36. && dirShadow>.5){
    vec2 cell=pos.xz*9.5;
    vec2 fp=fract(cell)-.5;
    float spark=hash(floor(cell));
    float dotMask=1.-smoothstep(0.,.34,length(fp));
    float spec=pow(max(0.,dot(reflect(-sunDir,n),viewDir)),12.);
    float twinkle=.5+.5*sin(time*1.8+spark*6.2831);
    float glint=smoothstep(.94,1.,spark)*dotMask*spec*twinkle*(1.-night*.7)*dirShadow;
    if(snowZone>.35){
      color+=vec3(.55,.82,1.)*glint*snowZone*.38;
    }else if(sandZone>.35){
      color+=vec3(1.,.86,.56)*glint*sandZone*.28;
    }
  }

  // Painterly indigo-tinted contact shadow
  if(mode==0){
    float height=max(0.,traveler.y-shadowY);
    float spread=smoothstep(0.,1.6,height);
    float radius=mix(.64,.92,spread);
    float shade=mix(.27,.12,spread)*(1.-smoothstep(.05,radius,length((pos.xz-traveler.xz)*vec2(1.,.86))));
    for(int i=0;i<2;i++){
      float contact=1.-smoothstep(.035,.24,length(pos.xz-feet[i].xz));
      shade+=.31*contact*(1.-smoothstep(.04,.34,abs(pos.y-feet[i].y)));
    }
    float receiver=(1.-smoothstep(.25,.68,abs(pos.y-shadowY)))*smoothstep(.12,.65,n.y);
    color*=mix(vec3(1.),vec3(.60,.68,.84),min(shade,.62)*receiver);
  }

  // Active relic radial aura & campfire warm glow
  if(mode<5 && relicPos.y>-500.){
    float rd=length(pos-relicPos);
    float aura=exp(-rd*rd*.085)*(.65+.35*sin(time*2.6));
    color+=vec3(.30,.28,.16)*aura;
  }
  if(mode<7 && firePos.y>-500.){
    vec3 fVec=firePos-pos;
    float fd=length(fVec);
    vec3 fDir=fVec/max(fd,.001);
    float fNdl=max(0.,dot(n,fDir));
    // Occlude firelight behind the traveler so light does not pass through solid bodies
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
    float flicker=.85+.15*sin(time*11.3+pos.x);
    float fireLight=exp(-fd*fd*.065)*flicker*fNdl*fShadow*(.45+.85*night);
    color+=vec3(1.15,.52,.18)*fireLight;
  }
  if(mode<7 && night>.25 && sundialPos.y>-500.){
    float sd=length(pos-sundialPos);
    vec3 sDir=normalize(sundialPos-pos);
    float sGlow=exp(-sd*sd*.10)*max(0.,dot(n,sDir)+.25)*(.65+.35*sin(time*2.2))*night;
    color+=vec3(.28,.65,1.15)*sGlow*.85;
  }
  if(mode<7 && (dusk>.2 || night>.2) && gatePos.y>-500.){
    for(float side=-1.;side<=1.;side+=2.){
      vec3 bPos=gatePos+vec3(side*2.40,.55,1.05);
      float bd=length(pos-bPos);
      vec3 bDir=normalize(bPos-pos);
      float bGlow=exp(-bd*bd*.14)*max(0.,dot(n,bDir))*(.82+.18*sin(time*9.5+side*3.))*(dusk*.5+night*.95);
      color+=vec3(1.05,.62,.24)*bGlow;
    }
  }
  if(mode==0 && waterFill>.02){
    float wd=length(pos.xz-spring);
    float wet=1.-smoothstep(waterFill*2.4,waterFill*3.6,wd);
    if(wet>.01){
      color*=1.-wet*.28;
      color+=vec3(.24,.55,.58)*wet*pow(max(0.,dot(reflect(-sunDir,n),viewDir)),18.)*.65;
    }
  }
  if(mode==8){
    color=col*(1.35+.35*sin(time*13.+pos.y*6.));
  }

  // Relics glow for bloom pass
  if(mode>=1 && mode<=3){
    float fres=pow(1.-abs(dot(n,viewDir)),1.8);
    vec3 glow=mode==1?vec3(.42,.64,.72):mode==2?vec3(.67,.47,.24):vec3(.66,.20,.25);
    color=col*(.98+.32*sharpLight)+glow*(.12+.64*fres)*(.85+.20*sin(time*3.2));
  }

  // Bioluminescent trail chevrons
  if(mode==4){
    color=col*(1.22+.28*sin(time*3.6))+vec3(.18,.48,.42)*(.75+.25*sin(time*4.5));
  }

  // Dreamy spring water with turquoise subsurface, dual-layer caustics & golden shimmer
  if(mode==5){
    vec2 radial=pos.xz-spring;
    float radius=length(radial);
    float edge=waterFill*2.74;
    // Three damp seams trace the existing radial joints before the basin fills.
    vec2 jointA=vec2(.92388,.38268),jointB=vec2(-.7071,.7071),jointC=vec2(.38268,-.92388);
    float seam=min(length(radial-jointA*clamp(dot(radial,jointA),0.,seepFill*1.48)),
               min(length(radial-jointB*clamp(dot(radial,jointB),0.,seepFill*.98)),
                   length(radial-jointC*clamp(dot(radial,jointC),0.,seepFill*1.23))));
    bool inSeam=seam<(.056+.018*sin(radius*9.))*smoothstep(0.,.15,seepFill);
    if(radius>edge && !inSeam)discard;
    float ripple=radius*10.-time*3.2;
    float secondary=dot(pos.xz,vec2(4.,2.))+time;
    vec2 slope=.21*cos(ripple)*radial/max(radius,.1)+.013*cos(secondary)*vec2(4.,2.);
    vec3 waterNormal=normalize(vec3(-slope.x,1.,-slope.y));
    float reflection=pow(1.-max(0.,dot(waterNormal,viewDir)),3.5);
    float glint=pow(max(0.,dot(reflect(-sunDir,waterNormal),viewDir)),82.);
    float shore=edge-radius;
    float foamBreak=.65+.35*sin(radial.x*9.+time)*cos(radial.y*7.-time);
    float foam=(1.-smoothstep(.015,.14,shore))*foamBreak*.72*step(0.,shore);
    // Ripples spread from the source and lose contrast toward the bank.
    float crest=pow(max(0.,cos(ripple)),12.)*exp(-radius*.85)*smoothstep(.03,.26,shore);
    float coreGlow=exp(-radius*radius*.75)*(.32+.16*sin(time*3.));
    float caust1=sin(pos.x*5.2+time*2.6+sin(pos.z*3.4-time*1.4));
    float caust2=cos(pos.z*5.6-time*2.2+cos(pos.x*3.8+time*1.7));
    float caustics=pow(max(0.,caust1*caust2),.8)*.28;
    vec3 deepCol=mix(vec3(.04,.34,.42),vec3(.08,.52,.54),clamp(radius/2.7,0.,1.));
    color=mix(deepCol,vec3(.78,.93,.94),reflection);
    color+=vec3(.12,.38,.34)*crest+vec3(.05,.18,.17)*sin(ripple)+vec3(1.15,.92,.58)*glint+vec3(.55,.84,.78)*foam+vec3(.24,.68,.66)*coreGlow+vec3(.38,.86,.82)*caustics;
  }
  if(mode==19){
    vec2 delta=pos.xz-spring;
    float along=dot(delta,vec2(.8,-.6))-2.47;
    float across=dot(delta,vec2(.6,.8));
    float behind=channelFill*4.54-along-.10*pow(abs(across)/.32,2.);
    if(behind<0.)discard;
    float ripple=along*8.-time*5.+.75*sin(across*12.+along);
    float crest=pow(.5+.5*cos(ripple),8.);
    float front=(1.-smoothstep(.015,.17,behind))*(1.-smoothstep(.94,1.,channelFill));
    color=mix(vec3(.035,.34,.40),vec3(.31,.77,.74),crest)+vec3(.51,.71,.65)*front;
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
    color+=(vec3(.34,.64,.55)*leadingEdge+vec3(.17,.48,.44)*ring
           +vec3(.08,.25,.27)*echoBand+vec3(.06,.18,.19)*trail)*fade;
  }

  // Distance atmosphere and broken ribbons of sand advecting across the dunes.
  float desert=smoothstep(108.,168.,-eye.z);
  float gobiCam=smoothstep(320.,390.,-eye.z);
  vec3 mist=mix(vec3(.76,.85,.91),vec3(.88,.76,.62),desert);
  mist=mix(mist,vec3(.82,.69,.64),gobiCam);
  mist=mix(mist,vec3(.92,.74,.48),haze);
  mist=mix(mist,vec3(.86,.55,.38),dusk*.68);
  mist=mix(mist,vec3(.09,.13,.24),night*.92);
  vec2 windCoordinates=vec2(pos.x*.28+pos.z*.065,(pos.z-time*8.)*.10);
  float gust=smoothstep(.32,.78,noise2(windCoordinates));
  float distFog=1.-exp(-max(0.,dist-2.)*(.0017+haze*(.026+.020*gust)));
  float fog=min(distFog,.96);
  if(sandWind>.001){
    vec2 flow=pos.xz-vec2(4.4,.9)*time;
    float bands=smoothstep(.44,.76,noise2(vec2(flow.x*.061,flow.y*.39)));
    float floorY=sandPlane.z+dot(clamp(pos.xz-traveler.xz,vec2(-10.),vec2(10.)),sandPlane.xy);
    float low=1.-smoothstep(1.2,6.0,pos.y-floorY);
    float blown=sandWind*low*bands;
    vec3 grit=mix(vec3(.78,.55,.31),vec3(.23,.20,.23),night);
    if(mode==0)color=mix(color,grit,blown*.23*max(0.,n.y));
    color=mix(color,grit,blown*smoothstep(5.,36.,dist)*.23);
  }
  if(mode==6){
    fog=min(fog,.14);
    vec3 chestDelta=(pos-chest)*vec3(1.,1.25,.56);
    color+=vec3(1.42,.36,.16)*heartPulse*exp(-dot(chestDelta,chestDelta)*18.);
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
    color=col*(.56+1.25*light);fog*=.14;
  }
  if(mode==10){
    float grain=noise2(vec2(pos.x*.76+time*1.7,pos.y*5.+pos.z*.54));
    if(grain<.34)discard;
    color=col*(.57+.78*grain)*(1.-night*.46);
  }
  if(mode==11){color=vec3(.85,.47,.29)*(.6+heartPulse*1.30);fog*=.4;}
  if(mode==12||mode==13){
    color=mode==13?vec3(1.74,1.12,.41):col*(1.06+.12*sin(time*2.4));
    fog*=.28;
  }
  if(mode==14){
    float ripple=sin(pos.x*8.5+pos.z*2.1+1.3*sin(pos.z*1.7));
    color=mix(color,col*vec3(.85,.67,.49),.21)*(1.+.055*ripple);
  }
  color=mix(color,mist,fog);
  float clarity=1.;
  if(sandWind>.001){
    float scatter=1.-sandTransmission(dist,sandWind,time);
    if(mode==9)scatter*=mix(.16,1.,smoothstep(13.,27.,dist));
    color=mix(color,sandBank(normalize(pos-eye),eye,time,tod),scatter);
    clarity=1.-sandWind*smoothstep(14.,31.,dist);
  }
  pixel=vec4(color,clarity);
}`;

const skyVert=`#version 300 es
out vec2 uv;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;uv=p;gl_Position=vec4(p,.9999,1.);}`;

const skyFrag=`#version 300 es
precision highp float;
in vec2 uv;uniform vec3 forward,up,right,eye;uniform vec2 lens;uniform float haze,time,tod,sandWind;out vec4 pixel;
${desertAtmosphere}
float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.07+3.1)*.30+noise(p*4.13+7.4)*.15;}
void main(){
  vec3 d=normalize(forward+right*uv.x/lens.x+up*uv.y/lens.y);
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  float sand=smoothstep(108.,170.,-eye.z);
  float gobi=smoothstep(320.,390.,-eye.z);
  vec3 horizon=mix(vec3(.83,.89,.93),vec3(.95,.82,.65),sand);
  horizon=mix(horizon,vec3(.91,.74,.63),gobi);
  horizon=mix(horizon,vec3(.96,.56,.34),dusk*.78);
  horizon=mix(horizon,vec3(.11,.15,.28),night*.94);
  vec3 midSky=mix(vec3(.52,.70,.84),vec3(.62,.74,.84),sand);
  midSky=mix(midSky,vec3(.60,.58,.74),gobi);
  midSky=mix(midSky,vec3(.58,.36,.46),dusk*.72);
  midSky=mix(midSky,vec3(.07,.10,.22),night*.95);
  vec3 zenith=mix(vec3(.24,.43,.68),vec3(.24,.47,.72),sand);
  zenith=mix(zenith,vec3(.25,.34,.56),gobi);
  zenith=mix(zenith,vec3(.18,.18,.36),dusk*.65);
  zenith=mix(zenith,vec3(.03,.05,.12),night*.95);

  float elev=max(d.y,0.);
  vec3 c=mix(horizon,midSky,smoothstep(0.,.22,elev));
  c=mix(c,zenith,smoothstep(.16,.84,elev));

  vec3 sun=normalize(mix(vec3(-.44,.29,-.78),vec3(-.68,.09,-.72),dusk));
  float dotSun=max(0.,dot(d,sun));
  // Soft atmospheric sun scatter + iridescent halo + crisp sun disc (fades at night)
  c+=(vec3(.26,.17,.11)*pow(dotSun,6.)*(1.-haze*.45)+vec3(.34,.24,.12)*pow(dotSun,28.)+vec3(1.15,.98,.72)*smoothstep(.9986,.9996,dotSun))*(1.-night);
  vec3 moon=normalize(vec3(.32,.48,-.78));
  float dotMoon=max(0.,dot(d,moon));
  c+=(vec3(.18,.26,.44)*pow(dotMoon,12.)+vec3(.88,.94,1.)*smoothstep(.9988,.9996,dotMoon))*night;

  // Drifting high-altitude dream clouds + nocturnal northern aurora ribbons
  if(d.y>.03){
    vec2 cloudUv=d.xz/(d.y+.18)*1.35+vec2(time*.011,time*.006);
    float cl=smoothstep(.48,.82,fbm(cloudUv));
    float horizonFade=smoothstep(.03,.24,d.y);
    vec3 cloudCol=mix(vec3(.96,.92,.95),vec3(1.,.90,.76),pow(dotSun,3.)*.75+.25);
    cloudCol=mix(cloudCol,vec3(.24,.30,.46),night*.75);
    c=mix(c,cloudCol,cl*horizonFade*.42*(1.-haze*.65)*(1.-night*.45));
    if(night>.15){
      float northness=(1.-smoothstep(-.55,.35,d.z))*(1.-sand*.65);
      float w1=sin(d.x*6.5+time*.32+fbm(d.xz*2.2+time*.04)*4.2);
      float curtain=smoothstep(.15,.95,w1)*smoothstep(.06,.28,d.y)*(1.-smoothstep(.34,.68,d.y));
      vec3 auroraCol=mix(vec3(.18,.86,.62),vec3(.32,.52,.96),clamp(d.y*2.4,0.,1.));
      c+=auroraCol*curtain*northness*night*.42*(1.-haze*.75);
    }
  }

  // Crisp spherical 3D starfield + faint Milky Way band at night
  if(d.y>.02){
    vec3 sd1=d*145.;
    vec3 cell1=floor(sd1), f1=fract(sd1)-.5;
    float h1=hash(cell1.xy+cell1.z*19.3);
    if(h1>.968){
      float star1=1.-smoothstep(.04,.24,length(f1));
      float tw1=.65+.35*sin(time*2.1+h1*80.);
      vec3 sCol=mix(vec3(.80,.88,1.),vec3(1.,.90,.72),fract(h1*37.7));
      float mask=smoothstep(.02,.22,d.y)*(1.-haze*.8);
      c+=sCol*star1*tw1*mask*mix(.15,1.15,night);
    }
    vec3 sd2=d*260.;
    vec3 cell2=floor(sd2), f2=fract(sd2)-.5;
    float h2=hash(cell2.xy*1.7+cell2.z*31.1);
    if(h2>.978){
      float star2=1.-smoothstep(.03,.20,length(f2));
      c+=vec3(.88,.93,1.)*star2*smoothstep(.05,.30,d.y)*(1.-haze*.8)*night*.75;
    }
    if(night>.15){
      float band=exp(-pow((d.x*.7-d.z*.4-.15)*3.2,2.))*fbm(d.xz*3.5+1.2);
      c+=vec3(.07,.10,.20)*band*smoothstep(.04,.35,d.y)*night*(1.-haze*.85);
    }
  }

  c=mix(c,mix(vec3(.89,.70,.48),vec3(.19,.17,.21),night),haze*.75);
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
out float opacity,isSnow,isMote,motePhase,isSalt,isWisp;
out vec2 grainAxis;
float rand(float x){return fract(sin(x)*4375.5453);}
${cameraDepth}
void main(){
  float id=float(gl_VertexID)+1.;
  isSnow=1.-smoothstep(108.,162.,-traveler.z);
  isMote=step(.74+.22*sandWind,fract(id*.381966));
  isSalt=(1.-isMote)*step(.54-.31*sandWind,fract(id*.618034));
  float dw=sandWind*(1.-isSnow);
  isWisp=isSalt*step(mix(.945,.90,dw),rand(id*1.81))*sandWind;
  motePhase=id*1.73;
  vec3 seed=vec3(rand(id*1.3),rand(id*5.76+7.),rand(id*9.14+2.))*vec3(22,11,22);
  vec3 drift=mix(vec3(1.6+haze*2.4,-.15,.45+haze*6.5),vec3(.55,-.65,.28),isSnow);
  vec3 saltDrift=mix(vec3(2.2+haze*4.2,sin(time*3.4+id)*.35,1.4+haze*11.),vec3(1.5,.08*sin(time*4.+id),1.1),isSnow);
  vec3 moteDrift=vec3(sin(time*.35+id)*.22,.28+.15*rand(id*3.1),cos(time*.28+id)*.22);
  vec3 speed=mix(mix(drift,saltDrift,isSalt),moteDrift,isMote);
  const vec3 crosswind=vec3(7.8,0.,.9);
  vec2 projected=vec2(dot(crosswind,right)*lens.x,-dot(crosswind,up)*lens.y);
  grainAxis=projected/max(.3,length(projected));
  speed=mix(speed,crosswind*(.8+.35*rand(id*2.2)),sandWind*(1.-isMote));
  vec3 anchor=eye+forward*(3.8*dw);
  vec3 wrap=mod(seed+speed*time-anchor,vec3(22,11,22))-vec3(11,5.5,11);
  vec3 rel=wrap+(anchor-eye);
  if(isSalt>.5){
    rel.y=(traveler.y-eye.y)+.12+rand(id*4.13)*1.65-.25;
  }
  float floorY=sandPlane.z+dot(eye.xz+rel.xz-traveler.xz,sandPlane.xy);
  float skim=.12+rand(id*4.13)*.94+abs(sin(time*2.8+id))*.21;
  float loft=smoothstep(.53,.97,rand(id*3.61))*(2.9+.65*sin(time*1.2+id));
  rel.y=mix(rel.y,floorY-eye.y+skim+loft,sandWind*(1.-isMote));
  float z=dot(rel,forward);
  gl_Position=vec4(dot(rel,right)*lens.x,dot(rel,up)*lens.y,cameraDepth(z),z);
  float baseSize=mix(mix(4.6,5.8,isSalt),11.5,isMote)*(1.-.35*haze*isMote);
  baseSize+=dw*isSalt*(28.+18.*rand(id*7.1));
  gl_PointSize=clamp((baseSize+isWisp*175.)/max(z,1.),1.2,9.+isSalt*dw*10.+isWisp*64.)*dpr;
  vec3 sight=traveler+vec3(0.,1.,0.)-eye;
  float along=clamp(dot(rel,sight)/max(.01,dot(sight,sight)),0.,1.);
  float clearView=smoothstep(.45,1.4,length(rel-along*sight));
  float twinkle=mix(1.,.55+.45*sin(time*2.2+motePhase),isMote);
  float saltVis=(.22*isSnow+.24*(1.-isSnow)+.58*haze)*isSalt;
  float baseAlpha=mix(max(.36*isSnow+.50*haze,saltVis),.38,isMote);
  baseAlpha+=sandWind*(1.-isMote)*(.23+.13*sin(time*.73));
  float radius=length(rel-forward*(3.8*dw));
  opacity=baseAlpha*twinkle*clearView*smoothstep(.5,2.2,z)*(1.-smoothstep(7.5,10.8,radius));
}`;

const dustFrag=`#version 300 es
precision mediump float;
in float opacity,isSnow,isMote,motePhase,isSalt,isWisp;in vec2 grainAxis;uniform highp float sandWind;uniform float tod;out vec4 pixel;
void main(){
  float d=length(gl_PointCoord-.5);
  float grain=1.-smoothstep(.22,.5,d);
  float bokeh=exp(-d*d*11.)*.78+(1.-smoothstep(.15,.5,d))*.28;
  float mask=mix(grain,bokeh,isMote);
  vec2 q=gl_PointCoord-.5;
  float perpendicular=dot(q,vec2(-grainAxis.y,grainAxis.x));
  float streak=1.-smoothstep(.22,.5,sqrt(dot(q,q)+17.*perpendicular*perpendicular));
  mask=mix(mask,streak,sandWind*isSalt);
  float along=dot(q,grainAxis);
  float curling=perpendicular+.045*sin(along*10.+motePhase);
  float veil=exp(-along*along*10.-curling*curling*260.)*(1.-smoothstep(.36,.5,d));
  mask=mix(mask,veil*.64,isWisp);
  vec3 grainCol=mix(vec3(.95,.82,.58),vec3(.94,.98,1.),isSnow);
  float glint=fract(motePhase*.618);
  vec3 sunGrain=mix(vec3(.28,.17,.09),vec3(1.48,1.10,.70),smoothstep(.28,.70,glint));
  vec3 moonGrain=mix(vec3(.27,.25,.32),vec3(.86,.73,.62),glint);
  grainCol=mix(grainCol,mix(sunGrain,moonGrain,smoothstep(.45,1.,tod)),sandWind);
  vec3 moteCol=mix(vec3(.78,.95,1.),vec3(1.,.88,.66),fract(motePhase*.618));
  pixel=vec4(mix(grainCol,moteCol,isMote),opacity*mask);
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
  gl_PointSize=clamp(aMeta.x*16./max(z,.6),2.,24.)*dpr;
  vColor=aColor;
  vAlpha=aMeta.y*smoothstep(.25,.9,z);
}`;

const burstFrag=`#version 300 es
precision mediump float;
in vec3 vColor;in float vAlpha;out vec4 pixel;
void main(){
  float d=length(gl_PointCoord-.5);
  float halo=exp(-d*d*12.)*.65+pow(max(0.,1.-d*2.),1.8)*.55;
  float a=vAlpha*halo;
  if(a<=.004)discard;
  pixel=vec4(vColor*(1.+exp(-d*d*26.)*.6),a);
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
float smin(float a,float b,float k){
  float h=clamp(.5+.5*(b-a)/k,0.,1.);
  return mix(b,a,h)-k*h*(1.-h);
}
float soleHeight(vec2 p){
  float fore=length(vec2(p.x/.56,(p.y+.24)/.58));
  float heel=length(vec2(p.x/.46,(p.y-.46)/.36));
  float d=smin(fore,heel,.22);
  float arch=1.-.32*exp(-pow((p.y-.16)*6.2,2.));
  float cavity=(smoothstep(.24,.64,d)-1.)*arch;
  float rim=.34*exp(-pow((d-.70)*5.2,2.));
  return cavity+rim;
}
void main(){
  float h0=soleHeight(vUv);
  float eps=.03;
  float gx=(soleHeight(vUv+vec2(eps,0.))-h0)/eps;
  float gz=(soleHeight(vUv+vec2(0.,eps))-h0)/eps;
  float s=sin(vMeta.z), c=cos(vMeta.z);
  vec2 wGrad=vec2(c*gx+s*gz,-s*gx+c*gz);
  vec3 relNorm=normalize(vec3(-wGrad.x,.82,-wGrad.y));
  vec3 sunDir=normalize(vec3(-.44,.46,-.74));
  float shade=dot(relNorm,sunDir);

  float kind=vMeta.x;
  float lifeAlpha=vMeta.y;
  float depth=vMeta.w;
  float mask=smoothstep(0.,.14,abs(h0)+max(0.,-h0)*.8)*(1.-smoothstep(.76,1.,max(abs(vUv.x),abs(vUv.y))));

  vec3 snowDeep=vec3(.42,.56,.78), snowRim=vec3(.96,.98,1.);
  vec3 sandDeep=vec3(.56,.38,.22), sandRim=vec3(.96,.83,.60);
  vec3 gobiDeep=vec3(.44,.34,.29), gobiRim=vec3(.78,.68,.58);
  vec3 deepCol=kind<.5?snowDeep:(kind<1.5?sandDeep:gobiDeep);
  vec3 rimCol=kind<.5?snowRim:(kind<1.5?sandRim:gobiRim);

  float inCavity=1.-smoothstep(-.42,.02,h0);
  float onRim=smoothstep(.04,.26,h0);
  float dusk=smoothstep(0.,.5,tod)*(1.-smoothstep(.5,1.,tod));
  float night=smoothstep(.45,1.,tod);
  vec3 col=mix(rimCol,deepCol,inCavity);
  col*=mix(.84,1.18,clamp(shade*.5+.5,0.,1.));
  col+=rimCol*onRim*max(0.,shade)*.22*(1.-night*.75);
  col*=mix(1.,.32,night);

  float dist=length(eye-vPos);
  float desert=smoothstep(108.,168.,-eye.z);
  float gobiCam=smoothstep(320.,390.,-eye.z);
  vec3 mist=mix(vec3(.76,.85,.91),vec3(.88,.76,.62),desert);
  mist=mix(mist,vec3(.82,.69,.64),gobiCam);
  mist=mix(mist,vec3(.92,.74,.48),haze);
  mist=mix(mist,vec3(.86,.55,.38),dusk*.68);
  mist=mix(mist,vec3(.09,.13,.24),night*.92);
  float fog=1.-exp(-max(0.,dist-2.)*(.0024+haze*.028));
  col=mix(col,mist,min(fog,.95));

  float a=(inCavity*.84+onRim*.42)*mask*lifeAlpha*depth;
  if(sandWind>.001)a*=sandTransmission(dist,sandWind,time);
  if(a<=.01)discard;
  pixel=vec4(col,a);
}`;

const quadVert=`#version 300 es
out vec2 texUv;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;texUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;

const brightFrag=`#version 300 es
precision mediump float;
in vec2 texUv;uniform sampler2D uScene;out vec4 pixel;
void main(){
  vec3 c=texture(uScene,texUv).rgb;
  float lum=dot(c,vec3(.2126,.7152,.0722));
  float w=smoothstep(.78,1.18,lum);
  pixel=vec4(c*w*1.45,1.);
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
uniform sampler2D uScene,uBloom;
uniform vec3 forward,right,up,edgeCol;uniform vec2 lens;uniform float haze,scanAge,edgeWrap,time,sandWind;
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
  // Opaque scene alpha stores clarity. Exclude sharp foreground from the distant blur.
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
  vec3 bloomCol=texture(uBloom,texUv).rgb;

  // Screen-space crepuscular sun shafts
  vec3 sunDir=normalize(vec3(-.44,.29,-.78));
  float sz=dot(sunDir,forward);
  vec3 shafts=vec3(0.);
  if(sz>.05){
    vec2 sunTex=vec2(dot(sunDir,right)*lens.x,dot(sunDir,up)*lens.y)/max(.08,sz)*.5+.5;
    vec2 delta=(sunTex-texUv)*.11;
    vec2 sampleUv=texUv;
    float radialFade=1.-smoothstep(.08,.95,length((texUv-sunTex)*vec2(lens.y/lens.x,1.)));
    for(int i=0;i<6;i++){
      sampleUv+=delta;
      shafts+=texture(uBloom,clamp(sampleUv,0.,1.)).rgb;
    }
    shafts*=(1./6.)*radialFade*smoothstep(.05,.45,sz)*(1.-haze*.55)*.38;
  }

  float scanBoost=(scanAge>=0. && scanAge<3.5)?(1.-smoothstep(2.2,3.5,scanAge))*.22:0.;
  vec3 col=sceneCol+bloomCol*(.30+scanBoost)+shafts*.46;

  // ACES Filmic tone mapping (balanced exposure) + turbulent FBM boundary storm wrap
  col=aces(col*.84);
  float rDist=length(texUv-.5);
  float vig=1.-smoothstep(.28,1.08,rDist);
  col*=mix(.88,1.02,vig);
  if(edgeWrap>.01){
    vec2 wUv=texUv*vec2(2.6,1.8)+vec2(-time*1.35,time*.32);
    float gustTex=fbm2(wUv)*.65+fbm2(wUv*2.3-vec2(time*.9,0.))*.35;
    float tunnel=1.-smoothstep(.12,.66-edgeWrap*.38,rDist);
    float wrapMask=clamp((1.-tunnel)*edgeWrap*(.55+.65*gustTex),0.,.94);
    col=mix(col,edgeCol*(.78+.32*gustTex),wrapMask);
  }
  col=mix(col,col*vec3(.96,.98,1.03)+vec3(.015,.01,.025),1.-smoothstep(.0,.35,dot(col,vec3(.3,.59,.11))));
  pixel=vec4(col,1.);
}`;

class Renderer{
  constructor(canvas){
    const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,powerPreference:"high-performance"});if(!gl)throw Error("此浏览器未能启动 WebGL 2，请开启硬件加速后重试。");
    this.canvas=canvas;this.gl=gl;
    this.floatColor=!!gl.getExtension("EXT_color_buffer_float");
    this.scene=this.program(sceneVert,sceneFrag);
    this.shadowProg=this.program(shadowVert,shadowFrag);
    this.sky=this.program(skyVert,skyFrag);
    this.dust=this.program(dustVert,dustFrag);
    this.burst=this.program(burstVert,burstFrag);
    this.foot=this.program(footVert,footFrag);
    this.bright=this.program(quadVert,brightFrag);
    this.blur=this.program(quadVert,blurFrag);
    this.post=this.program(quadVert,postFrag);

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

    this.shadowSize=1536;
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
  beginShadow(c){
    if(!this.shadowFbo)return false;
    const gl=this.gl,u=this.shadowProg.u;
    this._sh=this.shadowFrame(c);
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
    gl.bindVertexArray(mesh.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }
  program(vs,fs){
    const gl=this.gl,p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);}return {p,u};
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
    return {fbo,tex,depth,ok};
  }
  disposeTargets(){
    const gl=this.gl;if(!this.fbos)return;
    for(const t of [this.fbos.scene,this.fbos.bloomA,this.fbos.bloomB]){
      if(t.fbo)gl.deleteFramebuffer(t.fbo);
      if(t.tex)gl.deleteTexture(t.tex);
      if(t.depth)gl.deleteRenderbuffer(t.depth);
    }
    this.fbos=null;
  }
  ensureTargets(w,h){
    if(this.fbos&&this.fboW===w&&this.fboH===h)return;
    this.disposeTargets();
    const bw=Math.max(1,w>>1),bh=Math.max(1,h>>1);
    let scene=this.makeTarget(w,h,true),bloomA=this.makeTarget(bw,bh,false),bloomB=this.makeTarget(bw,bh,false);
    if((!scene.ok||!bloomA.ok||!bloomB.ok)&&this.floatColor){
      for(const t of [scene,bloomA,bloomB]){
        if(t.fbo)this.gl.deleteFramebuffer(t.fbo);if(t.tex)this.gl.deleteTexture(t.tex);if(t.depth)this.gl.deleteRenderbuffer(t.depth);
      }
      this.floatColor=false;
      scene=this.makeTarget(w,h,true);bloomA=this.makeTarget(bw,bh,false);bloomB=this.makeTarget(bw,bh,false);
    }
    if(scene.ok&&bloomA.ok&&bloomB.ok){this.fbos={scene,bloomA,bloomB,bw,bh};this.fboW=w;this.fboH=h;}
  }
  mesh(build){
    const builder=new Builder();build(builder);const gl=this.gl,vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(builder.data),gl.STATIC_DRAW);
    for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12);}gl.bindVertexArray(null);
    return {vao, count:builder.data.length/9};
  }
  swayMesh(build){
    const builder=new SwayBuilder();build(builder);const gl=this.gl,vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(builder.data),gl.STATIC_DRAW);
    for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,44,i*12);}
    gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.FLOAT,false,44,36);
    gl.bindVertexArray(null);
    return {vao, count:builder.data.length/11};
  }
  camera(program,c){
    const gl=this.gl,u=program.u;gl.useProgram(program.p);const {yaw,pitch}=c;
    gl.uniform3fv(u.forward,[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)]);gl.uniform3fv(u.right,[Math.cos(yaw),0,Math.sin(yaw)]);
    gl.uniform3fv(u.up,[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),Math.cos(yaw)*Math.sin(pitch)]);
    gl.uniform2f(u.lens,1.43*this.canvas.height/this.canvas.width,1.43);if(u.eye)gl.uniform3fv(u.eye,c.eye);if(u.haze)gl.uniform1f(u.haze,c.haze);if(u.time)gl.uniform1f(u.time,c.time);if(u.tod)gl.uniform1f(u.tod,c.tod||0);
    if(u.traveler)gl.uniform3fv(u.traveler,c.traveler);
    if(u.travelerVel)gl.uniform3fv(u.travelerVel,c.travelerVel||[0,0,0]);
    if(u.firePos)gl.uniform3fv(u.firePos,c.firePos||[0,-999,0]);
    if(u.sandWind)gl.uniform1f(u.sandWind,c.sandWind);
    if(u.sandPlane)gl.uniform3fv(u.sandPlane,c.sandPlane);
  }
  begin(c){
    const gl=this.gl,canvas=this.canvas;this.dpr=Math.min(window.devicePixelRatio||1,1.6);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const w=Math.max(1,Math.round(canvas.clientWidth*this.dpr)),h=Math.max(1,Math.round(canvas.clientHeight*this.dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    this.ensureTargets(w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbos?this.fbos.scene.fbo:null);
    gl.viewport(0,0,w,h);
    gl.clearColor(.4,.55,.6,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
    this.camera(this.sky,c);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);this.camera(this.scene,c);
    gl.vertexAttrib2f(3,0,0);
    const su=this.scene.u, sh=this._sh||this.shadowFrame(c);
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
      gl.uniform1i(su.uShadowMap,2);if(su.hasShadow)gl.uniform1f(su.hasShadow,1);
      gl.activeTexture(gl.TEXTURE0);
    }else if(su.hasShadow){gl.uniform1f(su.hasShadow,0);}
  }
  draw(mesh,mode=0,offset=[0,0,0],angle=0,tilt=0,bank=0){
    const gl=this.gl,u=this.scene.u;gl.uniform1i(u.mode,mode);gl.uniform3fv(u.offset,offset);gl.uniform1f(u.angle,angle);gl.uniform1f(u.tilt,tilt);gl.uniform1f(u.bank,bank);gl.bindVertexArray(mesh.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }
  setSpring(spring,fill,seep,channel){
    const gl=this.gl,u=this.scene.u;
    gl.uniform2f(u.spring,spring.x,spring.z);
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
        const lx=corners[v][0], lz=corners[v][1], ly=.020;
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
  finish(c,blowingSand){
    const gl=this.gl;
    gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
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
    this.camera(this.dust,c);gl.uniform1f(this.dust.u.dpr,this.dpr);gl.bindVertexArray(null);gl.drawArrays(gl.POINTS,0,1400);
    gl.disable(gl.BLEND);gl.depthMask(true);

    if(!this.fbos)return;
    const {scene,bloomA,bloomB,bw,bh}=this.fbos;
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0);

    // Bright extract -> bloomA
    gl.bindFramebuffer(gl.FRAMEBUFFER,bloomA.fbo);gl.viewport(0,0,bw,bh);
    gl.useProgram(this.bright.p);gl.bindTexture(gl.TEXTURE_2D,scene.tex);gl.uniform1i(this.bright.u.uScene,0);
    gl.drawArrays(gl.TRIANGLES,0,3);

    // Dual-scale separable Gaussian blur (bloomA -> bloomB -> bloomA -> bloomB -> bloomA)
    gl.useProgram(this.blur.p);gl.uniform1i(this.blur.u.uTex,0);
    for(const radius of [1,1.8]){
      gl.bindFramebuffer(gl.FRAMEBUFFER,bloomB.fbo);gl.bindTexture(gl.TEXTURE_2D,bloomA.tex);
      gl.uniform2f(this.blur.u.uStep,radius/bw,0);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,bloomA.fbo);gl.bindTexture(gl.TEXTURE_2D,bloomB.tex);
      gl.uniform2f(this.blur.u.uStep,0,radius/bh);gl.drawArrays(gl.TRIANGLES,0,3);
    }

    // Final dreamy composite -> screen
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.fboW,this.fboH);
    this.camera(this.post,c);
    gl.uniform1f(this.post.u.scanAge,c.scanAge);
    if(this.post.u.edgeWrap)gl.uniform1f(this.post.u.edgeWrap,c.edgeWrap||0);
    if(this.post.u.edgeCol)gl.uniform3fv(this.post.u.edgeCol,c.edgeCol||[.86,.82,.74]);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.tex);gl.uniform1i(this.post.u.uScene,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bloomA.tex);gl.uniform1i(this.post.u.uBloom,1);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST);
  }
}
window.TracesRenderer=Renderer;
})();
