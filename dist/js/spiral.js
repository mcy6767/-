(function(){
  'use strict';
  const bank={x:-8,z:-445}, heart={x:-8.5,z:-459}, overlook={x:-10,z:-434,h:4.5};
  const tau=Math.PI*2;

  // Anamorphic 2-Half Golden Spiral projected onto the 2-Layer Sunken Altar:
  // Half A (t: -PI..+PI, cyan) is projected flat onto the horizontal altar surface (y = C.y).
  // Half B (t: +PI..+2*PI, gold) floats at closer depth (s = 0.72) along the exact same camera rays.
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
    // Half A sits boldly above the altar center (s = 1.0) so it is 100% unobstructed & dramatic!
    function groundPoint(t){
      return ideal(t);
    }
    // Half B floats at closer depth (s = 0.72) along the exact same camera rays -> snaps head-to-tail into ONE giant Golden Spiral!
    function floatPoint(t){
      const p=ideal(t), s=.72;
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
    const c0=[heart.x,cy+2.95,heart.z];
    const c1=[heart.x,cy+6.45,heart.z];
    const e0=[bank.x,height(bank.x,bank.z)+2.65,bank.z+4.8];
    const e1=[overlook.x,height(overlook.x,overlook.z)+overlook.h+2.45,overlook.z+4.2];
    return [
      buildSpiralLayer(0, c0, e0, 1.55),
      buildSpiralLayer(1, c1, e1, 2.35)
    ];
  }

  function sub(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
  function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
  function norm(a){const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];}

  // Sweeps a faceted hexagonal ribbon tube along a 3D curve with optional flanking filigree threads & star pips.
  function sweptRuneRibbon(b, pts, halfW, halfH, colCore, colEdge, colPip, joinAtEnd){
    const n=pts.length;
    const rings=[];
    for(let i=0;i<n;i++){
      const prev=pts[Math.max(0,i-1)], next=pts[Math.min(n-1,i+1)];
      let tang=norm(sub(next,prev));
      const ref=Math.abs(tang[1])>0.92?[1,0,0]:[0,1,0];
      const u=norm(cross(tang,ref));
      const v=norm(cross(u,tang));
      const t=i/(n-1);
      // Taper gently at the non-join tail while keeping exact full crispness at the join endpoint!
      const tailTaper=joinAtEnd?(0.55+0.45*Math.min(1,t*4.5)):(0.55+0.45*Math.min(1,(1-t)*4.5));
      const w=halfW*tailTaper, h=halfH*tailTaper;
      const p=pts[i];
      // 6-vertex faceted crystal-ribbon cross section
      const prof=[
        [0, h], [w*0.72, h*0.42], [w, 0],
        [w*0.72, -h*0.42], [0, -h], [-w, 0]
      ];
      const ring=prof.map(([su,sv])=>[
        p[0]+u[0]*su+v[0]*sv,
        p[1]+u[1]*su+v[1]*sv,
        p[2]+u[2]*su+v[2]*sv
      ]);
      rings.push({ring,p,u,v,w,h,t});
    }
    for(let i=0;i<n-1;i++){
      const A=rings[i].ring, B=rings[i+1].ring;
      for(let k=0;k<6;k++){
        const j=(k+1)%6;
        const c=(k===0||k===5)?colCore:(k===2||k===3)?colCore:colEdge;
        b.quad(A[k],B[k],B[j],A[j],c);
      }
      // Delicate parallel outer filigree rail along the spiral spine
      if(i%2===0){
        const rA=rings[i], rB=rings[i+1];
        const offA=rA.w*1.42, offB=rB.w*1.42;
        const f0=[rA.p[0]+rA.u[0]*offA, rA.p[1]+rA.u[1]*offA, rA.p[2]+rA.u[2]*offA];
        const f1=[rB.p[0]+rB.u[0]*offB, rB.p[1]+rB.u[1]*offB, rB.p[2]+rB.u[2]*offB];
        b.beam(f0,f1,halfW*0.36,colPip);
      }
    }
    // Cap start & end
    const first=rings[0], last=rings[n-1];
    for(let k=0;k<6;k++){
      const j=(k+1)%6;
      b.tri(first.p,first.ring[j],first.ring[k],colCore);
      b.tri(last.p,last.ring[k],last.ring[j],colCore);
    }
    // Faceted star-node crystals spaced along the arc (kept clear of the join tip)
    const stepStride=Math.max(6,Math.floor(n/10));
    for(let i=stepStride;i<n-stepStride;i+=stepStride){
      const R=rings[i], cr=R.w*1.35;
      const top=[R.p[0]+R.v[0]*cr*1.25, R.p[1]+R.v[1]*cr*1.25, R.p[2]+R.v[2]*cr*1.25];
      const bot=[R.p[0]-R.v[0]*cr*1.25, R.p[1]-R.v[1]*cr*1.25, R.p[2]-R.v[2]*cr*1.25];
      const tang=norm(sub(pts[i+1],pts[i-1]));
      const eq=[
        [R.p[0]+R.u[0]*cr, R.p[1]+R.u[1]*cr, R.p[2]+R.u[2]*cr],
        [R.p[0]+tang[0]*cr, R.p[1]+tang[1]*cr, R.p[2]+tang[2]*cr],
        [R.p[0]-R.u[0]*cr, R.p[1]-R.u[1]*cr, R.p[2]-R.u[2]*cr],
        [R.p[0]-tang[0]*cr, R.p[1]-tang[1]*cr, R.p[2]-tang[2]*cr]
      ];
      for(let k=0;k<4;k++){
        const j=(k+1)%4;
        b.tri(top,eq[k],eq[j],colPip);
        b.tri(bot,eq[j],eq[k],colEdge);
      }
    }
  }

  // Beveled chamfered radial block helper for the altar rim & ribs
  function radialBevelBlock(b, cx, baseY, cz, aMid, aHalf, rIn, rOut, hBot, hTop, bev, colTop, colSide, colTrim){
    const p=(a,r,h)=>[cx+Math.cos(a)*r,baseY+h,cz+Math.sin(a)*r];
    const a0=aMid-aHalf, a1=aMid+aHalf;
    const ai0=a0+0.012, ai1=a1-0.012;
    const ri0=rIn+bev, ro0=rOut-bev, hm=hTop-bev;
    const B0=p(a0,rIn,hBot), B1=p(a1,rIn,hBot), B2=p(a1,rOut,hBot), B3=p(a0,rOut,hBot);
    const M0=p(a0,rIn,hm),   M1=p(a1,rIn,hm),   M2=p(a1,rOut,hm),   M3=p(a0,rOut,hm);
    const T0=p(ai0,ri0,hTop),T1=p(ai1,ri0,hTop),T2=p(ai1,ro0,hTop),T3=p(ai0,ro0,hTop);
    const B=[B0,B1,B2,B3], M=[M0,M1,M2,M3], T=[T0,T1,T2,T3];
    for(let k=0;k<4;k++){
      const j=(k+1)%4;
      b.quad(B[k],M[k],M[j],B[j],colSide);
      b.quad(M[k],T[k],T[j],M[j],colTrim);
    }
    b.quad(T0,T1,T2,T3,colTop);
  }

  // Monumental 9.6m Sunken Lotus-Bronze & Sandstone Sanctuary Rim (clean horizon, smooth walkable terraces!)
  function pillar(b,w,m){
    if(m.layer!==0)return;
    const x=heart.x, z=heart.z, baseY=w.height(x,z);
    const gobi=['#8f6353','#a6765d','#b88b6e','#734d44'];
    const sand='#dbb182', sandHi='#eccb9e', brass='#d3974b', brassHi='#f2cf83', verd='#3c7d7c', verdHi='#58a8a2';
    const darkBronze='#594235', deepStone='#43332e';
    const segs=48;
    const p=(a,r,h)=>[x+Math.cos(a)*r,baseY+h,z+Math.sin(a)*r];

    // 1. Multi-tiered 48-segment concentric terraced rim (all steps <= 0.16m rise so player walks effortlessly onto & out of the sanctum!)
    // Profile [radius, height]: outer apron -> lower step -> bronze degree band -> upper lotus coping -> inner step -> sanctum wall
    const profile=[
      [4.92,-0.28], [4.72,-0.08], [4.52,0.08], [4.36,0.22],
      [4.16,0.26], [3.86,0.26], [3.62,0.24], [3.54,0.12],
      [3.48,-0.04], [3.42,-0.15]
    ];
    for(let i=0;i<segs;i++){
      const a0=i*tau/segs, a1=(i+1)*tau/segs;
      for(let s=0;s<profile.length-1;s++){
        const [r0,h0]=profile[s], [r1,h1]=profile[s+1];
        let col=gobi[(i+s)%4];
        if(s===2) col=i%2?gobi[1]:sand;
        else if(s===3) col=i%4===0?verd:brass;
        else if(s===4) col=i%2?sand:gobi[2];
        else if(s===5) col=i%6===0?verdHi:(i%2?brassHi:gobi[1]);
        else if(s>=7) col=darkBronze;
        b.quad(p(a0,r0,h0),p(a0,r1,h1),p(a1,r1,h1),p(a1,r0,h0),col);
      }
      // Beveled bronze astrolabe rings & 48 degree-tick inlays around the upper coping
      const aMid=(a0+a1)*0.5;
      b.quad(p(a0,4.24,0.268),p(a0,4.17,0.278),p(a1,4.17,0.278),p(a1,4.24,0.268),brass);
      b.quad(p(a0,4.17,0.278),p(a0,4.10,0.268),p(a1,4.10,0.268),p(a1,4.17,0.278),brassHi);
      b.quad(p(a0,3.74,0.265),p(a0,3.68,0.275),p(a1,3.68,0.275),p(a1,3.74,0.265),i%3===0?verdHi:brass);
      // Raised degree notch bar on every segment (major golden ticks every 3rd segment)
      const isMajor=i%3===0;
      const tickIn=isMajor?3.78:3.90, tickOut=isMajor?4.10:4.06, tickH=isMajor?0.286:0.276;
      const da=isMajor?0.016:0.010;
      b.quad(p(aMid-da,tickIn,tickH),p(aMid+da,tickIn,tickH),p(aMid+da,tickOut,tickH),p(aMid-da,tickOut,tickH),isMajor?brassHi:verd);
    }

    // 2. 16 Carved radial lotus-buttress spurs & inlaid star-medallions anchoring the outer embankment (low-profile <= 0.27m!)
    for(let k=0;k<16;k++){
      const a=k*tau/16;
      const isCardinal=k%2===0;
      radialBevelBlock(b, x, baseY, z, a, isCardinal?0.048:0.034,
        4.28, isCardinal?4.96:4.78, -0.24, isCardinal?0.275:0.235, 0.035,
        isCardinal?sandHi:gobi[2], gobi[3], isCardinal?brassHi:verd);
      if(isCardinal){
        // Embossed diamond bronze-and-jade rune boss set into the cardinal rim
        const dC=p(a,3.96,0.295);
        const dN=p(a,4.13,0.282), dS=p(a,3.79,0.282), dE=p(a+0.038,3.96,0.282), dW=p(a-0.038,3.96,0.282);
        b.tri(dC,dN,dE,brassHi); b.tri(dC,dE,dS,brass);
        b.tri(dC,dS,dW,verdHi);  b.tri(dC,dW,dN,verd);
      }
    }

    // 3. Recessed Inner Sanctum Floor: carved 24-petal sunken lotus mosaic, concentric bronze rings & central Heart Chalice cradle
    const floorRings=[
      [3.50,-0.14], [2.85,-0.14], [2.20,-0.15], [2.12,-0.18],
      [1.42,-0.18], [0.86,-0.16], [0.42,-0.12], [0.0,-0.10]
    ];
    for(let i=0;i<segs;i++){
      const a0=i*tau/segs, a1=(i+1)*tau/segs;
      for(let s=0;s<floorRings.length-2;s++){
        const [r0,h0]=floorRings[s], [r1,h1]=floorRings[s+1];
        const petalBand=(Math.floor(i/2)+s)%2===0;
        const c=s===2?brass:(s===5?(i%2?verdHi:brassHi):(petalBand?'#57433c':deepStone));
        b.quad(p(a0,r0,h0),p(a0,r1,h1),p(a1,r1,h1),p(a1,r0,h0),c);
      }
      const [rLast,hLast]=floorRings[floorRings.length-2];
      b.tri([x,baseY-0.10,z],p(a1,rLast,hLast),p(a0,rLast,hLast),i%2?brass:verd);
    }
    // 16 Sculpted lotus floor relief petals & 8 golden radial energy conduits inside the sanctum basin
    for(let k=0;k<16;k++){
      const a=k*tau/16, tip=p(a,3.25,-0.115), baseL=p(a-0.09,1.45,-0.15), baseR=p(a+0.09,1.45,-0.15), mid=p(a,2.25,-0.105);
      b.tri(mid,baseR,tip,k%2?'#6e5244':'#5e463b');
      b.tri(mid,tip,baseL,k%2?brass:'#7d5d4c');
      if(k%2===0){
        b.beam(p(a,0.46,-0.105),p(a,3.44,-0.125),0.055,k%4===0?brassHi:verdHi);
      }
    }

    // 4. Three Ornate Sculpted Tripod Bronze & Jade Resonance Lanterns on the outer rim (low <= 1.15m, clear of spiral sightlines!)
    for(let k=0;k<3;k++){
      const a=k*tau/3+.35, px=x+Math.cos(a)*4.18, pz=z+Math.sin(a)*4.18;
      // Stepped dodecagonal stone & bronze pedestal
      b.column(px,baseY+0.10,pz,0.52,0.44,0.16,12,gobi[3],a);
      b.column(px,baseY+0.26,pz,0.42,0.34,0.18,12,gobi[1],a);
      b.column(px,baseY+0.44,pz,0.36,0.32,0.07,12,brass,a);
      // Fluted central bronze stem + 3 curved bronze claw ribs cradling a faceted jade resonance crystal
      b.column(px,baseY+0.51,pz,0.18,0.14,0.36,10,darkBronze,a);
      for(let s=0;s<3;s++){
        const sa=a+s*tau/3;
        const f0=[px+Math.cos(sa)*0.32,baseY+0.48,pz+Math.sin(sa)*0.32];
        const f1=[px+Math.cos(sa)*0.27,baseY+0.74,pz+Math.sin(sa)*0.27];
        const f2=[px+Math.cos(sa)*0.18,baseY+0.96,pz+Math.sin(sa)*0.18];
        b.beam(f0,f1,0.052,brass);
        b.beam(f1,f2,0.044,brassHi);
      }
      // Faceted hexagonal jade crystal core inside the lantern cage
      const cyC=baseY+0.74, cr=0.14;
      for(let cIdx=0;cIdx<6;cIdx++){
        const ca0=cIdx*tau/6, ca1=(cIdx+1)*tau/6;
        const c0=[px+Math.cos(ca0)*cr,cyC,pz+Math.sin(ca0)*cr];
        const c1=[px+Math.cos(ca1)*cr,cyC,pz+Math.sin(ca1)*cr];
        b.tri([px,cyC+0.18,pz],c0,c1,cIdx%2?'#8ef2e6':verdHi);
        b.tri([px,cyC-0.16,pz],c1,c0,verd);
      }
      // Flared lotus-bronze pagoda cap & finial
      b.column(px,baseY+0.94,pz,0.32,0.16,0.14,12,brass,a);
      b.column(px,baseY+1.08,pz,0.15,0.03,0.14,10,brassHi,a);
    }
  }

  // Half A: Cyan-jade inner spiral carved & suspended over the altar surface (t: -PI -> +PI)
  function groundRune(b,m){
    const steps=96;
    const colCore=m.layer===0?'#8ef0e4':'#78f2e6';
    const colEdge=m.layer===0?'#4cc4b8':'#3fb8ad';
    const colPip='#d6fff8';
    const pts=[];
    for(let i=0;i<=steps;i++) pts.push(m.groundPoint(-Math.PI+tau*i/steps));
    sweptRuneRibbon(b, pts, 0.068, 0.052, colCore, colEdge, colPip, true);
  }

  // Half B: Warm golden outer spiral arc hovering at closer depth (t: +PI -> +2*PI)
  function floatRune(b,m){
    const steps=64;
    const colCore=m.layer===0?'#f5cb78':'#ffe58f';
    const colEdge=m.layer===0?'#cf973e':'#e0aa48';
    const colPip='#fff6cf';
    const pts=[];
    for(let i=0;i<=steps;i++) pts.push(m.floatPoint(Math.PI+Math.PI*i/steps));
    sweptRuneRibbon(b, pts, 0.049, 0.038, colCore, colEdge, colPip, false);
  }

  // Sculpted Double-Layer Blooming Lotus-Bronze Quadrant Petals:
  // Layer 0 (outer 4 petals, r=3.52) and Layer 1 (inner 4 petals, r=2.12)
  function altarPetal(b,height,layer,petalIndex){
    const baseCy=height(heart.x,heart.z)+(layer===0?.24:.02);
    const rOuter=layer===0?3.52:2.12, rInner=0.06, thick=layer===0?.19:.15;
    const aStart=petalIndex*(Math.PI/2)+.026, aEnd=(petalIndex+1)*(Math.PI/2)-.026;
    const midA=(aStart+aEnd)*0.5, spanA=aEnd-aStart;
    const segs=18, rings=6;

    const palTop=layer===0?['#c49672','#b58663','#cfa37e','#9e7155']:['#876c5d','#755b4e','#967a69','#644c43'];
    const sideCol=layer===0?'#7c5642':'#4e3b35';
    const underCol=layer===0?'#5d3f31':'#3c2d29';
    const trimCol=layer===0?'#e3af59':'#54aca4';
    const trimBright=layer===0?'#fae098':'#98f2e6';
    const cofferCol=layer===0?'#6e4d3e':'#443633';

    // Lotus-pointed radial contour & subtle domed crown profile
    function radiusAt(u){
      // Gently cusped lotus petal silhouette peaking along the quadrant bisector (u = 0.5)
      const cusp=1+0.045*Math.sin(u*Math.PI)-0.018*Math.sin(u*Math.PI*3);
      return rOuter*cusp;
    }
    function surfPt(u,v,bot=false){
      const a=aStart+spanA*u;
      const rMax=radiusAt(u);
      const r=rInner+(rMax-rInner)*v;
      // Subtle sculpted dome + raised bevel near outer margin, staying low & walkable
      const arch=Math.sin(v*Math.PI)*(layer===0?0.042:0.032)*(0.7+0.3*Math.sin(u*Math.PI));
      const edgeBevel=v>0.92?(1-(v-0.92)/0.08)*0.018:0.018;
      const y=bot?(baseCy-thick+arch*0.25):(baseCy+arch+edgeBevel-0.018);
      return [heart.x+Math.cos(a)*r, y, heart.z+Math.sin(a)*r];
    }

    // 1. Sculpted domed top & bottom lotus shell + recessed coffer bands
    for(let j=0;j<rings;j++){
      const v0=j/rings, v1=(j+1)/rings;
      for(let i=0;i<segs;i++){
        const u0=i/segs, u1=(i+1)/segs;
        const t00=surfPt(u0,v0,false), t10=surfPt(u1,v0,false), t11=surfPt(u1,v1,false), t01=surfPt(u0,v1,false);
        const b00=surfPt(u0,v0,true),  b10=surfPt(u1,v0,true),  b11=surfPt(u1,v1,true),  b01=surfPt(u0,v1,true);
        const isBorder=(j===0||j===rings-1||i===0||i===segs-1);
        const isCoffer=(j>=2&&j<=3&&i>=2&&i<=segs-3&&i!==Math.floor(segs/2)-1&&i!==Math.floor(segs/2));
        let topC=palTop[(i+j)%palTop.length];
        if(j===rings-1) topC=trimCol;
        else if(isCoffer) topC=cofferCol;
        else if(isBorder) topC=palTop[2];
        b.quad(t00,t01,t11,t10,topC);
        b.quad(b00,b10,b11,b01,underCol);
      }
    }

    // 2. Beveled 3D outer rim skirt, inner hub skirt, and both straight radial split walls (visible when petals slide open!)
    for(let i=0;i<segs;i++){
      const u0=i/segs, u1=(i+1)/segs;
      const t0=surfPt(u0,1,false), t1=surfPt(u1,1,false);
      const b0=surfPt(u0,1,true),  b1=surfPt(u1,1,true);
      const m0=[(t0[0]+b0[0])*0.5+Math.cos(aStart+spanA*u0)*0.035, (t0[1]+b0[1])*0.5, (t0[2]+b0[2])*0.5+Math.sin(aStart+spanA*u0)*0.035];
      const m1=[(t1[0]+b1[0])*0.5+Math.cos(aStart+spanA*u1)*0.035, (t1[1]+b1[1])*0.5, (t1[2]+b1[2])*0.5+Math.sin(aStart+spanA*u1)*0.035];
      b.quad(t0,m0,m1,t1,trimCol);
      b.quad(m0,b0,b1,m1,sideCol);
      // Inner apex wall
      const it0=surfPt(u0,0,false), it1=surfPt(u1,0,false), ib0=surfPt(u0,0,true), ib1=surfPt(u1,0,true);
      b.quad(it1,ib1,ib0,it0,sideCol);
      // Raised beveled outer bronze arc molding + periodic golden rivet studs
      const r0=[t0[0],t0[1]+0.022,t0[2]], r1=[t1[0],t1[1]+0.022,t1[2]];
      b.beam(r0,r1,layer===0?0.072:0.056,i%3===0?trimBright:trimCol);
      if(i%2===1){
        const um=(u0+u1)*0.5, pm=surfPt(um,0.94,false);
        b.column(pm[0],pm[1],pm[2],0.048,0.026,0.038,6,trimBright);
      }
    }
    for(let j=0;j<rings;j++){
      const v0=j/rings, v1=(j+1)/rings;
      // Left radial split edge (u=0)
      const lt0=surfPt(0,v0,false), lt1=surfPt(0,v1,false), lb0=surfPt(0,v0,true), lb1=surfPt(0,v1,true);
      b.quad(lt0,lb0,lb1,lt1,sideCol);
      b.beam([lt0[0],lt0[1]+0.016,lt0[2]],[lt1[0],lt1[1]+0.016,lt1[2]],0.048,trimCol);
      // Right radial split edge (u=1)
      const rt0=surfPt(1,v0,false), rt1=surfPt(1,v1,false), rb0=surfPt(1,v0,true), rb1=surfPt(1,v1,true);
      b.quad(rt1,rb1,rb0,rt0,sideCol);
      b.beam([rt0[0],rt0[1]+0.016,rt0[2]],[rt1[0],rt1[1]+0.016,rt1[2]],0.048,trimCol);
    }

    // 3. Beveled Golden Central Spine Rib + 3 Pairs of Branching Lotus Leaf-Vein Ribs + Sacred Diamond Medallion
    const spineSegs=8;
    for(let j=0;j<spineSegs;j++){
      const v0=0.08+0.84*(j/spineSegs), v1=0.08+0.84*((j+1)/spineSegs);
      const p0=surfPt(0.5,v0,false), p1=surfPt(0.5,v1,false);
      // 3D triangular-crest beveled golden spine rib
      const perpX=-Math.sin(midA), perpZ=Math.cos(midA);
      const w0=(layer===0?0.075:0.055)*(1-0.35*(j/spineSegs)), hRib=layer===0?0.048:0.036;
      const L0=[p0[0]+perpX*w0,p0[1]+0.004,p0[2]+perpZ*w0], R0=[p0[0]-perpX*w0,p0[1]+0.004,p0[2]-perpZ*w0], C0=[p0[0],p0[1]+hRib,p0[2]];
      const L1=[p1[0]+perpX*w0,p1[1]+0.004,p1[2]+perpZ*w0], R1=[p1[0]-perpX*w0,p1[1]+0.004,p1[2]-perpZ*w0], C1=[p1[0],p1[1]+hRib,p1[2]];
      b.quad(L0,C0,C1,L1,trimBright);
      b.quad(C0,R0,R1,C1,trimCol);
      if(j===0) b.tri(L0,R0,C0,trimCol);
      if(j===spineSegs-1) b.tri(R1,L1,C1,trimBright);
    }
    // Symmetrical chevron lotus veins + inner concentric collar arc
    for(const [vRoot,vTip,uSpread] of [[0.24,0.48,0.34],[0.44,0.70,0.38],[0.64,0.88,0.32]]){
      const root=surfPt(0.5,vRoot,false);
      for(const sgn of [-1,1]){
        const midV=surfPt(0.5+sgn*uSpread*0.52,(vRoot+vTip)*0.5,false);
        const tipV=surfPt(0.5+sgn*uSpread,vTip,false);
        b.beam([root[0],root[1]+0.020,root[2]],[midV[0],midV[1]+0.018,midV[2]],layer===0?0.042:0.032,trimCol);
        b.beam([midV[0],midV[1]+0.018,midV[2]],[tipV[0],tipV[1]+0.015,tipV[2]],layer===0?0.034:0.026,trimBright);
      }
    }
    for(let i=0;i<8;i++){
      const u0=0.08+0.84*(i/8), u1=0.08+0.84*((i+1)/8);
      const c0=surfPt(u0,0.22,false), c1=surfPt(u1,0.22,false);
      b.beam([c0[0],c0[1]+0.018,c0[2]],[c1[0],c1[1]+0.018,c1[2]],0.040,trimBright);
    }
    // Raised central sacred star-diamond boss on each petal
    const mc=surfPt(0.5,0.52,false), mTop=[mc[0],mc[1]+0.068,mc[2]];
    const mPts=[
      surfPt(0.5,0.63,false), surfPt(0.61,0.52,false),
      surfPt(0.5,0.41,false), surfPt(0.39,0.52,false)
    ].map(q=>[q[0],q[1]+0.018,q[2]]);
    for(let k=0;k<4;k++){
      b.tri(mTop,mPts[(k+1)%4],mPts[k],k%2?trimBright:(layer===0?'#54aca4':'#e3af59'));
    }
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
    const wantPitch=Math.atan2(u[1],Math.hypot(u[0],u[2]));
    const pitchErr=Math.abs(view.pitch-wantPitch);
    const centered=Math.min(1,(.30-yawErr)/.16,(.20-pitchErr)/.078);
    const maxSep=layer===0?6.8:4.6, fullSep=layer===0?1.7:1.25;
    return Math.max(0,Math.min(centered,(maxSep-sepDeg)/(maxSep-fullSep)));



  }

  function aligned(marks,view,player,layer,height){
    return alignmentScore(marks,view,player,layer,height)>=.95;
  }

  window.TracesSpiral={bank,heart,overlook,layout,pillar,groundRune,floatRune,altarPetal,alignmentScore,aligned};
})();

