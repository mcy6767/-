(function(){
  'use strict';
  const bank={x:-8,z:-445}, heart={x:-8.5,z:-459}, overlook={x:-10,z:-434,h:4.5};
  const tau=Math.PI*2;

  // Anamorphic 2-Half Golden Spiral projected onto the 2-Layer Sunken Altar:
  // Half A (t: -PI..+PI, cyan) is projected flat onto the horizontal altar surface (y = C.y).
  // Half B (t: +PI..+2*PI, gold) floats at closer depth (s = 0.66) along the exact same camera rays.
  // From the target vantage (Bank for Layer 0, 4.5m High Overlook for Layer 1), both halves SNAP head-to-tail into ONE unbroken Golden Spiral!
  function buildSpiralLayer(layer, c, eye, R){
    const fx=c[0]-eye[0], fy=c[1]-eye[1], fz=c[2]-eye[2];
    const fl=Math.hypot(fx,fy,fz)||1;
    const fwd=[fx/fl,fy/fl,fz/fl];
    // Right = normalize(fwd x upY)
    let rx=-fwd[2], ry=0, rz=fwd[0];
    const rl=Math.hypot(rx,rz)||1;
    rx/=rl; rz/=rl;
    const right=[rx,0,rz];
    // Up = right x fwd
    const up=[
      right[1]*fwd[2]-right[2]*fwd[1],
      right[2]*fwd[0]-right[0]*fwd[2],
      right[0]*fwd[1]-right[1]*fwd[0]
    ];
    function ideal(t){
      const r=(.46+.78*t/tau)*R;
      const innerBend=.49*R*Math.max(0,Math.min(1,1-t/Math.PI));
      const sx=-innerBend-Math.sin(t)*r, sy=Math.cos(t)*r;
      return [
        c[0]+right[0]*sx+up[0]*sy,
        c[1]+right[1]*sx+up[1]*sy,
        c[2]+right[2]*sx+up[2]*sy
      ];
    }
    // Project Half A onto horizontal altar plane y = c[1] along ray from eye
    function groundPoint(t){
      const p=ideal(t);
      const dy=p[1]-eye[1];
      const s=Math.abs(dy)>.15?(c[1]-eye[1])/dy:1;
      const clampedS=Math.max(.55,Math.min(1.55,s));
      return [
        eye[0]+(p[0]-eye[0])*clampedS,
        c[1],
        eye[2]+(p[2]-eye[2])*clampedS
      ];
    }
    // Project Half B at closer depth s = 0.66 along ray from eye
    function floatPoint(t){
      const p=ideal(t), s=.66;
      return [
        eye[0]+(p[0]-eye[0])*s,
        eye[1]+(p[1]-eye[1])*s,
        eye[2]+(p[2]-eye[2])*s
      ];
    }
    return {
      layer, origin:c, eyeRef:eye,
      joinGround:groundPoint(Math.PI),
      joinFloat:floatPoint(Math.PI),
      groundPoint, floatPoint
    };
  }

  function layout(height){
    const cy=height(heart.x,heart.z);
    const c0=[heart.x,cy+.28,heart.z];
    const c1=[heart.x,cy+.06,heart.z];
    const e0=[bank.x,height(bank.x,bank.z)+2.65,bank.z+4.8];
    const e1=[overlook.x,height(overlook.x,overlook.z)+overlook.h+2.45,overlook.z+4.2];
    return [
      buildSpiralLayer(0, c0, e0, 0.72),
      buildSpiralLayer(1, c1, e1, 0.88)
    ];
  }

  // Monumental 9m Sunken Bronze & Sandstone Altar Rim (clean horizon, no blocking pillars)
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

  // Half A: Cyan-jade inner spiral carved flat onto the ground altar surface (t: -PI -> +PI)
  function groundRune(b,m){
    const steps=64, col=m.layer===0?'#8ef0e4':'#78f2e6';
    let prior=m.groundPoint(-Math.PI);
    for(let i=1;i<=steps;i++){
      const next=m.groundPoint(-Math.PI+tau*i/steps);
      b.beam(prior,next,.115,col);
      prior=next;
    }
  }
  // Half B: Warm golden outer spiral arc hovering at closer depth (t: +PI -> +2*PI)
  function floatRune(b,m){
    const steps=36, col=m.layer===0?'#f5cb78':'#ffe58f';
    let prior=m.floatPoint(Math.PI);
    for(let i=1;i<=steps;i++){
      const next=m.floatPoint(Math.PI+Math.PI*i/steps);
      b.beam(prior,next,.082,col);
      prior=next;
    }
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

  // Exact join-point optical alignment score (0..1): measures how tightly Half A's endpoint and Half B's endpoint snap together!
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
    const u=[m.joinGround[0]-e[0],m.joinGround[1]-e[1],m.joinGround[2]-e[2]];
    const v=[m.joinFloat[0]-e[0],m.joinFloat[1]-e[1],m.joinFloat[2]-e[2]];
    const ul=Math.hypot(...u)||1, vl=Math.hypot(...v)||1;
    const dot=Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/(ul*vl)));
    const sepDeg=Math.acos(dot)*(180/Math.PI);
    const wantYaw=Math.atan2(u[0],-u[2]);
    const yawErr=Math.abs(Math.atan2(Math.sin(view.yaw-wantYaw),Math.cos(view.yaw-wantYaw)));
    if(yawErr>.72)return 0;
    const maxSep=layer===0?7.5:10.0, fullSep=layer===0?2.6:4.2;
    if(sepDeg>=maxSep)return 0;
    return Math.max(0,Math.min(1,1-(sepDeg-fullSep)/(maxSep-fullSep)));
  }

  function aligned(marks,view,player,layer,height){
    return alignmentScore(marks,view,player,layer,height)>=.95;
  }

  window.TracesSpiral={bank,heart,overlook,layout,pillar,groundRune,floatRune,altarPetal,alignmentScore,aligned};
})();
