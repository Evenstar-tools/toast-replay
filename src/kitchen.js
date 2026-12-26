// Generate one kitchen for the whole run. All tiers have a reachable jump
// from below and a continuous floor. The camera and the stage never scroll.
const GEAR={
  spring:['烤面包机','向上弹飞'],peel:['香蕉皮','踩中打滑'],jet:['喷气汽水','横向推开'],
  blade:['旋转菜刀','避开刀刃'],portal:['传送门','两端互通']
};
function rngFor(seed){
  let v=seed>>>0;
  const next=()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296};
  next.fork=()=>rngFor(v);
  return next;
}
function shuffle(a,rng){
  for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
// Two bits choose the opening. The remaining bits still seed the entire race.
const STEPS=1,RUNWAY=2,SPLIT=3;
function nextKitchen(previous){
  const seed=Math.floor(Math.random()*4294967296);
  if((seed>>>30)!==previous)return seed;
  return (seed+(1+Math.floor(Math.random()*3))*1073741824)>>>0;
}
function makeKitchen(rng,level=0,layout=0){
  const platforms=[{x:0,y:FLOOR,w:W,kind:'ground'}],slots=[];
  const int=(a,b)=>a+Math.floor(rng()*(b-a+1));
  let n=level===1?int(3,4):level===2?4:3;
  let m=level===1?int(2,3):level===2?3:2;
  const roomId=int(0,3),theme=roomId<2?'day':'dusk';
  if(level!==1&&roomId%2)[n,m]=[m,n];
  if(layout===STEPS&&n<m||layout===RUNWAY&&n>m)[n,m]=[m,n];
  if(layout===SPLIT){
    if(level===1)n=m===3&&rng()<.5?2:4;
    else if(n%2)[n,m]=[m,n];
  }
  const shape=int(0,2),sign=rng()<.5?-1:1;
  const rise=[17,24,28][level];
  const floor=level===2?[int(229,280),int(491,563),int(751,850),int(1047,1123)]:
    [int(256,348),int(558,709),int(924,1108)];
  for(const x of floor)slots.push([x,FLOOR]);
  // Broad steps, a dip or a crown. Each run keeps its route for all six laps.
  for(const top of [false,true]){
    const count=top?m:n,unit=W/count;
    const hanging=top?int(0,count-1):-1;
    const turner=top&&rng()<.52&&hanging!==count-1?count-1:-1;
    const widths=Array.from({length:count},()=>Math.round(unit*
      ([.71,.56,.45][level]+rng()*[.1,.14,.13][level])));
    // Share empty space between real drop lanes instead of aligning equal columns.
    const room=W-widths.reduce((a,b)=>a+b,0);
    const space=Array.from({length:count+1},(_,i)=>int(5,13)*((i===0||i===count) ? .71 : 1));
    // Open a drop lane at the end of a climb, over the runway or at the fork.
    if(layout){
      const lane=layout===SPLIT?Math.floor(count/2):layout===STEPS?count-1:top?1:0;
      space[lane]+=top?14:28;
    }
    const unitGap=(room-48*(count+1))/space.reduce((a,b)=>a+b,0);
    let edge=0;
    for(let i=0;i<count;i++){
      const w=widths[i],x=Math.round(edge+48+unitGap*space[i]);edge=x+w;
      const f=2*i/(count-1)-1;
      const curve=layout===STEPS?-f:layout===RUNWAY?f:sign*(shape===0?f:shape===1?1-2*Math.abs(f):i%2?1:-1);
      let y=Math.round(493+rise*curve)+int(-4,4);
      if(top){
        const lower=platforms.slice(1,n+1);
        const near=lower.reduce((a,b)=>gap(a,{x,w})<gap(b,{x,w})?a:b);
        const base=near.y;
        // The slowest runner can jump 212 px. Leave a margin for a late takeoff.
        const under=lower.filter(a=>gap(a,{x,w})<55);
        const headroom=Math.min(...under.map(a=>a.y-132),354);
        y=Math.min(headroom,Math.max(283,base-int(149,191)));
      }
      const kind=i===hanging?'hang':i===turner?'turner':'wood';
      platforms.push({x,y,w,kind,top});
      slots.push([Math.round(x+w*(kind==='turner'?.34:.5)),y]);
    }
  }
  const rewards=[['spring','peel'],['spring','peel','jet'],Object.keys(GEAR)][level];
  const offers=Array(ROUNDS-1).fill(null);
  shuffle(rewards,rng).forEach((kind,i)=>{offers[level===2?i:i*2]=kind});
  // Both portal ends need free space, and at least two laps to exploit the route.
  if(offers.at(-1)==='portal'){
    const i=int(0,offers.length-2);
    offers[offers.length-1]=offers[i];offers[i]='portal';
  }
  return {theme,platforms,slots,offers,layout};
}
// Spread a few safe, numbered targets across the stage.
function slotChoices(r){
  let pool=r.safeSlots();
  if(r.offer==='spring'){
    const lower=pool.filter(i=>r.slots[i][1]>400);
    if(lower.length>=3)pool=lower;
  }
  if(r.offer==='portal'){
    // Prefer a useful shortcut with two or more possible entrances.
    const exits=pool.map(i=>{
      const [x,y]=r.slots[i];
      const distance=j=>Math.hypot(x-r.slots[j][0],y-r.slots[j][1]);
      const far=pool.filter(j=>distance(j)>=350);
      return {i,far,y,span:Math.max(...pool.map(distance))};
    });
    const best=exits.sort((a,b)=>Math.min(2,b.far.length)-Math.min(2,a.far.length)||
      (a.far.length? a.y-b.y:0)||b.span-a.span)[0];
    r.exit=best.i;
    pool=best.far.length?best.far:pool.filter(j=>j!==best.i);
  }
  const chosen=[],limit=3+r.level;
  const dist=i=>{
    const [x,y]=r.slots[i];
    if(!chosen.length)return Math.hypot(x-W/2,y-FLOOR);
    return -Math.min(...chosen.map(j=>Math.hypot(x-r.slots[j][0],1.6*(y-r.slots[j][1]))));
  };
  while(pool.length&&chosen.length<limit){
    const first=pool.reduce((a,b)=>dist(a)<=dist(b)?a:b);
    chosen.push(first);pool=pool.filter(i=>i!==first);
  }
  return chosen.sort((a,b)=>r.slots[a][0]-r.slots[b][0]||r.slots[a][1]-r.slots[b][1]);
}
function gap(a,b){return Math.max(0,b.x-a.x-a.w,a.x-b.x-b.w)}
function bladeTip(d,t){
  const angle=t/HZ*4.15+d.phase;
  return {x:d.x+Math.cos(angle)*47,y:d.y-57+Math.sin(angle)*47,angle}
}
function gadgetSet(r){
  const roll=r.rand(),last=r.level===2?3:2;
  const launch=r.layout===SPLIT?(roll<.5?0:last):
    r.layout===STEPS?(roll<.65?0:1):r.layout===RUNWAY?last:1+Math.floor(roll*last);
  addGear(r,r.level===2?'jet':'spring',launch);
  if(r.level===0)return;
  const above=shuffle(r.slots.map((_,i)=>i).filter(i=>r.slots[i][1]<FLOOR),r.rand);
  if(r.level===1){
    addGear(r,'peel',above[0]);
  }else{
    // Keep the first low landing clear for the opening jump.
    const blade=above.find(i=>i!==4);
    addGear(r,'blade',blade);
    addGear(r,r.rand()<.5?'spring':'peel',above.find(i=>i!==blade&&i!==4));
  }
}
function addGear(r,kind,index,target){
  const add=(slot,other,orange=false)=>{
    const [x,y]=r.slots[slot];
    r.devices.push({x,y,slot,kind,other,orange,phase:r.rand()*Math.PI*2,
      dir:x<W/2?1:-1,pulses:[]});
  };
  add(index,target);
  if(kind==='portal')add(target,index,true);
}
// Leave enough clearance for the coin's entire bob, even below a short shelf.
function shelfHeight(a){
  return a.kind==='turner'?clamp(a.w*.19,43,68):a.kind==='hang'?32:clamp(a.w*.25,46,62);
}
function shelfClear(r,x,y,rx,ry){
  return r.platforms.every(a=>y+ry<a.y-3||x+rx<a.x||x-rx>a.x+a.w||y-ry>a.y+shelfHeight(a));
}
function fillCoins(r){
  const rows=r.platforms,cs=r.coins,rand=r.rand;
  const high=rows.filter(a=>a.top&&!r.devices.some(d=>d.kind==='blade'&&d.y===a.y&&d.x>=a.x&&d.x<=a.x+a.w));
  const fresh=high.filter(a=>a.x!==r.lastBonus);
  const targets=fresh.length?fresh:high;
  const target=targets[Math.floor(rand()*targets.length)];
  r.lastBonus=target.x;
  const wing={x:target.x+target.w*.5,y:Math.max(135,target.y-154),value:5,at:Infinity};
  // A short gap in a row is preferable to hiding a coin behind the knife or a nozzle.
  function add(x,y,row){
    const near=r.devices.find(d=>d.y===row&&Math.abs(x-d.x)<95);
    if(near){
      const side=x<near.x?-1:1;
      const pad={blade:89,peel:51,spring:62,portal:60,jet:side===near.dir?74:40}[near.kind];
      if(Math.abs(x-near.x)<pad)x=near.x+side*pad;
    }
    if(x<42||x>W-42||row===FLOOR&&(r.layout===SPLIT?Math.abs(x-W/2)<72:x<160))return;
    if(!shelfClear(r,x,y,18,21))y=row-40;
    if(!shelfClear(r,x,y,18,21)||cs.some(c=>Math.hypot(c.x-x,c.y-y)<43))return;
    if(Math.abs(x-wing.x)<133&&Math.abs(y-wing.y)<60)return;
    cs.push({x,y,value:1,at:Infinity});
  }
  // The openings advertise their take-offs with coins. Break the long floor
  // chain into groups and move the rest of the reward onto reachable shelves.
  const groups=r.layout===STEPS?[[184,1],[507,2],[779,3],[1095,2]]:
    r.layout===RUNWAY?[[285,4],[557,3],[886,1],[1119,2]]:
    r.layout===SPLIT?[[147,2],[453,2],[827,2],[1133,2]]:null;
  if(groups){
    for(const [center,n] of groups){
      const origin=center+Math.floor(rand()*38)-19,spacing=65+Math.floor(rand()*10);
      for(let i=0;i<n;i++)add(origin+(i-(n-1)/2)*spacing,FLOOR-42,FLOOR);
    }
  }else for(let i=0;i<10;i++)add(164+114*i+Math.floor(rand()*29),FLOOR-42,FLOOR);
  for(const a of rows.slice(1)){
    const rich=(r.layout===STEPS&&!a.top||r.layout===SPLIT&&a.top)&&a.w>=176&&
      (r.layout===SPLIT||a===rows[1]||a===rows[2]);
    const n=(a.w>=238?4:3)+(rich?1:0),spacing=clamp((a.w-40)/(n-1),47,83);
    const middle=a.x+a.w*.5,lift=rand()>.5?24:0;
    for(let j=0;j<n;j++)add(middle+(j-(n-1)/2)*spacing,a.y-47-Math.sin(j*Math.PI/(n-1))*lift,a.y);
  }
  cs.push(wing);
}
function coinY(c,t){return c.y+(c.value>1?Math.sin(t/HZ*3)*11:Math.sin(t/HZ*3+c.x*.015)*3)}
function coinX(c,t){return c.x+(c.value>1?Math.sin(t/HZ*1.65)*72:0)}
