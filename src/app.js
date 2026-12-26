const get=(key,d=0)=>{try{return Number(localStorage.getItem('toast1:'+key))||d}catch{return d}};
const set=(key,v)=>{try{localStorage.setItem('toast1:'+key,v)}catch{}};
const tiers=[
  {key:'E',name:'简单',platform:'宽',echoes:2,perk:'每轮多挡一次'},
  {key:'N',name:'普通',platform:'中等',echoes:3,perk:'增加喷气汽水'},
  {key:'H',name:'困难',platform:'窄',echoes:5,perk:'菜刀和传送门'}
];
if(en)tiers.forEach((mode,i)=>Object.assign(mode,enTiers[i]));
const best=tiers.map((_,i)=>get('goldBest:'+i));
let level=get('level');
if(!tiers[level])level=0;
let chosen=clamp(Math.floor(get('hero')),0,6),muted=!!get('mute'),race=null,paused=false,ready=false,hoverSlot=-1;
let slotPointer=null;
let input=emptyInput(),previous=0,timeBank=0,homeTick=-1,overDelay=0,personal=false;
let replay=null,deathTime=0;
const DEATH=1.15,REPLAY_SPEED=.6,REPLAY_SPAN=2*HZ;
let offerIcon='',pickup=null,bonus=null;
const lines=en?Object.fromEntries(Object.entries(voiceClips).map(([id,c])=>[id,c.text])):{
  double:'等等，怎么有两个我？！',yesterday:'我就是昨天的你呀！',run:'才不要！',
  jackpot:'呜呼！',lose:'逮到你啦！',win:'哈，我先溜啦！'
};
const opening=[
  {duration:1.5,sounds:[[.10,'wind'],[.33,'pop']]},
  {id:'double',sounds:[[.12,'popPink']]},
  {id:'yesterday',sounds:[]},
  {id:'run',sounds:[[.11,'chase']]}
];
let story=null,speech=null,guide='',taught=get('taught'),bonusSaid=false,away=false;
let touch=matchMedia('(pointer:coarse)').matches;
// Keyboard codes and pointer IDs have distinct types. Map order gives the
// most recent direction priority while another key or finger is still down.
const controls=new Map(),introKeys=new Set(),JUMP_BUFFER=.13;
let waitingForMove=false,lastTap=null,quickDir='',secondJump=false;
const actionKeys={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'up',ArrowUp:'up',Space:'up'};
function usePads(){return stage.classList.contains('touch')}
function controlTip(){
  if(en)return usePads()?'Hold ◀ or ▶ to move · Tap ↑ to jump':'← → or A / D to move · Space to jump';
  return usePads()?'按住 ◀ ▶ 移动，点 ↑ 跳':'← → 或 A / D 移动，空格跳'
}
function resize(){
  const w=innerWidth,h=innerHeight,portrait=w/h<.94&&(touch||w<520);
  stage.classList.toggle('portrait',portrait);stage.classList.toggle('touch',touch);
  const ph=clamp(Math.round(h*760/w),1220,1800), height=portrait?ph:touch&&race?800:720;
  const k=Math.min(w/(portrait?760:1280),h/height);
  stage.style.height=height+'px';
  stage.style.transform='translate(-50%,-50%) scale('+k+')';
  const mult=clamp(k*devicePixelRatio,1,1.75);
  scene.width=Math.floor((portrait&&!race?760:W)*mult);
  scene.height=Math.floor((portrait&&!race?ph:H)*mult);
  homeTick=-1;
  $('hotkeys').textContent=en?(usePads()?'Tap a portrait to switch':'← → Pick a runner  ·  Space to run'):(usePads()?'点头像换角色':'← → 选角色　 ·　空格开跑');
  if(ready)repaint();
}
function tell(el,str){if(el.textContent!==str)el.textContent=str}
function soundIcon(){
  $('audio').setAttribute('aria-label',en?(muted?'Unmute sound':'Mute sound'):(muted?'开启声音':'关闭声音'));
  $('audio').innerHTML='<svg viewBox="0 0 40 40"><path d="M2 14H10L21 5V35L10 26H2Z"/><g fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round">'+(muted?'<path d="M26 14L36 25M26 25L36 14"/>':'<path d="M26 13Q33 20 26 27M31 7Q44 20 31 33"/>')+'</g></svg>'
}
$('audio').onclick=()=>{
  setMuted(!muted);set('mute',Number(muted));soundIcon();$('audio').blur();
  if(!muted)resumeVoice()
};
function showStory(rewatch=false){
  stopSounds();speech=null;race=null;
  story={beat:-1,t:0,duration:0,elapsed:0,paused:false,rewatch};
  $('levels').hidden=rewatch;$('subtitle').hidden=true;
  $('curtain').hidden=false;tell($('curtain'),en?'Start!':'开场！');tell($('subtitle'),'');
  stage.classList.add('waiting');page('intro');
  if(rewatch)playStory()
}
function playStory(){
  if(!story||story.beat>=0&&!story.paused)return;
  hideLevelTip();
  away=false;unlock();previous=performance.now();stage.classList.remove('waiting');
  $('curtain').hidden=true;$('levels').hidden=true;
  $('subtitle').hidden=!opening[story.beat]?.id;
  if(story.paused){story.paused=false;resumeVoice()}
  else{sound('service');nextLine()}
}
function nextLine(){
  if(++story.beat===opening.length){finishStory();return}
  const {id,duration}=opening[story.beat];
  story.t=0;story.duration=duration??Math.max(1,voiceDuration(id)+.16);
  $('subtitle').hidden=!id;
  if(id){$('subtitle').dataset.id=id;tell($('subtitle'),lines[id]);speak(id)}
}
function tickStory(dt){
  if(story.paused)return;
  story.elapsed+=dt;
  if(story.beat>=0){
    const before=story.t/story.duration;
    story.t+=dt;
    for(const [at,kind] of opening[story.beat].sounds){
      if(before<at&&story.t/story.duration>=at)sound(kind)
    }
    if(story.t>=story.duration)nextLine()
  }
  if(story)repaint()
}
function finishStory(){
  if(!story)return;
  const {rewatch}=story;
  story=null;stage.classList.remove('waiting');tell($('subtitle'),'');
  if(rewatch)home();
  else{
    const held=[...introKeys];
    set('introSeen',1);start(0,level,true);
    for(const key of held)pressControl(key,actionKeys[key])
  }
}
$('curtain').onclick=scene.onclick=playStory;
$('skipIntro').onclick=finishStory;

// Gameplay lines follow the simulation clock. The result sheet has its own
// clock so muting and unmuting it never starts the line from the beginning.
function say(id,result=false){
  speech={id,result,at:result?performance.now()/1000:faceTime};
  speak(id)
}
function speechAge(){return (speech.result?performance.now()/1000:faceTime)-speech.at}
function resumeVoice(){
  if(story){
    const id=opening[story.beat]?.id;
    if(id&&!story.paused)speak(id,story.t);
  }else if(speech&&(!paused||speech.result)&&speechAge()<voiceDuration(speech.id))speak(speech.id,speechAge())
}
function lesson(id,flag){
  if(taught&flag)return;
  taught|=flag;set('taught',taught);guide=id
}
function showLevel(){
  for(const b of $('levels').children)b.setAttribute('aria-pressed',String(Number(b.dataset.level)===level));
  tell($('best'),String(best[level]));
}
let levelTipTimer;
function hideLevelTip(){
  clearTimeout(levelTipTimer);
  $('levelTip').hidden=true;
}
function showLevelTip(i,brief=false){
  if(paused||race||$('levels').hidden)return;
  const {name,platform,echoes,perk}=tiers[i];
  clearTimeout(levelTipTimer);
  tell($('tierName'),name);
  tell($('tierInfo'),en?platform+' platforms · Up to '+echoes+' echoes · '+perk:platform+'平台 · 最多 '+echoes+' 个分身 · '+perk);
  $('levelTip').hidden=false;
  if(brief)levelTipTimer=setTimeout(hideLevelTip,2200)
}
function buildLevels(){
  tiers.forEach(({key,name},i)=>{
    const b=document.createElement('button');
    b.dataset.level=i;b.textContent=key;
    b.setAttribute('aria-label',key+' '+name);
    b.setAttribute('aria-describedby','levelTip');
    let touchPress=false;
    b.onpointerenter=e=>{if(e.pointerType!=='touch')showLevelTip(i)};
    b.onpointerleave=e=>{if(e.pointerType!=='touch')hideLevelTip()};
    b.onpointerdown=e=>{touchPress=e.pointerType==='touch'};
    b.onpointercancel=hideLevelTip;
    b.onfocus=()=>{if(b.matches(':focus-visible'))showLevelTip(i)};
    b.onblur=()=>{if(!b.matches(':hover'))hideLevelTip()};
    b.onclick=e=>{
      if(e.detail)b.blur();
      if(e.pointerType==='touch'||(e.detail&&touchPress))showLevelTip(i,true);
      if(i===level)return;
      level=i;set('level',i);showLevel();unlock();sound('pick')
    };
    $('levels').append(b)
  });
  showLevel()
}
function select(id,silent=false){
  hideLevelTip();
  chosen=(id+7)%7;const a=HEROES[chosen];set('hero',chosen);
  $('name').textContent=a.name;$('skill').textContent=a.skill;$('detail').textContent=a.tip;
  Array.from($('roster').children).forEach((e,i)=>e.setAttribute('aria-pressed',String(i===chosen)));
  faceTime=0;homeTick=-1;
  if(!silent){unlock();sound('pick')}
  paintHeroPreview(chosen,0);
}
function cancelJump(){
  input.queue=0;secondJump=false;
  // A cancelled hold must not turn into a vacuum on resume.
  if(race?.id===5&&race.mode==='run')race.p.charge=0
}
function clearInput(){
  clearAim();
  for(const id of ['left','right','up']){
    const pad=$(id);
    for(const source of controls.keys()){
      if(typeof source==='number'&&pad.hasPointerCapture(source))pad.releasePointerCapture(source);
    }
    pad.classList.remove('down')
  }
  controls.clear();introKeys.clear();lastTap=null;quickDir='';cancelJump();input=emptyInput()
}
function setDialog(open){
  hideLevelTip();paused=open;$('veil').hidden=!open;
  if(open)$('veil').append($('audio'));
  else{away=false;$('actions').prepend($('audio'))}
  for(const id of ['tools','menu','intro','launch','hud','touch'])$(id).inert=open;
  clearInput();previous=0;document.activeElement?.blur()
}
function page(mode){
  setDialog(false);stage.dataset.page=mode;
  timeBank=0;fx.length=0;shake=0;overDelay=0;
  replay=null;deathTime=0;pickup=bonus=null;
  if(mode!=='game')waitingForMove=false;
  stage.classList.remove('placing','replaying');$('skip').hidden=true;resize()
}
function home(){
  stopSounds();speech=null;race=null;$('levels').hidden=false;showLevel();page('home');select(chosen,true)
}
let previousKitchen;
function start(id=chosen,difficulty=level,wait=false,seed){
  if(!ready)return;
  stopSounds();speech=null;bonusSaid=false;
  unlock();bandTake=(bandTake+1)%3;personal=false;
  waitingForMove=wait;
  if(seed===undefined)seed=nextKitchen(wait?SPLIT:previousKitchen);
  race=new Race(id,eventFX,seed,difficulty);previousKitchen=race.layout;
  buildScene(race.platforms,race.theme);page('game')
}
// Keep only the seed, hero and level. All tapes and player state belong to the old race.
function restart(){start(race.id,race.level,false,race.mode==='lost'?race.seed:undefined)}
function newMap(){start(race.id,race.level)}
function beginReplay(){
  if(!paused||race?.mode!=='lost')return;
  stopSounds();speech=null;
  setDialog(false);deathTime=0;timeBank=0;overDelay=0;fx.length=0;shake=0;
  replay={frame:Math.max(0,race.t-REPLAY_SPAN)};
  stage.classList.add('replaying');$('skip').hidden=false;repaint()
}
function stopReplay(){
  if(!replay)return;
  replay=null;stage.classList.remove('replaying');$('skip').hidden=true;
  deathTime=DEATH;overDelay=0;timeBank=0;repaint();end(false)
}
$('skip').onclick=stopReplay;
const skillEvents=new Set(['shield','flap','bounce','slam','rewind','vacuum','refresh','graze','smash','burn','streak']);
function showRewards(){
  if(pickup){
    const {x,y,total,wing,pull,count}=pickup;
    sound('coin',wing?5:1,x);
    if(wing||pull&&count>1)caption(x,y,'+'+total);
    pickup=null
  }
  if(bonus){
    const {x,y,label,total}=bonus;
    caption(x,y,label+' +'+total,'#ffe883');bonus=null
  }
}
function eventFX(kind,x,y,n,pts,gx,gy){
  if(replay)return;
  if(kind==='device'){
    // args: x,y,deviceKind,ghostIndex (-1 = triggered by the player)
    sound(n,0,x,pts>=0);burst(x,y-12,pts>=0?'jam':n==='blade'?'spark':'puff',6);
    return;
  }
  if(kind==='chain'){sound('pad');burst(x,y,'spark',7);shake=Math.max(shake,2);return}
  if(kind==='coin'){
    if(n===5&&!bonusSaid){bonusSaid=true;say('jackpot')}
    if(race.id===5&&Math.hypot(gx-x,gy-y)>55)fx.push({x,y,t:0,life:.22,kind:'magnet'});
    else burst(x,y,'spark',2);
    // One sound for simultaneous pickups, one total for a vacuum or a wing.
    pickup??={x,y:Math.min(y-54,gy-89),total:0,count:0};
    pickup.total+=pts;pickup.count++;
    if(n===5)pickup.wing=true;
    if(race.vacuumTick===race.t){pickup.pull=true;pickup.x=gx;pickup.y=gy-89}
    return
  }
  // E and N can roll straight into the next lap without a placement break.
  if(kind==='round'||kind==='break'||kind==='lost'||kind==='won')stopBand();
  sound(kind==='guard'?'shield':kind,n,x);
  if(skillEvents.has(kind))skillEffect(kind,x,y,n,pts);
  if(kind==='graze'||kind==='smash'){
    const p=race.p,side=p.x<180?1:p.x>W-180?-1:Math.sign(x-p.x)||-p.dir;
    const at=Math.abs(x-p.x)<112?p.x+side*112:x;
    const label=en?(kind==='graze'?'Close!':'Smash!'):(kind==='graze'?'擦身':'震飞');
    bonus??={x:at,y:Math.min(y-58,p.y-90),label,total:0};
    if(bonus.label!==label)bonus.label=en?'Bonus':'奖励';
    bonus.total+=n;
  }
  if(kind==='jump'||kind==='land')burst(x,y-7,'puff',3);
  if(kind==='double')burst(x,y,'puff',8);
  if(kind==='slam'||kind==='pad'){burst(x,y-12,'puff',8);shake=3}
  if(kind==='dash'||kind==='drop')burst(x,y,'puff',5);
  if(kind==='guard'||kind==='shield'||kind==='rewind'){
    shake=6;burst(x,y,'spark',12);
    caption(x,y-75,en?({guard:'Blocked!',shield:'Shield gone!',rewind:'Rewind!'})[kind]:
      kind==='guard'?'挡住了！':kind==='shield'?'破盾！':'倒带！')
  }
  if(kind==='break'||kind==='round'||kind==='pad'){
    clearAim();
    if(kind==='break'||kind==='pad'){
      if(kind==='break'||!input.up)input.queue=0;
      input.dash=0;secondJump=false;lastTap=null;quickDir=''
    }
  }
  if(kind==='break'||kind==='round'){
    guide='';
    // Race emits its first round inside the constructor, before assignment.
    if(kind==='round'&&x===1)lesson('goal',1);
    if(kind==='round'&&x===2)lesson('echo',4);
  }
  if(kind==='lost'||kind==='won'){
    clearInput();deathTime=0;overDelay=kind==='lost'?DEATH:.28;
    stopVoice();speech=null;guide='';
    burst(x||race.p.x,y||race.p.y-45,kind==='lost'?'jam':'spark',25);shake=6;
    personal=kind==='won'&&race.collected>best[race.level];
    if(personal){best[race.level]=race.collected;set('goldBest:'+race.level,race.collected)}
  }
}
function perkText(a){
  if(a.id===0&&a.shield)return en?'Shield ×1':'护盾 ×1';
  if(a.id===4&&!a.saved)return en?'Rewind ×1':'倒带 ×1';
  if(a.p.cool>0)return (en?'Cooldown ':'冷却 ')+(Math.ceil(a.p.cool*10)/10).toFixed(1)+(en?'s':' 秒');
  if(a.id===5&&a.p.charge>=1)return en?'Release to pull!':'松开强吸！';
  return ''
}
function hud(){
  if(!race)return;
  const a=race,place=a.mode==='place',running=a.mode==='run',frame=replay?replay.frame:a.t;
  const ticks=Math.max(0,(place?a.placeEnd:RUN)-frame);
  stage.classList.toggle('placing',place);
  $('touch').hidden=!running&&!place;
  $('pause').hidden=!running&&!place;
  tell($('score'),String(replay?goldAt(frame):a.collected));
  const chaining=running&&!replay&&a.streak>0&&a.chainTime>0;
  $('multi').hidden=!chaining||a.multi<2;
  if(!$('multi').hidden)tell($('multi'),'×'+a.multi);
  $('chainBar').hidden=!chaining;
  if(chaining)$('chainFill').style.transform='scaleX('+clamp(a.chainTime/CHAIN_SEC,0,1)+')';
  tell($('round'),place?(a.placed?(en?'Set':'就位'):(en?'Place':'布置')):a.round+'/'+ROUNDS);
  tell($('timer'),(Math.ceil(ticks*10/HZ)/10).toFixed(1));
  const perk=running?perkText(a):'';
  $('perk').hidden=!perk;tell($('perk'),perk);
  $('placeText').hidden=!place||a.placed;
  if(place&&!a.placed){
    const [name,effect]=GEAR[a.offer];
    if(offerIcon!==a.offer){
      offerIcon=a.offer;
      const c=$('itemIcon');c.getContext('2d').clearRect(0,0,c.width,c.height);icon(c,pics[a.offer]);
    }
    const how=en?(usePads()?'Hold to preview, tap to place':'Click a spot or press its number'):(usePads()?'轻点放置，按住预览':'点圆圈或按数字');
    const gap=stage.classList.contains('portrait')?'\n':en?'  /  ':'　';
    const timeout=a.level===2?(en?' · Auto on timeout':'，超时自动放'):'';
    tell($('itemHelp'),name+' · '+effect+gap+how+timeout);
  }
  let line='',tip='';
  if(replay&&frame<a.t)tip=en?'Replay · 0.6×':'0.6× 慢放';
  if(running&&(waitingForMove||guide==='goal')){
    if(waitingForMove||a.t<1.6*HZ){line=$('mission').textContent;tip=controlTip()}
    else if(a.t<4*HZ)tip=en?'Flying coins are worth at least 5!':'飞行金币至少值 5 枚';
  }
  if(running&&guide==='echo'&&a.t<3*HZ)tip=en?'Dodge the pink echoes. Dots show their paths.':'躲开粉色分身，虚线提示路线';
  if(!replay&&speech&&!speech.result&&!line)line=lines[speech.id];
  if(running&&a.heat){line=en?'Too hot! Jump!':'要烤焦了，快跳！';tip=''}
  $('hint').hidden=!tip&&!line;tell($('line'),line);tell($('tip'),tip);
}
function dialog(title,html,actions){
  setDialog(true);
  $('topic').textContent=title;$('words').innerHTML=html;$('opts').replaceChildren();
  for(const [label,fn,main] of actions){
    const b=document.createElement('button');b.className=main?'primary':'secondary';
    b.textContent=label;b.onclick=()=>fn();$('opts').append(b);
  }
  $('opts').querySelector('.primary').focus({preventScroll:true});
}
function resume(){
  setDialog(false);unlock();resumeVoice()
}
function goldAt(frame){
  return race.log[frame].gold
}
function end(announce=true){
  const win=race.mode==='won',id=win?'win':race.reason==='echo'?'lose':null;
  if(en)englishResult(win,announce,id);
  else dialog(win?'成功逃出厨房！':race.reason==='burn'?'烤焦了！':race.reason==='blade'?'被菜刀击中了！':'撞上第 '+race.fatalSource+' 轮的我了！',
    (announce&&id?'<p class="quote">“'+lines[id]+'”</p>':'')+
    '<strong>'+race.collected+' 枚金币</strong><p>'+tiers[race.level].name+'　·　'+race.hero.name+'　·　第 '+race.round+' / '+ROUNDS+' 轮</p>'+
    (win?'<p class="note">'+(personal?'刷新通关纪录！':'通关纪录 '+best[race.level]+' 枚')+'</p>':''),
    win?[['重新选择',home],['再跑一次',restart,true]]:[['选角',home],['回放',beginReplay],['换张图',newMap],['同图重来',restart,true]]);
  if(announce&&id)say(id,true)
}
function pause(){
  if(paused||replay||!race||overDelay||!['run','place'].includes(race.mode))return;
  stopSounds();
  if(en)return dialog('Paused','<p>'+tiers[race.level].name+' · '+race.hero.name+' · '+race.hero.skill+'</p><p class="note">'+race.hero.tip+'</p><small>Returning to the menu ends this run.</small>',[['Menu',home],['Resume',resume,true]]);
  dialog('暂停','<p>'+tiers[race.level].name+'　·　'+race.hero.name+'　·　'+race.hero.skill+'</p><p class="note">'+race.hero.tip+'</p><small>重选角色或难度会结束本局</small>',[['重新选择',home],['继续',resume,true]])
}
function help(){
  const place=usePads()?'点圆圈':'点圆圈或按数字';
  const legacy=get('goldBest');
  const mode=tiers[level];
  if(en)return dialog('How to play',englishRules(mode,legacy),[['Back',resume],['Watch intro',()=>showStory(true)],['Run!',start,true]]);
  dialog('玩法说明','<div class="rules"><p><b>活过 6 轮</b>　每轮 8 秒。'+controlTip()+'。</p>'+
    '<p><b>抢金币</b>　飞币值5枚，连吃4枚双倍、8枚三倍。</p>'+
    '<p><b>躲分身</b>　粉色分身会重走旧路，擦身而过加 3 枚。</p>'+
    '<p><b>别久站</b>　脚下发烫就跳开。</p>'+
    '<p><b>放机关</b>　'+BREAK/HZ+' 秒内'+place+'，分身也能触发。</p></div>'+
    '<p class="note">'+mode.name+' · 最多 '+mode.echoes+' 个分身 · '+mode.perk+(level===2?' · 超时自动放':'')+'</p>'+
    '<p class="note">'+(legacy?'旧版纪录 '+legacy+' 枚　':'')+(usePads()?'点右上角暂停':'Esc / P 暂停 · M 静音')+'</p>',
    [['返回',resume],['重看开场',()=>showStory(true)],['开跑！',start,true]])
}
$('help').onclick=help;$('pause').onclick=pause;$('start').onclick=()=>start();
function updateButtons(){
  let dir='',up=false;
  for(const action of controls.values()){
    if(action==='up')up=true;
    else if(action)dir=action
  }
  input.left=dir==='left';input.right=dir==='right';input.up=up;
  for(const k of ['left','right','up'])$(k).classList.toggle('down',input[k])
}
function pressControl(source,action,drag=false){
  if(paused||away||!race||!['run','place'].includes(race.mode))return;
  if(!drag&&controls.has(source))return;
  if(waitingForMove){
    waitingForMove=false;previous=performance.now();timeBank=STEP
  }
  const alreadyDown=input[action];
  controls.delete(source);controls.set(source,action);updateButtons();
  // Dragging or revealing an older held direction is never a second tap.
  if(drag){lastTap=null;quickDir='';input.dash=0;return}
  if(action==='up'){
    secondJump=input.queue===JUMP_BUFFER;input.queue=JUMP_BUFFER
  }else if(!alreadyDown&&(race.mode==='run'||race.placeEnd-race.t<=JUMP_BUFFER*HZ)){
    quickDir=action;
    const now=performance.now();
    if(lastTap?.key===action&&now-lastTap.at<270)input.dash=action==='left'?-1:1;
    lastTap={key:action,at:now}
  }
}
function releaseControl(source,cancel=false){
  const action=controls.get(source);
  if(!controls.delete(source))return;
  updateButtons();
  if(action==='up'&&!input.up&&(cancel||race.mode==='place'&&race.placeEnd-race.t>JUMP_BUFFER*HZ))cancelJump();
  if(cancel&&action!=='up'){lastTap=null;quickDir='';input.dash=0}
}
function stepControls(){
  if(race.mode==='place'){
    // A press within the last frame still counts. Hover alone never chooses.
    if(race.t===race.placeEnd-1&&slotPointer!==null&&hoverSlot>=0)race.place(hoverSlot);
    race.step(input);return
  }
  // A press and release can both arrive between animation frames.
  const pulse=!input.left&&!input.right&&quickDir;
  quickDir='';
  if(pulse)input[pulse]=true;
  race.step(input);
  if(pulse)input[pulse]=false;
  if(secondJump){input.queue=JUMP_BUFFER;secondJump=false}
}
for(const k of ['left','right','up']){
  const button=$(k);
  button.onpointerdown=e=>{
    if(paused||away||e.button!==0)return;
    e.preventDefault();button.setPointerCapture(e.pointerId);pressControl(e.pointerId,k);
  };
  button.onpointermove=e=>{
    if(k==='up'||!controls.has(e.pointerId))return;
    const r=button.parentElement.getBoundingClientRect(),margin=r.height*.25;
    const inside=e.clientY>=r.top-margin&&e.clientY<=r.bottom+margin&&e.clientX>=r.left-margin&&e.clientX<=r.right+margin;
    const dir=inside?(e.clientX<(r.left+r.right)/2?'left':'right'):'';
    if(dir!==controls.get(e.pointerId))pressControl(e.pointerId,dir,true);
  };
  button.onpointerup=e=>releaseControl(e.pointerId);
  button.onlostpointercapture=button.onpointercancel=e=>releaseControl(e.pointerId,true)
}
function pickSlot(e){
  if(paused||race?.mode!=='place'||race.placed)return -1;
  const r=scene.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
  let near=-1,d=usePads()?84:64;
  race.openSlots.forEach(i=>{
    const [px,py]=race.slots[i];
    const dist=Math.hypot(x-px,y-py+slotRadius()+8);
    if(dist<d){near=i;d=dist}
  });
  return near
}
function aim(i){
  if(i===hoverSlot)return;
  hoverSlot=i;scene.style.cursor=i<0?'':'pointer'
}
function clearAim(){
  const id=slotPointer;
  slotPointer=null;aim(-1);
  if(id!==null&&scene.hasPointerCapture(id))scene.releasePointerCapture(id)
}
// A tap places normally. While held, one finger can change its mind without
// stealing another finger from the movement pads.
scene.onpointerdown=e=>{
  if(e.button!==0||slotPointer!==null)return;
  const i=pickSlot(e);if(i<0)return;
  e.preventDefault();scene.setPointerCapture(e.pointerId);
  slotPointer=e.pointerId;aim(i)
};
scene.onpointermove=e=>{
  if(slotPointer===null ? e.pointerType==='touch'||e.buttons : e.pointerId!==slotPointer)return;
  aim(pickSlot(e))
};
scene.onpointerup=e=>{
  if(e.pointerId!==slotPointer)return;
  const i=pickSlot(e);clearAim();
  if(i>=0)race.place(i)
};
scene.onpointercancel=scene.onlostpointercapture=e=>{if(e.pointerId===slotPointer)clearAim()};
scene.onpointerleave=()=>{if(slotPointer===null)aim(-1)};
window.addEventListener('keydown',e=>{
  if(!ready||e.altKey||e.metaKey||e.ctrlKey)return;
  const key=e.code,n=/^(Digit|Numpad)\d$/.test(key)?Number(key.slice(-1)):-1;
  if(key==='Tab')return;
  if((e.target.tagName==='BUTTON'||e.target.id==='language')&&['Space','Enter'].includes(key)&&e.target.matches(':focus-visible')&&(!race||paused)){
    if(e.repeat)e.preventDefault();return
  }
  if(['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key))e.preventDefault();
  if(e.repeat)return;
  if(key==='KeyM'){$('audio').click();return}
  if(story){
    if(story.beat>=0&&!story.paused&&!story.rewatch&&actionKeys[key])introKeys.add(key);
    if(key==='Escape')finishStory();
    else if(key==='Space'||key==='Enter')playStory();
    return
  }
  if(replay){if(key==='Escape'||key==='Space'||key==='Enter')stopReplay();return}
  if(paused){
    if(key==='Escape'||key==='KeyP'||key==='Space'||key==='Enter'){
      if(race&&['lost','won'].includes(race.mode)){
        if(key==='Escape')home();else if(key!=='KeyP')restart()
      }else resume()
    }return
  }
  if(!race){
    if(key==='Space'||key==='Enter')start();
    if(n>0&&n<=7)select(n-1);
    if(key==='ArrowLeft'||key==='KeyA')select(chosen-1);
    if(key==='ArrowRight'||key==='KeyD')select(chosen+1);
    return
  }
  if(key==='Escape'||key==='KeyP'){pause();return}
  if(race.mode==='place'&&n>=0){
    if(n>0&&n<=race.openSlots.length)race.place(race.openSlots[n-1]);
    return
  }
  if(actionKeys[key])pressControl(key,actionKeys[key])
});
window.addEventListener('keyup',e=>{introKeys.delete(e.code);releaseControl(e.code)});
function loseFocus(){
  hideLevelTip();away=true;clearInput();previous=0;stopSounds();
  if(speech?.result)speech=null;
  if(story){
    if(story.beat>=0){
      story.paused=true;stage.classList.add('waiting');
      $('subtitle').hidden=true;tell($('curtain'),en?'Resume':'继续');$('curtain').hidden=false
    }
    return
  }
  if(waitingForMove)return;
  if(replay)stopReplay();else pause()
}
function regainFocus(){away=false;previous=0}
window.addEventListener('blur',loseFocus);
window.addEventListener('focus',regainFocus);
document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus();else regainFocus()});
window.addEventListener('resize',()=>{clearAim();resize()});
window.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&!touch){touch=true;resize()}
});
function repaint(){
  if(story)drawIntro(story.beat,story.duration?story.t/story.duration:0,story.elapsed);
  else if(race){drawGame(faceTime);hud()}else paintHome(faceTime)
}
function loop(stamp){
  const elapsed=previous?Math.max(0,(stamp-previous)/1000):0,dt=Math.min(.1,elapsed);previous=stamp;
  if(away||waitingForMove){requestAnimationFrame(loop);return}
  if(story)tickStory(elapsed);
  else if(!paused){
    faceTime+=dt;
    if(!race){
      if(homeTick===-1){paintHome(faceTime);homeTick=0}
      if(previewFrame(faceTime)!==homeTick){paintHeroPreview(chosen,faceTime);homeTick=previewFrame(faceTime)}
    }else if(overDelay>0){
      // Live and replay freeze on the same impact frame for the full flight.
      overDelay=Math.max(0,overDelay-dt);
      if(race.mode==='lost')deathTime=DEATH-overDelay;
      updateFx(dt);repaint();
      if(overDelay===0){if(replay)stopReplay();else end()}
    }else{
      timeBank+=dt*(replay?REPLAY_SPEED:1);
      while(timeBank>=STEP&&!overDelay){
        timeBank-=STEP;
        if(replay){
          replay.frame=Math.min(race.t,replay.frame+1);
          if(replay.frame===race.t)overDelay=DEATH;
        }else stepControls()
      }
      showRewards();
      if(speech&&speechAge()>=voiceDuration(speech.id)+.18)speech=null;
      music();updateFx(dt);repaint()
    }
  }
  requestAnimationFrame(loop)
}
async function boot(){
  prepareVoices();resize();await loadArt();soundIcon();buildLevels();
  HEROES.forEach((a,i)=>{
    const b=document.createElement('button'),c=buf(200,200);
    b.className='choice';b.title=a.name+' · '+a.skill;b.setAttribute('aria-label',a.name);
    icon(c,tiles[i][0]);b.append(c);b.onclick=()=>{select(i);b.blur()};$('roster').append(b)
  });
  ready=true;
  if(get('introSeen'))home();else showStory();
  requestAnimationFrame(loop)
}
boot().catch(e=>{$('boot').textContent=en?'Could not load the kitchen. Reopen the complete HTML file.':'厨房图像未载入，请重新打开完整的 HTML 文件。';console.error(e)});
