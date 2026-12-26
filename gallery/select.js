import {drawPoster} from './poster.js?v=pick6';
const $=id=>document.getElementById(id),deck=$('deck'),cut=$('cut'),proof=$('proof');
const fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
let retry=false, data=null,i=0,ticket=0,file=null,link=null,origin=null;
const color=n=>n>=90?'#ffcf68':n>=70?'#68e6bd':n>=50?'#91caff':'#f5afb7';
const status=t=>$('storyStatus').textContent=t;
function lock(value){$('shareStory').disabled=$('saveStory').disabled=value}
function release(){
  if(link)URL.revokeObjectURL(link);
  link=null;file=null;
}
export function stopPreview(){
  deck.style.removeProperty('--drag');
  if(proof.open)proof.close();
  origin=null;
}
export function clearStory(){
  stopPreview();++ticket;release();data=null;
  deck.replaceChildren();$('dots').replaceChildren();cut.width=0;lock(true);
}
function pick(n){
  if(!data)return;
  const shift=Math.sign(n-i);
  i=(n+10)%10;
  const {shots,paintings,scores,gallery,best,logo}=data;
  const score=scores[i],art=gallery[i];
  const order=[(i+9)%10,i,(i+1)%10];
  const cards=order.map((idx,pos)=>{
    const card=document.createElement('button');
    card.className='portrait pos'+pos;
    card.dataset.action=['prev','inspect','nextPhoto'][pos];
    card.dataset.round=idx+1;
    card.setAttribute('aria-label',gallery[idx].title+'، امتیاز '+fa(scores[idx])+(pos===1?'، پیش‌نمایش استوری':''));
    const badge=document.createElement('b');
    badge.style.color=color(scores[idx]);badge.textContent=fa(scores[idx])+' از ۱۰۰';
    card.append(shots[idx],badge);
    if(idx===best){const tag=document.createElement('small');tag.textContent='بالاترین امتیاز';card.append(tag)}
    return card;
  });
  deck.replaceChildren(...cards);
  if(shift&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    cards[1].animate([{translate:(shift*54)+'px 0',opacity:.68},{translate:'0px 0',opacity:1}],{duration:245,easing:'ease-out'});
  $('dots').replaceChildren(...scores.map((score,j)=>{
    const dot=document.createElement('button');
    dot.dataset.action='jump'+j;
    dot.style.setProperty('--tone',color(score));
    dot.setAttribute('aria-current',String(i===j));dot.setAttribute('aria-label','عکس '+fa(j+1)+'، '+fa(score)+' امتیاز');return dot;
  }));
  $('pickName').textContent=art.title+'  ·  '+fa(i+1)+' از ۱۰';
  $('pickName').setAttribute('aria-live','polite');
  const key=++ticket;
  retry=false;$('inspect').textContent='پیش‌نمایش استوری';
  release();lock(true);status('ورق بزن یا روی عکس بزن تا استوری رو ببینی.');
  const selected={photo:shots[i],painting:paintings[i],pose:art.pose,title:art.title,score,color:color(score),logo,round:i+1};
  const failed=()=>{
    if(key!==ticket)return;
    retry=true;
    $('inspect').textContent='ساخت دوبارهٔ عکس';
    status('عکس آماده نشد. دوباره امتحان کن.');
    lock(true);
  };
  const render=()=>{
    if(key!==ticket)return;
    try{
      drawPoster(cut,selected);
      cut.toBlob(blob=>{
        if(key!==ticket)return;
        if(!blob?.size)return failed();
        try{
          file=new File([blob],'Misswake-'+selected.round+'.jpg',{type:'image/jpeg'});
          lock(false);
        }catch{failed()}
      },'image/jpeg',.95);
    }catch{failed()}
  };
  if(logo.naturalWidth&&document.fonts.status==='loaded')render();
  else Promise.allSettled([document.fonts.ready,logo.decode()]).then(render);
}
export function showStory(next){
  const pos=data?.shots===next.shots?i:next.best;
  data=next;pick(pos);
}
function download(){
  if(!file)return;
  const a=document.createElement('a');
  link ||= URL.createObjectURL(file);
  a.href=link;a.download=file.name;a.target='_blank';a.rel='noopener';
  document.body.append(a);a.click();a.remove();
  status('عکس رو از گالری به استوریت اضافه کن.');
}
export async function storyAction(action){
  if(!data)return;
  if(action==='prev'||action==='nextPhoto')pick(i+(action==='prev'?-1:1));
  if(action.startsWith('jump'))pick(Number(action.slice(4)));
  if(action==='inspect'){
    if(retry){pick(i);return}
    if(!proof.open)proof.showModal();
  }
  if(action==='closeProof')proof.close();
  if(action==='copy'){
    const el=$('copyMention').querySelector('span');
    try{await navigator.clipboard.writeText(el.textContent);status('کپی شد! توی برچسب منشن بچسبون.')}
    catch{window.getSelection()?.selectAllChildren(el);status('اسم صفحه رو کپی کن.')}
  }
  if(action==='save')download();
  if(action==='share'&&file){
    const files=[file];
    try{
      if(navigator.share&&navigator.canShare?.({files})){
        await navigator.share({files});status('یادت نره میسویک رو منشن کنی.');
      }else{download();status('اشتراک مستقیم فعال نیست. عکس رو ذخیره و استوری کن.')}
    }catch(e){status(e.name==='AbortError'?'اشتراک لغو شد.':'عکس رو ذخیره و از گالری استوری کن.')}
  }
}
deck.addEventListener('keydown',e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pick(i+(e.key==='ArrowLeft'?1:-1))}
});
deck.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  deck.removeEventListener('click',blockSwipeClick,true);
  origin=[e.clientX,e.clientY,e.pointerId,e.target.closest('button')];
  origin[3]?.setPointerCapture(e.pointerId);
});
deck.addEventListener('pointermove',e=>{
  if(!origin||origin[2]!==e.pointerId)return;
  const dx=e.clientX-origin[0];
  if(Math.abs(dx)>9){

    deck.style.setProperty('--drag',Math.max(-110,Math.min(110,dx))+'px');
  }
});
function blockSwipeClick(e){e.stopPropagation();e.preventDefault()}
function reset(){origin=null;deck.style.removeProperty('--drag')}
deck.addEventListener('pointercancel',reset);
deck.addEventListener('pointerup',e=>{
  if(!origin||e.pointerId!==origin[2])return;
  const dx=e.clientX-origin[0],dy=e.clientY-origin[1];
  reset();
  if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)){
    deck.addEventListener('click',blockSwipeClick,{once:true,capture:true});
    setTimeout(()=>deck.removeEventListener('click',blockSwipeClick,true),350);
    pick(i+(dx>0?1:-1));
  }
});
proof.addEventListener('click',e=>{if(e.target===proof)proof.close()});
