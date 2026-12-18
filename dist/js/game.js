(function(){
"use strict";
const $=id=>document.getElementById(id),canvas=$('landscape'),panel=$('panel');
  // Keep the screen controls independent of the physical keyboard. Each finger
  // owns its original role through moves, overlaps and individual cancellations.
  let touchMode=matchMedia('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints>0&&matchMedia('(hover: none)').matches);
  const pad={forward:0,side:0,run:false,jump:false,stick:null,look:new Map(),actions:new Map()};
  const stickArea=$('stickArea'),stickBase=$('stickBase'),stickCap=$('stickCap');
  const touchHelp='<h3>建议横屏，双手操作</h3><dl class="sheet-kbd">'+
    '<dt>左手摇杆</dt><dd>轻推慢走，推过外圈奔跑。松开停步。</dd>'+
    '<dt>空白画面</dt><dd>单指滑动转动镜头，双指捏合或张开调整距离。把罗盘上的金色标记移到中间。</dd>'+
    '<dt>跳跃</dt><dd>在风柱里起跳，按住可在下落时滑翔。用摇杆控制方向，松开跳跃收起披风。</dd></dl>'+
    '<h3>探索与解谜</h3><dl class="sheet-kbd">'+
    '<dt>金色按钮</dt><dd>靠近时出现。去篝火旁点「星夜」，之后用「昼夜」切换时辰。</dd>'+
    '<dt>显迹与回旋</dt><dd>取回遗物后解锁。靠近风轮可顺转、逆转和试风。</dd>'+
    '<dt>石阵</dt><dd>点「演奏」进入，选好音区再点琴键。卡住时可查看指法或自动演奏。</dd>'+
    '<dt>日志与暂停</dt><dd>右上角可查目标、保存进度和调画质。</dd></dl>';
  function screenText(text){
    if(!touchMode||!text)return text;
    return text.replace(/(北翼|西翼|东翼) · Q 看刻度，F 转向，E 试风/g,'$1 · 对准青色刻度后点「试风」')
      .replace(/按键与贴士/g,'触屏与贴士')
      .replace(/W A S D 移动.*$/,'轻推左侧摇杆慢走，推过外圈奔跑。滑动画面转动镜头，双指缩放。在风柱中按住「跳跃」可高跃并滑翔。')
      .replace(/靠近遗物、石碑.*$/,'靠近物件，点金色按钮互动。在篝火、日晷或星仪旁点「昼夜」改变时辰。')
      .replace(/按 Q 启用左眼.*$/,'点「显迹」使用左眼，点「回旋」使用左臂。在音乐石阵点选音区和琴键。')
      .replace(/按 Tab 翻开或合上.*$/,'右上角可翻开日志、切换声音或暂停。点页签切换章节，点右上角的 × 合上日志。')
      .replace(/F 顺转，按住 Shift 再按 F 逆转/g,'点「顺转」或「逆转」调整指针')
      .replace(/F (?:转向|拨转)/g,'顺转或逆转').replace(/(?:按 )?E 试风/g,'点「试风」')
      .replace(/用 Q、F/g,'用「显迹」和「回旋」').replace(/按 Tab ?/g,'点「日志」')
      .replace(/按 T 呼唤星夜/g,'点「星夜」').replace(/按一次 T/g,'点一次「昼夜」').replace(/按 T ?/g,'点「昼夜」')
      .replace(/按 Q 显出/g,'点「显迹」查看').replace(/按 Q 显迹/g,'点「显迹」').replace(/(?:按 |用 )?Q ?(?=[\u4e00-\u9fff，。、])/g,'点「显迹」')
      .replace(/按 F ?/g,'点「回旋」').replace(/靠近棱镜按 E（/g,'靠近并点亮棱镜（').replace(/按 E（/g,'点亮棱镜（').replace(/按 E(?=[。，]|$)/g,'点金色按钮')
      .replace(/按 E ?/g,'').replace(/按住空格/g,'按住「跳跃」').replace(/按(?:空格| Space) ?/g,'按住「跳跃」')
      .replace(/靠近东桥棱镜点金色按钮/g,'靠近东桥棱镜，点「点亮」').replace(/，点亮。/g,'，点「点亮」。')
      .replace(/（[WASD]）/g,'');
  }
  function mobilePage(page){
    const walker=document.createTreeWalker(page,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const label=screenText(node.data);
      if(label!==node.data)node.data=label;
    }
  }
  function initTouchUI(){
    document.documentElement.classList.toggle('touch-ui',touchMode);
    if(touchMode)$('earNotes').textContent='中音  1 · 3 · 5　→　高音  1';
  }
  function resetStick(){
    pad.stick=null;pad.forward=pad.side=0;pad.run=false;
    stickCap.style.transform='';stickArea.classList.remove('moving','running');
  }
  function clearFingers(){
    if(pad.stick)resetStick();
    pad.look.clear();
    for(const b of pad.actions.values())b.classList.remove('held');
    if(pad.jump)player.jumpUntil=-1;
    pad.actions.clear();pad.jump=false;
  }
  function updateStick(e){
    const {x,y,r}=pad.stick;
    let dx=(e.clientX-x)/r,dy=(e.clientY-y)/r;
    const length=Math.hypot(dx,dy);
    // Snap the main axes a little for the narrow bridge and the altar steps.
    if(Math.abs(dx)<Math.abs(dy)*.14)dx=0;
    if(Math.abs(dy)<Math.abs(dx)*.14)dy=0;
    const n=Math.hypot(dx,dy)||1,power=clamp((length-.13)/.79,0,1);
    pad.forward=-dy/n*power;pad.side=dx/n*power;
    pad.run=length>(pad.run?1.12:1.33);
    stickArea.classList.toggle('running',pad.run);
    const offset=Math.min(length,pad.run?1.2:1)*r/n;
    stickCap.style.transform='translate3d('+dx*offset+'px,'+dy*offset+'px,0)';
  }
  function canTouchPlay(){
    return touchMode&&phase==='play'&&!paused&&!musicMode&&!inStoryShot()&&!panel.open&&!journal.open;
  }
  function fingerMove(e){
    const id=e.pointerId;
    if(pad.stick?.id===id){updateStick(e);return;}
    const finger=pad.look.get(id);
    if(!finger)return;
    const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
    if(pad.look.size===2){
      const [a,b]=pad.look.values(),other=a===finger?b:a;
      const from=Math.hypot(other.x-finger.x,other.y-finger.y),to=Math.hypot(other.x-e.clientX,other.y-e.clientY);
      if(from>16&&to>16)orbit.zoom=clamp(orbit.zoom*from/to,3.2,9);
    }else{
      const span=Math.min(innerWidth,innerHeight);
      orbit.yaw+=dx*clamp(3.9/span,.0045,.011);
      orbit.pitch=clamp(orbit.pitch-dy*clamp(2.25/span,.003,.007),-1.12,.22);
    }
    finger.x=e.clientX;finger.y=e.clientY;
  }
  function fingerUp(e){
    const id=e.pointerId,b=pad.actions.get(id);
    if(pad.stick?.id===id)resetStick();
    pad.look.delete(id);
    if(!b)return;
    pad.actions.delete(id);b.classList.remove('held');
    if(b.id==='leap'){
      pad.jump=false;
      if(e.type==='pointercancel')player.jumpUntil=-1;
    }
  }
  function pressAction(b){
    switch(b.id){
      case 'leap':player.jumpUntil=clock+.15;pad.jump=true;break;
      case 'touchT':toggleTimeOfDay();break;
      case 'touchE':collect();break;
      case 'touchQ':ability('KeyQ');break;
      case 'touchF':ability('KeyF');break;
      case 'touchBack':ability('KeyF',true);break;
    }
  }
  function touchDown(e){
    if(!canTouchPlay()||e.button!==0)return;
    const target=e.currentTarget,id=e.pointerId;
    if(target===canvas&&e.pointerType!=='touch')return;
    e.preventDefault();
    if(target===canvas){
      if(pad.look.size>=2)return;
      pad.look.set(id,{x:e.clientX,y:e.clientY});
    }else if(target===stickArea){
      if(pad.stick)return;
      const box=stickBase.getBoundingClientRect();
      pad.stick={id,x:box.left+box.width/2,y:box.top+box.height/2,r:box.width*.34};
      stickArea.classList.add('moving');updateStick(e);
    }else{
      if(target.hidden||target.classList.contains('held'))return;
      pad.actions.set(id,target);target.classList.add('held');
    }
    target.setPointerCapture(id);
    if(pad.actions.has(id))pressAction(target);
  }
  function setupFingers(){
    initTouchUI();
    // Browsers don't always synthesize a click from the second finger.
    // A tap on the toolbar should still work while the left thumb is walking.
    for(const b of document.querySelectorAll('.playtools button')){
      let secondary=-1;
      b.addEventListener('pointerup',e=>{
        if(e.pointerType!=='touch'||e.isPrimary||!canTouchPlay())return;
        const r=b.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
        secondary=e.pointerId;b.click();
      });
      b.addEventListener('click',e=>{
        if(e.isTrusted&&e.pointerId===secondary&&secondary>=0)e.stopImmediatePropagation();
      },true);
    }
    // A convertible can report a mouse as its primary device until first contact.
    document.addEventListener('pointerdown',e=>{
      if(!touchMode&&e.pointerType==='touch'){
        touchMode=true;drag=null;unlock();initTouchUI();
        if(renderer)renderer.qualityLevel(renderer.preference);
        if(phase==='play')hud();
        if(tour.active){$('skipFilm').textContent='跳至片尾';$('leaveFilm').hidden=tour.done;}
      }
    },true);
    for(const target of [canvas,stickArea,...$('actionArc').querySelectorAll('button')]){
      target.addEventListener('pointerdown',touchDown);
      target.addEventListener('contextmenu',e=>{if(touchMode)e.preventDefault();});
      target.addEventListener('lostpointercapture',fingerUp);
    }
    document.addEventListener('pointermove',fingerMove,{passive:true});
    document.addEventListener('pointerup',fingerUp,true);
    document.addEventListener('pointercancel',fingerUp,true);
    window.addEventListener('resize',clearFingers);
    window.addEventListener('pagehide',clearFingers);
  }
  function syncFingers(prompt,shot,byAltar){
    if(shot||musicMode){clearFingers();return '';}
    const show=(id,label)=>{
      const b=$(id);
      if(b.hidden===!!label)b.hidden=!label;
      if(label&&b.lastElementChild.textContent!==label)b.lastElementChild.textContent=label;
      return b;
    };
    const wheel=passed&&stage===2&&sandOpenedAt===null&&nearGobiWheel();
    const turning=wheel&&!wheelLatched[wheel.i];
    const verb=prompt.match(/<kbd>E<\/kbd>\s*(..)/)?.[1];
    const anchor=nearTimeAnchor();
    const firstNight=anchor?.obj===world.campfire&&!prologue.invoked&&stage===0&&!hasDeveloperKey;
    const timeKey=prompt.includes('<kbd>T</kbd>')||anchor&&verb&&verb!=='解读';
    show('touchE',verb&&({进入:'演奏',试着:'取回',喂给:'喂食',试风:'试风'}[verb]||verb));
    show('touchT',timeKey&&(firstNight?'星夜':'昼夜')).classList.toggle('beside',!!verb);
    show('leap',player.gliding?'滑翔':!player.grounded&&pad.jump?'御风':'跳跃');
    const wait=Math.ceil(4-(clock-scanAt));
    show('touchQ',(stage>=1||hasDeveloperKey)&&(wait>0?wait+'秒':'显迹')).classList.toggle('resting',wait>0);
    const windWait=passed?0:Math.ceil(distance(player,world.pass)<=riftReach?calmCooldown-(clock-windAt):4-(clock-boostAt));
    const windButton=show('touchF',(stage>=2||hasDeveloperKey)&&(turning?'顺转':windWait>0?windWait+'秒':'回旋'));
    windButton.classList.toggle('resting',windWait>0);
    windButton.classList.toggle('aligned',!!byAltar&&marksAligned);
    show('touchBack',turning&&'逆转');
    if(firstNight)return '点「星夜」唤醒星桥';
    if(turning)return wheelStep[wheel.i]===0?'点「试风」锁定风轮':'转动指针，对准青色刻度';
    if(prompt.includes('W A S D'))return '左侧摇杆走向篝火 · 滑动画面转视角';
    if(prompt.includes('Space')){
      if(prompt.startsWith('松开'))return '松开摇杆和跳跃，落到桥面';
      if(player.gliding)return '向前推摇杆，飞向桥面';
      return player.grounded?'按住「跳跃」乘风而起':'按住「跳跃」展开滑翔';
    }
    if(timeKey&&!verb)return anchor.label+' · 点「昼夜」切换时辰';
    return screenText(prompt.replace(/<\/?kbd>/g,'').replace(/^E /,''));
  }
const terrain=window.TracesTerrain,landmarks=window.TracesLandmarks,wildlife=window.TracesWildlife;
const spiral=window.TracesSpiral;
const travelerRig=window.TracesTraveler,travelerVertices=[];
const barriers=[];
const world={
  height:terrain.height,
  spawn:{x:-6.9,z:-10.7},
  developerKey:{x:27,z:13},
  relics:[{x:-16,z:-78},{x:22,z:-304},spiral.heart],
  spring:{x:-10,z:-508,scale:1.65},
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
    {x:-14.95,z:-35.8,label:'西桥上升风柱',snowBridge:true},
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
    {x:-36,z:-46,title:'冰川断桥西阶',note:'先在雪地篝火旁按 T 切至夜晚，再乘西侧风柱登桥。入夜后，星桥会连起断口，两座棱镜才会回应。'},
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
    {x:10,z:-8,yaw:-.35,title:'雪脊铭文',note:'“大旱那年，守渠人把最后一壶水背上了山。雪落了一夜，他的脚印却没消失。后来我们才知道，他把能看见水路的左眼留在了塔下。”'},
    {x:-18,z:-234,yaw:.45,title:'商道石碑',note:'“那只手推开了第一道闸。沙暴卷走了他的左臂，石门却记住了他敲闸的四声。星仪入夜，你也能听见。”'},
    {x:6,z:-432,yaw:-.28,title:'星纹刻石',note:'“人们尊他为圣人。他只说，水该流到每一户门前。三道风脉沉寂后，祭坛下仍有一颗心，守着他没走完的路。”'}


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
// Index separate sections, so a save from the earlier caravan trail can resume by position.
const nearestPrint=(p,from=0,to=pilgrimTracks.length-1)=>{
  let best=from,min=Infinity;
  for(let i=from;i<=to;i++){
    const pt=pilgrimTracks[i],d=(pt.x-p.x)**2+(pt.z-p.z)**2;
    if(d<min){min=d;best=i;}
  }
  return best;
};
const astroEnd=nearestPrint({x:-30,z:-221}),ringEnd=nearestPrint({x:32,z:-246});
let trailIndex=0,trailScanned=false,trailLitAt=null,dialReached=false,trailHint=null,lastPathCue=-40,seenGorge=false;
function nearAstro(){return distance(player,world.astrolabe)<=8}
function needsNight(){return astrolabeRead&&!desertSealBroken&&targetTod<.72}
function trackingTrail(){return stage===1&&!astrolabeRead&&!armSealSeen&&!desertSealBroken}
function desertClue(){
  if(player.z>-120)return trailLitAt===null?'观测塔东侧 · 按 Q 看脚印':'跟随脚印穿过经幡峡口';
  if(player.z>-154)return '峡口 · 望向西南的巨型星环';
  if(player.z<-235)return '沙海西侧 · 去巨型星仪';
  return player.z>-198?'按 Q 显出脚印 · 往西南的星仪走':'从水闸西侧走进星环 · 可顺路开闸';
}
function updateTrail(){
  trailHint=null;
  if(stage!==1||needsNight()||(!astrolabeRead&&nearAstro()))return;
  const first=desertSealBroken?ringEnd:astrolabeRead?astroEnd:0;
  const last=desertSealBroken?pilgrimTracks.length-1:astrolabeRead?ringEnd:astroEnd;
  if(!astrolabeRead&&player.z<-225)return;
  if(astrolabeRead&&!desertSealBroken&&nearMusicStones())return;
  const next=nearestPrint(player,first,last);
  const d=distance(player,pilgrimTracks[next]);
  if(d>15)return;
  trailIndex=next;
  trailHint={last,target:pilgrimTracks[Math.min(next+(d>6?2:4),last)]};
  if(clock-scanAt<3.5&&trailLitAt===null)trailLitAt=clock;
}
function sandBearing(){
  if(needsNight()){
    return distance(player,world.sundial)<distance(player,world.astrolabe)?world.sundial:world.astrolabe;
  }
  if(!astrolabeRead&&(nearAstro()||armSealSeen||player.z<-225))return world.astrolabe;
  if(desertSealBroken&&distance(player,world.relics[1])<9)return world.relics[1];
  if(trailHint)return trailHint.target;
  return desertSealBroken?world.relics[1]:astrolabeRead?world.musicStones:world.astrolabe;
}




















const player={},orbit={},anim={},keys=new Set(),foundSteles=new Set(),foundShards=new Set(),particles=[],footprints=[];
function resetAnim(){
  Object.assign(anim,{
    idleWeight:1,runBlend:0,sprintBlend:0,surfBlend:0,glideBlend:0,airBlend:0,
    turnBank:0,turnRate:0,slopePitch:0,landSquash:0,landVel:0,jumpStretch:0,jumpVel:0,
    breathPhase:0,torsoTwist:0,scarfPitch:-.20,scarfPitchVel:0,scarfRoll:0,scarfRollVel:0,
    updraftGlow:0,groundSpeed:0,cadence:0
  });
}
const jumpSpeed=7.2,updraftJumpSpeed=23.18,gravity=18.5;
const developerSpeedMultiplier=2.5;
let hasDeveloperKey=false;
const snowBridgeNight=.72;
const audio=window.TracesAudio?new window.TracesAudio():null;
let surfaces,finalShot,faceTarget=null,fauna=null;
let dragToLook=false;
let phase='menu',page='',stage=0,paused=false,clock=0,menuClock=0,last=0,simAccum=0,renderer,meshes,scanAt=-100,windAt=-100,boostAt=-100,rustleAt=-10,chimeAt=-10,tod=0,targetTod=0,echo=[0,0,0],echoDistance=Infinity,located=false,passed=false,finishAt=0,msgUntil=0,drag=null,ignoreUnlock=false,walking=0,step=0,ended=false,jumpCount=0,actionType='',actionUntil=-1;
let hudChapterUntil=0,hudStage=-1,hudUnlockUntil=0,hudObjectiveUntil=0;
let riftSeen=false,riftDistance=Infinity,lastBeat=-100,nextBeat=0,springAwake=false,journeyComplete=false,desertDawnDone=false;
let treeLit=false,hasApple=false,hasFoxHat=false,treeFxAt=-100,treePeakDone=false,foxFxAt=-100,foxFxOrigin=null;
let rvChecked=false,rvCutUntil=-100,rvDropDone=false,bluePouchDropped=false,hasBluePowder=false,hasMiniRay=false,rayFxAt=-100,rayFxOrigin=null;
const miniRayPos={x:0,y:0,z:0,yaw:0};
let sarcOpen=false,sarcOpenAt=-100,maskTaken=false,maskAwakenAt=-100,maskShattered=false,hasUltimateSpeed=false;
let musicMode=false,musicReg=1,musicLayout=[];
const stoneHitAt=[-10,-10,-10,-10,-10,-10,-10],stoneHitReg=[1,1,1,1,1,1,1],musicKeyTimers={};
const musicSongs=[
  {
    id:'desertWind',title:'沙海晚风',beat:.54,endBeat:16,
    events:[[0,[[1,0],[4,1]]],[1.5,[[5,1]]],[3,[[2,1]]],[4.5,[[1,1]]],
      [6,[[0,2],[4,0]]],[7.5,[[4,1]]],[9,[[5,1]]],[10,[[2,1]]],
      [12,[[1,0],[1,1]]],[13.5,[[4,1]]],[14.5,[[1,1]]]]
  },
  {
    id:'starScore',title:'星仪古谱',lockedTitle:'🔒 星仪古谱（入夜后于西侧巨型星仪解读）',beat:.50,endBeat:9.2,
    events:[[0,[[0,1],[0,0]]],[1.2,[[2,1]]],[2.4,[[4,1]]],[3.6,[[0,2],[0,0]]],
      [5,[[4,1]]],[6,[[2,1]]],[7,[[0,2],[2,1],[4,1],[0,0]]]]
  },
  {
    id:'xmas',title:'雪狐铃语',lockedTitle:'🔒 雪狐铃语（戴上小雪狐帽进入演奏）',beat:.42,endBeat:16,
    events:[[0,[[0,0],[2,2]]],[1,[[4,2]]],[2.5,[[2,2]]],[4,[[5,0],[0,2]]],
      [5,[[1,2]]],[6,[[4,1]]],[8,[[3,0],[5,1]]],[9.5,[[0,2]]],[11,[[2,2]]],
      [12,[[0,0],[4,2]]],[13,[[2,2]]],[14,[[0,2],[4,1]]]]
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
const springStories=[
  ['石缝初泉','石缝里沁出第一滴水，沿着脚印慢慢洇开。三座闸还关着，水声很轻。'],
  ['一泓清水','一座闸门接通了泉脉。一小池清水倒映着天空。'],
  ['古渠回流','两股泉水汇在一起，漫过池沿，沿着干涸的石槽向远处流去。'],
  ['三境花开','三座水闸齐开。泉畔开满花，雪谷、沙海和戈壁的闸边也抽出了新芽。']
];
function gateGarden(b,s,i){
  const colors=['#a8effd','#ffc075','#f8a4ab'];
  for(let n=0;n<22;n++){
    const side=n%2?1:-1,z=s.z+Math.cos(s.yaw)*(1.7+n*.22)-side*Math.sin(s.yaw)*1.6;
    const x=s.x+Math.sin(s.yaw)*(1.7+n*.22)+side*Math.cos(s.yaw)*(1.64+.46*Math.cos(4*n));
    const y=terrain.height(x,z),h=.34+.24*Math.sin(n*4);
    b.beam([x,y-.06,z],[x,y+h,z],.046,'#437c59');
    for(let j=0;j<6;j++){
      const a=Math.PI*j/3+n*3.87,dx=Math.cos(a),dz=Math.sin(a);
      const leaf=(r,d,v)=>[x+dx*r-dz*d,y+v,z+dz*r+dx*d];
      const color=j%2?'#639a69':'#489b78';
      b.tri(leaf(.2,-.084,.15),leaf(0,0,0),leaf(.46,0,.25+j%2*.15),color);
      b.tri(leaf(.2,.084,.15),leaf(.46,0,.25+j%2*.15),leaf(0,0,0),color);
      b.tri(leaf(0,0,h),leaf(.165,.086,h+.12),leaf(.165,-.086,h+.12),j%2?'#ffedba':colors[i]);
    }
    b.box(x,y+h,z,.11,.12,.11,'#fac45d');
  }
}
const litPrisms=new Set();
let starBridgeProgress=0,eastBridgeReached=false;
let eyeUnsealedAt=-100;
let astrolabeRead=false,desertSealBroken=false,sealShattered=false,sealBeamAt=-100,sealStep=0,armSealSeen=false;
const starSealTarget=[[0,1],[2,1],[4,1],[0,2]];
  let echoAt=null,echoIndex=0,showScore=false,wrongPitch='',hintMessage='';
const wheelStep=[1,2,1],wheelTurns=[1,2,1],wheelAngle=[0,0,0];
const wheelLatched=[false,false,false];
let wheelBreezeAt=-10;
function testWheel({i,w}){
  const ok=wheelStep[i]===0,wy=terrain.height(w.x,w.z)+2.35;
  if(!ok){
    wheelSeen=true;
    const a=wheelBaseYaw(w)+wheelStep[i]*Math.PI*2/3;
    spawnBurst('calm',w.x+Math.sin(a)*3,wy,w.z-Math.cos(a)*3);
    audio?.wheelSpin(false,wheelsLockedCount());
    tell('风散了。让金色指针转向青色刻度，沙流就能抵达祭坛。',3.6);
  }else{
    wheelLatched[i]=true;
    const count=wheelsLockedCount();
    audio?.wheelSpin(true,count);spawnBurst('scanStar',w.x,wy,w.z);
    if(count===3){
      audio?.reveal();
      const h=spiral.heart,hy=terrain.height(h.x,h.z);
      spawnBurst('windWave',h.x,hy+.4,h.z);spawnBurst('scanStar',h.x,hy+2,h.z);
      tell('三道风脉汇聚。去祭坛北侧浅滩，按 Q 唤出第一层星纹。',6);
    }else tell(w.label+'已锁住，风脉通往祭坛（'+count+' / 3）。',4);
    hudObjectiveUntil=clock+7;
  }
  hud();
}
function blowWind(){
  wheelBreezeAt=clock;
  world.gobiWheels.forEach((w,i)=>{
    if(wheelLatched[i]||distance(player,w)>28)return;
    const a=wheelAngle[i],sn=Math.sin(a),cs=Math.cos(a),aligned=Math.cos(a-wheelBaseYaw(w))>.986;
    const wy=terrain.height(w.x,w.z)+2.48;
    for(let k=-1;k<=1&&particles.length<renderer.maxParticles;k+=2){
      const j=k*(.12+.06*Math.sin(clock*7)),v=aligned?6:3.45;
      particles.push({x:w.x+sn*2.36+cs*j,y:wy+.086*Math.sin(clock*8+k),z:w.z-cs*2.36+sn*j,
        vx:sn*v+cs*j*(aligned?.2:5),vy:aligned?.08:k*.52,vz:-cs*v+sn*j*(aligned?.2:5),
        r:aligned?.35:1.32,g:aligned?1.35:.72,b:aligned?1.18:.24,size:aligned?2.55:2.15,life:aligned?1.24:.87,age:0,grav:aligned?1.6:2.5,alpha:.96});
    }
  });
}
let wheelSeen=false,sandStage=0,layer1OpenAt=-100,heartCutAt=-100,alignScore=0,highAlignScore=0;
let wheelFocus=0,altarFade=0,routeWindAt=-10;
function nextWheel(){
  let idx=-1,dist=Infinity;
  world.gobiWheels.forEach((w,i)=>{
    if(!wheelLatched[i]&&distance(w,player)<dist){idx=i;dist=distance(w,player);}
  });
  return idx;
}
function windWaypoint(i){
  const w=world.gobiWheels[i],{x,z}=player;
  if(i===1&&z>-447&&x>0)return world.updrafts[2];
  if(i===2&&z>-432&&x>-19)return {x:-21,z:-427};
  if(i===2&&z>-445&&x>-28)return {x:-30,z:-443};
  if(i===0&&z<-449&&x<-20)return {x:-28,z:-443};
  if(i===0&&z<-430&&x<-19)return {x:-21,z:-427};
  if(i===0&&z<-457&&x>12)return world.updrafts[2];
  if(i===1&&x<-16&&z<-456)return {x:-9,z:-483};
  if(i===2&&x>6&&z<-456)return {x:0,z:-483};
  return w;
}
function windDirections(){
  const i=nextWheel();
  if(i<0)return '三道风脉已经汇聚';
  const w=world.gobiWheels[i],name=['北翼','东翼','西翼'][i],target=windWaypoint(i);
  if(distance(w,player)<=7)return name+' · Q 看刻度，F 转向，E 试风';
  const hint=target===world.updrafts[2]?'风柱旁按空格，乘风滑翔':target.z===-483?'顺着南侧古渠横穿':i===2?'绕过西侧残墩，可顺路开闸':i===1?'风铃石阵后方':'沿浅坡走向北翼';
  return name+'风轮 '+wheelsLockedCount()+'/3 · '+hint;
}
function windRoad(){
  routeWindAt=clock;
  const i=nextWheel();if(i<0||nearGobiWheel())return;
  const goal=windWaypoint(i),d=distance(player,goal);if(d<3||d>100)return;
  const sn=(goal.x-player.x)/d,cs=(goal.z-player.z)/d;
  const side=Math.sin(clock*3.2)*.52;
  for(const a of [2.6,8,15]){
    if(a>d-1||particles.length>=renderer.maxParticles)break;
    const x=player.x+sn*a+cs*side,z=player.z+cs*a-sn*side;
    particles.push({x,y:terrain.height(x,z)+.85+side*.33,z,vx:sn*5,vy:goal===world.updrafts[2]?1:.3,vz:cs*5,
      r:i===2?1.2:.54,g:1.05,b:i===2?.47:1.18,size:2.7,life:1.2,age:0,grav:.36,alpha:.91});
  }
}
function wheelsLockedCount(){return wheelLatched.filter(Boolean).length;}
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
function altarFeedback(view){
  const layer=sandStage,target=layer===1?spiral.overlook:spiral.bank;
  const title=layer===1?'第二层 · 北侧高台':'第一层 · 北侧浅滩';
  const toSpot=distance(player,target);
  if(!player.grounded)return title+'\n先落地，再调整镜头。';
  if(layer===1&&player.y<terrain.height(target.x,target.z)+target.h-1){
    return title+'\n沿东侧石阶上高台，走到青色圆环内。';
  }
  const score=layer===1?highAlignScore:alignScore;
  if(score>=.95)return title+' · 已对齐\n保持这个角度，按 F 展开祭坛。';
  const m=world.pillarMarks[layer],dx=m.joinGround[0]-view.eye[0],dy=m.joinGround[1]-view.eye[1],dz=m.joinGround[2]-view.eye[2];
  const yawDelta=moduloAngle(Math.atan2(dx,-dz)-view.yaw);
  const pitchDelta=Math.atan2(dy,Math.hypot(dx,dz))-view.pitch;
  let hint;
  if(toSpot>1.6)hint='向青色圆环移动 '+toSpot.toFixed(1)+' 米。';
  else if(Math.abs(yawDelta)>.12)hint=yawDelta>0?'镜头向右转，让两段星纹进入画面中央。':'镜头向左转，让两段星纹进入画面中央。';
  else if(Math.abs(pitchDelta)>.115)hint=pitchDelta>0?'抬高镜头，把星纹放到画面中央。':'向下看，把星纹放到画面中央。';
  else{
    const x=m.eyeRef[0]-view.eye[0],z=m.eyeRef[2]-view.eye[2];
    const side=x*Math.cos(view.yaw)+z*Math.sin(view.yaw);
    const forward=x*Math.sin(view.yaw)-z*Math.cos(view.yaw);
    hint=Math.abs(side)>.25&&Math.abs(side)>Math.abs(forward)*.65
      ?(side>0?'向右微移（D），让两段星纹接上。':'向左微移（A），让两段星纹接上。')
      :(forward>0?'向前微移（W），让两段星纹接上。':'向后微移（S），让两段星纹接上。');
  }
  return title+(score>=.62?' · 接近 ':' · 重合 ')+Math.round(score*100)+'%\n'+hint;
}
function altarGuideActive(){
  return stage===2&&passed&&allWheelsLocked()&&sandOpenedAt===null&&(sandStage===1||marksSeen===3);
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
// Main-line guidance: every step answers 去哪儿 → 按什么 → 完成后去哪儿.
function questGuide(){
  const pct=v=>Math.round(Math.max(0,Math.min(1,v||0))*100);
  let steps;
  if(stage===0){
    steps=[
      {title:'在篝火旁呼唤星夜',
        full:!prologue.invoked?'靠近雪地篝火，按 T 呼唤星夜。等星桥接通断口，去西侧的风柱。':'在雪地篝火旁按 T 切换昼夜。夜晚的风柱能送你登上断桥。',
        short:!prologue.invoked?'走向篝火 · 按 T 呼唤星夜':targetTod>.7?'等星桥接通断口':'篝火旁 · 按 T 切到夜晚',

        done:tod>=snowBridgeNight||litPrisms.size===2},
      {title:'从西侧上桥并点亮棱镜',
        full:'走进断桥西侧的上升风柱，面向石桥按 Space 高跃，往桥面移动。落稳后靠近西桥棱镜，按 E 点亮。',
        short:player.y>terrain.height(-4,-46)+9.6?'西桥棱镜 · 靠近后按 E 点亮':'走向青色风柱 · 按空格乘风上桥',
        done:litPrisms.has(0)},
      {title:'走过星桥并点亮东侧棱镜',
        full:'绕过西桥棱镜的底座，沿发光的星桥走到东侧。靠近东桥棱镜按 E，两道光就会照向观测塔。',
        short:eastBridgeReached?'东桥 · 靠近棱镜按 E（1/2）':'从西往东走过星桥 · 到对岸按 E（1/2）',
        done:litPrisms.has(1)},
      {title:'回塔拾取左眼',
        full:'回到观测塔脚下，靠近冰封的遗物按 E 拾取圣人的左眼。',
        short:'回观测塔脚下 · 按 E 拾取左眼',
        done:stage>=1},
    ];
  }else if(stage===1){
    steps=[
      {title:'过峡口，循迹到星仪',
        full:'在观测塔东侧按 Q 看脚印。穿过经幡峡口后往西南走，沿水闸西侧进入巨型星仪。水闸通往古渠，可顺手开启。',
        short:desertClue(),done:armSealSeen||astrolabeRead||desertSealBroken||located},



      {title:'夜读星仪',
        full:'走进西侧星仪。按 T 改变时辰，入夜时星环会奏出古谱。如果抵达时已经入夜，按 E 解读。',
        short:!nearAstro()?'西侧巨型星仪 · 走进星环':targetTod>.7&&tod<.72?'等待星环亮起':tod<.72?'星环之内 · 按 T 切换到夜晚':'夜里的星仪 · 按 E 读出古谱',

        done:astrolabeRead||desertSealBroken||located},
      {title:'石阵奏响古谱',
        full:'走到东侧石阵，按 E 听石柱依次鸣响。跟着光亮回奏四音，留心最后的音区。可随时重听、查看指法或选《星仪古谱》自动演奏。',
        short:!astrolabeRead?'先读完星仪古谱':targetTod>.7&&tod<.72?'等待夜色降临 · 前往东侧音乐石阵':tod<.72?'靠近星仪或日晷 · 按 T 入夜':'东侧音乐石阵 · 按 E 演奏《星仪古谱》',
        done:desertSealBroken},
      {title:'到石门取臂',
        full:'星光解开封印后到南方石门，按 E 拾取圣人的左臂。',
        short:located?'石门下 · 按 E 拾取圣人的左臂':'石门封印正在消散',
        done:stage>=2},
    ];
  }else if(stage===2){
    steps=[
      {title:'穿过风口',
        full:'面向沙墙按 Q，等金色裂隙出现，再按 F 分开沙墙。趁开口还在，沿裂隙直接穿过去。',
        short:!riftSeen?'风口 · 面向沙墙按 Q 显出金色裂隙':riftOpening()>0?'风口 · 沿裂隙直接穿过去':'风口 · 按 F 分开沙墙，趁开口穿过',
        done:passed},
      {title:'拨转三座风轮',
        full:'用 Q 看风脉。金色指针应指向祭坛的青色刻度。F 顺转，按住 Shift 再按 F 逆转。观察指针吹出的沙流，按 E 试风并锁住风轮。顺序不限。东线有上升风柱，南侧沿古渠横穿，西翼石墩下藏着水闸。',
        short:'风轮 · Q 看风脉，F 拨转，E 试风（'+wheelsLockedCount()+' / 3）',
        short:windDirections(),
        done:allWheelsLocked()},
      {title:'浅滩对齐第一层',
        full:'三座归位后，到祭坛北侧浅滩按 Q，左右走动，直到两段螺旋连成一条，再按 F 打开外盖。',
        short:marksSeen!==3?'祭坛北侧浅滩 · 按 Q 显出第一层星纹':'浅滩 · 左右走动对齐两段螺旋，按 F'+(alignScore>.02?'（'+pct(alignScore)+'%）':''),
        done:sandStage>=1},
      {title:'高台对齐第二层',
        full:'沿东侧台阶登上北侧高台，向下看祭坛，把第二层星纹对齐后按 F。',
        short:'东侧台阶上北侧高台 · 俯视对齐第二层，按 F'+(highAlignScore>.02?'（'+pct(highAlignScore)+'%）':''),
        done:sandStage>=2},
      {title:'祭坛深处取心',
        full:'沙层裂开、心脏升起后，走到祭坛深处按 E 拾取圣人的心脏。',
        short:'祭坛深处 · 按 E 拾取心脏',
        done:stage>=3},
    ];
  }else{
    steps=[
      {title:'循心跳走向泉眼',
        full:'往古渠尽头走。越近，心跳越急，罗盘下的红光也越亮。靠近泉边的足迹，按 E 辨认。',
        short:distance(player,world.lastTrack)<=trackReach?'泉眼旁 · 按 E 辨认最后的足迹':'古渠尽头 · 跟随心跳和红光',
        done:journeyComplete},
    ];
  }
  let current=steps.findIndex(s=>!s.done);
  if(current<0)current=steps.length-1;
  return {steps,current};
}
function objectiveText(){
  if(ended||journeyComplete&&stage===3)return springStories[openedSluices.size][0]+' · 自由探索';
  const guide=questGuide();
  return guide.steps[guide.current]?guide.steps[guide.current].short:'';
}
function compassTarget(){
  if(hasDeveloperKey&&passed&&!ended)return world.lastTrack;
  if(stage===1)return sandBearing();
  if(stage===3)return journeyComplete?null:world.lastTrack;
  if(stage===0&&litPrisms.size<2&&world.snowPrisms){
    if(tod<snowBridgeNight)return world.campfire;
    if(!litPrisms.has(0))return !prologue.air&&player.y<terrain.height(-4,-46)+9.8?world.updrafts[0]:world.snowPrisms[0];
    if(player.grounded&&player.y<terrain.height(-4,-46)+9.5&&!eastBridgeReached)return world.updrafts[0];return eastBridgeReached?world.snowPrisms[1]:{x:6.5,z:-46};
  }






  if(stage===2&&!passed)return world.pass;
  if(stage===2&&sandOpenedAt===null){
    if(!allWheelsLocked()&&world.gobiWheels){
      const i=nextWheel();if(i>=0)return windWaypoint(i);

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
    clearFingers();
  hasDeveloperKey=false;journeyComplete=false;
  trailIndex=0;trailScanned=false;trailLitAt=null;dialReached=false;trailHint=null;lastPathCue=-40;seenGorge=false;
  const y=surfaces?footing(world.spawn.x,world.spawn.z,terrain.height(world.spawn.x,world.spawn.z)+.45):terrain.height(world.spawn.x,world.spawn.z);
  Object.assign(player,world.spawn,{yaw:-.115,y,vx:0,vz:0,vy:0,grounded:true,gliding:false,airTime:0,landTime:1,landImpact:1,jumpUntil:-1,leanForward:0,leanSide:0});
  Object.assign(orbit,{yaw:-.115,pitch:-.188,actualPitch:-.188,zoom:5.55,arm:5.55,followY:y,zoomOffset:0,liftOffset:0});
  resetAnim();
  $('play').classList.remove('story-shot');
  $('objectiveCard').classList.remove('is-visible');
  $('region').textContent='';$('objective').textContent='';
  hudChapterUntil=0;hudStage=-1;hudUnlockUntil=0;hudObjectiveUntil=0;
  riftSeen=false;riftDistance=Infinity;marksSeen=0;marksAligned=false;sandOpenedAt=null;lastBeat=-100;nextBeat=0;springAwake=false;desertDawnDone=false;echo=[0,0,0];finalShot=null;
  treeLit=false;hasApple=false;hasFoxHat=false;treeFxAt=-100;treePeakDone=false;foxFxAt=-100;foxFxOrigin=null;
  rvChecked=false;rvCutUntil=-100;rvDropDone=false;bluePouchDropped=false;hasBluePowder=false;hasMiniRay=false;rayFxAt=-100;rayFxOrigin=null;
  sarcOpen=false;sarcOpenAt=-100;maskTaken=false;maskAwakenAt=-100;maskShattered=false;hasUltimateSpeed=false;
  audio?.stopCustomTrack();
  if($('rvCurtain'))$('rvCurtain').classList.remove('show');
  musicMode=false;stoneHitAt.fill(-10);stoneHitReg.fill(1);
  unlockedSongs.clear();unlockedSongs.add('desertWind');autoPlay=null;
  openedSluices.clear();sluiceOpenAt.fill(-10);finaleSluices=[];finaleCueStep=0;
  litPrisms.clear();starBridgeProgress=0;eastBridgeReached=false;eyeUnsealedAt=-100;
  astrolabeRead=false;desertSealBroken=false;sealShattered=false;sealBeamAt=-100;sealStep=0;armSealSeen=false;
  echoAt=null;echoIndex=0;showScore=false;wrongPitch=hintMessage='';
  wheelSeen=false;sandStage=0;layer1OpenAt=-100;heartCutAt=-100;alignScore=0;highAlignScore=0;
  wheelLatched.fill(false);wheelBreezeAt=-10;
  wheelFocus=altarFade=0;routeWindAt=-10;
  if(world.gobiWheels)world.gobiWheels.forEach((wh,i)=>{wheelStep[i]=wh.init;wheelTurns[i]=wh.init;wheelAngle[i]=wheelBaseYaw(wh)+wh.init*(Math.PI*2/3);});
  document.body.classList.remove('music-focus');
  $('musicBar').hidden=true;
  setMusicReg(1,true);
  syncMusicSongs();
  stage=0;clock=0;simAccum=0;scanAt=windAt=boostAt=-100;rustleAt=-10;chimeAt=-10;faceTarget=null;tod=0;targetTod=0;echoDistance=Infinity;located=false;passed=false;ended=false;walking=step=finishAt=0;msgUntil=0;jumpCount=0;actionType='';actionUntil=-1;foundSteles.clear();foundShards.clear();particles.length=0;footprints.length=0;keys.clear();drag=null;$('notice').textContent='';$('prompt').hidden=true;
  fauna=wildlife?wildlife.createState(world,terrain):null;
  resetPrologue();
}
function scene(next){phase=next;if(next==='menu')$('menu').inert=false;if(next==='menu')updateSaveMenu();document.body.dataset.scene=next;$('menu').hidden=next!=='menu';$('play').hidden=next!=='play';}
function tell(message,duration=3){$('notice').textContent=screenText(message);msgUntil=clock+duration;}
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
function controlPointer(){if(touchMode||dragToLook)return;try{const p=canvas.requestPointerLock?.();if(p?.catch)p.catch(()=>{});}catch{}}
function unlock(){if(document.pointerLockElement===canvas){ignoreUnlock=true;document.exitPointerLock();}}
const oldSlot='qimiao-adventure.save.v1',saveSlot=oldSlot+'.star';
let nextAutoSave=12;
function readAdventureSave(){
  try{
    const data=JSON.parse(localStorage.getItem(saveSlot)??localStorage.getItem(oldSlot));
    if(data?.version!==1||!Number.isInteger(data.stage)||data.stage<0||data.stage>3)return null;
    if(!data.position||!data.view||!data.story||!data.items||
       ![data.clock,data.tod,data.targetTod,data.position.x,data.position.y,data.position.z,
         data.position.yaw,data.view.yaw,data.view.pitch,data.view.zoom].every(Number.isFinite))return null;
    return data;
  }catch{return null;}
}
function updateSaveMenu(){
  const saved=readAdventureSave(),button=$('continueGame');
  button.hidden=!saved;
  if(saved)button.textContent=saved.ended?'查看通关记录':'继续旅程';
}
function writeAdventureSave(){
  if(tour.active||phase!=='play'&&phase!=='end')return false;
  const data={
    version:1,stage,clock,tod,targetTod,ended,finishAt,journeyComplete,
    opening:{invoked:prologue.invoked,walked:prologue.walked,lifted:prologue.lifted,glided:prologue.glided,guided:prologue.guided},

    position:{x:player.x,y:player.y,z:player.z,yaw:player.yaw},
    view:{yaw:orbit.yaw,pitch:orbit.pitch,zoom:orbit.zoom},
    story:{located,passed,desertDawnDone,trailIndex,trailScanned,trailLit:trailLitAt!==null,dialReached,
      eastBridgeReached,starBridgeProgress,astrolabeRead,desertSealBroken,armSealSeen,sealStep,wheelSeen,sandStage,marksSeen},
    items:{hasDeveloperKey,treeLit,hasApple,hasFoxHat,rvChecked,rvDropDone,bluePouchDropped,hasBluePowder,
      hasMiniRay,sarcOpen,maskTaken,hasUltimateSpeed},
    prisms:[...litPrisms],sluices:[...openedSluices],steles:[...foundSteles],shards:[...foundShards],songs:[...unlockedSongs],
    wheelSteps:[...wheelStep],wheelLatched:[...wheelLatched]
  };
  // Loading during a shot always resumes from a stable, playable endpoint.
  if(prologue.shot==='dawn')data.tod=data.targetTod=0;
  if(prologue.shot==='stars'){data.tod=data.targetTod=1;data.view.yaw=lookAngle(player,world.updrafts[0]);data.view.pitch=-.17;}
  try{
    localStorage.setItem(saveSlot,JSON.stringify(data));
    return true;
  }catch{return false;}
}
function restoreAdventure(data){
  stage=data.stage;
  clock=Math.max(0,data.clock);
  tod=clamp(data.tod,0,1);targetTod=clamp(data.targetTod,0,1);
  const story=data.story,items=data.items;
  ({
    located=false,passed=false,desertDawnDone=false,trailScanned=false,dialReached=false,
    eastBridgeReached=false,astrolabeRead=false,desertSealBroken=false,armSealSeen=false,wheelSeen=false
  }=story);
  sealShattered=desertSealBroken;
  if(desertSealBroken)located=true;
  trailIndex=0;seenGorge=data.position.z<-154;
  if(story.trailLit){
    trailLitAt=clock;
    scanAt=clock-.15;
  }
  starBridgeProgress=clamp(Math.trunc(story.starBridgeProgress)||0,0,2);
  sealStep=clamp(Math.trunc(story.sealStep)||0,0,desertSealBroken?starSealTarget.length:starSealTarget.length-1);
  sandStage=clamp(Math.trunc(story.sandStage)||0,0,2);
  marksSeen=clamp(Math.trunc(story.marksSeen)||0,0,3);
  if(sandStage>=2)sandOpenedAt=clock-uncoverTime-1;
  if(astrolabeRead||desertSealBroken||located)armSealSeen=true;
  if(desertSealBroken){located=true;astrolabeRead=true;}
  for(const k of ['invoked','walked','lifted','glided','guided'])prologue[k]=data.opening?!!data.opening[k]:true;
  if(stage!==0||data.prisms?.length||targetTod>.7||hasDeveloperKey)prologue.invoked=true;
  if(prologue.invoked)prologue.guided=true;
  ({
    hasDeveloperKey=false,treeLit=false,hasApple=false,hasFoxHat=false,rvChecked=false,rvDropDone=false,
    bluePouchDropped=false,hasBluePowder=false,hasMiniRay=false,sarcOpen=false,maskTaken=false,hasUltimateSpeed=false
  }=items);
  if(maskTaken){maskShattered=hasUltimateSpeed;maskAwakenAt=clock;}
  if(treeLit){treeFxAt=clock-10;treePeakDone=true;}
  if(sarcOpen)sarcOpenAt=clock-10;
  const fillSet=(set,saved,count)=>{
    if(!Array.isArray(saved))return;
    for(const i of saved){if(Number.isInteger(i)&&i>=0&&i<count)set.add(i);}
  };
  fillSet(litPrisms,data.prisms,world.snowPrisms.length);
  fillSet(openedSluices,data.sluices,world.sluices.length);
  fillSet(foundSteles,data.steles,world.steles.length);
  fillSet(foundShards,data.shards,world.shards.length);
  if(Array.isArray(data.songs))for(const song of musicSongs){if(data.songs.includes(song.id))unlockedSongs.add(song.id);}
  if(astrolabeRead)unlockedSongs.add('starScore');
  for(const [i,wheel] of world.gobiWheels.entries()){
    const step=data.wheelSteps?.[i];
    if(!Number.isInteger(step)||step<0||step>2)continue;
    wheelStep[i]=wheelTurns[i]=step;
    wheelLatched[i]=step===0&&data.wheelLatched?.[i]!==false;
    wheelAngle[i]=wheelBaseYaw(wheel)+step*Math.PI*2/3;
  }
  const z=clamp(data.position.z,passed?-542:wallFront,46);
  const bounds=walkBounds(z);
  const x=clamp(data.position.x,bounds.mid-bounds.width,bounds.mid+bounds.width);
  const y=footing(x,z,data.position.y+.45);
  Object.assign(player,{x,y,z,yaw:data.position.yaw});
  if(story.trailLit)echo=[x,y+.3,z];
  if(stage===1)updateTrail(0);
  const pitch=clamp(data.view.pitch,-1.12,.22),zoom=clamp(data.view.zoom,3.2,9);
  Object.assign(orbit,{yaw:data.view.yaw,pitch,actualPitch:pitch,zoom,arm:zoom,followY:y});
  if(hasMiniRay)Object.assign(miniRayPos,{x:x+1,y:y+1.82,z,yaw:player.yaw});
  journeyComplete=(data.journeyComplete===true||data.ended===true)&&(stage===3||hasDeveloperKey);
  ended=journeyComplete&&data.ended===true;
  if(journeyComplete){
    finishAt=Number.isFinite(data.finishAt)?clamp(data.finishAt,0,clock):clock;
    clock=Math.max(clock,finishAt+9);
    springAwake=true;
    finaleSluices=[...openedSluices].sort((a,b)=>a-b);
    finaleCueStep=finaleSluices.length;
    finalShot={yaw:orbit.yaw,pitch:orbit.actualPitch,zoom:orbit.arm,turn:moduloAngle(-.42-orbit.yaw)};
  }
  syncMusicSongs();
  if(hasDeveloperKey)prologue.invoked=prologue.guided=true;
  if(!prologue.guided)guideFox();else releaseFox();
}
function beginAdventure(data){
  if(panel.open)panel.close();
  if(journal?.open)journal.close();
  leaveTour();audio?.ensure();audio?.resetScore();reset();paused=false;page='';
  if(data)restoreAdventure(data);
  nextAutoSave=clock+12;
  scene(ended?'end':'play');
  syncMute();hud();
  if(ended){showPanel('end');return;}
  controlPointer();
  if(data)tell('已读取存档。',2.5);
  else beginDawn();
}
function start(){
  if(readAdventureSave()&&!window.confirm('开始新旅程将重置本浏览器的星夜序章版进度，原版存档会保留。继续吗？'))return;
  beginAdventure(null);
  writeAdventureSave();
}
function continueAdventure(){
  const data=readAdventureSave();
  if(data)beginAdventure(data);
  else updateSaveMenu();
}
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
      ['雪岭观测塔','星桥的光融开了塔下的冰。透过圣人的左眼，我看见了雪下的足迹，还有一道通向南方的旧渠。'],
      ['沙海古石门','古谱最后一声落下，石门沿着渠线打开了。那只左臂曾经推开水闸，如今我能用它分开风沙。'],
      ['戈壁沉沙祭坛','风轮转动时，两道螺旋合在了一起。圣人的心脏还在跳，越接近旧渠尽头，节拍就越急。'],


    ];
    const fieldNotes=[
      ['观测塔的冰封',litPrisms.size>=2?'两道光已汇向塔底。可以回观测塔察看了。':'冰封从塔底向上蔓延。断桥两端的棱镜，似乎正对着那里。',
        litPrisms.size>=2?'棱镜已全部点亮':'入夜后从西侧风柱上桥，沿星桥走到东岸。已点亮棱镜 '+litPrisms.size+' / 2'],
      ['星仪与石阵',!armSealSeen&&!astrolabeRead&&!located?'经幡尽头，旧脚印转向西南。循着它们走，能找到沉沙星仪。':
        desertSealBroken?'石门已经打开。去门下看看。':
        astrolabeRead?'把星仪记下的旋律交给夜里的石阵，或许会得到回应。':'白昼的星仪只剩沉默。也许该在入夜后回来看一眼。',
        astrolabeRead?'石柱会随音高发光。最后一音和第一音来自同一根石柱。':''],
      ['风轮与螺旋',!passed?'风口的沙墙并不完整。左眼或许能看见那道裂隙。':
        !allWheelsLocked()?'三座风轮朝向各异。显出刻度，再看看它们如何指向祭坛。':
        sandStage===0?'先到祭坛北侧浅滩。两段刻线从某个角度看去也许能接成一笔。':
        sandStage===1?'石盖已开。沿东侧台阶登上北侧高台，往祭坛里看。':'祭坛深处的心脏已升起。',
        passed&&!allWheelsLocked()?'已归位风轮 '+wheelsLockedCount()+' / 3':''],
      ['最后的足迹',journeyComplete?'守渠人把最后一壶水倒进了泉眼。他的左眼记得水路，左臂能开闸，心跳则把我带到了这里。':'脚印只剩浅浅的一道。越靠近泉眼，心跳和罗盘下的红光就越急。',''],
    ];
    const records=notes.slice(0,stage).map(([title,note])=>jCard(title,'已记下','done',note)).join('');
    const [title,note,detail]=fieldNotes[stage];
    const captions=['从雪脊远望','从雪脊远望','沙海星仪','戈壁祭坛'];
    left.innerHTML='<div class="j-head"><h3>三境行程</h3><small>旅途记录</small></div>'
      +'<figure class="j-sketch"><canvas width="760" height="284" aria-hidden="true"></canvas><figcaption>'+captions[stage]+'</figcaption></figure>'
      +(records?'<div class="j-list">'+records+'</div>':'<p class="j-intro">雪脊的尽头，有一座还亮着光的塔。</p>');
    const guide=questGuide();
    const stepCards=guide.steps.map((s,i)=>{
      const done=i<guide.current,current=i===guide.current;
      return jCard('第 '+(i+1)+' 步 · '+s.title,
        done?'已走过':current?'进行中':'未到',
        done?'done':current?'now':'clue',
        s.full,
        current?'现在：'+s.short:'',
        current?'now':'');
    }).join('');
    right.innerHTML='<div class="j-head"><h3>主线步骤</h3><small>第 '+(guide.current+1)+' / '+guide.steps.length+' 步</small></div>'
      +'<p class="j-intro">「去哪儿 → 按什么 → 完成后去哪儿。跟着这一页走，就不会在半路停下。」</p>'
      +'<div class="j-list">'+stepCards
      +jCard('此刻的线索 · '+title,'当前','now',note,detail)+'</div>';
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
        ok?(journeyComplete?springStories[openedSluices.size][1]:'闸轮已经转开，听得见石槽下的水声。'):(sluiceHints[i]||'留意干涸古渠沿线的青铜闸轮。'),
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
      [hasDeveloperKey,'开发者钥匙','移动速度 +150%，启用全部道具能力。','从篝火回望来路，在圣诞树东北方的雪地里寻找金色钥匙。'],
      [stage>=1||hasDeveloperKey,'圣人的左眼','按 Q 显出隐形足迹、沙墙裂隙与祭坛星纹。','沉眠于雪岭观测塔冰封之下。'],
      [stage>=2||hasDeveloperKey,'圣人的左臂','按 F 旋开沙漠风墙、拨转戈壁风轮并展开古坛。','藏于沙海古石门青铜音印之后。'],
      [stage>=3||hasDeveloperKey,'圣人的心脏','以心跳与胸口微光指引干涸泉眼的最后足迹。','封存于戈壁双层沉沙祭坛深处。'],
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
    if(touchMode)left.parentElement.classList.toggle('route-tab',journalTab===0);
    if(touchMode){mobilePage(left);mobilePage(right);}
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
    clearFingers();
  paused=phase==='play';keys.clear();player.jumpUntil=-1;drag=null;unlock();page='journal';
  if(musicMode)setMusicMode(false);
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
function recordRows(rows){
  return '<dl class="record">'+rows.map(([label,value,detail])=>
    '<div><dt>'+label+'</dt><dd>'+value+(detail?'<small>'+detail+'</small>':'')+'</dd></div>').join('')+'</dl>';
}
function showPanel(type){
  if(ended&&type!=='end')return;
  if(journal?.open){journal.close();page='';}
  audio?.setAmbient(0,false,null,false,false,type==='end');
    clearFingers();
  paused=phase==='play';keys.clear();player.jumpUntil=-1;drag=null;unlock();page=type;
  if(musicMode)setMusicMode(false);
  $('sheetActions').replaceChildren();$('sheetBody').replaceChildren();$('close').hidden=type==='end'||type==='error';
  panel.dataset.view=type;
    $('fullView').hidden=!(touchMode&&document.fullscreenEnabled&&(type==='help'||type==='pause'));
  const config={help:['','操作说明'],pause:[region(),'探索暂停'],end:['旅程记录','泉眼苏醒'],error:['','无法进入场景']};
  $('sheetLabel').textContent=config[type][0];$('sheetTitle').textContent=config[type][1];
  $('sheetLabel').hidden=!config[type][0];
  if(type==='help'){
    $('sheetBody').innerHTML=touchMode?touchHelp:`
      <h3>移动与镜头</h3><dl class="sheet-kbd">
        <dt>WASD / Shift</dt><dd>移动 / 奔跑</dd>
        <dt>Space</dt><dd>跳跃，下落时按住可滑翔，风柱内起跳可高跃</dd>
        <dt>鼠标 / 方向键</dt><dd>转动镜头。拖拽模式下按住左键，滚轮调距离</dd>
        <dt>Space / Esc</dt><dd>跳过序章演出 / 暂停或退出巡礼</dd>
      </dl>
      <h3>探索与能力</h3><dl class="sheet-kbd">
        <dt>E / T</dt><dd>与物件交互 / 在篝火、日晷或星仪处切换昼夜</dd>
        <dt>Q / F</dt><dd>用左眼显迹 / 用左臂拨动风沙和古轮</dd>
        <dt>Tab / V / Esc</dt><dd>探险日志 / 声音 / 暂停</dd>
      </dl>
      <h3>音乐石阵</h3><dl class="sheet-kbd">
        <dt>E / Esc</dt><dd>进入或离开演奏</dd>
        <dt>1–7 / Z X C</dt><dd>弹奏七个音符 / 切换低、中、高音区</dd>
      </dl>`;
    button(phase==='menu'?'返回':'继续探索',()=>hidePanel(),true);
    const modeLabel=()=>dragToLook?'鼠标模式 · 左键拖拽':'鼠标模式 · 锁定指针';
    if(!touchMode)
    button(modeLabel(),e=>{dragToLook=!dragToLook;e.currentTarget.textContent=modeLabel();});
  }else if(type==='pause'){
    $('sheetBody').innerHTML=recordRows([
      ['圣人遗体',stage+' / 3'],
      ['古渠水闸',openedSluices.size+' / '+world.sluices.length],
      ['铭文石碑',foundSteles.size+' / '+world.steles.length],
      ['星光碎片',foundShards.size+' / '+world.shards.length]
    ]);
    button('继续探索',()=>hidePanel(),true);
    const saveStatus=document.createElement('p');
    saveStatus.setAttribute('role','status');
    $('sheetBody').append(saveStatus);
    button('保存进度',()=>{
      saveStatus.textContent=writeAdventureSave()?'已保存到此浏览器。':'无法保存。请检查浏览器是否允许本地存储。';
    });
    button('画质 · '+qualityNames[renderer.preference],e=>{cycleQuality();e.currentTarget.textContent=$('quality').textContent;});
    const performanceHint=document.createElement('p');
    performanceHint.textContent=(renderer.fps?renderer.fps+' FPS · ':'')+renderer.gpuName+(touchMode?'':'　按 F3 可开关帧率显示');
    $('sheetBody').append(performanceHint);
    button('探险日志',()=>openJournal());button('操作说明',()=>showPanel('help'));
    if(touchMode)button('帧率显示',()=>toggleMeter());
  }else if(type==='end'){
    const elapsed=Math.floor(finishAt),mins=Math.floor(elapsed/60),secs=String(elapsed%60).padStart(2,'0');
    const sc=finaleSluices.length;
    const sluiceNames=finaleSluices.map(i=>world.sluices?.[i]?.label).filter(Boolean).join('、');
    const [title,sluiceNote]=springStories[sc];
    $('sheetTitle').textContent=title;
    $('sheetBody').innerHTML='<p>'+sluiceNote+'</p><p>'+(hasDeveloperKey&&stage<3?'你用钥匙找到了守渠人最后的足迹。':'左眼认出水路，左臂拨动风轮，心跳将你带回泉边。你走完了守渠人留下的路。')+'</p>'+recordRows([

      ['古渠水闸',sc+' / '+world.sluices.length,sluiceNames],
      ['探索耗时',mins+' 分 '+secs+' 秒'],
      ['铭文石碑',foundSteles.size+' / '+world.steles.length],
      ['星光碎片',foundShards.size+' / '+world.shards.length]
    ]);
    button('继续探索',continueAfterEnding,true);
    button('重新探索',start);button('回到标题',()=>{hidePanel(false);reset();scene('menu');});
  }
  if(!panel.open)panel.showModal();
    panel.scrollTop=0;
}
function continueAfterEnding(){
  ended=false;
  finalShot=null;
  keys.clear();
  nextAutoSave=clock+12;
  Object.assign(orbit,{yaw:lookAngle(player,world.spring),pitch:-.26,actualPitch:-.26,zoom:5.4,arm:5.4,followY:player.y});
  scene('play');
  hidePanel();
  writeAdventureSave();
  hud();
  tell(openedSluices.size<3?'还可以回去开闸。每多开一座，泉边都会发生变化。':'三境的水闸旁也开花了。沿古渠回去看看吧。',5.5);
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
function canOpenSandstorm(){return stage>=2||hasDeveloperKey;}
function move(dx,dz){
  let z=clamp(player.z+dz,-542,46);
  const desertBlock=stage<1&&!hasDeveloperKey?-128:-Infinity;
  if(z<desertBlock){
    z=desertBlock;
    if(clock-desertWarnAt>2.8){desertWarnAt=clock;tell('风沙挡住了南下的路。先回观测塔取回圣人的左眼。',3.8);}
  }
  const opening=riftOpening(),gapWidth=4.4*opening-.36;
  const windLimit=!passed&&Math.abs(player.x+dx-world.pass.x)>gapWidth?Math.min(player.z,wallFront):-Infinity;
  if(z<windLimit){z=windLimit;if($('notice').textContent===''||clock>=msgUntil)tell(!canOpenSandstorm()?'风沙挡住了去路。先到沙漠石门取回圣人的左臂。':riftSeen?'裂隙已现：按 F 分开沙墙，趁开口还在时沿裂隙走过去。':'按 Q 用左眼找出沙墙上的金色裂隙。',2);}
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
  if(player.z<=wallBack&&canOpenSandstorm()&&!passed&&opening>0){
    passed=true;
    tell(stage<2?'穿过风口，前方是戈壁。':'前方是北翼风轮。按 Q 看风脉，让金色指针对准青色刻度，再按 E 试风。',6);
  }
}
function ability(key,reverse=false){
  if(phase!=='play'||paused||ended)return;
  if(key==='KeyQ'){
    if(stage<1&&!hasDeveloperKey){tell('要先取回圣人的左眼——它封在观测塔脚下的寒冰里，点亮两座引光棱镜就能解封。');return;}
    if(clock-scanAt<4)return;
    scanAt=clock;echo=[player.x,terrain.height(player.x,player.z)+.3,player.z];
    echoDistance=stage===1?distance(player,world.relics[1]):Infinity;
    const reach=distance(player,world.pass);
    riftDistance=canOpenSandstorm()&&!passed&&reach<=riftReach?reach:Infinity;
    actionType='scan';actionUntil=clock+.55;
    audio?.scan();spawnBurst('scan',player.x,player.y+1.05,player.z);spawnBurst('scanStar',player.x,player.y+1.25,player.z);
    if(stage===2&&passed&&sandOpenedAt===null){
      if(!allWheelsLocked()){
        wheelSeen=true;
      tell('三道风脉都通往祭坛。看金色指针吹出的沙流，转向青色刻度，按 E 试风。',5.5);
      }else if(sandStage===1){
        tell('第二层内环星纹与高空星影已显现！沿 15 级石阶登上北侧 4.5m 高台俯视重合后按 F 展开内盖。',5.5);
      }else{
        tell(marksSeen===3?'在祭坛北侧浅滩走动，令浮空星影与地面第一层星纹重合后按 F。':distance(player,spiral.bank)>20?'沿地面风脉靠近中央星纹祭坛前的浅滩。':'扫描波会照亮祭坛的第一层地面星纹与浮空星影。');
      }
    }else if(stage===1){
      if(stage===1){trailScanned=true;updateTrail(0);}
      if(!trackingTrail())tell(objectiveText(),3.4);else tell(desertClue());
    }
  }else{
    if(stage<2&&!hasDeveloperKey){tell('要先取回圣人的左臂——它在沙漠石门的封印之后。先解开石门上的古音封印。');return;}
    if(passed){

      const wh=nearGobiWheel();
      if(wh&&stage===2&&sandOpenedAt===null){
        actionType='calm';actionUntil=clock+.45;
        faceTarget={x:wh.w.x,z:wh.w.z,until:clock+.45};
        if(wheelLatched[wh.i]){
          audio?.chime();
          tell('「'+wh.w.label+'」已锁定对准祭坛中央（'+wheelsLockedCount()+' / 3）。',2.8);
          return;
        }
        const dir=reverse||keys.has('ShiftLeft')||keys.has('ShiftRight')?-1:1;
        wheelTurns[wh.i]+=dir;
        wheelStep[wh.i]=(wheelStep[wh.i]+3+dir)%3;
        audio?.wheelSpin(false,wheelsLockedCount());
        tell(wheelStep[wh.i]===0?'沙流汇成一线。按 E 试风。':'风沙吹向了岔路。按 Q 对照青色刻度。',2);















        hud();return;
      }
      if(stage!==2||sandOpenedAt!==null)return;
      if(!allWheelsLocked()){
        tell('让三座风轮的沙流汇向祭坛。Q 看刻度，F 转向，E 试风。',4);
        return;
      }
      const curView=orbitView(travelerPose(clock,player,anim),0);
      if(sandStage===0){
        if(marksSeen!==3){tell('先走到祭坛北侧浅滩，按 Q 用左眼显出第一层地面星纹与浮空星影。');return;}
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
      if(stage<2){tell('左臂回旋托起一阵疾风。往南走到风口，再按 Q 寻找裂隙。',3);return;}
      tell(riftSeen?'左臂回旋托起一阵疾风！离沙墙还远，先沿风脉走到风口前。':'左臂回旋托起一阵疾风！离沙墙还远，先沿风脉向南走到风口，按 Q 找出裂隙。',2.6);return;
    }
    if(!riftSeen){tell('先按 Q，用左眼找出沙墙上的金色裂隙。');return;}
    if(clock-windAt<calmCooldown)return;
    windAt=clock;actionType='calm';actionUntil=clock+.55;
    audio?.calm();spawnBurst('calm',player.x,player.y+.95,player.z);spawnBurst('windWave',player.x,player.y+.5,player.z);
    tell('沙墙分开了：趁开口还在，沿裂隙穿过去。');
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
  astrolabeRead=armSealSeen=true;updateTrail(0);
  unlockedSongs.add('starScore');
  syncMusicSongs('starScore');
  audio?.reveal();
  echoAt=clock+.18;echoIndex=0;

  const as=world.astrolabe, ay=terrain.height(as.x,as.z);
  spawnBurst('scanStar',as.x,ay+5.5,as.z);
  tell('已收录《星仪古谱》。往东去石阵，按 Q 看脚印，按 E 听石柱回响。',5);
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
  tell('古渠亮了。听，南边有声音。',3);
  hud();
}
function syncSealHint(){
  const el=$('musicSealHint');
  if(!astrolabeRead||desertSealBroken||stage!==1){el.hidden=true;return;}
  const night=tod>=.72;
  const text=!night?'古谱只能在夜间回应。':echoAt!==null?'听石柱的四声回响，留意音区':autoPlay?'石阵正在演奏':wrongPitch||(sealStep===3?'最后一音，听听它的高度':sealStep?'接着奏下一音':touchMode?'轮到你了，轻点琴键':'轮到你了，按数字或点击琴键');
  const msg=text+sealStep+showScore;
  el.hidden=false;
  if(hintMessage===msg)return;
  hintMessage=msg;
  el.classList.toggle('day',!night);
  $('earDots').textContent='◆'.repeat(sealStep)+'◇'.repeat(4-sealStep);
  $('earLine').textContent=text;
  $('musicReplay').hidden=!night;
  $('musicHint').textContent=showScore?'收起':'看指法';
  $('musicHint').setAttribute('aria-expanded',String(showScore));
  $('earNotes').hidden=!showScore;
}
function cancelEcho(){
  if(echoAt===null)return;
  echoAt=null;
  document.querySelector('.m-reg.echo')?.classList.remove('echo');
}
function replayScore(){
  if(!musicMode||!astrolabeRead||desertSealBroken||stage!==1||tod<.72)return;
  stopAutoPlay();cancelEcho();
  setMusicReg(1,true);echoAt=clock+.22;echoIndex=0;wrongPitch='';sealStep=0;
  syncSealHint();
}
function updateEcho(){
  if(clock-echoAt<echoIndex*.63)return;
  if(echoIndex===4){cancelEcho();if(musicMode)syncSealHint();return;}
  const [idx,reg]=starSealTarget[echoIndex++];
  if(!musicMode){audio?.playStoneNote(idx,reg);return;}
  document.querySelector('.m-reg.echo')?.classList.remove('echo');
  document.querySelector('.m-reg[data-reg="'+reg+'"]').classList.add('echo');
  playMusicNote(idx,reg,true);
}













function toggleTimeOfDay(){
  const anchor=nearTimeAnchor();
  if(!anchor){tell('需靠近篝火、古老日晷或巨型星仪才能切换时间。');return;}
  if(anchor.obj===world.campfire&&stage===0&&!prologue.invoked&&!hasDeveloperKey){
    if(!player.grounded){tell('落地后再呼唤星夜。',1.4);return;}
    summonStars();return;
  }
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
    if(anchor.obj===world.campfire&&stage===0){
      tell(['天亮后星桥会消失。按 T 切回夜晚才能点亮棱镜。','现在是黄昏。再按一次 T，等星桥接通断口。','夜幕将至。等星桥亮起后，去断桥西侧乘风柱上桥。'][nextStep],4.5);
    }else{
      tell(nextStep===1?'黄昏将至，长影斜照沙海，星仪缓缓转动。':nextStep===2?'夜幕降临：风沙平息，冰川断桥星桥凝结，西侧巨型星仪亮起星光。':'晨光破晓：天色放晴，视野开阔，风柱化作暖金热风。',4.5);
    }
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
function snowPrismLock(index){
  if(litPrisms.has(index))return '';
  if(tod<snowBridgeNight)return '棱镜只在夜晚回应。回雪地篝火旁按 T 切到夜晚。';
  if(index===1&&(!litPrisms.has(0)||!eastBridgeReached))return '先点亮西桥棱镜，再沿星桥走到东侧。';
  return '';
}
function updateStarBridgeCrossing(){
  if(stage!==0||eastBridgeReached)return;
  const deck=terrain.height(-4,-46)+10.5;
  const {x,y,z,grounded}=player;
  const lateral=Math.abs(z+46);
  if(tod<snowBridgeNight||y<deck-.65||lateral>2.45||x < -23||x > 13){
    starBridgeProgress=0;return;
  }
  if(!litPrisms.has(0))return;
  if(grounded&&x<=-14.25&&lateral<2.1)starBridgeProgress=1;
  if(x>=-8&&x<=.4&&starBridgeProgress===1)starBridgeProgress=2;
  if(grounded&&x>=6.15&&starBridgeProgress===2)eastBridgeReached=true;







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
    bar.querySelectorAll('.m-reg').forEach(btn=>{
      const active=Number(btn.dataset.reg)===musicReg;
      btn.classList.toggle('active',active);
      btn.setAttribute('aria-pressed',String(active));
    });
  }
  if(!silent){
    tell(['低音','中音','高音'][musicReg]+'音区',1.4);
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
  cancelEcho();if(song.id==='starScore'&&!desertSealBroken){sealStep=0;wrongPitch='';}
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
    for(const [noteIdx,reg] of notes)playMusicNote(noteIdx,reg,true,!!song.customTrack);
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
    clearFingers();
  musicMode=!!on;
  document.body.classList.toggle('music-focus',musicMode);
  if(musicMode){
    unlock();
    keys.clear();
    if(hasFoxHat&&!unlockedSongs.has('xmas')){
      unlockedSongs.add('xmas');
      syncMusicSongs('xmas');
      audio?.chime();
      spawnBurst('scanStar',player.x,player.y+2.2,player.z);
      tell('曲目已解锁 · 雪狐铃语',5);
    }else{
      syncMusicSongs(astrolabeRead&&!desertSealBroken?'starScore':null);
      $('notice').textContent='';
    }
    syncSealHint();
    if(astrolabeRead&&!desertSealBroken&&stage===1){syncMusicSongs('starScore');if(tod>=.72&&!sealStep)replayScore();else setMusicReg(1,true);}
  }else{
    cancelEcho();
    stopAutoPlay();
    if(phase==='play'&&!paused&&!ended)controlPointer();
  }
  hud();
}
function playMusicNote(idx,reg=musicReg,fromAuto=false,silentAudio=false){
  if(idx<0||idx>6)return;
  if(!fromAuto){cancelEcho();if(autoPlay)stopAutoPlay();}
  if(!silentAudio)audio?.playStoneNote(idx,reg);
  stoneHitAt[idx]=clock;
  stoneHitReg[idx]=reg;
  // Track manual 4-note Star Score (Mid 1 -> Mid 3 -> Mid 5 -> High 1) during Night to break the Desert Gate seal!
  if(!fromAuto&&astrolabeRead&&!desertSealBroken&&tod>=.72){
    const [wantNote,wantReg]=starSealTarget[sealStep];
    if(idx===wantNote&&reg===wantReg){
      wrongPitch='';sealStep++;
      if(sealStep===starSealTarget.length)breakDesertSeal();
    }else{
      const register=idx===wantNote;
      sealStep=idx===0&&reg===1?1:0;
      wrongPitch=(register?'音区有变':'旋律中断')+(sealStep?'，已接住第一音':'，从头再试');
    }
    syncSealHint();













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
function atFinalTrack(){
  return !journeyComplete&&(stage===3||hasDeveloperKey)&&distance(player,world.lastTrack)<=trackReach;
}
function finishTrail(){
    clearFingers();
  journeyComplete=true;ended=true;finishAt=clock;finaleSluices=[...openedSluices].sort((a,b)=>a-b);finaleCueStep=0;keys.clear();player.jumpUntil=-1;unlock();beat(1);
  const turn=moduloAngle(-.42-orbit.yaw);
  finalShot={yaw:orbit.yaw,pitch:orbit.actualPitch,zoom:orbit.arm,
    turn};
  tell('脚印消失在泉边。守渠人把最后一壶水，倒进了干涸的泉眼。',6);
  writeAdventureSave();
  hud();
}
function nearDeveloperKey(){
  const key=world.developerKey;
  return !hasDeveloperKey&&distance(player,key)<=2.25&&Math.abs(player.y-terrain.height(key.x,key.z))<1.4;
}
function collect(){
  if(phase!=='play'||paused||ended)return;
  if(stage===2&&passed&&sandOpenedAt===null){
    const wh=nearGobiWheel();
    if(wh&&!wheelLatched[wh.i]){testWheel(wh);return;}
  }
  if(nearDeveloperKey()){
    hasDeveloperKey=true;
    hasApple=true;
    hasBluePowder=true;
    hasFoxHat=true;
    hasMiniRay=true;
    hasUltimateSpeed=true;
    Object.assign(miniRayPos,{x:player.x+1.5,y:player.y+2,z:player.z,yaw:player.yaw});
    for(const song of musicSongs){if(song.id!=='starScore')unlockedSongs.add(song.id);}
    syncMusicSongs();
    const key=world.developerKey;
    spawnBurst('scanStar',key.x,terrain.height(key.x,key.z)+.85,key.z);
    audio?.reveal();
    tell('开发者钥匙已启用。南下用 Q、F 穿过沙暴，到古渠尽头的泉眼旁按 E。',6);
    hud();
    return;
  }
  if(atFinalTrack()){finishTrail();return;}
  const relic=world.relics[stage];
  if(relic&&distance(player,relic)<=2.9){
    if(stage===0&&litPrisms.size<2){
      audio?.chime();
      tell('左眼还封在寒冰里：断桥两端的引光棱镜还差 '+(2-litPrisms.size)+' 座（当前 '+litPrisms.size+' / 2）。先在雪地篝火旁按 T 切至夜晚，再乘西侧风柱上桥，沿星桥点亮两座棱镜。',5.5);
      return;
    }
    if(stage===1&&!located){
      if(desertSealBroken){
        tell('星光正在解开封印。稍候片刻即可拾取左臂。',5.5);
      }else{
        armSealSeen=true;
        tell(!astrolabeRead
          ?'石门被古音封印，左臂取不出来。门楣上的星纹指向西侧「沉沙巨型星仪」——先到星仪旁按 T 切到夜晚，读出古谱。'
          :tod<.72
            ?'封印还没解开。在星仪或日晷旁按 T 切到夜晚，再到东侧音乐石阵奏响《星仪古谱》。'
            :'封印还没解开。去东侧「沙漠音乐石阵」按 E 演奏《星仪古谱》，古音会震碎石门封印。',6);
      }
      hud();
      return;
    }
    if(stage===2&&!exposedHeart()){tell(!passed?'先把风口的沙墙分开，穿过峡谷再回来。':allWheelsLocked()?'沙层正在裂开，等心脏升起。':'三座风轮还没全部对准祭坛中央：Q 看目标，F 转向，E 试风（'+wheelsLockedCount()+' / 3）。',5);return;}
    faceTarget={x:relic.x,z:relic.z,until:clock+.45};
    stage++;
    actionType='pick';actionUntil=clock+.45;
    if(stage<3)audio?.relic(stage);
    spawnBurst('relic',relic.x,terrain.height(relic.x,relic.z)+.85,relic.z);
    if(stage===1)tell('圣人的左眼看见了雪下的脚印。到塔东按 Q 显迹，穿过经幡，去西侧星仪。',6);
    if(stage===2)tell('这只左臂曾推开古渠的闸门。往南到风口，按 Q 找到裂隙，再按 F 分开沙墙。',6);

    if(stage===3){
      beat(heartbeatStrength());
      tell('心跳和罗盘下的红光越来越急。循着它们，去找守渠人的最后一枚脚印。',6);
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
    const lock=snowPrismLock(pr.i);
    if(lock){tell(lock,4);return;}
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
        tell('塔下的冰融化了。面向高塔，按住空格跃过桥栏，滑翔到塔下取左眼。',6.5);
      }else{
        tell('已唤醒「'+pr.p.label+'」(1 / 2)！光束已射向高塔灯塔——绕过西侧棱镜底座，沿发光的星桥走到东侧，再按 E 点亮另一座。',5.8);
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
      if(journeyComplete){tell(springStories[openedSluices.size][1],6);writeAdventureSave();}else if(openedSluices.size>=world.sluices.length){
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
    tell(hit.s.title+'：'+hit.s.note,8.5);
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
function inStoryShot(){
  return !!prologue.shot||ended||
    (desertSealBroken&&clock-sealBeamAt>=0&&clock-sealBeamAt<3.9)||
    (sandOpenedAt!==null&&clock-heartCutAt>=0&&clock-heartCutAt<3.6)||
    (layer1OpenAt>=0&&clock-layer1OpenAt<1.35)||clock<rvCutUntil;
}
function hud(){
  const shot=inStoryShot(),play=$('play'),guide=questGuide();
  const regionText=region()+(ended||journeyComplete&&stage===3?'':' · 第 '+(guide.current+1)+' / '+guide.steps.length+' 步'),objective=screenText(objectiveText());
  if(play.classList.contains('story-shot')&&!shot)hudChapterUntil=Math.max(hudChapterUntil,clock+2.5);
  play.classList.toggle('story-shot',shot);
  if($('region').textContent!==regionText||$('objective').textContent!==objective){
    $('region').textContent=regionText;
    $('objective').textContent=objective;
    hudChapterUntil=clock+4.5;prologue.remind=clock+12;
    hudObjectiveUntil=clock+6.7;
  }
  $('objectiveCard').classList.toggle('is-visible',!shot&&(clock<hudObjectiveUntil||(!journeyComplete&&clock>=prologue.remind&&(clock-prologue.remind)%16<5)));
  if(stage!==hudStage){
    $('count').textContent=stage+' / 3';
    $('relicProgress').dataset.relics=String(stage);
    hudStage=stage;hudUnlockUntil=clock+5;
  }

  // Story lore puts 北 at +Z (see the 北翼回旋风轮 and the altar's north overlook),
  // while camera yaw 0 faces −Z. Convert camera yaw into that compass bearing.
  const heading=moduloAngle(Math.PI-orbit.yaw);
  const bearing=compassTarget();
  const delta=bearing?moduloAngle(lookAngle(player,bearing)-orbit.yaw):0;

  const dirs=['北','东北','东','东南','南','西南','西','西北'];
  $('direction').textContent=dirs[(Math.round(heading/(Math.PI/4))%8+8)%8];
  $('timeLabel').textContent=tod>=.72?'夜晚':tod>=.28?'黄昏':'白昼';
  $('needle').hidden=!bearing;
  $('needle').style.left=(50+clamp(delta/1.5,-1,1)*46)+'%';
  $('needle').textContent=Math.abs(delta)>1.5?(delta<0?'◀':'▶'):'◆';
  const pulseBar=$('heartGuide');
  pulseBar.hidden=stage!==3||journeyComplete||shot;
  if(!pulseBar.hidden){
    const strength=heartbeatStrength();
    for(let j=0;j<5;j++)pulseBar.children[j].classList.toggle('lit',Math.abs(j-2)<=strength*2.55);
    pulseBar.style.opacity=String(.5+heartbeatPulse()*.5);
    pulseBar.style.transform='scale('+(1+heartbeatPulse()*.29)+')';
  }

  const lensAge=clock-scanAt,windAge=clock-windAt;
  const byWind=stage===2&&!passed&&distance(player,world.pass)<riftReach;
  const byAltar=stage===2&&passed&&allWheelsLocked()&&sandOpenedAt===null&&
    (sandStage===1?distance(player,world.gobiOverlook)<8:atPillarBank());
  const abilityLabel=(key,label,age,on)=>'<kbd>'+key+'</kbd>'+label+(age<on?' · 生效中':'');
  const showLens=hasDeveloperKey||stage>=1&&(lensAge<4||(stage===1&&clock<hudUnlockUntil)||
    (trackingTrail()&&!trailScanned&&player.z<-68)||(byWind&&!riftSeen)||(byAltar&&sandStage===0&&marksSeen!==3));
  const showWind=hasDeveloperKey||stage===2&&(windAge<calmCooldown||clock<hudUnlockUntil||(byWind&&riftSeen));
  let lensLabel=showLens?abilityLabel('Q','左眼显迹',lensAge,3.5):'';
  let windLabel=showWind?abilityLabel('F','左臂回旋',Math.min(windAge,clock-boostAt),calmDuration):'';
  if(lensAge>=3.5&&lensAge<4&&showLens)lensLabel+=' · 冷却';
  if(windAge>=calmDuration&&windAge<calmCooldown&&showWind)windLabel+=' · '+Math.ceil(calmCooldown-windAge)+' 秒';
  if(byAltar&&(sandStage===1||marksSeen===3)){
    windLabel=marksAligned?(sandStage===1?'<kbd>F</kbd> 展开内层祭坛':'<kbd>F</kbd> 展开外层祭坛'):
      '星纹重合 '+Math.round((sandStage===1?highAlignScore:alignScore)*100)+'%';
  }
  if($('lens').innerHTML!==lensLabel)$('lens').innerHTML=lensLabel;
  if($('wind').innerHTML!==windLabel)$('wind').innerHTML=windLabel;

  const atMusic=!ended&&nearMusicStones();
  if(musicMode&&!atMusic){setMusicMode(false);return;}
  const showMusic=musicMode&&atMusic&&phase==='play'&&!shot;
  $('musicBar').hidden=!showMusic;
  if(showMusic)syncSealHint();

  const target=stage===1?world.relics[1]:visibleRelic();
  const nearRelic=target&&!ended&&distance(player,target)<=2.9;
  let prompt='';
  if(!shot&&!musicMode){
    if(nearDeveloperKey())prompt='<kbd>E</kbd> 拾取开发者钥匙';
    else if(atFinalTrack())prompt=hasDeveloperKey&&stage<3?'<kbd>E</kbd> 唤醒泉眼':'<kbd>E</kbd> 辨认最后的足迹';
    else if(nearRelic){
      if(stage===0&&litPrisms.size<2)prompt='高塔封印 · 棱镜还差 '+(2-litPrisms.size)+' 座';
      else if(stage===1&&!located)prompt=desertSealBroken?'石门封印正在消散':armSealSeen?'石门封印 · 按 <kbd>Tab</kbd> 看主线步骤':'石门 · 按 <kbd>E</kbd> 试着取回左臂';
      else prompt='<kbd>E</kbd> 拾取'+names[stage];
    }else if(hasApple&&nearFox())prompt='<kbd>E</kbd> 送出平安果';
    else if(hasBluePowder&&nearRay())prompt='<kbd>E</kbd> 喂给沙鳐';
    else if(nearBluePouch())prompt='<kbd>E</kbd> 拾取蓝色粉末';
    else if(nearRV())prompt=rvChecked?'<kbd>E</kbd> 察看房车':'<kbd>E</kbd> 打开房车车门';
    else if(nearSarcophagus())prompt=!sarcOpen?'<kbd>E</kbd> 推开棺盖':!maskTaken?'<kbd>E</kbd> 戴上石鬼面':'<kbd>E</kbd> 察看古棺';
    else if(nearChristmasTree())prompt=treeLit?'<kbd>E</kbd> 察看圣诞树':'<kbd>E</kbd> 点亮圣诞树';
    else if(atMusic)prompt='<kbd>E</kbd> 进入演奏';
    else{
      const prism=nearSnowPrism(),wheel=stage===2&&passed&&sandOpenedAt===null?nearGobiWheel():null;
      const sluice=nearSluice(),stele=nearStele(),anchor=nearTimeAnchor(),poi=nearPoi();
      if(prism)prompt=litPrisms.has(prism.i)?'<kbd>E</kbd> 察看棱镜':snowPrismLock(prism.i)?(tod<snowBridgeNight?'入夜后可点亮棱镜':'先从西侧走过星桥'):'<kbd>E</kbd> 点亮棱镜';
      else if(wheel&&!wheelLatched[wheel.i])prompt=wheelStep[wheel.i]===0?'<kbd>E</kbd> 试风锁定':'<kbd>F</kbd> 顺转　<kbd>Shift</kbd> + <kbd>F</kbd> 逆转　<kbd>E</kbd> 试风';
      else if(sluice)prompt=openedSluices.has(sluice.i)?'<kbd>E</kbd> 察看水闸':'<kbd>E</kbd> 开启水闸';
      else if(stele)prompt='<kbd>E</kbd> 查阅铭文';
      else if(anchor)prompt=anchor.obj===world.astrolabe&&tod>=.72&&!astrolabeRead?'<kbd>E</kbd> 解读星仪':'<kbd>T</kbd> 切换昼夜';
      else if(poi)prompt='<kbd>E</kbd> 察看'+poi.p.title;
    }
  }
  const onboarding=stage===0&&!hasDeveloperKey&&(!prologue.invoked||prologue.air);
  play.classList.toggle('tutorial',!!onboarding&&(!prologue.walked||!!prompt||prologue.air));
  if(stage===0&&!hasDeveloperKey&&!shot){
    if(!prologue.invoked&&distance(player,world.campfire)<=3.1)prompt='<kbd>T</kbd> 呼唤星夜';
    else if(prologue.invoked&&tod>.72&&clock<prologue.hideAnchor&&distance(player,world.campfire)<=3.2)prompt='';
    else if(!prologue.walked&&!prompt)prompt=clock>12?'<kbd>W A S D</kbd> 走向篝火':'<kbd>W A S D</kbd> 移动';
    else if(tod>=snowBridgeNight&&distance(player,world.updrafts[0])<=3.05&&player.grounded)prompt='<kbd>Space</kbd> 乘风而起';
    else if(prologue.air&&!player.grounded&&!player.gliding&&player.vy<8&&!prologue.glided)prompt='长按 <kbd>Space</kbd> 展开滑翔';
    else if(prologue.air&&player.gliding)prompt=Math.abs(player.z+46)<1.82?'松开 <kbd>W</kbd> 和 <kbd>Space</kbd> 落到桥面':'按 <kbd>W</kbd> 飞向桥面';
  }
    if(touchMode)prompt=syncFingers(prompt,shot,byAltar);
  if($('prompt').innerHTML!==prompt)$('prompt').innerHTML=prompt;
  $('prompt').hidden=!prompt;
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
function scorePoint(t,d,h){
  const x=36-14*t-4.6*Math.sin(t*Math.PI)+d,z=-253-51*t;
  return [x,terrain.height(x,z)+h,z];
}
function inlay(b,start,end,stone){
  for(let i=start;i<end;i++){
    const a=i/96,z=(i+1)/96;
    function band(d,e,y,col){
      b.quad(scorePoint(a,d,y),scorePoint(a,e,y),scorePoint(z,e,y),scorePoint(z,d,y),col);
    }
    if(stone){
      band(-.47,.47,.074,'#624731');
      for(const side of [-1,1])band(.435*side-.072,.435*side+.072,.112,i%4===0?'#b78748':'#c8955b');
    }else{
      band(-.098,.098,.133,'#da8526');
      if(i%8===4)for(const s of [-1,1])b.beam(scorePoint(a,s*.39,.17),scorePoint(z,0,.18),.055,'#ffc66a');
    }
  }
}
function createMeshes(){
  const altarRing=renderer.mesh(b=>{
    const pt=(i,r)=>[Math.cos(i*Math.PI/16)*r,0,Math.sin(i*Math.PI/16)*r];
    for(let i=0;i<32;i++)b.quad(pt(i,1.05),pt(i+1,1.05),pt(i+1,1.14),pt(i,1.14),'#69e6d7');
  });
  const developerKey=renderer.mesh(b=>{
    const gold='#ffc965', light='#ffebac';
    const point=i=>[Math.cos(i*Math.PI/6)*.19,.29+Math.sin(i*Math.PI/6)*.19,0];
    for(let i=0;i<12;i++)b.beam(point(i),point(i+1),.072,i%3===0?light:gold);
    b.box(0,-.44,0,.096,.63,.075,gold);
    b.box(.085,-.42,0,.20,.088,.075,light);
    b.box(.074,-.27,0,.16,.075,.075,gold);
  });
  const stat=renderer.mesh(b=>{terrain.build(b);world.pillarMarks=spiral.layout(terrain.height);landmarks.build(b,world);surfaces=new terrain.SurfaceGrid(b.data,true);},true);
  const foliage=renderer.swayMesh(b=>{terrain.buildFoliage(b);landmarks.buildFoliage(b,world);},true);
  const traveler=renderer.dynamicMesh(),foxHat=renderer.mesh(landmarks.foxHat);
  const items=[0,1,2].map(i=>renderer.mesh(b=>landmarks.relic(b,i)));
  const groundRunes=world.pillarMarks.map(m=>renderer.mesh(b=>spiral.groundRune(b,m)));
  const floatRunes=world.pillarMarks.map(m=>renderer.mesh(b=>spiral.floatRune(b,m)));
  const outerPetals=[0,1,2,3].map(k=>renderer.mesh(b=>spiral.altarPetal(b,terrain.height,0,k)));
  const innerPetals=[0,1,2,3].map(k=>renderer.mesh(b=>spiral.altarPetal(b,terrain.height,1,k)));
  const makePlume=joined=>renderer.mesh(b=>{
    for(let k=0;k<13;k++){
      const pos=(t,s)=>[s*(joined?.26*(1-t):.08+t*t*1.2),.04+.45*Math.sin(t*3.14)-t*t*.94,-2.17-(joined?5.6:3.7)*t];
      for(const s of [-1,1])b.beam(pos(k/13,s),pos((k+.8)/13,s),.05-.019*k/13,joined?'#3acabd':'#db7420');
    }
  });
  const draftFork=makePlume(false),draftBeam=makePlume(true);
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
  const gateGardens=world.sluices.map((s,i)=>renderer.mesh(b=>gateGarden(b,s,i)));
  const spouts=renderer.mesh(b=>{
    const sp=world.spring,cy=terrain.height(sp.x,sp.z);
    for(const idx of [22,33,40]){
      const ang=(idx+.5)*Math.PI/24;
      const point=(t,d)=>{
        const r=4.23-2.43*t;
        return [sp.x+Math.cos(ang)*r-d*Math.sin(ang),cy+.39+3.95*t*(1-t)-.12*t,sp.z+Math.sin(ang)*r+d*Math.cos(ang)];
      };
      for(let j=0;j<16;j++){
        b.beam(point(j/16,0),point((j+1)/16,0),.069,'#3da9aa');
        if(j%3!==2)b.beam(point(j/16,.083),point((j+.78)/16,.084),.02,'#97f1e2');
      }
    }
  });
  const prismCores=landmarks.snowPrismCore&&world.snowPrisms?world.snowPrisms.map((_,i)=>renderer.mesh(b=>landmarks.snowPrismCore(b,world,i))):[];
  const prismBeams=landmarks.snowPrismBeam&&world.snowPrisms?world.snowPrisms.map((_,i)=>renderer.mesh(b=>landmarks.snowPrismBeam(b,world,i))):[];
  const towerAwakenBeam=landmarks.towerAwakenBeam?renderer.mesh(b=>landmarks.towerAwakenBeam(b,world)):null;
  const eyeIceSeal=landmarks.eyeIceSeal?renderer.mesh(b=>landmarks.eyeIceSeal(b,world)):null;
  const desertGateSeal=landmarks.desertGateSeal?renderer.mesh(b=>landmarks.desertGateSeal(b,world)):null;
  const channelBed=renderer.mesh(b=>inlay(b,0,96,true));
  const scorePath=renderer.mesh(b=>inlay(b,0,96,false));
  const bars=Array.from({length:12},(_,i)=>renderer.mesh(b=>inlay(b,i*8,i*8+8,false)));
  const astrolabeStarBeam=landmarks.astrolabeStarBeam?renderer.mesh(b=>landmarks.astrolabeStarBeam(b,world)):null;
  const appleMesh=landmarks.peaceApple?renderer.mesh(b=>landmarks.peaceApple(b)):null;
  const bluePouchMesh=landmarks.bluePowderPouch?renderer.mesh(b=>landmarks.bluePowderPouch(b)):null;
  const miniRayMesh=landmarks.miniSkyRay?renderer.mesh(b=>landmarks.miniSkyRay(b)):null;
  const sarcLidMesh=landmarks.sarcophagusLid?renderer.mesh(b=>landmarks.sarcophagusLid(b)):null;
  const stoneMaskMesh=landmarks.stoneMask?renderer.mesh(b=>landmarks.stoneMask(b)):null;
  const astrolabeRing=landmarks.astrolabeRing?renderer.mesh(b=>landmarks.astrolabeRing(b)):null;
  const current=renderer.mesh(b=>{
    for(let i=0;i<8;i++){
      const point=(t,edge)=>{
        const a=i*.7854+t*(i%2?8:11)+Math.sin(t*6)*.35;
        const r=1.96-.95*Math.sin(t*2.9)+.17*Math.cos(i*2+t*5);
        return [r*Math.cos(a),t*11+edge*(.03+(i%3===0?.26:.11)*Math.sin(t*3.14)),r*Math.sin(a)];
      };
      for(let j=0;j<75;j++)b.quad(point(j/75,0),point(j/75,1),point((j+1)/75,1),point((j+1)/75,0),i===5?'#ffcc83':'#27d9f2');
    }
  });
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
    for(let row=0;row<19;row++){
      const vertex=(i,edge)=>{
        const t=i/20,x=world.pass.x+side*(.02+t*5.7),z=wallFront+.65*Math.sin(t*4+row*.37);
        return [x,terrain.height(x,z)+.14+row*.30+.30*Math.sin(t*6+row*.47)+edge*.21,z];
      };
      for(let i=0;i<20;i++)b.quad(vertex(i,0),vertex(i,1),vertex(i+1,1),vertex(i+1,0),row%4?'#a97d51':'#ddaa72');
    }
  }));
  const center=world.spring;
  const channel=renderer.mesh(b=>landmarks.channelWater(b,world));
  const water=renderer.mesh(b=>{
    const segments=48, rings=10, color='#4cabae';
    function point(segment,ring){
      const angle=segment/segments*2*Math.PI, radius=ring/rings*2.65*center.scale;
      const x=center.x+radius*Math.cos(angle), z=center.z+radius*Math.sin(angle);
      return [x,terrain.height(center.x,center.z)+.14,z];
    }
    for(let i=0;i<segments;i++){
      b.tri(point(i,0),point(i+1,1),point(i,1),color);
      for(let j=1;j<rings;j++)b.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),color);
    }
  });
  return {channelBed,scorePath,bars,current,stat,foliage,developerKey,altarRing,items,groundRunes,floatRunes,outerPetals,innerPetals,draftFork,draftBeam,windWheelRotor,windWheelVeins,flame,sundialHand,bird,tumbleweed,shard,faunaMeshes,treeLights,musicStoneGlows,sluiceDoor,sluiceWheel,sluiceRunes,spouts,gateGardens,oasisBlooms,prismCores,prismBeams,towerAwakenBeam,eyeIceSeal,desertGateSeal,astrolabeStarBeam,appleMesh,bluePouchMesh,miniRayMesh,sarcLidMesh,stoneMaskMesh,astrolabeRing,starBridge,starBridgeGrid,glyph,oldTracks,lastPrint,sandVeils,blowingSand,water,channel,traveler,foxHat};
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
  if(bridgeSolidAt(x)&&tod>=snowBridgeNight&&meshes?.starBridgeGrid&&z>-50&&z<-42&&x>-16&&x<8){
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
  const wantGlide=!player.grounded&&(keys.has('Space')||pad.jump)&&player.airTime>.18&&player.vy<1.2&&(player.y-support)>.65;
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
function travelerPose(time, player, anim){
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

  const strideLen=(.361+.067*sprintB+.020*surfB)*walking;
  const contactAngle=Math.PI*clamp(2*strideLen*(anim.cadence||0)/Math.max(.1,anim.groundSpeed||0),.245,1.04);

  const gaitBounce=(.024+.017*sprintB)*runB*(Math.abs(Math.sin(step))-.35);
  const hipShiftX=(.024+.012*sprintB)*runB*Math.sin(step)*(1-airB);
  let hip=.83+gaitBounce*(1-airB)-.52*squash+.065*stretch+.009*breath*idleW;
  const footGoals=[];
  const ascend=clamp((player.vy||0)/6.2,0,1);

  for(const side of [-1,1]){
    const x=side*.145;
    const cycle=(step+(side===1?Math.PI:0))%(Math.PI*2);
    const swing=Math.max(0,(cycle-contactAngle)/(Math.PI*2-contactAngle));
    const rawPhase=cycle<contactAngle?2*cycle/contactAngle-1:1-2*swing*swing*(3-2*swing);
    const swingUp=Math.sin(Math.PI*swing)**1.35;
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
      const lift=(.158+.107*sprintB)*walking*liftArc;
      gAnkle=support+lift;
      if(lift>.018){
        const swingRatio=clamp(lift/.12,0,1);
        const toeRoll=(rawPhase>0?-.26:.115)*walking*swingRatio;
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
  const coatTilt=clamp(runLean+slopeLean+glidePitch+.11*stretch-.64*squash-.016*breath*idleW+windGust*.14+actBow,-.62,.24);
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
  const scarfTilt=clamp((anim.scarfPitch??-.20)+scarfFlutter-.65*squash,-1.38,-.08);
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
  const headTop=body(0,2.043,0), rotatedTop=chestRotation([0,2.01,0]);
  const foxOffset=point(...headTop.map((n,i)=>n-rotatedTop[i]));
  return {
    glide:glideB,run:runB,wind:anim.updraftGlow,body,legs,arms,time,feet,scarfPitch:scarfTilt,scarfRoll:scarfBank,origin:[player.x,y,player.z],
    chest:point(...body(-.09,1.31,-.12)),
    face:point(...body(0,1.75,-.215)),
    angles:[-player.yaw+torsoTwist,coatTilt,coatBank],
    foxOffset,
  };
}
function cameraRay(x,y,z,dx,dy,dz,range){
  const hit=surfaces.cast(x,y,z,dx,dy,dz,range);
  if(!bridgeSolidAt(x)||tod<snowBridgeNight||!meshes?.starBridgeGrid)return hit;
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
  const targetZoomOff=prologue.wide*2.5+.42*(anim.sprintBlend||0)+.30*(anim.surfBlend||0)+.92*(anim.glideBlend||0)+.52*(anim.updraftGlow||0);
  orbit.zoomOffset=(orbit.zoomOffset||0)+(targetZoomOff-(orbit.zoomOffset||0))*(1-Math.exp(-dt*3.8));

  const pivot=[origin[0],orbit.followY+1.57+orbit.liftOffset,origin[2]];
  let yaw=orbit.yaw, pitch=orbit.pitch-.22*prologue.wide, zoom=orbit.zoom+orbit.zoomOffset;
  const wheel=stage===2&&passed&&sandOpenedAt===null?nearGobiWheel():null;
  const follow=wheel&&!wheelLatched[wheel.i]&&player.grounded?ease(.52,.94,Math.cos(lookAngle(player,wheel.w)-yaw)):0;
  wheelFocus+=(follow-wheelFocus)*(1-Math.exp(-dt*4.4));
  if(wheelFocus>.001){
    pivot[1]+=1.72*wheelFocus;
    pitch-=Math.max(0,.74+pitch)*wheelFocus*.92;
    zoom+=1.35*wheelFocus;
  }
  if(ended){
    const spring=world.spring, t=clamp((clock-finishAt)/3.5,0,1), blend=t*t*(3-2*t);
    pivot[0]+=(spring.x+.8-pivot[0])*blend;
    pivot[2]+=(spring.z-.35-pivot[2])*blend;
    pivot[1]+=(terrain.height(spring.x,spring.z)+.75-pivot[1])*blend;
    yaw=finalShot.yaw+finalShot.turn*blend;
    pitch=finalShot.pitch+(-.84-finalShot.pitch)*blend;
    zoom=finalShot.zoom+(17.8-finalShot.zoom)*blend;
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
      springAwake=true;audio?.spring();if(finaleSluices.length)audio?.splash();
    }
    if(distance(player,spring)>.1)player.yaw+=moduloAngle(lookAngle(player,spring)-player.yaw)*(1-Math.exp(-dt*3));
    walking*=Math.exp(-dt*10);
    player.leanForward*=Math.exp(-dt*8);player.leanSide*=Math.exp(-dt*8);
    anim.breathPhase+=dt*1.85;
    anim.runBlend*=Math.exp(-dt*8);anim.sprintBlend*=Math.exp(-dt*8);anim.surfBlend*=Math.exp(-dt*8);
    anim.glideBlend*=Math.exp(-dt*8);anim.airBlend*=Math.exp(-dt*8);anim.turnBank*=Math.exp(-dt*8);
    anim.idleWeight+=(1-anim.idleWeight)*(1-Math.exp(-dt*6));
    anim.torsoTwist*=Math.exp(-dt*8);anim.scarfPitch+=(-0.20-anim.scarfPitch)*(1-Math.exp(-dt*5));anim.scarfRoll*=Math.exp(-dt*6);
    const fountainY=terrain.height(spring.x,spring.z)+.65;
    if(finaleSluices.length>=2&&clock-finishAt>1.85&&clock-finishAt<7.8&&Math.random()<dt*6){
      spawnBurst('water',spring.x,fountainY,spring.z);
      if(Math.random()<.6)spawnBurst('fountain',spring.x,fountainY,spring.z);
    }
    // Enhanced Oasis Spring Revival scaled by opened Ancient Aqueduct Sluice Gates (1..3)!
    const sluiceCount=finaleSluices.length;
    const finAge=clock-finishAt;
    const cueBeats=[4.3,5.1,5.9];
    while(finaleCueStep<sluiceCount&&finAge>=cueBeats[finaleCueStep]){
      audio?.finaleJetChime(finaleCueStep);
      spawnBurst('fountain',spring.x,fountainY,spring.z);
      finaleCueStep++;
    }
    if(sluiceCount>1&&finAge>1.55&&finAge<8.2){
      const spY=terrain.height(spring.x,spring.z);
      if(Math.random()<dt*(7+sluiceCount*7)&&particles.length<renderer.maxParticles){
        const spoutAngles=[22.5,33.5,40.5];
        const spoutIndex=spoutAngles[Math.floor(Math.random()*spoutAngles.length)];
        const spoutAng=spoutIndex*Math.PI/24;
        const sx=spring.x+Math.cos(spoutAng)*2.56*spring.scale, sz=spring.z+Math.sin(spoutAng)*2.56*spring.scale;
        particles.push({x:sx,y:spY+.36+.10*Math.sin((spoutIndex-.5)*1.35),z:sz,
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
  if(!journeyComplete&&(stage===3||(hasDeveloperKey&&heartbeatStrength()>0))&&clock>=nextBeat)beat(heartbeatStrength());
  if(!passed&&canOpenSandstorm()){
    if(distance(player,world.pass)>riftReach){riftSeen=false;riftDistance=Infinity;}
    if(scanProgress<=3.5&&scanProgress*17>=riftDistance){
      riftSeen=true;riftDistance=Infinity;tell('沙墙中显出一线金光。按 F 让左臂沿裂隙回旋。');
    }
  }
  if(stage===1&&!located&&echoDistance<=72&&scanProgress<=3.5&&scanProgress*24>=echoDistance){
    // Consume this wave on arrival, guiding the player through Astrolabe (Night) -> Musical Stones -> Gate!
    echoDistance=Infinity;
    if(!astrolabeRead){
      armSealSeen=true;
      tell('左眼在石门上看见旋转的青铜音印：门被古音封住了。先往西侧「沉沙巨型星仪」入夜解读星谱。',6);
      hud();
    }else if(!desertSealBroken){
      tell(tod<.72?'白昼风沙吞没了回响，切至黑夜后赴东侧「沙漠音乐石阵」奏响《星仪古谱》即可解封。':'前往东侧「沙漠音乐石阵」回奏《星仪古谱》震碎石门封印！',5.5);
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
  if(echoAt!==null)updateEcho();
  updateAutoPlay();
  const f=pad.forward+Number(keys.has('KeyW'))-Number(keys.has('KeyS')),s=pad.side+Number(keys.has('KeyD'))-Number(keys.has('KeyA')),len=Math.hypot(f,s);
  if(len)prologue.walked=true;
  const oldX=player.x,oldZ=player.z;
  const surf=surfaceKind(player.x,player.z);
  const vent=world.updrafts.find(u=>distance(player,u)<=(u.snowBridge?3.08:2.9));
  const nearUpdraft=vent&&(!vent.snowBridge||tod>=snowBridgeNight);
  if(player.grounded&&player.jumpUntil>=clock){
    player.grounded=false;player.vy=nearUpdraft?updraftJumpSpeed:jumpSpeed;player.airTime=0;player.jumpUntil=-1;
    jumpCount++;stampFootprint(-1,1.15);stampFootprint(1,1.15);
    anim.jumpVel+=nearUpdraft?3.6:2.25;
    if(nearUpdraft){
      anim.updraftGlow=1;
      audio?.calm();spawnBurst('windWave',player.x,player.y+.2,player.z);spawnBurst('scanStar',player.x,player.y+.5,player.z);
      if(vent.snowBridge&&stage===0&&!litPrisms.has(0)){
        prologue.air=true;prologue.lifted=true;prologue.highNote=false;
        audio?.texture({duration:1.78,from:320,to:1650,q:.8,volume:.16});
        spawnBurst('plume',player.x,player.y+.18,player.z);spawnBurst('ring',player.x,player.y+.08,player.z);
        tell('向桥面移动',1.02);
      }else tell('乘上升风柱高跃！',2.8);
    }else{
      audio?.jump();spawnBurst('jump',player.x,player.y+.06,player.z);
      if(vent?.snowBridge&&stage===0)tell('西侧风柱只在夜晚升起。先去雪地篝火旁按 T。',3.2);
    }
  }
  const sprint=(pad.run&&!prologue.air)||keys.has('ShiftLeft')||keys.has('ShiftRight');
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
  const speedMultiplier=hasDeveloperKey?developerSpeedMultiplier:hasUltimateSpeed?1.55:1;
  let maxSpeed=(player.gliding?(sprint?15.5:13.4):(sprint?11.6:6.4)*slopeFactor)*speedMultiplier;
  if(prologue.air&&player.gliding&&!sprint&&f>0&&!s&&player.z>-48&&Math.cos(orbit.yaw)>.56){
    // Give the first glide a controllable approach, with no steering or forced landing.
    maxSpeed=.46+5.75*ease(.42,4.04,Math.abs(player.z+46));
  }
    if(pad.stick&&len<1)maxSpeed*=len;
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
  updateLaunch(dt);
  updateStarBridgeCrossing();
  if(stage===1&&!armSealSeen&&distance(player,world.astrolabe)<=8){
    armSealSeen=true;trailHint=null;
    tell(tod>=.72?'星仪正在转动。按 E 读出古谱。':'沙海星仪只在夜里显出古谱。按 T 切换时间。',3.8);
  }
  updateTrail(dt);
  if(stage===1&&!seenGorge&&player.z<-128&&player.z>-154&&!astrolabeRead){
    seenGorge=true;hudObjectiveUntil=clock+8;
    tell('经幡尽头，向西南望。记住沙海里的巨型星环。',4.8);
  }
  if(!desertDawnDone&&!astrolabeRead&&player.z<-154){
    desertDawnDone=true;
    if(targetTod>.1||tod>.18){
      targetTod=0;hudObjectiveUntil=clock+7;
      audio?.timeShift(false);
      tell('沙海已至正午。按 Q 看旧脚印，沿水闸西侧走进星环。',5);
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

  const rawTurnRate=clamp(turnDelta*13,-5.5,5.5);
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
    const cadenceLimit=3.17+.79*anim.sprintBlend;
    const stepsPerSecond=cadenceLimit*Math.tanh(groundSpeed*1.5/cadenceLimit);
    anim.cadence=stepsPerSecond;anim.groundSpeed=groundSpeed;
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
        if(u.snowBridge&&tod<snowBridgeNight)continue;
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
  if(stage===2&&passed&&!allWheelsLocked()&&clock-routeWindAt>.11)windRoad();
  if(stage===2&&passed&&!allWheelsLocked()&&clock-wheelBreezeAt>.042)blowWind();
  if(stage===1&&trailHint&&!musicMode&&player.z<-126&&clock-lastPathCue>.19){
    lastPathCue=clock;
    const a=pilgrimTracks[Math.min(trailIndex+5,trailHint.last)],b=pilgrimTracks[Math.min(trailIndex+9,trailHint.last)];
    if(distance(player,a)<16&&distance(player,a)>2)particles.push({x:a.x,y:terrain.height(a.x,a.z)+.52,z:a.z,vx:(b.x-a.x)*.58,vy:.22,vz:(b.z-a.z)*.58,r:.34,g:1.18,b:1.21,size:2.85,life:1.42,age:0,alpha:.9,grav:-.06});
  }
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
      const t=ageSeal/1.65,[mx,my,mz]=scorePoint(t,0,.45+ease(.84,1,t)*1.87);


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
      tell('沿着金色古渠向南走，到石门下按 E 取回左臂。',7);hudObjectiveUntil=clock+10;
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
    advanceGuide(dt);
    wildlife.update(fauna,dt,{player,world,terrain,tod,scanAge:clock-scanAt,scanOrigin:echo,clock,stage,particles,maxParticles:renderer.maxParticles,hasApple,hasBluePowder});
  }
  if(clock>=msgUntil)$('notice').textContent='';
}
// The two prologue shots only suspend simulation, never advance the quest.
const prologue={};
const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
const lerp=(a,b,t)=>a+(b-a)*t;
const blendV=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
function aim(eye,target,lens=1.56){
  const [x,y,z]=target.map((v,i)=>v-eye[i]);
  return {eye,yaw:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z)),lens};
}
function blendCam(a,b,t){
  return {eye:blendV(a.eye,b.eye,t),yaw:a.yaw+moduloAngle(b.yaw-a.yaw)*t,
    pitch:lerp(a.pitch,b.pitch,t),lens:lerp(a.lens||1.43,b.lens||1.43,t)};
}
const journeyTitle=$('journeyTitle');
function updateJourneyTitle(){
  if(journeyTitle.hidden)return;
  const p=prologue;
  // The game clock starts when control returns. Pausing or reading the journal freezes both clocks.
  if(p.walked)p.titleEnd=Math.min(p.titleEnd,clock+.48);
  if(clock>=p.titleEnd){journeyTitle.hidden=true;return;}
  const enter=ease(.34,.96,p.time);
  journeyTitle.style.setProperty('--enter',enter);
  journeyTitle.style.opacity=enter*(1-ease(p.titleEnd-.48,p.titleEnd,clock));
}
function resetPrologue(){
  journeyTitle.hidden=true;
  Object.assign(prologue,{invoked:false,walked:false,lifted:false,glided:false,guided:false,shot:'',time:0,
    wide:0,air:false,remind:12,foxTime:0,paw:0,menuTime:0,hideAnchor:0,visualTime:0,note:-1});
  document.body.classList.remove('entering');
  $('cinema').hidden=true;$('notice').textContent='';
  guideFox();
}
function guideFox(){
  const f=fauna?.foxes[0];if(!f)return;
  Object.assign(f,{x:-4.58,z:-12.66,y:terrain.height(-4.58,-12.66),yaw:-1.9,look:0,gait:0,homeX:-11,homeZ:-3,guiding:true});
}
function releaseFox(){
  prologue.guided=true;
  const f=fauna?.foxes[0];
  if(f)Object.assign(f,{guiding:false,gait:0,look:0,state:'rest',timer:1.1,bank:0,tilt:0,hop:0});
}
function advanceGuide(dt){
  if(prologue.guided||!fauna)return;
  if(hasApple||(prologue.invoked&&!prologue.shot)){releaseFox();return;}
  const f=fauna.foxes[0],t=prologue.foxTime+=dt;
  const run=ease(.02,1.18,t),dash=ease(1.89,3.4,t);
  let x=-4.58-.69*run+1.43*dash+.53*Math.sin(Math.PI*dash),z=-12.66-.59*run-4.65*dash;
  const dx=x-f.x,dz=z-f.z,walk=Math.hypot(dx,dz),height=terrain.height(x,z);
  if(walk>.001&&surfaces.cast(f.x,f.y+.37,f.z,dx/walk,0,dz/walk,walk+.31)<walk+.295){
    releaseFox();return;
  }
  const moving=clamp(walk/(dt*2.8),0,1);
  const gaze=lookAngle(f,player);
  const yaw=moving>.035?Math.atan2(dx,-dz):gaze;
  f.yaw+=moduloAngle(yaw-f.yaw)*(1-Math.exp(-dt*8.5));
  f.look=clamp(moduloAngle(gaze-f.yaw),-.62,.62)*(1-moving);
  f.gait=Math.sin(t*15)*moving;f.tilt=-.065*(1-moving);
  f.bank=.052*Math.sin(t*5);f.x=x;f.z=z;f.y=height+Math.abs(Math.sin(t*15))*.11*moving;
  prologue.paw+=walk;
  if(prologue.paw>.38){
    prologue.paw=0;
    const side=f.gait>0?.085:-.085,px=x+Math.cos(f.yaw)*side,pz=z+Math.sin(f.yaw)*side;
    footprints.push({x:px,z:pz,y:terrain.height(px,pz),age:0,life:16,kind:0,depth:.88,tilt:0,bank:0,yaw:f.yaw,paw:true});
    if(footprints.length>128)footprints.shift();
    for(let i=0;i<4;i++)snowSpark(x,height+.07,z,1.16);
  }
  if((t>3.88&&distance(player,world.campfire)<3.5)||t>11)releaseFox();
}
function snowSpark(x,y,z,speed){
  if(particles.length>=renderer.maxParticles)return;
  particles.push({x,y,z,vx:(Math.random()-.5)*1.5,vy:Math.random()*speed,vz:Math.random()*1.2,
    r:.75,g:.94,b:1.13,size:1.35,life:.55,age:0,alpha:.78,grav:2.8});
}
function menuCamera(time){
  const w=time*2*Math.PI/48,portrait=canvas.clientWidth/canvas.clientHeight<1.1;
  const x=-6.42+.16*Math.sin(w),z=-4.78+.38*Math.cos(w)+.09*Math.sin(2*w);
  const eye=[x,24.22+.072*Math.sin(2*w+.11),z];
  return {eye,yaw:(portrait?-.16:-.357)+.028*Math.sin(w+.22),pitch:(portrait?(touchMode?-.256-.16*clamp((790-canvas.clientHeight)/200,0,1):-.256):.012)+.012*Math.cos(w),lens:portrait?1.24:1.78};
}
function triggerShot(name){
    clearFingers();
  prologue.shot=name;prologue.time=0;prologue.note=-1;
  keys.clear();player.jumpUntil=-1;player.vx=player.vz=0;
  $('cinema').hidden=false;$('tourName').hidden=$('tourEnd').hidden=$('filmTime').hidden=true;
  $('skipFilm').hidden=false;$('skipFilm').innerHTML='跳过 <kbd>Space</kbd>';
    $('leaveFilm').hidden=true;
  $('fade').style.opacity=0;
  $('play').classList.add('story-shot');$('notice').textContent='';
}
function beginDawn(){
  prologue.menuTime=menuClock;
  prologue.start=menuCamera(menuClock);
  triggerShot('dawn');
  prologue.titleEnd=3.1;
  journeyTitle.style.opacity='0';journeyTitle.hidden=false;
  document.body.classList.add('entering');
  $('menu').hidden=false;$('menu').inert=true;
  tod=1;targetTod=0;
  audio?.bell(523.25,0,.044,1.8);
}
function summonStars(){
  prologue.invoked=true;prologue.walked=true;
  journeyTitle.hidden=true;
  triggerShot('stars');
  targetTod=1;
  prologue.start=orbitView(travelerPose(clock,player,anim),0);
  const yaw=lookAngle(player,world.updrafts[0]);
  Object.assign(orbit,{yaw,pitch:-.18,actualPitch:-.18,zoom:5.55,arm:5.55,followY:player.y,zoomOffset:0});
  prologue.end=orbitView(travelerPose(clock,player,anim),0);
  audio?.tone(98,1.75,.075,0,'sine',130.81);
  audio?.bell(783.99,.17,.08,1.9);
  audio?.texture({duration:2.28,from:170,to:970,q:.76,volume:.14});
  writeAdventureSave();
}
function finishShot(natural=false){
  if(!natural)journeyTitle.hidden=true;
  const stars=prologue.shot==='stars';
  prologue.visualTime=(stars?prologue.visualTime:prologue.menuTime)+prologue.time;
  prologue.shot='';tod=targetTod=stars?1:0;
  player.jumpUntil=-1;simAccum=0;
  document.body.classList.remove('entering');$('menu').inert=false;$('menu').hidden=true;$('cinema').hidden=true;
  $('play').classList.remove('story-shot');
  if(stars){
    prologue.hideAnchor=clock+4.75;releaseFox();player.yaw=orbit.yaw;faceTarget=null;
    tell('星桥已接通。迎着青色的风向前走。',3.2);
  }
  hud();writeAdventureSave();
}
function advanceShot(dt){
  const p=prologue;
  p.time+=dt;const t=p.time;
  anim.breathPhase+=dt*1.85;
  anim.scarfRoll=.33*Math.sin(t*1.85);anim.scarfPitch=-.42+.12*Math.sin(t*2.3);
  anim.runBlend*=Math.exp(-dt*9);anim.sprintBlend*=Math.exp(-dt*8);
  anim.turnBank*=Math.exp(-dt*7);walking*=Math.exp(-dt*10);
  if(p.shot==='dawn'){
    tod=1-ease(.29,2.88,t);
    if(t>=3.05)finishShot(true);
    return;
  }
  advanceGuide(dt);updateParticles(dt,0);
  tod=.49*ease(.84,2.55,t)+.51*ease(2.55,4.04,t);
  player.yaw+=moduloAngle(lerp(0,orbit.yaw,ease(5.44,6.61,t))-player.yaw)*(1-Math.exp(-dt*6));
  const notes=[1.05,2.53,3.62,4.14,4.58,4.98,5.43];
  while(p.note+1<notes.length&&t>=notes[p.note+1]){
    const k=++p.note;
    audio?.bell([261.63,392,523.25,659.25,783.99,987.77,1046.5][k],0,.052,1.65);
    if(k===6){audio?.reveal();audio?.tone(196,1.85,.065);}
  }
  if(t>=6.65)finishShot();
}
function shotCamera(normal){
  const p=prologue,t=p.time;
  if(p.shot==='dawn')return blendCam(p.start,normal,ease(0,3.04,t));
  const rise=ease(.2,5.57,t);
  const mid=aim([-5.6-2.2*rise,24.45+5.1*rise,-11.9-6.7*rise],
    [-6.2+2.2*rise,23.55+6.15*ease(0,2.96,t),-19-27*ease(.04,3.1,t)],1.64+.64*rise);
  return blendCam(blendCam(p.start,mid,ease(0,1.73,t)),p.end,ease(5.57,6.65,t));
}
function bridgeAmount(t){return ease(3.84,5.45,t)}
function bridgeSolidAt(x){
  return prologue.shot!=='stars'||bridgeAmount(prologue.time)>=1-Math.abs(x+4)*.1;
}
function updateLaunch(dt){
  if(prologue.air){
    if(!prologue.highNote&&player.vy<=1.5){
      prologue.highNote=true;audio?.bell(659.25,0,.048,.88);audio?.bell(988,.13,.035,1.3);
    }
    if(player.gliding)prologue.glided=true;
    if(player.grounded){
      prologue.air=false;
      if(player.y>terrain.height(-4,-46)+9.5&&!litPrisms.has(0)&&!nearSnowPrism())tell('沿桥面靠近西桥的棱镜',2.7);
    }
  }
  prologue.wide+=((prologue.air?1:0)-prologue.wide)*(1-Math.exp(-dt*2.6));
}
// Recycle transient light points. The ordinary particle pool remains independent.
const fxPool=[],litPoints=[];
let fxCount=0;
function mote(x,y,z,size,alpha,gold=false){
  if(alpha<.003||fxCount>=renderer.maxParticles)return;
  const m=fxPool[fxCount]||(fxPool[fxCount]={age:0,life:1});
  m.x=x;m.y=y;m.z=z;m.size=size;m.alpha=alpha;
  m.r=gold?1.84:.60;m.g=gold?1.07:1.45;m.b=gold?.38:1.7;
  litPoints[fxCount++]=m;
}
function bridgeLights(time,deck){
  if(time<3.42||time>6.62)return;
  const progress=bridgeAmount(time),amount=ease(3.42,3.98,time)*(1-ease(5.44,6.62,time));
  for(const sign of [-1,1]){
    const front=-4+sign*(10-progress*10);
    for(let i=0;i<67;i++){
      const a=i*2.4+time*2.7,h=(i*.618+time*.81)%1;
      mote(front+sign*(h*3-.32),deck+.15+Math.sin(a)*(h+.18)+h*.9,
        -46+Math.cos(a)*(h*1.44+.47),5.8+7*h,amount*(1-h),i%3===0);
    }
    for(let i=0;i<2;i++)mote(-4+sign*10,deck+2.42,-46+(i?1.66:-1.66),29,amount,true);
  }
  const wave=clamp((time-5.34)/1.21,0,1);
  if(wave>0)for(let i=0;i<130;i++){
    let a=i*2.4,r=(8+2*Math.sin(i))*wave;
    mote(-4+r*Math.cos(a),deck+.45+r*Math.sin(a)*.64,-46+Math.sin(i)*r*.45,11,(1-wave)*.94,i%2);
  }
}
function welcomeRay(t){
  const a=(t+2)%38;
  if(a>14)return;
  const ray=k=>[-32+k*4.4,32.7+1.65*Math.sin(k*.55),-31+4*Math.sin(k*.39)];
  for(let i=0;i<38;i++){
    const pt=ray(a-.45-i*.035);
    mote(pt[0],pt[1]+.24*Math.sin(i*2.5+t*2),pt[2],4.35,.76*(1-i/38),i%4===0);
  }
  return ray(a);
}
function frameLights(c,shot,now,menu,demo){
  fxCount=0;
  const deck=terrain.height(-4,-46)+10.5;
  let time=shot==='stars'?prologue.time:demo?.bridge;
  if(time!=null){
    c.span=bridgeAmount(time);c.flash=ease(5.25,5.46,time)*(1-ease(5.46,6.46,time));
    c.firePulse=ease(0,.48,time)*(1-ease(.48,2.1,time));
    bridgeLights(time,deck);
  }else c.span=(!menu&&!shot&&c.tod>=snowBridgeNight)?1:0;
  if(menu||shot==='dawn'){
    const r=welcomeRay(menu?now:prologue.menuTime+prologue.time);
    if(r)c.ray=r;
  }
  const camp=world.campfire;
  if(Math.abs(c.eye[2]-camp.z)<45){
    const boost=c.firePulse||0;
    for(let i=0;i<30+boost*74;i++){
      const a=i*2.88+now*1.33,h=(i*.618+now*(.38+.12*Math.sin(i)))%1;
      mote(camp.x+Math.cos(a)*(.12+h*.41)+.13*h,c.firePos[1]+h*(2.46+boost*3.89),
        camp.z+Math.sin(a)*(.18+h*.6),2+1.8*boost,.8*(1-h),true);
    }
  }
  const vent=world.updrafts[0];
  if(c.span>=1&&Math.abs(c.eye[2]-vent.z)<59){
    const base=terrain.height(vent.x,vent.z);
    c.current=meshes.current;c.ventPos=[vent.x,base,vent.z];
    for(let i=0;i<110;i++){
      const h=(i*.618+now*(.31+.078*Math.cos(i)))%1;
      const r=1.89-.84*Math.sin(h*3)+.34*Math.cos(i*1.13);
      const a=i*2.4+now*2.4+h*7;
      mote(vent.x+Math.sin(a)*r,base+h*12,vent.z+Math.cos(a)*r,3.5+h,.94*Math.sin(3.14*h),i%9===0);
    }
  }
  // Lingering flurries near the camera, tapered at both ends of each path.
  if(c.eye[2]>-139){
    const count=[64,124,176][renderer.quality];
    for(let i=0;i<count;i++){
      const h=(i*.618034+now*(.046+.017*Math.sin(i))+c.eye[1]/9.1+80)%1;
      const x=((i*2.831+now*.048-c.eye[0]/20+80)%1-.5)*20+Math.sin(i+now*.52);
      const z=((i*.819278+now*.012-c.eye[2]/19+80)%1-.5)*19;
      const rx=c.eye[0]+x,rz=c.eye[2]+z;
      const k=Math.sin(h*Math.PI)*(.4+.18*Math.sin(now*3.2+i))*(1-ease(7.8,10,Math.hypot(x,z)));
      mote(rx,c.eye[1]+5.2-9.1*h,rz,.96+.46*Math.sin(i),k);
    }
  }
  if(demo)tourParticles(demo);
  else if(!menu)for(const p of particles){if(fxCount>=renderer.maxParticles)break;litPoints[fxCount++]=p;}
  litPoints.length=fxCount;c.particles=litPoints;
}
// A camera reel uses copies of the moving objects. No calls to simulate() or journal/quest mutations.
const tour={active:false,done:false,time:0,next:0,marks:new Set([0,1]),dry:new Set(),flow:new Set([0,1,2])};
const chimes=[[.3,293.66],[2.05,440],[4.51,587.33],[6.4,329.63],[8.65,493.88],[9.84,659.25],[10.7,880],
 [11.42,'reveal'],[12.25,'calm'],[13.76,1046.5],[18.45,196],[19.61,392],
 [21.46,392],[21.72,493.88],[21.98,587.33],[22.24,659.25],[22.50,783.99],[22.76,987.77],[23.02,1174.66],
 [24.43,'reveal'],[26.4,'calm'],[28.74,293.66],[31.58,261.63],[32.27,392],[32.96,523.25],[34.82,783.99],
 [35.74,392],[37.15,'reveal'],[39.10,'splash'],[40.36,'spring'],[42.35,523.25],[43.38,783.99],[44,392]];
function startTour(){
  if(!renderer||panel.open||journal.open)return;
  audio?.ensure();keys.clear();
  Object.assign(tour,{active:true,done:false,time:0,next:0});
  frozenBackdrop='';last=performance.now();scene('tour');
  $('tourEnd').hidden=$('tourName').hidden=true;
  $('cinema').hidden=$('skipFilm').hidden=$('filmTime').hidden=false;
    $('skipFilm').innerHTML=touchMode?'跳至片尾':'跳至片尾 <kbd>Space</kbd>　退出 <kbd>Esc</kbd>';$('leaveFilm').hidden=!touchMode;
  paintTitles(0);
}
function leaveTour(){
  if(!tour.active)return;
  tour.active=tour.done=false;keys.clear();frozenBackdrop='';
  $('cinema').hidden=true;$('fade').style.opacity=0;
  scene('menu');menuMusic(true);soundButton();
}
function endTour(){
  if(!tour.active||tour.done)return;
  tour.time=45;tour.done=true;paintTitles(45);frozenBackdrop='';
  $('tourEnd').hidden=false;$('filmTime').hidden=$('skipFilm').hidden=true;
    $('leaveFilm').hidden=true;
  $('tourStart').focus({preventScroll:true});
}
function paintTitles(t){
  const title=ease(42.32,44.7,t);
  $('tourName').hidden=title===0;$('tourName').style.opacity=title;
  $('filmTime').style.transform='scaleX('+t/45+')';
  let fade=1-ease(0,.58,t);
  for(const cut of [6,12,18,21.18,25,31,33.24,35.06,38])fade=Math.max(fade,1-ease(0,cut===18?.5:.246,Math.abs(t-cut)));
  $('fade').style.opacity=Math.max(.52*title,fade);
}
function advanceTour(dt){
  const t=tour.time=Math.min(45,tour.time+dt);paintTitles(t);
  while(tour.next<chimes.length&&t>=chimes[tour.next][0]){
    const n=chimes[tour.next++][1];
    if(typeof n==='string')audio?.[n]();else audio?.bell(n,0,.054,1.95);
  }
  if(t>=45)endTour();
}
// Cubic Bézier dolly paths with a separate target and focal length.
function dolly(a,b,c,d,u){
  const v=1-u;return a.map((x,i)=>x*v*v*v+3*b[i]*v*v*u+3*c[i]*v*u*u+d[i]*u*u*u);
}
function tourFrame(t){
  const height=terrain.height;
  let cam,hero=false,tod=.31,bridge=null,sand=0,haze=0;
  const foxes=[],p={...player,vx:0,vy:0,vz:0,gliding:false,grounded:true,yaw:0,leanForward:0,leanSide:0};
  const body={...anim,breathPhase:t*2.2,scarfRoll:.3*Math.sin(t*3),scarfPitch:-.5};
  const open=ease(26.28,27.93,t);
  if(t<6){
    const u=t/6,r=ease(.04,3.95,t),x=-31.8+12*r,z=16-17*r;
    foxes.push({x,z,y:height(x,z)+.095*Math.abs(Math.sin(t*14)),yaw:.65,gait:Math.sin(t*14),seed:3,look:0});
    const eye=dolly([-29.45,25.88,22.5],[-29,25.23,11.2],[-24,27.3,1],[-19,40,-9],u);
    cam=aim(eye,blendV([-29.8+9*r,24.77,14-16.4*r],[-5.6,22.2,-47],ease(1.65,5.68,t)),1.84-.28*u);
    tod=.17+.29*u;
  }else if(t<12){
    const u=(t-6)/6;bridge=t-6;tod=.44+.56*ease(6.2,9.93,t);
    cam=aim(dolly([-19,36.7,-10],[-13,34,-15],[-3,30,-18],[1.2,30.65,-21],u),[-4.8,29.3,-46],1.91+u*.25);
  }else if(t<18){
    const a=t-12,j=Math.max(0,a-.17),rise=1-Math.pow(1-clamp(j/1.31,0,1),2),g=ease(1.17,1.96,a);
    hero=true;bridge=7;tod=1-ease(14.83,18.93,t)*.82;
    const s=world.updrafts[0],dx=6.1*ease(.2,2.3,a)+16.9*ease(1.7,6.68,a);
    p.x=s.x+dx;p.z=s.z-2.8*j-80*Math.pow(j/6,1.85);
    p.y=height(s.x,s.z)+15.65*rise-Math.max(0,j-1.31)*2.28*g;
    Object.assign(p,{grounded:a<.17,gliding:g>.4,vy:23.2*(1-rise)-2.28*g,yaw:.31+.13*Math.sin(a)-.32*ease(2.4,6,a),airTime:j});
    Object.assign(body,{jumpStretch:.65*Math.sin(rise*Math.PI),updraftGlow:1-g,idleWeight:1-rise,airBlend:ease(0,.085,j),glideBlend:g,turnBank:-.19*Math.sin(j*1.42)*g,scarfPitch:-.34-.69*rise});
    const side=ease(.19,4.84,a),fly=ease(0,2.67,a);
    cam=aim([p.x-3.56+6.2*side,p.y+2.1+fly*2.25,p.z+3.7+fly*4.54],
      [p.x+.5,p.y+1.69-1.2*fly,p.z-1.9*fly],1.63-.24*fly);
  }else if(t<21.18){
    const u=(t-18)/3.18;
    cam=aim(dolly([-12,9.94,-180],[-15,10.9,-186],[-18,19.7,-190],[-24.6,19.3,-194],u),[-34,15+3.25*u,-225],1.91);
    tod=.21+.51*u;sand=.57-.48*ease(0,.72,u);haze=.22*(1-u);
  }else if(t<25){
    const u=(t-21.18)/3.82;
    cam=aim(dolly([39,11.7,-241],[41,13,-239],[34,18,-243],[29.9,15.3,-252],u),
      blendV([36,7.6,-252],[22,9.4,-304],ease(22.29,24.96,t)),1.87+.33*u);
    tod=.87;sand=.22;
  }else if(t<31){
    const u=(t-25)/6;
    const eye=dolly([7.05,7.7,-334],[5.2,6.03,-346],[6.4,7.8,-367],[6,24.5,-396],u);
    cam=aim(eye,blendV([6,8,-364],[0,5.4,-460],ease(26.52,29.04,t)),1.61);
    tod=.48-.25*u;sand=.55-.46*open;haze=.36-.33*open;
  }else if(t<33.24){
    const u=(t-31)/2.24;
    cam=aim(dolly([27,47,-398],[19,49,-403],[9,50,-413],[2,47,-418],u),[-5,1.4,-451],1.59);
    tod=.44+.35*u;
  }else if(t<35.06){
    const m=world.pillarMarks[0],u=ease(33.17,34.63,t);
    cam=aim(blendV([-.68,5.56,-438.5],m.eyeRef,u),m.origin,2.56+u*.9);
    tod=.79;
  }else if(t<38){
    const u=(t-35.06)/2.94;
    cam=aim(dolly([-4.5,11.7,-452.6],[-6.1,9,-451.5],[-9,5.09,-453.7],[-10.63,3,-455],u),
      [-8.5,1.17+.72*u,-459],1.84+.4*u);tod=.79;
  }else{
    const u=ease(38,41.1,t),r=ease(40.54,45,t);
    const eye=dolly([.42,3.36,-514.4],[-1,3.25,-513.66],[-3.03,3.5,-512.67],[-4.26,4,-510.95],u);
    cam=aim(blendV(eye,[17,31.5,-525],r),blendV([-4.2,1.12,-512.1],[-10,1.69,-508],u),1.78-.18*r);
    tod=.44-.22*u;
  }
  if(!hero){p.x=cam.eye[0];p.z=cam.eye[2];p.y=height(p.x,p.z)-16;}
  const lock=[31.58,32.27,32.96],steps=lock.map((v,i)=>t<v?world.gobiWheels[i].init:0);
  const angles=world.gobiWheels.map((wh,i)=>wheelBaseYaw(wh)+lerp(wh.init,3,ease(lock[i]-.72,lock[i],t))*2*Math.PI/3);
  return {cam,hero,tod,bridge,sand,haze,player:p,anim:body,fauna:{foxes,rays:[]},phase:'tour',clock:t,
    stage:t<18?0:t<25?1:t<38?2:3,zone:t<18?'ridge':t<29?'road':'gobi',
    open,passed:t>28.4,riftSeen:t>25.68,wheelAngle:angles,wheelStep:steps,marksSeen:t>=33?3:0,
    sandStage:t<35?0:t<35.92?1:2,sandOpenedAt:t<35.92?null:35.92,layer1OpenAt:35,
    relic:t>=37&&t<38?spiral.heart:null,springAwake:t>=38,finishAt:37.35,openedSluices:t>=38?tour.flow:tour.dry,
    stoneHitAt:Array.from({length:7},(_,i)=>21.46+.26*i),sealShattered:t>=24.43,litPrisms:t>16?tour.marks:tour.dry};
}
function tourParticles(f){
  const t=f.clock;
  if(t>=22.51&&t<24.97){
    const r=ease(22.51,24.62,t);
    for(let i=0;i<120;i++){
      const a=i*2.4,tau=clamp(r-(i%8)*.019,0,1),width=1.29+2.4*tau;
      mote(36-14*tau+width*Math.cos(a),8.8+Math.sin(Math.PI*tau)*5+width*Math.sin(a),-252-52*tau,23.6,1-ease(24.56,24.97,t),true);
    }
  }
  if(t>=31&&t<33.24){
    world.gobiWheels.forEach((w,k)=>{
      const j=t-31.23-k*.66;
      for(let i=0;i<53;i++){
        const r=ease(.0,.65,j-i*.004);
        mote(lerp(w.x,-8.5,r)+Math.cos(i*2.4)*.53,4+Math.sin(r*3.14)*6+.58*Math.sin(i),lerp(w.z,-459,r),30,Math.min(1,Math.max(0,j*7)),k%2===0);
      }
    });
  }
  if(t>36.92&&t<38){
    for(let i=0;i<48;i++){
      const h=(t*.6+i*.618)%1,r=.48+h*.67;
      mote(-8.5+r*Math.cos(i),1.23+2.65*h,-459+r*Math.sin(i),3.1,(1-h)*ease(36.92,37.43,t),i%3);
    }
  }
  if(t>39.7){
    for(let i=0;i<110;i++){
      const h=(t*.92+i*.618)%1,r=1.12*h;
      mote(-10+r*Math.cos(i),1.04+6.1*h*(1-h),-508+r*Math.sin(i),4.2,ease(39.7,40.78,t)*(1-h*.51));
    }
  }
}
const fixedDt=1/60;
let nextHud=0;
let musicZone='ridge';
function musicRegion(z, previous) {
  if (z <= (previous === 'gobi' ? -378 : -390)) return 'gobi';
  if (z < (previous === 'ridge' ? -150 : -136)) return 'road';
  return 'ridge';
}
let frozenBackdrop='';
function frame(t){
  const elapsed=Math.min(.25,Math.max(0,(t-last)/1000)),dt=Math.min(.09,elapsed);last=t;
  const frozen=paused||panel.open||journal?.open||phase==='end'||(phase==='tour'&&(tour.done||document.hidden));
  renderer.sampleFrame(t,frozen);
  if(frozen&&frozenBackdrop===phase&&!renderer.needsResize()){
    requestAnimationFrame(frame);
    return;
  }
  frozenBackdrop=frozen?phase:'';
  if(phase==='menu'&&!frozen){
    menuClock+=dt;
    anim.breathPhase=menuClock*1.85;
    anim.scarfPitch=-.64+.21*Math.sin(menuClock*2.11);
    anim.scarfRoll=.28+.22*Math.sin(menuClock*1.48);
    const f=fauna.foxes[0];f.look=.32*Math.sin(menuClock*.72);f.tilt=.05*Math.sin(menuClock*2.2);
  }
  if(tour.active&&!frozen)advanceTour(elapsed);
  if(phase==='play'&&!paused&&prologue.shot){
    advanceShot(elapsed);
  }
  else if(phase==='play'&&!paused){
    simAccum+=dt;
    while(simAccum>=fixedDt){
      simulate(fixedDt);
      simAccum-=fixedDt;
    }
    if(t>=nextHud){hud();nextHud=t+90;}
    if(!ended&&player.grounded&&clock>=nextAutoSave){
      nextAutoSave=clock+12;
      writeAdventureSave();
    }
  }
  if(phase==='play'&&!paused)updateJourneyTitle();
  const demo=tour.active?tourFrame(tour.time):null;
  paintWorld(t,dt,demo||{player,anim,tod:phase==='menu'?1:tod,phase,clock,stage,
    sandStage,sandOpenedAt,layer1OpenAt,marksSeen,sealShattered,wheelStep,wheelAngle,stoneHitAt,
    litPrisms,openedSluices,springAwake,finishAt,fauna,riftSeen,passed});
}
function paintWorld(t,dt,worldView){
  const {player,anim,tod,phase,clock,stage,sandStage,sandOpenedAt,layer1OpenAt,marksSeen,sealShattered,
         wheelStep,wheelAngle,stoneHitAt,litPrisms,openedSluices,springAwake,finishAt,fauna,riftSeen,passed}=worldView;
  const demo=phase==='tour'?worldView:null,menu=phase==='menu',shot=prologue.shot;
  const now=menu?menuClock:shot==='dawn'?prologue.menuTime+prologue.time:demo?clock:clock+prologue.visualTime+(shot?prologue.time:0);
  const basinLimitFrame=terrain.corridorWidth?terrain.corridorWidth(player.z):70;
  const edgeWrap=menu||demo?0:clamp(Math.max(Math.abs(player.x-valleyMid(player.z))-basinLimitFrame,player.z-38,-532-player.z,0)/12.0,0,1);
  const haze=demo?demo.haze:menu?0:Math.min(1,windStrengthAt(player.z)+edgeWrap*.85);
  const nightCalm=clamp((tod-.45)/.45,0,1);
  const desertWind=clamp((-player.z-136)/36,0,1)*clamp((player.z-world.sundial.z)/14,0,1)*(1-.70*nightCalm)*(stage===1&&!demo?astrolabeRead?.74:.25+.13*ease(191,215,-player.z):1);
  const stormWind=windZone(player.z)*(1-riftOpening()*.94);
  const sandWind=demo?demo.sand:menu?0:Math.max(desertWind,stormWind);
  const floor=sandWind>0?terrain.height(player.x,player.z):0;
  const sandPlane=sandWind>0?[terrain.height(player.x+1,player.z)-floor,terrain.height(player.x,player.z+1)-floor,floor]:[0,0,0];
  if(!demo)musicZone=musicRegion(player.z,musicZone);
  const riverNear=springAwake?(.23+.77*openedSluices.size/3)*clamp(1-distance(player,world.spring)/23,0,1):0;
  if(menu)menuMusic(!panel.open&&!journal.open);
  else if(demo)audio?.setAmbient(Math.max(haze,sandWind*.6),!tour.done&&!document.hidden,demo.zone,tod>=.72,false,clock>=38&&!tour.done&&!document.hidden,riverNear);
  else audio?.setAmbient(Math.max(haze*windGustAt(now),sandWind*(.16+.06*Math.sin(now*.73)),.48*prologue.wide),
    phase==='play'&&!paused&&!ended,musicZone,tod>=.72,musicMode,ended,riverNear,false,stage===3&&!journeyComplete?ease(0,1,heartbeatStrength()):0);
  const pose=travelerPose(now,player,anim);
  let baseView=demo?demo.cam:menu?menuCamera(now):orbitView(pose,paused?0:dt);
  if(shot)baseView=shotCamera(baseView);
  else if(prologue.wide>.002&&!demo)baseView.lens=1.43-.18*prologue.wide;
















  // Cinematic camera choreography during Desert Gate seal shatter (0..3.9s)
  let view=baseView;
  if(!demo&&!menu&&desertSealBroken&&clock-sealBeamAt>=0&&clock-sealBeamAt<3.9){
    const ct=clock-sealBeamAt;
    const r1=world.relics[1], gy=terrain.height(r1.x,r1.z);
    const ride=clamp(ct/1.65,0,1), close=ease(.86,1.62,ct);
    const [ex,ey,ez]=scorePoint(ride*.77,3.2,6.6);
    const camEye=[lerp(ex,r1.x+1.7+.4*Math.cos(ct*2),close),lerp(ey,gy+4.3,close),lerp(ez+6,r1.z+9.4,close)];
    const ahead=scorePoint(Math.min(1,ride+.14),0,.44);
    const aim=[lerp(ahead[0],r1.x,close),lerp(ahead[1],gy+2.15,close),lerp(ahead[2],r1.z-.8,close)];



    const dx=aim[0]-camEye[0], dy=aim[1]-camEye[1], dz=aim[2]-camEye[2];
    const camYaw=Math.atan2(dx,-dz), camPitch=Math.atan2(dy,Math.hypot(dx,dz));
    // Smooth ease-in (0..1.05s) -> hold on impact & Left Arm reveal (1.05..3.0s) -> smooth ease-out (3.0..3.9s)
    const inT=clamp(ct/.43,0,1), outT=clamp((3.9-ct)/.9,0,1);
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
  if(!demo&&!menu&&sandOpenedAt!==null&&clock-heartCutAt>=0&&clock-heartCutAt<3.6){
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
  if(!demo)marksAligned=!menu&&readAlignment(view);
  const showAltarGuide=!demo&&!menu&&!inStoryShot()&&altarGuideActive()&&distance(player,spiral.heart)<48;
  const aimSpot=sandStage===1?spiral.overlook:spiral.bank;
  const framing=showAltarGuide&&player.grounded&&(sandStage!==1||player.y>=terrain.height(aimSpot.x,aimSpot.z)+aimSpot.h-1)
    ?(1-ease(sandStage===1?2.85:5.2,sandStage===1?4.6:8.5,distance(player,aimSpot)))*ease(.48,.88,Math.cos(lookAngle(player,spiral.heart)-view.yaw)):0;
  altarFade+=(framing-altarFade)*(1-Math.exp(-dt*9));
  const altarHint=$('altarHint');
  altarHint.hidden=!showAltarGuide;
  if(showAltarGuide){
    const guide=screenText(altarFeedback(view));
    if(altarHint.textContent!==guide)altarHint.textContent=guide;
    altarHint.dataset.ready=String(marksAligned);
  }
  if(!demo&&!menu&&!shot&&altarFade>.01&&!inStoryShot())view.lens=1.43+altarFade*(sandStage===1?.58:.37);
  const activeRelic=demo?demo.relic:visibleRelic();
  const relicPos=activeRelic?[activeRelic.x,terrain.height(activeRelic.x,activeRelic.z)+.72,activeRelic.z]:[0,-999,0];
  const firePos=world.campfire?[world.campfire.x,terrain.height(world.campfire.x,world.campfire.z)+.38,world.campfire.z]:[0,-999,0];
  const sundialPos=world.sundial?[world.sundial.x,terrain.height(world.sundial.x,world.sundial.z)+1.15,world.sundial.z]:[0,-999,0];
  const gatePos=[world.relics[1].x,terrain.height(world.relics[1].x,world.relics[1].z),world.relics[1].z-.8];
  const edgeCol=surfaceKind(player.x,player.z)==='snow'?[.84,.90,.96]:[.88,.75,.56];
  const windAge=clock-windAt;
  const riftOpen=demo?demo.open:riftOpening();
  const c={...view,chest:pose.chest,heartPulse:demo||journeyComplete?0:stage===3||hasDeveloperKey?heartbeatPulse():0,riftOpen,time:now,haze,sandWind,sandPlane,tod,firePos,sundialPos,gatePos,edgeWrap,edgeCol,particles,relicPos,
    scanAge:clock-scanAt,scanOrigin:echo,traveler:pose.origin,travelerVel:[player.vx||0,player.vy||0,player.vz||0],feet:pose.feet,
    shadowY:footing(player.x,player.z,player.y+.03)};
    if(touchMode&&!menu&&canvas.clientWidth<canvas.clientHeight)c.lens=(c.lens||1.43)*lerp(1,Math.max(.73,Math.sqrt(canvas.clientWidth/canvas.clientHeight)),prologue.shot==="dawn"?ease(0,3.04,prologue.time):1);
  frameLights(c,shot,now,menu,demo);
  if(!demo||demo.hero){
  travelerVertices.length=0;
  travelerRig.geometry(travelerVertices,pose);
  renderer.updateMesh(meshes.traveler,travelerVertices);
  }
  if(renderer.beginShadow(c,t)){
    renderer.drawShadow(meshes.stat);
    renderer.drawShadow(meshes.foliage,7);
    if(!demo||demo.hero)renderer.drawShadow(meshes.traveler,6,pose.origin,-player.yaw);
    if(hasFoxHat)renderer.drawShadow(meshes.foxHat,6,pose.foxOffset,...pose.angles);
  }
  renderer.begin(c);
  const springAge=springAwake?clock-finishAt:0;
  const seep=clamp((springAge-.48)/1.24,0,1);
  const tier=demo?3:ended?finaleSluices.length:openedSluices.size;
  const fill=clamp((springAge-1.72)/2.5,0,1)*[.245,.68,1,1][tier];
  const channelFill=demo?ease(37.94,40.5,clock):tier>=2?clamp((springAge-4.22)/3.48,0,1):0;

  renderer.setSpring(world.spring,fill,seep,channelFill);
  renderer.draw(meshes.stat);
  if(showAltarGuide){
    const spot=sandStage===1?spiral.overlook:spiral.bank;
    const top=terrain.height(spot.x,spot.z)+(spot.h||0)+.55;
    renderer.draw(meshes.altarRing,4,[spot.x,footing(spot.x,spot.z,top)+.08,spot.z]);
  }
  if(!hasDeveloperKey){
    const key=world.developerKey;
    const height=terrain.height(key.x,key.z)+.92+Math.sin(now*2.2)*.10;
    renderer.draw(meshes.developerKey,4,[key.x,height,key.z],now*1.3);
  }
  if(!demo)renderer.drawFootprints(footprints,c);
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
    renderer.draw(meshes.sundialHand,0,[sd.x,terrain.height(sd.x,sd.z)+.98,sd.z],-(tod)*Math.PI*1.35);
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
  if(meshes.starBridge&&c.span>0){
    renderer.draw(meshes.starBridge,20,[0,0,0],0);
  }
  if(activeRelic){
    const r=activeRelic,rise=stage===2?clamp((clock-sandOpenedAt-uncoverTime)/.48,0,1):1;
    renderer.draw(meshes.items[stage],stage+1,[r.x,terrain.height(r.x,r.z)+.06+rise*(.50+Math.sin(now*1.8+stage)*.13),r.z],now*.7);
  }
  if(!menu&&(demo?clock>=30:distance(player,spiral.heart)<76)){
    const t1=sandStage>=1?clamp((clock-layer1OpenAt)/1.25,0,1):0, open1=t1*t1*(3-2*t1);
    const t2=sandOpenedAt===null?0:clamp((clock-sandOpenedAt)/uncoverTime,0,1), open2=t2*t2*(3-2*t2);
    for(let k=0;k<4;k++){
      const ang=(k+.5)*(Math.PI/2), dx=Math.cos(ang), dz=Math.sin(ang);
      renderer.draw(meshes.outerPetals[k],14,[dx*2.25*open1,-.18*open1,dz*2.25*open1]);
      renderer.draw(meshes.innerPetals[k],14,[dx*1.58*open2,-.15*open2,dz*1.58*open2]);
    }
    // Layer 0 (ground cyan spiral half + floating golden spiral half) — no bobbing so the join snaps with pixel precision!
    if(marksSeen===3&&sandStage===0){
      const lit0=!!demo||marksAligned||alignScore>.65;
      renderer.draw(meshes.groundRunes[0],lit0?4:12,[0,0,0],0);
      renderer.draw(meshes.floatRunes[0],lit0?4:12,[0,0,0],0);
    }
    // Layer 1 (sunken cyan spiral half + elevated golden spiral half) — snaps cleanly from 4.5m High Overlook!
    if(sandStage>=1&&open2<.85){
      const lit1=sandStage===1&&(!!demo||marksAligned||highAlignScore>.65);
      renderer.draw(meshes.groundRunes[1],lit1||open2>0?4:12,[0,0,0],0);
      if(sandStage===1)renderer.draw(meshes.floatRunes[1],lit1?4:12,[0,0,0],0);
    }
  }
  if(world.gobiWheels&&meshes.windWheelRotor){
    world.gobiWheels.forEach((wh,i)=>{
      const wy=terrain.height(wh.x,wh.z)+2.32, locked=demo?wheelStep[i]===0:wheelLatched[i];
      renderer.draw(meshes.windWheelRotor,locked?2:0,[wh.x,wy,wh.z],-wheelAngle[i]);
      if(!demo&&!locked&&stage===2&&passed&&distance(player,wh)<33){
        const right=Math.cos(wheelAngle[i]-wheelBaseYaw(wh))>.986;
        renderer.draw(right?meshes.draftBeam:meshes.draftFork,4,[wh.x,wy+.21,wh.z],-wheelAngle[i]);
      }
      if((locked||!demo&&wheelSeen)&&meshes.windWheelVeins?.[i]){
        renderer.draw(meshes.windWheelVeins[i],locked?4:12,[0,0,0],0);
      }
    });
  }
  const age=clock-scanAt,visDur=trailDuration();
  if(!demo&&!menu&&stage===1&&age>=0&&age<visDur&&trailLitAt!==null&&trailHint){
    const gl=renderer.gl;
    gl.uniform3f(renderer.scene.u.trailWindow,trailIndex,age*(3.5/visDur),trailHint.last);
    renderer.draw(meshes.oldTracks,9);
  }








  if(!menu&&Math.abs(player.z-wallFront)<58){
    for(const veil of meshes.sandVeils)renderer.draw(veil,10);
    if(riftSeen&&!passed&&(demo||windAge>=calmDuration)){
      const z=wallFront+.6;
      renderer.draw(meshes.glyph,4,[world.pass.x,terrain.height(world.pass.x,z)+.83,z],0);
    }
  }
  if(!journeyComplete&&(stage===3||hasDeveloperKey)&&distance(player,world.lastTrack)<14)renderer.draw(meshes.lastPrint,11);
  if(stage===2&&passed&&sandOpenedAt===null&&age<3.5)drawTrail(world.carvings,spiral.bank,age);
  if(springAwake){
    renderer.draw(meshes.water,5,[0,fill*.14,0]);
    if(channelFill>0)renderer.draw(meshes.channel,19);
    if(tier===3&&springAge>4.18)renderer.draw(meshes.spouts,4,[0,-1.76*(1-ease(4.18,5.2,springAge)),0]);
    const bloomCount=tier===3?3:tier===2?1:0;
    if(meshes.oasisBlooms&&bloomCount>0){
      const bloomT=clamp((springAge-2.0)/2.6,0,1);
      const lift=bloomT*bloomT*(3-2*bloomT);
      for(let t=0;t<Math.min(bloomCount,meshes.oasisBlooms.length);t++){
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
  if(player.z<-173&&player.z>-383){
    renderer.draw(meshes.channelBed,0);
    if(sealShattered)renderer.draw(meshes.scorePath,4);
    else if(!demo&&desertSealBroken){
      const end=Math.min(12,Math.ceil(12*(clock-sealBeamAt)/1.65));
      for(let n=0;n<end;n++)renderer.draw(meshes.bars[n],4);
    }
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
      if(open&&springAwake&&tier===3&&springAge>4.2&&distance(s,player)<94){
        renderer.draw(meshes.gateGardens[i],0,[0,-.64*(1-ease),0]);
      }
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
    wildlife.draw(fauna,meshes.faunaMeshes,renderer,now,tod);
  }
  if(c.ray)renderer.draw(meshes.faunaMeshes.ray,23,c.ray,-1.43,.08,Math.sin(now*.91)*.18);
  const cameraDistance=Math.hypot(view.eye[0]-pose.origin[0],view.eye[1]-pose.origin[1]-1.50,view.eye[2]-pose.origin[2]);
  const nearAvatar=menu||demo?0:Math.max(altarFade>.975?1:altarFade,clamp((.95-cameraDistance)/.57,0,1));
  if(nearAvatar<1&&(!demo||demo.hero)){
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
const fpsMeter=document.createElement('output');
fpsMeter.hidden=true;fpsMeter.id='frameStats';
fpsMeter.style.cssText='position:fixed;left:50%;transform:translateX(-50%);z-index:2500;padding:5px 10px;pointer-events:none;color:#d8f9f5;background:#061c29ce;border:1px solid #acdcd636;border-radius:5px;font:12px/1.3 Consolas,monospace;white-space:nowrap';
document.body.append(fpsMeter);
function toggleMeter(){
  renderer.meter=fpsMeter;
  fpsMeter.hidden=!fpsMeter.hidden;
  if(!fpsMeter.hidden)fpsMeter.textContent=(renderer.fps||'…')+' FPS  ·  '+canvas.width+'×'+canvas.height+'  ·  '+renderer.gpuName;
}
const qualityNames=['流畅','均衡','高','自动'];
function setQuality(n){
  renderer.qualityLevel(n);$('quality').textContent='画质 · '+qualityNames[n];
}
function initQuality(){
  let n=3;
  try{const saved=localStorage.getItem('qimiao.quality');if(['0','1','2','3'].includes(saved))n=Number(saved);}catch{}
  setQuality(n);
}
function cycleQuality(){
  setQuality((renderer.preference+1)%4);
  try{localStorage.setItem('qimiao.quality',String(renderer.preference));}catch{}
}
$('quality').onclick=cycleQuality;
let menuBeat=-1;
function soundButton(){
  const quiet=!audio?.ctx||audio.muted||audio.ctx.state==='suspended';
  $('menuSound').classList.toggle('muted',quiet);
  $('menuSound').setAttribute('aria-label',quiet?'开启声音':'关闭声音');
  $('menuSound').querySelector('span').textContent=quiet?'开启声音':'声音已开';
}
function menuMusic(active){
  if(!audio?.ctx)return;
  audio.setAmbient(0,false,'ridge',true,false,false,0,active);
  if(!active||audio.muted)return;
  const beat=Math.floor(menuClock/2.24);
  if(beat!==menuBeat){
    menuBeat=beat;const pitch=[293.66,440,554.37,659.25,493.88,440,329.63,369.99][beat%8];
    audio.bell(pitch,0,.026,2.7);
    audio.tone(pitch*.5,3.2,.011,0,'triangle');
  }
}
function openSound(){audio?.ensure();soundButton();if(audio?.ctx)audio.ctx.onstatechange=soundButton;}
$('menuSound').onclick=()=>{const fresh=!audio?.ctx;openSound();if(!fresh)toggleMute();soundButton();};
document.addEventListener('pointerdown',e=>{
  if(phase==='menu'&&!e.target.closest('#menuSound')&&renderer)openSound();
},true);
soundButton();
$('tour').onclick=startTour;
$('returnMenu').onclick=leaveTour;
$('tourStart').onclick=start;
$('replay').onclick=startTour;
$('skipFilm').onclick=()=>tour.active?(touchMode?endTour():leaveTour()):finishShot();
  $('leaveFilm').onclick=leaveTour;
function tourKey(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==='Escape'){e.preventDefault();leaveTour();return;}
  if(e.code==='KeyV'){e.preventDefault();if(!e.repeat)toggleMute();return;}
  if(!tour.done){
    e.preventDefault();if(!e.repeat&&(e.code==='Space'||e.code==='Enter'))endTour();
  }
}
$('start').onclick=start;$('continueGame').onclick=continueAdventure;
window.addEventListener('pagehide',writeAdventureSave);
$('help').onclick=()=>showPanel('help');if($('menuJournal'))$('menuJournal').onclick=()=>openJournal();if($('gameJournal'))$('gameJournal').onclick=()=>openJournal();$('pause').onclick=()=>showPanel('pause');$('close').onclick=()=>hidePanel();if($('mute'))$('mute').onclick=toggleMute;
  $('titleJournal').onclick=()=>{audio?.ensure();openJournal(0);};
  const fullView=$('fullView');
  function syncFullView(){
    fullView.textContent=document.fullscreenElement?'退出全屏':'全屏';
  }
  document.addEventListener('fullscreenchange',syncFullView);
  fullView.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({navigationUI:'hide'});
    }catch{
      fullView.textContent='全屏不可用';
    }
  };
if($('journalClose'))$('journalClose').onclick=()=>closeJournal();
if($('jPrev'))$('jPrev').onclick=()=>switchJournalTab(journalTab-1);
if($('jNext'))$('jNext').onclick=()=>switchJournalTab(journalTab+1);
document.querySelectorAll('.j-tab').forEach(btn=>btn.addEventListener('click',()=>switchJournalTab(Number(btn.dataset.jtab))));
if(journal)journal.addEventListener('cancel',e=>{e.preventDefault();closeJournal();});
if($('musicExit'))$('musicExit').onclick=()=>setMusicMode(false);
  $('musicReplay').onclick=()=>{audio?.ensure();replayScore();};
  $('musicHint').onclick=()=>{showScore=!showScore;syncSealHint();};
if($('musicAutoBtn'))$('musicAutoBtn').onclick=e=>{e.stopPropagation();audio?.ensure();if(autoPlay)stopAutoPlay();else startAutoPlay();};
if($('musicSong'))$('musicSong').onchange=()=>{if(autoPlay)startAutoPlay($('musicSong').value);};
if($('musicBar')){
  $('musicBar').querySelectorAll('.m-key').forEach(btn=>btn.addEventListener('pointerdown',e=>{e.stopPropagation();audio?.ensure();playMusicNote(Number(btn.dataset.note));}));
  $('musicBar').querySelectorAll('.m-reg').forEach(btn=>btn.addEventListener('pointerdown',e=>{e.stopPropagation();audio?.ensure();setMusicReg(Number(btn.dataset.reg));}));
}
panel.addEventListener('cancel',e=>{e.preventDefault();if(page!=='end'&&page!=='error')hidePanel();});
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(!renderer)return;
  if(e.code==='F3'){e.preventDefault();if(!e.repeat)toggleMeter();return;}
  if(phase==='tour'){tourKey(e);return;}
  if(e.code==='Tab'&&!journeyTitle.hidden&&!panel.open&&!journal.open){
    e.preventDefault();
    if(!e.repeat){audio?.ensure();openJournal(0);}
    return;
  }
  if(prologue.shot&&!panel.open&&!journal.open){
    e.preventDefault();if(/^Key[WASD]$/.test(e.code)){keys.add(e.code);return;}if(e.repeat)return;
    if(e.code==='Space'||e.code==='Enter')finishShot();
    else if(e.code==='Escape')showPanel('pause');
    else if(e.code==='KeyV')toggleMute();
    return;
  }
  if(e.code==='Escape'){
    e.preventDefault();if(e.repeat)return;
    if(journal.open){closeJournal();return;}
    if(panel.open){if(page!=='end'&&page!=='error')hidePanel();return;}
    if(phase==='play'&&!ended){if(musicMode)setMusicMode(false);else showPanel('pause');}return;
  }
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
  if(musicMode&&e.target===$('musicSong')&&['ArrowUp','ArrowDown','Home','End','Space','Enter'].includes(e.code))return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&phase==='play'&&!panel.open)e.preventDefault();
  if(e.repeat)return;
  audio?.ensure();
  if(e.code==='KeyV'&&phase==='play'&&!panel.open&&!ended){toggleMute();return;}
  if(e.code==='KeyH'){if(ended||page==='error')return;if(page==='help')hidePanel();else showPanel('help');return;}
  if(panel.open||phase!=='play'||ended)return;
  if(e.code==='Escape'&&musicMode){setMusicMode(false);return;}
  if(musicMode&&nearMusicStones()){
      if(e.code==='KeyR'&&!$('musicReplay').hidden){replayScore();return;}
    const numMatch=/^(?:Digit|Numpad)([1-7])$/.exec(e.code);
    if(numMatch){playMusicNote(Number(numMatch[1])-1);return;}
    if(e.code==='KeyZ'){setMusicReg(0);return;}
    if(e.code==='KeyX'){setMusicReg(1);return;}
    if(e.code==='KeyC'){setMusicReg(2);return;}
    if(e.code==='BracketLeft'||e.code==='Minus'){setMusicReg(musicReg-1);return;}
    if(e.code==='BracketRight'||e.code==='Equal'){setMusicReg(musicReg+1);return;}
  }
  if(e.code==='Space')player.jumpUntil=clock+.11;
  keys.add(e.code);if(e.code==='KeyE')collect();if(e.code==='KeyT')toggleTimeOfDay();if(e.code==='KeyQ'||e.code==='KeyF')ability(e.code);if(e.code==='Escape')showPanel('pause');
});
document.addEventListener('keyup',e=>keys.delete(e.code));
function look(dx,dy){orbit.yaw+=dx*.0022;orbit.pitch=clamp(orbit.pitch-dy*.0022,-1.12,.22);}
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||prologue.shot||phase!=='play'||paused||ended||e.button!==0)return;if(document.pointerLockElement!==canvas){drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);}});
canvas.addEventListener('lostpointercapture',e=>{if(e.pointerType!=='touch')drag=null;});
canvas.addEventListener('wheel',e=>{
  if(prologue.shot||phase!=='play'||paused||ended)return;
  e.preventDefault();
  const units=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
  orbit.zoom=clamp(orbit.zoom*Math.exp(clamp(e.deltaY*units*.0012,-.65,.65)),3.2,9);
},{passive:false});
document.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||prologue.shot||phase!=='play'||paused||ended)return;if(document.pointerLockElement===canvas)look(e.movementX,e.movementY);else if(drag){look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY];}});
document.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')drag=null;});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===canvas){ignoreUnlock=false;if(paused)unlock();return;}if(ignoreUnlock){ignoreUnlock=false;return;}if(phase==='play'&&!paused&&!ended)showPanel('pause');});
function suspend(){clearFingers();keys.clear();if(phase==='play'&&!paused&&!ended)showPanel('pause');}
window.addEventListener('blur',()=>{if(!touchMode||!musicMode||document.activeElement!==$('musicSong'))suspend();});document.addEventListener('visibilitychange',()=>{if(document.hidden){if(touchMode)writeAdventureSave();suspend();}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();showPanel('error');$('sheetBody').textContent='图形设备连接中断，请重新加载场景。';button('重新加载',()=>location.reload(),true);});
  setupFingers();
scene('menu');
requestAnimationFrame(()=>requestAnimationFrame(()=>{
$('menu').inert=true;
try{renderer=new window.TracesRenderer(canvas);initQuality();meshes=createMeshes();renderer.finishPrograms();reset();requestAnimationFrame(frame);}catch(err){$('preparing').hidden=true;showPanel('error');$('sheetBody').textContent=err.message;console.error(err);button('重新加载',()=>location.reload(),true);}
$('menu').inert=false;$('preparing').style.opacity='0';setTimeout(()=>$('preparing').hidden=true,520); }));
})();

