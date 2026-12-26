import {paint,DURATION} from './painter.js?v=gallery3';
import {exportStory} from './encode.js?v=gallery3';
import {storyBeat,stopBeat,soundOn} from './sound.js?v=gallery3';

const $=id=>document.getElementById(id);
const art=$('cut'),share=$('shareStory'),save=$('saveStory');
const fa=n=>n.toLocaleString('fa-IR');
let current=null, seq=0, raf, timer, controller, clip, poster, replayAt=0, messageUntil=0, link;
function status(s,hold=0){
  if(hold===0 && performance.now()<messageUntil)return;
  messageUntil=performance.now()+hold;
  $('storyStatus').textContent=s;
}
function buttons(enabled){
  share.disabled=save.disabled=!enabled;
}
function preview(){
  storyBeat();
  $('replay').lastChild.textContent=current?.sample&&soundOn()?' پخش با صدا':' پخش دوباره';
  cancelAnimationFrame(raf);
  $('replay').hidden=true;
  const start=performance.now();
  function draw(){
    const t=Math.min(DURATION,(performance.now()-start)/1000);
    if(!current||$('story').hidden)return;
    paint(art,t,current);
    if(t<DURATION && t<4.4)raf=requestAnimationFrame(draw);
    else{
      paint(art,DURATION,current);
      $('replay').hidden=false;
      if(!clip&&!controller&&!poster)build();
    }
  }
  draw();
}
function asImage(){
  const c=document.createElement('canvas');c.width=720;c.height=1280;
  paint(c,DURATION,current);
  return new Promise((ok,no)=>c.toBlob(blob=>{
    c.width=0;
    if(!blob){no(new Error('empty'));return}
    ok(new File([blob],'misswake-smile.jpg',{type:'image/jpeg'}));
  },'image/jpeg',.94));
}
function canSend(file){
  try{return !!(navigator.share&&navigator.canShare?.({files:[file]}))}catch{return false}
}
async function build(){
  if(!current||controller)return;
  const key=seq;
  const abort=new AbortController();controller=abort;
  const data=current;
  buttons(false);
  try{
    clip=null;
    const file=await exportStory({
      paint:(canvas,t)=>paint(canvas,t,data),duration:DURATION,signal:abort.signal,sound:soundOn(),
      onProgress:f=>{if(key===seq&&!abort.signal.aborted)status('آماده‌سازی ویدئو… '+fa(Math.round(f*100))+'٪')}
    });
    if(seq!==key||abort.signal.aborted)return;
    clip=file;
    share.textContent='استوری کن';
    save.textContent='ذخیرهٔ ویدئو';
    status(data.sample?'برای امتحان کردن بازی، «شروع بازی» رو بزن.':canSend(file)?'اینستاگرام رو انتخاب کن و میسویک رو منشن کن.':'ویدئو رو ذخیره کن و از گالری به استوری اضافه کن.');
    buttons(true);
  }catch{
    if(seq!==key||abort.signal.aborted)return;
    try{
      const still=await asImage();
      if(seq!==key||abort.signal.aborted)return;
      poster=still;
      share.textContent='اشتراک عکس';
      save.textContent='ذخیرهٔ عکس';
      status('ویدئو ساخته نشد. می‌تونی قاب آخر رو ذخیره کنی.',2500);
      buttons(true);
    }catch{status('ساخت خروجی ممکن نشد. دوباره پخش کن.',2000)}
  }finally{if(controller===abort)controller=null}
}
function saveFile(file){
  const a=document.createElement('a');
  if(link)URL.revokeObjectURL(link);
  link=URL.createObjectURL(file);
  a.href=link;
  a.download=file.name;a.rel='noopener';a.target='_blank';
  document.body.appendChild(a);a.click();a.remove();
  clearTimeout(timer);
  timer=setTimeout(()=>{if(link)URL.revokeObjectURL(link);link=null},60000);
  status('بعد از ذخیره، از گالری گوشی به استوری اضافه کن.',2400);
}
export function stopPreview(){
  stopBeat();
  cancelAnimationFrame(raf);
  controller?.abort();controller=null;
}
export function clearStory(){
  seq++;stopPreview();
  clearTimeout(timer);
  if(link)URL.revokeObjectURL(link);
  link=null;current=null;clip=poster=null;
  art.width=720;
  messageUntil=0;status('');buttons(false);
  $('replay').hidden=true;
}
export async function showStory(data,sample=false){
  stopPreview();
  const key=++seq;
  current=data;
  const demo=data.demo;
  $('storyLabel').textContent=sample?'نمونهٔ کلیپ':demo?'کلیپ تمرینی':'کلیپ لبخندت';
  $('replay').lastChild.textContent=sample&&soundOn()?' پخش با صدا':' پخش دوباره';
  $('discard').hidden=sample;
  $('discard').textContent=demo?'حذف کلیپ':'حذف عکس‌ها';
  document.querySelector('#story [data-action=card]').textContent=sample?'شروع بازی ←':'کارنامه ←';
  $('gift').hidden=demo&&!sample;
  $('sampleNote').hidden=!demo||sample;
  $('sampleNote').textContent='برای کلیپ با عکس‌های خودت، «بازی با کلیپ» رو انتخاب کن.';
  const made=!!(clip||poster);
  save.textContent=poster?'ذخیرهٔ عکس':'ذخیرهٔ ویدئو';
  share.textContent=poster?'اشتراک عکس':'استوری کن';
  buttons(made);
  messageUntil=0;status(made?(poster?'عکس آماده‌ست.':'کلیپ آماده‌ست.'):'داریم کلیپت رو می‌سازیم…');
  await Promise.allSettled([document.fonts.ready,document.fonts.load('900 42px Morabba'),document.fonts.load('400 28px Morabba'),data.logo.decode()]);
  if(seq!==key||$('story').hidden)return;
  preview();
}
export async function storyAction(action){
  if(!current)return;
  const key=seq;
  if(action==='replay'){
    if(performance.now()-replayAt<200)return;
    replayAt=performance.now();
    preview();return;
  }
  if(action==='copy'){
    const s=$('copyMention').querySelector('span').textContent;
    try{
      await navigator.clipboard.writeText(s);
      if(seq===key)status('کپی شد! توی استوری، اسم رو توی برچسب منشن بچسبون.',3500);
    }catch{
      if(seq!==key)return;
      const selection=window.getSelection();
      selection.removeAllRanges();selection.selectAllChildren($('copyMention').querySelector('span'));
      status('روی نام صفحه نگه دار و کپی رو بزن.',2500);
    }
    return;
  }
  const file=clip||poster;
  if(!file)return;
  if(action==='save')saveFile(file);
  if(action==='share'){
    if(!canSend(file)){
      status('اشتراک مستقیم اینجا فعال نیست. اول ذخیره کن و بعد استوری بذار.',4000);return;
    }
    try{
      await navigator.share({files:[file]});
      if(key===seq)status('یادت نره میسویک رو توی استوری منشن کنی.',3000);
    }catch(e){
      if(key===seq)status(e?.name==='AbortError'?'اشتراک لغو شد.':'از دکمهٔ ذخیره استفاده کن و از گالری گوشی استوری بذار.',2700);
    }
  }
}
document.addEventListener('gallery:sound',()=>{
  if(!current)return;
  controller?.abort();controller=null;
  clip=poster=null;buttons(false);
  if($('story').hidden)return;
  messageUntil=0;
  status(soundOn()?'کلیپ با صدا ذخیره می‌شه.':'کلیپ بی‌صدا ذخیره می‌شه.',1300);
  preview();
});
document.addEventListener('visibilitychange',()=>{
  if(!current||$('story').hidden)return;
  if(document.hidden)stopPreview();
  else if(!clip&&!poster&&!controller){paint(art,DURATION,current);$('replay').hidden=false;build()}
  else {paint(art,DURATION,current);$('replay').hidden=false}
});
