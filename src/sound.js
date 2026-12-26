// Only unlock() touches an output device. Captions use the packed durations
// even if playback is blocked, a clip cannot decode or sound is turned off.
let ac,bus,voiceBus,cueBus,waking,beat=0,nextBeat=0,lastCoin=-Infinity;
let voiceSource,voiceSerial=0,fxSerial=0;
const voiceBuffers=new Map(),tones=new Set();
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
      bus=ac.createGain();bus.gain.value=.22;bus.connect(ac.destination);
      cueBus=ac.createGain();cueBus.gain.value=.35;cueBus.connect(ac.destination);
      voiceBus=ac.createGain();voiceBus.gain.value=.9;voiceBus.connect(ac.destination)
    }
    if(ac.state!=='running')waking=ac.resume().catch(()=>{});
  }catch{}
}
function duckTones(on){
  if(!bus)return;
  bus.gain.cancelScheduledValues(ac.currentTime);
  bus.gain.setTargetAtTime(on?.068:.22,ac.currentTime,on?.008:.06)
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
  stopVoice();fxSerial++;lastCoin=-Infinity;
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
    bus.gain.value=muted?0:.22;
    cueBus.gain.value=muted?0:.35;
    voiceBus.gain.value=muted?0:.9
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
function chord(notes,delay=.075){notes.forEach((f,i)=>note(f,.26,'triangle',.55,i*delay))}
function sound(kind,n=0){
  if(muted||!ac||document.hidden)return;
  if(ac.state!=='running'){
    const ticket=fxSerial,requested=performance.now();
    waking?.then(()=>{
      if(ticket===fxSerial&&ac.state==='running'&&performance.now()-requested<180)sound(kind,n)
    });
    return
  }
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
    // One attack per short run of pickups. Keep the two-note call for a wing.
    const gap=ac.currentTime-lastCoin;
    if(n===1&&(gap<.16||voiceSource))return;
    lastCoin=ac.currentTime;
    note(740+n*60,.085,'sine',.4);
    if(n>1||gap>.43)note(1190+n*85,.16,'sine',.34,.043);
  }
  if(kind==='jump')note(200,.16,'triangle',.36,0,540);
  if(kind==='pick')note(420+chosen*55,.135,'triangle',.44);
  if(kind==='portal')chord([440,659,880],.045);
  if(kind==='peel')note(750,.26,'triangle',.38,0,109);
  if(kind==='jet')note(170,.23,'triangle',.56,0,840);
  if(kind==='blade')note(156,.2,'square',.16,0,62);
  if(kind==='spring')note(120,.34,'square',.17,0,900);
  if(kind==='dash'||kind==='drop')note(670,.18,'triangle',.4,0,135);
  if(kind==='round')chord([392,523,659]);
  if(kind==='break')chord([784,587,392]);
  if(kind==='pad')chord([311,415]);
  // Keep the warning short. The simulation emits it only when the pan heats up.
  if(kind==='sizzle'){
    note(587,.18,'triangle',.32,0,745,bus,.043);
    note(880,.19,'triangle',.33,.12,1047,bus,.054);
    for(const [i,hz] of [1590,2190,1740,2570].entries())
      note(hz,.053,'sine',.105,i*.051,790);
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
  if(kind==='lost')chord([349,330,294,277,196,130],.13);
  if(kind==='won')chord([392,523,659,784,698,784,1046],.11);
}
function music(){
  if(replay||muted||!ac||ac.currentTime<nextBeat||race?.mode!=='run'||paused)return;
  const root=[130.81,164.81,174.61,146.83][Math.floor(beat/8)%4];
  const bass=[1,1.5,1.5,1];
  if(!voiceSource){
    if(beat%2===0)note(root*bass[(beat/2)%4],.25,'triangle',.25);
    else if(ac.currentTime-lastCoin>.24)for(const k of [2,2.5,3])note(root*k,.13,'sine',.052);
  }
  nextBeat=ac.currentTime+.226;beat++;
}
