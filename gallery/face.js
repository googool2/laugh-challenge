/** Local-only mouth geometry and compositing. No camera access or network code.
 * Coordinates are always relative to the original, unmirrored input.
 * Run VIDEO detection at ~12–15 Hz; render overlay independently at display Hz.
 */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const size = input => [input.videoWidth || input.naturalWidth || input.width || 0,
  input.videoHeight || input.naturalHeight || input.height || 0];
const OUTER = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const PROFILE = [40,37,0,267,270,91,84,17,314,321];
let filesPromise;

/** VIDEO and IMAGE are separate instances: don't change modes on a running instance. */
export async function createDetector(mode = 'VIDEO') {
  mode = String(mode).toUpperCase();
  if (!['VIDEO', 'IMAGE'].includes(mode)) throw new TypeError('Expected VIDEO or IMAGE');
  const { FaceLandmarker, FilesetResolver } = await import('./vendor/vision_bundle.mjs');
  filesPromise ||= FilesetResolver.forVisionTasks(new URL('./vendor/wasm', import.meta.url).href)
    .catch(error => { filesPromise = null; throw error; });
  const model = await FaceLandmarker.createFromOptions(await filesPromise, {
    baseOptions: { modelAssetPath: new URL('./vendor/face_landmarker.task', import.meta.url).href, delegate: 'CPU' },
    runningMode: mode, numFaces: 1, outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false,
    minFaceDetectionConfidence: .35, minFacePresenceConfidence: .35, minTrackingConfidence: .45,
  });
  let closed = false, stamp = -1;
  return {
    detect(input, nowMs = performance.now()) {
      if (closed) return null;
      const [width, height] = size(input);
      if (!width || !height || ('readyState' in input && input.readyState < 2)) return null;
      // MediaPipe requires strictly increasing timestamps even after a paused video.
      stamp = Math.max(Number.isFinite(nowMs) ? nowMs : performance.now(), stamp + .01);
      const result = mode === 'IMAGE' ? model.detect(input) : model.detectForVideo(input, stamp);
      const landmarks = result.faceLandmarks?.[0];
      return landmarks ? geometry(landmarks, width, height, stamp) : null;
    },
    close() { if (!closed) { closed = true; model.close(); } },
  };
}

function geometry(lm, width, height, timestamp) {
  const p = i => ({ x: lm[i].x * width, y: lm[i].y * height });
  const left = p(61), right = p(291);
  const dx = right.x - left.x, dy = right.y - left.y;
  const mouthWidth = Math.hypot(dx, dy);
  if (mouthWidth < 3 || !Number.isFinite(mouthWidth)) return null;
  const angle = Math.atan2(dy, dx), cx = (left.x + right.x) / 2, cy = (left.y + right.y) / 2;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const local = i => { const q = p(i); return { x: ((q.x-cx)*cos+(q.y-cy)*sin)/mouthWidth,
    y: (-(q.x-cx)*sin+(q.y-cy)*cos)/mouthWidth }; };
  const eyeA = p(33), eyeB = p(263), eyeWidth = Math.hypot(eyeB.x-eyeA.x, eyeB.y-eyeA.y);
  if (eyeWidth < 5) return null;
  const eyeAngle = Math.atan2(eyeB.y-eyeA.y, eyeB.x-eyeA.x);
  const ey = i => { const q = p(i); return (-(q.x-cx)*Math.sin(eyeAngle)+(q.y-cy)*Math.cos(eyeAngle))/mouthWidth; };
  const upper = local(0), lower = local(17);
  const innerUp = local(13), innerDown = local(14);
  const openness = clamp(innerDown.y - innerUp.y, 0, 1.3);
  const leftOpen = Math.max(0, local(87).y-local(82).y);
  const rightOpen = Math.max(0, local(317).y-local(312).y);
  const outerHeight = Math.max(.025, lower.y-upper.y);
  const cornerLift = clamp((upper.y+lower.y)/2, -.3, .45);
  const widthRatio = clamp(mouthWidth/eyeWidth, .15, 1.5);
  const asymmetry = clamp((ey(291)-ey(61)), -.6, .6);
  // A geometric intensity, deliberately identical for human faces and paintings.
  const smile = clamp((cornerLift+.025)/.23*.7 + clamp((widthRatio-.57)/.38)*.3);
  const profile = PROFILE.map(i => clamp(local(i).y, -.7, .9));
  const metrics = { version: 1, openness, cornerLift, smile, widthRatio, outerHeight,
    asymmetry, openingAsymmetry: clamp(rightOpen-leftOpen, -.7, .7),
    roundness: clamp(openness/(widthRatio || 1), 0, 2),
    ...Object.fromEntries(profile.map((v,i) => ['shape'+i,v])) };
  const coords = OUTER.map(p), ys = coords.map(q => q.y);
  const pose = { x: clamp(cx/width), y: clamp((cy+(upper.y+lower.y)/2*mouthWidth*cos)/height),
    w: clamp(mouthWidth/width), h: clamp((Math.max(...ys)-Math.min(...ys))/height), angle };
  // Center follows the complete outer lip, rather than only the corner line.
  pose.x = clamp((cx-(upper.y+lower.y)/2*mouthWidth*sin)/width);
  const mirroredMetrics = { ...metrics, asymmetry: -asymmetry,
    openingAsymmetry: -metrics.openingAsymmetry };
  for (let i=0;i<5;i++) {
    mirroredMetrics['shape'+i]=metrics['shape'+(4-i)];
    mirroredMetrics['shape'+(5+i)]=metrics['shape'+(9-i)];
  }
  const fore=p(10), chin=p(152), l=p(234), r=p(454);
  const crop={x:(l.x+r.x)/2,eyeY:(eyeA.y+eyeB.y)/2,
    span:Math.max(Math.abs(r.x-l.x)*1.32,eyeWidth*1.78,Math.abs(chin.y-fore.y)*1.12)};
  return { pose, metrics, mirroredMetrics, timestamp, width, height, crop, mouthAspect: outerHeight,
    quality: clamp(eyeWidth/Math.min(width,height)/.25) };
}

/** Deterministic distance. Missing/invalid metrics never count as a match. */
export function compare(actual, target) {
  const required = ['openness','cornerLift','smile','widthRatio','outerHeight','asymmetry'];
  if (!actual || !target || required.some(k => !Number.isFinite(actual[k]) || !Number.isFinite(target[k])))
    return { score: 0, hint: 'صورتت رو روبه‌روی دوربین نگه دار' };
  const axes = [
    ['openness', .28, .30], ['cornerLift', .11, .26], ['smile', .48, .16],
    ['widthRatio', .30, .07], ['outerHeight', .28, .07],
    ['asymmetry', .22, .06], ['openingAsymmetry', .20, .03],
  ];
  let distance = 0, weight = 0;
  for (const [k, tolerance, w] of axes) {
    if (!Number.isFinite(actual[k]) || !Number.isFinite(target[k])) continue;
    distance += Math.min(2, Math.abs(actual[k]-target[k])/tolerance)*w; weight += w;
  }
  let shape = 0, shapeN = 0;
  for (let i=0;i<10;i++) {
    const k='shape'+i;
    if (Number.isFinite(actual[k]) && Number.isFinite(target[k])) { shape += Math.abs(actual[k]-target[k])/.20; shapeN++; }
  }
  if (shapeN) { distance += Math.min(2,shape/shapeN)*.05; weight += .05; }
  let score = Math.round(100*Math.exp(-2.2*(distance/weight)**1.25));
  const openDelta = target.openness-actual.openness, liftDelta = target.cornerLift-actual.cornerLift;
  // A resting mouth must not pass a conspicuous smile, even with similar lip anatomy.
  if ((target.smile>.45 && actual.smile<.20) || (target.openness>.22 && actual.openness<.06)) score=Math.min(score,49);
  let hint = 'همین فرم رو نگه دار';
  if (score<90) {
    if (Math.abs(openDelta)/.28 >= Math.abs(liftDelta)/.11 && Math.abs(openDelta)>.035)
      hint = openDelta>0 ? 'دهنت رو کمی بیشتر باز کن' : 'دهنت رو کمی جمع‌تر کن';
    else if (Math.abs(liftDelta)>.02) hint=liftDelta>0 ? 'گوشه‌های لبت رو بالاتر ببر' : 'لبخندت رو کمی آروم‌تر کن';
    else if (Math.abs(target.asymmetry-actual.asymmetry)>.05) hint='کجی لبخندت رو شبیه تابلو کن';
    else hint=target.smile>actual.smile ? 'لبخندت رو کمی پهن‌تر کن' : 'لبخندت رو کمی جمع‌تر کن';
  }
  return { score: clamp(score,0,100), hint };
}

const layers = new WeakMap();
export function clearOverlay(ctx) {
  const layer=layers.get(ctx);
  if(layer){layer.canvas.width=0;layers.delete(ctx)}
}
function layer(ctx) {
  let s=layers.get(ctx);
  if (!s) {
    const canvas=document.createElement('canvas'); canvas.width=384; canvas.height=384;
    const mask=document.createElement('canvas'); mask.width=384; mask.height=384;
    const g=mask.getContext('2d');
    const gradient=g.createRadialGradient(192,192,0,192,192,192);
    gradient.addColorStop(0,'#fff'); gradient.addColorStop(.71,'#fff');
    gradient.addColorStop(.88,'rgba(255,255,255,.92)'); gradient.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gradient; g.fillRect(0,0,384,384);
    s={canvas,g:canvas.getContext('2d'),mask}; layers.set(ctx,s);
  }
  return s;
}

/** Call AFTER drawing the full artwork each frame. targetPose.h is recommended.
 * Default mirror=true matches a CSS-mirrored selfie preview. Set false for original
 * camera direction. This never mirrors the artwork, and never modifies detection.
 */
export function overlay(ctx,input,detection,targetPose) {
  if (!detection?.pose || !targetPose || !ctx?.canvas) return;
  const [iw,ih]=size(input), p=detection.pose, t=targetPose;
  if (!iw || !ih || ![p.x,p.y,p.w,p.angle,t.x,t.y,t.w,t.angle??0].every(Number.isFinite) || p.w<=0 || t.w<=0) return;
  const cw=ctx.canvas.width,ch=ctx.canvas.height, dw=t.w*cw;
  const sourceWidth=p.w*iw, sourceHeight=Math.max(p.h*ih,sourceWidth*.10);
  // This includes the lips and a narrow skin border; the target's previous lip is
  // fully hidden even when the player opens less than the painted character.
  const scale=dw/sourceWidth;
  const dh=Math.max(sourceHeight*scale,(t.h||0)*ch,dw*.20)*1.70;
  const patchW=dw*1.50, patchH=dh;
  const sw=patchW/scale, sh=patchH/scale, s=layer(ctx), g=s.g;
  g.save(); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,384,384);
  g.translate(192,192); g.scale(384/sw,384/sh); g.rotate(-p.angle);
  g.drawImage(input,-p.x*iw,-p.y*ih,iw,ih); g.restore();
  g.save(); g.globalCompositeOperation='destination-in'; g.drawImage(s.mask,0,0); g.restore();
  ctx.save(); ctx.translate(t.x*cw,t.y*ch); ctx.rotate(t.angle||0);
  if(t.mirror!==false) ctx.scale(-1,1);
  ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  ctx.drawImage(s.canvas,-patchW/2,-patchH/2,patchW,patchH); ctx.restore();
}
