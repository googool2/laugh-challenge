import * as story from './story.js';
import{clamp,advance,newProgress,mappedPoint,extractFaces}from'./engine.js';
const $=id=>document.getElementById(id), canvas=$('scene'),g=canvas.getContext('2d',{alpha:false}),video=$('camera');
const W=720,H=1280,BOX={x:32,y:320,w:656,h:560};
const product=new Image(),logo=new Image();product.src='./assets/bleaching.png';logo.src='./assets/logo-white.png';
const loadImage=im=>im.decode().catch(()=>{});
const artReady=story.setArtAssets({icons:Object.fromEntries(['partner','mom','dad','friend','self'].map(key=>[key,`./assets/${key}.svg`]))});
let section='home',partner='پارتنرم',media='photo',solo=false,preview=false,stream=null,detector=null,raf=0,session=0;
let progress=newProgress(),faces=[],lastDetect=0,lastFrame=0,lastVideoTime=-1,won=false,winTime=0,capturing=false;
let resultBlob=null,resultURL=null,posterURL=null,recorder=null,recordStream=null,recordTimer=null,photoTimer=null,toastTimer=null;
let demoSmiles=[false,false],recordStarted=0,paused=false,filesPromise=null,demoArt=null;
const companion={'پارتنرم':'پارتنرت','مامانم':'مامانت','بابام':'بابات','دوستم':'دوستت','خودم':'خودت'};
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
function show(id){section=id;for(const el of document.querySelectorAll('.screen'))el.hidden=el.id!==id;window.scrollTo({top:0,behavior:'instant'})}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3300)}
function clearResult(){if(resultURL)URL.revokeObjectURL(resultURL);if(posterURL)URL.revokeObjectURL(posterURL);resultURL=posterURL=null;resultBlob=null;$('photoResult').removeAttribute('src');$('videoResult').pause();$('videoResult').removeAttribute('src');$('videoResult').load()}
function stopCamera(){stream?.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null}
function stopRecording(discard=false){clearTimeout(recordTimer);recordTimer=null;if(recorder&&recorder.state!=='inactive'){if(discard)recorder.onstop=null;recorder.stop()}recordStream?.getTracks().forEach(t=>t.stop());recordStream=null;if(discard)recorder=null}
function cleanup(){session++;cancelAnimationFrame(raf);raf=0;clearTimeout(photoTimer);photoTimer=null;stopRecording(true);stopCamera();detector?.close();detector=null;faces=[];capturing=false;paused=false}
function home(){cleanup();clearResult();show('home')}
function resetRound(){progress=newProgress();faces=[];lastDetect=0;lastFrame=0;lastVideoTime=-1;won=false;winTime=0;capturing=false;demoSmiles=[false,false];for(const id of['smileA','smileB'])$(id).setAttribute('aria-pressed','false')}
async function getDetector(){
 const{FaceLandmarker,FilesetResolver}=await import('./vendor/vision_bundle.mjs');
 filesPromise ||= FilesetResolver.forVisionTasks(new URL('./vendor/wasm',import.meta.url).href).catch(e=>{filesPromise=null;throw e});
 return FaceLandmarker.createFromOptions(await filesPromise,{baseOptions:{modelAssetPath:new URL('./vendor/face_landmarker.task',import.meta.url).href,delegate:'CPU'},runningMode:'VIDEO',numFaces:2,outputFaceBlendshapes:true,outputFacialTransformationMatrixes:false,minFaceDetectionConfidence:.45,minFacePresenceConfidence:.45,minTrackingConfidence:.45});
}
async function start(isPreview=false){
 cleanup();clearResult();resetRound();demoArt=null;const token=session;preview=isPreview;paused=false;
 partner=document.querySelector('[name=partner]:checked').value;media=document.querySelector('[name=media]:checked').value;solo=partner==='خودم';
 $('modeLabel').textContent=solo?'یه لبخند برای خودت':`تو و ${companion[partner]}`;$('demoControls').hidden=!preview;$('previewBadge').hidden=!preview;$('smileB').hidden=solo;$('faceB').hidden=solo;$('retryCamera').hidden=!preview;
 show('loading');$('loadingText').textContent=preview?'داریم قاب رو آماده می‌کنیم…':'اجازهٔ دوربین رو بده؛ صدا ضبط نمی‌شه.';
 try{
  const selectedDemo=preview?story.loadDemoPhoto(partner):Promise.resolve(null);
  const ready=await Promise.all([document.fonts.ready,loadImage(product),loadImage(logo),artReady,selectedDemo]);if(token!==session)return;demoArt=ready[4];
  if(!preview){
   if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('secure');
   const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280},height:{ideal:720}},audio:false});
   if(token!==session){s.getTracks().forEach(t=>t.stop());return}stream=s;video.srcObject=s;await video.play();if(token!==session)return;
   $('loadingText').textContent='قاب لبخند داره آماده می‌شه…';
   const d=await getDetector();if(token!==session){d.close();return}detector=d;
   stream.getVideoTracks()[0].addEventListener('ended',()=>{if(section==='play'&&!paused)fail('دوربین قطع شد. دوباره امتحان کن یا پیش‌نمایش رو ببین.')},{once:true});
  }
  if(token!==session)return;show('play');raf=requestAnimationFrame(frame);
 }catch(e){if(token!==session)return;console.warn('Camera setup:',e.name||e.message);const messages={NotAllowedError:'اجازهٔ دوربین داده نشد. از تنظیمات مرورگر اجازه بده و دوباره امتحان کن.',NotFoundError:'دوربینی پیدا نشد. می‌تونی پیش‌نمایش بدون دوربین رو ببینی.',NotReadableError:'دوربین درگیر یه برنامهٔ دیگه‌ست. اون رو ببند و دوباره امتحان کن.',secure:'برای دوربین، این صفحه رو با نشانی امن باز کن.'};fail(messages[e.name]||messages[e.message]||'قاب لبخند آماده نشد. صفحه رو تازه کن و دوباره امتحان کن.')} 
}
function fail(text){cleanup();$('errorText').textContent=text;show('error')}
function demoFaces(){return(solo?[.5]:[.28,.72]).map((x,i)=>({demo:true,single:solo,center:1-x,smile:demoSmiles[i] ? .85 : 0,x:BOX.x+BOX.w*x,y:BOX.y+BOX.h*.52}))}
function frame(now){
 if(section!=='play'||paused)return;const dt=lastFrame?Math.min((now-lastFrame)/1000,.15):0;lastFrame=now;
 if(preview)faces=demoFaces();
 else if(detector&&video.readyState>=2&&now-lastDetect>85&&video.currentTime!==lastVideoTime){
  lastDetect=now;lastVideoTime=video.currentTime;
  try{faces=extractFaces(detector.detectForVideo(video,now)).filter(f=>[33,263,10,152].every(i=>{const p=mappedPoint(f.lm[i],video.videoWidth,video.videoHeight,BOX);return p.x>BOX.x+8&&p.x<BOX.x+BOX.w-8&&p.y>BOX.y+8&&p.y<BOX.y+BOX.h-8}));}catch(e){fail('دوربین متوقف شد. دوباره امتحان کن.');return}
 }
 if(!preview&&now-lastDetect>350)faces=[];
 if(!won&&advance(progress,faces,dt,solo)){won=true;winTime=now;capturing=true;$('hint').textContent=media==='video'?'قلبمون خندید! ویدئوت داره ثبت می‌شه…':'قلبمون خندید! یه لحظه همین‌جا بمون…';if(media==='video')beginRecording();else{const token=session;photoTimer=setTimeout(()=>{if(token===session&&section==='play')takePhoto()},950)}}
 updateUI();draw(now);raf=requestAnimationFrame(frame);
}
function updateUI(){
 if(!won)$('hint').textContent=preview?(solo?'لبخند رو روشن کن و قلب رو ببین':'هر لبخند، نصف قلب رو روشن می‌کنه'):faces.length<(solo?1:2)?(solo?'صورتت رو روبه‌روی دوربین نگه دار':'هر دو توی قاب باشین؛ کنار هم، رو به دوربین'):'حالا یه لبخند معمولی، با هم';
 for(let i=0;i<(solo?1:2);i++){const el=$(i?'faceB':'faceA');const text=solo?'لبخند خودت':i?'لبخند سمت راست':'لبخند سمت چپ';el.textContent=won?`${text} · ثبت شد`:progress.smiling[i]?`${text} · همین خوبه!`:`${text} · منتظریم`;el.classList.toggle('ready',won||progress.smiling[i])}
 for(const id of['smileA','smileB'])$(id).disabled=won;
}
function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function text(t,x,y,size,color='#fff1e9',weight=400,align='center'){g.save();g.font=`${weight} ${size}px Morabba`;g.textAlign=align;g.direction='rtl';g.fillStyle=color;g.fillText(t,x,y);g.restore()}
function heartPath(ctx,cx,cy,size){ctx.beginPath();ctx.moveTo(cx,cy+size*.44);ctx.bezierCurveTo(cx-size*.16,cy+size*.28,cx-size*.58,cy-size*.01,cx-size*.46,cy-size*.30);ctx.bezierCurveTo(cx-size*.35,cy-size*.57,cx-size*.08,cy-size*.51,cx,cy-size*.30);ctx.bezierCurveTo(cx+size*.08,cy-size*.51,cx+size*.35,cy-size*.57,cx+size*.46,cy-size*.30);ctx.bezierCurveTo(cx+size*.58,cy-size*.01,cx+size*.16,cy+size*.28,cx,cy+size*.44);ctx.closePath()}
function glassHeart(cx,cy,size,fillA=1,fillB=1,transparent=false){
 g.save();heartPath(g,cx,cy,size);g.fillStyle=transparent?'#e8174970':'#a80d3566';g.fill();g.clip();
 if(!transparent)for(let i=0;i<2;i++){const f=solo?fillA:i?fillB:fillA;const grad=g.createLinearGradient(cx-size*.45,cy-size*.5,cx+size*.4,cy+size*.5);grad.addColorStop(0,'#ffb5c5');grad.addColorStop(.35,'#ff3b68');grad.addColorStop(.7,'#bd0c3c');grad.addColorStop(1,'#ff6d92');g.globalAlpha=.96;g.fillStyle=grad;g.fillRect(cx+(i?0:-size*.55),cy+size*.48-size*f,size*.55,size*f);g.globalAlpha=1}
 const shine=g.createLinearGradient(cx-size*.5,cy-size*.5,cx+size*.2,cy+size*.5);shine.addColorStop(0,'#ffffff80');shine.addColorStop(.3,'#ffffff00');shine.addColorStop(.8,'#ffffff08');shine.addColorStop(1,'#ffffff30');g.fillStyle=shine;g.fillRect(cx-size*.6,cy-size*.6,size*1.2,size*1.2);g.restore();
 g.save();heartPath(g,cx,cy,size);g.strokeStyle=transparent?'#ff8aa7e6':'#ff8aa7';g.lineWidth=transparent?3:2.5;g.stroke();g.beginPath();g.moveTo(cx-size*.36,cy-size*.17);g.bezierCurveTo(cx-size*.37,cy-size*.37,cx-size*.22,cy-size*.43,cx-size*.13,cy-size*.34);g.strokeStyle='#ffffffb3';g.lineCap='round';g.lineWidth=size*.015;g.stroke();g.restore()
}
function glasses(cx,cy,eyeDistance,angle=0){story.glasses(g,cx,cy,eyeDistance,angle)}
function draw(now){
 story.backdrop(g);
 if(logo.complete&&logo.naturalWidth)g.drawImage(logo,258,154,204,204*logo.naturalHeight/logo.naturalWidth);
 text('عشق در نگاه اول،',360,238,38,'#fff1e9',900);text('لبخند در نگاه دوم!',360,287,47,'#ff839d',900);
 g.save();story.photoPath(g,BOX);g.clip();
 if(!preview&&video.readyState>=2){const iw=video.videoWidth,ih=video.videoHeight,scale=Math.max(BOX.w/iw,BOX.h/ih);g.translate(BOX.x+BOX.w,BOX.y);g.scale(-1,1);g.drawImage(video,(BOX.w-iw*scale)/2,(BOX.h-ih*scale)/2,iw*scale,ih*scale)}else{story.demoPhoto(g,BOX,demoArt)}g.restore();
 story.rim(g,BOX,reduced?0:now,progress.smiling);
 if(!preview)for(const f of faces.slice(0,solo?1:2)){const eye=(a,b)=>({x:(f.lm[a].x+f.lm[b].x)/2,y:(f.lm[a].y+f.lm[b].y)/2});const a=mappedPoint(eye(33,133),video.videoWidth,video.videoHeight,BOX),b=mappedPoint(eye(362,263),video.videoWidth,video.videoHeight,BOX);const left=a.x<b.x?a:b,right=a.x<b.x?b:a;g.save();story.photoPath(g,BOX);g.clip();glasses((a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(a.x-b.x,a.y-b.y),Math.atan2(right.y-left.y,right.x-left.x));g.restore()}
 // Fixed footer never covers a face. Each person owns one half of this heart.
 const pulse=reduced?1:1+Math.sin(now/210)*.012*Math.max(...progress.fill);
 glassHeart(360,977,158*pulse,won?1:progress.fill[0],won?1:progress.fill[1]);
 g.strokeStyle='#ffffff2b';g.lineWidth=1;g.beginPath();g.moveTo(360,910);g.lineTo(360,1040);g.stroke();
 text(solo?'برای خودم':`من و ${partner}`,360,1094,26,'#ffbfce',900);
 text(won?'بیا قلب‌ها رو بخندونیم':solo?'لبخندت یه قلب رو روشن می‌کنه':'هر لبخند، یه نیمهٔ قلب',360,1130,21,'#c2cfe2');
 story.partnerIcon(g,partner,112,1009,108);
 if(product.complete&&product.naturalWidth){g.save();g.translate(600,990);g.rotate(.14);g.shadowColor='#0006';g.shadowBlur=12;const ph=238,pw=ph*product.naturalWidth/product.naturalHeight;g.drawImage(product,-pw/2,-ph/2,pw,ph);g.restore();toothpasteHeart(545,1060,61)}
 if(preview){g.save();rounded(g,BOX.x+18,BOX.y+BOX.h-44,146,29,9);g.fillStyle='#08162cc9';g.fill();text('تصویر نمایشی',BOX.x+91,BOX.y+BOX.h-24,17,'#fff',400);g.restore()}
 if(won&&!reduced)rain((now-winTime)/1000);
}
function toothpasteHeart(cx,cy,size){
 g.save();g.translate(cx,cy);g.rotate(-.32);g.lineCap='round';g.lineJoin='round';
 // A single squeezed ribbon: rounded shoulders, soft ridges and a tapered nozzle end.
 const ribbon=()=>{g.beginPath();g.moveTo(-2,size*.43);g.bezierCurveTo(-size*.20,size*.29,-size*.57,0,-size*.43,-size*.27);g.bezierCurveTo(-size*.31,-size*.48,-size*.08,-size*.44,0,-size*.24);g.bezierCurveTo(size*.10,-size*.45,size*.34,-size*.46,size*.44,-size*.24);g.bezierCurveTo(size*.55,0,size*.21,size*.29,3,size*.40)};
 ribbon();g.shadowColor='#0007';g.shadowBlur=4;g.shadowOffsetY=3;g.strokeStyle='#bbc9d9';g.lineWidth=15;g.stroke();g.shadowBlur=0;g.shadowOffsetY=0;
 const cream=g.createLinearGradient(-30,-25,20,35);cream.addColorStop(0,'#ffffff');cream.addColorStop(.4,'#f7f7ee');cream.addColorStop(.7,'#d4e0e4');cream.addColorStop(1,'#edf0e9');ribbon();g.strokeStyle=cream;g.lineWidth=12;g.stroke();
 g.translate(-1.5,-2);ribbon();g.strokeStyle='#ffffffa6';g.lineWidth=3;g.stroke();g.translate(1.5,2);
 g.beginPath();g.moveTo(-5,size*.37);g.quadraticCurveTo(1,size*.52,11,size*.48);g.quadraticCurveTo(5,size*.42,4,size*.34);g.fillStyle='#eff3ed';g.fill();g.restore();
}
function rain(t){
 for(let i=0;i<30;i++){
  const side=i%2,phase=(t*(.30+(i%5)*.035)+i*.137)%1;
  const x=side?697-Math.sin(phase*Math.PI)*17:23+Math.sin(phase*Math.PI)*17;
  const y=342+phase*512,s=9+(i%4)*3;
  g.save();g.globalAlpha=.35+.5*Math.sin(phase*Math.PI);story.jelly(g,x,y,s,!!side,Math.sin(i+t)*.4);g.restore();
 }
 if(t<1.3)for(let i=0;i<18;i++){
  const side=i%2,u=Math.min(1,t/1.3),x=(side?684:36)+(side?-1:1)*Math.sin(u*Math.PI)*22;
  const y=side?820-u*410:370+u*410;
  g.save();g.globalAlpha=(1-u)*.85;story.jelly(g,x,y,10+i%3*3,!!side,i*.4+t);g.restore();
 }
}
async function takePhoto(){
 if(section!=='play')return;const token=session;
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(token!==session)return;
 if(!blob){fail('عکس ثبت نشد. دوباره امتحان کن.');return}finish(blob,'photo');
}
function recordingType(){return['video/mp4;codecs=avc1.42E01E','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>window.MediaRecorder?.isTypeSupported(t))}
function beginRecording(){
 const type=recordingType();if(!type||!canvas.captureStream){media='photo';toast('این مرورگر ویدئو نمی‌سازه؛ عکس یادگاری ثبت می‌شه.');photoTimer=setTimeout(takePhoto,950);return}
 try{const token=session,chunks=[];recordStream=canvas.captureStream(24);recorder=new MediaRecorder(recordStream,{mimeType:type,videoBitsPerSecond:4500000});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=()=>{if(token===session){stopRecording(true);media='photo';toast('ویدئو ثبت نشد؛ عکس یادگاری ثبت می‌شه.');takePhoto()}};recorder.onstop=()=>{if(token!==session)return;const blob=new Blob(chunks,{type:recorder.mimeType});recordStream?.getTracks().forEach(t=>t.stop());recordStream=null;recorder=null;if(!blob.size){media='photo';takePhoto();return}finish(blob,'video')};recorder.start(250);recordStarted=performance.now();recordTimer=setTimeout(()=>stopRecording(),5000)}catch(e){stopRecording(true);media='photo';photoTimer=setTimeout(takePhoto,950);toast('ویدئو در دسترس نیست؛ عکس یادگاری ثبت می‌شه.')}
}
async function finish(blob,kind){
 const token=session;resultBlob=blob;resultURL=URL.createObjectURL(blob);media=kind;
 if(kind==='video'){const poster=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.92));if(token!==session)return;if(poster)posterURL=URL.createObjectURL(poster);$('videoResult').poster=posterURL||'';$('videoResult').src=resultURL;$('videoResult').hidden=false;$('photoResult').hidden=true}else{$('photoResult').src=resultURL;$('photoResult').hidden=false;$('videoResult').hidden=true}
 cleanup();$('save').textContent=kind==='video'?'ذخیرهٔ ویدئو':'ذخیرهٔ عکس';$('resultTitle').textContent=preview?'این فقط پیش‌نمایشه':'قلبمون خندید!';$('resultStatus').textContent=preview?'نمونهٔ نمایشی؛ چهرهٔ واقعی ثبت نشده.':'یادگاری فقط توی همین صفحه می‌مونه، تا ذخیره یا حذفش کنی.';show('result');
}
function file(){return resultBlob?new File([resultBlob],`misswake-smile${preview?'-preview':''}.${media==='photo'?'png':resultBlob.type.includes('mp4')?'mp4':'webm'}`,{type:resultBlob.type}):null}
function download(){const f=file();if(!f||!resultURL)return;const a=document.createElement('a');a.href=resultURL;a.download=f.name;document.body.append(a);a.click();a.remove();$('resultStatus').textContent=media==='video'?'ویدئو آمادهٔ ذخیره شد. برای استوری، از گالری گوشی انتخابش کن.':'عکس آمادهٔ ذخیره شد. برای استوری، از گالری گوشی انتخابش کن.'}
async function share(){const f=file();if(!f)return;if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],title:'بیا قلب‌ها رو بخندونیم',text:'عشق در نگاه اول، لبخند در نگاه دوم!'});$('resultStatus').textContent='بعد از انتخاب اینستاگرام، برچسب منشن رو خودت اضافه کن.'}catch(e){if(e.name!=='AbortError'){$('resultStatus').textContent='اشتراک انجام نشد؛ می‌تونی فایل رو ذخیره کنی.'}}}else{download();$('resultStatus').textContent='فایل رو ذخیره کن و از گالری گوشی به استوری اضافه کن.'}}
async function copyMention(){try{await navigator.clipboard.writeText('@misswakeiran');toast('نام صفحه کپی شد؛ برچسب منشن رو در استوری اضافه کن.')}catch{toast('توی استوری، نام صفحهٔ میسویک رو از همین پایین بردار.')}}
for(const el of document.querySelectorAll('[data-home]'))el.addEventListener('click',home);
$('start').onclick=()=>start();$('demo').onclick=()=>start(true);$('retry').onclick=()=>start();$('retryCamera').onclick=()=>start();$('errorDemo').onclick=()=>start(true);$('again').onclick=()=>start(preview);$('save').onclick=download;$('share').onclick=share;$('copyMention').onclick=copyMention;$('discard').onclick=()=>{home();toast('یادگاری از این صفحه حذف شد.')};
['smileA','smileB'].forEach((id,i)=>$(id).onclick=()=>{demoSmiles[i]=!demoSmiles[i];$(id).setAttribute('aria-pressed',String(demoSmiles[i]))});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&['play','loading'].includes(section)){cleanup();$('errorText').textContent='برای حفظ حریم خصوصی، دوربین با خروج از صفحه خاموش شد. آماده‌ای دوباره شروع کنیم؟';show('error')}});
window.addEventListener('pagehide',()=>{cleanup();clearResult()});
// Read-only state for local acceptance checks; no biometric data leaves this module.
window.smileApp={setArtAssets:story.setArtAssets,get state(){return{section,partner,solo,preview,media,won,fill:[...progress.fill],faceCount:faces.length,hasCamera:!!stream,hasResult:!!resultBlob,resultType:resultBlob?.type||'',resultSize:resultBlob?.size||0}},get canvas(){return canvas}};
