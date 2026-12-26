const $=id=>document.getElementById(id), stage=$('stage'), scene=$('scene'),ctx=scene.getContext('2d',{alpha:false});
const pics={},tiles=[],jam=[],fx=[],outlines=new WeakMap();
const ink='#26160e',cream='#fff1d2',rose='#d81648';
let backdrop,faceTime=0,shake=0;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function buf(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function region(img,x,y,w,h){
  const c=buf(w,h);c.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h);return c;
}
function silhouette(c){
  const e=buf(c.width,c.height),g=e.getContext('2d');
  g.drawImage(c,0,0);
  g.globalCompositeOperation='source-atop';g.fillStyle='#ff2b68';g.globalAlpha=.57;g.fillRect(0,0,c.width,c.height);
  g.globalCompositeOperation='source-over';g.globalAlpha=1;
  return e;
}
// Cache a narrow highlight for the controlled cel, retaining its ink outline.
function outlined(im){
  if(outlines.has(im))return outlines.get(im);
  const b=Math.ceil(im.height*.031),cel=buf(im.width+2*b,im.height+2*b),g=cel.getContext('2d');
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    g.drawImage(im,b+b*Math.cos(angle),b+b*Math.sin(angle));
  }
  g.globalCompositeOperation='source-in';g.fillStyle='#fff6d5';g.fillRect(0,0,cel.width,cel.height);
  g.globalCompositeOperation='source-over';g.drawImage(im,b,b);
  const cut={cel,b};outlines.set(im,cut);return cut;
}
function drawFit(g,im,x,y,w,h){
  const s=Math.min(w/im.width,h/im.height);
  g.drawImage(im,x+(w-im.width*s)/2,y+(h-im.height*s)/2,im.width*s,im.height*s);
}
function icon(c,im){drawFit(c.getContext('2d'),im,0,0,c.width,c.height)}
async function loadArt(){
  await Promise.all(Object.entries(files).map(async ([k,url])=>{
    let img=new Image;img.src=url;await img.decode();pics[k]=img;
  }));
  pics.bg.id='wings';pics.bg.alt='';document.body.prepend(pics.bg);
  // Atlas boundaries are measured in source pixels. Each drawing keeps its proportions.
  const cuts=[
    [[52,29,195,265],[347,44,254,234],[686,33,215,261],[948,27,274,224]],
    [[30,339,247,269],[327,337,279,261],[658,348,247,256],[960,331,273,250]],
    [[47,673,229,233],[323,669,298,222],[667,656,237,246],[954,648,291,233]],
    [[36,948,206,288],[339,951,264,277],[651,958,248,278],[954,943,276,250]],
    [[55,34,206,263],[351,38,249,256],[687,42,191,256],[983,24,244,249]],
    [[16,363,267,238],[320,365,293,205],[637,352,269,249],[941,335,284,212]],
    [[23,672,285,216],[310,682,312,203],[649,668,285,221],[950,646,300,201]],
    [[37,1044,246,166],[350,1043,252,167],[662,1012,250,198],[975,968,246,242]]
  ];
  cuts.forEach((row,i)=>{tiles.push(row.map(a=>region(i<4?pics.at1:pics.at2,...a)));jam.push(tiles[i].map(silhouette))});
  for(const [key,a] of Object.entries({title:[39,50,1461,425],wood:[24,541,738,194],turner:[795,536,714,180],hang:[840,853,622,95],coin:[101,794,215,213],bell:[459,775,273,239]}))pics[key]=region(pics.props,...a);
  for(const [key,a] of Object.entries({peel:[46,140,421,283],blade:[493,182,542,224],jet:[1175,34,179,457],portal:[32,523,428,451],orange:[528,523,430,451],bonus:[978,584,550,329]}))pics[key]=region(pics.gear,...a);
  if(pics.englishTitle)pics.title=pics.englishTitle;
  pics.spring=tiles[7][0];
  icon($('logo'),pics.title);icon($('bell'),pics.bell);
  document.querySelectorAll('.coin').forEach(c=>icon(c,pics.coin));
  const smallGold=buf(72,72);smallGold.getContext('2d').imageSmoothingQuality='high';icon(smallGold,pics.coin);pics.coin=smallGold;
}
function room(img){
  if(img.id==='wings')return;
  const old=$('wings');
  old.removeAttribute('id');img.id='wings';img.alt='';
  old.replaceWith(img);
}
function buildScene(map,theme){
  const night=theme==='dusk',bg=night?pics.dusk:pics.bg;
  room(bg);
  backdrop=buf(1920,1080);const g=backdrop.getContext('2d');
  g.scale(1.5,1.5);g.imageSmoothingQuality='high';
  g.drawImage(bg,0,0,W,H);
  // Soften only the sunlit room. Leave the counter and shelf edges in focus.
  if(!night){
    g.save();g.beginPath();g.rect(0,0,W,FLOOR);g.clip();
    g.filter='blur(1.55px) saturate(.83) contrast(.88)';
    g.drawImage(bg,0,0,W,H);g.restore();
  }
  // One hanging shelf at most. Its supports sit behind the playfield.
  for(const {x,y,w,kind} of map){
    if(kind!=='hang')continue;
    g.save();g.globalAlpha=night?.58:.48;g.lineCap='round';
    for(const ax of [x+24,x+w-24]){
      g.beginPath();g.moveTo(ax,0);g.lineTo(ax,y+3);
      g.lineWidth=5;g.strokeStyle='#382419';g.stroke();
      g.lineWidth=2;g.strokeStyle='#e3bd7e';g.stroke();
    }
    g.restore();
  }
  g.fillStyle=night?'#1628330a':'#4d52601e';g.fillRect(0,0,W,FLOOR);
  g.shadowColor='#33170d4d';g.shadowOffsetY=5;
  for(const a of map){
    if(a.kind==='ground')continue;
    g.drawImage(pics[a.kind],a.x,a.y-(a.kind==='turner'?7:2),a.w,shelfHeight(a));
  }
}
function textAt(str,x,y,size,fill=cream,stroke=ink){
  ctx.save();ctx.font='1000 '+size+'px "Microsoft YaHei", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.lineWidth=Math.max(3,size*.21);ctx.strokeStyle=stroke;ctx.strokeText(str,x,y);ctx.fillStyle=fill;ctx.fillText(str,x,y);ctx.restore();
}
function disc(x,y,r,fill,edge=ink,width=3){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  if(width){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke()}
}
function burst(x,y,kind,n=7){
  if(motion.matches)n=Math.min(n,2);
  for(let i=0;i<n;i++){
    const a=Math.random()*6.28,s=35+Math.random()*135;
    fx.push({x,y,dx:Math.cos(a)*s,dy:Math.sin(a)*s-75,t:0,life:.22+Math.random()*.27,kind});
  }
}
function caption(x,y,label,fill='#ffde64'){
  fx.push({x:clamp(x,90,W-90),y:Math.max(147,y),dx:0,dy:-56,t:0,life:.6,kind:'say',label,fill});
}
const skillTimes={shield:.37,flap:.39,bounce:.26,slam:.31,rewind:.36,vacuum:.29,refresh:.24,graze:.19,smash:.23,burn:.42,streak:.31};
function skillEffect(kind,x,y,n,pts){
  const life=skillTimes[kind];
  if(!life||!Number.isFinite(x+y))return;
  fx.push({kind:'skill',skill:kind,x,y,n,pts,dir:race.p.dir,t:0,life});
}
function updateFx(dt){
  shake=Math.max(0,shake-dt*40);
  for(let i=fx.length-1;i>=0;i--){
    const f=fx[i];f.t+=dt;
    if(f.t>f.life){fx.splice(i,1);continue}
    if(f.kind==='magnet'||f.kind==='skill')continue;
    f.x+=f.dx*dt;f.y+=f.dy*dt;if(f.kind!=='say')f.dy+=390*dt;
  }
}
function effects(captions){
  for(const f of fx){
    if(f.kind==='skill'||(f.kind==='say')!==captions)continue;
    const k=f.t/f.life;ctx.save();ctx.globalAlpha=Math.min(1,(1-k)*3);
    if(f.kind==='magnet'){
      const x=mix(f.x,race.p.x,k),y=mix(f.y,race.p.y-37,k)-Math.sin(Math.PI*k)*20;
      ctx.drawImage(pics.coin,x-15,y-15,30,30);
    }else if(f.kind==='say')textAt(f.label,f.x,f.y,23,f.fill);
    else if(f.kind==='puff')disc(f.x,f.y,4+k*8,cream,'#5f4634',1.6);
    else{
      ctx.translate(f.x,f.y);ctx.rotate(f.t*10);ctx.fillStyle=f.kind==='jam'?'#ff4784':'#ffce32';
      ctx.strokeStyle=ink;ctx.lineWidth=1.6;ctx.fillRect(-4,-6,8,12);ctx.strokeRect(-4,-6,8,12)
    }ctx.restore();
  }
}
// Black keylines like the runner cels keep the cues visible on wood and steel.
function accent(fill,width=2){
  ctx.lineJoin='round';ctx.lineWidth=width;ctx.strokeStyle=ink;ctx.stroke();
  ctx.fillStyle=fill;ctx.fill();
}
function flare(x,y,r,color='#ffe054'){
  ctx.beginPath();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,s=i%2?r*.38:r;
    ctx.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s*1.24);
  }
  ctx.closePath();accent(color,3);
}
function flame(x,y,h,lean){
  ctx.save();ctx.translate(x,y);ctx.transform(1,0,lean,h/36,0,0);
  ctx.beginPath();ctx.moveTo(0,0);
  ctx.bezierCurveTo(-12,0,-16,-10,-10,-23);ctx.lineTo(-6,-16);
  ctx.quadraticCurveTo(2,-24,-2,-36);ctx.bezierCurveTo(14,-24,18,-1,0,0);
  ctx.closePath();accent('#ff501e',3.8);
  ctx.beginPath();ctx.moveTo(-1,-2);ctx.quadraticCurveTo(-9,-4,2,-20);
  ctx.quadraticCurveTo(11,-4,-1,-2);ctx.fillStyle='#fff17a';ctx.fill();ctx.restore();
}
function drawHeat({x,y,progress}){
  // Keep the 92 px escape boundary fixed. Only the temperature and flames grow.
  const k=clamp(progress,0,1),r=HEAT_RADIUS;
  ctx.save();ctx.translate(x,y+1);
  ctx.beginPath();ctx.ellipse(0,0,r,12,0,0,Math.PI*2);
  ctx.fillStyle='rgba(255,50,7,'+(.18+.58*k)+')';ctx.fill();
  ctx.strokeStyle='#6c170c';ctx.lineWidth=8;ctx.stroke();
  ctx.strokeStyle=k<.65?'#ffaf26':'#ff4524';ctx.lineWidth=5;ctx.stroke();
  ctx.beginPath();ctx.ellipse(0,0,r,12,0,Math.PI*(.5-k*.5),Math.PI*(.5+k*.5));
  ctx.strokeStyle='#fff3a0';ctx.lineWidth=3;ctx.stroke();
  for(const side of [-1,1]){
    const wave=motion.matches?0:Math.sin(22*k+side);
    flame(78*side,2,21+33*k+5*wave,.11*side+.12*wave);
    if(k>.43)flame(56*side,6,13+38*(k-.43)-3*wave,-.18*side);
  }
  ctx.restore();
}
function drawSkill(f){
  const age=f.t/f.life,k=motion.matches?.31:age,u=1-(1-k)**3;
  ctx.save();ctx.translate(f.x,f.y);ctx.lineCap='round';ctx.lineJoin='round';
  ctx.globalAlpha=Math.min(1,(1-age)*2.6);
  function line(color,width=4){
    ctx.lineWidth=width+2.5;ctx.strokeStyle=ink;ctx.stroke();
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  switch(f.skill){
    case 'shield':
    case 'smash':{
      const butter=f.skill==='shield',r=42+u*(butter?138:44);
      for(let i=0;i<8;i++){
        ctx.rotate(Math.PI/4);
        ctx.beginPath();ctx.moveTo(r-22,0);ctx.lineTo(r,0);line(butter?'#ffde43':'#ffa9cc',i%2?3:5);
        if(i%2)flare(r+10,0,10-5*k,butter?'#fff58b':'#fff3f5');
        else if(butter){ctx.beginPath();ctx.roundRect(r+6,-6,15,12,3);accent('#ffcd33',3)}
      }
      break;
    }
    case 'flap':
    case 'slam':
    case 'bounce':{
      const slam=f.skill==='slam',wings=f.skill==='flap';
      const r=slam?39+u*140:wings?38+u*54:35+u*33;
      const y=slam?32:wings?10+53*k:23+18*u;
      if(!wings){
        ctx.beginPath();ctx.ellipse(0,y,r,7+7*u,0,0,Math.PI*2);line(slam?'#ffb344':'#bef876',5-2*k);
      }
      for(const side of [-1,1]){
        ctx.save();ctx.scale(side,1);
        ctx.beginPath();ctx.moveTo(r-31,y-17);ctx.quadraticCurveTo(r+4,y-2,r+17,y-(slam?34:21));
        line(wings?'#d9faff':cream,4);
        if(wings){
          ctx.translate(r,y-30-12*Math.sin(k*Math.PI));ctx.rotate(k*1.9-.7);
          ctx.beginPath();ctx.moveTo(-12,7);ctx.quadraticCurveTo(-13,-10,18,-9);
          ctx.quadraticCurveTo(14,-1,8,1);ctx.lineTo(12,1);ctx.quadraticCurveTo(4,10,-12,7);
          ctx.closePath();accent('#fffdf2',3);
          ctx.beginPath();ctx.moveTo(-17,10);ctx.lineTo(6,-3);ctx.lineWidth=2;ctx.stroke();
        }else if(slam)flare(r+13,y-37,10,'#ffe580');
        else{
          ctx.beginPath();ctx.moveTo(19,y-32);ctx.lineTo(19,y-52);
          ctx.moveTo(11,y-44);ctx.lineTo(19,y-52);ctx.lineTo(27,y-44);line('#cbff71');
        }
        ctx.restore();
      }
      break;
    }
    case 'rewind':{
      const dx=f.n-f.x,dy=f.pts-f.y,len=Math.hypot(dx,dy);
      if(len>60){
        ctx.save();ctx.rotate(Math.atan2(dy,dx));
        ctx.setLineDash([10,11]);ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(len-38,0);line('#9cefff',2.5);
        ctx.setLineDash([]);
        ctx.translate((len-42)*u,0);
        for(const x of [-12,2]){ctx.beginPath();ctx.moveTo(x,-10);ctx.lineTo(x+9,0);ctx.lineTo(x,10);line('#e7fdff',5)}
        ctx.restore();
      }
      if(Number.isFinite(len))ctx.translate(dx,dy);
      ctx.rotate(-3*u);
      for(let i=0;i<2;i++){
        ctx.beginPath();ctx.arc(0,0,56,0,2.05);ctx.moveTo(48,10);ctx.lineTo(56,0);ctx.lineTo(63,12);line('#8ee8ff');
        ctx.rotate(Math.PI);
      }
      break;
    }
    case 'vacuum':
      ctx.rotate(k*1.9);
      for(let i=0;i<5;i++){
        const r=132-96*k;
        ctx.rotate(Math.PI*.4);ctx.beginPath();ctx.moveTo(r+20,-28);ctx.quadraticCurveTo(r+16,8,r-24,12);line('#fff192',3);
        flare(r-24,12,8,'#ffe344');
      }
      break;
    case 'refresh':
    case 'graze':
      ctx.scale(f.dir,1);
      for(let j=-1;j<=1;j++){
        const x=-31-45*u+j*13,y=j*17;
        ctx.beginPath();ctx.moveTo(x-25,y+6);ctx.lineTo(x+14,y-5);line(f.skill==='refresh'?'#80ffde':'#fffdeb',4);
      }
      flare(-49,-32,13-4*k,f.skill==='refresh'?'#92ffbc':'#ffb8d1');
      break;
    case 'burn':
      for(let i=-2;i<=2;i++)flame(i*(25+10*k),36-47*k,58-10*Math.abs(i),-.11*i);
      break;
    case 'streak':
      for(const side of [-1,1])flare(side*58,12-36*u,10,'#ffdf6e');
      break;
  }
  ctx.restore();
}
// One short hop on selection, then hold the expression while the player reads.
function previewFrame(t){return motion.matches?16:Math.min(16,Math.floor(t*12))}
function paintHeroPreview(id,t){
  const c=$('portrait'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
  const f=previewFrame(t),step=f-8,air=Math.abs(step)<6;
  const lift=air?56*(1-step*step/36):0;
  g.fillStyle='#48291455';g.beginPath();g.ellipse(274,387,158-lift*.72,18,0,0,7);g.fill();
  const im=air?airCel(id,step)[0]:tiles[id][f===2?2:0];
  const scale=Math.min(492/im.width,(air?318:335)/im.height);
  const h=scale*im.height*(f===14?.88:f===15?1.03:1);
  g.drawImage(im,274-im.width*scale/2,380-h-lift,im.width*scale,h);
}
function paintHome(t){
  if(pics.bg.id!=='wings')room(pics.bg);
  const w=scene.width,h=scene.height;
  ctx.setTransform(1,0,0,1,0,0);
  const bw=Math.max(w,h*pics.bg.naturalWidth/pics.bg.naturalHeight);
  ctx.drawImage(pics.bg,(w-bw)/2,0,bw,h);
  const v=ctx.createRadialGradient(w*.49,h*.48,h*.14,w*.5,h*.5,Math.max(w*.62,h*.74));
  v.addColorStop(0,'#ffde9d12');v.addColorStop(1,'#29100999');ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
  paintHeroPreview(chosen,t);
}
// During placement the outer edge of the 12px stroke rests on the platform.
const FOOT_LINE=6;
function dotted(path,at,limit,alpha,planning=false){
  ctx.save();ctx.globalAlpha=alpha;ctx.setLineDash(planning?[9,12]:[5,11]);ctx.lineCap='round';ctx.beginPath();
  const stride=planning?1:4,lift=planning?FOOT_LINE:22;
  let prev;
  for(let j=at;j<=Math.min(RUN,at+limit);j+=stride){
    const q=path[j];if(!q||q.stun){prev=null;continue}
    if(!prev||Math.hypot(q.x-prev.x,q.y-prev.y)>(planning?19:84))ctx.moveTo(q.x,q.y-lift);
    else ctx.lineTo(q.x,q.y-lift);
    prev=q;
  }
  ctx.lineWidth=planning?9:6;ctx.strokeStyle='#fff2cb';ctx.stroke();
  ctx.lineWidth=planning?5.5:3.8;ctx.strokeStyle=planning?'#e11956':'#b50843';ctx.stroke();ctx.restore();
}
// The jump drawings face right. These joints and cut lines use atlas pixels.
// Cache the ink and its jam tint together, so a replay can sample any frame.
const airCels=new Map();
let airHero=-1;
// Sole positions measured once, from takeoff (-6) to descent (+6). Local
// file previews can draw the external atlas but cannot read its pixels back.
const soles=[
  [229,226,222,217,213,215,218,222,226,230,234,238,241],
  [247],
  [226,226,225,225,224,226,229,232,235,237,240,242,244],
  [251,250,250,249,248,247,245,246,247,248,250,253,255],
  [240,238,238,240,242,244,245,247,249,250,251,252,253],
  [220,216,213,209,205,202,206,209,212,215,218,221,224],
  [196]
];
function airCel(id,step){
  if(airHero!==id){airCels.clear();airHero=id}
  if(airCels.has(step))return airCels.get(step);
  const im=tiles[id][3],pad=54,c=buf(im.width+2*pad,im.height+2*pad);
  const g=c.getContext('2d'),body=region(im,0,0,im.width,im.height);
  const torso=body.getContext('2d');torso.globalCompositeOperation='destination-out';
  g.translate(pad,pad);g.globalCompositeOperation='destination-over';
  const rise=Math.max(-step/6,0),fall=Math.max(step/6,0);
  function cut(mask){
    const path=new Path2D(mask);
    torso.fill(path);return path;
  }
  function joint(mask,x,y,angle,r){
    const part=cut(mask);
    g.save();g.translate(x,y);g.rotate(angle);g.translate(-x,-y);
    g.clip(part);g.drawImage(im,0,0);g.restore();
    g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='#20130f';g.fill();
  }
  // Hands and shoes keep their original shape. Bend the ink between the
  // shoulder/hip and the moving cuff, with the biggest spread at the apex.
  function hose(mask,end,x,y,u,v,dx,dy,turn,bend){
    cut(mask);
    g.save();g.translate(u+dx,v+dy);g.rotate(turn);g.translate(-u,-v);
    g.clip(new Path2D(end));g.drawImage(im,0,0);g.restore();
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+u+dx)/2,(y+v+dy)/2+bend,u+dx,v+dy);
    g.strokeStyle='#130e0c';g.lineWidth=10;g.lineCap='round';g.stroke();
  }
  if(id===0){
    hose('M0 78H67V100L99 104L102 132L60 155H0Z','M0 80H69V150H0Z',
      106,117,66,112,-6*rise-2*fall,2*rise-24*fall,.32*(fall-rise),-10+9*fall);
    hose('M194 105L201 49H273V127H194Z','M202 50H270V110H216L202 101Z',
      191,117,218,104,9*rise-4*fall,17*rise-27*fall,.46*(rise-fall),12-17*rise);
    hose('M20 155H91L108 169L120 173H140V226H20Z','M25 155H92L97 190L96 217H25Z',
      125,169,92,191,-8*rise+19*fall,-4*rise+8*fall,.38*rise-.34*fall,15-25*rise);
    hose('M195 140L231 130H274V209H192Z','M208 166L224 155L234 129H274V207H210Z',
      186,154,219,164,-25*rise-7*fall,23*rise+19*fall,.85*rise+.34*fall,-13+25*rise);
  }else if(id===1){
    joint('M0 24H73L114 88L139 132L113 141L85 138L57 144L42 135H0Z',111,120,.25*rise-.39*fall,23);
    joint('M206 110L246 39H280V168L240 158L227 148L219 142L211 142L200 144L202 126Z',208,133,-.26*rise+.39*fall,13);
    // Plumage behind the lifted wing, between the collar and briefcase.
    g.fillStyle='#8c818e';g.beginPath();g.ellipse(90,129,33,16,0,0,7);g.fill();
    g.strokeStyle='#1b1012';g.lineWidth=5;g.stroke();
  }else if(id===2){
    joint('M0 146H88L88 161L94 181V233H0Z',88,159,.32*rise-.41*fall,11);
    joint('M208 144L249 130H300V246H207Z',208,162,.36*rise+.16*fall,11);
  }else if(id===3){
    joint('M0 154H84L94 179V250H0Z',92,190,.38*rise-.43*fall,16);
    joint('M204 133H275V250H177L176 193L204 178Z',191,195,.47*rise+.18*fall,16);
  }else if(id===4){
    joint('M0 183L65 172L96 194V250H0Z',79,185,.37*rise-.49*fall,16);
    joint('M151 187L169 171L182 167L192 147H249V247H151Z',165,181,.54*rise+.29*fall,13);
  }else if(id===5){
    hose('M51 144H113L141 159L161 165V215H51Z','M52 143H114L121 174L117 212H52Z',
      147,157,115,174,-16*rise+18*fall,-8*rise+9*fall,.45*rise-.29*fall,16-23*rise);
    hose('M204 147L234 138L248 131H284V211H204Z','M221 161L237 149L246 134H284V202H221Z',
      197,151,229,163,-21*rise-5*fall,21*rise+20*fall,.8*rise+.38*fall,-12+23*rise);
  }else{
    joint('M0 0H149V76L117 106L79 103L39 96L0 102Z',89,105,-.4*rise+.33*fall,12);
  }
  g.globalCompositeOperation='source-over';g.drawImage(body,0,0);
  const extra=[24,20,13,4,4,4,4][id];
  const cel=region(c,pad-extra,pad,im.width+2*extra,soles[id][step+6]??soles[id][0]);
  const pair=[cel,silhouette(cel)];airCels.set(step,pair);return pair;
}
// Running drawings in atlas pixels, with one cycle per pair of steps.
//         pose, centre, height, ticks, bounce, foot lift, leg cut
const runs=[
  [2,105,261,36,14,45,'M0 186H83L119 174L149 165H220V270H0Z'],
  [2,125,256,32,9,38,'M0 221H120Q166 218 185 172H250V270H0Z'],
  [1,149,230,40,19,50,'M0 140H88L114 156L132 164Q180 166 200 147H310V240H0Z'],
  [1,132,278,34,13,53,'M0 186H92Q135 221 169 186H280V280H0Z'],
  [0,107,263,34,17,43,'M0 189H65Q114 218 162 190H212V265H0Z'],
  [1,158,238,38,11,43,'M0 132H83L135 149L156 166Q194 179 213 149L270 140H302V242H0Z'],
  [1,151,207,36,12,31,'M0 131H46L58 143L83 137L135 159L171 163L188 147L203 139L214 153L238 169H265V208H0Z']
];
const strideCels=new Map();
let strideHero=-1;
// A small reaction for the controlled character at the start of a haul.
function pleased(g,id){
  const black='#140e0d',paper='#fff6e6';
  function mark(d,fill,line=0,color=black){
    const p=new Path2D(d);g.fillStyle=fill;g.fill(p);
    if(line){g.strokeStyle=color;g.lineWidth=line;g.stroke(p)}
  }
  g.lineCap='round';g.lineJoin='round';
  if(id===0){
    mark('M97 120H143L137 165L99 166Z','#ffe2b2');
    mark('M96 121Q116 133 141 121Q133 161 116 157Q101 155 96 121Z',black,3);
    mark('M105 144Q119 139 128 149Q116 164 105 144','#ef5040');
  }else if(id===1){
    // The exhausted pigeon manages to open both eyes for just a moment.
    for(const [x,y,r] of [[159,48,21],[191,39,15]]){
      g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=paper;g.fill();g.strokeStyle=black;g.lineWidth=3;g.stroke();
      g.beginPath();g.arc(x+r*.55,y-2,5,0,7);g.fillStyle=black;g.fill();
    }
  }else if(id===2){
    mark('M154 104Q180 99 197 87L225 87L225 104L183 118Z','#edba45');
    mark('M152 102Q189 106 225 89Q212 124 186 124Q168 121 152 102Z',black,3);
    mark('M176 117Q188 108 204 117Q190 128 176 117','#ea6940');
  }else if(id===3){
    for(const [x,y,r] of [[160,99,14],[190,94,9]]){
      g.beginPath();g.arc(x,y,r-2,0,7);g.fillStyle='#0f0d10';g.fill();
      g.beginPath();g.moveTo(x-r*.6,y+3);g.quadraticCurveTo(x,y-11,x+r*.6,y+3);
      g.strokeStyle=paper;g.lineWidth=4;g.stroke();
    }
  }else if(id===4){
    mark('M94 176Q88 136 135 142Q171 144 163 170Z','#ffe5bd');
    mark('M95 146Q132 159 162 144Q148 174 126 171Q104 169 95 146Z',paper,5);
  }else if(id===5){
    mark('M190 130Q185 95 223 96Q244 96 238 117Z','#ffa510');
    mark('M190 101Q209 110 238 104Q225 134 207 128Q193 124 190 101Z',paper,4);
  }else{
    mark('M223 94L256 101Q247 115 227 104Z','#70391f');
    mark('M224 102Q241 88 254 105Q240 97 224 102',black,3);
  }
}
function runCel(id,index,smile,ghost){
  if(strideHero!==id){strideCels.clear();strideHero=id}
  const key=index*3+(ghost?2:smile?1:0);
  if(strideCels.has(key))return strideCels.get(key);
  if(ghost){
    const echo=silhouette(runCel(id,index,false,false));
    strideCels.set(key,echo);return echo;
  }
  const [pose,cx,height,ticks,bob,lift,cut]=runs[id];
  const span=ticks*HEROES[id].speed/HZ*height/HEROES[id].h;
  const im=tiles[id][pose],body=region(im,0,0,im.width,im.height),b=body.getContext('2d');
  b.globalCompositeOperation='destination-out';b.fill(new Path2D(cut));b.globalCompositeOperation='source-over';
  if(smile)pleased(b,id);
  const half=[149,147,165,155,126,167,180][id],c=buf(2*half,height),g=c.getContext('2d');
  const brace=index===-1,t=brace?.15:index/ticks,beat=Math.cos((t-.15)*4*Math.PI),swing=Math.sin(t*2*Math.PI);
  const level=[10,8,14,4,10,15,11][id]-bob*(1-beat)/2+(brace?5:0);
  g.translate(half-cx,0);g.lineCap='round';g.lineJoin='round';
  function stroke(d,w,color){
    g.lineWidth=w;g.strokeStyle=color;g.stroke(new Path2D(d));
  }
  function foot(image,x,y,box,ax,ay,angle){
    g.save();g.translate(x,y);g.rotate(angle);g.translate(-ax,-ay);
    g.clip(new Path2D(box));g.drawImage(image,0,0);g.restore();
  }
  const ink='#160f0d';
  function leg(near,back=false){
    const phase=(t+(near?0:id===6?.12:.5)+(back?.5:0))%1;
    // During support dx exactly cancels distance travelled. Curl the toe up
    // behind, bring the knee through, then reach for the next heel strike.
    const u=Math.max(0,(phase-.3)/.7),arc=Math.sin(u*Math.PI),sweep=Math.sin(u*2*Math.PI);
    const side=near?-1:1;
    const dx=brace?side*(id===6?17:36):span*(u?-.15+.30*u*u*(3-2*u)-.069*sweep:.15-phase);
    const x=cx+dx+(id===6?(back?-69:38):0),y=height-3-(brace?0:lift*arc+11*Math.abs(sweep)*(1-arc));
    const tilt=brace?0:.78*sweep+.22*arc;
    if(id===0||id===5){
      const hip=(id===0?100:166)+side*14,top=(id===0?173:153)+level;
      const ankle=x-7+tilt*24,ankleY=y-32;
      stroke(`M${hip} ${top} Q${(hip+ankle)/2+16+24*arc} ${(top+ankleY)/2-8-dx*.22} ${ankle} ${ankleY}`,12,ink);
      if(id===0)foot(im,x,y,'M29 207H83L109 228V261H29Z',69,258,tilt*.82);
      else foot(tiles[id][2],x,y,'M110 202H166L191 213V248H110Z',151,242,tilt*.86);
    }else if(id===1){
      const hip=129+side*14,top=206+level;
      const d=`M${hip} ${top} Q${(hip+x)/2-6} ${top+18} ${x-5+tilt*14} ${y-10}`;
      stroke(d,14,ink);stroke(d,7,'#ee9208');
      foot(im,x,y,'M79 232L109 229H162V256H79Z',120,249,tilt*.77);
    }else if(id===2){
      const hip=144+side*19,top=144+level,knee=hip+24+arc*16+dx*.4;
      const d=`M${hip} ${top} Q${hip+10} ${top+12} ${knee} ${top+24} L${x-15+tilt*20} ${y-22}`;
      stroke(d,19,ink);stroke(d,12,near?'#adb905':'#838f08');
      foot(tiles[id][2],x,y,'M48 216H149V249H48Z',99,245,tilt*.60);
    }else if(id===3){
      const hip=131+side*18,top=187+level;
      const d=`M${hip} ${top} Q${hip+23+dx*.4} ${top+16} ${x-6+tilt*31} ${y-38}`;
      stroke(d,33,ink);stroke(d,24,near?'#3c5c70':'#284053');
      foot(tiles[id][2],x,y,'M57 211L113 218L123 234L138 248V278H56Z',96,272,tilt*.68);
    }else if(id===4){
      const hip=111+side*24,top=194+level,ax=x+tilt*18;
      g.save();g.translate(hip,top);g.rotate(Math.atan2(hip-ax,y-21-top));
      const len=Math.hypot(ax-hip,y-21-top);
      stroke(`M0 -2V${len+4}`,20,ink);
      for(let k=0;k<4;k++){
        const a=(k+.5)*len/4,d=`M-12 ${a-3} Q0 ${a+2} 12 ${a+2}`;
        stroke(d,14,ink);stroke(d,7,'#c5b3aa');stroke(d,3,'#fff9ed');
      }
      g.restore();foot(im,x,y,'M54 232H117V263H54Z',87,260,tilt*.7);
    }else{
      const hip=back?66:173,top=(back?128:141)+level;
      const d=`M${hip} ${top} Q${hip+dx*.25+(back?-20:0)} ${top+25} ${x} ${y-13}`;
      stroke(d,24,ink);stroke(d,16,near?'#984d2c':'#5a3224');
      foot(tiles[id][0],x,y-2,'M104 192L138 192L143 201L151 216H104Z',130,211,tilt*.6);
    }
  }
  for(const near of [false,true]){if(id===6)leg(near,true);leg(near)}
  g.translate(cx,level+112);g.rotate(brace?-.09:[.032,.04,.035,.042,.061,.066,.027][id]*swing);
  g.scale(.96,.96);g.translate(-cx,-112);
  // Secondary movement follows the stride, never a separate wall clock.
  function swingPart(mask,x,y,angle){
    const part=new Path2D(mask);
    b.globalCompositeOperation='destination-out';b.fill(part);
    g.save();g.translate(x,y);g.rotate(angle);g.translate(-x,-y);
    g.clip(part);g.drawImage(im,0,0);g.restore();
  }
  if(id===0){
    swingPart('M0 111H49L54 118V144L51 158V180H0Z',53,125,.46*swing);
    swingPart('M150 142L165 102H216V167H145Z',147,156,-.43*swing);
  }else if(id===1){
    swingPart('M202 122H250V170H195L189 153L199 144Z',193,153,.20*beat);
  }else if(id===2){
    swingPart('M0 88H73L86 103V136H61L56 141H0Z',85,107,.35*swing);
    swingPart('M239 87H285V146H217L224 129L238 115Z',225,133,-.35*swing);
  }else if(id===3){
    swingPart('M28 134H73L91 146L95 161L87 184H28Z',84,146,.41*swing);
    swingPart('M177 148L203 146L210 116H260V180H177Z',179,159,-.4*swing);
  }else if(id===6){
    swingPart('M0 0H162V67L136 101L114 104L86 97L50 105H0Z',109,99,.17*Math.sin(2*Math.PI*t+.8));
  }
  g.drawImage(body,0,0);
  strideCels.set(key,c);return c;
}
function pickupFace(path,frame){
  for(let k=frame;k>Math.max(0,frame-30);k--){
    const gain=path[k].gold-path[k-1].gold;
    if(gain>=4||gain>0&&path[k-1].gold===path[Math.max(0,k-58)].gold)return true;
  }
  return false;
}
function drawRunner(q,id,ghost,opacity=1,marked=false,frame=0,path=null){
  const base=HEROES[id].h,animate=!motion.matches&&path&&!q.stun;
  const flying=animate&&q.pose===3&&!q.dash;
  const step=q.glide?Math.round(3*Math.sin(Math.floor(frame/10)*.83)):Math.round(clamp(q.vy/860,-1,1)*6);
  const brace=animate&&q.ground&&q.vx*q.dir<55&&path[Math.max(0,frame-8)]?.vx*q.dir<-130;
  const running=animate&&q.ground&&!q.slide&&!q.boost&&!q.dash&&(brace||q.pose===1||q.pose===2);
  const pose=animate&&q.ground&&(q.dash||q.slide)?1:q.pose;
  let im;
  if(running){
    // Each full-speed simulation tick advances exactly one frame. A rounded
    // fractional stride here used to skip frames and jerk a planted shoe.
    const index=brace?-1:Math.round(q.phase*HZ/HEROES[id].speed+1e-6)%runs[id][3];
    const smile=!ghost&&!brace&&!q.heat&&pickupFace(path,frame);
    im=runCel(id,index,smile,ghost);
  }else im=flying?airCel(id,step)[+ghost]:(ghost?jam:tiles)[id][pose];
  const scale=base*(!running&&pose===1?.94:1)/(flying?Math.max(im.height/1.045,tiles[id][3].height):im.height);
  let h=im.height*scale,w=im.width*scale;
  if(animate&&q.ground){
    for(let i=1;i<=18&&i<=frame;i++){
      const prev=path[frame-i];
      if(!prev||prev.stun||prev.ground)continue;
      if(prev.vy>0&&Math.abs(q.y-prev.y)<20){
        const pressure=Math.min(1,prev.vy/810)*[.115,.115,.066,.008,-.033,-.018][Math.floor((i-1)/3)];
        h*=1-pressure;w*=1+pressure*.65;
      }
      break;
    }
  }
  const side=flying?Math.min(w/2,tiles[id][3].width*scale/2):w/2;
  ctx.save();ctx.globalAlpha=opacity;ctx.translate(clamp(q.x,side,W-side),q.y);ctx.scale(q.dir,1);
  if(ghost&&q.stun){
    // Frame time, rather than the wall clock, also freezes stars during replay.
    const a=motion.matches?0:frame/HZ*9;
    ctx.save();ctx.globalAlpha*=.49;ctx.translate(0,-h*.5);
    ctx.rotate(.94+.36*Math.sin(a));ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();
    flare(-22+8*Math.sin(a),-h-3,9);flare(11+9*Math.cos(a),-h-9,7,'#fffec2');
    ctx.restore();return;
  }
  if(opacity>.3&&!(q.jump??!q.ground)){
    ctx.beginPath();ctx.ellipse(0,0,w*.34,5,0,0,7);ctx.fillStyle='#3f230e65';ctx.fill();
  }
  if(!ghost&&q.inv>0){
    ctx.strokeStyle='#fffacd';ctx.fillStyle='#ffea7538';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-h/2,h*.62,0,7);ctx.fill();ctx.stroke();
  }
  if(!ghost&&q.charge>0){
    const ready=q.charge>=1,r=h*.73;
    ctx.beginPath();ctx.arc(0,-h/2,r,0,Math.PI*2);ctx.fillStyle=ready?'#fff75661':'#ffbb192d';ctx.fill();
    ctx.lineWidth=3;ctx.strokeStyle='#fff9ccaa';ctx.stroke();
    ctx.beginPath();ctx.arc(0,-h/2,r,-Math.PI/2,(2*q.charge-.5)*Math.PI);
    ctx.strokeStyle='#8c5019';ctx.lineWidth=8;ctx.stroke();
    ctx.strokeStyle=ready?'#ffffb1':'#ffce2e';ctx.lineWidth=5;ctx.stroke();
  }
  if(opacity>.3&&(q.dash||q.drop)){
    ctx.strokeStyle=cream;ctx.lineWidth=3;ctx.lineCap='round';
    for(let j=0;j<3;j++){
      ctx.beginPath();
      if(q.drop){ctx.moveTo((j-1)*w*.31,-h*.8);ctx.lineTo((j-1)*w*.31,-h-(j===1?47:26))}
      else{ctx.moveTo(-w*.4,-h*(.4+j*.12));ctx.lineTo(-w*.4-35-j*10,-h*(.4+j*.12))}
      ctx.stroke();
    }
  }
  if(marked){
    const {cel,b}=outlined(im),rim=b*h/im.height;
    ctx.drawImage(cel,-w/2-rim,-h-rim,w+2*rim,h+2*rim);
    const y=-base-10;ctx.fillStyle=ink;ctx.strokeStyle='#fff7dc';ctx.lineWidth=3;ctx.lineJoin='round';ctx.beginPath();
    ctx.moveTo(-13,y-17);ctx.lineTo(13,y-17);ctx.lineTo(0,y);ctx.closePath();ctx.fill();ctx.stroke();
  }else ctx.drawImage(im,-w/2,-h,w,h);
  ctx.restore();
}
function drawStanding(im,x,y,w){
  const h=w*im.height/im.width;
  ctx.drawImage(im,x-w/2,y-h,w,h);
}
function drawJet(d,active,age){
  ctx.translate(d.x,d.y);ctx.scale(d.dir,1);
  drawStanding(pics.jet,0,1,33);
  ctx.lineJoin='round';ctx.lineCap='round';
  if(!active){
    ctx.beginPath();ctx.moveTo(17,-52);ctx.lineTo(50,-52);
    ctx.moveTo(41,-60);ctx.lineTo(50,-52);ctx.lineTo(41,-44);
    ctx.lineWidth=7;ctx.strokeStyle='#24434f';ctx.stroke();
    ctx.lineWidth=3.5;ctx.strokeStyle='#b8efff';ctx.stroke();return;
  }
  // The mouth is 68 px above the floor. The push reaches 245 px in d.dir.
  const k=motion.matches?0:age/.36;
  ctx.globalAlpha*=Math.min(1,(1-k)*2);
  ctx.fillStyle='#77e5ffcc';ctx.strokeStyle='#2681a5';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-3,-68);ctx.bezierCurveTo(18,-103,127,-78,245,-67);
  ctx.lineTo(233,-53);ctx.lineTo(245,-34);ctx.bezierCurveTo(125,-37,52,-80,4,-66);
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle='#f4ffff';ctx.lineWidth=3;ctx.beginPath();
  ctx.moveTo(7,-73);ctx.bezierCurveTo(47,-86,112,-62,216,-55);ctx.stroke();
  for(let j=0;j<5;j++){
    const u=(k+j/5)%1;
    disc(21+220*u,-79+21*u+(j%2?15:-4),3+j%3,'#d1faff','#439bc5',1.4);
  }
}
function drawDevice(d,frame){
  const x=d.x,y=d.y;
  let pulse=-Infinity;
  for(const f of d.pulses||[])if(f<=frame&&f>pulse)pulse=f;
  const age=(frame-pulse)/HZ,active=age>=0&&age<.36;
  ctx.save();
  if(active){ctx.shadowColor='#ffe47a';ctx.shadowBlur=10}
  if(d.kind==='blade'){
    ctx.setLineDash([5,6]);ctx.beginPath();ctx.arc(x,y-57,47,0,Math.PI*2);
    ctx.strokeStyle='#fff2cdcd';ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle='#b51b30';ctx.lineWidth=2.6;ctx.stroke();ctx.setLineDash([]);
    // Local blade center (165,111) and handle rivet (479,66) in the crop.
    const tip=bladeTip(d,frame),s=47/Math.hypot(314,45);
    ctx.save();ctx.translate(tip.x,tip.y);ctx.rotate(tip.angle-Math.atan2(45,314));
    ctx.scale(-s,s);ctx.drawImage(pics.blade,-165,-111);ctx.restore();
    disc(x,y-57,5,'#b9c5c8','#354047',1.5);
  }else if(d.kind==='portal'){
    drawStanding(d.orange?pics.orange:pics.portal,x,y+1.5,76);
    if(active){ctx.strokeStyle='#9cf7ff';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y-39,41,0,Math.PI*2);ctx.stroke()}
  }else if(d.kind==='spring'){
    const pose=!active?0:motion.matches?2:age<.04?1:age<.08?2:age<.18?3:age<.27?2:1;
    drawStanding(tiles[7][pose],x,y+1,82);
  }else if(d.kind==='peel')drawStanding(pics.peel,x,y+1,60);
  else if(d.kind==='jet')drawJet(d,active,age);
  ctx.restore();
}
function drawDeath(q,id,seconds){
  const im=tiles[id][q.pose],h=HEROES[id].h*(q.pose===1?.94:1),w=h*im.width/im.height;
  const ox=q.x,oy=q.y-h/2,side=race.kick||q.dir;
  const k=motion.matches?0:clamp(seconds/DEATH,0,1);
  // Two parabolas with the same gravity. The second arc is a single short bounce.
  // The sprite lands sideways, so its width sets the final distance to the floor.
  const hit=.68,bounce=.25,u=Math.min(1,k/hit),v=clamp((k-hit)/bounce,0,1);
  const land=FLOOR-w/2,lift=clamp(oy-145,8,120);
  const curve=(Math.sqrt(lift)+Math.sqrt(lift+land-oy))**2;
  const y=mix(oy,land,u)-curve*(u*(1-u)+(bounce/hit)**2*v*(1-v));
  const travel=182*u+38*v,edge=Math.max(0,(side>0?W-ox:ox)-Math.hypot(w,h)/2);
  const x=ox+side*(travel<=edge?travel:edge-(travel-edge)*.75);
  ctx.save();
  if(k<.23){
    ctx.globalAlpha=1-k/.23;ctx.strokeStyle='#ffe27b';ctx.lineWidth=4;ctx.beginPath();
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,r1=h*.46,r2=r1+(i%2?12:23);
      ctx.moveTo(ox+Math.cos(a)*r1,oy+Math.sin(a)*r1);
      ctx.lineTo(ox+Math.cos(a)*r2,oy+Math.sin(a)*r2);
    }
    ctx.stroke();ctx.globalAlpha=1;
  }
  if(!motion.matches){
    ctx.fillStyle='#3f230e60';ctx.beginPath();
    ctx.ellipse(x,FLOOR,h*.4,5,0,0,Math.PI*2);ctx.fill();
  }
  ctx.translate(x,y);ctx.rotate(side*(Math.PI*2.5*u+.24*Math.sin(Math.PI*v)));
  ctx.scale(q.dir,1);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();
}
function slotRadius(){return stage.classList.contains('portrait')?42:30}
function routeArrow(tip,from){
  ctx.save();ctx.translate(tip.x,tip.y-FOOT_LINE);ctx.rotate(Math.atan2(tip.y-from.y,tip.x-from.x));
  ctx.moveTo(-15,-11);ctx.lineTo(0,0);ctx.lineTo(-15,11);ctx.restore();
}
function coveredTip(a,q){
  const y=q.y-FOOT_LINE;
  if(Math.abs(q.x-a.p.x)<60&&y>a.p.y-HEROES[a.id].h-14&&y<a.p.y+14)return true;
  if(a.placed)return false;
  const r=slotRadius();
  return a.openSlots.some(n=>{
    const [cx,floor]=a.slots[n];
    return Math.hypot(cx-q.x,floor-r-8-y)<r+11
  });
}
function placementTrail(a){
  const view=a.previews.get(a.placed?a.placedSlot:hoverSlot);
  // Keep the original lap in view. Trace only the first deflection so later
  // bounces don't bury the decision under a second set of switchbacks.
  const route=(a.placed||!view?.afterPick) ? view?.branch : null;
  dotted(a.log,0,RUN,route ? .43 : .79,true);
  if(!route&&(motion.matches||a.placed||hoverSlot>=0))return;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();
  if(route){
    ctx.moveTo(route[0].x,route[0].y-FOOT_LINE);
    for(const q of route)ctx.lineTo(q.x,q.y-FOOT_LINE);
    // Keep the full landing. Only the arrow steps clear of the runner and targets.
    let i=route.length-1;
    while(i>0&&coveredTip(a,route[i]))i--;
    const tip=route[i];
    // Measure backwards from the tip so a short last step cannot erase the head.
    while(i>0&&Math.hypot(tip.x-route[i].x,tip.y-route[i].y)<18)i--;
    if(Math.hypot(tip.x-route[i].x,tip.y-route[i].y)>6)routeArrow(tip,route[i]);
  }else{
    // A single pass over the recording shows the order of overlapping turns.
    const i=Math.floor(a.t*RUN/BREAK),q=a.log[i],p=a.log[i-1];
    const step=p?Math.hypot(q.x-p.x,q.y-p.y):0;
    if(step>.3&&step<=19)routeArrow(q,p);
  }
  ctx.lineWidth=12;ctx.strokeStyle='#fff2cb';ctx.stroke();
  ctx.lineWidth=7;ctx.strokeStyle=rose;ctx.stroke();ctx.restore();
}
function drawSlots(a){
  const open=a.openSlots||[];
  const exit=a.offer==='portal'&&a.slots[a.exit];
  if(exit){
    ctx.save();ctx.globalAlpha=.82;
    drawDevice({x:exit[0],y:exit[1],kind:'portal',orange:true},0);
    ctx.restore();
  }
  // The label never moves away from a pointer as a target is highlighted.
  const size=slotRadius();
  for(const [index,i] of open.entries()){
    const [cx,y]=a.slots[i],hot=i===hoverSlot,cy=y-size-8,r=hot?size+2:size;
    const plan=a.previews.get(i),trace=plan.onTrail&&!plan.afterPick;
    disc(cx,cy,r,hot?'#ffc93a':trace?'#ffe1e6':'#fff3d2',ink,4);
    disc(cx,cy,r-6,'#0000',trace?rose:'#ba7e47',trace?6:1.5);
    textAt(String(index+1),cx,cy,size*.9,ink,'#ffe6a2');
  }
}
function markSource(g,a){
  const portrait=stage.classList.contains('portrait'),scale=portrait?1.7:1;
  const above=portrait||g.y-HEROES[a.id].h>132;
  const x=clamp(g.x-a.kick*46*scale,50*scale,W-50*scale);
  const tail=(g.x-x)/scale,y=above?g.y-HEROES[a.id].h-26*scale:g.y+28*scale;
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.beginPath();ctx.roundRect(-47,-17,94,34,15);
  ctx.moveTo(tail*.74-7,above?11:-11);ctx.lineTo(tail,above?25:-25);ctx.lineTo(tail*.74+7,above?11:-11);
  accent('#af103c',4);
  const english=document.documentElement.lang==='en';
  textAt(english?'Round '+a.fatalSource:'第 '+a.fatalSource+' 轮',0,0,english?18:21,'#fff4d4','#af103c');
  ctx.restore();
}
function drawGame(t){
  const a=race,placing=a.mode==='place';
  const frame=placing?0:replay?Math.min(a.t,Math.floor(replay.frame)):a.t;
  ctx.setTransform(scene.width/W,0,0,scene.height/H,0,0);
  ctx.drawImage(backdrop,0,0,W,H);
  ctx.save();
  if(!replay&&shake&&!motion.matches)ctx.translate(Math.sin(t*61)*shake,Math.cos(t*82)*shake);
  for(const d of a.devices)drawDevice(d,frame);
  const charged=a.mode==='run'&&a.id===5&&a.p.charge===1;
  if(!placing)for(const c of a.coins){
    if(c.at<=frame)continue;
    const x=coinX(c,frame),y=coinY(c,frame);
    if(c.value>1){
      ctx.drawImage(pics.bonus,x-40,y-24,80,48);
      ctx.strokeStyle='#fff4a0ad';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,30,0,Math.PI*2);ctx.stroke();
    }else ctx.drawImage(pics.coin,x-18,y-18,36,36);
    if(charged&&inReach(a.p,x,y,true)){
      const r=c.value>1?32:20;
      disc(x,y,r,'#fff9a32b','#fff9cf',3);
      flare(x-r*.72,y-r*.72,7,'#fff6a6');
    }
  }
  if(placing&&!a.placed){ctx.fillStyle='#23172c58';ctx.fillRect(0,0,W,H)}
  // Placement is between legs. The current endpoint is the player's next start.
  const q=placing?a.p:a.log[frame]||a.p;
  const culprit=replay&&a.fatalSource?a.tapes.findIndex(tape=>tape.source===a.fatalSource):-1;
  if(placing)placementTrail(a);
  // The busiest rounds need the clearest foreground. Keep nearby paths legible.
  const visibility=a.tracks.map((path,i)=>{
    const g=path[frame];if(!g)return 0;
    if(placing)return i===a.tracks.length-1 ? .86 : .25;
    if(culprit!==-1&&i!==culprit)return .23;
    const focus=culprit===i||a.tracks.length<3?1:clamp((680-Math.hypot(q.x-g.x,q.y-g.y))/320,0,1);
    dotted(path,frame,Math.round(HZ*[.85,.5,.25][a.level]),.26+.43*focus);
    return .58+.25*focus;
  });
  const heat=replay?q.heat:a.heat;
  if(!placing&&heat)drawHeat(heat);
  if(!replay){
    for(const f of fx)if(f.kind==='skill')drawSkill(f);
  }else if(frame===a.t&&a.reason==='burn'&&deathTime<skillTimes.burn){
    drawSkill({skill:'burn',x:q.x,y:q.y-36,t:deathTime,life:skillTimes.burn});
  }
  a.tracks.forEach((path,i)=>{
    if(i!==culprit&&visibility[i])drawRunner(path[frame],a.id,true,visibility[i],false,frame,placing?null:path);
  });
  if(culprit!==-1)drawRunner(a.tracks[culprit][frame],a.id,true,1,false,frame,a.tracks[culprit]);
  if(!replay)effects(false);
  if(a.mode==='lost'&&frame===a.t)drawDeath(q,a.id,deathTime);
  else drawRunner(q,a.id,false,1,true,frame,placing?null:a.log);
  if(culprit!==-1)markSource(a.tracks[culprit][frame],a);
  if(!replay)effects(true);
  if(placing&&!a.placed)drawSlots(a);
  ctx.restore();
}

