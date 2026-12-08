(function(){
"use strict";
const $=id=>document.getElementById(id),canvas=$('landscape'),panel=$('panel');
const terrain=window.TracesTerrain,landmarks=window.TracesLandmarks,wildlife=window.TracesWildlife;
const spiral=window.TracesSpiral;
const travelerRig=window.TracesTraveler,travelerVertices=[];
const barriers=[];
const world={
  height:terrain.height,
  spawn:{x:0,z:30},
  relics:[{x:-16,z:-78},{x:22,z:-304},spiral.heart],
  spring:{x:-10,z:-508},
  lastTrack:{x:-10,z:-502},
  pass:{x:6,z:-362},
  campfire:{x:-6,z:-18},
  fireflySites:[{x:-17,z:-12},{x:6,z:-27},{x:-15,z:-497}],
  christmasTree:{x:12,z:6},
  musicStones:{x:36,z:-252},
  sluices:[
    {id:'snow',realm:'snow',x:-21,z:-49.5,yaw:0,label:'雪谷断桥水闸'},
    {id:'desert',realm:'desert',x:-20,z:-214,yaw:-.65,label:'沙海星仪水闸'},
    {id:'gobi',realm:'gobi',x:-38,z:-458,yaw:.48,label:'戈壁西翼水闸'}
  ],
  sundial:{x:-12,z:-264},
  astrolabe:{x:-34,z:-225},
  updrafts:[
    {x:-28,z:-40.5,label:'雪谷上升风柱'},
    {x:20,z:-40.5,label:'东桥上升风柱'},
    {x:-34,z:-206,label:'星仪上升风柱'},
    {x:26,z:-452,label:'戈壁上升风柱'}
  ],
  snowPrisms:[
    {id:'west',x:-17.5,z:-46,label:'西桥引光棱镜'},
    {id:'east',x:9.5,z:-46,label:'东桥引光棱镜'}
  ],
  gobiWheels:[
    {id:'north',x:12,z:-414,init:1,label:'北翼回旋风轮'},
    {id:'east',x:22,z:-476,init:2,label:'东翼回旋风轮'},
    {id:'west',x:-32,z:-471,init:1,label:'西翼回旋风轮'}
  ],
  gobiOverlook:{x:-10,z:-434,h:4.5},
  rv:{x:42,z:-432,yaw:-.58},
  sarcophagus:{x:8,z:-244,yaw:-.35},
  pois:[
    {x:-14,z:6,title:'废弃探险营地',note:'前人留下的防风木架与补给箱，积雪已掩去大半。'},
    {x:-36,z:-46,title:'冰川断桥西阶',note:'十余米高的古石桥横跨百米雪谷却在中央断裂。可随时乘风柱跃上桥面：白昼需御风滑翔飞越断口，入夜后断口自凝星桥。'},
    {x:4,z:-136,title:'经幡冰川峡口',note:'高耸岩壁收束成一道狭窄峡口，穿过经幡阵后，辽阔沙海便在眼前骤然铺开。'},
    {x:-34,z:-225,title:'沉沙巨型星仪',note:'半埋沙海的三十六米青铜星环随昼夜缓缓转动。可于此切换昼夜：入夜后风沙平息、星桥与星轨显现。'},
    {x:-42,z:-206,title:'高沙脊测风台',note:'西侧高沙脊地势开阔，跳上石台可俯瞰整座沙漠盆地。'},
    {x:22,z:-218,title:'商队木车残骸',note:'断轴与车轮半埋在沙丘中，指向南方的旧商道。'},
    {x:-16,z:-278,title:'古驿站枯井',note:'井口早已干涸，井壁仍留着绳索磨出的深痕。'},
    {x:16,z:-452,title:'风铃石阵',note:'风穿过石缝，铜铃发出清越的回响，百五十米宽的戈壁盆地被半圆古水渠环抱。'},
    {x:-42,z:-454,title:'西翼古渠残墩',note:'宏伟的半圆水渠曾环抱整座戈壁盆地，将泉水引向远方。'}
  ],
  shards:[
    {x:-12.0,z:-34},{x:-4.0,z:-46,sky:true},{x:-36.0,z:-46},{x:16.0,z:-98},{x:-42.0,z:-206},
    {x:32.0,z:-210},{x:20.0,z:-266},{x:-39.0,z:-454},{x:28.0,z:-494}
  ],
  signs:terrain.pilgrimPath.flatMap((p,i,path)=>p.marker?[{x:p.x+1.05,z:p.z,next:path[i+1]}]:[]),
  carvings:[{x:2.0,z:-418},{x:-2.5,z:-430},{x:-5.5,z:-440}],
  steles:[
    {x:10,z:-8,yaw:-.35,title:'雪脊铭文',note:'“高塔下之目封于寒冰。乘风柱登冰川断桥，唤醒东西两座引光棱镜汇聚高塔灯塔，寒冰方融；白昼可御风越隙，入夜则星桥自现。”'},
    {x:-18,z:-234,yaw:.45,title:'商道石碑',note:'“白昼风沙吞没星轨与回响。往西寻巨型星仪静待入夜，星环将映出古谱；再于星夜赴东侧音乐石阵奏响星谱，石门沙封自破，左臂显现。”'},
    {x:6,z:-432,yaw:-.28,title:'星纹刻石',note:'“先以左眼识三翼风脉，再以左臂拨转三座青铜风轮（每次 120°）汇聚祭坛；浅滩令第一层浮空星影与地面星纹重合启外盖，再登高台俯视重合第二层星纹，沙下之心自现。”'}
  ],
  block:(x,z,r,h=9)=>barriers.push({x,z,r,topY:terrain.height(x,z)+h}),
};
const names=['圣人的左眼','圣人的左臂','圣人的心脏'];
const pilgrimTracks=[];
const trackWaypoints=terrain.pilgrimPath;
for(let i=1;i<trackWaypoints.length;i++){
  const a=trackWaypoints[i-1],b=trackWaypoints[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  const steps=Math.ceil(length/1.25);
  for(let k=1;k<=steps;k++){
    const t=k/steps,side=pilgrimTracks.length%2?.17:-.17;
    pilgrimTracks.push({x:a.x+t*dx+side*dz/length,z:a.z+t*dz-side*dx/length,yaw:Math.atan2(-dx,-dz)});
  }
}
// Track indices increase along the walked route, including through its bends.

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const dialPrint=pilgrimTracks.reduce((best,p,i)=>distance(p,world.sundial)<distance(pilgrimTracks[best],world.sundial)?i:best,0);
let trailIndex=0,trailScanned=false,trailLitAt=null,dialReached=false,offTrailTime=0,recoveryPrint=null;
function trackingTrail(){return stage===1&&!located&&!dialReached;}
function updateTrail(dt){
  if(!trackingTrail())return;
  if(distance(player,world.sundial)<=2.9){dialReached=true;recoveryPrint=null;return;}
  let nearest=trailIndex,gap=distance(player,pilgrimTracks[nearest]);
  for(let i=trailIndex+1;i<=dialPrint;i++){
    const d=distance(player,pilgrimTracks[i]);
    if(d<gap-.15){gap=d;nearest=i;}
  }
  if(trailScanned&&trailLitAt===null&&clock-scanAt<3.5&&gap<10)trailLitAt=clock;
  if(gap<=6)trailIndex=nearest;
  if(gap<=3.3){
    recoveryPrint=null;offTrailTime=0;
  }else if(gap>=7){
    offTrailTime+=dt;
    if(offTrailTime>=1.4)recoveryPrint=pilgrimTracks[nearest];
  }else if(!recoveryPrint)offTrailTime=0;
  if(recoveryPrint)recoveryPrint=pilgrimTracks[nearest];
}
const player={},orbit={},anim={},keys=new Set(),foundSteles=new Set(),foundShards=new Set(),particles=[],footprints=[];
function resetAnim(){
  Object.assign(anim,{
    idleWeight:1,runBlend:0,sprintBlend:0,surfBlend:0,glideBlend:0,airBlend:0,
    turnBank:0,turnRate:0,slopePitch:0,landSquash:0,landVel:0,jumpStretch:0,jumpVel:0,
    breathPhase:0,torsoTwist:0,scarfPitch:-.20,scarfPitchVel:0,scarfRoll:0,scarfRollVel:0,
    updraftGlow:0
  });
}
const jumpSpeed=6.1,gravity=18.5;
const audio=window.TracesAudio?new window.TracesAudio():null;
let surfaces,finalShot,faceTarget=null,fauna=null;
let dragToLook=false;
let phase='menu',page='',stage=0,paused=false,clock=0,menuClock=0,last=0,simAccum=0,renderer,meshes,scanAt=-100,windAt=-100,boostAt=-100,rustleAt=-10,chimeAt=-10,tod=0,targetTod=0,echo=[0,0,0],echoDistance=Infinity,located=false,passed=false,finishAt=0,msgUntil=0,drag=null,ignoreUnlock=false,walking=0,step=0,ended=false,jumpCount=0,actionType='',actionUntil=-1;
let riftSeen=false,riftDistance=Infinity,lastBeat=-100,nextBeat=0,springAwake=false,desertDawnDone=false;
let treeLit=false,hasApple=false,hasFoxHat=false,treeFxAt=-100,treePeakDone=false,foxFxAt=-100,foxFxOrigin=null;
let rvChecked=false,rvCutUntil=-100,rvDropDone=false,bluePouchDropped=false,hasBluePowder=false,hasMiniRay=false,rayFxAt=-100,rayFxOrigin=null;
const miniRayPos={x:0,y:0,z:0,yaw:0};
let sarcOpen=false,sarcOpenAt=-100,maskTaken=false,maskAwakenAt=-100,maskShattered=false,hasUltimateSpeed=false;
let musicMode=false,musicReg=1,musicLayout=[];
const stoneHitAt=[-10,-10,-10,-10,-10,-10,-10],stoneHitReg=[1,1,1,1,1,1,1],musicKeyTimers={};
const musicSongs=[
  {
    id:'desertWind',title:'沙海晚风（默认曲目）',beat:.46,
    events:[
      [0,[[0,0],[4,1]]],[1,[[2,1]]],[2,[[4,1]]],[3,[[5,1]]],
      [4,[[0,2],[0,0]]],[5.5,[[5,1]]],[6,[[4,1]]],[7,[[2,1]]],
      [8,[[1,1],[1,0]]],[9,[[2,1]]],[10,[[4,1]]],[11,[[2,1]]],
      [12,[[0,1],[0,0]]],[14,[[4,1]]],[15,[[5,1]]],
      [16,[[0,2],[0,0]]],[17,[[1,2]]],[18,[[2,2]]],[19,[[1,2]]],
      [20,[[0,2],[5,0]]],[21,[[5,1]]],[22,[[4,1]]],[23,[[2,1]]],
      [24,[[1,1],[4,0]]],[25,[[4,1]]],[26,[[2,1]]],[27,[[1,1]]],
      [28,[[0,1],[0,0],[4,1],[0,2]]]
    ],endBeat:30.5
  },
  {
    id:'starScore',title:'星仪古谱（1 · 3 · 5 · 1̇）',lockedTitle:'🔒 星仪古谱（入夜后于西侧巨型星仪解读解锁）',beat:.46,
    events:[
      [0,[[0,1],[0,0]]],[1.2,[[2,1]]],[2.4,[[4,1]]],[3.6,[[0,2],[0,0]]],
      [5.0,[[4,1]]],[6.0,[[2,1]]],[7.0,[[0,2],[2,1],[4,1],[0,0]]]
    ],endBeat:9.2
  },
  {
    id:'xmas',title:'We Wish You a Merry Christmas',lockedTitle:'🔒 We Wish You a Merry Christmas（戴上小雪狐帽进入演奏解锁）',beat:.40,
    events:[
      [0,[[4,1]]],
      [1,[[0,2],[0,0]]],[2,[[0,2]]],[2.5,[[1,2]]],[3,[[0,2]]],[3.5,[[6,1]]],
      [4,[[5,1],[3,0]]],[5,[[5,1]]],[6,[[5,1]]],
      [7,[[1,2],[1,0]]],[8,[[1,2]]],[8.5,[[2,2]]],[9,[[1,2]]],[9.5,[[0,2]]],
      [10,[[6,1],[4,0]]],[11,[[4,1]]],[12,[[4,1]]],
      [13,[[2,2],[2,0]]],[14,[[2,2]]],[14.5,[[3,2]]],[15,[[2,2]]],[15.5,[[1,2]]],
      [16,[[0,2],[5,0]]],[17,[[5,1]]],[18,[[4,1]]],[18.5,[[4,1]]],
      [19,[[5,1],[3,0]]],[20,[[1,2],[4,0]]],[21,[[6,1]]],
      [22,[[0,2],[0,0],[2,1]]],[24,[[4,1]]],
      [25,[[0,2],[0,0]]],[26,[[0,2]]],[27,[[0,2]]],
      [28,[[6,1],[4,0]]],[30,[[6,1]]],
      [31,[[0,2],[3,0]]],[32,[[6,1]]],[33,[[5,1]]],
      [34,[[4,1],[4,0]]],[36,[[1,2]]],
      [37,[[2,2],[0,0]]],[38,[[1,2]]],[38.5,[[1,2]]],[39,[[0,2]]],[39.5,[[0,2]]],
      [40,[[4,2],[4,0]]],[41,[[4,1]]],[42,[[4,1]]],[42.5,[[4,1]]],
      [43,[[5,1],[3,0]]],[44,[[1,2],[4,0]]],[45,[[6,1]]],
      [46,[[0,2],[0,0],[2,1],[4,1]]]
    ],endBeat:49.5
  },
  {
    id:'breakingBad',title:'Breaking Bad Theme（绝命毒师原曲风）',lockedTitle:'🔒 Breaking Bad Theme（戈壁房车彩蛋解锁）',customTrack:'breakingBad',beat:.50,
    events:[
      [0.1,[[1,0],[5,0]]],[1.8,[[1,0]]],[2.5,[[3,1]]],[3.6,[[1,0]]],[4.4,[[5,1]]],[5.7,[[4,1]]],[6.9,[[3,1]]],[7.9,[[1,1],[1,0]]],
      [9.4,[[1,1],[1,0]]],[11.1,[[3,1]]],[12.3,[[1,1]]],[13.2,[[5,2]]],[14.8,[[4,2]]],[16.0,[[3,2]]],[17.1,[[1,1],[1,0]]]
    ],endBeat:20.6
  },
  {
    id:'awake',title:'Awake（阿姨压一压 · 柱之男主题曲）',lockedTitle:'🔒 Awake（沙漠路边砂岩古棺石鬼面解锁）',customTrack:'awake',beat:.33,
    events:[
      // Intro "A-YA-YA-YAY~~~" (C5 - C#5 - F5 - F5~~~)
      [0.0,[[0,2]]],[0.5,[[1,2]]],[1.0,[[3,2],[3,0]]],[1.6,[[3,2],[3,1],[3,0]]],
      // Bar 1 drop: F-F-F-D#-F-F#-G#-A-G#-F#-F-F
      [5.5,[[3,1],[3,0]]],[6.5,[[3,1]]],[7.0,[[2,1]]],[8.0,[[4,1]]],[9.0,[[5,1],[3,0]]],[10.5,[[3,1]]],[11.5,[[3,1],[3,0]]],
      // Bar 2: F-F-F-D#-F-F#-G#-A-G#-F#-F-D#
      [13.5,[[3,1],[3,0]]],[14.5,[[3,1]]],[15.0,[[2,1]]],[16.0,[[4,1]]],[17.0,[[5,1],[3,0]]],[18.5,[[3,1]]],[19.5,[[2,1],[2,0]]],
      // Bar 3: F-F-F-D#-F-F#-G#-A-G#-F#-F-F-F
      [21.5,[[3,1],[3,0]]],[22.5,[[3,1]]],[23.0,[[2,1]]],[24.0,[[4,1]]],[25.0,[[5,1],[3,0]]],[26.5,[[3,1]]],[27.5,[[3,1],[3,0]]],
      // Bar 4 Climax: F#-F#-G#-G#-A-A-C5-A-G#-F#-F!
      [29.5,[[3,2],[3,0]]],[30.5,[[4,2]]],[31.5,[[5,2],[5,0]]],[32.5,[[0,2],[0,0]]],[33.5,[[5,2]]],[34.5,[[4,2]]],[35.5,[[3,2],[3,1],[3,0]]]
    ],endBeat:38.5
  }
];
const unlockedSongs=new Set(['desertWind']);
let autoPlay=null;
const openedSluices=new Set(),sluiceOpenAt=[-10,-10,-10];
let finaleSluices=[],finaleCueStep=0;
const litPrisms=new Set();
let eyeUnsealedAt=-100;
let astrolabeRead=false,desertSealBroken=false,sealShattered=false,sealBeamAt=-100,sealStep=0;
const starSealTarget=[[0,1],[2,1],[4,1],[0,2]];
const wheelStep=[1,2,1],wheelTurns=[1,2,1],wheelAngle=[0,0,0];
let wheelSeen=false,sandStage=0,layer1OpenAt=-100,heartCutAt=-100,alignScore=0,highAlignScore=0;
function wheelsLockedCount(){return wheelStep.filter(s=>s===0).length;}
function allWheelsLocked(){return wheelsLockedCount()>=3;}
function wheelBaseYaw(wh){return Math.atan2(spiral.heart.x-wh.x,wh.z-spiral.heart.z);}
let marksSeen=0,marksAligned=false,sandOpenedAt=null;
const uncoverTime=1.1;
function exposedHeart(){return sandOpenedAt!==null&&clock-sandOpenedAt>=uncoverTime;}
function visibleRelic(){
  if(stage===3||(stage===1&&!located)||(stage===2&&!exposedHeart()))return null;
  return world.relics[stage];
}
function atPillarBank(){return distance(player,spiral.bank)<=8.5;}
function readAlignment(view){
  alignScore=stage===2&&passed&&allWheelsLocked()&&marksSeen===3&&sandStage===0?
    spiral.alignmentScore(world.pillarMarks,view,player,0,terrain.height):0;
  highAlignScore=stage===2&&passed&&sandStage===1?
    spiral.alignmentScore(world.pillarMarks,view,player,1,terrain.height):0;
  return sandStage===0?alignScore>=.95:sandStage===1?highAlignScore>=.95:false;
}
const riftReach=18,trackReach=1.9;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const valleyMid=z=>-2+16.0*Math.sin((z+360)*.0145)+5.0*Math.cos((z+75)*.009);
const region=()=>{
  const sc=terrain.snowCover?terrain.snowCover(player.x,player.z):(player.z>-130?1:0);
  const gc=terrain.gobiCover?terrain.gobiCover(player.x,player.z):(player.z<-360?1:0);
  if(sc>.62)return '雪地 · 冰川大盆地';
  if(sc>.18)return '苔原 · 经幡峡口';
  if(gc<.25)return '沙漠 · 星仪沙海';
  if(player.z>-392&&gc<.72)return '交界 · 风口一线天';
  return '戈壁 · 古渠大盆地';
};
const lookAngle=(from,to)=>Math.atan2(to.x-from.x,from.z-to.z);
const moduloAngle=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
function objectiveText(){
  if(ended)return '干渠复苏 · 泉眼苏醒';
  if(stage===0)return litPrisms.size<2?'雪谷 · 断桥聚光（'+litPrisms.size+' / 2）':'高塔 · 拾取左眼';
  if(stage===1){
    if(trackingTrail())return trailLitAt!==null?'沙海 · 循迹':'沙海 · 启目';
    if(located)return '石门 · 拾取左臂';
    if(!astrolabeRead)return tod<.72?'沙海 · 巨型星仪候夜':'沙海 · 星仪读谱';
    if(!desertSealBroken)return tod<.72?'沙海 · 候夜赴音乐石阵':'星夜 · 音乐石阵奏星谱';
    return '石门 · 拾取左臂';
  }
  if(stage===2){
    if(passed){
      if(exposedHeart())return '祭坛 · 拾取心脏';
      if(sandOpenedAt!==null)return '内环星瓣展开';
      if(!allWheelsLocked())return '戈壁 · 拨转三座风轮（'+wheelsLockedCount()+' / 3）';
      if(sandStage===1)return marksAligned?'高台 · 第二层星纹已合':'高台 · 俯视重合第二层星纹';
      if(marksAligned)return '浅滩 · 第一层星纹已合';
      return marksSeen===3?'浅滩 · 重合第一层星纹':'浅滩 · 左眼显出星纹';
    }
    return clock-windAt<calmDuration?'风口 · 穿壁':riftSeen?'风口 · 旋沙':'风口 · 辨隙';
  }
  return '戈壁 · 听心';
}
function compassTarget(){
  if(trackingTrail())return recoveryPrint;
  if(stage===3)return null;
  if(stage===0&&litPrisms.size<2&&world.snowPrisms){
    return world.snowPrisms.find((_,i)=>!litPrisms.has(i))||world.relics[0];
  }
  if(stage===1&&!located){
    if(!astrolabeRead)return world.astrolabe;
    if(!desertSealBroken)return tod<.72?world.astrolabe:world.musicStones;
    return world.relics[1];
  }
  if(stage===2&&!passed)return world.pass;
  if(stage===2&&sandOpenedAt===null){
    if(!allWheelsLocked()&&world.gobiWheels){
      const nextWh=world.gobiWheels.find((_,i)=>wheelStep[i]!==0);
      if(nextWh)return nextWh;
    }
    if(sandStage===1)return world.gobiOverlook;
    return marksSeen===3&&atPillarBank()?{x:world.pillarMarks[0].origin[0],z:world.pillarMarks[0].origin[2]}:spiral.bank;
  }
  return world.relics[stage];
}
function heartbeatStrength(){return clamp(1-distance(player,world.lastTrack)/58,0,1);}
function heartbeatPulse(){
  const age=clock-lastBeat;
  return Math.max(0,1-age/.15,1-Math.abs(age-.22)/.11)*(.4+.6*heartbeatStrength());
}
function beat(strength){
  lastBeat=clock;nextBeat=clock+1.34-.76*strength;
  audio?.heartbeat(strength);
}
function reset(){
  trailIndex=0;trailScanned=false;trailLitAt=null;dialReached=false;offTrailTime=0;recoveryPrint=null;
  const y=surfaces?footing(world.spawn.x,world.spawn.z,terrain.height(world.spawn.x,world.spawn.z)+.45):terrain.height(world.spawn.x,world.spawn.z);
  Object.assign(player,world.spawn,{yaw:-.19,y,vx:0,vz:0,vy:0,grounded:true,gliding:false,airTime:0,landTime:1,landImpact:1,jumpUntil:-1,leanForward:0,leanSide:0});
  Object.assign(orbit,{yaw:-.19,pitch:-.24,actualPitch:-.24,zoom:5.4,arm:5.4,followY:y,zoomOffset:0,liftOffset:0});
  resetAnim();
  document.body.classList.remove('finale');
  riftSeen=false;riftDistance=Infinity;marksSeen=0;marksAligned=false;sandOpenedAt=null;lastBeat=-100;nextBeat=0;springAwake=false;desertDawnDone=false;echo=[0,0,0];finalShot=null;
  treeLit=false;hasApple=false;hasFoxHat=false;treeFxAt=-100;treePeakDone=false;foxFxAt=-100;foxFxOrigin=null;
  rvChecked=false;rvCutUntil=-100;rvDropDone=false;bluePouchDropped=false;hasBluePowder=false;hasMiniRay=false;rayFxAt=-100;rayFxOrigin=null;
  sarcOpen=false;sarcOpenAt=-100;maskTaken=false;maskAwakenAt=-100;maskShattered=false;hasUltimateSpeed=false;
  audio?.stopCustomTrack();
  if($('rvCurtain'))$('rvCurtain').classList.remove('show');
  musicMode=false;musicReg=1;stoneHitAt.fill(-10);stoneHitReg.fill(1);
  unlockedSongs.clear();unlockedSongs.add('desertWind');autoPlay=null;
  openedSluices.clear();sluiceOpenAt.fill(-10);finaleSluices=[];finaleCueStep=0;
  litPrisms.clear();eyeUnsealedAt=-100;
  astrolabeRead=false;desertSealBroken=false;sealShattered=false;sealBeamAt=-100;sealStep=0;
  wheelSeen=false;sandStage=0;layer1OpenAt=-100;heartCutAt=-100;alignScore=0;highAlignScore=0;
  if(world.gobiWheels)world.gobiWheels.forEach((wh,i)=>{wheelStep[i]=wh.init;wheelTurns[i]=wh.init;wheelAngle[i]=wheelBaseYaw(wh)+wh.init*(Math.PI*2/3);});
  document.body.classList.remove('music-focus');
  if($('musicBar')){$('musicBar').hidden=true;$('musicBar').dataset.reg='1';}
  if($('musicExit'))$('musicExit').hidden=true;
  syncMusicSongs();
  stage=0;clock=0;simAccum=0;scanAt=windAt=boostAt=-100;rustleAt=-10;chimeAt=-10;faceTarget=null;tod=0;targetTod=0;echoDistance=Infinity;located=false;passed=false;ended=false;walking=step=finishAt=0;msgUntil=0;jumpCount=0;actionType='';actionUntil=-1;foundSteles.clear();foundShards.clear();particles.length=0;footprints.length=0;keys.clear();drag=null;$('notice').textContent='';$('prompt').hidden=true;
  fauna=wildlife?wildlife.createState(world,terrain):null;
}
function scene(next){phase=next;document.body.dataset.scene=next;$('menu').hidden=next!=='menu';$('play').hidden=next!=='play';}
function tell(message,duration=3){$('notice').textContent=message;msgUntil=clock+duration;}
function syncMute(){if($('mute'))$('mute').innerHTML=(audio?.muted?'静音':'声音')+' <kbd>V</kbd>';}
function toggleMute(){if(!audio)return;audio.ensure();audio.toggleMute();syncMute();}
function surfaceKind(x,z){
  if(surfaces&&Math.abs(footing(x,z)-terrain.height(x,z))>.14)return 'stone';
  const sc=terrain.snowCover?terrain.snowCover(x,z):(z>-64?1:0);
  const gc=terrain.gobiCover?terrain.gobiCover(x,z):(z<-190?1:0);
  if(sc>.45)return 'snow';
  if(gc>.48)return 'gobi';
  return 'sand';
}
const calmDuration=7, calmCooldown=10;
const wallFront=world.pass.z+4,wallBack=world.pass.z+2;
function riftOpening(){
  if(passed)return 1;
  const age=clock-windAt;
  return clamp(age/.30,0,1)*clamp((calmDuration-age)/.42,0,1);
}
function windStrengthAt(z){
  const age=clock-windAt;
  // Dust settles quickly at cast time, then returns during the last second.
  const settle=clamp(age/.30,0,1)*clamp((calmDuration-age)/1.15,0,1);
  return windZone(z)*(1-.955*settle);
}
function windGustAt(t){return .76+.24*Math.sin(t*2.2)+.14*Math.sin(t*5.3);}
const burstPresets={
    step:{n:1,spd:1.2,up:1.05,col:'ground',size:1.25,life:.34,alpha:.48,g:5.8},
    plume:{n:2,spd:.8,up:.65,col:'ground',size:2.1,life:.5,alpha:.29,g:.55},
    ring:{n:18,spd:3.8,up:.35,col:'ground',size:1.9,life:.52,alpha:.62,g:1.2},
    leaf:{n:3,spd:1.6,up:1.45,col:'leaf',size:1.4,life:.82,alpha:.78,g:2.6},
    ember:{n:1,spd:.45,up:1.55,col:[1.15,.55,.22],size:1.4,life:1.15,alpha:.88,g:-.35},
    flame:{n:2,spd:.22,up:1.95,col:[1.25,.62,.18],size:2.4,life:.42,alpha:.92,g:-1.4},
    smoke:{n:1,spd:.35,up:1.15,col:[.42,.40,.42],size:3.2,life:1.6,alpha:.28,g:-.45},
    firefly:{n:1,spd:.24,up:.16,col:[.78,1.15,.55],size:1.3,life:2.4,alpha:.65,g:-.03},
    jump:{n:20,spd:2.5,up:1.85,col:'ground',size:1.7,life:.60,alpha:.74,g:5.0},
    land:{n:26,spd:3.3,up:1.55,col:'ground',size:1.9,life:.68,alpha:.76,g:5.2},
    scan:{n:44,spd:5.2,up:1.3,col:[.64,1.24,1.08],size:2.45,life:1.08,alpha:.94,g:-.35},
    scanStar:{n:26,spd:3.8,up:4.0,col:[.88,1.32,1.18],size:1.8,life:1.45,alpha:.92,g:2.6},
    calm:{n:34,spd:4.6,up:.65,col:[1.15,.94,.62],size:2.25,life:.88,alpha:.85,g:-.25},
    windWave:{n:40,spd:7.4,up:.42,col:[1.12,.95,.62],size:2.55,life:.72,alpha:.78,g:.35},
    relic:{n:48,spd:3.3,up:3.6,col:[1.28,1.04,.58],size:2.7,life:1.35,alpha:1.,g:2.2},
    stele:{n:24,spd:1.9,up:2.2,col:[.82,1.12,1.06],size:2.05,life:1.0,alpha:.90,g:1.0},
    water:{n:6,spd:1.5,up:2.9,col:[.66,1.12,1.10],size:1.9,life:1.08,alpha:.90,g:4.1},
    fountain:{n:10,spd:2.0,up:4.8,col:[.76,1.24,1.20],size:2.2,life:1.5,alpha:.92,g:5.4},
    aura:{n:1,spd:.50,up:1.12,col:[1.16,1.00,.66],size:1.85,life:1.5,alpha:.78,g:-.18},
    beacon:{n:1,spd:.56,up:.80,col:[.76,1.14,1.08],size:1.75,life:1.4,alpha:.74,g:-.12}
};
const surfaceTints={
  ground:{snow:[.92,.96,.99],sand:[.88,.73,.48],gobi:[.74,.62,.54],stone:[.74,.62,.54]},
  leaf:{snow:[.90,.96,1],sand:[.68,.64,.36],gobi:[.56,.52,.38],stone:[.68,.64,.36]}
};
function spawnBurst(kind,x,y,z){
  const cfg=burstPresets[kind];
  if(!cfg)return;
  const tint=typeof cfg.col==='string'?surfaceTints[cfg.col][surfaceKind(x,z)]:cfg.col;
  const count=Math.min(cfg.n,renderer.maxParticles-particles.length);
  const wave=kind==='windWave';
  const rotation=wave?Math.random()*Math.PI*2:0;
  for(let i=0;i<count;i++){
    const angleFraction=wave?(i+Math.random()*.4)/count:Math.random();
    const a=rotation+angleFraction*Math.PI*2;
    const r=(wave ? .90+.10*Math.random() : .35+.65*Math.random())*cfg.spd;
    particles.push({x:x+(Math.random()-.5)*.28,y:y+Math.random()*.15,z:z+(Math.random()-.5)*.28,
      vx:Math.cos(a)*r,vy:cfg.up*(.45+.85*Math.random()),vz:Math.sin(a)*r,
      r:tint[0],g:tint[1],b:tint[2],size:cfg.size*(.8+.5*Math.random()),
      life:cfg.life*(.75+.45*Math.random()),age:0,alpha:cfg.alpha,grav:cfg.g});
  }
}
function updateParticles(dt,haze=0){
  const windPush=haze;
  const heavyDrag=Math.exp(-dt*1.35),lightDrag=Math.exp(-dt*1.9);
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.age+=dt;
    if(p.age>=p.life){particles[i]=particles[particles.length-1];particles.pop();continue;}
    const drag=p.grav>0?heavyDrag:lightDrag;
    p.vx=p.vx*drag+windPush*3.2*dt;
    p.vz=p.vz*drag+windPush*8.5*dt;
    p.vy-=p.grav*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    if(p.grav>0){
      const gy=terrain.height(p.x,p.z)+.025;
      if(p.y<gy&&p.vy<0){p.y=gy;p.vy=-p.vy*.32;p.vx*=.68;p.vz*=.68;}
    }
  }
  const fadeRate=1+haze*1.5;
  for(let i=footprints.length-1;i>=0;i--){
    footprints[i].age+=dt*fadeRate;
    if(footprints[i].age>=footprints[i].life)footprints.splice(i,1);
  }
}
function stampFootprint(side,depthScale=1){
  if(!surfaces)return;
  const sn=Math.sin(player.yaw),cs=Math.cos(player.yaw);
  const sideX=side*.145, fx=player.x+cs*sideX, fz=player.z+sn*sideX;
  const surf=surfaceKind(fx,fz);
  if(surf==='stone')return;
  const kind=surf==='snow'?0:surf==='sand'?1:2;
  const life=surf==='snow'?36:surf==='sand'?28:18;
  const depth=(surf==='snow'?.95:surf==='sand'?.88:.45)*depthScale;
  const fy=footing(fx,fz,player.y+.36);
  if(Math.abs(fy-player.y)>.32)return;
  const h=a=>footing(fx+cs*a[0]-sn*a[1],fz+sn*a[0]+cs*a[1],fy+.35)-fy;
  const bank=Math.atan2(h([.12,0])-h([-.12,0]),.24);
  const tilt=Math.atan2((h([0,-.18])-h([0,.18]))*Math.cos(bank),.36);
  footprints.push({x:fx,y:fy,z:fz,yaw:player.yaw,tilt,bank,kind,depth,life,age:0});
  if(footprints.length>128)footprints.shift();
}
function controlPointer(){if(dragToLook)return;try{const p=canvas.requestPointerLock?.();if(p?.catch)p.catch(()=>{});}catch{}}
function unlock(){if(document.pointerLockElement===canvas){ignoreUnlock=true;document.exitPointerLock();}}
function start(){if(panel.open)panel.close();if(journal?.open)journal.close();audio?.ensure();audio?.resetScore();reset();paused=false;page='';scene('play');controlPointer();syncMute();hud();tell('WASD 移动，Space 跳跃。沿雪脊前往观测塔（按 Tab 可随时翻阅探险日志）。',5.5);}
function button(label,fn,primary=false){const b=document.createElement('button');b.className=primary?'primary':'secondary';b.textContent=label;b.addEventListener('click',fn);$('sheetActions').append(b);}
const journal=$('journal');
let journalTab=0;
const journalSketches=[
  // The tower's spire and the separate western and eastern viaducts.
  ['M14 107 83 73 112 79 167 42 204 64 M253 79 296 47 331 64 365 53',
    'M5 132Q78 115 137 121T244 111Q303 93 377 104M24 135Q94 123 150 128M265 121Q321 108 360 111',
    'M194 122V68H226V119M190 69 210 34 230 69ZM210 34V21m-6 6h12m-16 91V81h21v36M205 98V86a5 5 0 0 1 10 0v12ZM184 122h53',
    'M48 113V95H131V121M48 101h83M55 114v-4q12-13 24 0v5m5 0v-5q11-13 22 0v6m5 0v-6q8-11 16 0v8M274 106V91h70v11m-70-5h70m-66 8q10-14 20-1m6 0q9-12 18-2m4 0q8-10 16-1',
    'M145 117l-7-1 7-8h-4l5-7 5 7h-4l6 8-7 1v6m105-17-8-1 7-8h-4l5-7 5 7h-3l7 8-9 1v10M171 45l-15 26m23-21-9 18m-18 4-8 14m41-32-4 9M303 51l-12 15m18-12-9 14M195 74h31m-26 32h26m-25 5h23m-20 5h17'],
  // The star dial above the dunes.
  ['M6 115Q84 82 135 114T271 112Q328 94 376 110M10 127Q94 97 153 124T304 122M241 132Q317 104 376 119',
    'M173 109l17-36 24 35M161 111h65m-73 5h82M190 74V19',
    'M227 52a37 37 0 1 1-74 0 37 37 0 0 1 74 0ZM217 52a27 27 0 1 1-54 0 27 27 0 0 1 54 0Z',
    'M141 52h98m-78 27 59-55m-54 0 53 54M179 53l11-11 11 11-11 9Zm-80-28v12m-6-6h12m185 6v15m-8-8h16m20 29v10m-5-5h10'],
  // The open altar and the wind wheels on the basin rim.
  ['M7 104 46 77 82 83 125 62 164 82m60 1 57-27 38 14 51-12M4 125Q105 101 149 112m93 1q70-22 132-11',
    'M128 119Q158 108 192 109t67 10l-14 12h-99Zm9 4h111M158 113l-31-26 32 4 20 19m26 0 20-19 32-4-31 26',
    'M192 109c-24-8-34-22-24-36s41-16 51 0c9 14-6 24-22 21-10-2-12-12-3-16 6-2 10 2 8 5m-10 25c27-5 37-21 27-33',
    'M62 108V75m12 0a12 12 0 1 1-24 0 12 12 0 0 1 24 0Zm-20-9 16 18M55 83l15-17m242 37V68m12 0a12 12 0 1 1-24 0 12 12 0 0 1 24 0Zm-20-9 16 18m-16 0 16-18'],
];
function drawJournalSketch(canvas,index){
  const pen=canvas.getContext('2d');
  if(!pen)return;
  pen.scale(2,2);
  pen.strokeStyle='#826041';
  pen.lineCap='round';
  pen.lineJoin='round';
  journalSketches[index].forEach((line,i)=>{
    pen.lineWidth=i<2?.65:1.05;
    pen.globalAlpha=i<2?.67:.91;
    pen.stroke(new Path2D(line));
  });
}
function jCard(title,stamp,stampCls,body,sub='',cardCls=''){
  return '<article class="j-card '+cardCls+'"><div class="j-card-top"><h4>'+title+'</h4><span class="j-stamp '+stampCls+'">'+stamp+'</span></div><p>'+body+'</p>'+(sub?'<p class="j-sub">'+sub+'</p>':'')+'</article>';
}
function renderJournal(tab=journalTab,animate=false){
  journalTab=clamp(tab,0,3);
  const left=$('jLeft'), right=$('jRight');
  if(!left||!right)return;
  if(animate){
    left.classList.remove('flip');right.classList.remove('flip');
    void left.offsetWidth;
    left.classList.add('flip');right.classList.add('flip');
  }
  const sluiceTotal=world.sluices?.length||3, shardTotal=world.shards?.length||0, steleTotal=world.steles?.length||0;
  if(journalTab===0){
    const notes=[
      ['雪岭观测塔','断桥上的两束光，最后都落在观测塔脚下。左眼已取回。'],
      ['沙海古石门','夜里的七音石阵回应了古谱。石门打开，左臂已取回。'],
      ['戈壁沉沙祭坛','三座风轮复位，两道螺旋相合。心脏已取回。'],
    ];
    const fieldNotes=[
      ['观测塔的冰封',litPrisms.size>=2?'两道光已汇向塔底。可以回观测塔察看了。':'冰封从塔底向上蔓延。断桥两端的棱镜，似乎正对着那里。',
        litPrisms.size>=2?'棱镜已全部点亮':'桥下有向上吹的风。已点亮棱镜 '+litPrisms.size+' / 2'],
      ['星仪与石阵',desertSealBroken?'石门已经打开。去门下看看。':
        astrolabeRead?'把星仪记下的旋律交给夜里的石阵，或许会得到回应。':'白昼的星仪只剩沉默。也许该在入夜后回来看一眼。',
        astrolabeRead?'古谱　中音 1 · 3 · 5 → 高音 1':''],
      ['风轮与螺旋',!passed?'风口的沙墙并不完整。左眼或许能看见那道裂隙。':
        !allWheelsLocked()?'三座风轮朝向各异。显出刻度，再看看它们如何指向祭坛。':
        sandStage===0?'先到浅滩岸边。两段刻线从某个角度看去也许能接成一笔。':
        sandStage===1?'石盖已开。换到南侧高台，往祭坛里看。':'祭坛深处的心脏已升起。',
        passed&&!allWheelsLocked()?'已归位风轮 '+wheelsLockedCount()+' / 3':''],
      ['最后的足迹',ended?'泉水已经从石缝里涌出。':'遗物齐聚后，心跳越来越响。顺着它去找最后一枚足迹。',''],
    ];
    const records=notes.slice(0,stage).map(([title,note])=>jCard(title,'已记下','done',note)).join('');
    const [title,note,detail]=fieldNotes[stage];
    const captions=['从雪脊远望','从雪脊远望','沙海星仪','戈壁祭坛'];
    left.innerHTML='<div class="j-head"><h3>三境行程</h3><small>旅途记录</small></div>'
      +'<figure class="j-sketch"><canvas width="760" height="284" aria-hidden="true"></canvas><figcaption>'+captions[stage]+'</figcaption></figure>'
      +(records?'<div class="j-list">'+records+'</div>':'<p class="j-intro">雪脊的尽头，有一座还亮着光的塔。</p>');
    right.innerHTML='<div class="j-head"><h3>此刻的线索</h3><small>'+region()+'</small></div>'
      +'<div class="j-list">'+jCard(title,'当前','now',note,detail,'now')+'</div>';
    drawJournalSketch(left.querySelector('canvas'),Math.max(0,stage-1));
  }else if(journalTab===1){
    const egg1Done=hasFoxHat, egg1Mid=treeLit||hasApple;
    const egg2Done=hasUltimateSpeed, egg2Mid=sarcOpen||maskTaken;
    const egg3Done=hasMiniRay, egg3Mid=rvChecked||bluePouchDropped||hasBluePowder;
    const eggCount=(egg1Done?1:0)+(egg2Done?1:0)+(egg3Done?1:0);
    left.innerHTML='<div class="j-head"><h3>三境奇遇</h3><small>已解锁 '+eggCount+' / 3</small></div>'
      +'<p class="j-intro">「主路之外，雪岭、沙海与荒原各自藏着一段不为人知的旧闻……」</p>'
      +'<div class="j-list">'
      +jCard('雪岭冷杉与雪狐',
        egg1Done?'已结缘':egg1Mid?'线索初现':'传闻未明',
        egg1Done?'egg':egg1Mid?'now':'clue',
        egg1Done?'点亮东崖冷杉并赠予平安果后，雪狐为你戴上了「小雪狐帽」，步入沙漠音乐石阵还会共鸣出节日旋律。':
        hasApple?'手中已握着一枚清甜平安果——林间徘徊的那只小白狐，或许正等着这份心意。':
        treeLit?'冷杉已于雪夜中亮起，留意树下或林间雪狐的动静。':
        '听说雪地东侧高崖上立着一株始终未燃的冷杉，而附近林间常有通人性的小白狐出没，偏爱枝头甜果……',
        egg1Done?'奖励：小雪狐帽（常驻佩戴）+ 隐藏曲目':'线索区域：雪地东侧高地与松林',
        egg1Done?'done':egg1Mid?'now':'clue')
      +jCard('沙海砂岩古棺',
        egg2Done?'已觉醒':egg2Mid?'异象已启':'传闻未明',
        egg2Done?'egg':egg2Mid?'now':'clue',
        egg2Done?'戴上镶嵌艾哲红石的石鬼面并经受红光洗礼后，面具碎裂，你获得了常驻「究极生物疾行」与专属战歌。':
        maskTaken?'炽烈红光正在涌动，石鬼面的力量即将彻底苏醒……':
        sarcOpen?'砂岩棺盖已被推开，里面静卧着一具镶嵌红石的古老石面，敢不敢试着戴上它？':
        '行商曾言，踏入沙漠后沿主路南行，路旁半埋着一具古老砂岩棺椁，缝隙间偶尔渗出奇异红芒……',
        egg2Done?'奖励：常驻极速奔跑 + 隐藏曲目《Awake》':'线索区域：沙漠主路旁',
        egg2Done?'done':egg2Mid?'now':'clue')
      +jCard('戈壁荒野房车',
        egg3Done?'已相伴':egg3Mid?'蓝光微现':'传闻未明',
        egg3Done?'egg':egg3Mid?'now':'clue',
        egg3Done?'将房车门前寻得的蓝色晶体粉末赠予俯冲而来的沙鳐后，一只「迷你沙鳐」从此常伴右肩，并解锁专属主题曲。':
        hasBluePowder?'怀里的蓝色粉末正散出奇特辉光，似乎连高空盘旋的沙鳐都被吸引着压低了身姿……':
        bluePouchDropped?'房车车门前落下了一袋泛着幽蓝微光的粉末，不妨靠近拾起看看。':
        '戈壁最东侧的荒原边缘，孤零零停着一辆格格不入的旧房车；传闻天空巡游的沙鳐极易被奇异蓝光吸引……',
        egg3Done?'奖励：迷你沙鳐伴飞 + 隐藏曲目':'线索区域：戈壁极东边缘',
        egg3Done?'done':egg3Mid?'now':'clue')
      +'</div>';
    const songCards=musicSongs.map(s=>{
      const ok=unlockedSongs.has(s.id);
      const hint=s.id==='starScore'?'入夜后仰望沙漠西侧巨型星仪，或许能读出古人留下的乐谱。':
        s.id==='xmas'?'戴着雪地里结缘的小礼帽步入石阵，兴许会听见冬日共鸣。':
        s.id==='breakingBad'?'完成戈壁荒原边缘那辆旧房车的奇遇后，风会带来新的旋律。':
        s.id==='awake'?'唤醒沙漠路旁砂岩古棺里的红石假面，即可铭记那段震撼回响。':'步入沙漠音乐石阵即可随时聆听。';
      return jCard(ok?s.title:'？？？（未收录曲目）',ok?'已收录':'待寻觅',ok?'done':'clue',ok?'可于沙漠东侧音乐石阵选择自动演奏。':hint,'',ok?'done':'clue');
    }).join('');
    right.innerHTML='<div class="j-head"><h3>石阵曲谱</h3><small>已收录 '+unlockedSongs.size+' / '+musicSongs.length+'</small></div>'
      +'<p class="j-intro">「沙漠东侧七座共鸣石柱，能记住旅人在三境中听见的每一段回响。」</p>'
      +'<div class="j-list">'+songCards+'</div>';
  }else if(journalTab===2){
    const sluiceHints=[
      '沿雪岭西侧干涸古渠细寻，半埋雪间的青铜水闸正待转动。',
      '沙海西侧残渠旁立着一座风化青铜闸门，顺着古渠石槽便能寻见。',
      '戈壁西侧岩壁古渠尽头藏着最后一座水闸，启之可引清流贯通三境。'
    ];
    const sluiceCards=(world.sluices||[]).map((s,i)=>{
      const ok=openedSluices.has(i);
      return jCard(s.label,ok?'已开启':'未开启',ok?'done':'clue',
        ok?'青铜闸轮已转开，古渠符文亮起，清泉正蓄势待发。':(sluiceHints[i]||'留意干涸古渠沿线的青铜闸轮。'),
        '',ok?'done':'clue');
    }).join('');
    left.innerHTML='<div class="j-head"><h3>古渠与星光</h3><small>水闸 '+openedSluices.size+' / '+sluiceTotal+'</small></div>'
      +'<p class="j-intro">「三境地下原有古渠相连，若将沿途水闸尽数启开，终章泉眼必将繁花盛放。」</p>'
      +'<div class="j-list">'+sluiceCards
      +jCard('星光碎片收录',foundShards.size+' / '+shardTotal,foundShards.size>=shardTotal?'done':'now',
        '散落于雪岭、高桥、沙丘与戈壁高处的微光碎片，每拾一枚都能让左眼显迹多留片刻。',
        '当前左眼显迹持续时间：'+trailDuration().toFixed(1)+' 秒',foundShards.size>=shardTotal?'done':'')
      +'</div>';
    const steleCards=(world.steles||[]).map((st,i)=>{
      const ok=foundSteles.has(i);
      return jCard(ok?st.title:'未读铭文石碑 #'+(i+1),ok?'已抄录':'未查阅',ok?'done':'clue',
        ok?st.note:'旅途沿线尚有一座风化石碑静待拂尘查阅。','',ok?'done':'clue');
    }).join('');
    right.innerHTML='<div class="j-head"><h3>铭文抄录</h3><small>'+foundSteles.size+' / '+steleTotal+' 处</small></div>'
      +'<p class="j-intro">「古人刻在石碑上的只言片语，皆已随手抄录于此。」</p>'
      +'<div class="j-list">'+steleCards+'</div>';
  }else{
    const badges=[
      [stage>=1,'圣人的左眼','按 Q 显出隐形足迹、沙墙裂隙与祭坛星纹。','沉眠于雪岭观测塔冰封之下。'],
      [stage>=2,'圣人的左臂','按 F 旋开沙漠风墙、拨转戈壁风轮并展开古坛。','藏于沙海古石门青铜音印之后。'],
      [stage>=3,'圣人的心脏','以心跳与胸口微光指引干涸泉眼的最后足迹。','封存于戈壁双层沉沙祭坛深处。'],
      [hasFoxHat,'小雪狐帽','雪狐赠予的暖绒礼帽，在石阵会共鸣冬日旋律。','或许雪岭东崖的冷杉与白狐知道答案。'],
      [hasMiniRay,'迷你沙鳐','流光伴飞伙伴，滑翔时会洒下星蓝光尾。','传闻与戈壁东缘的奇异蓝光有关。'],
      [hasUltimateSpeed,'究极生物疾行','经红石石鬼面觉醒，常驻疾风般的奔跑速度。','传闻源自沙漠路旁那具渗出红芒的古棺。']
    ];
    left.innerHTML='<div class="j-head"><h3>旅人徽记</h3><small>已得 '+badges.filter(b=>b[0]).length+' / '+badges.length+'</small></div>'
      +'<p class="j-intro">「每一份遗物与奇遇，都在手记里留下了独特的印记。」</p>'
      +'<div class="j-badges">'+badges.map(([got,name,desc,hint])=>
        '<div class="j-badge '+(got?'got':'locked')+'"><b>'+(got?'✦ '+name:'◇ ？？？')+'</b><span>'+(got?desc:hint)+'</span></div>'
      ).join('')+'</div>';
    right.innerHTML='<div class="j-head"><h3>随行速查</h3><small>按键与贴士</small></div>'
      +'<p class="j-intro">「风沙起时不必慌张，随时按 Tab 翻开这本手记即可歇脚。」</p>'
      +'<div class="j-list">'
      +jCard('行路与御风','移动','now','W A S D 移动，按住 Shift 奔跑；Space 跳跃，高空下落按住 Space 御风滑翔，踩中上升风柱可高跃。')
      +jCard('交互与昼夜','探索','now','靠近遗物、石碑、水闸或奇遇物件按 E 交互；在篝火、日晷、星仪旁按 T 切换白昼与黑夜。')
      +jCard('遗物与石阵','能力','now','按 Q 启用左眼显迹，按 F 施展左臂回旋；在沙漠音乐石阵按 1–7 弹奏、Z / X / C 切音区。')
      +jCard('手记与声音','系统','now','按 Tab 翻开或合上探险日志（A / D 或方向键翻折）；按 V 静音开关，按 Esc 暂停。')
      +'</div>';
  }
  document.querySelectorAll('.j-tab').forEach(b=>{
    const on=Number(b.dataset.jtab)===journalTab;
    b.classList.toggle('active',on);
    if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  left.scrollTop=0;right.scrollTop=0;
  left.parentElement.scrollTop=0;
  if($('jPageNo'))$('jPageNo').textContent=(journalTab+1)+' / 4';
  if($('jPrev'))$('jPrev').disabled=journalTab<=0;
  if($('jNext'))$('jNext').disabled=journalTab>=3;
}
function openJournal(tab=journalTab){
  if(ended||page==='error'||!journal)return;
  if(panel.open){panel.close();page='';}
  audio?.setAmbient(0,false);
  audio?.pageTurn('open');
  paused=phase==='play';keys.clear();player.jumpUntil=-1;drag=null;unlock();page='journal';
  renderJournal(tab,false);
  if(!journal.open)journal.showModal();
}
function closeJournal(resume=true){
  if(!journal?.open)return;
  audio?.pageTurn('close');
  journal.close();page='';paused=false;last=performance.now();
  if(resume&&phase==='play'&&!ended)controlPointer();
}
function switchJournalTab(idx){
  const next=clamp(idx,0,3);
  if(next===journalTab)return;
  audio?.pageTurn('flip');
  renderJournal(next,true);
}
function hidePanel(resume=true){if(journal?.open){closeJournal(resume);return;}if(!panel.open)return;panel.close();page='';paused=false;last=performance.now();if(resume&&phase==='play'&&!ended)controlPointer();}
function showPanel(type){
  if(ended&&type!=='end')return;
  if(journal?.open){journal.close();page='';}
  audio?.setAmbient(0,false);
  paused=phase==='play';keys.clear();player.jumpUntil=-1;drag=null;unlock();page=type;
  $('sheetActions').replaceChildren();$('sheetBody').replaceChildren();$('close').hidden=type==='end'||type==='error';
  const config={help:['操作说明','探索操作'],pause:['探索暂停',region()],end:['勘探完成','泉眼苏醒'],error:['图形初始化','无法进入场景']};
  $('sheetLabel').textContent=config[type][0];$('sheetTitle').textContent=config[type][1];
  if(type==='help'){
    $('sheetBody').innerHTML='<dl><dt>W A S D</dt><dd>按镜头朝向移动旅人，按住 Shift 奔跑</dd><dt>Space</dt><dd>跳跃；高空下落时按住 Space 展开御风滑翔，踩中上升风柱可随时触发超级风跃</dd><dt>鼠标 / 方向键</dt><dd>绕旅人转动镜头。鼠标未锁定时按住左键拖动</dd><dt>滚轮</dt><dd>向上拉近，向下拉远</dd><dt>罗盘</dt><dd>文字显示镜头朝向与时段，金色标记指向下一目标，集齐遗体后改循心跳与胸口的光</dd><dt>E / T</dt><dd>拾取遗体、辨认足迹、查看石碑、点亮圣诞树/进入音乐石阵，或于篝火、日晷、星仪切换昼夜</dd><dt>1–7 / Z X C</dt><dd>在沙漠音乐石阵自由弹奏七个音符（Do–Si），Z / X / C 切换低音、中音、高音三挡</dd><dt>Q / F</dt><dd>用左眼显出足迹、裂隙与星纹，再用左臂旋开风沙或拨转古轮</dd><dt>Tab</dt><dd>随时翻开/合上探险日志，查看三境流程、奇遇线索、水闸与石碑抄录</dd><dt>V / Esc</dt><dd>静音开关 / 暂停探索</dd></dl>';
    button(phase==='menu'?'返回':'继续探索',()=>hidePanel(),true);
    const modeLabel=()=>dragToLook?'鼠标模式 · 左键拖拽':'鼠标模式 · 锁定指针';
    button(modeLabel(),e=>{dragToLook=!dragToLook;e.currentTarget.textContent=modeLabel();});
  }else if(type==='pause'){
    $('sheetBody').textContent='已找到 '+stage+' / 3 件圣人遗体，开启古渠水闸 '+openedSluices.size+' / '+(world.sluices?.length||3)+' 座，查阅铭文 '+foundSteles.size+' / '+world.steles.length+' 处，收集星光碎片 '+foundShards.size+' / '+world.shards.length+' 枚。';button('继续探索',()=>hidePanel(),true);button('探险日志',()=>openJournal());button('操作说明',()=>showPanel('help'));
  }else if(type==='end'){
    const mins=Math.floor(finishAt/60), secs=Math.round(finishAt%60).toString().padStart(2,'0');
    const sc=finaleSluices.length;
    const sluiceNames=finaleSluices.map(i=>world.sluices?.[i]?.label).filter(Boolean).join('、');
    const sluiceNote=sc>=3?'三境古渠全面贯通，泉水奔涌、绿洲繁花盛开。':sc>0?'古渠水闸引来清泉倒灌，泉畔生出新绿与花簇。':'泉水从干裂的石缝间涌出。';
    $('sheetBody').innerHTML='<p>你认出了圣人留下的最后一枚足迹。胸口的心脏应声一跳，'+sluiceNote+'</p><dl><dt>探索耗时</dt><dd>'+mins+' 分 '+secs+' 秒</dd><dt>途中跳跃</dt><dd>'+jumpCount+' 次</dd><dt>古渠水闸</dt><dd>'+sc+' / '+(world.sluices?.length||3)+' 座'+(sluiceNames?'（'+sluiceNames+'）':'')+'</dd><dt>铭文石碑</dt><dd>'+foundSteles.size+' / '+world.steles.length+' 处</dd><dt>星光碎片</dt><dd>'+foundShards.size+' / '+world.shards.length+' 枚</dd></dl>';
    button('重新探索',start,true);button('回到标题',()=>{hidePanel(false);reset();scene('menu');});
  }
  if(!panel.open)panel.showModal();
}
function windZone(z){return clamp((z+388)/16,0,1)*clamp((-z-338)/16,0,1);}
function trailDuration(){return 3.5+foundShards.size*.3;}
function walkBounds(z){
  const narrow=clamp((-z-338)/16,0,1)*clamp((z+388)/16,0,1);
  const axis=valleyMid(z);
  const dynamicW=terrain.corridorWidth?terrain.corridorWidth(z)+14:74;
  return {mid:axis+(world.pass.x-axis)*narrow,width:dynamicW*(1-narrow)+6.2*narrow};
}
let desertWarnAt=-10;
function move(dx,dz){
  let z=clamp(player.z+dz,-542,46);
  const desertBlock=stage<1?-128:-Infinity;
  if(z<desertBlock){
    z=desertBlock;
    if(clock-desertWarnAt>2.8){desertWarnAt=clock;tell('前方沙海风沙遮天蔽日，盲目前进只会迷失方向！先登上断桥点亮高塔、取回「圣人的左眼」再南下。',3.8);}
  }
  const opening=riftOpening(),gapWidth=4.4*opening-.36;
  const windLimit=!passed&&Math.abs(player.x+dx-world.pass.x)>gapWidth?Math.min(player.z,wallFront):-Infinity;
  if(z<windLimit){z=windLimit;if($('notice').textContent===''||clock>=msgUntil)tell(stage<2?'风沙挡住了路。先去石门找回圣人的左臂。':riftSeen?'裂隙就在眼前，按 F 旋开沙墙。':'按 Q 用左眼辨认沙墙裂隙。',2);}
  const bounds=walkBounds(z);
  let x=clamp(player.x+dx,bounds.mid-bounds.width,bounds.mid+bounds.width);
  for(const b of barriers){
    if(player.y>=b.topY-.16)continue;
    const ax=x-b.x,az=z-b.z,dist=Math.hypot(ax,az),safe=b.r+.28;
    if(dist<safe){const k=(safe-dist)/(dist||1);x+=ax*k;z+=az*k;}
  }
  z=Math.max(z,windLimit,desertBlock);
  x=clamp(x,bounds.mid-bounds.width,bounds.mid+bounds.width);
  // Slide along solid scenery, including the rock faces outside the marked trail.
  const canStep=(tx,tz)=>{
    const ax=tx-player.x,az=tz-player.z,length=Math.hypot(ax,az);
    if(length<.0001)return true;
    const ray=(h)=>surfaces.cast(player.x,player.y+h,player.z,ax/length,0,az/length,length+.22)>=length+.22;
    return ray(player.grounded?.46:.10)&&ray(1.10);
  };
  if(canStep(x,z)){player.x=x;player.z=z;}
  else {if(canStep(x,player.z))player.x=x;if(canStep(player.x,z))player.z=z;}
  if(player.z<=wallBack&&stage===2&&!passed&&opening>0){
    passed=true;
    tell('前方的浅滩上立着两根石柱。靠近后，用左眼察看它们的刻痕。',5);
  }
}
function ability(key){
  if(phase!=='play'||paused||ended)return;
  if(key==='KeyQ'){
    if(stage<1){tell('在观测塔拾取圣人的左眼后可显迹。');return;}
    if(clock-scanAt<4)return;
    scanAt=clock;echo=[player.x,terrain.height(player.x,player.z)+.3,player.z];
    echoDistance=stage===1?distance(player,world.relics[1]):Infinity;
    const reach=distance(player,world.pass);
    riftDistance=stage===2&&!passed&&reach<=riftReach?reach:Infinity;
    actionType='scan';actionUntil=clock+.55;
    audio?.scan();spawnBurst('scan',player.x,player.y+1.05,player.z);spawnBurst('scanStar',player.x,player.y+1.25,player.z);
    if(stage===2&&passed&&sandOpenedAt===null){
      if(!allWheelsLocked()){
        wheelSeen=true;
        tell('左眼显出了三座青铜风轮的目标刻度与风脉！靠近风轮按 F 每次旋转 120°，全部对准中央祭坛（当前 '+wheelsLockedCount()+' / 3）。',5.5);
      }else if(sandStage===1){
        tell('第二层内环星纹与高空星影已显现！沿 15 级石阶登上北侧 4.5m 高台俯视重合后按 F 展开内盖。',5.5);
      }else{
        tell(marksSeen===3?'在祭坛北侧浅滩走动，令浮空星影与地面第一层星纹重合后按 F。':distance(player,spiral.bank)>20?'沿地面风脉靠近中央星纹祭坛前的浅滩。':'扫描波会照亮祭坛的第一层地面星纹与浮空星影。');
      }
    }else if(stage===1){
      if(trackingTrail()){trailScanned=true;updateTrail(0);}
      tell(player.z>-63?'塔东的脚印通向经幡。':'风沙间露出了成行的旧脚印。');
    }
  }else{
    if(stage<2){tell('在石门拾取圣人的左臂后可旋开风沙。');return;}
    if(passed){
      // Priority 1: Rotate nearby 120-degree Gobi Bronze Wind-Wheel with Left Arm F (always positive +120 deg turn)!
      const wh=nearGobiWheel();
      if(wh&&stage===2&&sandOpenedAt===null){
        actionType='calm';actionUntil=clock+.45;
        faceTarget={x:wh.w.x,z:wh.w.z,until:clock+.45};
        if(wheelStep[wh.i]===0){
          audio?.chime();
          tell('「'+wh.w.label+'」已锁定对准中央双柱（'+wheelsLockedCount()+' / 3）。',2.8);
          return;
        }
        wheelStep[wh.i]=(wheelStep[wh.i]+1)%3;
        wheelTurns[wh.i]++;
        const locked=wheelStep[wh.i]===0, cnt=wheelsLockedCount();
        audio?.wheelSpin(locked,cnt);
        const wy=terrain.height(wh.w.x,wh.w.z)+2.1;
        spawnBurst(locked?'scanStar':'calm',wh.w.x,wy,wh.w.z);
        if(locked&&cnt>=3){
          audio?.reveal();
          const h=spiral.heart, hy=terrain.height(h.x,h.z);
          spawnBurst('windWave',h.x,hy+.4,h.z);spawnBurst('scanStar',h.x,hy+2.0,h.z);
          tell('三座回旋风轮全部锁定 (3 / 3)！三道风脉汇聚双柱，前往浅滩按 Q 显出刻痕！',6);
        }else if(locked){
          tell('「'+wh.w.label+'」旋转 120° 咔哒锁定，风脉直连双柱（'+cnt+' / 3）！',4);
        }else{
          tell('左臂拨动「'+wh.w.label+'」旋转 120°（再按 F 继续对准青色刻度）。',2.6);
        }
        hud();return;
      }
      if(stage!==2||sandOpenedAt!==null)return;
      if(!allWheelsLocked()){
        tell('双柱仍被风沙锁住：先按 Q 显出三座青铜风轮目标刻度，靠近按 F 旋转 120° 对准双柱（'+wheelsLockedCount()+' / 3）。',5);
        return;
      }
      const curView=orbitView(travelerPose(clock),0);
      if(sandStage===0){
        if(marksSeen!==3){tell('先到祭坛前浅滩，按 Q 用左眼显出第一层地面星纹与浮空星影。');return;}
        if(!readAlignment(curView)){tell('在浅滩调整位置与镜头，令低空星影与地面第一层星纹重叠（当前重合度 '+Math.round(alignScore*100)+'%）。',3.2);return;}
        sandStage=1;layer1OpenAt=clock;marksAligned=false;actionType='calm';actionUntil=clock+.55;
        const h=spiral.heart,y=terrain.height(h.x,h.z);
        audio?.calm();audio?.reveal();
        spawnBurst('windWave',h.x,y+.35,h.z);spawnBurst('scanStar',h.x,y+.85,h.z);
        tell('第一层外盖石瓣向外滑开，露出下沉的第二层八芒星纹！沿东侧石阶登上 4.5m 高台俯视重合高空星影！',6.5);
        hud();return;
      }
      if(sandStage===1){
        if(!readAlignment(curView)){
          const ov=world.gobiOverlook;
          const onOv=distance(player,ov)<=4.6&&player.y>=terrain.height(ov.x,ov.z)+ov.h-1.0;
          tell(onOv?'在高台上微调位置与俯视视角，令高空星影落入下沉内环星纹（当前重合度 '+Math.round(highAlignScore*100)+'%）。':'沿东侧 15 级石阶登上北侧 4.5m 高台，俯视祭坛重合第二层星纹！',4);
          return;
        }
        sandStage=2;sandOpenedAt=clock;heartCutAt=clock;marksAligned=false;actionType='calm';actionUntil=clock+.6;
        const h=spiral.heart,y=terrain.height(h.x,h.z);
        audio?.calm();audio?.reveal();
        spawnBurst('windWave',h.x,y+.35,h.z);spawnBurst('scanStar',h.x,y+1.2,h.z);
        tell('第二层星纹完美合龙！内环石瓣向四方展开，「圣人的心脏」自祭坛深处升起！',6);
        hud();return;
      }
      return;
    }
    if(distance(player,world.pass)>riftReach){
      if(clock-boostAt<4)return;
      boostAt=clock;actionType='calm';actionUntil=clock+.55;
      player.grounded=false;player.vy=Math.max(player.vy,jumpSpeed*1.65);player.airTime=0;
      audio?.calm();spawnBurst('windWave',player.x,player.y+.35,player.z);spawnBurst('calm',player.x,player.y+.8,player.z);
      tell('左臂回旋托起一阵疾风！',2.4);return;
    }
    if(!riftSeen){tell('先按 Q，用左眼辨认沙墙裂隙。');return;}
    if(clock-windAt<calmCooldown)return;
    windAt=clock;actionType='calm';actionUntil=clock+.55;
    audio?.calm();spawnBurst('calm',player.x,player.y+.95,player.z);spawnBurst('windWave',player.x,player.y+.5,player.z);
    tell('沙墙已经分开，沿裂隙穿过峡谷！');
  }
}
function nearTimeAnchor(){
  const cf=world.campfire, sd=world.sundial, as=world.astrolabe;
  if(cf&&distance(player,cf)<=3.1)return {label:'篝火',obj:cf};
  if(sd&&distance(player,sd)<=3.1)return {label:'古老日晷',obj:sd};
  if(as&&distance(player,as)<=8.0)return {label:'巨型星仪',obj:as};
  return null;
}
function unlockAstrolabeScore(){
  if(astrolabeRead)return;
  astrolabeRead=true;
  unlockedSongs.add('starScore');
  syncMusicSongs('starScore');
  audio?.reveal();
  // Gently preview the 4-note star motif (Do4 - Mi4 - Sol4 - Do5) in the desert night air
  [[0,1,120],[2,1,460],[4,1,800],[0,2,1140]].forEach(([n,r,ms])=>setTimeout(()=>{if(phase==='play'&&!ended)audio?.playStoneNote(n,r);},ms));
  const as=world.astrolabe, ay=terrain.height(as.x,as.z);
  spawnBurst('scanStar',as.x,ay+5.5,as.z);
  tell('巨型星仪在夜空中映出古谱，星光连向东侧音乐石阵！已收录《星仪古谱》（1·3·5·1̇），星夜赴石阵亲手弹奏或自动演奏即可震碎石门封印。',7);
  hud();
}
function breakDesertSeal(){
  if(desertSealBroken)return;
  desertSealBroken=true;
  sealShattered=false;
  sealBeamAt=clock;
  sealStep=starSealTarget.length;
  stopAutoPlay();
  if(musicMode)setMusicMode(false);
  for(let k=0;k<7;k++)stoneHitAt[k]=clock;
  audio?.relic(1);audio?.chime();
  tell('星夜古音共鸣！星金声波划破夜空飞向南方沙漠石门……',4.5);
  hud();
}
function syncSealHint(){
  const el=$('musicSealHint');
  if(!el)return;
  if(!astrolabeRead||desertSealBroken||stage!==1){el.hidden=true;return;}
  el.hidden=false;
  const night=tod>=.72;
  el.classList.toggle('day',!night);
  if(!night){
    el.textContent='☀ 白昼风沙阻断共鸣 · 请先于巨型星仪或日晷切换至黑夜，再奏响《星仪古谱》';
  }else{
    const dots=[0,1,2,3].map(i=>i<sealStep?'●':'○').join(' ');
    el.textContent='✦ 星仪古谱（中音 1·3·5 → 高音 1̇）：'+dots+'　（可亲手弹奏，或直接点下方「▶ 自动演奏」）';
  }
}
function toggleTimeOfDay(){
  const anchor=nearTimeAnchor();
  if(!anchor){tell('需靠近篝火、古老日晷或巨型星仪才能切换时间。');return;}
  faceTarget={x:anchor.obj.x,z:anchor.obj.z,until:clock+.45};
  actionType='pick';actionUntil=clock+.45;
  // If already at Night at the Astrolabe and score hasn't been read yet, read it without leaving Night!
  if(anchor.obj===world.astrolabe&&tod>=.72&&!astrolabeRead){
    unlockAstrolabeScore();
    return;
  }
  const nextStep=(Math.round(targetTod*2)+1)%3;
  targetTod=nextStep*0.5;
  audio?.timeShift(targetTod>.7);
  if(anchor.obj===world.astrolabe&&nextStep===2&&!astrolabeRead){
    unlockAstrolabeScore();
  }else{
    tell(nextStep===1?'黄昏将至，长影斜照沙海，星仪缓缓转动。':nextStep===2?'夜幕降临：风沙平息，冰川断桥星桥凝结，西侧巨型星仪亮起星光。':'晨光破晓：天色放晴，视野开阔，风柱化作暖金热风。',4.5);
  }
  hud();
}
function nearFox(){
  if(!fauna?.foxes)return null;
  let best=null,bestDist=3.6;
  for(const f of fauna.foxes){const d=distance(player,f);if(d<=bestDist){bestDist=d;best=f;}}
  return best;
}
function nearChristmasTree(){
  return world.christmasTree&&distance(player,world.christmasTree)<=4.8?world.christmasTree:null;
}
function rvDoorPos(){
  if(!world.rv)return null;
  const {x,z,yaw=-.58}=world.rv, sn=Math.sin(yaw), cs=Math.cos(yaw);
  return {x:x-2.35*cs-.75*sn, z:z+2.35*sn-.75*cs};
}
function nearRV(){
  const d=rvDoorPos();
  return d&&distance(player,d)<=4.2?d:null;
}
function nearBluePouch(){
  if(!bluePouchDropped)return null;
  const d=rvDoorPos();
  return d&&distance(player,d)<=2.9?d:null;
}
function nearRay(){
  if(!fauna?.rays)return null;
  let best=null, bestDist=4.6;
  for(const r of fauna.rays){
    const d=distance(player,r);
    if(d<=bestDist&&Math.abs(r.y-(player.y+1.4))<=3.2){bestDist=d;best=r;}
  }
  return best;
}
function nearSarcophagus(){
  return world.sarcophagus&&distance(player,world.sarcophagus)<=3.6?world.sarcophagus:null;
}
function nearMusicStones(){
  return world.musicStones&&distance(player,world.musicStones)<=9.8?world.musicStones:null;
}
function nearSluice(){
  if(!world.sluices)return null;
  let best=null,bestDist=3.9;
  world.sluices.forEach((s,i)=>{const d=distance(player,s);if(d<=bestDist){bestDist=d;best={s,i};}});
  return best;
}
function nearSnowPrism(){
  if(!world.snowPrisms)return null;
  const deckY=terrain.height(-4,-46)+10.5;
  if(Math.abs(player.y-deckY)>3.2)return null;
  let best=null,bestDist=3.6;
  world.snowPrisms.forEach((p,i)=>{const d=distance(player,p);if(d<=bestDist){bestDist=d;best={p,i};}});
  return best;
}
function nearGobiWheel(){
  if(!world.gobiWheels)return null;
  let best=null,bestDist=4.2;
  world.gobiWheels.forEach((w,i)=>{const d=distance(player,w);if(d<=bestDist){bestDist=d;best={w,i};}});
  return best;
}
function setMusicReg(reg,silent=false){
  musicReg=clamp(reg|0,0,2);
  const bar=$('musicBar');
  if(bar){
    bar.dataset.reg=String(musicReg);
    bar.querySelectorAll('.m-reg').forEach(btn=>btn.classList.toggle('active',Number(btn.dataset.reg)===musicReg));
  }
  if(!silent){
    const labels=['低音挡 (C3–B3)','中音挡 (C4–B4)','高音挡 (C5–B5)'];
    tell('音乐石阵切换至：'+labels[musicReg],1.8);
  }
}
function syncMusicSongs(selectId=null){
  const sel=$('musicSong'), btn=$('musicAutoBtn');
  if(sel){
    const prev=selectId||sel.value||'desertWind';
    sel.replaceChildren();
    for(const song of musicSongs){
      const unlocked=unlockedSongs.has(song.id);
      const opt=document.createElement('option');
      opt.value=song.id;
      opt.textContent=unlocked?song.title:(song.lockedTitle||('🔒 '+song.title));
      opt.disabled=!unlocked;
      sel.append(opt);
    }
    sel.value=unlockedSongs.has(prev)?prev:'desertWind';
  }
  if(btn){
    const on=!!autoPlay;
    btn.classList.toggle('playing',on);
    btn.textContent=on?'■ 停止演奏':'▶ 自动演奏';
  }
}
function stopAutoPlay(){
  audio?.stopCustomTrack();
  if(!autoPlay)return;
  autoPlay=null;
  syncMusicSongs();
}
function startAutoPlay(songId){
  const id=songId||$('musicSong')?.value||'desertWind';
  const song=musicSongs.find(s=>s.id===id);
  if(!song||!unlockedSongs.has(song.id)){
    tell('该曲目尚未解锁。',3.5);
    return;
  }
  if(!musicMode)setMusicMode(true);
  audio?.stopCustomTrack();
  if(song.customTrack==='awake')audio?.playAwakenTheme(false);
  else if(song.customTrack==='breakingBad')audio?.playBreakingBadTheme();
  autoPlay={song,startAt:clock+.08,cursor:0};
  syncMusicSongs(song.id);
  if(song.id==='starScore'&&!desertSealBroken&&tod<.72){
    tell('已自动演奏《星仪古谱》，但白昼风沙吞没了回响——请切至黑夜后再奏即可震碎石门封印。',5);
  }else{
    tell('石阵开始自动演奏：《'+song.title+'》',3.5);
  }
}
function updateAutoPlay(){
  if(!autoPlay)return;
  if(!musicMode||!nearMusicStones()||paused||ended){stopAutoPlay();return;}
  const {song,startAt}=autoPlay;
  const elapsed=clock-startAt;
  while(autoPlay.cursor<song.events.length&&elapsed>=song.events[autoPlay.cursor][0]*song.beat){
    const notes=song.events[autoPlay.cursor][1];
    const leadReg=notes.reduce((m,n)=>Math.max(m,n[1]),0);
    if(leadReg!==musicReg)setMusicReg(leadReg,true);
    const silentAudio=!!song.customTrack;
    for(const [noteIdx,reg] of notes)playMusicNote(noteIdx,reg,true,silentAudio);
    if(song.id==='starScore'&&autoPlay.cursor<4&&!desertSealBroken&&tod>=.72){
      sealStep=autoPlay.cursor+1;
      syncSealHint();
      if(sealStep>=starSealTarget.length){breakDesertSeal();return;}
    }
    if(!autoPlay)return;
    autoPlay.cursor++;
  }
  if(elapsed>=song.endBeat*song.beat){
    const finished=song.title, finishedId=song.id;
    stopAutoPlay();
    if(finishedId==='starScore'&&!desertSealBroken&&tod>=.72){
      breakDesertSeal();
    }else{
      tell('《'+finished+'》演奏完毕。',2.6);
    }
  }
}
function setMusicMode(on){
  musicMode=!!on;
  document.body.classList.toggle('music-focus',musicMode);
  if($('musicExit'))$('musicExit').hidden=!musicMode;
  if(musicMode){
    unlock();
    keys.clear();
    if(hasFoxHat&&!unlockedSongs.has('xmas')){
      unlockedSongs.add('xmas');
      syncMusicSongs('xmas');
      audio?.chime();
      spawnBurst('scanStar',player.x,player.y+2.2,player.z);
      tell('「小雪狐帽」与石阵产生共鸣，解锁自动演奏曲目：《We Wish You a Merry Christmas》！',6);
    }else{
      syncMusicSongs(astrolabeRead&&!desertSealBroken?'starScore':null);
      tell(astrolabeRead&&!desertSealBroken&&tod>=.72?'星仪古谱已就绪！按 1·3·5·1̇ 亲手弹奏，或直接点击「▶ 自动演奏」震碎沙漠石门封印。':'进入沙漠音乐石阵演奏模式：1–7 自由弹奏，Z/X/C 切音区，或点「自动演奏」聆听已解锁曲目。',4.8);
    }
    syncSealHint();
  }else{
    stopAutoPlay();
    if(phase==='play'&&!paused&&!ended)controlPointer();
  }
  hud();
}
function playMusicNote(idx,reg=musicReg,fromAuto=false,silentAudio=false){
  if(idx<0||idx>6)return;
  if(!silentAudio)audio?.playStoneNote(idx,reg);
  stoneHitAt[idx]=clock;
  stoneHitReg[idx]=reg;
  // Track manual 4-note Star Score (Mid 1 -> Mid 3 -> Mid 5 -> High 1) during Night to break the Desert Gate seal!
  if(!fromAuto&&astrolabeRead&&!desertSealBroken&&tod>=.72){
    const [wantNote,wantReg]=starSealTarget[sealStep];
    if(idx===wantNote&&reg===wantReg){
      sealStep++;
      syncSealHint();
      if(sealStep>=starSealTarget.length){
        breakDesertSeal();
      }
    }else if(idx===starSealTarget[0][0]&&reg===starSealTarget[0][1]){
      sealStep=1;
      syncSealHint();
    }else{
      sealStep=0;
      syncSealHint();
    }
  }
  const s=musicLayout[idx];
  if(s){
    faceTarget={x:s.x,z:s.z,until:clock+.45};
    actionType='pick';actionUntil=clock+.25;
    const sy=terrain.height(s.x,s.z);
    const regCols=[[1.18,.78,.36],[.46,1.15,1.02],[.72,1.02,1.25]];
    const col=regCols[reg]||regCols[1];
    // Vertical glowing note fountain from stone crown
    for(let k=0;k<18&&particles.length<renderer.maxParticles;k++){
      const a=k/18*Math.PI*2, spd=.7+Math.random()*1.6;
      particles.push({x:s.x+Math.cos(a)*.25,y:sy+s.h+.75,z:s.z+Math.sin(a)*.25,
        vx:Math.cos(a)*spd,vy:2.4+reg*.85+Math.random()*1.8,vz:Math.sin(a)*spd,
        r:col[0],g:col[1],b:col[2],size:1.9+Math.random()*.8,life:1.05+Math.random()*.45,age:0,alpha:.96,grav:1.5});
    }
    // Expanding ground acoustic ripple around the stone base
    for(let k=0;k<14&&particles.length<renderer.maxParticles;k++){
      const a=k/14*Math.PI*2;
      particles.push({x:s.x+Math.cos(a)*.85,y:sy+.24,z:s.z+Math.sin(a)*.85,
        vx:Math.cos(a)*3.4,vy:.32,vz:Math.sin(a)*3.4,
        r:col[0],g:col[1],b:col[2],size:1.75,life:.72,age:0,alpha:.88,grav:.35});
    }
  }
  const btn=document.querySelector('#musicBar .m-key[data-note="'+idx+'"]');
  if(btn){
    btn.classList.add('hit');
    clearTimeout(musicKeyTimers[idx]);
    musicKeyTimers[idx]=setTimeout(()=>btn.classList.remove('hit'),260);
  }
}
function nearPoi(){
  if(!world.pois)return null;
  let best=null,bestDist=3.1;
  world.pois.forEach((p,i)=>{const d=distance(player,p);if(d<=bestDist){bestDist=d;best={p,i};}});
  return best;
}
function nearStele(){
  let best=null,bestDist=2.8;
  world.steles.forEach((s,i)=>{const d=distance(player,s);if(d<=bestDist){bestDist=d;best={s,i};}});
  return best;
}
function finishTrail(){
  ended=true;finishAt=clock;finaleSluices=[...openedSluices].sort((a,b)=>a-b);finaleCueStep=0;keys.clear();player.jumpUntil=-1;unlock();beat(1);
  const turn=moduloAngle(-.42-orbit.yaw);
  finalShot={yaw:orbit.yaw,pitch:orbit.actualPitch,zoom:orbit.arm,
    turn};
  document.body.classList.add('finale');
  tell('足迹在这里停下。石缝深处，传来一声回响。',5);
  hud();
}
function collect(){
  if(phase!=='play'||paused||ended)return;
  if(stage===3&&distance(player,world.lastTrack)<=trackReach){finishTrail();return;}
  const relic=world.relics[stage];
  if(relic&&distance(player,relic)<=2.9){
    if(stage===0&&litPrisms.size<2){
      audio?.chime();
      tell('寒冰封住了圣人的左眼！乘上升风柱登上北侧冰川断桥，点亮东西两座引光棱镜（当前 '+litPrisms.size+' / 2）汇聚至高塔灯塔。',5.5);
      return;
    }
    if(stage===1&&!located){
      tell(!astrolabeRead?'沙漠石门被古音封锁！先前往西侧「沉沙巨型星仪」切至黑夜解读古谱。':tod<.72?'白昼风沙吞没了回响。前往星仪或日晷切至黑夜，再于东侧音乐石阵奏响《星仪古谱》。':'前往东侧「沙漠音乐石阵」亲手弹奏或自动演奏《星仪古谱》即可破除石门封印！',5.5);
      return;
    }
    if(stage===2&&!exposedHeart()){tell(!passed?'风沙挡住了去路。':sandOpenedAt!==null?'沙层正在裂开。':'心脏仍埋在沙下。回到浅滩，用左眼察看双柱。');return;}
    faceTarget={x:relic.x,z:relic.z,until:clock+.45};
    stage++;
    actionType='pick';actionUntil=clock+.45;
    if(stage<3)audio?.relic(stage);
    spawnBurst('relic',relic.x,terrain.height(relic.x,relic.z)+.85,relic.z);
    if(stage===1)tell('获得圣人的左眼。向塔前东侧的空地按 Q，寻找第一行脚印。',5);
    if(stage===2)tell('获得圣人的左臂。在风口用 Q 找到裂隙，再按 F 旋开沙墙。',5);
    if(stage===3){
      beat(heartbeatStrength());
      tell('心脏在胸口跳动。朝心跳渐快、胸口微光渐亮的方向走。',6);
    }
    hud();
    return;
  }
  if(hasApple){
    const fox=nearFox();
    if(fox){
      hasApple=false;hasFoxHat=true;fox.happyUntil=clock+4.0;
      foxFxAt=clock;foxFxOrigin=[fox.x,fox.y+.55,fox.z];
      faceTarget={x:fox.x,z:fox.z,until:clock+.55};
      actionType='pick';actionUntil=clock+.55;
      audio?.relic(1);audio?.chime();
      // Warm pink-gold spiral burst around the joyful fox + crown burst above traveler's head!
      for(let i=0;i<36&&particles.length<renderer.maxParticles;i++){
        const a=i/36*Math.PI*2, spd=1.6+Math.random()*2.4;
        const rose=i%2===0;
        particles.push({x:fox.x,y:fox.y+.45,z:fox.z,vx:Math.cos(a)*spd,vy:2.2+Math.random()*2.2,vz:Math.sin(a)*spd,
          r:rose?1.15:1.15,g:rose?.68:.96,b:rose?.82:.52,size:2.1+Math.random()*.9,life:1.25+Math.random()*.4,age:0,alpha:.95,grav:2.2});
      }
      for(let i=0;i<24&&particles.length<renderer.maxParticles;i++){
        const a=i/24*Math.PI*2;
        particles.push({x:player.x+Math.cos(a)*.35,y:player.y+2.25,z:player.z+Math.sin(a)*.35,
          vx:Math.cos(a)*2.2,vy:1.1+Math.random()*.9,vz:Math.sin(a)*2.2,
          r:.72,g:1.15,b:1.05,size:1.9,life:1.1,age:0,alpha:.95,grav:1.1});
      }
      tell('雪狐开心地收下了平安果，伴随星光为你戴上了一顶「小雪狐帽」！',5.5);
      hud();return;
    }
  }
  if(hasBluePowder){
    const ray=nearRay();
    if(ray){
      hasBluePowder=false;hasMiniRay=true;rayFxAt=clock;rayFxOrigin=[ray.x,ray.y,ray.z];
      Object.assign(miniRayPos,{x:ray.x,y:ray.y,z:ray.z,yaw:player.yaw});
      unlockedSongs.add('breakingBad');
      syncMusicSongs();
      faceTarget={x:ray.x,z:ray.z,until:clock+.55};
      actionType='pick';actionUntil=clock+.55;
      audio?.relic(1);audio?.chime();
      for(let i=0;i<42&&particles.length<renderer.maxParticles;i++){
        const a=i/42*Math.PI*2, spd=1.8+Math.random()*2.8, blue=i%3!==0;
        particles.push({x:ray.x,y:ray.y,z:ray.z,vx:Math.cos(a)*spd,vy:1.6+Math.random()*2.4,vz:Math.sin(a)*spd,
          r:blue?.32:1.18,g:blue?.92:.96,b:blue?1.25:.48,size:2.1+Math.random()*.9,life:1.3+Math.random()*.4,age:0,alpha:.96,grav:1.4});
      }
      tell('沙鳐欣喜地收下了蓝色粉末，化出一只「迷你沙鳐」常驻伴飞！并解锁沙漠音乐石阵新曲目：《Breaking Bad Theme》！',6.5);
      hud();return;
    }
  }
  const pouch=nearBluePouch();
  if(pouch){
    bluePouchDropped=false;hasBluePowder=true;
    faceTarget={x:pouch.x,z:pouch.z,until:clock+.45};
    actionType='pick';actionUntil=clock+.45;
    audio?.relic(1);
    const py=terrain.height(pouch.x,pouch.z);
    for(let i=0;i<24&&particles.length<renderer.maxParticles;i++){
      const a=i/24*Math.PI*2;
      particles.push({x:pouch.x,y:py+.35,z:pouch.z,vx:Math.cos(a)*2.2,vy:1.8+Math.random()*1.4,vz:Math.sin(a)*2.2,
        r:.32,g:.92,b:1.25,size:1.9,life:1.0,age:0,alpha:.95,grav:1.8});
    }
    tell('拾取了「蓝色晶体粉末」！高空的沙鳐被奇特蓝光吸引，正盘旋俯冲靠近……',5.5);
    hud();return;
  }
  const rv=nearRV();
  if(rv){
    faceTarget={x:world.rv.x,z:world.rv.z,until:clock+.55};
    actionType='pick';actionUntil=clock+.55;
    if(!rvChecked){
      rvChecked=true;rvDropDone=false;rvCutUntil=clock+3.0;
      keys.clear();
      audio?.chime();
      if($('rvCurtain'))$('rvCurtain').classList.add('show');
    }else if(hasMiniRay){
      audio?.chime();
      tell('复古房车静静停在戈壁边缘，肩旁的迷你沙鳐跟着晃了晃光翼。',4);
    }else{
      tell('房车里空无一人，只剩下沙漠热风穿过车厢的回响。',3.5);
    }
    hud();return;
  }
  const sarc=nearSarcophagus();
  if(sarc){
    faceTarget={x:sarc.x,z:sarc.z,until:clock+.55};
    actionType='pick';actionUntil=clock+.55;
    const sy=terrain.height(sarc.x,sarc.z);
    if(!sarcOpen){
      sarcOpen=true;sarcOpenAt=clock;
      audio?.sluiceOpen(1);
      spawnBurst('windWave',sarc.x,sy+.95,sarc.z);
      tell('沉重的砂岩棺盖被推开，里面静卧着一具镶嵌「艾哲红石」的古老石鬼面！再按 E 戴在脸上。',5.5);
    }else if(!maskTaken){
      maskTaken=true;maskAwakenAt=clock;maskShattered=false;
      audio?.playAwakenTheme(true);
      for(let i=0;i<36&&particles.length<renderer.maxParticles;i++){
        const a=i/36*Math.PI*2;
        particles.push({x:player.x+Math.cos(a)*.5,y:player.y+1.65,z:player.z+Math.sin(a)*.5,
          vx:Math.cos(a)*2.6,vy:1.6+Math.random()*1.8,vz:Math.sin(a)*2.6,
          r:1.25,g:i%2?.24:.88,b:i%2?.36:.38,size:2.2,life:1.25,age:0,alpha:.98,grav:.8});
      }
      tell('石鬼面与艾哲红石在脸上迸发炽烈红光——「阿姨压一压」！！',4.2);
    }else{
      tell('古老的砂岩棺椁已经空了，体内的「究极生物」之力仍在奔涌。',3.5);
    }
    hud();return;
  }
  const tree=nearChristmasTree();
  if(tree){
    faceTarget={x:tree.x,z:tree.z,until:clock+.55};
    actionType='pick';actionUntil=clock+.5;
    audio?.relic(1);audio?.chime();
    const ty=terrain.height(tree.x,tree.z);
    if(!treeLit){
      treeLit=true;treeFxAt=clock;treePeakDone=false;
      // Expanding golden ground ripple at tree base
      for(let i=0;i<32&&particles.length<renderer.maxParticles;i++){
        const a=i/32*Math.PI*2;
        particles.push({x:tree.x+Math.cos(a)*1.6,y:ty+.25,z:tree.z+Math.sin(a)*1.6,
          vx:Math.cos(a)*5.5,vy:.55,vz:Math.sin(a)*5.5,
          r:1.15,g:.92,b:.48,size:2.2,life:.95,age:0,alpha:.92,grav:.4});
      }
    }else{
      spawnBurst('scanStar',tree.x,ty+5.9,tree.z);
    }
    if(!hasApple&&!hasFoxHat){
      hasApple=true;
      tell('星光沿树冠盘旋升腾，圣诞树点亮了！获得一颗「平安果」，似乎能吸引附近的雪狐。',5.5);
    }else if(hasApple){
      tell('圣诞树的彩灯在雪地里闪闪发光。手里正拿着平安果，去找雪狐吧！',4);
    }else{
      tell('圣诞树的彩灯温暖地亮着，头顶的小雪狐也跟着摇了摇尾巴。',4);
    }
    hud();return;
  }
  if(nearMusicStones()){setMusicMode(!musicMode);return;}
  const pr=nearSnowPrism();
  if(pr){
    const deckY=terrain.height(-4,-46)+10.5;
    faceTarget={x:pr.p.x,z:pr.p.z,until:clock+.55};
    actionType='pick';actionUntil=clock+.55;
    if(!litPrisms.has(pr.i)){
      litPrisms.add(pr.i);
      audio?.relic(1);audio?.chime();
      for(let k=0;k<30&&particles.length<renderer.maxParticles;k++){
        const a=k/30*Math.PI*2, spd=1.6+Math.random()*2.4;
        particles.push({x:pr.p.x,y:deckY+1.56,z:pr.p.z,vx:Math.cos(a)*spd,vy:1.8+Math.random()*2.2,vz:Math.sin(a)*spd,
          r:k%2?1.18:.58,g:k%2?.95:1.15,b:k%2?.48:1.12,size:2.1,life:1.15,age:0,alpha:.96,grav:1.6});
      }
      if(litPrisms.size>=2){
        eyeUnsealedAt=clock;
        audio?.reveal();
        const r0=world.relics[0], ry=terrain.height(r0.x,r0.z), ty=terrain.height(r0.x,r0.z-4.4);
        // Ice-shatter & golden awakening burst at tower beacon and Left Eye plinth!
        for(let k=0;k<46&&particles.length<renderer.maxParticles;k++){
          const a=k/46*Math.PI*2, spd=2.0+Math.random()*3.4, ice=k%2===0;
          particles.push({x:r0.x,y:ry+.85,z:r0.z,vx:Math.cos(a)*spd,vy:2.6+Math.random()*3.2,vz:Math.sin(a)*spd,
            r:ice?.72:1.2,g:ice?1.08:.96,b:ice?1.2:.48,size:2.3,life:1.45,age:0,alpha:.96,grav:3.2});
        }
        for(let k=0;k<30&&particles.length<renderer.maxParticles;k++){
          const a=k/30*Math.PI*2, spd=2.2+Math.random()*2.8;
          particles.push({x:r0.x,y:ty+14.55,z:r0.z-4.4,vx:Math.cos(a)*spd,vy:1.4+Math.random()*2.2,vz:Math.sin(a)*spd,
            r:1.2,g:.96,b:.48,size:2.4,life:1.35,age:0,alpha:.96,grav:.8});
        }
        tell('双桥光束汇聚高塔灯塔，塔底寒冰应声碎裂！纵身御风滑翔回高塔下拾取「圣人的左眼」吧！',6.5);
      }else{
        tell('已唤醒「'+pr.p.label+'」(1 / 2)！光束已射向高塔灯塔——白昼御风滑翔或夜晚踏星桥前往对岸点亮另一座棱镜。',5.8);
      }
    }else{
      audio?.chime();
      tell('「'+pr.p.label+'」正将光束源源不断投向 16 米高塔灯塔 ('+litPrisms.size+' / 2)。',3.5);
    }
    hud();return;
  }
  const sl=nearSluice();
  if(sl){
    const s=sl.s, sy=terrain.height(s.x,s.z), yaw=s.yaw||0, sn=Math.sin(yaw), cs=Math.cos(yaw);
    faceTarget={x:s.x,z:s.z,until:clock+.65};
    actionType='pick';actionUntil=clock+.65;
    if(!openedSluices.has(sl.i)){
      openedSluices.add(sl.i);
      sluiceOpenAt[sl.i]=clock;
      audio?.sluiceOpen(openedSluices.size);
      // Rushing turquoise-gold spillway mist & ascending rune sparks!
      for(let k=0;k<36&&particles.length<renderer.maxParticles;k++){
        const a=k/36*Math.PI*2, out=k%2===0;
        const px=s.x+sn*(out?1.2:0)+(Math.random()-.5)*.8, pz=s.z+cs*(out?1.2:0)+(Math.random()-.5)*.8;
        particles.push({x:px,y:sy+(out?.55:1.6+Math.random()*1.6),z:pz,
          vx:out?(sn*3.8+(Math.random()-.5)*1.8):Math.cos(a)*1.8,
          vy:out?(1.4+Math.random()*1.6):(2.4+Math.random()*2.0),
          vz:out?(cs*3.8+(Math.random()-.5)*1.8):Math.sin(a)*1.8,
          r:out?.48:1.15,g:out?1.12:.95,b:out?1.08:.52,size:2.1+Math.random()*.8,life:1.15+Math.random()*.45,age:0,alpha:.95,grav:out?2.8:1.2});
      }
      if(openedSluices.size>=world.sluices.length){
        tell('三境古水渠水闸已全部开启 (3 / 3)！干涸千年的古渠脉络已贯通，终局泉眼将迎来盛大复涌！',6);
      }else{
        tell('已开启「'+s.label+'」('+openedSluices.size+' / '+world.sluices.length+') · 古水渠青铜符文亮起，远方泉脉隐隐回响。',5.2);
      }
    }else{
      audio?.splash();
      spawnBurst('water',s.x+sn*1.4,sy+.45,s.z+cs*1.4);
      tell('「'+s.label+'」已开启 ('+openedSluices.size+' / '+world.sluices.length+')，青铜符文正沿古水渠流淌微光。',3.5);
    }
    hud();return;
  }
  const hit=nearStele();
  if(hit){
    foundSteles.add(hit.i);
    faceTarget={x:hit.s.x,z:hit.s.z,until:clock+.45};
    actionType='pick';actionUntil=clock+.40;
    audio?.stele();
    spawnBurst('stele',hit.s.x,terrain.height(hit.s.x,hit.s.z)+1.0,hit.s.z);
    tell(hit.s.title+'：'+hit.s.note,5.5);
    hud();
    return;
  }
  if(nearTimeAnchor()){toggleTimeOfDay();return;}
  const poi=nearPoi();
  if(poi){
    faceTarget={x:poi.p.x,z:poi.p.z,until:clock+.45};
    actionType='pick';actionUntil=clock+.40;
    audio?.chime();
    spawnBurst('stele',poi.p.x,terrain.height(poi.p.x,poi.p.z)+.9,poi.p.z);
    tell(poi.p.title+'：'+poi.p.note,5);
    hud();
  }
}
function hud(){
  const todLabel=tod>=.72?'夜晚':tod>=.28?'黄昏':'白昼';
  $('region').textContent=region()+' · '+todLabel;$('objective').textContent=objectiveText();$('count').textContent=stage+' / 3';
  const target=stage===1?world.relics[1]:visibleRelic(),bearing=compassTarget(),delta=bearing?moduloAngle(lookAngle(player,bearing)-orbit.yaw):0;
  $('needle').hidden=!bearing;
  const dirs=['北','东北','东','东南','南','西南','西','西北'];$('direction').textContent=dirs[(Math.round(orbit.yaw/(Math.PI/4))%8+8)%8];$('needle').style.left=(50+clamp(delta/1.5,-1,1)*46)+'%';$('needle').textContent=Math.abs(delta)>1.5?(delta<0?'◀':'▶'):'◆';
  const abilityLabel=(key,label,age,on,cooldown)=>'<kbd>'+key+'</kbd>'+label+' · '+(age<on?'生效中':age<cooldown?Math.ceil(cooldown-age)+' 秒':'就绪');
  $('lens').innerHTML=stage>=1?abilityLabel('Q','左眼显迹',clock-scanAt,3.5,4):'';$('wind').innerHTML=stage===2&&!passed?abilityLabel('F','左臂回旋',clock-windAt,calmDuration,calmCooldown):'';
  if(stage===2&&passed&&sandOpenedAt===null){
    if(!allWheelsLocked())$('wind').innerHTML='<kbd>F</kbd> 拨转风轮 120°（'+wheelsLockedCount()+' / 3）';
    else if(sandStage===0&&marksSeen===3)$('wind').innerHTML=marksAligned?'<kbd>F</kbd> 展开第一层石盖':'左臂 · 第一层星纹重合（'+Math.round(alignScore*100)+'%）';
    else if(sandStage===1)$('wind').innerHTML=marksAligned?'<kbd>F</kbd> 展开第二层升起心脏':'左臂 · 第二层星纹重合（'+Math.round(highAlignScore*100)+'%）';
  }
  const nearTrack=stage===3&&!ended&&distance(player,world.lastTrack)<=trackReach;
  const nearRelic=!!target&&!ended&&distance(player,target)<=2.9;
  const nearGiftFox=!ended&&hasApple?nearFox():null;
  const nearFeedRay=!ended&&hasBluePowder&&!nearGiftFox?nearRay():null;
  const nearPouch=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay?nearBluePouch():null;
  const nearRvDoor=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch?nearRV():null;
  const nearSarc=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor?nearSarcophagus():null;
  const nearTree=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor&&!nearSarc?nearChristmasTree():null;
  const nearMusic=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor&&!nearSarc&&!nearTree?nearMusicStones():null;
  const nearPr=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor&&!nearSarc&&!nearTree&&!nearMusic?nearSnowPrism():null;
  const nearWh=!ended&&stage===2&&passed&&sandOpenedAt===null&&!nearRelic?nearGobiWheel():null;
  const nearSl=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor&&!nearSarc&&!nearTree&&!nearMusic&&!nearPr&&!nearWh?nearSluice():null;
  const sealCutActive=(desertSealBroken&&clock-sealBeamAt>=0&&clock-sealBeamAt<3.9)||(sandOpenedAt!==null&&clock-heartCutAt>=0&&clock-heartCutAt<3.6)||(clock<rvCutUntil);
  if(musicMode&&!nearMusic)setMusicMode(false);
  if($('musicBar')){$('musicBar').hidden=!nearMusic||ended||phase!=='play'||sealCutActive;if(nearMusic&&!sealCutActive)syncSealHint();}
  const stele=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor&&!nearSarc&&!nearTree&&!nearMusic&&!nearPr&&!nearWh&&!nearSl?nearStele():null;
  const timeAnchor=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor&&!nearSarc&&!nearTree&&!nearMusic&&!nearPr&&!nearWh&&!nearSl&&!stele?nearTimeAnchor():null;
  const poi=!ended&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor&&!nearSarc&&!nearTree&&!nearMusic&&!nearPr&&!nearWh&&!nearSl&&!stele&&!timeAnchor?nearPoi():null;
  $('prompt').hidden=sealCutActive||(!nearTrack&&!nearRelic&&!nearGiftFox&&!nearFeedRay&&!nearPouch&&!nearRvDoor&&!nearSarc&&!nearTree&&!(nearMusic&&!musicMode)&&!nearPr&&!nearWh&&!nearSl&&!stele&&!timeAnchor&&!poi);
  if(nearTrack)$('prompt').innerHTML='<kbd>E</kbd> 辨认最后的足迹';
  else if(nearGiftFox)$('prompt').innerHTML='<kbd>E</kbd> 将平安果送给雪狐';
  else if(nearFeedRay)$('prompt').innerHTML='<kbd>E</kbd> 对沙鳐使用蓝色晶体粉末';
  else if(nearPouch)$('prompt').innerHTML='<kbd>E</kbd> 拾取房车门前的蓝色晶体粉末';
  else if(nearRvDoor)$('prompt').innerHTML=rvChecked?'<kbd>E</kbd> 察看戈壁复古房车':'<kbd>E</kbd> 打开房车车门查看';
  else if(nearSarc)$('prompt').innerHTML=!sarcOpen?'<kbd>E</kbd> 推开古老砂岩棺盖':!maskTaken?'<kbd>E</kbd> 戴上镶嵌艾哲红石的石鬼面':'<kbd>E</kbd> 察看空砂岩古棺';
  else if(nearTree)$('prompt').innerHTML=treeLit?(hasApple?'<kbd>E</kbd> 欣赏发光圣诞树':'<kbd>E</kbd> 触摸圣诞树'):'<kbd>E</kbd> 点亮圣诞树并领取平安果';
  else if(nearMusic&&!musicMode)$('prompt').innerHTML='<kbd>E</kbd> 进入音乐石阵自由演奏（1–7 弹奏 · Z/X/C 切音区）';
  else if(nearPr)$('prompt').innerHTML=litPrisms.has(nearPr.i)?'<kbd>E</kbd> 察看已点亮的'+nearPr.p.label:'<kbd>E</kbd> 唤醒'+nearPr.p.label+'（'+litPrisms.size+' / 2）';
  else if(nearWh)$('prompt').innerHTML=wheelStep[nearWh.i]===0?nearWh.w.label+'已锁定对准双柱（'+wheelsLockedCount()+' / 3）':'<kbd>F</kbd> 旋转'+nearWh.w.label+' 120°（<kbd>Q</kbd> 可显目标刻度）';
  else if(nearSl)$('prompt').innerHTML=openedSluices.has(nearSl.i)?'<kbd>E</kbd> 察看已开启的'+nearSl.s.label:'<kbd>E</kbd> 转动青铜水闸 · 开启'+nearSl.s.label;
  else if(nearRelic)$('prompt').innerHTML=stage===0&&litPrisms.size<2?'寒冰封印：需登断桥点亮两座引光棱镜（'+litPrisms.size+' / 2）':stage===1&&!located?(!astrolabeRead?'古音封印：需于西侧巨型星仪入夜解读古谱':tod<.72?'古音封印：需入夜后于东侧音乐石阵奏响《星仪古谱》':'前往东侧音乐石阵弹奏或自动演奏《星仪古谱》解封'):'<kbd>E</kbd> 拾取'+names[stage];
  else if(stele)$('prompt').innerHTML='<kbd>E</kbd> '+(foundSteles.has(stele.i)?'重读':'查阅')+stele.s.title;
  else if(timeAnchor)$('prompt').innerHTML=(timeAnchor.obj===world.astrolabe&&tod>=.72&&!astrolabeRead)?'<kbd>E</kbd> / <kbd>T</kbd> 解读巨型星仪夜空古谱':'<kbd>T</kbd> / <kbd>E</kbd> 于'+timeAnchor.label+'切换昼夜';
  else if(poi)$('prompt').innerHTML='<kbd>E</kbd> 察看'+poi.p.title;
}
// Each heel and toe follows the surface independently, including on the descent.
function ancientPrint(b,track,scale=1){
  const {x,z,yaw=0}=track,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const point=(u,v)=>{
    const px=x+scale*(cs*u+sn*v),pz=z+scale*(cs*v-sn*u);
    return [px,footing(px,pz,terrain.height(px,pz)+.55)+.047,pz];
  };
  for(const [offset,width,length] of [[-.095,.145,.21],[.22,.108,.084]]){
    const center=point(0,offset);
    for(let i=0;i<10;i++){
      const at=k=>point(width*Math.cos(k*Math.PI/5),offset+length*Math.sin(k*Math.PI/5));
      b.tri(center,at(i+1),at(i),offset<0?'#b7ebd3':'#81d7c9');
    }
  }
}
function createMeshes(){
  const stat=renderer.mesh(b=>{terrain.build(b);world.pillarMarks=spiral.layout(terrain.height);landmarks.build(b,world);surfaces=new terrain.SurfaceGrid(b.data);},true);
  const foliage=renderer.swayMesh(b=>{terrain.buildFoliage(b);landmarks.buildFoliage(b,world);},true);
  const traveler=renderer.dynamicMesh(),foxHat=renderer.mesh(landmarks.foxHat);
  const items=[0,1,2].map(i=>renderer.mesh(b=>landmarks.relic(b,i)));
  const groundRunes=world.pillarMarks.map(m=>renderer.mesh(b=>spiral.groundRune(b,m)));
  const floatRunes=world.pillarMarks.map(m=>renderer.mesh(b=>spiral.floatRune(b,m)));
  const outerPetals=[0,1,2,3].map(k=>renderer.mesh(b=>spiral.altarPetal(b,terrain.height,0,k)));
  const innerPetals=[0,1,2,3].map(k=>renderer.mesh(b=>spiral.altarPetal(b,terrain.height,1,k)));
  const windWheelRotor=landmarks.windWheelRotor?renderer.mesh(b=>landmarks.windWheelRotor(b)):null;
  const windWheelVeins=landmarks.windWheelVein&&world.gobiWheels?world.gobiWheels.map((_,i)=>renderer.mesh(b=>landmarks.windWheelVein(b,world,i))):[];
  const flame=landmarks.flame?renderer.mesh(b=>landmarks.flame(b)):null;
  const sundialHand=landmarks.sundialHand?renderer.mesh(b=>landmarks.sundialHand(b)):null;
  const bird=landmarks.bird?renderer.mesh(b=>landmarks.bird(b)):null;
  const tumbleweed=landmarks.tumbleweed?renderer.mesh(b=>landmarks.tumbleweed(b)):null;
  const shard=landmarks.shard?renderer.mesh(b=>landmarks.shard(b)):null;
  const faunaMeshes=wildlife?wildlife.buildMeshes(renderer):null;
  const treeLights=landmarks.christmasTreeLights?renderer.mesh(b=>landmarks.christmasTreeLights(b,world)):null;
  musicLayout=landmarks.musicStoneLayout?landmarks.musicStoneLayout(world):[];
  const musicStoneGlows=landmarks.musicStoneGlow?[0,1,2,3,4,5,6].map(i=>renderer.mesh(b=>landmarks.musicStoneGlow(b,world,i))):[];
  const sluiceDoor=landmarks.sluiceDoor?renderer.mesh(b=>landmarks.sluiceDoor(b)):null;
  const sluiceWheel=landmarks.sluiceWheel?renderer.mesh(b=>landmarks.sluiceWheel(b)):null;
  const sluiceRunes=landmarks.sluiceRune&&world.sluices?world.sluices.map((_,i)=>renderer.mesh(b=>landmarks.sluiceRune(b,world,i))):[];
  const oasisBlooms=landmarks.oasisBloom?[0,1,2].map(t=>renderer.mesh(b=>landmarks.oasisBloom(b,world,t))):[];
  const prismCores=landmarks.snowPrismCore&&world.snowPrisms?world.snowPrisms.map((_,i)=>renderer.mesh(b=>landmarks.snowPrismCore(b,world,i))):[];
  const prismBeams=landmarks.snowPrismBeam&&world.snowPrisms?world.snowPrisms.map((_,i)=>renderer.mesh(b=>landmarks.snowPrismBeam(b,world,i))):[];
  const towerAwakenBeam=landmarks.towerAwakenBeam?renderer.mesh(b=>landmarks.towerAwakenBeam(b,world)):null;
  const eyeIceSeal=landmarks.eyeIceSeal?renderer.mesh(b=>landmarks.eyeIceSeal(b,world)):null;
  const desertGateSeal=landmarks.desertGateSeal?renderer.mesh(b=>landmarks.desertGateSeal(b,world)):null;
  const astrolabeStarBeam=landmarks.astrolabeStarBeam?renderer.mesh(b=>landmarks.astrolabeStarBeam(b,world)):null;
  const appleMesh=landmarks.peaceApple?renderer.mesh(b=>landmarks.peaceApple(b)):null;
  const bluePouchMesh=landmarks.bluePowderPouch?renderer.mesh(b=>landmarks.bluePowderPouch(b)):null;
  const miniRayMesh=landmarks.miniSkyRay?renderer.mesh(b=>landmarks.miniSkyRay(b)):null;
  const sarcLidMesh=landmarks.sarcophagusLid?renderer.mesh(b=>landmarks.sarcophagusLid(b)):null;
  const stoneMaskMesh=landmarks.stoneMask?renderer.mesh(b=>landmarks.stoneMask(b)):null;
  const astrolabeRing=landmarks.astrolabeRing?renderer.mesh(b=>landmarks.astrolabeRing(b)):null;
  let starBridgeGrid=null;
  const starBridge=landmarks.starBridge?renderer.mesh(b=>{landmarks.starBridge(b,world);starBridgeGrid=new terrain.SurfaceGrid(b.data);}):null;
  const glyph=renderer.mesh(b=>{b.beam([-.32,.02,.16],[0,.04,-.25],.1,'#94ffe1');b.beam([0,.04,-.25],[.32,.02,.16],.1,'#94ffe1');});
  const oldTracks=renderer.swayMesh(b=>pilgrimTracks.forEach((t,i)=>{
    b.setSway(i);ancientPrint(b,t);
  }));
  const blowingSand=renderer.swayMesh(b=>{
    for(let lane=0;-148-11.5*lane>world.sundial.z+4;lane++){
      const phase=lane*2.39996,centerZ=-148-11.5*lane+1.8*Math.sin(phase);
      const vertex=(k,top)=>{
        const x=k*3.6-86,z=centerZ+.11*x+2.0*Math.sin(x*.10+phase)+top*1.8;
        const lift=top*(1.5+.55*Math.sin(x*.15+phase));
        return [x,terrain.height(x,z)+.09+lift,z];
      };
      for(let k=0;k<48;k++){
        const a=vertex(k,0),c=vertex(k+1,1);
        b.setSway([0,1,1],phase);b.tri(a,vertex(k,1),c,'#c6a179');
        b.setSway([0,1,0],phase);b.tri(a,c,vertex(k+1,0),'#c6a179');
      }
    }
  });
  const lastPrint=renderer.mesh(b=>ancientPrint(b,{...world.lastTrack,yaw:-.38},1.65));
  const sandVeils=[-1,1].map(side=>renderer.mesh(b=>{
    // Thin curved bands leave sightlines through the sand even with the wall closed.
    for(let row=0;row<14;row++){
      const vertex=(i,edge)=>{
        const t=i/20,x=world.pass.x+side*(.02+t*5.7),z=wallFront+.65*Math.sin(t*4+row*.37);
        return [x,terrain.height(x,z)+.09+row*.24+.30*Math.sin(t*6+row*.47)+edge*.115,z];
      };
      for(let i=0;i<20;i++)b.quad(vertex(i,0),vertex(i,1),vertex(i+1,1),vertex(i+1,0),row%4?'#a97d51':'#ddaa72');
    }
  }));
  const center=world.spring;
  const channel=renderer.mesh(b=>landmarks.channelWater(b,world));
  const water=renderer.mesh(b=>{
    const segments=48, rings=10, color='#4cabae';
    function point(segment,ring){
      const angle=segment/segments*2*Math.PI, radius=ring/rings*2.65;
      const x=center.x+radius*Math.cos(angle), z=center.z+radius*Math.sin(angle);
      return [x,terrain.height(center.x,center.z)+.14,z];
    }
    for(let i=0;i<segments;i++){
      b.tri(point(i,0),point(i+1,1),point(i,1),color);
      for(let j=1;j<rings;j++)b.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),color);
    }
  });
  return {stat,foliage,items,groundRunes,floatRunes,outerPetals,innerPetals,windWheelRotor,windWheelVeins,flame,sundialHand,bird,tumbleweed,shard,faunaMeshes,treeLights,musicStoneGlows,sluiceDoor,sluiceWheel,sluiceRunes,oasisBlooms,prismCores,prismBeams,towerAwakenBeam,eyeIceSeal,desertGateSeal,astrolabeStarBeam,appleMesh,bluePouchMesh,miniRayMesh,sarcLidMesh,stoneMaskMesh,astrolabeRing,starBridge,starBridgeGrid,glyph,oldTracks,lastPrint,sandVeils,blowingSand,water,channel,traveler,foxHat};
}
function drawTrail(routes,end,age){
  for(let i=0;i<routes.length;i++){
    const point=routes[i], next=point.next||routes[i+1]||end;
    const distanceFromScan=Math.hypot(point.x-echo[0],point.z-echo[2]);
    if(distanceFromScan>Math.min(54,age*17))continue;
    const y=terrain.height(point.x,point.z)+.43+.08*Math.sin(age*4-i*.7);
    renderer.draw(meshes.glyph,4,[point.x,y,point.z],-lookAngle(point,next));
  }
}
function footing(x,z,ceiling=player.y+.46){
  const ground=terrain.height(x,z);
  const top=Math.max(ground+.01,ceiling);
  let hit=surfaces.cast(x,top,z,0,-1,0,top-ground);
  if(tod>=.62&&meshes?.starBridgeGrid&&z>-50&&z<-42&&x>-16&&x<8){
    hit=Math.min(hit,meshes.starBridgeGrid.cast(x,top,z,0,-1,0,hit));
  }
  return top-hit;
}
function advanceHeight(dt){
  const support=footing(player.x,player.z,player.y+(player.grounded?.46:.025));
  player.landTime+=dt;
  if(player.grounded&&player.y-support<.18){player.y=support;player.gliding=false;return;}
  if(player.grounded){player.grounded=false;player.airTime=0;}
  player.airTime+=dt;
  // Wind Gliding (#5): hold Space while airborne after ascent apex to deploy scarf/cloak glide!
  const wantGlide=!player.grounded&&keys.has('Space')&&player.airTime>.18&&player.vy<1.2&&(player.y-support)>.65;
  player.gliding=wantGlide;
  const effGrav=wantGlide?gravity*.22:gravity;
  let next=player.y+player.vy*dt-.5*effGrav*dt*dt;
  if(next>player.y){
    const head=player.y+2.02, rise=next-player.y;
    const clear=surfaces.cast(player.x,head,player.z,0,1,0,rise);
    if(clear<rise){next=player.y+clear;player.vy=0;}
  }
  player.vy-=effGrav*dt;
  if(wantGlide&&player.vy<-2.15)player.vy+=(-2.15-player.vy)*(1-Math.exp(-dt*10));
  if(player.vy<=0&&next<=support){
    const impact=-player.vy;
    player.y=support;player.vy=0;player.grounded=true;player.gliding=false;player.landTime=0;
    player.landImpact=clamp((impact-1.6)/7.5,.25,1.35);
    anim.landVel+=clamp(impact*.22,.32,1.55);
    if(impact>2.1){
      const d=clamp(impact/6,.9,1.35);
      stampFootprint(-1,d);stampFootprint(1,d);
      audio?.land(impact,surfaceKind(player.x,player.z));
      spawnBurst('land',player.x,support+.05,player.z);
      spawnBurst('plume',player.x,support+.08,player.z);
      if(impact>3.0)spawnBurst('ring',player.x,support+.06,player.z);
    }
  }else player.y=next;
}
function travelerPose(time){
  const surf=surfaces?surfaceKind(player.x,player.z):'snow';
  const sink=player.grounded?(surf==='snow'?.042:surf==='sand'?.030:0):0;
  const y=player.y-sink, sn=Math.sin(player.yaw), cs=Math.cos(player.yaw);
  const point=(x,h,z)=>[player.x+cs*x-sn*z,y+h,player.z+sn*x+cs*z];
  const legs=[],arms=[],feet=[];

  const runB=anim.runBlend||0, sprintB=anim.sprintBlend||0, surfB=anim.surfBlend||0;
  const glideB=anim.glideBlend||0, airB=anim.airBlend||0, idleW=anim.idleWeight??1;
  const squash=anim.landSquash||0, stretch=anim.jumpStretch||0;
  const breath=Math.sin(anim.breathPhase||time*1.9);
  const windGust=(phase==='play'&&!passed&&clock-windAt>=calmDuration)?windZone(player.z)*windGustAt(time):0;

  const strideLen=(.39+.075*sprintB+.015*surfB)*walking;
  const contactAngle=Math.PI*(1.08-.26*sprintB);
  const gaitBounce=(.028+.020*sprintB)*runB*(Math.abs(Math.sin(step))-.35);
  const hipShiftX=(.024+.012*sprintB)*runB*Math.sin(step)*(1-airB);
  let hip=.83+gaitBounce*(1-airB)-.30*squash+.065*stretch+.009*breath*idleW;
  const footGoals=[];
  const ascend=clamp((player.vy||0)/6.2,0,1);

  for(const side of [-1,1]){
    const x=side*.145;
    const cycle=(step+(side===1?Math.PI:0))%(Math.PI*2);
    const swing=Math.max(0,(cycle-contactAngle)/(Math.PI*2-contactAngle));
    const rawPhase=cycle<contactAngle?2*cycle/contactAngle-1:1-2*swing*swing*(3-2*swing);
    const swingUp=Math.sin(Math.PI*swing);
    const groundedZ=strideLen*rawPhase;

    // Grounded boot-sole IK (exact -0.115 sole contact preserved on stance leg!)
    let gTilt=0, gBank=0, gAnkle=.115;
    if(airB<.995){
      const sole=(across,along)=>{
        const p=point(x+across,0,groundedZ+along);
        return footing(p[0],p[2])-y;
      };
      gBank=Math.atan2(sole(.097,0)-sole(-.097,0),.194);
      gTilt=Math.atan2((sole(0,-.209)-sole(0,.095))*Math.cos(gBank),.304);
      const sb=Math.sin(gBank),cb=Math.cos(gBank),st=Math.sin(gTilt),ct=Math.cos(gTilt);
      const corner=(across,along)=>{
        const h=-.115*ct-along*st;
        return [across*cb-h*sb,across*sb+h*cb,-.115*st+along*ct];
      };
      const [centerX,centerY,centerZ]=corner(0,-.057);
      let support=sole(centerX,centerZ)-centerY;
      for(const across of [-.097,.097])for(const along of [-.209,.095]){
        const [cx,cy,cz]=corner(across,along);
        support=Math.max(support,sole(cx,cz)-cy);
      }
      // Expressive knee-lift arc & organic toe-off / heel-strike pitch on lifted swing foot
      const liftArc=Math.pow(swingUp,.82);
      const lift=(.12+.12*sprintB)*walking*liftArc;
      gAnkle=support+lift;
      if(lift>.018){
        const swingRatio=clamp(lift/.12,0,1);
        const toeRoll=(rawPhase>0?-.32:.16)*walking*swingRatio;
        gTilt+=toeRoll;
      }
    }

    // Aerial leap & soaring Sky/Journey wing-glide trailing legs
    const flutter=Math.sin(time*5.4+side*1.5)*.055*glideB;
    const leapZ=side*(.13+.10*ascend)+.04*(1-ascend);
    const leapAnkle=.14+.22*(.5+.5*ascend)-side*.08*ascend;
    const glideZ=.30+side*.075+flutter;
    const glideAnkle=.26+side*.04+Math.cos(time*5.4+side*1.5)*.035*glideB;
    const airZ=leapZ*(1-glideB)+glideZ*glideB;
    const airAnkle=leapAnkle*(1-glideB)+glideAnkle*glideB;
    const airTilt=(-.26-.16*ascend)*(1-glideB)+(-.62+flutter*.9)*glideB;

    const z=groundedZ*(1-airB)+airZ*airB;
    const ankle=gAnkle*(1-airB)+airAnkle*airB;
    const tilt=gTilt*(1-airB)+airTilt*airB;
    const bank=gBank*(1-airB)+(anim.turnBank||0)*.22*airB;
    if(airB<.95)hip=Math.min(hip,ankle+Math.sqrt(Math.max(.02,.795**2-z*z-hipShiftX**2)));
    footGoals.push({side,x,z,tilt,bank,ankle});
  }

  // Action envelope for expressive Q scan / F wind whirl / E pick gestures
  const actEnv=clock<actionUntil?Math.sin(Math.PI*clamp((actionUntil-clock)/.55,0,1)):0;
  const actBow=actionType==='pick'?-.14*actEnv:actionType==='calm'?.10*actEnv:actionType==='scan'?.06*actEnv:0;

  // Athletic forward lean (negative tilt = lean FORWARD into local -Z!), soaring glide arch & turn banking
  const pivotHeight=.83;
  const torsoTwist=(anim.torsoTwist||0)*(1-glideB*.85);
  const glidePitch=(-.44+.038*Math.sin(time*3.2))*glideB;
  const runLean=(-.075*runB-.155*sprintB-.11*surfB)*(1-airB);
  const slopeLean=clamp(-(anim.slopePitch||0)*.14,-.11,.13)*(1-airB);
  const coatTilt=clamp(runLean+slopeLean+glidePitch+.11*stretch-.016*breath*idleW+windGust*.14+actBow,-.62,.24);
  const coatBank=clamp((anim.turnBank||0)+.028*runB*Math.sin(step)*(1-airB),-.44,.44);

  // The coat blends from the pelvis to the chest; the head shares the full chest transform.
  const chestRotation=travelerRig.rotation(torsoTwist,coatTilt,coatBank);
  const body=(x,h,z)=>{
    const relative=h-pivotHeight;
    const [tx,ty,tz]=chestRotation([x,relative,z]);
    const t=clamp((h-pivotHeight)/.37,0,1);
    const weight=t*t*(3-2*t);
    return [hipShiftX+x+(tx-x)*weight,hip+relative+(ty-relative)*weight,z+(tz-z)*weight];
  };

  const scarfFlutter=-(.08+.12*windGust+.14*glideB+.06*sprintB)*Math.sin(time*(3.8+windGust*8.5+glideB*7.5+sprintB*3.2)+step*.7)
    -.045*(.5+glideB+sprintB)*Math.cos(time*7.1+step*1.3);
  const scarfTilt=clamp((anim.scarfPitch??-.20)+scarfFlutter,-1.38,-.08);
  const scarfBank=clamp((anim.scarfRoll||0)+coatBank*.55,-.55,.55);
  for(const {side,x,z,tilt,bank,ankle} of footGoals){
    const leg=travelerRig.fastenLeg([x+hipShiftX,hip,0],[x,ankle,z],tilt,bank);
    legs.push(leg);
    feet.push(...point(...leg.boot(0,-.115,-.057)));

    const activeAct=(side===1||(actionType==='calm'&&side===-1))&&actEnv>.001;
    const act=activeAct?actEnv:0;
    const idleArm=.055*Math.sin((anim.breathPhase||time*1.9)+side*.65)*idleW;
    // Contralateral counter-swing opposite to legs (+side*cos(step) so right arm swings forward -Z when right leg is back +Z!)
    const walkSwing=(side*(.46+.31*sprintB)*runB*Math.cos(step))*(1-airB);
    const surfSwing=-.18*surfB*(1-airB);
    const leapSwing=(.28+.32*ascend)*(1-glideB);
    const glideSwing=-.26+.06*Math.sin(time*3.8+side*.5);
    const airSwing=leapSwing*(1-glideB)+glideSwing*glideB;
    const brace=-windGust*.28;

    // Positive swing raises arm FORWARD/UPWARD into local -Z!
    const actSwing=actionType==='scan'?1.34*act:actionType==='calm'?.62*act:.96*act;
    const actSpread=actionType==='calm'?side*1.16*act:actionType==='scan'?side*.30*act:side*.14*act;

    const baseSwing=walkSwing+surfSwing+idleArm+airSwing*airB+brace;
    const armTilt=baseSwing*(1-act)+actSwing;

    const wingWave=Math.sin(time*4.0)*.085*glideB;
    const bankWing=-(anim.turnBank||0)*.45*glideB;
    const baseSpread=side*(.20+.045*runB+.17*surfB+.24*squash+(.35+.30*stretch)*(airB*(1-glideB))+1.03*glideB+wingWave)+bankWing+side*windGust*.16;
    const armBank=clamp(baseSpread*(1-act)+actSpread,-1.52,1.52);
    const forwardSwingBoost=Math.max(0,armTilt)*.32;
    const elbowBend=(.12+.38*runB+.35*sprintB+forwardSwingBoost)*(1-glideB)+(.19+.12*Math.max(0,armTilt))*glideB
      +(actionType==='scan'?.42*act:actionType==='pick'?.34*act:.20*act);
    const upper=travelerRig.rotation(0,armTilt,armBank);
    const lower=travelerRig.rotation(0,armTilt+elbowBend,armBank*(.88+.12*glideB));
    const attach=(joint,vector)=>joint.map((n,i)=>n+vector[i]);
    const shoulder=body(side*.242,1.327,0);
    const elbow=attach(shoulder,chestRotation(upper([0,-.252,0])));
    const wrist=attach(elbow,chestRotation(lower([0,-.226,0])));
    const hand=attach(wrist,chestRotation(lower([0,-.073,0])));
    arms.push({side,shoulder,elbow,wrist,hand,lateral:chestRotation(upper([side,0,0]))});
  }
  const headTop=body(0,2.08,0), rotatedTop=chestRotation([0,2.01,0]);
  const foxOffset=point(...headTop.map((n,i)=>n-rotatedTop[i]));
  return {
    body,legs,arms,time,feet,scarfPitch:scarfTilt,scarfRoll:scarfBank,origin:[player.x,y,player.z],
    chest:point(...body(-.09,1.31,-.12)),
    face:point(...body(0,1.75,-.215)),
    angles:[-player.yaw+torsoTwist,coatTilt,coatBank],
    foxOffset,
  };
}
function cameraRay(x,y,z,dx,dy,dz,range){
  const hit=surfaces.cast(x,y,z,dx,dy,dz,range);
  if(tod<.62||!meshes?.starBridgeGrid)return hit;
  const endX=x+dx*hit,endZ=z+dz*hit;
  if(Math.max(x,endX)<-16||Math.min(x,endX)>8||Math.max(z,endZ)<-50||Math.min(z,endZ)>-42)return hit;
  return meshes.starBridgeGrid.cast(x,y,z,dx,dy,dz,hit);
}
const cameraCorners=[[-.16,-.12],[-.16,.12],[.16,-.12],[.16,.12]];
function cameraArm(pivot,direction,right,up,zoom){
  const [x,y,z]=pivot,[dx,dy,dz]=direction;
  const padding=.16;
  let arm=Math.min(zoom,Math.max(0,cameraRay(x,y,z,dx,dy,dz,zoom+padding)-padding));
  // Fan rays share the pivot, so a nearby object off to the side cannot
  // put one of the ray origins inside the very object we are avoiding.
  for(const [side,height] of cameraCorners){
    if(arm<=0)break;
    const reach=arm+padding;
    const vx=dx*reach+right[0]*side+up[0]*height;
    const vy=dy*reach+up[1]*height;
    const vz=dz*reach+right[2]*side+up[2]*height;
    const length=Math.hypot(vx,vy,vz);
    const hit=cameraRay(x,y,z,vx/length,vy/length,vz/length,length);
    arm=Math.min(arm,Math.max(0,hit*reach/length-padding));
  }
  return arm;
}
function orbitView({origin},dt){
  // Adaptive buttery Sky/Journey vertical follow (zero stair jitter + gentle uplifting aerial framing)
  const targetLift=.24*(anim.glideBlend||0)+.15*(anim.jumpStretch||0)-.08*(anim.landSquash||0);
  orbit.liftOffset=(orbit.liftOffset||0)+(targetLift-(orbit.liftOffset||0))*(1-Math.exp(-dt*7.5));
  const yRate=player.grounded?8.5:(player.vy<-6?12.5:6.5);
  orbit.followY+=(origin[1]-orbit.followY)*(1-Math.exp(-dt*yRate));
  orbit.followY=clamp(orbit.followY,origin[1]-.38,origin[1]+.30);

  // Smooth zoom breath on sprint, downhill surf, wing-glide & updraft leaps
  const targetZoomOff=.42*(anim.sprintBlend||0)+.30*(anim.surfBlend||0)+.92*(anim.glideBlend||0)+.52*(anim.updraftGlow||0);
  orbit.zoomOffset=(orbit.zoomOffset||0)+(targetZoomOff-(orbit.zoomOffset||0))*(1-Math.exp(-dt*3.8));

  const pivot=[origin[0],orbit.followY+1.57+orbit.liftOffset,origin[2]];
  let yaw=orbit.yaw, pitch=orbit.pitch, zoom=orbit.zoom+orbit.zoomOffset;
  if(ended){
    const spring=world.spring, t=clamp((clock-finishAt)/3.5,0,1), blend=t*t*(3-2*t);
    pivot[0]+=(spring.x+1.55-pivot[0])*blend;
    pivot[2]+=(spring.z-1.15-pivot[2])*blend;
    pivot[1]+=(terrain.height(spring.x,spring.z)+.52-pivot[1])*blend;
    yaw=finalShot.yaw+finalShot.turn*blend;
    pitch=finalShot.pitch+(-.84-finalShot.pitch)*blend;
    zoom=finalShot.zoom+(10.5-finalShot.zoom)*blend;
  }else{
    // Keep the pivot connected to shoulder height on jumps, steps and under lintels.
    const shoulderY=origin[1]+1.50, vertical=pivot[1]-shoulderY;
    if(Math.abs(vertical)>.035){
      const sign=Math.sign(vertical),distance=Math.abs(vertical);
      const hit=cameraRay(pivot[0],shoulderY,pivot[2],0,sign,0,distance+.10);
      pivot[1]=shoulderY+sign*Math.min(distance,Math.max(0,hit-.10));
    }
  }
  const sn=Math.sin(yaw),cs=Math.cos(yaw);
  // Obstacles shorten the boom without taking pitch control away from the player.
  orbit.actualPitch+=(pitch-orbit.actualPitch)*(1-Math.exp(-dt*10.5));
  const sp=Math.sin(orbit.actualPitch),cp=Math.cos(orbit.actualPitch);
  const backward=[-sn*cp,-sp,cs*cp];
  const limit=cameraArm(pivot,backward,[cs,0,sn],[-sn*sp,cp,cs*sp],zoom);
  orbit.arm=Math.min(limit,orbit.arm+(limit-orbit.arm)*(1-Math.exp(-dt*4.5)));
  return {eye:pivot.map((height,axis)=>height+backward[axis]*orbit.arm),yaw,pitch:orbit.actualPitch};
}
function simulate(dt){
  clock+=dt;
  tod+=(targetTod-tod)*(1-Math.exp(-dt*2.4));
  const hazeNow=windStrengthAt(player.z);
  updateParticles(dt,hazeNow);
  if(ended){
    advanceHeight(dt);
    const spring=world.spring;
    if(!springAwake&&clock-finishAt>=.48){
      springAwake=true;audio?.spring();audio?.splash();
    }
    if(distance(player,spring)>.1)player.yaw+=moduloAngle(lookAngle(player,spring)-player.yaw)*(1-Math.exp(-dt*3));
    walking*=Math.exp(-dt*10);
    player.leanForward*=Math.exp(-dt*8);player.leanSide*=Math.exp(-dt*8);
    anim.breathPhase+=dt*1.85;
    anim.runBlend*=Math.exp(-dt*8);anim.sprintBlend*=Math.exp(-dt*8);anim.surfBlend*=Math.exp(-dt*8);
    anim.glideBlend*=Math.exp(-dt*8);anim.airBlend*=Math.exp(-dt*8);anim.turnBank*=Math.exp(-dt*8);
    anim.idleWeight+=(1-anim.idleWeight)*(1-Math.exp(-dt*6));
    anim.torsoTwist*=Math.exp(-dt*8);anim.scarfPitch+=(-0.20-anim.scarfPitch)*(1-Math.exp(-dt*5));anim.scarfRoll*=Math.exp(-dt*6);
    if(clock-finishAt>1.85&&clock-finishAt<4.1&&Math.random()<dt*8){
      spawnBurst('water',spring.x,terrain.height(spring.x,spring.z)+.25,spring.z);
      if(Math.random()<.45)spawnBurst('fountain',spring.x,terrain.height(spring.x,spring.z)+.28,spring.z);
    }
    // Enhanced Oasis Spring Revival scaled by opened Ancient Aqueduct Sluice Gates (1..3)!
    const sluiceCount=finaleSluices.length;
    const finAge=clock-finishAt;
    const cueBeats=[4.3,5.1,5.9];
    while(finaleCueStep<sluiceCount&&finAge>=cueBeats[finaleCueStep]){
      audio?.finaleJetChime(finaleCueStep);
      spawnBurst('fountain',spring.x,terrain.height(spring.x,spring.z)+.35,spring.z);
      finaleCueStep++;
    }
    if(sluiceCount>0&&finAge>1.55&&finAge<8.2){
      const spY=terrain.height(spring.x,spring.z);
      if(Math.random()<dt*(7+sluiceCount*7)&&particles.length<renderer.maxParticles){
        const spoutAng=(Math.floor(Math.random()*3)*2.094)+clock*.35;
        const sx=spring.x+Math.cos(spoutAng)*3.0, sz=spring.z+Math.sin(spoutAng)*3.0;
        particles.push({x:sx,y:spY+.75,z:sz,
          vx:-Math.cos(spoutAng)*(1.8+sluiceCount*.35),vy:2.2+sluiceCount*.85+Math.random()*1.2,vz:-Math.sin(spoutAng)*(1.8+sluiceCount*.35),
          r:.56,g:1.12,b:1.12,size:2.0+sluiceCount*.22,life:1.25,age:0,alpha:.92,grav:4.8});
      }
      if(sluiceCount>=2&&Math.random()<dt*(8+sluiceCount*5)&&particles.length<renderer.maxParticles){
        const a=clock*2.2+Math.random()*6.28, r=1.2+Math.random()*(2.8+sluiceCount*.9);
        const gold=Math.random()<.5;
        particles.push({x:spring.x+Math.cos(a)*r,y:spY+.35+Math.random()*.8,z:spring.z+Math.sin(a)*r,
          vx:-Math.sin(a)*1.1,vy:1.8+Math.random()*1.8,vz:Math.cos(a)*1.1,
          r:gold?1.18:.62,g:gold?.98:1.18,b:gold?.52:1.12,size:1.85+Math.random()*.7,life:1.65,age:0,alpha:.94,grav:-.35});
      }
    }
    if(clock-finishAt>=9.0&&phase==='play'){scene('end');showPanel('end');}
    return;
  }
  const scanProgress=clock-scanAt;
  if(stage===2&&passed&&allWheelsLocked()&&marksSeen!==3&&scanProgress<=3.5&&Math.hypot(echo[0]-spiral.bank.x,echo[2]-spiral.bank.z)<=20){
    for(const [i,m] of world.pillarMarks.entries()){
      const reach=Math.hypot(echo[0]-m.origin[0],echo[2]-m.origin[2]);
      if(reach<=44&&reach<=scanProgress*17)marksSeen|=1<<i;
    }
    if(marksSeen===3){audio?.reveal();tell('第一层地面星纹与浮空星影已显现！在祭坛北侧浅滩调整站位令二者重叠，再按 F 展开外盖。',5.5);}
  }
  if(stage===3&&clock>=nextBeat)beat(heartbeatStrength());
  if(!passed&&stage===2){
    if(distance(player,world.pass)>riftReach){riftSeen=false;riftDistance=Infinity;}
    if(scanProgress<=3.5&&scanProgress*17>=riftDistance){
      riftSeen=true;riftDistance=Infinity;tell('沙墙中显出一线金光。按 F 让左臂沿裂隙回旋。');
    }
  }
  if(stage===1&&!located&&echoDistance<=72&&scanProgress<=3.5&&scanProgress*24>=echoDistance){
    // Consume this wave on arrival, guiding the player through Astrolabe (Night) -> Musical Stones -> Gate!
    echoDistance=Infinity;
    if(!astrolabeRead){
      tell('左眼在石门上看见旋转的青铜音印。先往西侧「沉沙巨型星仪」入夜解读星谱。',5.5);
    }else if(!desertSealBroken){
      tell(tod<.72?'白昼风沙吞没了回响，切至黑夜后赴东侧「沙漠音乐石阵」奏响《星仪古谱》即可解封。':'前往东侧「沙漠音乐石阵」亲手弹奏或自动演奏《星仪古谱》震碎石门封印！',5.5);
    }else{
      located=true;
      audio?.reveal();
      spawnBurst('relic',world.relics[1].x,terrain.height(world.relics[1].x,world.relics[1].z)+.85,world.relics[1].z);
      tell('星光落在石门上。左眼看见了埋在沙下的左臂。');
    }
  }
  orbit.yaw+=dt*1.7*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')));
  orbit.pitch=clamp(orbit.pitch+dt*(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))),-1.12,.22);
  if(musicMode&&!drag&&!keys.has('ArrowLeft')&&!keys.has('ArrowRight')){
    const aimStone=musicLayout[3]||world.musicStones;
    const targetYaw=distance(player,aimStone)>1.2?lookAngle(player,aimStone):0;
    orbit.yaw+=moduloAngle(targetYaw-orbit.yaw)*(1-Math.exp(-dt*4.5));
    orbit.pitch+=(-0.15-orbit.pitch)*(1-Math.exp(-dt*4.5));
  }
  if(world.gobiWheels){
    for(let i=0;i<world.gobiWheels.length;i++){
      const targetA=wheelBaseYaw(world.gobiWheels[i])+wheelTurns[i]*(Math.PI*2/3);
      wheelAngle[i]+=(targetA-wheelAngle[i])*(1-Math.exp(-dt*7.5));
    }
  }
  updateAutoPlay();
  const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),s=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),len=Math.hypot(f,s);
  const oldX=player.x,oldZ=player.z;
  const surf=surfaceKind(player.x,player.z);
  const nearUpdraft=world.updrafts?.find(u=>distance(player,u)<=2.9);
  if(player.grounded&&player.jumpUntil>=clock){
    const boost=nearUpdraft?3.8:1;
    player.grounded=false;player.vy=jumpSpeed*boost;player.airTime=0;player.jumpUntil=-1;
    jumpCount++;stampFootprint(-1,1.15);stampFootprint(1,1.15);
    anim.jumpVel+=boost>1?3.6:2.25;
    if(boost>1){
      anim.updraftGlow=1;
      audio?.calm();spawnBurst('windWave',player.x,player.y+.2,player.z);spawnBurst('scanStar',player.x,player.y+.5,player.z);
      tell(tod>=.62?'乘星夜上升风柱凌空跃上高桥！':'乘上升风柱凌空跃上高桥！',2.2);
    }else{audio?.jump();spawnBurst('jump',player.x,player.y+.06,player.z);}
  }
  const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
  const hL=footing(player.x-.35,player.z),hR=footing(player.x+.35,player.z);
  const hB=footing(player.x,player.z-.35),hF=footing(player.x,player.z+.35);
  const gx=(hR-hL)/.7,gz=(hF-hB)/.7,slope=Math.hypot(gx,gz);

  let ix=0,iz=0;
  if(len){
    ix=(f*Math.sin(orbit.yaw)+s*Math.cos(orbit.yaw))/len;
    iz=(-f*Math.cos(orbit.yaw)+s*Math.sin(orbit.yaw))/len;
  }
  const climb=len?(ix*gx+iz*gz):0;
  // Smooth downhill skiing / sand-surfing momentum across the 560m basins!
  const downhillSurf=climb<-.06&&sprint?(1+Math.min(.52,-climb*1.65)):1;
  const slopeFactor=climb>0?1/(1+climb*.38):(1+Math.min(.22,-climb*.25))*downhillSurf;
  const ultBoost=hasUltimateSpeed?1.55:1;
  const maxSpeed=(player.gliding?(sprint?15.5:13.4):(sprint?11.6:6.4)*slopeFactor)*ultBoost;
  const tx=ix*maxSpeed, tz=iz*maxSpeed;
  const traction=player.grounded?(surf==='snow'?25:surf==='sand'?21:32):(player.gliding?10.5:7.2);
  const damp=player.grounded?(surf==='snow'?8.5:surf==='sand'?10.5:12.5):(player.gliding?1.6:.85);
  const blend=1-Math.exp(-dt*(len?traction:damp));
  player.vx+=(tx-player.vx)*blend;
  player.vz+=(tz-player.vz)*blend;

  if(player.grounded&&slope>.62){
    const slide=(slope-.62)*16;
    player.vx-=(gx/slope)*slide*dt;
    player.vz-=(gz/slope)*slide*dt;
    if(Math.hypot(player.vx,player.vz)>1.35&&Math.random()<dt*10){
      spawnBurst('step',player.x,player.y+.04,player.z);
      spawnBurst('plume',player.x,player.y+.06,player.z);
    }
  }
  const gust=windGustAt(clock);
  const windPush=(!passed&&clock-windAt>=calmDuration)?windZone(player.z)*gust:0;
  if(windPush>.04)player.vz+=windPush*12.2*dt;
  // Soft outer wind boundary: first narrow vision & wrap in storm, then push back
  const axisX=valleyMid(player.z), offX=player.x-axisX;
  const basinLimit=terrain.corridorWidth?terrain.corridorWidth(player.z):70;
  const edgeDist=Math.max(Math.abs(offX)-basinLimit,player.z-38,-532-player.z,0);
  const edgeWrap=clamp(edgeDist/12.0,0,1);
  if(edgeWrap>.72){
    const push=(edgeWrap-.72)*26*dt;
    if(Math.abs(offX)>basinLimit)player.vx-=Math.sign(offX)*push;
    if(player.z>38)player.vz-=push;
    if(player.z<-532)player.vz+=push;
    if($('notice').textContent===''||clock>=msgUntil)tell(surfaceKind(player.x,player.z)==='snow'?'风雪包裹了视野，正将你推回雪谷。':'风沙包裹了视野，正将你推回盆地。',2.2);
  }

  if(Math.hypot(player.vx,player.vz)>.005)move(player.vx*dt,player.vz*dt);
  advanceHeight(dt);
  updateTrail(dt);
  if(!desertDawnDone&&player.z<-154){
    desertDawnDone=true;
    if(targetTod>.1||tod>.18){
      targetTod=0;
      audio?.timeShift(false);
      tell('穿出冰川峡口，跋涉已至正午，烈日与风沙在辽阔沙海铺开。',5);
    }
  }
  const dx=player.x-oldX,dz=player.z-oldZ,travel=Math.hypot(dx,dz);
  if(Math.abs(player.vx*dt)>.002&&Math.abs(dx)<Math.abs(player.vx*dt)*.25)player.vx*=.35;
  if(Math.abs(player.vz*dt)>.002&&Math.abs(dz)<Math.abs(player.vz*dt)*.25)player.vz*=.35;

  let turnDelta=0;
  if(faceTarget&&clock<faceTarget.until&&!len){
    turnDelta=moduloAngle(lookAngle(player,faceTarget)-player.yaw);
    player.yaw+=turnDelta*(1-Math.exp(-dt*15));
  }else if(len||travel>.0004){
    const desiredYaw=len?Math.atan2(ix,-iz):Math.atan2(dx,-dz);
    turnDelta=moduloAngle(desiredYaw-player.yaw);
    player.yaw+=turnDelta*(1-Math.exp(-dt*13));
  }
  const speedNow=Math.hypot(player.vx,player.vz);
  const targetLeanFwd=clamp((speedNow/9.5)*.14-windPush*.12,-.18,.18);
  const targetLeanSide=clamp(-turnDelta*.24*clamp(speedNow/5,0,1),-.18,.18);
  player.leanForward+=(targetLeanFwd-player.leanForward)*(1-Math.exp(-dt*10));
  player.leanSide+=(targetLeanSide-player.leanSide)*(1-Math.exp(-dt*10));

  // Step Sky/Journey spring-damped locomotion, landing squash, jump stretch & flowing scarf physics
  const airNow=!player.grounded;
  const targetRun=airNow?0:clamp(speedNow/5.0,0,1);
  const targetSprint=airNow?0:clamp((speedNow-5.8)/5.2,0,1);
  const targetSurf=(!airNow&&climb<-.05&&speedNow>6.2)?clamp((-climb-.05)*4.5,0,1):0;
  const targetGlide=player.gliding?1:0;
  const targetAir=airNow?1:0;
  const targetIdle=(!airNow&&speedNow<.35)?1:0;
  anim.breathPhase+=dt*(1.85+.45*targetRun);
  anim.runBlend+=(targetRun-anim.runBlend)*(1-Math.exp(-dt*10));
  anim.sprintBlend+=(targetSprint-anim.sprintBlend)*(1-Math.exp(-dt*7.5));
  anim.surfBlend+=(targetSurf-anim.surfBlend)*(1-Math.exp(-dt*7));
  anim.glideBlend+=(targetGlide-anim.glideBlend)*(1-Math.exp(-dt*8.5));
  anim.airBlend+=(targetAir-anim.airBlend)*(1-Math.exp(-dt*(airNow?13:15)));
  anim.idleWeight+=(targetIdle-anim.idleWeight)*(1-Math.exp(-dt*6.5));
  anim.slopePitch+=((airNow?0:climb)-anim.slopePitch)*(1-Math.exp(-dt*7.5));
  anim.updraftGlow*=Math.exp(-dt*1.35);

  const rawTurnRate=clamp(turnDelta/Math.max(dt,.001),-5.5,5.5);
  anim.turnRate+=(rawTurnRate-anim.turnRate)*(1-Math.exp(-dt*12));
  const bankGain=player.gliding?.16:(.055+.055*anim.sprintBlend+.04*anim.surfBlend)*clamp(speedNow/4.2,0,1);
  const targetBank=clamp(-anim.turnRate*bankGain,-.40,.40);
  anim.turnBank+=(targetBank-anim.turnBank)*(1-Math.exp(-dt*8.5));

  // 2nd-order damped spring for organic landing knee/hip squash absorption
  const fLand=-125*anim.landSquash-15.5*anim.landVel;
  anim.landVel+=fLand*dt;
  anim.landSquash=clamp(anim.landSquash+anim.landVel*dt,-.05,.32);

  // 2nd-order damped spring for expressive upward jump/updraft launch stretch
  const fJump=-80*anim.jumpStretch-11.5*anim.jumpVel;
  anim.jumpVel+=fJump*dt;
  anim.jumpStretch=clamp(anim.jumpStretch+anim.jumpVel*dt,-.04,.38);

  // Organic shoulder/torso counter-twist (right shoulder advances -Z in harmony with right arm forward swing!)
  const targetTwist=(!airNow&&speedNow>.3)?(.10+.05*anim.sprintBlend)*anim.runBlend*Math.cos(step):0;
  anim.torsoTwist+=(targetTwist-anim.torsoTwist)*(1-Math.exp(-dt*12));

  // 2nd-order spring physics for flowing Journey rune scarf (responds to velocity, glide, wind, vy & centrifugal turn-lag!)
  const targetScarfPitch=clamp(-.20-.24*anim.runBlend-.26*anim.sprintBlend-.16*anim.surfBlend-.58*windPush-.66*anim.glideBlend-.22*anim.airBlend+clamp(player.vy*.038,-.24,.28),-1.24,-.12);
  anim.scarfPitchVel+=(-44*(anim.scarfPitch-targetScarfPitch)-8.2*anim.scarfPitchVel)*dt;
  anim.scarfPitch=clamp(anim.scarfPitch+anim.scarfPitchVel*dt,-1.35,-.06);
  const targetScarfRoll=clamp(-anim.turnRate*.12*clamp(speedNow/4.5,0,1)+anim.turnBank*.35,-.45,.45);
  anim.scarfRollVel+=(-36*(anim.scarfRoll-targetScarfRoll)-7.5*anim.scarfRollVel)*dt;
  anim.scarfRoll=clamp(anim.scarfRoll+anim.scarfRollVel*dt,-.52,.52);

  if(player.grounded&&speedNow>.45&&terrain.grassPatches){
    for(let i=0;i<terrain.grassPatches.length;i++){
      const gp=terrain.grassPatches[i];
      if(Math.abs(gp.x-player.x)>1.25||Math.abs(gp.z-player.z)>1.25)continue;
      if(Math.hypot(gp.x-player.x,gp.z-player.z)<gp.r+.42){
        if(particles.length<460&&Math.random()<dt*Math.min(18,speedNow*3.5)){
          spawnBurst('leaf',gp.x+(player.x-gp.x)*.35,player.y+.32,gp.z+(player.z-gp.z)*.35);
        }
        if(clock-rustleAt>.22){
          rustleAt=clock;
          audio?.rustle(gp.kind==='alpine');
        }
        break;
      }
    }
  }

  const groundSpeed=travel/dt;
  walking+=(clamp(groundSpeed/4.2,0,1)-walking)*(1-Math.exp(-dt*12));
  if(player.grounded){
    const prevStep=Math.floor(step/Math.PI);
    // Match the gait to actual movement, with longer steps instead of faster cycling at top speed.
    const cadenceLimit=2.45+.80*anim.sprintBlend;
    const stepsPerSecond=cadenceLimit*Math.tanh(groundSpeed*.78/cadenceLimit);
    step+=Math.PI*stepsPerSecond*dt;
    // Smoothly settle feet to balanced neutral stance (cos(step)=0) when stopping!
    if(!len&&speedNow<.32){
      const neutral=Math.round((step-Math.PI*.5)/Math.PI)*Math.PI+Math.PI*.5;
      step+=(neutral-step)*(1-Math.exp(-dt*9));
    }
    if(travel>.001&&Math.floor(step/Math.PI)!==prevStep){
      const footSide=(Math.floor(step/Math.PI)&1)?1:-1;
      stampFootprint(footSide,sprint?1.14:.95);
      audio?.step(surf,sprint);
      const footOffset=footSide*.145;
      const x=player.x+Math.cos(player.yaw)*footOffset,z=player.z+Math.sin(player.yaw)*footOffset;
      spawnBurst('step',x,player.y+.04,z);
      if(surf==='snow'||surf==='sand')spawnBurst('plume',x,player.y+.06,z);
    }
    // Occasional ground spray on sharp turns and downhill slides.
    const carving=(surf==='snow'||surf==='sand')&&speedNow>5.4&&(Math.abs(anim.turnRate)>1.25||anim.surfBlend>.22);
    if(carving&&Math.random()<dt*4){
      const tint=surfaceTints.ground[surf];
      const sn=Math.sin(player.yaw), cs=Math.cos(player.yaw);
      const outSide=Math.sign(anim.turnRate||1);
      if(particles.length<renderer.maxParticles-2){
        particles.push({
          x:player.x+cs*outSide*.24+(Math.random()-.5)*.16,y:player.y+.07,z:player.z+sn*outSide*.24+(Math.random()-.5)*.16,
          vx:-player.vx*.18+cs*outSide*(1.4+Math.random()*1.2),vy:.75+Math.random()*.95,vz:-player.vz*.18+sn*outSide*(1.4+Math.random()*1.2),
          r:tint[0]*1.08,g:tint[1]*1.06,b:tint[2]*1.04,
          size:2.0,life:.45+Math.random()*.22,age:0,alpha:.52,grav:2.4
        });
      }
    }
  }
  const chimePoi=world.pois?.find(p=>p.title==='风铃石阵');
  if(chimePoi&&distance(player,chimePoi)<=3.8&&clock-chimeAt>2.8){
    chimeAt=clock;
    audio?.chime();
    spawnBurst('stele',chimePoi.x,terrain.height(chimePoi.x,chimePoi.z)+1.3,chimePoi.z);
  }
  if(particles.length<400){
    const r=visibleRelic();
    if(r){
      if(distance(player,r)<50&&Math.random()<dt*7)spawnBurst('aura',r.x,terrain.height(r.x,r.z)+.55,r.z);
    }
    for(const st of world.steles){
      if(distance(player,st)<32&&Math.random()<dt*2.5)spawnBurst('beacon',st.x,terrain.height(st.x,st.z)+.95,st.z);
    }
    if(player.z>-150&&Math.random()<dt*3.5){
      const tx=world.relics[0].x, tz=world.relics[0].z-4.4;
      spawnBurst('beacon',tx,terrain.height(tx,tz)+17.5,tz);
    }
    if(world.campfire&&distance(player,world.campfire)<45){
      const cf=world.campfire, cy=terrain.height(cf.x,cf.z)+.22, nearF=distance(player,cf)<1.8;
      if(Math.random()<dt*(nearF?42:26))spawnBurst('flame',cf.x+(Math.random()-.5)*.16,cy,cf.z+(Math.random()-.5)*.16);
      if(Math.random()<dt*(nearF?16:8))spawnBurst('ember',cf.x,cy+.1,cf.z);
      if(Math.random()<dt*5)spawnBurst('smoke',cf.x,cy+.42,cf.z);
    }
    if(tod>=.72){
      for(const site of world.fireflySites){
        if(distance(player,site)>28||Math.random()>=dt*.7)continue;
        const x=site.x+(Math.random()-.5)*8,z=site.z+(Math.random()-.5)*8;
        if(Math.hypot(x-player.x,z-player.z)<3)continue;
        spawnBurst('firefly',x,terrain.height(x,z)+.45+Math.random()*.85,z);
      }
    }
    // A sparse, short trail behind the scarf or wingtip.
    if((player.gliding||anim.updraftGlow>.08)&&Math.random()<dt*(player.gliding?5:2)){
      const sn=Math.sin(player.yaw), cs=Math.cos(player.yaw);
      const fromScarf=Math.random()<.36;
      const side=fromScarf?0:(Math.random()<.5?-1:1);
      const lx=side*.62, lz=fromScarf?.42:.10, ly=fromScarf?.88:1.22;
      const gold=fromScarf||(Math.random()<.45);
      particles.push({
        x:player.x+cs*lx-sn*lz+(Math.random()-.5)*.10,
        y:player.y+ly+(Math.random()-.5)*.10,
        z:player.z+sn*lx+cs*lz+(Math.random()-.5)*.10,
        vx:-player.vx*.14+(Math.random()-.5)*.35,vy:.28+Math.random()*.35,vz:-player.vz*.14+(Math.random()-.5)*.35,
        r:gold?1.24:.64,g:gold?.98:1.22,b:gold?.52:1.18,
        size:fromScarf?1.65:1.4,life:.5+Math.random()*.22,age:0,alpha:.62,grav:-.08
      });
    }
    if(world.updrafts){
      const nightWind=tod>=.62;
      for(const u of world.updrafts){
        if(distance(player,u)<46&&Math.random()<dt*16){
          const a=clock*5+Math.random()*6.28, r=.4+Math.random()*1.3;
          particles.push({x:u.x+Math.cos(a)*r,y:terrain.height(u.x,u.z)+.2,z:u.z+Math.sin(a)*r,
            vx:-Math.sin(a)*2.2,vy:5.8+Math.random()*2.8,vz:Math.cos(a)*2.2,
            r:nightWind?.58:1.0,g:nightWind?.98:.92,b:nightWind?1.18:.66,size:1.9,life:1.1,age:0,alpha:.84,grav:-1.2});
        }
      }
    }
  }
  if(world.shards){
    world.shards.forEach((sh,i)=>{
      if(foundShards.has(i))return;
      if(sh.sky&&player.y<terrain.height(-4,-46)+8.5)return;
      if(distance(player,sh)<=2.1){
        foundShards.add(i);
        audio?.stele();
        const sy=sh.sky?terrain.height(-4,-46)+11.1:terrain.height(sh.x,sh.z)+.6;
        spawnBurst('stele',sh.x,sy,sh.z);
        tell('拾取星光碎片 ('+foundShards.size+' / '+world.shards.length+') · 左眼显迹延长至 '+trailDuration().toFixed(1)+' 秒',3.6);
      }
    });
  }
    // Christmas Tree lighting spiral-ascend & star-crown firework celebration!
    if(treeLit&&world.christmasTree){
      const ct=world.christmasTree, ty=terrain.height(ct.x,ct.z), ageTree=clock-treeFxAt;
      if(ageTree>=0&&ageTree<1.35){
        const p=ageTree/1.35, rad=2.3*(1-p)+.25, h=1.0+p*4.95;
        for(const arm of [0,Math.PI]){
          const a=p*Math.PI*6.5+arm;
          if(particles.length<renderer.maxParticles){
            particles.push({x:ct.x+Math.cos(a)*rad,y:ty+h,z:ct.z+Math.sin(a)*rad,
              vx:-Math.sin(a)*1.4,vy:1.1,vz:Math.cos(a)*1.4,
              r:arm?0.62:1.18,g:arm?1.12:.95,b:arm?.98:.48,size:2.3,life:.9,age:0,alpha:.95,grav:-.2});
          }
        }
      }else if(ageTree>=1.35&&!treePeakDone){
        treePeakDone=true;audio?.chime();
        const fwCols=[[1.2,.96,.42],[1.2,.42,.42],[.58,1.15,1.08],[1.15,.68,.88],[1.18,1.12,.92]];
        for(let i=0;i<56&&particles.length<renderer.maxParticles;i++){
          const phi=Math.acos(1-2*(i+.5)/56), th=i*2.39996, spd=2.8+Math.random()*3.2;
          const c=fwCols[i%fwCols.length];
          particles.push({x:ct.x,y:ty+5.92,z:ct.z,
            vx:Math.sin(phi)*Math.cos(th)*spd,vy:Math.cos(phi)*spd+1.4,vz:Math.sin(phi)*Math.sin(th)*spd,
            r:c[0],g:c[1],b:c[2],size:2.4+Math.random()*1.1,life:1.35+Math.random()*.55,age:0,alpha:.98,grav:2.4});
        }
      }else if(distance(player,ct)<48&&Math.random()<dt*14){
        const a=Math.random()*6.28, r=.4+Math.random()*2.2, warm=Math.random()<.65;
        particles.push({x:ct.x+Math.cos(a)*r,y:ty+1.2+Math.random()*4.7,z:ct.z+Math.sin(a)*r,
          vx:(Math.random()-.5)*.45,vy:.55+Math.random()*.55,vz:(Math.random()-.5)*.45,
          r:warm?1.1:.68,g:warm?.86:1.08,b:warm?.44:1.0,size:1.55,life:1.25,age:0,alpha:.86,grav:-.15});
      }
    }
    // Fox gift luminous ribbon arc leaping from fox to traveler's head!
    if(foxFxOrigin&&clock-foxFxAt<1.25){
      const t=(clock-foxFxAt)/1.25, u=t*t*(3-2*t);
      const sx=foxFxOrigin[0], sy=foxFxOrigin[1], sz=foxFxOrigin[2];
      const ex=player.x, ey=player.y+2.25, ez=player.z;
      const mx=sx+(ex-sx)*u, mz=sz+(ez-sz)*u, my=sy+(ey-sy)*u+Math.sin(t*Math.PI)*1.5;
      for(let k=0;k<2&&particles.length<renderer.maxParticles;k++){
        particles.push({x:mx+(Math.random()-.5)*.18,y:my+(Math.random()-.5)*.18,z:mz+(Math.random()-.5)*.18,
          vx:(Math.random()-.5)*.5,vy:.45,vz:(Math.random()-.5)*.5,
          r:k?1.18:.72,g:k?.75:1.15,b:k?.85:1.05,size:2.0,life:.65,age:0,alpha:.95,grav:.2});
      }
    }
    if(world.sluices&&openedSluices.size){
      world.sluices.forEach((s,i)=>{
        if(!openedSluices.has(i)||distance(player,s)>42)return;
        if(Math.random()<dt*9&&particles.length<renderer.maxParticles){
          const sy=terrain.height(s.x,s.z), yaw=s.yaw||0, sn=Math.sin(yaw), cs=Math.cos(yaw);
          const along=.6+Math.random()*2.2;
          particles.push({x:s.x+sn*along+(Math.random()-.5)*.4,y:sy+.28,z:s.z+cs*along+(Math.random()-.5)*.4,
            vx:sn*.8,vy:.85+Math.random()*.7,vz:cs*.8,
            r:.55,g:1.12,b:1.08,size:1.45,life:1.0,age:0,alpha:.82,grav:-.2});
        }
      });
    }
    // Gentle drifting river of stardust motes floating from 36m Astrolabe toward Musical Stone Circle at Night
    if(astrolabeRead&&!desertSealBroken&&tod>=.62&&world.astrolabe&&world.musicStones&&player.z<-145&&player.z>-340){
      const ax=world.astrolabe.x, az=world.astrolabe.z, mx=world.musicStones.x, mz=world.musicStones.z;
      if(Math.random()<dt*16&&particles.length<renderer.maxParticles){
        const t=Math.random();
        const px=ax+(mx-ax)*t+(Math.random()-.5)*4.5;
        const pz=az+(mz-az)*t+(Math.random()-.5)*4.5;
        const py=terrain.height(px,pz)+2.8+Math.sin(t*Math.PI)*5.5+(Math.random()-.5)*1.4;
        const gold=Math.random()<.45;
        particles.push({x:px,y:py,z:pz,
          vx:(mx-ax)*.08+(Math.random()-.5)*.4,vy:.35+Math.random()*.35,vz:(mz-az)*.08+(Math.random()-.5)*.4,
          r:gold?1.15:.62,g:gold?.96:1.15,b:gold?.52:1.12,size:1.55+Math.random()*.7,life:2.2+Math.random()*.8,age:0,alpha:.86,grav:-.04});
      }
    }
    // Sweeping star-gold acoustic wave flying from Musical Stone Circle -> Desert Gate (0..1.65s), shattering seal at 1.65s!
    if(desertSealBroken&&clock-sealBeamAt>=0&&world.musicStones){
      const ageSeal=clock-sealBeamAt;
      if(ageSeal<1.65){
        const t=ageSeal/1.65, u=t*t*(3-2*t);
        const sx=world.musicStones.x, sz=world.musicStones.z, ex=world.relics[1].x, ez=world.relics[1].z-.8;
        const mx=sx+(ex-sx)*u, mz=sz+(ez-sz)*u, my=terrain.height(mx,mz)+3.2+Math.sin(t*Math.PI)*7.5;
        for(let k=0;k<4&&particles.length<renderer.maxParticles;k++){
          particles.push({x:mx+(Math.random()-.5)*.55,y:my+(Math.random()-.5)*.55,z:mz+(Math.random()-.5)*.55,
            vx:(Math.random()-.5)*1.1,vy:.5+Math.random()*.9,vz:(Math.random()-.5)*1.1,
            r:k%2?1.2:.62,g:k%2?.95:1.18,b:k%2?.46:1.12,size:2.4,life:1.0,age:0,alpha:.98,grav:.25});
        }
      }else if(!sealShattered){
        sealShattered=true;
        located=true;
        audio?.reveal();audio?.calm();
        const r1=world.relics[1], ry=terrain.height(r1.x,r1.z);
        // Dramatic radial shatter of the bronze acoustic seal + golden shockwave ring!
        for(let k=0;k<52&&particles.length<renderer.maxParticles;k++){
          const phi=Math.acos(1-2*(k+.5)/52), th=k*2.39996, spd=2.8+Math.random()*4.2, gold=k%2===0;
          particles.push({x:r1.x,y:ry+2.35,z:r1.z-.8,
            vx:Math.sin(phi)*Math.cos(th)*spd,vy:Math.cos(phi)*spd+1.5,vz:Math.sin(phi)*Math.sin(th)*spd,
            r:gold?1.2:.58,g:gold?.94:1.18,b:gold?.44:1.14,size:2.4+Math.random()*1.0,life:1.45+Math.random()*.5,age:0,alpha:.98,grav:2.6});
        }
        for(let k=0;k<24&&particles.length<renderer.maxParticles;k++){
          const a=k/24*Math.PI*2;
          particles.push({x:r1.x+Math.cos(a)*.8,y:ry+.55,z:r1.z-.8+Math.sin(a)*.8,
            vx:Math.cos(a)*6.2,vy:.4,vz:Math.sin(a)*6.2,
            r:1.18,g:.96,b:.52,size:2.2,life:.95,age:0,alpha:.95,grav:.3});
        }
        tell('青铜音印在星光中应声碎裂，「圣人的左臂」于沙漠石门下显现！',6);
        hud();
      }
    }
    // RV fade-to-black cutscene completion -> spawn glowing Blue Powder Pouch at RV door!
    if(rvChecked&&!rvDropDone&&clock>=rvCutUntil-.65){
      rvDropDone=true;
      bluePouchDropped=true;
      if($('rvCurtain'))$('rvCurtain').classList.remove('show');
      const dp=rvDoorPos();
      if(dp){
        const py=terrain.height(dp.x,dp.z);
        for(let k=0;k<22&&particles.length<renderer.maxParticles;k++){
          const a=k/22*Math.PI*2;
          particles.push({x:dp.x,y:py+.35,z:dp.z,vx:Math.cos(a)*2.0,vy:1.4+Math.random()*1.2,vz:Math.sin(a)*2.0,
            r:.32,g:.92,b:1.25,size:1.8,life:1.1,age:0,alpha:.95,grav:1.6});
        }
      }
      tell('房车门前出现了一袋闪着蓝光的粉末，靠近按 E 拾取。',5);
      hud();
    }
    // Subtle pale smoke wisps rising from RV roof exhaust vent
    if(world.rv&&distance(player,world.rv)<55&&Math.random()<dt*4&&particles.length<renderer.maxParticles){
      const {x,z,yaw=-.58}=world.rv, sn=Math.sin(yaw), cs=Math.cos(yaw);
      const vx=x+.45*cs+1.45*sn, vz=z-.45*sn+1.45*cs, vy=terrain.height(x,z)+3.95;
      particles.push({x:vx,y:vy,z:vz,vx:(Math.random()-.5)*.35,vy:1.15+Math.random()*.45,vz:(Math.random()-.5)*.35,
        r:.82,g:.86,b:.90,size:2.4,life:1.8,age:0,alpha:.32,grav:-.22});
    }
    // Mini Sky Ray companion smoothly glides beside the traveler's right-rear shoulder!
    if(hasMiniRay){
      const sn=Math.sin(player.yaw), cs=Math.cos(player.yaw);
      const tx=player.x+cs*.95+sn*.85+Math.cos(clock*1.8)*.18;
      const tz=player.z+sn*.95-cs*.85+Math.sin(clock*1.8)*.18;
      const ty=player.y+1.82+Math.sin(clock*3.2)*.14+(player.gliding?.25:0);
      miniRayPos.x+=(tx-miniRayPos.x)*(1-Math.exp(-dt*5.5));
      miniRayPos.y+=(ty-miniRayPos.y)*(1-Math.exp(-dt*5.5));
      miniRayPos.z+=(tz-miniRayPos.z)*(1-Math.exp(-dt*5.5));
      miniRayPos.yaw+=moduloAngle(player.yaw-miniRayPos.yaw)*(1-Math.exp(-dt*6.5));
      if(player.gliding&&Math.random()<dt*2&&particles.length<renderer.maxParticles){
        particles.push({x:miniRayPos.x,y:miniRayPos.y-.04,z:miniRayPos.z,
          vx:(Math.random()-.5)*.3,vy:-.1,vz:(Math.random()-.5)*.3,
          r:.42,g:.96,b:1.25,size:1.25,life:.5,age:0,alpha:.55,grav:.05});
      }
    }
    // JoJo Part 2 Stone Mask awakening vortex -> dramatic shatter -> Ultimate Lifeform speed boost!
    if(maskTaken&&!maskShattered){
      const mAge=clock-maskAwakenAt;
      if(mAge>=0&&mAge<3.55){
        if(Math.random()<dt*36&&particles.length<renderer.maxParticles){
          const a=clock*8.5+Math.random()*6.28, r=.65+Math.random()*.55, crim=Math.random()<.65;
          particles.push({x:player.x+Math.cos(a)*r,y:player.y+.4+Math.random()*1.6,z:player.z+Math.sin(a)*r,
            vx:-Math.sin(a)*2.2,vy:2.4+Math.random()*1.8,vz:Math.cos(a)*2.2,
            r:crim?1.25:1.2,g:crim?.22:.92,b:crim?.36:.42,size:2.0+Math.random()*.7,life:.85,age:0,alpha:.96,grav:-.4});
        }
      }else if(mAge>=3.55){
        maskShattered=true;
        hasUltimateSpeed=true;
        unlockedSongs.add('awake');
        syncMusicSongs();
        audio?.calm();audio?.reveal();
        const sn=Math.sin(player.yaw), cs=Math.cos(player.yaw);
        const fx=player.x+sn*.28, fy=player.y+1.66, fz=player.z-cs*.28;
        for(let i=0;i<60&&particles.length<renderer.maxParticles;i++){
          const phi=Math.acos(1-2*(i+.5)/60), th=i*2.39996, spd=2.4+Math.random()*4.0;
          const kind=i%3; // 0: stone shard, 1: crimson Aja crystal, 2: golden aura
          particles.push({x:fx,y:fy,z:fz,
            vx:Math.sin(phi)*Math.cos(th)*spd,vy:Math.cos(phi)*spd+1.4,vz:Math.sin(phi)*Math.sin(th)*spd,
            r:kind===0?.62:kind===1?1.28:1.2,g:kind===0?.66:kind===1?.22:.96,b:kind===0?.64:kind===1?.38:.44,
            size:kind===0?1.8:2.3,life:1.3+Math.random()*.5,age:0,alpha:.98,grav:kind===0?4.8:2.0});
        }
        tell('石鬼面应声脱落粉碎！你获得了「究极生物」之力——移速与冲刺大幅提升，并解锁曲目：《Awake（阿姨压一压）》！',6.5);
        hud();
      }
    }
    // Crimson-gold speed trail when sprinting with Ultimate Lifeform speed boost!
    if(hasUltimateSpeed&&speedNow>8.5&&Math.random()<dt*3&&particles.length<renderer.maxParticles){
      const crim=Math.random()<.55;
      particles.push({x:player.x+(Math.random()-.5)*.45,y:player.y+.35+Math.random()*1.2,z:player.z+(Math.random()-.5)*.45,
        vx:-player.vx*.12,vy:.45,vz:-player.vz*.12,
        r:crim?1.25:1.2,g:crim?.25:.92,b:crim?.38:.44,size:1.6,life:.55,age:0,alpha:.85,grav:.2});
    }
    if(wildlife&&fauna){
    wildlife.update(fauna,dt,{player,world,terrain,tod,scanAge:clock-scanAt,scanOrigin:echo,clock,stage,particles,maxParticles:renderer.maxParticles,hasApple,hasBluePowder});
  }
  if(clock>=msgUntil)$('notice').textContent='';
}
const fixedDt=1/60;
let nextHud=0;
let musicZone='ridge';
function musicRegion(z, previous) {
  if (z <= (previous === 'spring' ? -378 : -390)) return 'spring';
  if (z < (previous === 'ridge' ? -150 : -136)) return 'road';
  return 'ridge';
}
let frozenBackdrop='';
function frame(t){
  const dt=Math.min(.075,Math.max(0,(t-last)/1000));last=t;
  const frozen=paused||panel.open||journal?.open||phase==='end';
  renderer.sampleFrame(t,frozen);
  if(frozen&&frozenBackdrop===phase&&!renderer.needsResize()){
    requestAnimationFrame(frame);
    return;
  }
  frozenBackdrop=frozen?phase:'';
  if(phase==='menu'&&!frozen){
    menuClock+=dt;
    anim.breathPhase=menuClock*1.85;
  }
  if(phase==='play'&&!paused){
    simAccum+=dt;
    while(simAccum>=fixedDt){
      simulate(fixedDt);
      simAccum-=fixedDt;
    }
    if(t>=nextHud){hud();nextHud=t+90;}
  }
  const menu=phase==='menu',now=menu?menuClock:clock;
  const basinLimitFrame=terrain.corridorWidth?terrain.corridorWidth(player.z):70;
  const edgeWrap=menu?0:clamp(Math.max(Math.abs(player.x-valleyMid(player.z))-basinLimitFrame,player.z-38,-532-player.z,0)/12.0,0,1);
  const haze=menu?0:Math.min(1,windStrengthAt(player.z)+edgeWrap*.85);
  const nightCalm=clamp((tod-.45)/.45,0,1);
  const sandWind=menu?0:clamp((-player.z-136)/36,0,1)*clamp((player.z-world.sundial.z)/14,0,1)*(1-.70*nightCalm);
  const floor=sandWind>0?terrain.height(player.x,player.z):0;
  const sandPlane=sandWind>0?[terrain.height(player.x+1,player.z)-floor,terrain.height(player.x,player.z+1)-floor,floor]:[0,0,0];
  musicZone = musicRegion(player.z, musicZone);
  audio?.setAmbient(Math.max(haze*windGustAt(now),sandWind*(.16+.06*Math.sin(now*.73))),phase==='play'&&!paused&&!ended,musicZone,tod>=.72,musicMode);
  const pose=travelerPose(now),x=3+.5*Math.sin(menuClock*.085);
  const baseView=menu?{eye:[x,terrain.height(x,20)+3.3,20],yaw:-.57+.023*Math.sin(menuClock*.065),pitch:-.12}
    :orbitView(pose,paused?0:dt);
  // Cinematic camera choreography during Desert Gate seal shatter (0..3.9s)
  let view=baseView;
  if(!menu&&desertSealBroken&&clock-sealBeamAt>=0&&clock-sealBeamAt<3.9){
    const ct=clock-sealBeamAt;
    const r1=world.relics[1], gy=terrain.height(r1.x,r1.z);
    // Gate hero close-up camera looking slightly up at the portal & shattering acoustic seal
    const drift=Math.sin(clamp((ct-1.0)/2.0,0,1)*Math.PI)*.9;
    const camEye=[r1.x+2.6-drift,gy+4.3,r1.z+9.4];
    const aim=[r1.x,gy+2.15,r1.z-.8];
    const dx=aim[0]-camEye[0], dy=aim[1]-camEye[1], dz=aim[2]-camEye[2];
    const camYaw=Math.atan2(dx,-dz), camPitch=Math.atan2(dy,Math.hypot(dx,dz));
    // Smooth ease-in (0..1.05s) -> hold on impact & Left Arm reveal (1.05..3.0s) -> smooth ease-out (3.0..3.9s)
    const inT=clamp(ct/1.05,0,1), outT=clamp((3.9-ct)/.9,0,1);
    const w=Math.min(inT*inT*(3-2*inT),outT*outT*(3-2*outT));
    view={
      eye:[
        baseView.eye[0]+(camEye[0]-baseView.eye[0])*w,
        baseView.eye[1]+(camEye[1]-baseView.eye[1])*w,
        baseView.eye[2]+(camEye[2]-baseView.eye[2])*w
      ],
      yaw:baseView.yaw+moduloAngle(camYaw-baseView.yaw)*w,
      pitch:baseView.pitch+(camPitch-baseView.pitch)*w
    };
  }
  // Cinematic camera choreography during Gobi Heart Sand-Split Reveal (0..3.6s)
  if(!menu&&sandOpenedAt!==null&&clock-heartCutAt>=0&&clock-heartCutAt<3.6){
    const ct=clock-heartCutAt;
    const h=spiral.heart, hy=terrain.height(h.x,h.z);
    const orbitDrift=Math.sin(clamp(ct/3.0,0,1)*Math.PI)*1.6;
    const camEye=[h.x+2.2-orbitDrift,hy+3.8,h.z+8.2];
    const aim=[h.x,hy+1.15,h.z];
    const dx=aim[0]-camEye[0], dy=aim[1]-camEye[1], dz=aim[2]-camEye[2];
    const camYaw=Math.atan2(dx,-dz), camPitch=Math.atan2(dy,Math.hypot(dx,dz));
    const inT=clamp(ct/.95,0,1), outT=clamp((3.6-ct)/.85,0,1);
    const w=Math.min(inT*inT*(3-2*inT),outT*outT*(3-2*outT));
    view={
      eye:[
        baseView.eye[0]+(camEye[0]-baseView.eye[0])*w,
        baseView.eye[1]+(camEye[1]-baseView.eye[1])*w,
        baseView.eye[2]+(camEye[2]-baseView.eye[2])*w
      ],
      yaw:baseView.yaw+moduloAngle(camYaw-baseView.yaw)*w,
      pitch:baseView.pitch+(camPitch-baseView.pitch)*w
    };
  }
  marksAligned=!menu&&readAlignment(view);
  const activeRelic=visibleRelic();
  const relicPos=activeRelic?[activeRelic.x,terrain.height(activeRelic.x,activeRelic.z)+.72,activeRelic.z]:[0,-999,0];
  const firePos=world.campfire?[world.campfire.x,terrain.height(world.campfire.x,world.campfire.z)+.38,world.campfire.z]:[0,-999,0];
  const sundialPos=world.sundial?[world.sundial.x,terrain.height(world.sundial.x,world.sundial.z)+1.15,world.sundial.z]:[0,-999,0];
  const gatePos=[world.relics[1].x,terrain.height(world.relics[1].x,world.relics[1].z),world.relics[1].z-.8];
  const edgeCol=surfaceKind(player.x,player.z)==='snow'?[.84,.90,.96]:[.88,.75,.56];
  const windAge=clock-windAt;
  const riftOpen=riftOpening();
  const c={...view,chest:pose.chest,heartPulse:stage===3?heartbeatPulse():0,riftOpen,time:now,haze,sandWind,sandPlane,tod:menu?0:tod,firePos,sundialPos,gatePos,edgeWrap,edgeCol,particles,relicPos,
    scanAge:clock-scanAt,scanOrigin:echo,traveler:pose.origin,travelerVel:[player.vx||0,player.vy||0,player.vz||0],feet:pose.feet,
    shadowY:footing(player.x,player.z,player.y+.03)};
  travelerVertices.length=0;
  travelerRig.geometry(travelerVertices,pose);
  renderer.updateMesh(meshes.traveler,travelerVertices);
  if(renderer.beginShadow(c,t)){
    renderer.drawShadow(meshes.stat);
    renderer.drawShadow(meshes.foliage,7);
    renderer.drawShadow(meshes.traveler,6,pose.origin,-player.yaw);
    if(hasFoxHat)renderer.drawShadow(meshes.foxHat,6,pose.foxOffset,...pose.angles);
  }
  renderer.begin(c);
  const springAge=springAwake?clock-finishAt:0;
  const seep=clamp((springAge-.48)/1.24,0,1);
  const fill=clamp((springAge-1.72)/2.5,0,1);
  const channelFill=clamp((springAge-4.22)/3.48,0,1);
  renderer.setSpring(world.spring,fill,seep,channelFill);
  renderer.draw(meshes.stat);
  renderer.drawFootprints(footprints,c);
  renderer.draw(meshes.foliage,7);
  if(meshes.flame&&world.campfire)renderer.draw(meshes.flame,8,[world.campfire.x,terrain.height(world.campfire.x,world.campfire.z)+.06,world.campfire.z],now*.6);
  if(meshes.flame&&tod>.35){
    for(const side of [-1,1]){
      const bx=world.relics[1].x+side*2.40, bz=world.relics[1].z+1.05;
      renderer.draw(meshes.flame,8,[bx,terrain.height(bx,bz)+.52,bz],now*.8+side);
    }
  }
  if(meshes.sundialHand&&world.sundial){
    const sd=world.sundial;
    renderer.draw(meshes.sundialHand,0,[sd.x,terrain.height(sd.x,sd.z)+.98,sd.z],-(menu?0:tod)*Math.PI*1.35);
  }
  if(meshes.bird){
    for(let i=0;i<8;i++){
      const ang=now*(.16+i*.015)+i*1.1, r=24+i*5, bx=Math.cos(ang)*r, bz=-30-i*32+Math.sin(ang)*r;
      renderer.draw(meshes.bird,6,[bx,terrain.height(bx,bz)+18+Math.sin(now*.9+i)*2.5,bz],-ang,0,.18*Math.sin(now*2.2+i));
    }
  }
  if(meshes.tumbleweed){
    for(let i=0;i<2;i++){
      const tx=-26+((now*2.6+i*29)%56), tz=-105-i*42+Math.sin(now*.9+i)*4;
      const ty=terrain.height(tx,tz)+.36+Math.abs(Math.sin(now*4.2+i))*.20;
      renderer.draw(meshes.tumbleweed,0,[tx,ty,tz],now*1.3,now*2.8,0);
    }
  }
  if(meshes.shard&&world.shards){
    world.shards.forEach((sh,i)=>{
      if(foundShards.has(i))return;
      const shY=sh.sky?terrain.height(-4,-46)+10.5:(surfaces?footing(sh.x,sh.z,terrain.height(sh.x,sh.z)+3.5):terrain.height(sh.x,sh.z));
      renderer.draw(meshes.shard,2,[sh.x,shY+.58+Math.sin(now*2.4+i)*.12,sh.z],now*1.4);
    });
  }
  if(meshes.astrolabeRing&&world.astrolabe){
    const as=world.astrolabe, ay=terrain.height(as.x,as.z)+8.2;
    renderer.draw(meshes.astrolabeRing,tod>=.62?4:0,[as.x,ay,as.z],now*.14+tod*Math.PI,.42+Math.sin(now*.25)*.12,now*.09);
  }
  if(meshes.starBridge&&tod>=.62){
    renderer.draw(meshes.starBridge,4,[0,0,0],0);
  }
  if(activeRelic){
    const r=activeRelic,rise=stage===2?clamp((clock-sandOpenedAt-uncoverTime)/.48,0,1):1;
    renderer.draw(meshes.items[stage],stage+1,[r.x,terrain.height(r.x,r.z)+.06+rise*(.50+Math.sin(now*1.8+stage)*.13),r.z],now*.7);
  }
  if(!menu&&distance(player,spiral.heart)<76){
    const t1=sandStage>=1?clamp((clock-layer1OpenAt)/1.25,0,1):0, open1=t1*t1*(3-2*t1);
    const t2=sandOpenedAt===null?0:clamp((clock-sandOpenedAt)/uncoverTime,0,1), open2=t2*t2*(3-2*t2);
    for(let k=0;k<4;k++){
      const ang=(k+.5)*(Math.PI/2), dx=Math.cos(ang), dz=Math.sin(ang);
      renderer.draw(meshes.outerPetals[k],14,[dx*2.25*open1,-.18*open1,dz*2.25*open1]);
      renderer.draw(meshes.innerPetals[k],14,[dx*1.58*open2,-.15*open2,dz*1.58*open2]);
    }
    // Layer 0 (ground cyan spiral half + floating golden spiral half) — no bobbing so the join snaps with pixel precision!
    if(marksSeen===3&&sandStage===0){
      const lit0=marksAligned||alignScore>.65;
      renderer.draw(meshes.groundRunes[0],lit0?4:12,[0,0,0],0);
      renderer.draw(meshes.floatRunes[0],lit0?4:12,[0,0,0],0);
    }
    // Layer 1 (sunken cyan spiral half + elevated golden spiral half) — snaps cleanly from 4.5m High Overlook!
    if(sandStage>=1&&open2<.85){
      const lit1=sandStage===1&&(marksAligned||highAlignScore>.65);
      renderer.draw(meshes.groundRunes[1],lit1||open2>0?4:12,[0,0,0],0);
      if(sandStage===1)renderer.draw(meshes.floatRunes[1],lit1?4:12,[0,0,0],0);
    }
  }
  if(world.gobiWheels&&meshes.windWheelRotor){
    world.gobiWheels.forEach((wh,i)=>{
      const wy=terrain.height(wh.x,wh.z)+2.32, locked=wheelStep[i]===0;
      renderer.draw(meshes.windWheelRotor,locked?2:0,[wh.x,wy,wh.z],wheelAngle[i]);
      if((locked||wheelSeen)&&meshes.windWheelVeins?.[i]){
        renderer.draw(meshes.windWheelVeins[i],locked?4:12,[0,0,0],0);
      }
    });
  }
  const age=clock-scanAt,visDur=trailDuration();
  if(trackingTrail()&&trailLitAt!==null&&age<visDur){
    const gl=renderer.gl;
    gl.uniform3f(renderer.scene.u.trailWindow,trailIndex,age*(3.5/visDur),dialPrint);
    renderer.draw(meshes.oldTracks,9);
  }else if(stage===1&&!trackingTrail()&&age<visDur){
    renderer.gl.uniform3f(renderer.scene.u.trailWindow,-1,0,0);
    renderer.draw(meshes.oldTracks,9);
    drawTrail(world.signs,world.relics[1],age);
  }
  if(!menu&&Math.abs(player.z+190)<48){
    for(const veil of meshes.sandVeils)renderer.draw(veil,10);
    if(riftSeen&&!passed&&windAge>=calmDuration){
      const z=-189.7;
      renderer.draw(meshes.glyph,4,[world.pass.x,terrain.height(world.pass.x,z)+.83,z],0);
    }
  }
  if(stage===3&&distance(player,world.lastTrack)<5.5)renderer.draw(meshes.lastPrint,11);
  if(stage===2&&passed&&sandOpenedAt===null&&age<3.5)drawTrail(world.carvings,spiral.bank,age);
  if(springAwake){
    renderer.draw(meshes.water,5,[0,fill*.14,0]);
    if(channelFill>0)renderer.draw(meshes.channel,19);
    if(meshes.oasisBlooms&&finaleSluices.length>0){
      const bloomT=clamp((springAge-2.0)/2.6,0,1);
      const lift=bloomT*bloomT*(3-2*bloomT);
      for(let t=0;t<Math.min(finaleSluices.length,meshes.oasisBlooms.length);t++){
        if(lift>.01)renderer.draw(meshes.oasisBlooms[t],0,[0,-0.65*(1-lift),0],0);
      }
    }
  }
  if(meshes.prismCores&&meshes.prismCores.length){
    for(let i=0;i<meshes.prismCores.length;i++){
      const lit=litPrisms.has(i);
      const bob=Math.sin(now*2.4+i*1.8)*.08;
      renderer.draw(meshes.prismCores[i],lit?4:0,[0,bob,0],0);
      if(lit&&meshes.prismBeams?.[i])renderer.draw(meshes.prismBeams[i],4,[0,0,0],0);
    }
  }
  if(litPrisms.size>=2&&meshes.towerAwakenBeam){
    renderer.draw(meshes.towerAwakenBeam,4,[0,0,0],0);
  }
  if(stage===0&&litPrisms.size<2&&meshes.eyeIceSeal){
    renderer.draw(meshes.eyeIceSeal,2,[0,0,0],0);
  }
  if(!sealShattered&&meshes.desertGateSeal){
    const vibrate=desertSealBroken?Math.sin(now*38)*.16:Math.sin(now*1.8)*.10;
    renderer.draw(meshes.desertGateSeal,4,[0,vibrate,0],0);
  }
  if(world.sluices&&meshes.sluiceDoor&&meshes.sluiceWheel){
    world.sluices.forEach((s,i)=>{
      const sy=terrain.height(s.x,s.z), yaw=s.yaw||0, sn=Math.sin(yaw), cs=Math.cos(yaw);
      const open=openedSluices.has(i);
      const rawT=open?clamp((clock-sluiceOpenAt[i])/1.45,0,1):0;
      const ease=rawT*rawT*(3-2*rawT);
      renderer.draw(meshes.sluiceDoor,0,[s.x,sy+ease*1.28,s.z],yaw);
      renderer.draw(meshes.sluiceWheel,open?2:0,[s.x+sn*.96,sy+1.34,s.z+cs*.96],yaw,0,ease*Math.PI*5);
      if(meshes.sluiceRunes?.[i])renderer.draw(meshes.sluiceRunes[i],open?4:0,[0,0,0],0);
    });
  }
  if(meshes.treeLights&&world.christmasTree){
    renderer.draw(meshes.treeLights,treeLit?4:0,[0,0,0],0);
  }
  if(meshes.musicStoneGlows&&meshes.musicStoneGlows.length){
    for(let i=0;i<meshes.musicStoneGlows.length;i++){
      const ageHit=clock-stoneHitAt[i], lit=ageHit>=0&&ageHit<.95;
      const bounce=lit?Math.sin(clamp(ageHit/.95,0,1)*Math.PI)*.16:0;
      renderer.draw(meshes.musicStoneGlows[i],lit?4:0,[0,bounce,0],0);
    }
  }
  if(hasApple&&meshes.appleMesh&&!menu){
    const sn=Math.sin(player.yaw), cs=Math.cos(player.yaw);
    const ax=player.x+cs*.42-sn*.38, az=player.z+sn*.42+cs*.38;
    renderer.draw(meshes.appleMesh,2,[ax,player.y+1.05+Math.sin(now*3.4)*.05,az],now*1.2);
  }
  if(bluePouchDropped&&meshes.bluePouchMesh){
    const dp=rvDoorPos();
    if(dp)renderer.draw(meshes.bluePouchMesh,4,[dp.x,terrain.height(dp.x,dp.z)+.16+Math.sin(now*3.2)*.06,dp.z],now*.9);
  }
  if(hasBluePowder&&meshes.bluePouchMesh&&!menu){
    const sn=Math.sin(player.yaw), cs=Math.cos(player.yaw);
    const px=player.x-cs*.42-sn*.38, pz=player.z-sn*.42+cs*.38;
    renderer.draw(meshes.bluePouchMesh,4,[px,player.y+1.05+Math.sin(now*3.6)*.05,pz],now*1.4);
  }
  if(hasMiniRay&&meshes.miniRayMesh&&!menu){
    renderer.draw(meshes.miniRayMesh,4,[miniRayPos.x,miniRayPos.y,miniRayPos.z],-miniRayPos.yaw,Math.sin(now*2.6)*.10,Math.sin(now*3.4)*.18);
  }
  if(world.sarcophagus&&meshes.sarcLidMesh){
    const sc=world.sarcophagus, sy=terrain.height(sc.x,sc.z), yaw=sc.yaw||.42, sn=Math.sin(yaw), cs=Math.cos(yaw);
    const tLid=sarcOpen?clamp((clock-sarcOpenAt)/1.15,0,1):0, slide=tLid*tLid*(3-2*tLid);
    renderer.draw(meshes.sarcLidMesh,0,[sc.x+cs*1.28*slide,sy-.18*slide,sc.z-sn*1.28*slide],yaw,0,-slide*.22);
    if(sarcOpen&&!maskTaken&&meshes.stoneMaskMesh){
      renderer.draw(meshes.stoneMaskMesh,4,[sc.x,sy+.98+Math.sin(now*2.8)*.08,sc.z],yaw+now*.6,.15,0);
    }
  }
  if(wildlife&&fauna&&meshes.faunaMeshes){
    wildlife.draw(fauna,meshes.faunaMeshes,renderer,now,menu?0:tod);
  }
  const cameraDistance=Math.hypot(view.eye[0]-pose.origin[0],view.eye[1]-pose.origin[1]-1.50,view.eye[2]-pose.origin[2]);
  const nearAvatar=menu?0:clamp((.95-cameraDistance)/.57,0,1);
  if(nearAvatar<1){
    if(nearAvatar>0)renderer.fadeAvatar(nearAvatar*nearAvatar*(3-2*nearAvatar));
    if(maskTaken&&!maskShattered&&meshes.stoneMaskMesh&&!menu){
      const shake=clock-maskAwakenAt>2.6?Math.sin(now*48)*.03:0;
      renderer.draw(meshes.stoneMaskMesh,4,[pose.face[0]+shake,pose.face[1],pose.face[2]],...pose.angles);
    }
    renderer.draw(meshes.traveler,6,pose.origin,-player.yaw);
    if(hasFoxHat)renderer.draw(meshes.foxHat,6,pose.foxOffset,...pose.angles);
    if(nearAvatar>0)renderer.fadeAvatar(0);
  }
  renderer.finish(c,meshes.blowingSand);requestAnimationFrame(frame);
}
$('start').onclick=start;$('help').onclick=()=>showPanel('help');if($('menuJournal'))$('menuJournal').onclick=()=>openJournal();if($('gameJournal'))$('gameJournal').onclick=()=>openJournal();$('pause').onclick=()=>showPanel('pause');$('close').onclick=()=>hidePanel();if($('mute'))$('mute').onclick=toggleMute;
if($('journalClose'))$('journalClose').onclick=()=>closeJournal();
if($('jPrev'))$('jPrev').onclick=()=>switchJournalTab(journalTab-1);
if($('jNext'))$('jNext').onclick=()=>switchJournalTab(journalTab+1);
document.querySelectorAll('.j-tab').forEach(btn=>btn.addEventListener('click',()=>switchJournalTab(Number(btn.dataset.jtab))));
if(journal)journal.addEventListener('cancel',e=>{e.preventDefault();closeJournal();});
if($('musicExit'))$('musicExit').onclick=()=>setMusicMode(false);
if($('musicAutoBtn'))$('musicAutoBtn').onclick=e=>{e.stopPropagation();audio?.ensure();if(autoPlay)stopAutoPlay();else startAutoPlay();};
if($('musicSong'))$('musicSong').onchange=()=>{if(autoPlay)startAutoPlay($('musicSong').value);};
if($('musicBar')){
  $('musicBar').querySelectorAll('.m-key').forEach(btn=>btn.addEventListener('pointerdown',e=>{e.stopPropagation();audio?.ensure();playMusicNote(Number(btn.dataset.note));}));
  $('musicBar').querySelectorAll('.m-reg').forEach(btn=>btn.addEventListener('pointerdown',e=>{e.stopPropagation();audio?.ensure();setMusicReg(Number(btn.dataset.reg));}));
}
panel.addEventListener('cancel',e=>{e.preventDefault();if(page!=='end'&&page!=='error')hidePanel();});
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='Tab'){
    if(ended||page==='error')return;
    e.preventDefault();
    if(e.repeat)return;
    audio?.ensure();
    if(journal?.open)closeJournal();else openJournal();
    return;
  }
  if(journal?.open){
    if(e.repeat)return;
    if(e.code==='ArrowLeft'||e.code==='KeyA'){e.preventDefault();switchJournalTab(journalTab-1);return;}
    if(e.code==='ArrowRight'||e.code==='KeyD'){e.preventDefault();switchJournalTab(journalTab+1);return;}
    const tabNum=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if(tabNum){switchJournalTab(Number(tabNum[1])-1);return;}
    return;
  }
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&phase==='play'&&!panel.open)e.preventDefault();
  if(e.repeat)return;
  audio?.ensure();
  if(e.code==='KeyV'&&phase==='play'&&!panel.open&&!ended){toggleMute();return;}
  if(e.code==='KeyH'){if(ended||page==='error')return;if(page==='help')hidePanel();else showPanel('help');return;}
  if(panel.open||phase!=='play'||ended)return;
  if(nearMusicStones()){
    const numMatch=/^(?:Digit|Numpad)([1-7])$/.exec(e.code);
    if(numMatch){playMusicNote(Number(numMatch[1])-1);return;}
    if(e.code==='KeyZ'){setMusicReg(0);return;}
    if(e.code==='KeyX'){setMusicReg(1);return;}
    if(e.code==='KeyC'){setMusicReg(2);return;}
    if(e.code==='BracketLeft'||e.code==='Minus'){setMusicReg(musicReg-1);return;}
    if(e.code==='BracketRight'||e.code==='Equal'){setMusicReg(musicReg+1);return;}
    if(e.code==='Escape'&&musicMode){setMusicMode(false);return;}
  }
  if(e.code==='Space')player.jumpUntil=clock+.11;
  keys.add(e.code);if(e.code==='KeyE')collect();if(e.code==='KeyT')toggleTimeOfDay();if(e.code==='KeyQ'||e.code==='KeyF')ability(e.code);if(e.code==='Escape')showPanel('pause');
});
document.addEventListener('keyup',e=>keys.delete(e.code));
function look(dx,dy){orbit.yaw+=dx*.0022;orbit.pitch=clamp(orbit.pitch-dy*.0022,-1.12,.22);}
canvas.addEventListener('pointerdown',e=>{if(phase!=='play'||paused||ended||e.button!==0)return;if(document.pointerLockElement!==canvas){drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);}});
canvas.addEventListener('lostpointercapture',()=>{drag=null;});
canvas.addEventListener('wheel',e=>{
  if(phase!=='play'||paused||ended)return;
  e.preventDefault();
  const units=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
  orbit.zoom=clamp(orbit.zoom*Math.exp(clamp(e.deltaY*units*.0012,-.65,.65)),3.2,9);
},{passive:false});
document.addEventListener('pointermove',e=>{if(phase!=='play'||paused||ended)return;if(document.pointerLockElement===canvas)look(e.movementX,e.movementY);else if(drag){look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY];}});
document.addEventListener('pointerup',()=>{drag=null;});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===canvas){ignoreUnlock=false;return;}if(ignoreUnlock){ignoreUnlock=false;return;}if(phase==='play'&&!paused&&!ended)showPanel('pause');});
function suspend(){keys.clear();if(phase==='play'&&!paused&&!ended)showPanel('pause');}
window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();showPanel('error');$('sheetBody').textContent='图形设备连接中断，请重新加载场景。';button('重新加载',()=>location.reload(),true);});
scene('menu');
try{renderer=new window.TracesRenderer(canvas);meshes=createMeshes();reset();requestAnimationFrame(frame);}catch(err){showPanel('error');$('sheetBody').textContent=err.message;console.error(err);button('重新加载',()=>location.reload(),true);}
})();
