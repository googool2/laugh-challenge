export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
/** Both halves are current smiles, not accumulated points. No face never fills. */
export function advance(state,faces,dt,solo=false){
  dt=clamp(dt,0,.15);const n=solo?1:2;
  for(let i=0;i<2;i++){
    const f=i<n?faces[i]:null;
    state.smiling[i]=!!f && f.smile >= (state.smiling[i] ? .30 : .43);
    state.fill[i]=clamp(state.fill[i]+(state.smiling[i]?dt/1.05:-dt/.65));
  }
  const full=faces.length>=n&&state.fill.slice(0,n).every(v=>v>=.999);
  state.hold=full?state.hold+dt:0;
  return state.hold>=.45;
}
export function newProgress(){return{fill:[0,0],smiling:[false,false],hold:0}}
export function mappedPoint(p,sourceW,sourceH,box){
  const scale=Math.max(box.w/sourceW,box.h/sourceH),dx=(box.w-sourceW*scale)/2,dy=(box.h-sourceH*scale)/2;
  return{x:box.x+box.w-(p.x*sourceW*scale+dx),y:box.y+p.y*sourceH*scale+dy};
}
export function extractFaces(result){
  return (result.faceLandmarks||[]).map((lm,i)=>{
    const scores=Object.fromEntries((result.faceBlendshapes?.[i]?.categories||[]).map(c=>[c.categoryName,c.score]));
    const a=lm[33],b=lm[263],center=(a.x+b.x)/2;
    return{lm,smile:((scores.mouthSmileLeft||0)+(scores.mouthSmileRight||0))/2,center};
  }).sort((a,b)=>b.center-a.center);
}
