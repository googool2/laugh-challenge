import {createDetector, compare, overlay} from './face.js';
const $=id=>document.getElementById(id);
const fa=n=>String(n).replace(/[0-9]/g, c=>'۰۱۲۳۴۵۶۷۸۹'[+c]);
const SECONDS=5, PASS=70;
const titles=['مونالیزا','دختر با گوشوارهٔ مروارید','مردی با عمامهٔ قرمز','بانوی قاقم','شوالیهٔ خندان','خودنگارهٔ ون‌گوگ','دختر شیردوش','جوان با سبد میوه','بانوی طلایی','جیغ'];
const video=$('camera'),board=$('painting'),ctx=board.getContext('2d',{alpha:false});
let stage='home', index=0, practice=false, scores=[], gallery, sourceList, seq=0, running=0;
let stream, detector, ready, videoReady, clock, lost, lastTick, lastGood, lastVideo, stableStart, sampled, pausedAt;

const view=document.createElement('canvas'),vctx=view.getContext('2d',{alpha:false});
const slider=$('slider');
const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value};
function show(id) {
  stage=id;
  for(const s of document.querySelectorAll('.screen'))s.hidden=s.id!==id;
  $('demoBadge').hidden=!practice||!['play','reveal','finish'].includes(id);
  document.body.dataset.stage=id;
  $(id).scrollTop=0;window.scrollTo(0,0);
}
function stopMedia(){
  cancelAnimationFrame(running);
  if(stream)stream.getTracks().forEach(t=>t.stop());
  video.srcObject=null;stream=null;
  try {detector?.close()}catch{}
  detector=null;
}
function clearPrivate(){
  for(const c of [board,$('frozen'),$('lipYou'),view]) c.width=c.width;
  sampled=lastGood=null;
}
function home(){
  seq++;stopMedia();clearPrivate();scores=[];practice=false;show('home');
}
function failure(message){
  ++seq;stopMedia();clearPrivate();text('errorText',message);show('error');
}
async function loadArt(){
  const r=await fetch('./art/poses.json');
  if(!r.ok)throw Error('art');
  const data=await r.json();
  if(data.length!==10)throw Error('art');
  const a=await Promise.all(data.map(async (d,i)=>{
    const img=new Image();
    img.src='./art/'+String(i+1).padStart(2,'0')+'.webp';await img.decode();
    return {...d,img,title:titles[i]};
  }));
  gallery=a;
  sourceList=a.slice().sort((x,y)=>x.level-y.level);
}
function warmup(){
  if(!ready)ready=loadArt().catch(e=>{ready=null;throw e;});
  return ready;
}
function timeout(p,ms,reason) {
  let timer;
  return Promise.race([p,new Promise((_,no)=>timer=setTimeout(()=>no(Error(reason)),ms))]).finally(()=>clearTimeout(timer));
}
function errorFor(err){
  if(['PermissionDeniedError','NotAllowedError','SecurityError'].includes(err.name))return 'دوربین اجازهٔ دسترسی نداره. از تنظیمات این سایت اجازه بده یا تمرین بدون دوربین رو امتحان کن.';
  if(['NotFoundError','NotReadableError','AbortError','OverconstrainedError'].includes(err.name))return 'دوربین در دسترس نیست. اگه برنامهٔ دیگه‌ای ازش استفاده می‌کنه، ببندش و دوباره امتحان کن.';
  if(err.message==='art')return 'تصویرها کامل نرسیدن. اینترنت رو بررسی کن و دوباره امتحان کن.';
  return 'دوربین یا تشخیص لبخند آماده نشد. لینک رو مستقیم در سافاری یا کروم باز کن یا بدون دوربین تمرین کن.';
}
async function start(demo){
  const key=++seq;stopMedia();clearPrivate();
  practice=demo;index=0;scores=[];show('prepare');text('status',demo?'داریم تابلوها رو می‌چینیم…':'اجازهٔ دوربین رو بده تا شروع کنیم.');
  try{
    if(!demo){
      if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('camera');
      const cameraRequest=navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24}},audio:false});
      cameraRequest.then(s=>{if(key!==seq)s.getTracks().forEach(t=>t.stop())},()=>{});
      const s=await timeout(cameraRequest,45000,'camera');
      if(key!==seq){s.getTracks().forEach(t=>t.stop());return}
      stream=s;video.srcObject=s;video.muted=true;
      for(const track of s.getVideoTracks())track.addEventListener('ended',()=>{if(key===seq&&stream===s)failure('ارتباط با دوربین قطع شد. دوباره امتحان کن.')});
      text('status','داریم دوربین و تشخیص لبخند رو آماده می‌کنیم…');
      videoReady=video.play().catch(()=>{});
      const pending=createDetector('VIDEO');
      pending.then(d=>{if(key!==seq)d.close()},()=>{});
      const d=await timeout(pending,45000,'model');
      if(key!==seq){d.close();return}
      detector=d;
    }
    await timeout(warmup().catch(()=>{throw Error('art')}),30000,'art');
    if(key!==seq)return;
    round();
  }catch(e){if(key===seq)failure(errorFor(e))}
}
function drawClue(a){
  drawLips($('clue'),a.img,a.pose);
}
function drawLips(c,img,p) {
  const g=c.getContext('2d');
  c.width=432;c.height=180;
  const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  const z=Math.min(c.width/(p.w*iw*1.52),c.height/((p.h||p.w*.5)*ih*1.42));
  g.save();g.translate(c.width/2,c.height/2);g.rotate(-p.angle);g.scale(z,z);g.drawImage(img,-p.x*iw,-p.y*ih);g.restore();
}
function updateBar(left){
  text('timer',fa(Math.max(0,Math.ceil(left/1000))));
  $('timeBar').style.transform='scaleX('+Math.min(1,Math.max(0,left/(SECONDS*1000)))+')';
  $('play').classList.toggle('urgent',left<1750);
}
function background(a,covered=false){
  ctx.drawImage(a.img,0,0,board.width,board.height);
  if(!covered)return;
  const p=a.pose;
  ctx.save();ctx.translate(board.width*p.x,board.height*p.y);ctx.rotate(p.angle);
  const w=Math.min(board.width*.86,Math.max(board.width*.37,p.w*board.width*1.64)),h=Math.max(w*.36,(p.h||0)*board.height*1.45);
  ctx.fillStyle='#111d35';ctx.strokeStyle='#e7c786';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect?ctx.roundRect(-w/2,-h/2,w,h,Math.min(22,h*.21)):ctx.rect(-w/2,-h/2,w,h);ctx.fill();ctx.stroke();
  ctx.fillStyle='#f9ddad';
  for(let n=-1;n<=1;n++){ctx.beginPath();ctx.arc(n*w*.09,0,w*.016,0,Math.PI*2);ctx.fill()}
  ctx.restore();
}
function round(){
  cancelAnimationFrame(running);
  const a=gallery[index];
  show('play');$('practice').hidden=!practice;video.hidden=practice;video.parentElement.hidden=practice;
  if(!practice){stream.getVideoTracks().forEach(t=>t.enabled=true);video.play().catch(()=>{})}
  text('artName',a.title);text('roundNo',fa(index+1));
  text('prompt',practice?'با نوار، شبیه‌ترین لبخند رو پیدا کن.':'صورتت رو روبه‌روی دوربین بگیر.');
  slider.value=(index*47+17)%101;
  board.width=Math.min(a.img.naturalWidth,900);
  board.height=Math.round(board.width*a.img.naturalHeight/a.img.naturalWidth);

  lastGood=null;sampled=null;stableStart=0;lost=0;clock=0;lastTick=performance.now();lastVideo=-1;pausedAt=0;
  background(a,true);drawClue(a);updateBar(5000);
  running=requestAnimationFrame(tick);
}
let currentDemo=-1;
function renderDemo(a){
  const n=Math.max(0,Math.min(9,Math.round(Number(slider.value)*.09)));
  const src=sourceList[n];
  if(!lastGood||currentDemo!==n){
    currentDemo=n;
    background(a);
    overlay(ctx,src.img,src,{...a.pose,mirror:false});
    lastGood=src.metrics;
  }
}
function drawCamera(a,now){
  if(video.readyState<2||!video.videoWidth||video.paused)return false;
  if((sampled && now-sampled.t<65)||lastVideo===video.currentTime)return sampled && now-sampled.t<380 && sampled.ok;
  lastVideo=video.currentTime;
  const w=video.videoWidth,h=video.videoHeight;
  const scale=Math.min(1,640/Math.max(w,h));
  const vw=Math.round(w*scale),vh=Math.round(h*scale);
  if(view.width!==vw||view.height!==vh){view.width=vw;view.height=vh}
  vctx.drawImage(video,0,0,vw,vh);
  const d=detector.detect(view,now);
  const p=d?.pose;
  const ok=p&&p.w>=.063&&p.x-p.w*.7>0&&p.x+p.w*.7<1&&p.y>.10&&p.y<.92;
  sampled={t:now,ok};
  if(!ok)return false;
  background(a);
  overlay(ctx,view,d,a.pose);
  lastGood=d.mirroredMetrics;
  return true;
}
function tick(t){
  if(stage!=='play'||document.hidden)return;
  const a=gallery[index];
  const dt=Math.max(0,t-lastTick);lastTick=t;
  try{
    const ok=practice?(renderDemo(a),true):drawCamera(a,t);
    if(!ok){
      if(!lost)lost=t;
      stableStart=0;
      if(t-lost>240)background(a,true);
      if(t-lost>12500){failure('صورتت رو پیدا نکردیم. روبه‌روی نور قرار بگیر و کمی به دوربین نزدیک‌تر شو.');return}
      text('prompt',clock?'زمان متوقفه، صورتت رو برگردون توی کادر.':'صورتت رو وسط کادر بگیر.');
    }else{
      const wasLost=lost;lost=0;
      if(!stableStart)stableStart=t;
      if(practice||t-stableStart>=450){
        if(!wasLost)clock+=dt;
        if(!practice)text('prompt',clock>=3500?'همین‌طور نگه دار…':'لبخند نمونه رو بساز!');
      }else if(!practice)text('prompt','آماده‌ای؟');
      updateBar(SECONDS*1000-clock);
      if(clock>=SECONDS*1000&&lastGood){freeze(a);return}
    }
    running=requestAnimationFrame(tick);
  }catch(e){failure(errorFor(e))}
}
function freeze(a){
  stage='freeze';cancelAnimationFrame(running);
  const result=compare(lastGood,a.metrics),score=Math.min(100,Math.max(0,Math.round(result.score)));
  if(!Number.isFinite(score))throw Error('score');
  const f=$('frozen');f.width=board.width;f.height=board.height;
  f.getContext('2d').drawImage(board,0,0);
  drawLips($('lipYou'),f,a.pose);drawLips($('lipGoal'),a.img,a.pose);
  scores.push(score);
  $('target').src=a.img.src;$('target').alt=a.title;
  text('artTitle',a.title);text('score',fa(score));
  const pass=score>=PASS;
  $('reveal').classList.toggle('passed',pass);
  text('verdict',pass?'قبول شدی!':'این یکی قبول نشد');
  text('tip',score>94?'چه شباهتی!':result.hint||'به فرم لب‌ها دقت کن.');
  text('nextBtn',index===9?'نتیجهٔ نهایی':'تابلوی بعدی');
  if(index===9)stopMedia();
  else if(!practice){video.pause();stream.getVideoTracks().forEach(t=>t.enabled=false)}
  const key=seq;
  setTimeout(()=>{if(key===seq&&stage==='freeze')show('reveal')},360);
}
function finish(){
  stopMedia();clearPrivate();
  text('total',fa(Math.round(scores.reduce((x,y)=>x+y,0)/10)));
  text('passes',fa(scores.filter(n=>n>=PASS).length));
  const list=$('summary');list.replaceChildren();
  scores.forEach((s,i)=>{
    const item=document.createElement('div'),im=new Image(),b=document.createElement('b');
    item.className='result'+(s>=PASS?' ok':'');im.alt=gallery[i].title;im.src=gallery[i].img.src;b.textContent=fa(s);
    item.append(im,b);list.append(item);
  });
  show('finish');
}
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(action==='exit')home();
  if(action==='start'||action==='demo')start(action==='demo');
  if(action==='again'&&stage==='finish')start(practice);
  if(action==='next'&&stage==='reveal'){
    if(++index===10)finish();else round();
  }
});
document.addEventListener('visibilitychange',()=>{
  if(stage!=='play')return;
  cancelAnimationFrame(running);
  if(document.hidden){
    pausedAt=performance.now();
    if(stream)stream.getVideoTracks().forEach(t=>t.enabled=false);
    return;
  }
  if(stream)stream.getVideoTracks().forEach(t=>t.enabled=true);
  lastTick=performance.now();lost=0;stableStart=0;lastVideo=-1;
  if(!practice)video.play().catch(()=>{});
  running=requestAnimationFrame(tick);
});
window.addEventListener('pagehide',home);
show('home');warmup().catch(()=>{});
