import {createDetector, compare, overlay, clearOverlay} from './face.js?v=gallery3';
import {showStory,clearStory,storyAction,stopPreview} from './story.js?v=gallery3';
import {audioScreen,countCue,shutter,revealCue} from './sound.js?v=gallery3';
const $=id=>document.getElementById(id);
const fa=n=>String(n).replace(/[0-9]/g, c=>'۰۱۲۳۴۵۶۷۸۹'[+c]);
const SECONDS=5, PASS=70;
const titles=['مونالیزا','دختر با گوشوارهٔ مروارید','مردی با عمامهٔ قرمز','بانوی قاقم','شوالیهٔ خندان','خودنگارهٔ ون‌گوگ','دختر شیردوش','جوان با سبد میوه','بانوی طلایی','جیغ','مرد آبی‌پوش','مرد رنسانس','بانوی بادبزن‌به‌دست','بانوی کلاه‌قرمز','بانوی سالخورده','دختر تاب‌سوار'];
const video=$('camera'),board=$('painting'),ctx=board.getContext('2d',{alpha:false});
let stage='home', index=0, practice=false, scores=[], gallery, sourceList, seq=0, running=0;
let stream, detector, ready, videoReady, clock, lost, lastTick, lastGood, lastVideo, stableStart, sampled, pausedAt;

const view=document.createElement('canvas'),vctx=view.getContext('2d',{alpha:false});
const slider=$('slider');
const sharp=document.createElement('canvas'), high=sharp.getContext('2d',{alpha:false});
let shots=[], withPhotos=false, frameCrop=null, sharpReady=false, previewOnly=false;
function discardShots(){
  clearStory();
  for(const image of shots)image.width=0;
  shots=[];withPhotos=false;previewOnly=false;
  $('backStory').hidden=true;
}
function captureRound(){
  if(!withPhotos&&!practice)return;
  const shot=document.createElement('canvas');shot.width=540;shot.height=720;
  const g=shot.getContext('2d',{alpha:false});
  if(practice) g.drawImage(board,0,0,540,720);
  else{
    const src=sharpReady?sharp:view, f=frameCrop;
    const k=src.width/view.width,w=Math.min(src.width,src.height*.75,f.span*k),h=w/0.75;
    const x=Math.min(src.width-w,Math.max(0,f.x*k-w*.5));
    const y=Math.min(src.height-h,Math.max(0,f.eyeY*k-h*.40));
    g.translate(540,0);g.scale(-1,1);
    g.drawImage(src,x,y,w,h,0,0,540,720);
  }
  shots.push(shot);
}
function visitStory(){
  if(shots.length!==10)return;
  show('story');
  showStory({shots,scores,gallery,best:scores.indexOf(Math.max(...scores)),demo:practice,sample:previewOnly,logo:document.querySelector('#home .brand img')},previewOnly);
}
function choose(){
  seq++;stopMedia();clearPrivate();discardShots();practice=false;show('choice');
}
const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value};
function show(id) {
  stage=id;audioScreen(id);
  for(const s of document.querySelectorAll('.screen'))s.hidden=s.id!==id;
  $('demoBadge').hidden=!practice||!['play','reveal','finish'].includes(id);
  document.body.dataset.stage=id;audioScreen(id);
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
  clearOverlay(ctx);
  for(const c of [board,$('frozen'),$('lipYou'),view,sharp]) c.width=c.width;
  sampled=lastGood=frameCrop=null;sharpReady=false;
}
function home(){
  seq++;stopMedia();clearPrivate();discardShots();scores=[];practice=false;show('home');
}
function failure(message){
  ++seq;stopMedia();clearPrivate();discardShots();text('errorText',message);show('error');
}
async function loadArt(){
  const r=await fetch('./art/pool.json?v=gallery3');
  if(!r.ok)throw Error('art');
  const data=await r.json();
  if(data.length!==titles.length||data.some(d=>!d?.pose||!d.metrics))throw Error('art');
  return data.map((d,i)=>({...d,id:i,title:titles[i]}));
}
function shuffled(list){
  const copy=list.slice();
  for(let n=copy.length-1;n>0;n--){
    const k=Math.floor(Math.random()*(n+1));
    [copy[n],copy[k]]=[copy[k],copy[n]];
  }
  return copy;
}
async function deal(key){
  const pool=await warmup();
  if(key!==seq)return;
  const previous=new Set(gallery?.map(a=>a.id));
  const fresh=shuffled(pool.filter(a=>!previous.has(a.id)));
  const other=shuffled(pool.filter(a=>previous.has(a.id)));
  const pick=shuffled([...fresh,...other].slice(0,10));
  const loaded=await Promise.all(pick.map(async a=>{
    const img=new Image();
    img.src='./art/'+String(a.id+1).padStart(2,'0')+'.webp';
    await img.decode();return {...a,img};
  }));
  if(key!==seq)return;
  gallery=loaded;
  sourceList=loaded.slice().sort((x,y)=>x.level-y.level);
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
async function start(demo,allow=false){
  const key=++seq;stopMedia();clearPrivate();discardShots();withPhotos=allow&&!demo;
  practice=demo;index=0;scores=[];show('prepare');text('status',demo?'داریم ۱۰ تا تابلو انتخاب می‌کنیم…':'برای شروع، اجازهٔ دوربین رو بده.');
  try{
    if(!demo){
      if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('camera');
      const cameraRequest=navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:withPhotos?1280:640},height:{ideal:withPhotos?960:480},frameRate:{ideal:24}},audio:false});
      cameraRequest.then(s=>{if(key!==seq)s.getTracks().forEach(t=>t.stop())},()=>{});
      const s=await timeout(cameraRequest,45000,'camera');
      if(key!==seq){s.getTracks().forEach(t=>t.stop());return}
      stream=s;video.srcObject=s;video.muted=true;
      for(const track of s.getVideoTracks())track.addEventListener('ended',()=>{if(key===seq&&stream===s)failure('ارتباط با دوربین قطع شد. دوباره امتحان کن.')});
      text('status','دوربین روشن شد. یه لحظه صبر کن…');
      videoReady=video.play().catch(()=>{});
      const pending=createDetector('VIDEO');
      pending.then(d=>{if(key!==seq)d.close()},()=>{});
      const d=await timeout(pending,45000,'model');
      if(key!==seq){d.close();return}
      detector=d;
    }
    await timeout(deal(key).catch(()=>{throw Error('art')}),30000,'art');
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
  const remaining=Math.max(0,Math.ceil(left/1000));
  countCue(remaining);
  text('timer',fa(remaining));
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
  text('prompt',practice?'نوار رو بکش تا لبخندها شبیه هم بشن.':'روبه‌روی دوربین وایسا.');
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
  sharpReady=withPhotos&&clock>3500;
  if(sharpReady){
    if(sharp.width!==w||sharp.height!==h){sharp.width=w;sharp.height=h}
    high.drawImage(video,0,0,w,h);
  }
  vctx.drawImage(sharpReady?sharp:video,0,0,vw,vh);
  const d=detector.detect(view,now);
  const p=d?.pose;
  const ok=p&&p.w>=.063&&p.x-p.w*.7>0&&p.x+p.w*.7<1&&p.y>.10&&p.y<.92;
  sampled={t:now,ok};
  if(!ok)return false;
  background(a);
  overlay(ctx,view,d,a.pose);
  lastGood=d.mirroredMetrics;
  if(withPhotos)frameCrop=d.crop;
  return true;
}
const clues=['بیا جلو ببینمت!','یه کم سرت رو بیار وسط کادر.','لبخندت کجا رفت؟','یه کم بیا سمت نور.','دوربین رو هم‌قد چشمات بگیر.'];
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
      if(t-lost>30000){failure('هنوز نمی‌بینمت. بیا رو به نور و یه بار دیگه امتحان کن.');return}
      if(t-lost>260){
        const i=Math.floor((t-lost)/2350);
        const line=clock&&i===0?'صبر می‌کنم، برگرد توی کادر!':clues[(index+i)%clues.length];
        text('prompt',line);
        $('play').classList.add('seeking');
      }
    }else{
      const wasLost=lost;lost=0;$('play').classList.remove('seeking');
      if(!stableStart)stableStart=t;
      if(practice||t-stableStart>=450){
        if(!wasLost)clock+=dt;
        if(!practice)text('prompt',clock>=3500?'همین‌جوری بمون!':'مثل تابلو بخند!');
      }else if(!practice)text('prompt','آماده‌ای؟');
      updateBar(SECONDS*1000-clock);
      if(clock>=SECONDS*1000&&lastGood){freeze(a);return}
    }
    running=requestAnimationFrame(tick);
  }catch(e){failure(errorFor(e))}
}
function freeze(a){
  shutter();stage='freeze';cancelAnimationFrame(running);
  const result=compare(lastGood,a.metrics),score=Math.min(100,Math.max(0,Math.round(result.score)));
  if(!Number.isFinite(score))throw Error('score');
  const f=$('frozen');f.width=board.width;f.height=board.height;
  f.getContext('2d').drawImage(board,0,0);
  drawLips($('lipYou'),f,a.pose);drawLips($('lipGoal'),a.img,a.pose);
  captureRound();
  scores.push(score);
  if(withPhotos){sharp.width=0;view.width=0;frameCrop=null;sharpReady=false}
  $('target').src=a.img.src;$('target').alt=a.title;
  text('artTitle',a.title);text('score',fa(score));
  const pass=score>=PASS;
  $('reveal').classList.toggle('passed',pass);
  text('verdict',score>=90?'مو نمی‌زنه!':pass?'قبول شدی!':score>=60?'یه کم مونده بود!':'این یکی سخت بود!');
  text('tip',score>=90?'انگار مدل نقاش خودت بودی!':result.hint||'یه بار دیگه امتحان کن.');
  text('nextBtn',index===9?(withPhotos?'کلیپم رو ببینم':'نتیجهٔ نهایی'):'تابلوی بعدی');
  if(index===9)stopMedia();
  else if(!practice){video.pause();stream.getVideoTracks().forEach(t=>t.enabled=false)}
  const key=seq;
  setTimeout(()=>{if(key===seq&&stage==='freeze'){show('reveal');revealCue(pass)}},360);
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
  $('backStory').hidden=shots.length!==10;
  text('backStory',practice?'کلیپ تمرینی':'دیدن کلیپ من');
  if(withPhotos&&shots.length===10)visitStory();else show('finish');
}
async function sample(){
  const key=++seq;stopMedia();clearPrivate();discardShots();
  practice=true;previewOnly=true;show('prepare');text('status','چند لحظه تا نمایش کلیپ…');
  try{
    await deal(key);
    if(key!==seq)return;
    for(const i of gallery.keys()){
      const a=gallery[(i+1)%gallery.length];
      const c=document.createElement('canvas');c.width=540;c.height=720;
      c.getContext('2d').drawImage(a.img,0,0,540,720);shots.push(c);
    }
    scores=gallery.map((a,i)=>compare(gallery[(i+1)%gallery.length].metrics,a.metrics).score);
    visitStory();
  }catch{if(key===seq)failure(errorFor(Error('art')))}
}
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(action==='exit')home();
  if(action==='start')choose();
  if(action==='opt-in'&&stage==='choice')start(false,true);
  if(action==='opt-out'&&stage==='choice')start(false,false);
  if(action==='demo')start(true);
  if(action==='again'&&stage==='finish')practice?start(true):choose();
  if(action==='story'&&stage==='finish')visitStory();
  if(stage==='story'){
    if(action==='card'){
      if(previewOnly)home();else {stopPreview();show('finish')}
    }else if(action==='discard'){
      if(previewOnly)home();else {discardShots();show('finish')}
    }else if(action)storyAction(action);
  }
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
if(new URLSearchParams(location.search).has('preview'))sample();
