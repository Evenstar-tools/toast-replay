// All timers use simulation ticks. Pause, slow replay and device placement never
// spend a player's chain or heat up their next starting spot.
const CHAIN_SEC=.8, CHAIN_TICKS=Math.round(CHAIN_SEC*HZ);
const HEAT_RADIUS=92, HEAT_LEAD=Math.round(1.2*HZ);
function breakStreak(r){
  r.streak=0;r.multi=1;r.chainTime=0;r.chainUntil=-1;
}
function resetStakes(r){
  breakStreak(r);
  r.heat=null;r.restSpot=null;r.passes=[];
}
function stepStakes(r){
  if(!r.streak)return;
  if(r.t>r.chainUntil)breakStreak(r);
  else r.chainTime=(r.chainUntil-r.t)/HZ;
}
function prize(r,kind,x,y,points){
  r.collected+=points;r.emit(kind,x,y,points);
}
function takeCoin(r,c,x,y){
  if(c.at!==Infinity)return;
  c.at=r.t;
  const previous=r.multi;
  r.streak++;
  r.multi=r.streak>=8?3:r.streak>=4?2:1;
  r.chainTime=CHAIN_SEC;r.chainUntil=r.t+CHAIN_TICKS;
  const paid=c.value*r.multi;
  r.collected+=paid;
  r.emit('coin',x,y,c.value,paid,r.p.x,r.p.y-34);
  if(r.multi>previous)r.emit('streak',r.p.x,r.p.y-40,r.multi);
}

// Aim the winged coin at a place a ghost will *actually* cross. Its bob and
// sideways drift are accounted for at that instant, without advancing the map RNG.
function baitCoin(r){
  if(!r.tracks.length)return;
  const wing=r.coins.find(c=>c.value===5);
  if(!wing)return;
  const rand=rngFor(r.seed+7919*r.round);
  let best=-Infinity;
  for(const path of r.tracks){
    for(let t=2*HZ;t<7*HZ;t+=12){
      const q=path[t];
      if(!q||q.stun)continue;
      const x=q.x-Math.sin(t/HZ*1.65)*72;
      const y=q.y-78-Math.sin(t/HZ*3)*11;
      if(x<118||x>W-118||y<140||y>591||!shelfClear(r,x,y,112,35))continue;
      const travel=Math.hypot(x-r.p.x,y-r.p.y+36);
      if(travel<240)continue;
      // Reject the entire swept strip, not just the coin's midpoint.
      if(r.devices.some(d=>Math.abs(d.x-x)<(d.kind==='blade'?200:164)&&y>d.y-168&&y<d.y+36))continue;
      if(r.coins.some(c=>c!==wing&&Math.abs(c.x-x)<133&&Math.abs(c.y-y)<60))continue;
      const moving=Math.min(1,Math.abs(q.vx)/300);
      const weight=rand()+moving*.8+Math.min(1,travel/650)*.45;
      if(weight>best){best=weight;wing.x=x;wing.y=y}
    }
  }
}
function checkRisk(r){
  const p=r.p;
  // Heat applies to a patch of kitchen counter. Jumping or stepping clear cools it.
  if(!p.ground){
    r.restSpot=null;r.heat=null;
  }else{
    const spot=r.restSpot;
    if(!spot||spot.y!==p.y||Math.abs(p.x-spot.x)>HEAT_RADIUS){
      r.restSpot={x:p.x,y:p.y,at:r.t};r.heat=null;
    }else{
      const elapsed=r.t-spot.at-[204,168,132][r.level];
      if(elapsed>=0){
        if(!r.heat)r.emit('sizzle',spot.x,spot.y);
        r.heat={x:spot.x,y:spot.y,progress:Math.min(1,elapsed/HEAT_LEAD)};
        if(elapsed>=HEAT_LEAD&&p.inv<=0){
          r.restSpot=null;r.heat=null;
          r.emit('burn',p.x,p.y-36);
          r.harm('burn',p.x);
          return;
        }
      }
    }
  }
  // Pay on exit only, never for a hit, a teleport, an invulnerable overlap,
  // or scraping the same echo repeatedly.
  for(let i=0;i<r.tracks.length;i++){
    const pass=r.passes[i];
    if(pass===true)continue;
    const g=r.tracks[i][r.t],prev=r.log[r.t-1];
    if(!g||g.stun||p.inv>0||p.drop||Math.hypot(prev.x-p.x,prev.y-p.y)>55){
      r.passes[i]=null;continue;
    }
    const dx=Math.max(0,Math.abs(g.x-p.x)-r.hitX),dy=Math.max(0,Math.abs(g.y-p.y)-r.hitY);
    const gap=dx*dx+dy*dy;
    if(gap===0)r.passes[i]=null;
    else if(gap<=34*34&&!pass)r.passes[i]={at:r.t,x:p.x,y:p.y};
    else if(pass&&gap>48*48){
      r.passes[i]=null;
      if(r.t-pass.at<.8*HZ&&Math.hypot(p.x-pass.x,p.y-pass.y)>24){
        r.passes[i]=true;prize(r,'graze',p.x,p.y-38,3);
      }
    }
  }
}
