const dialog=document.getElementById('guideDialog');
for(const id of ['openGuide','openPrize'])document.getElementById(id).addEventListener('click',()=>dialog.showModal());
document.getElementById('closeGuide').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()}});
const hints={ 'پارتنرم':'کنار هم توی قاب باشین؛ هر لبخند، نصف قلب رو روشن می‌کنه.', 'مامانم':'مامان رو بیار توی قاب؛ با یه لبخندِ دوتایی قلب رو کامل کنین.', 'بابام':'این بار بابا هم توی قاب باشه؛ هر دوتون با هم بخندین.', 'دوستم':'رفیقت رو صدا کن؛ قلب با لبخند هر دوتون کامل می‌شه.', 'خودم':'این یکی فقط برای خودته؛ تنهایی بخند و یه قلب کامل بساز.' };
for(const input of document.querySelectorAll('[name=partner]'))input.addEventListener('change',()=>document.getElementById('partnerHint').textContent=hints[input.value]);


// Decode all portraits once; selecting a companion only paints the latest choice.
const portraitCanvas=document.getElementById('heroPortrait');
const portraitContext=portraitCanvas.getContext('2d',{alpha:false});
const portraitSources={
 'پارتنرم':{file:'couple.webp',crop:[0,0,2016,1344],label:'دو نفر خندان با عینک قلبی'},
 'مامانم':{file:'family.webp',crop:[0,12,1344,978],label:'مادر و دختر خندان با عینک قلبی'},
 'بابام':{file:'booth.webp',crop:[1020,10,980,648],label:'پدر و پسر خندان با عینک قلبی'},
 'دوستم':{file:'booth.webp',crop:[16,10,975,648],label:'دو دوست خندان با عینک قلبی'},
 'خودم':{file:'family.webp',crop:[0,1012,1344,1000],label:'یک نفر خندان با عینک قلبی'}
};
const portraitImages=new Map();
let portraitChoice=document.querySelector('[name=partner]:checked').value;
function paintPortrait(){
 const source=portraitSources[portraitChoice],image=portraitImages.get(source.file);
 if(!image?.complete||!image.naturalWidth)return;
 let [x,y,w,h]=source.crop;
 // Cover the mask by cropping the source rectangle, never stretching it.
 const ratio=portraitCanvas.width/portraitCanvas.height;
 if(w/h>ratio){const next=h*ratio;x+=(w-next)/2;w=next;}
 else {const next=w/ratio;y+=(h-next)/2;h=next;}
 portraitContext.imageSmoothingEnabled=true;
 portraitContext.imageSmoothingQuality='high';
 portraitContext.drawImage(image,x,y,w,h,0,0,portraitCanvas.width,portraitCanvas.height);
 portraitCanvas.setAttribute('aria-label','تصویر نمایشی: '+source.label);
 portraitCanvas.dataset.companion=portraitChoice;
}
for(const file of new Set(Object.values(portraitSources).map(s=>s.file))){
 const image=new Image();image.decoding='async';image.src='./assets/'+file;
 portraitImages.set(file,image);
 image.decode().then(paintPortrait).catch(()=>{portraitCanvas.setAttribute('aria-label','تصویر نمایشی در دسترس نیست');});
}
for(const input of document.querySelectorAll('[name=partner]'))input.addEventListener('change',()=>{portraitChoice=input.value;paintPortrait();});
