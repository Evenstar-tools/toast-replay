// Run with node build.cjs. No dependencies, server or network required.
const fs=require('fs'),path=require('path');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
// Bundled atlas copies use lossless WebP. A freshly edited source PNG wins.
const art=Object.fromEntries(['bg','dusk','at1','at2','props','gear'].map(k=>{
  const src=path.join(__dirname,'assets',k+'.png');
  const packed=path.join(__dirname,'assets','packed',k+'.webp');
  const ready=fs.existsSync(packed)&&fs.statSync(packed).mtimeMs>=fs.statSync(src).mtimeMs;
  return [k,'data:image/'+(ready?'webp':'png')+';base64,'+fs.readFileSync(ready?packed:src).toString('base64')];
}));
// Durations are measured from the finished MP3s. Ship only timing and audio.
const cues=JSON.parse(read('assets/voices/cues.json'));
const voiceClips={};
const kitchenAudio=Object.fromEntries(['short-order.mp3','counter.wav'].map(file=>
  [file,fs.readFileSync(path.join(__dirname,'assets',file)).toString('base64')]));
for(const id of ['double','yesterday','run','jackpot','lose','win']){
  const seconds=cues[id]?.seconds;
  const bytes=fs.readFileSync(path.join(__dirname,'assets','voices',id+'.mp3'));
  if(!Number.isFinite(seconds)||seconds<=0||!bytes.length)throw Error('Invalid voice clip: '+id);
  voiceClips[id]={seconds,text:cues[id].text,mp3:bytes.toString('base64')};
}
const js=['kitchen','game','stakes','art','intro','sound','locale','app'].map(name=>read('src/'+name+'.js')).join('\n');
const englishTitle='data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets','title-en.webp')).toString('base64');
const page=read('src/shell.html').replace('/*STYLE*/',()=>read('src/game.css')).replace('/*BUNDLE*/',()=>
  'const files='+JSON.stringify(art)+';\nconst voiceClips='+JSON.stringify(voiceClips)+';\n'+
  'const kitchenAudio='+JSON.stringify(kitchenAudio)+';\n'+
  'const en=new URLSearchParams(location.search).get("lang")==="en";\n'+
  'if(en)files.englishTitle='+JSON.stringify(englishTitle)+';\n'+js);
fs.writeFileSync(path.join(__dirname,'别碰昨天的我.html'),page,'utf8');
fs.mkdirSync(path.join(__dirname,'docs'),{recursive:true});
fs.writeFileSync(path.join(__dirname,'docs','index.html'),page,'utf8');
