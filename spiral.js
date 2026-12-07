(function(){
  'use strict';
  const bank={x:-8,z:-445}, heart={x:-8.5,z:-459};
  const tau=Math.PI*2;

  // Project one spiral onto two stone faces at different depths. Its halves
  // have the same apparent scale from the approach, even on sloping terrain.
  function layout(height){
    const eye=[bank.x,height(bank.x,bank.z)+2.80,bank.z+5.2];
    const center=[-8.65,height(-8.65,-454.1)+3.43,-454.1];
    return [center[2],-462.9].map((z,i)=>{
      const scale=(z-eye[2])/(center[2]-eye[2]);
      const origin=center.map((v,k)=>eye[k]+(v-eye[k])*scale);
      const side=i===0?-1:1;
      function point(t){
        const r=(.46+.78*t/tau)*1.08*scale;
        const innerBend=.49*scale*Math.max(0,Math.min(1,1-t/Math.PI));
        return [origin[0]-innerBend-Math.sin(t)*r,origin[1]+Math.cos(t)*r,z];
      }
      return {origin,scale,side,point,join:point(Math.PI),sample:point((i+.5)*Math.PI)};
    });
  }
  function pillar(b,w,m){
    const [x,y,z]=m.origin,s=m.scale,side=m.side;
    const base=w.height(x+side*s,z-1.0)-.58,mid=y-base,h=mid+2.7*s;
    const bands=[[0,1.95,-.20],[mid-1.45*s,1.68,-.05],[mid-.98*s,1.52,-.04],
      [mid+.33*s,1.65,-.05],[mid+1.34*s,1.54,-.04],[h-.8*s,1.37,.03],[h,.94,.25]];
    const palette=['#936b5b','#b98c6d','#805b51','#ae8069','#946652','#be9275'];
    function ring([dy,width,edge],i){
      const py=base+dy,d=1.70*s,ox=x+side*width*s,ix=x+side*edge*s;
      return [[ix,py,z-.085],[ox,py+.035,z-.085],[ox+side*.32*s,py-.04,z-.50*s],
        [ox+side*(.14+.09*Math.sin(i))*s,py-.07,z-d],[ix+side*.18*s,py,z-d*1.10],[ix,py,z-.38*s]];
    }
    let lo=ring(bands[0],0);
    for(let i=1;i<bands.length;i++){
      const hi=ring(bands[i],i);
      for(let k=0;k<lo.length;k++){
        const n=(k+1)%lo.length,p=[lo[k],hi[k],hi[n],lo[n]];
        if(side>0)p.reverse();
        b.quad(...p,palette[(i-1+(k===0?0:k+1))%palette.length]);
      }
      lo=hi;
    }
    for(let i=1;i<lo.length-1;i++){
      const top=[lo[0],lo[i],lo[i+1]];
      if(side<0)top.reverse();
      b.tri(...top,'#bb9277');
    }
    w.block(x+side*.9*s,z-.86*s,.70*s,h);
  }
  function engraving(b,m,index){
    const start=index?Math.PI:-Math.PI,end=index?tau:Math.PI,steps=index?36:72;
    let prior=m.point(start);
    for(let i=1;i<=steps;i++){
      const next=m.point(start+(end-start)*i/steps);
      b.beam(prior,next,.105*m.scale,index?'#eac58b':'#a6e8d8');
      prior=next;
    }
  }
  // Elevated golden spiral crest on the upper pillar faces for Stage 2 High-Overlook parallax
  function highEngraving(b,m,index){
    const lift=1.55*m.scale;
    const start=index?Math.PI:-Math.PI,end=index?tau:Math.PI,steps=index?28:48;
    let prior=m.point(start);
    prior=[prior[0],prior[1]+lift,prior[2]];
    for(let i=1;i<=steps;i++){
      const raw=m.point(start+(end-start)*i/steps);
      const next=[raw[0],raw[1]+lift,raw[2]];
      b.beam(prior,next,.12*m.scale,index?'#ffe28a':'#84f5ea');
      prior=next;
    }
  }
  function sandHalf(b,height,side){
    const radii=[0,.47,1.12,1.83],heights=[.56,.50,.31,.035],colors=['#b58a66','#d1a276','#ae815f'];
    function p(i,j){
      const a=side*Math.PI*j/18,r=radii[i],x=heart.x+Math.sin(a)*r,z=heart.z+Math.cos(a)*r*.84;
      return [x,height(x,z)+heights[i]+r*.023*Math.sin(5*a),z];
    }
    for(let i=1;i<radii.length;i++)for(let j=0;j<18;j++){
      const q=[p(i-1,j),p(i,j),p(i,j+1),p(i-1,j+1)];
      if(side<0)q.reverse();
      b.quad(...q,colors[i-1]);
    }
  }
  function alignmentScore(marks,view,player,aspect,surfaces){
    if(!player.grounded||Math.hypot(player.x-bank.x,player.z-bank.z)>8.5)return 0;
    const e=view.eye,[near,far]=marks;
    if(e[2]<near.join[2]+4)return 0;
    const t=(near.join[2]-e[2])/(far.join[2]-e[2]);
    const dx=e[0]+t*(far.join[0]-e[0])-near.join[0],dy=e[1]+t*(far.join[1]-e[1])-near.join[1];
    const err=Math.hypot(dx/.38,dy/.48);
    if(err>=2.8)return 0;
    const sn=Math.sin(view.yaw),cs=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
    const inView=marks.every(m=>{
      const [x,y,z]=m.sample.map((v,i)=>v-e[i]),forward=x*sn-z*cs,depth=forward*cp+y*sp;
      if(depth<=0||Math.abs((x*cs+z*sn)*1.43)>depth*aspect*.82||Math.abs((y*cp-forward*sp)*1.43)>depth*.84)return false;
      const len=Math.hypot(x,y,z);
      return surfaces.cast(...e,x/len,y/len,z/len,len)>=len-.055;
    });
    if(!inView)return 0;
    return Math.max(0,Math.min(1,1-(err-.95)/1.85));
  }
  function aligned(marks,view,player,aspect,surfaces){
    return alignmentScore(marks,view,player,aspect,surfaces)>=.98;
  }
  function highAlignedScore(view,player,overlook,height){
    if(!overlook||!player.grounded)return 0;
    const d=Math.hypot(player.x-overlook.x,player.z-overlook.z);
    const minY=height(overlook.x,overlook.z)+overlook.h-1.0;
    if(d>4.4||player.y<minY)return 0;
    const dx=heart.x-view.eye[0], dz=heart.z-view.eye[2];
    const wantYaw=Math.atan2(dx,-dz);
    const yawErr=Math.abs(Math.atan2(Math.sin(view.yaw-wantYaw),Math.cos(view.yaw-wantYaw)));
    const pitchOk=view.pitch>=-1.38&&view.pitch<=0.25;
    if(!pitchOk||yawErr>.72)return 0;
    return Math.max(0,Math.min(1,1-(yawErr-.26)/.46));
  }
  window.TracesSpiral={bank,heart,layout,pillar,engraving,highEngraving,sandHalf,aligned,alignmentScore,highAlignedScore};
})();
