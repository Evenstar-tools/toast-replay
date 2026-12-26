// The counter is the stage. All positions are in stage units, all cues in line time.
function drawIntro(beat,u,elapsed){
  const tall=stage.classList.contains('portrait'),w=tall?760:1280,h=tall?stage.offsetHeight:720;
  const g=ctx,mid=w/2,still=motion.matches,idle=beat<0,t=still?0:elapsed;
  const unit=v=>clamp(v,0,1),span=(a,b,v=u)=>unit((v-a)/(b-a));
  const ease=k=>k*k*(3-2*k),hop=k=>4*k*(1-k),pi=Math.PI;
  const gold='#ffca36',dark='#1b100c';
  function path(d,fill,line=0,edge=dark){
    const p=new Path2D(d);
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(line){g.strokeStyle=edge;g.lineWidth=line;g.stroke(p)}
  }
  function oval(x,y,a,b,color,line=0,edge=dark){
    g.beginPath();g.ellipse(x,y,a,b,0,0,pi*2);
    g.fillStyle=color;g.fill();
    if(line){g.strokeStyle=edge;g.lineWidth=line;g.stroke()}
  }
  function prop(img,x,y,width,angle=0){
    const height=width*img.height/img.width;
    g.save();g.translate(x,y);g.rotate(angle);
    g.drawImage(img,-width/2,-height/2,width,height);g.restore()
  }
  function glow(x,y,r,color){
    const a=g.createRadialGradient(x,y,0,x,y,r);
    a.addColorStop(0,color);a.addColorStop(1,'#ffda7500');
    g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2)
  }
  function star(x,y,r){
    if(r<1)return;
    g.save();g.translate(x,y);g.scale(r,r);
    path('M0 -1.42 Q.12 -.1 1 0 Q.1 .1 0 1.42 Q-.12 .1 -1 0 Q-.12 -.1 0 -1.42Z','#fff8cf',.1,'#c57a30');
    g.restore()
  }
  const wide=idle?0:beat===0&&!still?ease(span(.04,.36)):1;
  const rush=beat===3&&!still?span(.11,.92):0;
  const push=beat<2||still?0:beat===2?ease(span(.24,.82)):1;
  const track=(tall?75:241)*push+(tall?324:550)*rush*rush;
  const foot=tall?h*.718:553;
  const left=mid-(tall?175:272),right=2*mid-left;
  const size=tall?Math.min(330,h*.264):264;
  const scale=size/256*(1+.085*push);
  const launch=beat===0?.33:.12,hit=beat===0?.77:.55;
  const pop=beat===0||beat===1?u-launch:10;
  const warm=still||pop>0?0:beat===0?span(.08,.33):beat===1?span(0,.12):0;
  const kick=still?0:hop(span(0,.12,pop));
  const bob=idle?1:beat===0?1-span(0,.14):0;
  const machineScale=mix(tall?Math.min(2.28,h/665):1.48,tall?1.59:1.06,wide);
  const mx=mid+track,my=mix(tall?h*.698:545,tall?h*.554:491,wide);
  const z=machineScale,slot=my-135*z,back=my-(tall?68:46),lip=foot+(tall?100:62);
  const shakeX=warm*warm*Math.sin(t*83)*5;
  const hopY=bob*7*Math.pow(Math.max(0,Math.sin(t*4)),2)+kick*12;
  const focus=idle?1:beat===0?1-ease(span(0,.22)):0;
  g.save();g.setTransform(scene.width/w,0,0,scene.height/h,0,0);
  g.lineJoin='round';g.lineCap='round';

  // Two planes drift past each other during the chase. Keep the window in shot on phones.
  const bg=pics.bg,bw=bg.naturalWidth,bh=bg.naturalHeight;
  const zoom=Math.max((w+track*.22)/bw,(back+15)/(.86*bh))*(1.025+.04*focus);
  g.drawImage(bg,mid-bw*zoom/2+track*.105,0,bw*zoom,bh*zoom);
  const shade=g.createRadialGradient(mid,h*.5,h*.13,mid,h*.49,Math.max(w*.62,h*.71));
  shade.addColorStop(0,'#ffe19317');shade.addColorStop(1,'#170e0aba');
  g.fillStyle=shade;g.fillRect(0,0,w,h);
  glow(mx,slot,340*z,'#ffe79d9a');
  // Slivers of window light and dust motes. They stay behind the lettering and actors.
  g.save();g.translate(mx,slot+52*z);g.rotate(.035*Math.sin(.45*t));
  for(let i=0;i<19;i++){
    g.rotate(pi*2/19);g.fillStyle=i%2?'#ffedb41b':'#fff3ce10';
    g.beginPath();g.moveTo(0,0);g.lineTo(990,-90);g.lineTo(990,56);g.fill()
  }
  g.restore();
  for(let i=0;i<33;i++){
    const a=i*7.73+t*.84;
    oval((i*177+37)%w+10*Math.cos(a),(i*97+16)%back+11*Math.sin(a),2.3,2.3,'#fff4c780')
  }

  // A gingham cloth follows the counter's perspective, over the original painted green edge.
  const cloth=g.createLinearGradient(0,back,0,lip);
  cloth.addColorStop(0,'#e6b072');cloth.addColorStop(.05,'#fff1c7');cloth.addColorStop(1,'#ebc28a');
  g.fillStyle=cloth;g.fillRect(0,back,w,lip-back+1);
  g.save();g.beginPath();g.rect(0,back,w,lip-back);g.clip();
  g.fillStyle='#cc36252a';
  const count=tall?9:6;
  for(let i=0;i<count;i+=2){
    const y=k=>back+(lip-back)*k*(.59+.41*k);
    g.fillRect(0,y(i/count),w,y((i+1)/count)-y(i/count))
  }
  for(let i=-w+track%98;i<w;i+=98){
    g.beginPath();g.moveTo(mid+i*.69,back);g.lineTo(mid+(i+49)*.69,back);
    g.lineTo(mid+i+49,lip);g.lineTo(mid+i,lip);g.fill()
  }
  g.restore();
  g.fillStyle='#573420';g.fillRect(0,back-4,w,4);
  g.fillStyle='#fff0b6';g.fillRect(0,back,w,4);
  const edgeZoom=Math.max(1,(h-lip)/85,w/bw);
  g.drawImage(bg,0,854,bw,87,mid-bw*edgeZoom/2,lip,bw*edgeZoom,87*edgeZoom);
  // The cable stays on the table while the toaster rocks on its little feet.
  g.save();g.translate(mx,my);g.scale(z,z);
  const cable='M 63 -27 C 150 12 165 -46 226 -21 S 331 -8 338 -17';
  path(cable,null,9,dark);path(cable,null,2,'#815d45');
  path('M330 -27 L352 -27 L352 -9 L330 -9 Q320 -16 330 -27Z','#62402b',4);
  path('M353 -23 h13 M353 -13 h13',null,4,dark);
  oval(0,0,130,12,'#4e1f0e4d');oval(-6,-2,111,7,'#451d1060');
  g.restore();
  // The service bell and spatula frame the playing area.
  const bx=tall?-54-68*wide:86+track*.38,by=foot+16;
  oval(bx,by,105,14,'#4f230e55');prop(pics.bell,bx,by-78,198,-.054);
  prop(pics.turner,w+(tall?143+100*wide:34)+track*1.36,by-21,436,.28);

  function steam(){
    for(let i=-1;i<=1;i++){
      const f=still?.48:(t*.86+(i+1)*.31)%1;
      const x=39*i+7*Math.sin(6*f+2*i),y=-138-78*f;
      g.save();g.translate(x,y);g.globalAlpha=.88*Math.sin(pi*f);
      path('M -5 0 C 19 -24 -26 -34 7 -59 C -10 -31 30 -19 -5 0Z','#fff7df');
      g.restore()
    }
  }
  function machine(){
    g.save();g.translate(mx+shakeX,my-hopY);g.scale(z,z);
    g.rotate(.015*bob*Math.sin(4*t)+.032*warm*Math.sin(53*t));
    if(pop<0||pop>.2)steam();
    const frame=still||pop<0||pop>.14?0:pop<.025?1:pop<.052?2:pop<.092?3:pop<.119?2:1;
    const sprite=tiles[7][frame];
    g.drawImage(sprite,-sprite.width/2+11,5-sprite.height);
    if(warm){
      glow(0,-136,96,'rgba(255,173,3,'+warm+')');
      oval(0,-136,50,3,'rgba(255,247,133,'+warm+')')
    }
    g.translate(-7,-83);
    // Hand-inked pie eyes, a grin and two warm cheeks. A blink before each sneeze.
    const blink=warm>.56||(!still&&t%3.05>2.92);
    const look=beat===0&&pop>0?-6:beat===1&&pop>0?6:beat>=2?-6:2*Math.sin(t*1.9);
    for(let dir of [-1,1]){
      g.save();g.translate(dir*18,0);
      oval(dir*23,17,11,5,'#ff916c');
      for(let i=-5;i<=5;i+=5)path('M'+(dir*23+i-1)+' 19 l3 -5',null,1.5,'#bd3020');
      if(blink){
        g.scale(dir,1);path('M11 -8 L-10 2 L12 8',null,4);
      }else{
        oval(0,0,18,23,'#fff5d9',3);
        g.translate(look,pop>0&&pop<.41?-7:1);
        oval(0,0,9,13,dark);path('M-10 -7 L0 -2 L-10 -1Z','#fff5d9');
        oval(2,-7,2,2,'#fff5d9')
      }
      g.restore()
    }
    if(warm>.45||pop>=0&&pop<.17)oval(0,31,warm?4:8,warm?4:10,dark,1);
    else{
      path('M-21 22 Q0 32 21 21 C16 47 -15 47 -21 22Z',dark,2);
      path('M-10 35 Q-5 30 0 34 Q4 31 9 35 Q0 43 -10 35','#fb6254');
      path('M-23 25 q0 -5 5 -5 M17 20 q5 -1 6 4',null,2.8);
    }
    g.restore()
  }
  function rays(x,y,r,amount,pink){
    if(amount<=0)return;
    g.save();g.translate(x,y);g.globalAlpha=amount;
    for(let i=0;i<13;i++){
      g.rotate(2*pi/13);
      const a=r*.44,b=r*(i%2?.82:1);
      path('M'+a+' 0 L'+b+' -7 L'+(b+6)+' 4Z',pink?'#ff789c':gold,2.7)
    }
    g.restore()
  }
  if(!still&&pop>=0&&pop<.22)rays(mx,slot,200*z,1-pop/.22,beat===1);
  machine();
  if(idle){
    for(const d of [-1,1]){
      star(mx+d*152*z,slot+48*z,12+7*Math.cos(t*4+d));
      star(mx+d*128*z,slot-6*z,7+4*Math.sin(t*4-d))
    }
    g.save();g.shadowOffsetY=8;g.shadowBlur=9;g.shadowColor='#3c170e80';
    prop(pics.title,mid,tall?h*.275:173,tall?702:760,-.012+.009*Math.sin(2*t));g.restore()
  }

  // Launch from the slot. Solve for the desired apex with unequal takeoff/landing heights.
  // The mask opens only when the shoes have cleared the lip of the toaster.
  function flight(side){
    const f=span(launch,hit),k=span(hit,hit+.105);
    const first=slot+size*.51,last=foot-size*.5,apex=tall?h*.112+size*.5:220;
    const curve=(Math.sqrt(first-apex)+Math.sqrt(last-apex))**2;
    const y=mix(first,last,f)-curve*(f*(1-f)+k*(1-k)*(.105/(hit-launch))**2);
    const x=mix(mid,side===1?right:left,span(.13,1,f));
    return {x,lift:last-y,pose:f<.89?3:0,angle:side*.31*Math.sin(2*pi*f),mask:f<.46}
  }
  function puff(x,y,k,dir){
    if(still||k<=0||k>=1)return;
    g.save();g.globalAlpha=Math.min(1,(1-k)*2);
    for(let i=0;i<5;i++){
      const d=dir||(i%2?1:-1);
      const cx=x+d*(43+k*(81+i*16)),cy=y-9-k*(8+i*9);
      const r=(17-i*1.6)*Math.sin(pi*Math.sqrt(k));
      oval(cx,cy,r*1.24,r,'#fff7dc',2.4,'#8d582e')
    }
    g.restore()
  }
  function runner(a,pink=false){
    const {x,lift,angle,pose,mask}=a;
    const im=(pink?jam:tiles)[0][pose],dir=pink||a.turn?-1:1;
    const sole=[261,228,257,219][pose],k=unit(1-lift/410);
    if(!mask)oval(x,foot+1,(50+37*k)*scale,10*scale,'rgba(64,28,13,'+(.12+.31*k)+')');
    g.save();
    if(mask){
      g.beginPath();g.rect(0,0,w,slot-hopY);g.clip()
    }
    const half=(sole-4)*scale/2;
    g.translate(x,foot-lift-half);g.rotate(angle);g.scale(dir*scale,scale);
    g.drawImage(im,-im.width/2,half/scale-sole);
    g.restore()
  }
  function question(x,y,k){
    if(k<=0)return;
    g.save();g.translate(x,y);g.rotate(.21);g.scale(k,k);
    const mark='M-21 -22 C-20 -56 34 -52 23 -19 C19 -6 0 -9 0 9 M0 31 v1';
    for(const [stroke,s] of [[cream,32],[dark,24],[gold,14]])path(mark,null,s,stroke);
    g.restore()
  }
  function hearts(x,y,k){
    if(k<=0||k>=1)return;
    for(let i=0;i<3;i++){
      g.save();g.translate(x-42*i-k*30,y-(60+i*21)*k+i*19);
      g.rotate(-.33+i*.23);const s=(1-i*.23)*Math.sin(k*pi);
      g.scale(s,s);
      path('M0 21 C-43 -1 -15 -31 0 -13 C16 -32 42 0 0 21Z','#fc3967',4);
      oval(-10,-9,3,4,cream);
      g.restore()
    }
  }
  const butter={x:left,lift:0,pose:0,angle:0},echo={...butter,x:right};
  if(beat===0||beat===1){
    if(pop>=0&&!still){
      Object.assign(beat===0?butter:echo,flight(beat===0?-1:1));
      puff(beat===0?left:right,foot,span(hit,hit+.17))
    }
    if(beat===1&&u>=.58){
      const f=span(.58,.81);
      butter.pose=f===1?2:3;
      if(!still){
        butter.lift=hop(f)*(tall?132:89);butter.angle=-.2*hop(f);
        rays(butter.x,foot-butter.lift-size*.52,size*.79,hop(f),false);
        puff(left,foot,span(.81,.99))
      }
      question(left+size*.35,foot-size-butter.lift-45,still?1:ease(span(.68,.75)))
    }
  }
  if(beat===2){
    const p=still?Number(u>=.38):span(.38,.72),f=still?Number(u>=.52):span(.52,.83);
    echo.x=mix(right,mid+(tall?126:90),p)+(tall||still?0:track-241*p)*.42;
    echo.lift=(tall?153:101)*hop(p);echo.pose=p>0&&p<1?3:0;echo.angle=-.33*hop(p);
    butter.x=mix(left,mid-(tall?185:247),f)+(still||tall?0:track-241*f);
    butter.lift=(tall?113:80)*hop(f);butter.pose=f>0&&f<1?3:2;butter.angle=-.24*hop(f);
    question(left+size*.35,foot-size-45,1-ease(span(.02,.12)));
    puff(echo.x,foot,span(.72,.92));puff(butter.x,foot,span(.83,1))
  }
  if(beat===3){
    for(const a of [butter,echo]){
      const pink=a===echo,f=still?0:span(pink?.22:.11,pink?.97:.8);
      const start=mid+(pink?(tall?126:90):-(tall?185:247));
      a.x=mix(start,-225,f*(.56+.44*f));
      a.turn=pink||still||u>.075;
      const step=((f*5)%1);
      a.pose=!a.turn?2:step<.58?1:2;a.lift=still?0:hop(span(0,.58,step))*27;
      puff(start,foot,span(.01,.54,f),1);
      if(f>0&&f<1){
        g.save();g.translate(a.x+size*.47,foot-size/2);
        for(let i=0;i<4;i++){
          const len=42+f*129+20*Math.sin(t*36+i);
          path('M0 '+(i*30-42)+' l'+len+' 0',null,i%2?4:7,pink?'#ff7695':cream)
        }
        g.restore()
      }
    }
  }
  if(beat>0||beat===0&&pop>=0)runner(butter);
  if(beat>1||beat===1&&pop>=0)runner(echo,true);
  if(beat===2)hearts(echo.x-52,foot-size*1.1-echo.lift,still?.52:span(.09,.79));
  if(beat===3&&!still&&u>.8){
    const r=Math.hypot(w,h)*(1-ease(span(.8,1)));
    g.fillStyle=ink;g.beginPath();g.rect(0,0,w,h);
    g.moveTo(w*.23+r,foot-size*.5);g.arc(w*.23,foot-size*.5,r,0,2*pi);g.fill('evenodd')
  }
  g.restore()
}
