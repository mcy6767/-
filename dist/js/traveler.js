(() => {
  'use strict';

  const red = 0xa43e42, shade = 0x873239, hem = 0xcdb38b;
  const slate = 0x414956, leather = 0x533e36, sole = 0x3c3330;
  const scarf = 0xd9bc92, cloth = 0xceaf85, night = 0x252024;
  const across = [1, 0, 0];
  const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
  const add = (a, b) => a.map((n, i) => n + b[i]);
  const delta = (a, b) => a.map((n, i) => n - b[i]);
  const scale = (v, t) => v.map(n => n * t);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = v => scale(v, 1 / (Math.hypot(...v) || 1));
  const ringAngles = Object.fromEntries([4, 8, 12].map(count => [
    count, Array.from({length:count}, (_, i) => [Math.cos(i*2*Math.PI/count), Math.sin(i*2*Math.PI/count)])
  ]));

  // This order matches the transform used for the rigid accessories in the renderer.
  function rotation(yaw, pitch, roll) {
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const cr=Math.cos(roll),sr=Math.sin(roll);
    return ([x,y,z]) => {
      const py=cp*y-sp*z,pz=sp*y+cp*z;
      const rx=cr*x-sr*py,ry=sr*x+cr*py;
      return [cy*rx+sy*pz,ry,-sy*rx+cy*pz];
    };
  }

  function fastenLeg(hip, target, tilt, roll) {
    const toFoot=delta(target,hip), distance=Math.hypot(...toFoot);
    const direction=distance>1e-5?scale(toFoot,1/distance):[0,-1,0];
    const thigh=.41, calf=.39, reach=Math.max(.045,Math.min(distance,thigh+calf-.003));
    const along=(reach*reach+thigh*thigh-calf*calf)/(2*reach);
    const preferred=Math.abs(direction[2])<.985?[0,0,-1]:[0,1,0];
    const kneeAxis=unit(delta(preferred,scale(direction,dot(direction,preferred))));
    const knee=add(hip,add(scale(direction,along),scale(kneeAxis,Math.sqrt(Math.max(0,thigh*thigh-along*along)))));
    const ankle=add(hip,scale(direction,reach));
    const rotate=rotation(0,tilt,roll);
    return {hip,knee,ankle,boot:(x,y,z)=>add(ankle,rotate([x,y,z]))};
  }

  function ring(center, xAxis, zAxis, width, depth, count=8) {
    return ringAngles[count].map(([u,v])=>add(center,add(scale(xAxis,u*width),scale(zAxis,v*depth))));
  }

  function tubeRing(center, direction, lateral, width, depth, count=8) {
    const tangent=unit(direction);
    const right=unit(delta(lateral,scale(tangent,dot(lateral,tangent))));
    return ring(center,right,unit(cross(tangent,right)),width,depth,count);
  }

  function skinTriangle(data, a, b, c, color) {
    const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2];
    const cx=c[0]-a[0],cy=c[1]-a[1],cz=c[2]-a[2];
    let nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx;
    const inv=1/(Math.hypot(nx,ny,nz)||1);
    nx*=inv;ny*=inv;nz*=inv;
    const r=(color>>16)/255,g=(color>>8&255)/255,bv=(color&255)/255;
    data.push(
      a[0],a[1],a[2],nx,ny,nz,r,g,bv,
      b[0],b[1],b[2],nx,ny,nz,r,g,bv,
      c[0],c[1],c[2],nx,ny,nz,r,g,bv
    );
  }

  function join(data,a,b,color,reverse=false) {
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      if(reverse){
        skinTriangle(data,a[i],b[i],b[j],color);
        skinTriangle(data,a[i],b[j],a[j],color);
      }else{
        skinTriangle(data,a[i],a[j],b[j],color);
        skinTriangle(data,a[i],b[j],b[i],color);
      }
    }
  }

  function cap(data, edge, center, color, reverse=false) {
    for(let i=0;i<edge.length;i++){
      const next=edge[(i+1)%edge.length];
      skinTriangle(data,center,reverse?next:edge[i],reverse?edge[i]:next,color);
    }
  }

  function horizontal(body,y,rx,rz,z=0,count=12) {
    return ringAngles[count].map(([u,v])=>body(u*rx,y,z+v*rz));
  }

  function jacket(data,{body,arms,legs}) {
    const rows=[
      [.69,.326,.248], [.725,.317,.243], [.86,.297,.214], [1.19,.236,.152],
      [1.325,.257,.151], [1.46,.221,.143], [1.51,.121,.104]
    ];
    const rings=rows.map(([h,width,depth],row)=>ringAngles[12].map(([u,v])=>{
      const split=row<2?.09*Math.max(0,(Math.abs(v)-.83)/.17):0;
      const point=body(u*width,h+split,v*depth);
      if(row<3){
        // Let each lower panel follow its thigh during high steps and glides.
        const follow=(leg)=>{
          const range=leg.hip[1]-leg.knee[1];
          const t=Math.max(0,Math.min(.68,(leg.hip[1]-point[1])/Math.max(.07,range)));
          return leg.hip[2]+(leg.knee[2]-leg.hip[2])*t;
        };
        const left=follow(legs[0]),right=follow(legs[1]);
        const bulge=v<0?Math.min(0,left,right):Math.max(0,left,right);
        point[2]+=(left+(right-left)*(.5+.5*u))*.40+bulge*Math.abs(v)*.82;
      }
      return point;
    }));
    for(let row=0;row<rings.length-1;row++){
      const a=rings[row],b=rings[row+1],color=row===0?hem:row===5?shade:red;
      for(let i=0;i<12;i++){
        if((row===3||row===4)&&(i===11||i===0||i===5||i===6))continue;
        const j=(i+1)%12;
        skinTriangle(data,a[i],b[j],a[j],color);
        skinTriangle(data,a[i],b[i],b[j],color);
      }
    }
    cap(data,rings[0],body(0,.75,0),shade);
    cap(data,rings.at(-1),body(0,1.51,0),shade,true);
    for(const arm of arms){
      const center=arm.side===1?0:6, front=(center+1)%12, back=(center+11)%12;
      // The first sleeve ring is the actual boundary of the coat opening.
      const socket=[rings[5][center],rings[5][front],rings[4][front],rings[3][front],
        rings[3][center],rings[3][back],rings[4][back],rings[5][back]];
      const {shoulder,elbow,wrist,hand,lateral,side}=arm;
      const upper=delta(elbow,shoulder),lower=delta(wrist,elbow);
      const bend=add(unit(upper),unit(lower));
      const sleeve=[
        socket,
        tubeRing(mix(shoulder,elbow,.46),upper,lateral,.099,.083),
        tubeRing(elbow,bend,lateral,.087,.079),
        tubeRing(mix(elbow,wrist,.86),lower,lateral,.076,.067),
        tubeRing(wrist,lower,lateral,.074,.065),
        tubeRing(hand,lower,lateral,.056,.053),
      ];
      // The right and left shoulder holes have mirrored winding.
      for(let i=0;i<sleeve.length-1;i++)join(data,sleeve[i],sleeve[i+1],[red,red,red,hem,leather][i],side===1);
      cap(data,sleeve.at(-1),add(hand,scale(unit(lower),.028)),leather,side!==1);
    }
  }

  function trousers(data,leg) {
    const {hip,knee,ankle,boot}=leg;
    const upper=delta(knee,hip),lower=delta(ankle,knee);
    const bend=add(unit(upper),unit(lower));
    const rows=[
      tubeRing(add(hip,[0,.055,0]),upper,across,.105,.095),
      tubeRing(mix(hip,knee,.4),upper,across,.122,.109),
      tubeRing(knee,bend,across,.105,.093),
      tubeRing(mix(knee,ankle,.56),lower,across,.086,.081),
      tubeRing(mix(knee,ankle,.84),lower,across,.076,.074),
      horizontal(boot,.072,.086,.088,0,8),
      horizontal(boot,.036,.091,.105,-.013,8),
      horizontal(boot,-.083,.093,.15,-.057,8),
      horizontal(boot,-.115,.097,.152,-.057,8),
    ];
    cap(data,rows[0],add(hip,[0,.055,0]),slate);
    for(let i=0;i<rows.length-1;i++)join(data,rows[i],rows[i+1],i<5?slate:i===7?sole:leather,true);
    cap(data,rows.at(-1),boot(0,-.115,-.057),sole,true);
  }

  function hood(data,body) {
    const outline=[[-.202,1.78],[-.178,1.873],[-.119,1.938],[-.061,1.97],[0,1.982],
      [.061,1.97],[.119,1.938],[.178,1.873],[.202,1.78],[.158,1.607],[0,1.552],[-.158,1.607]];
    const crown=y=>Math.max(0,Math.min(1,(y-1.84)/.142));
    const face=outline.map(([x,y])=>body(x,y,-.154));
    const outer=outline.map(([x,y])=>body(x*1.27,1.77+(y-1.77)*1.22+crown(y)*.030,-.175+crown(y)*.098));
    const back=outline.map(([x,y])=>body(x*.96,1.77+(y-1.77)*1.14+crown(y)*.043,.166-crown(y)*.058));
    cap(data,face,body(0,1.77,-.163),night);
    join(data,face,outer,shade,true);
    
    cap(data,back,body(0,1.745,.223),shade,true);
    const edge=outer.map((p,i)=>mix(p,back[i],.089));
    join(data,outer,edge,0xd99c59,true);join(data,edge,back,red,true);
    const crest=(x,h,z)=>body(x,h,z+.002);
    for(const side of [-1,1]){
      const a=crest(0,1.96,.159),b=crest(side*.082,1.81,.212),c=crest(0,1.715,.233);
      skinTriangle(data,a,b,crest(0,1.84,.223),0xd89752);
      skinTriangle(data,c,crest(0,1.84,.223),b,0xf9d59c);
    }
    const wrap=(y,skew,layer)=>[-1,-.43,.43,1].map(u=>body(u*.213,y+u*skew,-.184+.041*Math.abs(u)-layer));
    const strips=[[1.725,1.829,.014,cloth,0],[1.729,1.782,-.021,scarf,.008]];
    for(const [bottom,top,skew,color,layer] of strips){
      const base=wrap(bottom,skew,layer),ridge=wrap(top,skew,layer);
      for(let i=0;i<3;i++){
        skinTriangle(data,base[i],ridge[i],ridge[i+1],color);
        skinTriangle(data,base[i],ridge[i+1],base[i+1],color);
      }
    }
  }

  function scarfMesh(data,{body,scarfPitch,scarfRoll,time}) {
    join(data,horizontal(body,1.45,.105,.100,.005),horizontal(body,1.65,.123,.113,.007),night,true);
    const lower=horizontal(body,1.48,.157,.159,-.012);
    const upper=horizontal(body,1.588,.171,.167,-.008);
    join(data,lower,upper,scarf,true);
    join(data,upper,horizontal(body,1.592,.118,.108,.006),hem,true);
    const tail=[];
    const flow=Math.max(0,-scarfPitch);
    for(let i=0;i<=12;i++){
      const t=i/12, wave=Math.sin(time*5.7-5.9*t)*t;
      const x=.108+.137*t+scarfRoll*t*(.18+.56*t)+.042*wave+.083*t*Math.sin(time*2.6-3.4*t);
      const y=1.519-(.43-.36*flow)*t+.061*t*wave+.053*Math.sin(4.4*t);
      const z=.155+t*(.46+.682*flow)+.055*Math.sin(t*2.3);
      const w=.069-.016*t, twist=.027*t*(1+.62*wave);
      tail.push([body(x-w,y-twist,z),body(x+w,y+twist,z),body(x+w,y+twist-.007,z+.013),body(x-w,y-twist-.007,z+.013)]);
    }
    for(let i=0;i<12;i++)join(data,tail[i],tail[i+1],i===9||i===11?0x9e512d:i===10?0xffe1a2:i%3===1?0xe2b364:0xf0c880);
    cap(data,tail[12],mix(tail[12][0],tail[12][2],.5),0x7f3237,true);











  }

  // Shoulder yoke and pleated, wind-responsive mantle. Hem opens as the arms spread.
  function mantle(data,{body,time,glide,run,wind,scarfRoll}){
    const rows=[0,.07,.19,.34,.5,.67,.81,.90,.933,.977,1];
    const mesh=rows.map(t=>Array.from({length:21},(_,i)=>{
      const u=i*.10-1, side=Math.abs(u);
      const flutter=Math.sin(5*u-4*time+t*3.1)*t*t;
      const pleat=Math.cos(12.56*u);
      const width=.224+.285*t+.57*t*glide+.10*t*run;
      const x=u*width+scarfRoll*t*t*.225+.022*flutter;
      const y=1.486-t*(.94-.23*side-.38*glide-.145*run-.08*wind)+.032*flutter-.024*pleat*t*t-.037*Math.cos(u*4.7)*t;
      const z=.179+.21*t+.075*t*t+.036*pleat*t+.072*flutter*t+.40*run*t+.59*glide*t-.115*side*side+.045*wind;



      return body(x,y,z);
    }));
    for(let k=1;k<mesh.length;k++)for(let i=0;i<20;i++){
      const stripe=i<2||i>17;
      const tint=k===10||k===8||i===0||i===19?0xd89147:
        k===2?(i%3===1?0xd89956:0xffdc8d):k===1?0x632134:
        k===9||stripe?0x6a1933:i%5===2?0x9b1e37:i%5===0?0xd64136:0xb92d39;

      const a=mesh[k-1],b=mesh[k];
      skinTriangle(data,a[i],b[i],a[i+1],tint);
      skinTriangle(data,b[i],b[i+1],a[i+1],tint);
    }
    for(const j of [3,6,9,12,15]){
      const center=mix(mesh[8][j],mesh[8][j+2],.5);
      const a=mesh[8][j],b=mesh[8][j+2],p=mesh[7][j+1],q=mesh[9][j+1];
      const lift=v=>[v[0],v[1],v[2]+.026];
      skinTriangle(data,lift(mix(a,center,.38)),lift(p),lift(mix(b,center,.38)),0xffdd98);
      skinTriangle(data,lift(mix(b,center,.38)),lift(q),lift(mix(a,center,.38)),0xf2b457);
    }
    for(let j=0;j<3;j++){
      const m=mesh[j+3][10],r=.032-j*.005;
      const spot=(x,y)=>[m[0]+x,m[1]+y,m[2]+.018-y*.28];
      skinTriangle(data,spot(0,r*1.8),spot(-r,0),spot(r,0),0xffda8b);
      skinTriangle(data,spot(0,-r*1.8),spot(r,0),spot(-r,0),0xd6ae6d);
    }
  }
  function geometry(data,pose) {
    jacket(data,pose);
    for(const leg of pose.legs)trousers(data,leg);
    hood(data,pose.body);
    mantle(data,pose);
    scarfMesh(data,pose);
  }

  window.TracesTraveler={rotation,fastenLeg,geometry};
})();

