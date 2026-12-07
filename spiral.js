(function(){
  'use strict';
  const bank={x:-8,z:-445}, heart={x:-8.5,z:-459}, overlook={x:-10,z:-434,h:4.5};
  const tau=Math.PI*2;

  // Compute exact 3D visual-overlap geometry for the 2-Layer Sunken Star-Rune Altar:
  // Layer 0 (ground bank): outer ground 6-point star + low floating star-shadow along ray to bank eye
  // Layer 1 (4.5m high overlook): inner sunken 8-point star + high floating star-shadow along ray to overlook eye
  function layout(height){
    const cy=height(heart.x,heart.z);
    const c0=[heart.x,cy+.28,heart.z];
    const c1=[heart.x,cy+.06,heart.z];
    const e0=[bank.x,height(bank.x,bank.z)+2.65,bank.z+4.8];
    const e1=[overlook.x,height(overlook.x,overlook.z)+overlook.h+2.45,overlook.z+4.2];
    const f0=c0.map((v,k)=>v+.34*(e0[k]-v));
    const f1=c1.map((v,k)=>v+.36*(e1[k]-v));
    return [
      {layer:0,origin:c0,float:f0,eyeRef:e0,radius:2.55,floatRadius:2.55*.66},
      {layer:1,origin:c1,float:f1,eyeRef:e1,radius:1.68,floatRadius:1.68*.64}
    ];
  }

  function drawStar(b,center,rad,points,color,innerCol,tiltX=0){
    const [cx,cy,cz]=center, ct=Math.cos(tiltX), st=Math.sin(tiltX);
    const pt=(ang,r)=>{
      const lx=Math.cos(ang)*r, lz=Math.sin(ang)*r;
      return [cx+lx,cy-lz*st,cz+lz*ct];
    };
    const segs=points*4;
    for(let i=0;i<segs;i++){
      const a0=i*tau/segs, a1=(i+1)*tau/segs;
      b.beam(pt(a0,rad),pt(a1,rad),.055*(rad/2.2),color);
    }
    const step=points===6?2:3;
    for(let i=0;i<points;i++){
      const a0=i*tau/points, a1=((i+step)%points)*tau/points;
      b.beam(pt(a0,rad*.94),pt(a1,rad*.94),.062*(rad/2.2),innerCol);
    }
    for(let i=0;i<16;i++){
      const a0=i*tau/16, a1=(i+1)*tau/16;
      b.beam(pt(a0,rad*.38),pt(a1,rad*.38),.042*(rad/2.2),color);
    }
  }

  // Monumental 9m Sunken Bronze & Sandstone Star-Rune Altar Rim (replaces old vertical rock pillars!)
  function pillar(b,w,m){
    if(m.layer!==0)return;
    const [x,y,z]=m.origin, baseY=y-.28;
    const gobi=['#8f6353','#a6765d','#b88b6e','#734d44'], sand='#dbb182', brass='#d3974b', verd='#3c7d7c';
    const segs=24;
    for(let i=0;i<segs;i++){
      const a0=i*tau/segs, a1=(i+1)*tau/segs;
      const p=(a,r,h)=>[x+Math.cos(a)*r,baseY+h,z+Math.sin(a)*r];
      b.quad(p(a0,4.55,-.25),p(a0,4.35,.26),p(a1,4.35,.26),p(a1,4.55,-.25),gobi[i%4]);
      b.quad(p(a0,4.35,.26),p(a0,3.55,.24),p(a1,3.55,.24),p(a1,4.35,.26),i%2?sand:gobi[2]);
      b.quad(p(a0,3.55,.24),p(a0,3.55,-.18),p(a1,3.55,-.18),p(a1,3.55,.24),gobi[3]);
      b.beam(p(a0,3.95,.27),p(a1,3.95,.27),.07,i%3===0?verd:brass);
    }
    for(let i=0;i<segs;i++){
      const a0=i*tau/segs, a1=(i+1)*tau/segs;
      b.tri([x,baseY-.12,z],[x+Math.cos(a1)*3.6,baseY-.12,z+Math.sin(a1)*3.6],[x+Math.cos(a0)*3.6,baseY-.12,z+Math.sin(a0)*3.6],'#4c3b36');
    }
    for(let k=0;k<3;k++){
      const a=k*tau/3+.35, px=x+Math.cos(a)*4.15, pz=z+Math.sin(a)*4.15;
      b.column(px,baseY+.12,pz,.44,.32,.78,8,gobi[1]);
      b.column(px,baseY+.90,pz,.30,.10,.32,8,brass);
    }
  }

  function groundRune(b,m){
    if(m.layer===0)drawStar(b,m.origin,m.radius,6,'#8ef0e4','#ffe08a',0);
    else drawStar(b,m.origin,m.radius,8,'#ffe38e','#78f2e6',0);
  }
  function floatRune(b,m){
    const tilt=m.layer===0?.34:.52;
    if(m.layer===0)drawStar(b,m.float,m.floatRadius,6,'#a8fff4','#ffe89e',tilt);
    else drawStar(b,m.float,m.floatRadius,8,'#ffea9e','#9cfaf0',tilt);
  }

  // 4-Petal blooming stone lids for Layer 0 (outer, r=3.52) and Layer 1 (inner, r=2.12)
  function altarPetal(b,height,layer,petalIndex){
    const cy=height(heart.x,heart.z)+(layer===0?.24:.02);
    const rOuter=layer===0?3.52:2.12, thick=layer===0?.18:.14;
    const aStart=petalIndex*(Math.PI/2)+.03, aEnd=(petalIndex+1)*(Math.PI/2)-.03;
    const segs=6;
    const topCol=layer===0?'#b88c6b':'#7e6456', sideCol=layer===0?'#87604c':'#54403a', trimCol=layer===0?'#d9a552':'#48968f';
    const cTop=[heart.x,cy,heart.z], cBot=[heart.x,cy-thick,heart.z];
    for(let i=0;i<segs;i++){
      const a0=aStart+(aEnd-aStart)*i/segs, a1=aStart+(aEnd-aStart)*(i+1)/segs;
      const p0=[heart.x+Math.cos(a0)*rOuter,cy,heart.z+Math.sin(a0)*rOuter];
      const p1=[heart.x+Math.cos(a1)*rOuter,cy,heart.z+Math.sin(a1)*rOuter];
      const q0=[p0[0],cy-thick,p0[2]], q1=[p1[0],cy-thick,p1[2]];
      b.tri(cTop,p1,p0,topCol);
      b.tri(cBot,q0,q1,sideCol);
      b.quad(p0,p1,q1,q0,sideCol);
      b.beam([p0[0],cy+.02,p0[2]],[p1[0],cy+.02,p1[2]],.06,trimCol);
    }
    const midA=(aStart+aEnd)*.5;
    b.beam([heart.x+Math.cos(midA)*.4,cy+.03,heart.z+Math.sin(midA)*.4],
      [heart.x+Math.cos(midA)*(rOuter-.25),cy+.03,heart.z+Math.sin(midA)*(rOuter-.25)],.055,trimCol);
  }

  // Visual overlap alignment score (0..1) for Layer 0 (ground bank) and Layer 1 (4.5m High Overlook)
  function alignmentScore(marks,view,player,layer,height){
    const m=marks[layer];
    if(!m||!player.grounded)return 0;
    if(layer===0){
      if(Math.hypot(player.x-bank.x,player.z-bank.z)>9.5)return 0;
    }else{
      if(Math.hypot(player.x-overlook.x,player.z-overlook.z)>4.6)return 0;
      if(player.y<height(overlook.x,overlook.z)+overlook.h-1.0)return 0;
    }
    const e=view.eye;
    const u=[m.origin[0]-e[0],m.origin[1]-e[1],m.origin[2]-e[2]];
    const v=[m.float[0]-e[0],m.float[1]-e[1],m.float[2]-e[2]];
    const ul=Math.hypot(...u)||1, vl=Math.hypot(...v)||1;
    const dot=Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/(ul*vl)));
    const sepDeg=Math.acos(dot)*(180/Math.PI);
    const wantYaw=Math.atan2(u[0],-u[2]);
    const yawErr=Math.abs(Math.atan2(Math.sin(view.yaw-wantYaw),Math.cos(view.yaw-wantYaw)));
    if(yawErr>.72)return 0;
    const maxSep=layer===0?9.0:12.0, fullSep=layer===0?3.8:5.8;
    if(sepDeg>=maxSep)return 0;
    return Math.max(0,Math.min(1,1-(sepDeg-fullSep)/(maxSep-fullSep)));
  }

  function aligned(marks,view,player,layer,height){
    return alignmentScore(marks,view,player,layer,height)>=.95;
  }

  window.TracesSpiral={bank,heart,overlook,layout,pillar,groundRune,floatRune,altarPetal,alignmentScore,aligned};
})();
