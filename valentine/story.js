const art={rim:null,icons:{}};
let backdropCache=null;
export function setArtAssets({rim,icons={}}={}){const tasks=[];function put(url,apply){const im=new Image();tasks.push(im.decode?new Promise(resolve=>{im.onload=()=>{apply(im);resolve(true)};im.onerror=()=>resolve(false);im.src=url}):Promise.resolve(false))}if(rim)put(rim,im=>{art.rim=im;backdropCache=null});for(const [key,url]of Object.entries(icons))put(url,im=>art.icons[key]=im);return Promise.all(tasks)}
export function heart(g,x,y,s){g.beginPath();g.moveTo(x,y+s*.44);g.bezierCurveTo(x-s*.16,y+s*.28,x-s*.58,y-s*.01,x-s*.46,y-s*.30);g.bezierCurveTo(x-s*.35,y-s*.57,x-s*.08,y-s*.51,x,y-s*.30);g.bezierCurveTo(x+s*.08,y-s*.51,x+s*.35,y-s*.57,x+s*.46,y-s*.30);g.bezierCurveTo(x+s*.58,y-s*.01,x+s*.16,y+s*.28,x,y+s*.44);g.closePath()}
export function sparkle(g,x,y,s,color='#e5f1ff'){g.save();g.translate(x,y);g.beginPath();g.moveTo(0,-s);g.quadraticCurveTo(s*.12,-s*.12,s,0);g.quadraticCurveTo(s*.12,s*.12,0,s);g.quadraticCurveTo(-s*.12,s*.12,-s,0);g.quadraticCurveTo(-s*.12,-s*.12,0,-s);g.fillStyle=color;g.fill();g.restore()}
export function jelly(g,x,y,s,pink=false,angle=0){g.save();g.translate(x,y);g.rotate(angle);heart(g,0,0,s);g.shadowColor='#0009';g.shadowBlur=s*.12;g.shadowOffsetY=s*.075;const c=g.createLinearGradient(-s*.35,-s*.48,s*.4,s*.4);c.addColorStop(0,pink?'#fff0f7':'#ff9aaa');c.addColorStop(.2,pink?'#ff92c3':'#ff3b5d');c.addColorStop(.48,pink?'#f74793':'#e5083d');c.addColorStop(.8,pink?'#af175b':'#890a2b');c.addColorStop(1,pink?'#ff8fc7':'#fa496a');g.fillStyle=c;g.fill();g.shadowBlur=0;g.shadowOffsetY=0;g.strokeStyle=pink?'#ffbad4':'#ff7891';g.lineWidth=Math.max(1,s*.012);g.stroke();g.clip();const r=g.createRadialGradient(-s*.22,-s*.34,0,-s*.18,-s*.3,s*.52);r.addColorStop(0,'#ffffffa0');r.addColorStop(.3,'#ffffff10');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(-s,-s,2*s,2*s);g.beginPath();g.ellipse(-s*.23,-s*.32,s*.14,s*.055,-.5,0,Math.PI*2);g.fillStyle='#fff8';g.fill();g.beginPath();g.ellipse(s*.27,-s*.31,s*.07,s*.026,.7,0,Math.PI*2);g.fillStyle='#fff5';g.fill();g.restore()}
export function photoPath(g,b){g.beginPath();g.roundRect(b.x,b.y,b.w,b.h,[60,24,60,24])}
function drawBackdrop(g){g.fillStyle='#08162c';g.fillRect(0,0,720,1280);const c=g.createRadialGradient(340,560,10,360,570,780);c.addColorStop(0,'#213b63');c.addColorStop(.7,'#0c1e3a');c.addColorStop(1,'#050f23');g.fillStyle=c;g.fillRect(0,0,720,1280);if(art.rim){const s=Math.max(720/art.rim.width,1280/art.rim.height);g.drawImage(art.rim,(720-art.rim.width*s)/2,(1280-art.rim.height*s)/2,art.rim.width*s,art.rim.height*s);return}jelly(g,44,90,102,false,-.38);jelly(g,115,26,54,true,.28);jelly(g,669,1175,128,false,.35);jelly(g,594,1245,60,true,-.4);sparkle(g,145,117,15);sparkle(g,42,200,9,'#ffb8ca');sparkle(g,624,1128,16);sparkle(g,704,1070,8,'#ffb8ca');g.save();g.strokeStyle='#b9d9ff23';g.lineWidth=1;g.beginPath();g.arc(44,90,126,-.6,1.5);g.stroke();g.beginPath();g.arc(669,1175,160,3.2,4.6);g.stroke();g.restore()}
export function backdrop(g){if(!backdropCache){backdropCache=document.createElement('canvas');backdropCache.width=720;backdropCache.height=1280;drawBackdrop(backdropCache.getContext('2d'))}g.drawImage(backdropCache,0,0)}
export function rim(g,b,now=0,smiling=[]){g.save();photoPath(g,b);g.strokeStyle='#b8d7ff77';g.lineWidth=2;g.stroke();g.beginPath();g.moveTo(b.x+8,b.y+98);g.lineTo(b.x+8,b.y+62);g.quadraticCurveTo(b.x+8,b.y+8,b.x+62,b.y+8);g.lineTo(b.x+175,b.y+8);g.strokeStyle='#edf6ffc0';g.lineWidth=3;g.stroke();g.beginPath();g.moveTo(b.x+b.w-8,b.y+b.h-95);g.lineTo(b.x+b.w-8,b.y+b.h-60);g.quadraticCurveTo(b.x+b.w-8,b.y+b.h-8,b.x+b.w-60,b.y+b.h-8);g.lineTo(b.x+b.w-155,b.y+b.h-8);g.strokeStyle='#ff86a1aa';g.lineWidth=3;g.stroke();sparkle(g,b.x+b.w-5,b.y+18,12);sparkle(g,b.x+5,b.y+b.h-20,11,'#ffbdce');g.restore();
 const t=now/1000;
 for(let i=0;i<2;i++){
  const x=i?b.x+b.w-5:b.x+5,y=i?b.y+b.h-25:b.y+25;
  const beat=now?Math.sin(t*2+i)*2:0;
  jelly(g,x,y+beat,58+(smiling[i]?6:0),!!i,i?.28:-.28);
  sparkle(g,x+(i?-39:39),y-29,7+(now?Math.sin(t*3+i)*2:0),'#fff1d9');
  sparkle(g,x+(i?-21:21),y+39,4,'#ffb9d0');
  if(smiling[i])for(let j=0;j<3;j++){const u=(t*.6+j/3)%1;g.save();g.globalAlpha=1-u;jelly(g,x+(i?-1:1)*Math.sin(u*Math.PI)*16,y+(i?-1:1)*u*145,9*(1-u)+4,!!i,u);g.restore()}
 }
}
function lens(g,x,y,s){heart(g,x,y,s);const c=g.createLinearGradient(x-s*.5,y-s*.5,x+s*.5,y+s*.5);c.addColorStop(0,'#ffe8ef55');c.addColorStop(.45,'#ff25552b');c.addColorStop(.75,'#ee779e20');c.addColorStop(1,'#d6f5ff65');g.fillStyle=c;g.fill();g.strokeStyle='#870a32';g.lineWidth=s*.065;g.stroke();g.strokeStyle='#ff6e98';g.lineWidth=s*.037;g.stroke();g.save();g.clip();g.beginPath();g.moveTo(x-s*.29,y-s*.4);g.lineTo(x-s*.13,y-s*.1);g.moveTo(x-s*.11,y-s*.44);g.lineTo(x+s*.03,y-s*.17);g.lineWidth=s*.022;g.strokeStyle='#ffffff42';g.stroke();g.restore();g.beginPath();g.moveTo(x-s*.36,y-s*.17);g.bezierCurveTo(x-s*.34,y-s*.36,x-s*.23,y-s*.4,x-s*.14,y-s*.35);g.lineWidth=s*.035;g.lineCap='round';g.strokeStyle='#ffe8f2';g.stroke()}
export function glasses(g,cx,cy,d,angle=0){g.save();g.translate(cx,cy);g.rotate(angle);const s=d*.76;g.lineCap='round';g.lineWidth=Math.max(2,d*.028);g.strokeStyle='#ff7198';g.beginPath();g.moveTo(-d*.13,-s*.17);g.quadraticCurveTo(0,-s*.36,d*.13,-s*.17);g.moveTo(-d*.84,-s*.16);g.lineTo(-d*.97,-s*.28);g.moveTo(d*.84,-s*.16);g.lineTo(d*.97,-s*.28);g.stroke();lens(g,-d*.49,s*.10,s);lens(g,d*.49,s*.10,s);sparkle(g,-d*.74,-s*.29,s*.065);g.restore()}
export function portrait(g,f,i,now,reduced){const smile=!!f.smile;const t=reduced?0:now/1000;const x=f.x,y=f.y+Math.sin(t*1.35+i)*3;g.save();g.translate(x,y);g.rotate(reduced?0:Math.sin(t*.8+i)*.025);const size=soloSize(f);jelly(g,0,8,size,!!i,i?-.05:.05);g.save();g.fillStyle='#15152c';g.strokeStyle='#20132c';g.lineCap='round';g.lineWidth=5;const ey=-18;for(const side of[-1,1]){const ex=side*size*.17;if(smile&&side===1){g.beginPath();g.moveTo(ex-10,ey+1);g.quadraticCurveTo(ex,ey-10,ex+11,ey);g.stroke()}else{g.beginPath();g.ellipse(ex,ey,7,11,0,0,Math.PI*2);g.fill();g.beginPath();g.arc(ex-2,ey-4,2.5,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.fillStyle='#15152c'}}if(smile){g.beginPath();g.moveTo(-30,31);g.quadraticCurveTo(0,43,31,29);g.bezierCurveTo(27,77,-26,77,-30,31);g.fillStyle='#641a38';g.fill();g.save();g.clip();g.fillStyle='#fffdf7';g.beginPath();g.roundRect(-32,26,65,22,8);g.fill();g.fillStyle='#ff8fa8';g.beginPath();g.ellipse(6,65,17,9,0,0,Math.PI*2);g.fill();g.restore()}else{g.beginPath();g.moveTo(-17,37);g.quadraticCurveTo(0,49,17,37);g.strokeStyle='#661534';g.lineWidth=4;g.stroke()}g.globalAlpha=.45;g.fillStyle='#ffbad3';for(const side of[-1,1]){g.beginPath();g.ellipse(side*size*.28,20,15,6,side*.2,0,Math.PI*2);g.fill()}g.restore();glasses(g,0,-19,size*.36);g.restore()}
function soloSize(f){return f.single?350:279}
export function demoBackdrop(g,b){const c=g.createLinearGradient(0,b.y,720,b.y+b.h);c.addColorStop(0,'#1a3455');c.addColorStop(1,'#13223f');g.fillStyle=c;g.fillRect(b.x,b.y,b.w,b.h);g.strokeStyle='#d9eaff0b';g.lineWidth=1;for(let x=b.x-60;x<720;x+=88){g.beginPath();g.moveTo(x,b.y);g.lineTo(x+200,b.y+b.h);g.stroke()}sparkle(g,360,b.y+90,13,'#cfe9ff');sparkle(g,96,b.y+b.h-87,8,'#ffafca');sparkle(g,610,b.y+b.h-130,10,'#cfe9ff')}
const partnerKey={'پارتنرم':'partner','مامانم':'mom','بابام':'dad','دوستم':'friend','خودم':'self'};
export function partnerIcon(g,partner,x,y,size=58){const im=art.icons[partnerKey[partner]];if(im){const s=Math.min(size/im.width,size/im.height);g.drawImage(im,x-im.width*s/2,y-im.height*s/2,im.width*s,im.height*s)}else{jelly(g,x,y,size*.7,partner==='مامانم'||partner==='خودم');if(partner!=='خودم')jelly(g,x+size*.2,y+size*.13,size*.4,true)}}

// Each source is a separately authored scene; crop bounds exclude collage neighbours.
const demoScenes={
 'پارتنرم':{url:'./assets/couple.webp',crop:[0,0,2016,1344]},
 'مامانم':{url:'./assets/family.webp',crop:[0,12,1344,978]},
 'خودم':{url:'./assets/family.webp',crop:[0,1012,1344,1000]},
 'بابام':{url:'./assets/booth.webp',crop:[1020,10,980,648]},
 'دوستم':{url:'./assets/booth.webp',crop:[16,10,975,648]}
};
const demoPhotoCache=new Map();
export async function loadDemoPhoto(partner){
 const scene=demoScenes[partner]||demoScenes['پارتنرم'];
 if(!demoPhotoCache.has(scene.url))demoPhotoCache.set(scene.url,new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>{demoPhotoCache.delete(scene.url);reject(new Error('demo-image'))};im.src=scene.url}));
 const image=await demoPhotoCache.get(scene.url);await image.decode();return{image,crop:scene.crop,partner};
}
export function demoPhoto(g,b,scene){
 demoBackdrop(g,b);if(!scene)return;
 const [sx,sy,sw,sh]=scene.crop,scale=Math.min(b.w/sw,b.h/sh),w=sw*scale,h=sh*scale;
 g.drawImage(scene.image,sx,sy,sw,sh,b.x+(b.w-w)/2,b.y+(b.h-h)/2,w,h);
}
