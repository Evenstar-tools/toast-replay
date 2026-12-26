// Localize the UI before the menu or the first frame of the intro is drawn.
// Character physics, replays and saved records use numeric IDs in both languages.
if(en){
  document.documentElement.lang='en';
  document.title='Toast Replay · Breakfast Breakout';
  const description='Survive six rounds in a runaway kitchen. Chase coins, set traps and dodge the echoes of your own moves.';
  document.querySelector('meta[name="description"]').content=description;
  document.querySelector('meta[property="og:description"]').content=description;
  document.querySelector('meta[property="og:title"]').content='Toast Replay';
  document.querySelector('meta[property="og:image"]').content='https://evenstar-tools.github.io/toast-replay/cover-en.png';
  document.querySelector('meta[property="og:url"]').content='https://evenstar-tools.github.io/toast-replay/?lang=en';
  const language=$('language');
  language.lang='zh-CN';language.textContent='中文';language.href='?lang=zh';
  language.setAttribute('aria-label','Switch to Chinese');
  for(const [id,text] of Object.entries({
    boot:'Warming up the kitchen…',skip:'End replay',curtain:'Start!',start:'Run!',
    mission:'Stay alive! Grab more coins!',hotkeys:'← → Pick a runner  ·  Space to run'
  }))$(id).textContent=text;
  $('skipIntro').firstChild.nodeValue='Skip';
  $('record').querySelector('span').textContent='Best';
  for(const [id,label] of Object.entries({
    stage:'Toast Replay',scene:'Kitchen course',audio:'Mute sound',skipIntro:'Skip intro',
    help:'How to play',pause:'Pause',intro:'Intro',menu:'Choose a runner',logo:'Toast Replay',
    roster:'Runners',levels:'Difficulty',hud:'Run progress',touch:'Movement controls',
    left:'Move left',right:'Move right',up:'Jump'
  }))$(id).setAttribute('aria-label',label);
  const runners=[
    ['Butter Toast','Butter Shield','Block one hit per run and knock nearby echoes away.'],
    ['Overtime Pigeon','Paid Glide','Hold Jump to glide. Tap again in midair to blow echoes away.'],
    ['Pot Lid Frog','Double Jump','Jump again in midair, or bounce off an echo.'],
    ['Paper Bag Kid','Ground Pound','Jump again to dive through a shelf. Knock echoes away for coins.'],
    ['Alarm Clock','Rewind','Jump again in midair to rewind one second. Once per round.'],
    ['Sunny Side','Coin Magnet','Hold Jump to charge. Release at full charge to pull in nearby coins.'],
    ['Slick Weasel','Phase Dash','Double-tap a direction or jump again to dash. Dash through an echo to reset.']
  ];
  runners.forEach(([name,skill,tip],i)=>Object.assign(HEROES[i],{name,skill,tip}));
  Object.assign(GEAR,{
    spring:['Toaster','Bounces you up'],peel:['Banana peel','Makes you slip'],
    jet:['Soda jet','Pushes sideways'],blade:['Spinning cleaver','Dodge the blade'],
    portal:['Portals','Travel either way']
  });
}
const enTiers=[
  {name:'Easy',platform:'Wide',perk:'Block one hit per round'},
  {name:'Normal',platform:'Medium',perk:'Adds soda jets'},
  {name:'Hard',platform:'Narrow',perk:'Cleavers and portals'}
];
function englishRules(mode,legacy){
  const place=usePads()?'Tap a circle':'Click a circle or press its number';
  return '<div class="rules"><p><b>Survive 6 rounds.</b> Each lasts 8 seconds.</p>'+
    '<p>'+controlTip()+'</p>'+
    '<p><b>Grab coins.</b> Flying coins are worth 5. Chain 4 for 2× or 8 for 3×.</p>'+
    '<p><b>Dodge your echoes.</b> Pink copies repeat your moves. A near miss earns 3 coins.</p>'+
    '<p><b>Keep moving.</b> Jump when the floor heats up!</p>'+
    '<p><b>Set traps.</b> '+place+' within '+BREAK/HZ+' seconds. Echoes trigger traps too.</p></div>'+
    '<p class="note">'+mode.name+' · Up to '+mode.echoes+' echoes · '+mode.perk+(level===2?' · Auto-place on timeout':'')+'</p>'+
    '<p class="note">'+(legacy?'Previous best: '+legacy+' coins · ':'')+(usePads()?'Tap the top right to pause':'Esc / P to pause · M to mute')+'</p>'
}
function englishResult(win,announce,id){
  const title=win?'You made it out!':race.reason==='burn'?'You’re toast!':
    race.reason==='blade'?'Chopped!':'Hit by your round '+race.fatalSource+' echo!';
  const coins=n=>n+(n===1?' coin':' coins');
  const words=(announce&&id?'<p class="quote">“'+lines[id]+'”</p>':'')+
    '<strong>'+coins(race.collected)+'</strong><p>'+tiers[race.level].name+' · '+race.hero.name+' · Round '+race.round+'/'+ROUNDS+'</p>'+
    (win?'<p class="note">'+(personal?'New personal best!':'Best clear: '+coins(best[race.level]))+'</p>':'');
  dialog(title,words,win?[['Menu',home],['Run again',restart,true]]:[
    ['Menu',home],['Replay',beginReplay],['New map',newMap],['Retry map',restart,true]
  ]);
}
