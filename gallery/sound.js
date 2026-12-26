const toggle=document.getElementById('soundToggle');
let context,master,enabled=true,active=false,screen='home',track=null,storyClock=0,lastCount=5;
const cache=new Map();
export function soundOn(){return enabled}
async function load(key){
  if(!cache.has(key)){
    const file=key==='story'?'story.aac':'gallery.mp3';
    const result=fetch(new URL('./sound/'+file,import.meta.url)).then(r=>{
      if(!r.ok)throw Error('audio');
      return r.arrayBuffer();
    }).then(b=>context.decodeAudioData(b));
    cache.set(key,result);
    result.catch(()=>cache.delete(key));
  }
  return cache.get(key);
}
function stop(){
  if(!track)return;
  const old=track;track=null;
  if(!old.node)return;
  const now=context.currentTime;
  old.level.gain.cancelScheduledValues(now);
  old.level.gain.setTargetAtTime(.0001,now,.018);
  try{old.node.stop(now+.12)}catch{}
}
async function play(key){
  if(!active||!enabled||document.hidden||track?.key===key)return;
  stop();
  const ticket={key};track=ticket;
  try{
    const audio=await load(key);
    if(track!==ticket||document.hidden)return;
    const node=context.createBufferSource(), level=context.createGain();
    ticket.node=node;ticket.level=level;node.buffer=audio;
    node.loop=key==='bg';node.connect(level).connect(master);
    level.gain.value=key==='bg'?.40:.92;
    const offset=key==='story'?(performance.now()-storyClock)/1000:0;
    if(offset>=audio.duration){stop();return}
    node.start(0,Math.max(0,offset));
  }catch{if(track===ticket)track=null}
}
function sync(){
  if(!enabled||document.hidden||!active||screen==='error'){stop();return}
  if(screen==='story'){
    if(storyClock&&performance.now()-storyClock<7600)play('story');else stop();
  }else if(screen!=='home'||track?.key==='bg')play('bg');else stop();
}
export function audioScreen(name){
  screen=name;
  if(name==='play')lastCount=5;
  if(name==='story'){stop();storyClock=0;if(active&&enabled)load('story').catch(()=>{});return}
  if(name==='home'){stop();return}
  sync();
}
export function storyBeat(){storyClock=performance.now();stop();sync()}
export function stopBeat(){storyClock=0;if(track?.key==='story')stop()}
function unlock(){
  if(!enabled)return;
  try{
    if(!context){
      context=new (window.AudioContext||window.webkitAudioContext)();
      master=context.createGain();master.gain.value=.8;master.connect(context.destination);
    }
    active=true;
    if(context.state!=='running')context.resume().catch(()=>{});
  }catch{active=false}
}
// Very short percussive UI transients only. No microphone or system volume changes.
function tap(from,to,ms,amplitude,delay=0,kind='sine'){
  if(!enabled||!active||document.hidden)return;
  const o=context.createOscillator(),v=context.createGain();
  const t=context.currentTime+delay,d=ms/1000;
  o.type=kind;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+d);
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(amplitude,t+.004);
  v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v).connect(master);
  o.start(t);o.stop(t+d+.005);
}
export function countCue(s){
  if(s<lastCount&&s>0&&s<=3)tap(750+(3-s)*160,480,88,.13);
  lastCount=s;
}
export function shutter(){
  tap(1450,180,52,.20,0,'triangle');tap(960,110,60,.14,.064,'triangle');
}
export function revealCue(pass){
  if(pass){tap(560,1300,225,.12);tap(1590,1470,285,.062,.105)}
  else tap(530,325,163,.077);
}
document.addEventListener('click',e=>{
  if(e.target.closest('#soundToggle')){
    enabled=!enabled;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.title=enabled?'قطع صدا':'پخش صدا';
    toggle.setAttribute('aria-label',toggle.title);
    if(enabled)unlock();
    if(master)master.gain.setTargetAtTime(enabled?.8:0,context.currentTime,.01);
    if(enabled&&screen==='home')play('bg');else sync();
    document.dispatchEvent(new Event('gallery:sound'));
    return;
  }
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(!action)return;
  unlock();
  if(['start','opt-in','opt-out','next','again','demo','card'].includes(action))tap(590,280,85,.087);
  if(action==='next'&&document.getElementById('roundNo').textContent==='۹'&&active&&enabled)load('story').catch(()=>{});
},true);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stop();context?.suspend().catch(()=>{})}
  else if(active&&enabled){context.resume().catch(()=>{});sync()}
});
window.addEventListener('pagehide',stop);
