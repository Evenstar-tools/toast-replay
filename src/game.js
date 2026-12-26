// Deterministic arcade simulation. All distances are in the 1280 × 720 playfield.
const W=1280, H=720, FLOOR=654, HZ=120, STEP=1/HZ, RUN=8*HZ, BREAK=3*HZ, SETTLE=Math.round(.6*HZ), ROUNDS=6;
const HEROES=[
  {name:'黄油吐司',skill:'黄油护盾',tip:'每局挡一次撞击，震飞附近分身。',speed:365,h:90},
  {name:'加班鸽',skill:'带薪滑翔',tip:'长按跳跃滑翔，空中再按扇飞分身。',speed:382,h:84},
  {name:'锅盖蛙',skill:'空中二段跳',tip:'空中再跳一次，踩中分身还能弹起。',speed:363,h:78},
  {name:'纸袋仔',skill:'穿板急坠',tip:'空中再跳急坠，落地震飞分身赚金币。',speed:395,h:86},
  {name:'暴走闹钟',skill:'时光倒带',tip:'空中再跳可倒带一秒，每轮限一次。',speed:339,h:82},
  {name:'溏心蛋',skill:'吸金蛋黄',tip:'按住跳跃蓄满力，松开吸走周围金币。',speed:342,h:77},
  {name:'滑头鼬',skill:'穿影冲刺',tip:'连按方向或空中再跳，穿过分身可连冲。',speed:424,h:69}
];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mix=(a,b,f)=>a+(b-a)*f;
const emptyInput=()=>({left:false,right:false,up:false,queue:0,dash:0});
const inReach=(p,x,y,pull)=>Math.hypot(x-p.x,y-p.y+36)<=(pull?200:53);
function actor(x=93,y=FLOOR){
  return {x,y,vx:0,vy:0,dir:1,ground:true,grace:.1,air:true,dash:0,cool:0,charge:0,drop:false,glide:false,phase:0,inv:0,pose:0,slide:0,boost:0,lock:-1,spin:0};
}
class Race{
  constructor(id,feedback=()=>{},seed=Math.floor(Math.random()*4294967296),level=0){
    this.id=id;this.hero=HEROES[id];this.emit=feedback;this.seed=seed;this.rand=rngFor(seed);
    this.level=level===1||level===2?level:0;
    this.echoLimit=[2,3,5][this.level];
    [this.hitX,this.hitY]=[[36,46],[39,49],[43,54]][this.level];
    Object.assign(this,makeKitchen(this.rand,this.level,seed>>>30));
    this.p=actor(this.layout===SPLIT?W/2:93);
    this.round=1;this.t=0;this.mode='run';this.tracks=[];this.tapes=[];this.devices=[];
    this.shield=true;this.saved=false;this.collected=0;this.aliveTicks=0;this.hits=[];
    gadgetSet(this);this.startLeg();
  }
  startLeg(){
    this.t=0;this.mode='run';this.saved=false;this.guard=this.level===0;
    this.offer=null;this.openSlots=[];this.exit=undefined;this.placed=false;
    this.previews=null;this.placedSlot=-1;this.fatalSource=null;
    const p=this.p;
    if(p.dash>0)p.vx=p.dir*this.hero.speed;
    p.inv=this.round===1?0:Math.max(p.inv,[1.75,1.4,.8][this.level]);p.dash=0;p.cool=0;p.drop=false;p.air=true;
    p.charge=0;this.vacuumTick=-1;this.smashed=new Set();this.refreshed=new Set();this.stuns=[];this.firedAt=-1;
    resetStakes(this);
    this.log=[this.snapshot()];this.actions=[];this.coins=[];this.startGold=this.collected;
    this.signals=[];this.hits=[];this.reason='';
    for(const d of this.devices)d.pulses=[];
    this.predict();fillCoins(this);baitCoin(this);
    this.emit('round',this.round);
  }
  snapshot(){return {...this.p,jump:!this.p.ground,gold:this.collected,heat:this.heat}}
  prepare(){
    this.tapes.push({source:this.round,path:this.log,actions:this.actions,count:this.devices.length,signals:this.signals});
    // One extra lap at the previous density before E and N reach their cap.
    const limit=this.echoLimit-Number(this.level<2&&this.round===this.echoLimit);
    const expired=this.tapes.length>limit;
    if(expired)this.tapes.shift();
    this.offer=this.offers[this.round-1];
    if(!this.offer){this.round++;this.startLeg();return}
    // The finished run's moments must not replay while the clock restarts for placement.
    this.signals=[];for(const d of this.devices)d.pulses=[];
    // A dropped echo may have propelled another one. Refresh its preview too.
    if(expired||this.stuns.length){this.stuns=[];this.predict();this.signals=[]}
    else this.tracks.push(this.log);
    this.mode='place';this.t=0;this.placeEnd=BREAK;
    this.openSlots=this.slots.map((_,i)=>i).filter(i=>!this.devices.some(d=>d.slot===i));
    this.openSlots=slotChoices(this);
    this.previews=new Map(this.openSlots.map(i=>[i,this.previewChoice(i)]));
    // On timeout the random draw for the slot precedes the draw for blade
    // rotation. Suppress a conflicting prediction until the player commits.
    if(this.offer==='blade'){
      const rand=this.rand.fork(),i=this.timeoutSlot(rand),plan=this.previews.get(i);
      if(plan?.at>0){
        const timed=this.previewChoice(i,rand);
        plan.afterPick=timed.at!==plan.at||timed.onTrail!==plan.onTrail||
          timed.branch.length!==plan.branch.length||
          plan.branch.some((q,j)=>q.x!==timed.branch[j].x||q.y!==timed.branch[j].y);
      }
    }
    this.emit('break');
  }
  timeoutSlot(rand){
    const safe=this.safeSlots();
    return safe[Math.floor(rand()*safe.length)];
  }
  // Project a manual choice on its own copy. A blade must have the same
  // phase here and after confirmation, without drawing from the real RNG.
  previewChoice(slot,rand=this.rand.fork()){
    const sim=Object.assign(Object.create(this),{
      round:this.round+1,t:0,devices:this.devices.slice(),rand,
      stuns:[],signals:[],mode:'run'
    });
    addGear(sim,this.offer,slot,this.exit);
    sim.predict();
    const path=sim.tracks.at(-1);
    // Only mark a real first contact by the just-finished run. A portal
    // entered at the other end must not light up this entrance.
    for(const t of sim.signals.keys()){
      if(!sim.signals[t])continue;
      const event=sim.signals[t].find(s=>s.source===this.round&&(s.d.slot===slot||s.d.slot===this.exit));
      if(!event)continue;
      const before=this.log[t-1],now=path[t-1];
      const onTrail=event.d.slot===slot&&Math.hypot(before.x-now.x,before.y-now.y)<1;
      // Follow just this impulse, not subsequent bounces or teleports.
      const kind=event.d.kind;
      const branch=[path[t]],until=Math.min(RUN,t+HZ*(kind==='portal' ? .45 : 1.4));
      for(let j=t+1;j<=until;j++){
        const q=path[j],p=path[j-1];
        if(Math.hypot(q.x-p.x,q.y-p.y)>19)break;
        branch.push(q);
        if(sim.signals[j]?.some(s=>s.source===this.round))break;
        if(kind==='peel'?!q.slide:kind!=='portal'&&q.ground)break;
      }
      return {branch,at:t,onTrail};
    }
    return {at:-1,onTrail:false};
  }
  safeSlots(){
    // Blade pivot y-57 vs. actor centre y-36. Clear its entire 47+42 sweep.
    const offset=this.offer==='blade'?21:0;
    return this.openSlots.filter(i=>{
      const [x,y]=this.slots[i];
      return Math.hypot(x-this.p.x,y-this.p.y-offset)>90;
    });
  }
  place(i){
    if(this.mode!=='place'||this.placed||!this.openSlots.includes(i))return false;
    addGear(this,this.offer,i,this.exit);this.placed=true;this.placedSlot=i;
    // Give a last-moment pick the same short preview as an immediate one.
    this.placeEnd=this.t+SETTLE;
    this.emit('pad',...this.slots[i]);return true;
  }
  // Play the original positions exactly until a newly placed prop changes a ghost's
  // route. From then on the same controls run through the same platform physics.
  predict(){
    this.tracks=this.tapes.map(({source,path,actions,count,signals:was},index)=>{
      const ghost=Object.create(this);
      ghost.emit=()=>{};ghost.isEcho=true;ghost.p={...path[0]};
      const projection=[path[0]];
      ghost.log=projection;ghost.saved=false;
      // Local indices slide when an echo expires. Compare original round IDs
      // so a missing push invalidates the recorded route even at index zero.
      const pushes=(list)=>(list||[]).filter(s=>s.source<source&&(s.d.kind==='spring'||s.d.kind==='jet'))
        .map(s=>`${s.source}:${s.d.slot}`).sort().join();
      let changed=false,queue=0;
      for(let frame=1;frame<=RUN;frame++){
        ghost.t=frame;
        const act=actions[frame-1];
        const hit=(d)=>{
          (this.signals[frame]??=[]).push({d,index,source,round:this.round});
          if(this.devices.indexOf(d)>=count||d.kind==='blade')changed=true;
        };
        if(!changed&&pushes(was?.[frame])!==pushes(this.signals[frame]))changed=true;
        if(!changed){
          // Reuse recorded contacts too: a teleport or spring may already
          // have carried the old actor out of its own trigger this tick.
          for(const d of act.contacts)hit(d);
          ghost.p={...path[frame]};
          if(act.rewind)ghost.saved=true;
          queue=act.rest??0;
          // The real loop stops at the first device that triggers, so new props
          // only get a look when no old one fired this tick.
          if(!act.contacts.length)ghost.devicesAtFeet(hit,count);
        }else{
          // The recorded queue is the key buffer the original run saw. Take it only on
          // a fresh press; otherwise keep this ghost's own leftover, so a jump spent
          // earlier is not replayed and a buffered jump is not lost.
          const prev=actions[frame-2]?.rest??0;
          const u={...act,queue:act.queue!==prev?act.queue:queue};
          ghost.move(u);queue=u.queue;
          for(const s of this.signals[frame]||[])if(s.index<index)ghost.shove(s.d);
          ghost.devicesAtFeet(hit);
        }
        projection.push(changed?ghost.snapshot():path[frame]);
      }
      return this.displace(projection,index);
    });
    // Keep same-frame trigger order stable and remove duplicate contacts (recorded
    // contact plus feet scan); each echo/device pair fires at most once per tick.
    for(const [frame,events] of Object.entries(this.signals)){
      const seen=new Set();
      this.signals[frame]=events.sort((a,b)=>a.index-b.index||a.d.slot-b.d.slot)
        .filter(e=>{const key=`${e.index}:${e.d.slot}`;if(seen.has(key))return false;seen.add(key);return true});
    }
  }
  // Only projections move. The original tape remains available to the next round.
  knock(radius,only=-1){
    if(this.isEcho)return;
    const p=this.p;
    let reproject=false;
    this.tracks=this.tracks.map((path,index)=>{
      const g=path[this.t];
      if(!g||g.stun||(only!==-1?index!==only:Math.hypot(g.x-p.x,g.y-p.y)>radius))return path;
      // Contacts resolved after a device fired can only interrupt future signals.
      const fired=this.firedAt===this.t&&this.signals[this.t]?.some(s=>s.index===index);
      const start=this.t+(fired?1:0),end=start+Math.round(HZ*.72);
      const dir=g.x<120?1:g.x>W-120?-1:Math.sign(g.x-p.x)||p.dir;
      const arc={start,end,x:g.x,y:g.y,dir};
      (this.stuns[index]??=[]).push(arc);
      if(this.id===3&&!this.smashed.has(index)){
        this.smashed.add(index);prize(this,'smash',g.x,g.y-32,3);
      }
      if(index<this.tracks.length-1){
        for(let f=start;f<end;f++)if(this.signals[f]?.some(s=>s.index===index&&(s.d.kind==='jet'||s.d.kind==='spring'))){
          reproject=true;break;
        }
      }
      return this.displace(path.slice(),index,[arc]);
    });
    // A cancelled jet or spring can also change a later echo's route.
    if(reproject&&this.tapes.length){this.signals=[];this.predict()}
  }
  displace(path,index,arcs=this.stuns[index]){
    if(!arcs)return path;
    for(const {start,end,x,y,dir} of arcs){
      const back=path[Math.min(end,path.length-1)];
      for(let f=start;f<end&&f<path.length;f++){
        const u=(f-start+1)/(end-start+1),blend=u*u*(3-2*u),lift=4*u*(1-u);
        path[f]={...path[f],stun:true,jump:true,ground:false,pose:3,
          x:clamp(mix(x,back.x,blend)+dir*lift*154,45,W-45),
          y:clamp(mix(y,back.y,blend)-lift*112,112,FLOOR)};
        if(this.signals[f])this.signals[f]=this.signals[f].filter(s=>s.index!==index);
      }
    }
    return path;
  }
  jump(force){
    const p=this.p;
    p.vy=force;p.grace=0;p.ground=false;p.glide=false;
    this.emit('jump',p.x,p.y);
  }
  dash(dir){
    const p=this.p;
    if(p.cool>0||p.drop)return;
    p.dir=dir;p.dash=.20;p.cool=.85;p.inv=Math.max(p.inv,.28);p.vy=0;p.slide=p.boost=0;
    this.emit('dash',p.x,p.y-32);
  }
  // Test the next 83 ms with the same steering and one-way platform rules.
  // A deliberate bag slam can still pass through a platform to the floor.
  landingSoon(dir){
    const probe={...this.p};
    const airSkill=!this.isEcho&&probe.air&&(this.id===1||this.id===2||
      (this.id===4&&!this.saved)||(this.id===6&&probe.cool===0));
    for(let i=0;i<10;i++){
      this.advance(probe,dir,false);
      // A pressed air skill beats a queued ground jump if the echo gets there first.
      if(airSkill&&probe.inv<=i*STEP&&this.tracks.some(path=>this.encounter(probe,path[this.t+i])==='hit'))return false;
      if(probe.ground)return this.id!==3||probe.y===FLOOR;
    }
    return false;
  }
  move(u){
    const p=this.p, id=this.id, h=STEP;
    const dir=Number(u.right)-Number(u.left);
    p.inv=Math.max(0,p.inv-h);p.cool=p.cool<=h+1e-9?0:p.cool-h;
    if(p.dash>0&&p.dash<=h+1e-9){p.dash=0;p.vx=p.dir*this.hero.speed}
    else p.dash=Math.max(0,p.dash-h);
    p.grace=p.ground?.1:Math.max(0,p.grace-h);
    if(id===5){
      if(u.up&&p.cool===0){
        p.charge+=h/.55;
        if(p.charge>1-1e-9)p.charge=1;
      }else{
        if(!u.up&&p.charge===1){this.vacuumTick=this.t;p.cool=2}
        p.charge=0;
      }
    }
    if(id===6&&u.dash)this.dash(u.dash);
    u.dash=0;
    const buffered=u.queue>0&&p.dash<=0&&!p.ground&&!p.drop&&p.vy>0&&this.landingSoon(dir);
    if(u.queue>0&&p.dash<=0){
      if(p.grace>0&&p.slide<=0){
        this.jump(-877);u.queue=0;
      }else if(p.air&&!p.drop&&!p.ground&&!buffered){
        if(id===1){
          p.air=false;p.vy=Math.min(p.vy-135,-345);u.queue=0;
          this.knock(240);this.emit('flap',p.x,p.y-32);
        }
        if(id===2){
          // A quick second tap must never brake the first jump or a spring.
          p.air=false;this.jump(Math.min(p.vy,-766));this.emit('double',p.x,p.y);u.queue=0
        }
        if(id===3&&p.y<FLOOR-22){
          if(!dir)p.vx=0;
          p.drop=true;p.vy=1300;p.air=false;p.slide=p.boost=0;
          this.emit('drop',p.x,p.y-32);u.queue=0
        }
        if(id===4&&!this.saved){
          const old=this.log[Math.max(0,this.t-HZ)];
          this.saved=true;u.queue=0;
          if(!this.isEcho&&this.actions.length)this.actions.at(-1).rewind=true;
          this.emit('rewind',p.x,p.y-32,old.x,old.y-32);
          const {gold,heat,jump,...motion}=old;
          Object.assign(p,motion);p.inv=Math.max(p.inv,1.2);
          // Rewind to the old spot without forcing the old steering on the player.
          if(!p.slide&&!p.boost&&dir*p.vx<0){p.dir=dir;p.vx=0}
          return;
        }
        if(id===6&&p.cool===0){this.dash(dir||p.dir);u.queue=0}
      }
    }
    // Preserve one queued jump through a grounded dash, including its first tick.
    if(u.queue>0)u.queue=Math.max(p.dash>0&&p.ground?h:0,u.queue-h);
    this.advance(p,dir,u.up&&!buffered);
  }
  advance(p,dir,up){
    const id=this.id,h=STEP;
    p.slide=Math.max(0,p.slide-h);p.boost=Math.max(0,p.boost-h);p.spin=Math.max(0,p.spin-h);
    if(p.boost>0||p.slide>0){
      p.vx=p.dir*(p.boost>0?875:705);p.vy=Math.min(1200,p.vy+1780*h);
    }else if(p.dash>0){p.vx=990*p.dir;p.vy=0}
    else{
      if(dir)p.dir=dir;
      const braking=!dir||dir*p.vx<0;
      const accel=(p.ground?(braking?7600:4600):3300)*h;
      p.vx+=clamp(dir*this.hero.speed-p.vx,-accel,accel);
      if(p.glide&&!up&&p.vy>0)p.vy=Math.max(265,p.vy);
      p.glide=id===1&&up&&p.vy>=0&&!p.ground;
      p.vy=Math.min(p.drop?1500:p.glide?112:1200,p.vy+1780*h);
    }
    const nx=p.x+p.vx*h;
    p.x=clamp(nx,45,W-45);
    if(p.x!==nx)p.vx=p.dash=p.slide=p.boost=0;
    const was=p.ground,oldY=p.y;
    p.y+=p.vy*h;p.ground=false;
    if(p.vy>=0){
      let ground=FLOOR;
      for(const a of this.platforms){
        if(!p.drop&&oldY<=a.y+.01&&p.y>=a.y&&p.x>=a.x-5&&p.x<=a.x+a.w+5)ground=Math.min(a.y,ground);
      }
      if(p.y>=ground){
        p.y=ground;p.vy=0;p.ground=true;p.air=true;p.glide=false;
        if(!was&&p===this.p){
          if(p.drop){this.knock(178);this.emit('slam',p.x,p.y-32)}
          else this.emit('land',p.x,p.y);
        }
        p.drop=false;
      }
    }
    if(p.y<178){p.y=178;p.vy=Math.max(p.vy,0)}
    p.phase+=Math.abs(p.vx)*h;
    p.pose=p.drop?0:!p.ground?3:Math.abs(p.vx)>38?(Math.floor(p.phase/38)%2+1):0;
  }
  launch(d){
    const p=this.p;p.dash=0;p.drop=false;p.grace=0;p.glide=false;
    if(d.kind==='peel'){
      p.boost=0;p.slide=.44;p.vx=p.dir*705;
    }else if(d.kind==='spring'){
      p.slide=0;p.boost=0;p.vy=-1165;p.ground=false;p.air=true;p.pose=3;
    }else if(d.kind==='jet'){
      p.slide=0;p.dir=d.dir;p.boost=.43;p.vy=-490;p.ground=false;p.pose=3;
    }else if(d.kind==='portal'){
      [p.x,p.y]=this.slots[d.other];p.ground=true;p.vy=0;p.lock=d.other;p.slide=0;p.boost=0;
    }else if(d.kind==='blade'){
      p.spin=.46;p.vy=-800;p.dir=p.x<d.x?-1:1;p.ground=false;p.boost=.33;
    }
  }
  devicesAtFeet(hit,from=0){
    const p=this.p;
    if(p.lock!==-1){
      const [x,y]=this.slots[p.lock];
      if(Math.abs(x-p.x)>65||Math.abs(y-p.y)>110)p.lock=-1;
    }
    for(let i=from;i<this.devices.length;i++){
      const d=this.devices[i];
      if(d.kind==='blade'){
        const tip=bladeTip(d,this.t);
        if(Math.hypot(p.x-tip.x,p.y-36-tip.y)>42)continue;
        if(!this.isEcho){
          if(p.inv<=0)this.emit('blade',tip.x,tip.y);
          this.harm('blade',tip.x);return
        }
        if(p.spin>0)continue;
      }else{
        if(p.lock===d.slot||Math.abs(p.x-d.x)>(d.kind==='portal'?34:40))continue;
        if(p.y>d.y+1||p.y<d.y-(d.kind==='portal'?63:7)||(!p.ground&&d.kind!=='portal'))continue;
      }
      p.lock=d.slot;this.launch(d);hit(d);return;
    }
  }
  fire(d,index=-1){
    if(!(d.pulses.at(-1)>=this.t))d.pulses.push(this.t);
    this.emit('device',d.x,d.y,d.kind,index);
    if(index>=0&&this.shove(d))this.emit('chain',this.p.x,this.p.y-48,d.kind);
  }
  // A ghost's jet has real range. It can even blow another actor into a device.
  shove(d){
    const p=this.p;
    if(this.id===3&&p.drop)return false;
    const along=(p.x-d.x)*d.dir;
    const jet=d.kind==='jet'&&along>-24&&along<245&&Math.abs(p.y-d.y)<78;
    const spring=d.kind==='spring'&&Math.abs(p.x-d.x)<54&&p.y<d.y&&p.y>d.y-130;
    if((jet||spring)&&p.lock!==d.slot&&p.dash<=0){
      this.launch(d);p.lock=d.slot;
      return true;
    }
    return false;
  }
  pickup(){
    const p=this.p,pull=this.id===5&&this.vacuumTick===this.t;
    if(pull)this.emit('vacuum',p.x,p.y-32);
    for(const c of this.coins){
      if(c.at!==Infinity)continue;
      const x=coinX(c,this.t),y=coinY(c,this.t);
      if(!inReach(p,x,y,pull))continue;
      takeCoin(this,c,x,y);
    }
  }
  harm(kind,x,source=null){
    const p=this.p;
    if(p.inv>0||this.mode!=='run')return;
    breakStreak(this);
    this.hits.push({t:this.t,x:p.x,y:p.y-38,kind,source});
    if(this.guard){
      this.guard=false;p.inv=1.6;this.emit('guard',p.x,p.y-32);
    }else if(this.id===0&&this.shield){
      this.shield=false;p.inv=1.5;this.knock(210);this.emit('shield',p.x,p.y-32);
    }else{
      this.reason=kind;this.fatalSource=source;
      this.kick=p.x<x?-1:1;this.mode='lost';this.emit('lost',p.x,p.y-37);
    }
  }
  encounter(p,g){
    if(!g||g.stun)return;
    const gap=g.y-p.y,across=Math.abs(g.x-p.x);
    if(this.id===2&&across<=51&&!p.ground&&p.vy>0&&gap>=32&&gap<=67)return 'bounce';
    if(across<=this.hitX&&Math.abs(gap)<=this.hitY)return 'hit';
  }
  contact(){
    const p=this.p;
    if(this.id===3&&p.drop)return;
    for(let i=0;i<this.tracks.length;i++){
      const g=this.tracks[i][this.t];
      const kind=this.encounter(p,g);
      if(!kind)continue;
      if(kind==='bounce'){
        p.vy=-820;p.air=true;p.grace=0;p.pose=3;
        this.knock(0,i);this.emit('bounce',p.x,p.y-32);return;
      }
      if(this.id===6&&p.dash>0){
        if(this.refreshed.has(i))continue;
        if(p.cool>0){this.refreshed.add(i);p.cool=0;this.emit('refresh',p.x,p.y-32)}
        return;
      }
      if(p.inv>0)continue;
      this.harm('echo',g.x,this.tapes[i].source);return;
    }
  }
  step(u){
    if(this.mode==='place'){
      if(++this.t<this.placeEnd)return;
      if(this.level===2&&!this.placed){
        const slot=this.timeoutSlot(this.rand);
        // The random slot draw also changed the blade angle. Show that actual route.
        if(this.offer==='blade')this.previews.set(slot,this.previewChoice(slot));
        if(this.place(slot))return;
      }
      this.round++;this.startLeg();return;
    }
    if(this.mode!=='run')return;
    this.t++;this.aliveTicks++;stepStakes(this);
    const frame={...u,contacts:[]};this.actions.push(frame);
    this.move(u);frame.rest=u.queue;
    for(const s of this.signals[this.t]||[])if(s.round===this.round)this.fire(s.d,s.index);
    this.firedAt=this.t;
    this.devicesAtFeet(d=>{frame.contacts.push(d);this.fire(d)});
    if(this.mode==='run'){this.pickup();this.contact()}
    if(this.mode==='run')checkRisk(this);
    this.log.push(this.snapshot());
    if(this.mode==='lost')return;
    if(this.t>=RUN){
      if(this.round===ROUNDS){this.mode='won';this.emit('won');return}
      this.prepare()
    }
  }
}
