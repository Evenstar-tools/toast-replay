// Only unlock() touches an output device. Captions use the packed durations
// even if playback is blocked, a clip cannot decode or sound is turned off.
let ac,bus,voiceBus,cueBus,bandBus,waking,band,bandTake=-1,lastCoin=-Infinity;
const records={},lastEcho=new Map();
const foley={wood:[0,.35],cup:[.35,.25],pop:[.6,.68],fry:[1.28,.86],lid:[2.14,.82]};
let voiceSource,voiceSerial=0,fxSerial=0;
const voiceBuffers=new Map(),tones=new Set();
function loadKitchen(context){
  for(const [file,data] of Object.entries(kitchenAudio)){
    if(file in records)continue;
    records[file]=null;
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    context.decodeAudioData(bytes.buffer,buffer=>{records[file]=buffer},()=>{delete records[file]})
  }
}
function voiceDuration(id){return voiceClips[id]?.seconds||0}
function decodeVoice(id,context){
  if(voiceBuffers.has(id))return voiceBuffers.get(id);
  const result=Promise.resolve().then(()=>{
    const bytes=Uint8Array.from(atob(voiceClips[id].mp3),c=>c.charCodeAt(0));
    return context.decodeAudioData(bytes.buffer)
  }).catch(()=>{voiceBuffers.delete(id);return null});
  voiceBuffers.set(id,result);
  return result
}
async function prepareVoices(){
  try{
    const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    if(!Offline||voiceBuffers.size===Object.keys(voiceClips).length)return;
    const offline=new Offline(1,1,48000);
    loadKitchen(offline);
    await Promise.all(Object.keys(voiceClips).map(id=>decodeVoice(id,offline)))
  }catch{} // Fall back to on-demand decoding after the user's first gesture.
}
function unlock(){
  if(muted||document.hidden)return;
  try{
    if(!ac){
      const Output=window.AudioContext||window.webkitAudioContext;
      if(!Output)return;
      ac=new Output();
      bus=ac.createGain();bus.gain.value=.31;bus.connect(ac.destination);
      bandBus=ac.createGain();bandBus.gain.value=.57;bandBus.connect(ac.destination);
      cueBus=ac.createGain();cueBus.gain.value=.35;cueBus.connect(ac.destination);
      voiceBus=ac.createGain();voiceBus.gain.value=.62;voiceBus.connect(ac.destination);
      loadKitchen(ac)
    }
    if(ac.state!=='running')waking=ac.resume().catch(()=>{});
  }catch{}
}
function duckTones(on){
  if(!bus)return;
  bus.gain.cancelScheduledValues(ac.currentTime);
  bus.gain.setTargetAtTime(on?.11:.31,ac.currentTime,on?.008:.06);
  bandBus.gain.cancelScheduledValues(ac.currentTime);
  bandBus.gain.setTargetAtTime(on?.19:.57,ac.currentTime,on?.018:.13)
}
function stopVoice(){
  voiceSerial++;
  if(!voiceSource)return;
  voiceSource.onended=null;voiceSource.stop();voiceSource.disconnect();
  voiceSource=null;duckTones(false)
}
async function speak(id,offset=0){
  stopVoice();
  if(muted||!ac||document.hidden||!Number.isFinite(offset)||offset>=voiceDuration(id))return;
  const ticket=voiceSerial,requested=performance.now();
  try{
    const [buffer]=await Promise.all([decodeVoice(id,ac),ac.state==='running'?null:waking]);
    const late=(performance.now()-requested)/1000;
    if(ticket!==voiceSerial||!buffer||muted||document.hidden||ac.state!=='running'||late>.35)return;
    const from=Math.max(0,offset)+(late>.05?late:0);
    if(from>=buffer.duration)return;
    const line=ac.createBufferSource();
    line.buffer=buffer;line.connect(voiceBus);
    line.onended=()=>{
      line.disconnect();
      if(line===voiceSource){voiceSource=null;duckTones(false)}
    };
    line.start(0,from);voiceSource=line;duckTones(true)
  }catch{} // Audio failure must never interrupt the scene or game loop.
}
function stopSounds(){
  stopVoice();stopBand();fxSerial++;lastCoin=-Infinity;lastEcho.clear();
  // Include delayed notes from chords and wind-ups, even before they start.
  for(const tone of tones){tone.onended=null;tone.stop();tone.disconnect()}
  tones.clear()
}
function setMuted(value){
  if(muted===!!value)return;
  muted=!!value;
  if(muted)stopSounds();else unlock();
  if(bus){
    bus.gain.cancelScheduledValues(ac.currentTime);
    bus.gain.value=muted?0:.31;
    bandBus.gain.cancelScheduledValues(ac.currentTime);
    bandBus.gain.value=muted?0:.57;
    cueBus.gain.value=muted?0:.35;
    voiceBus.gain.value=muted?0:.62
  }
}
function note(hz,d=.1,type='triangle',peak=.38,delay=0,end=0,output=bus,hold=0){
  if(muted||!ac||!bus||document.hidden||ac.state!=='running')return;
  const t=ac.currentTime+delay,o=ac.createOscillator(),v=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(hz,t);
  if(end)o.frequency.exponentialRampToValueAtTime(end,t+(hold?hold+.015:d));
  v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(peak,t+.008);
  if(hold)v.gain.linearRampToValueAtTime(peak*.67,t+hold);
  v.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(v);v.connect(output);
  tones.add(o);o.onended=()=>{tones.delete(o);o.disconnect();v.disconnect()};
  o.start(t);o.stop(t+d+.015)
}
// Keep the short opening gestures audible while dialogue ducks the game mix.
function cueNote(hz,d,type,peak,delay=0,end=0,hold=0){
  note(hz,d,type,peak,delay,end,cueBus,hold)
}
function chord(notes,delay=.075,to=bus){notes.forEach((f,i)=>note(f,.26,'triangle',.38,i*delay,0,to))}
function kitchenHit(name,output,amount,rate=1,delay=0){
  const buffer=records['counter.wav'];
  if(!buffer)return;
  const [at,duration]=foley[name];
  const sample=ac.createBufferSource(),gain=ac.createGain();
  sample.buffer=buffer;sample.playbackRate.value=rate;gain.gain.value=amount;
  sample.connect(gain);gain.connect(output);
  tones.add(sample);sample.onended=()=>{tones.delete(sample);sample.disconnect();gain.disconnect()};
  sample.start(ac.currentTime+delay,at,duration)
}
function sound(kind,n=0,x,echo=false){
  if(muted||!ac||document.hidden)return;
  if(ac.state!=='running'){
    const ticket=fxSerial,requested=performance.now();
    waking?.then(()=>{
      if(ticket===fxSerial&&ac.state==='running'&&performance.now()-requested<180)sound(kind,n,x,echo)
    });
    return
  }
  // Keep the player's attack clear when several past runs trip the same device.
  if(echo){
    if(ac.currentTime-(lastEcho.get(kind)??-Infinity)<.15)return;
    lastEcho.set(kind,ac.currentTime)
  }
  let output=bus;
  if(kind!=='round'&&Number.isFinite(x)&&ac.createStereoPanner){
    const p=ac.createStereoPanner();
    p.pan.value=clamp(x/W-.5,-.48,.48);p.connect(bus);output=p
  }
  if(echo){
    const low=ac.createBiquadFilter();
    low.frequency.value=1450;low.Q.value=-2;low.connect(output);
    const g=ac.createGain();g.gain.value=.48;g.connect(low);output=g
  }
  const hit=(id,amount,rate,delay)=>kitchenHit(id,output,amount,rate,delay);
  const tone=(hz,d,peak,end=0,delay=0)=>note(hz,d,'triangle',peak,delay,end,output);
  if(kind==='service'){
    // A soft strike and two slightly detuned partials of the counter bell.
    cueNote(380,.06,'triangle',.16,0,222);
    cueNote(1046,.72,'sine',.31,.006,0,.046);
    cueNote(1052,.44,'sine',.12,.006,0,.04);
    cueNote(2198,.23,'sine',.07,.008)
  }
  if(kind==='wind'){
    for(let i=0;i<5;i++){
      const t=i*.11-i*i*.006;
      cueNote(146+i*42,.095,'triangle',.43,t,228+i*54,.027);
      cueNote(655+i*82,.048,'square',.05,t+.025,418)
    }
  }
  if(kind==='pop'||kind==='popPink'){
    // Two spring flicks a fifth apart, each with a falling rebound and tail.
    const k=kind==='popPink'?1.5:1;
    cueNote(130*k,.095,'sine',.25,0,260*k,.024);
    cueNote(234*k,.15,'triangle',.37,.014,826*k,.073);
    cueNote(826*k,.17,'sine',.31,.105,440*k,.062);
    cueNote(440*k,.22,'sine',.18,.19,587*k,.045)
  }
  if(kind==='chase'){
    cueNote(146,.32,'triangle',.37,0,980,.163);
    [392,523,784,1046].forEach((hz,i)=>cueNote(hz,.14,'triangle',.21,.045+i*.052,hz*1.26,.03))
  }
  if(kind==='coin'){
    const gap=ac.currentTime-lastCoin;
    if(n===1&&(gap<.125||voiceSource))return;
    lastCoin=ac.currentTime;
    const degree=n===5?4:Math.min(3,Math.floor((race?.streak||0)/2));
    const pitch=[659,784,880,1046,1318][degree];
    hit('cup',n===5?.42:.24,.72+degree*.066);
    note(pitch,.132,'sine',.29,0,0,output);
    if(n===5)note(1568,.3,'sine',.32,.082,0,output)
  }
  if(kind==='jump')tone(173,.18,.28,454);
  if(kind==='land')hit('wood',.17,.74);
  if(kind==='pick')hit('wood',.33,.84+chosen*.045);
  if(kind==='portal')chord([440,659,880],.045,output);
  if(kind==='peel')tone(742,.26,.33,109);
  if(kind==='jet'){hit('pop',.77);tone(118,.23,.29,443)}
  if(kind==='blade'){hit('cup',.72,.61);tone(236,.22,.32,68)}
  if(kind==='spring'){
    hit('wood',.61,.82);hit('lid',.39,1.54,.038);
    tone(118,.28,.43,717)
  }
  if(kind==='dash'||kind==='drop')tone(670,.18,.31,135);
  if(kind==='round')hit('wood',.34,1.21);
  if(kind==='break'){hit('cup',.4,1.28);chord([784,523])}
  if(kind==='pad')hit('wood',.51,.89);
  if(kind==='sizzle'){
    hit('fry',.8,.89);
    tone(330,.16,.29,428,.038);tone(440,.18,.33,620,.262)
  }
  if(kind==='burn'){
    note(440,.29,'triangle',.42,0,72,bus,.094);
    note(198,.19,'triangle',.29,.085,51);
  }
  if(kind==='shield'){
    note(317,.18,'triangle',.43,0,93);
    [1047,1568,1319].forEach((hz,i)=>note(hz,.18,'sine',.24,.016+i*.037,hz*.74));
  }
  if(kind==='flap'){
    note(219,.135,'triangle',.37,0,540,bus,.042);
    note(322,.16,'sine',.33,.087,743,bus,.05);
  }
  if(kind==='bounce'){
    note(112,.19,'triangle',.46,0,930,bus,.095);
    note(795,.11,'sine',.24,.11,530);
  }
  if(kind==='slam'){
    note(196,.29,'triangle',.58,0,47,bus,.064);
    note(353,.073,'triangle',.38,0,112);
  }
  if(kind==='rewind'){
    [1175,880,659,494].forEach((hz,i)=>note(hz,.099,'triangle',.285,i*.059,hz*.68,bus,.035));
    note(294,.2,'sine',.27,.22,588);
  }
  if(kind==='vacuum'){
    note(147,.24,'sine',.4,0,784,bus,.161);
    note(295,.15,'triangle',.23,.072,1150,bus,.095);
  }
  if(kind==='refresh'){
    note(659,.11,'sine',.34,0,988);note(1318,.19,'sine',.29,.054);
  }
  if(kind==='graze')note(1550,.12,'sine',.23,0,590,bus,.04);
  if(kind==='smash')note(725,.13,'triangle',.18,0,240,bus,.037);
  if(kind==='streak'&&!voiceSource){
    const root=n>=3?659:523;
    [1,1.5].forEach((ratio,i)=>note(root*ratio,.17,'triangle',.23,.06+i*.071));
  }
  if(kind==='lost'){
    if(race.reason==='echo')hit('lid',.72,.87);
    chord([392,330,196,130],.108)
  }
  if(kind==='won')chord([392,523,659,784,698,784,1046],.11);
}
function stopBand(){
  if(!band)return;
  band.fade.gain.setTargetAtTime(0,ac.currentTime,.006);
  band.source.stop(ac.currentTime+.04);band=null
}
function music(){
  const score=records['short-order.mp3'];
  if(band||!score||replay||muted||!ac||ac.state!=='running'||race?.mode!=='run'||paused)return;
  // Six eight-second phrases. Rejoin the current bar on resume or unmute.
  const age=race.t/HZ,phrase=race.round-1;
  if(age>7.85)return;
  const index=phrase<3?(phrase+bandTake)%3:phrase;
  const source=ac.createBufferSource(),fade=ac.createGain();
  source.buffer=score;source.connect(fade);fade.connect(bandBus);
  fade.gain.value=0;fade.gain.setTargetAtTime(1,ac.currentTime,age>.08?.012:.002);
  source.onended=()=>{source.disconnect();fade.disconnect()};
  source.start(0,8*index+age,8-age);band={source,fade}
}
