/**
 * Stateless story painter. All images are supplied by the caller; this module
 * neither captures nor retains them. Load Vazirmatn before the first paint.
 * Timeline: 0–2 ten exact cuts; 2–2.3 freeze; 2.3–4.2 reveal; 4.2–7.6 hold.
 */
export const DURATION = 7.6;

const W = 720;
const H = 1280;
const INK = '#101e32';
const CREAM = '#fff6e6';
const GOLD = '#d9bf85';
const FONT = 'Morabba, Tahoma, sans-serif';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const progress = (t, a, b) => clamp((t - a) / (b - a));
const ease = p => p * p * (3 - 2 * p);
const lerp = (a, b, p) => a + (b - a) * p;
const fa = value => String(value).replace(/[0-9]/g, n => '۰۱۲۳۴۵۶۷۸۹'[n]);

function box(ctx, x, y, w, h, r = 0) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function type(ctx, text, x, y, size, weight = 600, color = CREAM, maxWidth) {
  ctx.save();
  ctx.font = `${weight>=600?900:400} ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.direction = 'rtl';
  ctx.fillStyle = color;
  // Fit whole joined Persian words; never animate individual letters.
  if (maxWidth && ctx.measureText(text).width > maxWidth) {
    size *= maxWidth / ctx.measureText(text).width;
    ctx.font = `${weight>=600?900:400} ${size}px ${FONT}`;
  }
  ctx.fillText(text, x, y);
  ctx.restore();
}

function titleLines(ctx, text, x, y, width) {
  ctx.save();
  ctx.font = `900 30px ${FONT}`;
  const words = String(text || '').trim().split(/\s+/);
  const lines = [''];
  for (const word of words) {
    const last = lines.length - 1;
    const next = lines[last] ? `${lines[last]} ${word}` : word;
    if (ctx.measureText(next).width > width && lines[last]) lines.push(word);
    else lines[last] = next;
  }
  // Titles in the supplied gallery are short. Preserve longer caller titles
  // as two fitted lines rather than silently truncating the artwork's name.
  const first = lines[0];
  const second = lines.slice(1).join(' ');
  type(ctx, first, x, y, 30, 600, CREAM, width);
  if (second) type(ctx, second, x, y + 38, 30, 600, CREAM, width);
  ctx.restore();
}

function imageSize(img) {
  return [img?.naturalWidth || img?.videoWidth || img?.width || 0,
    img?.naturalHeight || img?.videoHeight || img?.height || 0];
}

function cover(ctx, img, x, y, w, h) {
  const [iw, ih] = imageSize(img);
  if (!iw || !ih) {
    ctx.fillStyle = '#20344b';
    ctx.fillRect(x, y, w, h);
    return;
  }
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  // Inputs are already mirrored 3:4 face crops. Do not mirror a second time,
  // crop into the eyes/mouth, or manipulate the person's expression.
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function background(ctx) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  const light = ctx.createRadialGradient(360, 480, 40, 360, 480, 790);
  light.addColorStop(0, '#243b53');
  light.addColorStop(0.65, '#14243a');
  light.addColorStop(1, '#0c1829');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  // Static architectural lines, inexpensive and deliberately low contrast.
  ctx.strokeStyle = 'rgba(217,191,133,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(30, 1128);
  ctx.lineTo(30, 366);
  ctx.bezierCurveTo(30, -18, 690, -18, 690, 366);
  ctx.lineTo(690, 1128);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(217,191,133,0.045)';
  ctx.beginPath();
  ctx.moveTo(45, 1146);
  ctx.lineTo(45, 369);
  ctx.bezierCurveTo(45, 8, 675, 8, 675, 369);
  ctx.lineTo(675, 1146);
  ctx.stroke();
  // Fixed grain-like marks: no random state, canvas readback or image cache.
  ctx.fillStyle = 'rgba(255,244,218,0.035)';
  for (let i = 0; i < 80; i++) {
    const x = (i * 193 + 23) % W;
    const y = (i * 257 + 89) % H;
    ctx.fillRect(x, y, 1, 1);
  }
}

function portrait(ctx, img, x, y, w, h, goldAmount = 0) {
  ctx.save();
  // Small offset shadow is cheaper than a full-resolution blurred shadow.
  ctx.fillStyle = 'rgba(0,0,0,.24)';
  box(ctx, x - 12, y - 6, w + 24, h + 24, 5);
  ctx.fill();
  const metal = ctx.createLinearGradient(x, y, x + w, y + h);
  metal.addColorStop(0, goldAmount ? '#f0d7a2' : '#b8af97');
  metal.addColorStop(0.35, goldAmount ? '#b79861' : '#7b7f7e');
  metal.addColorStop(0.7, goldAmount ? '#e9d4a9' : '#b8af97');
  metal.addColorStop(1, goldAmount ? '#a98954' : '#777c7e');
  ctx.fillStyle = metal;
  box(ctx, x - 9, y - 9, w + 18, h + 18, 3);
  ctx.fill();
  ctx.fillStyle = '#091524';
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  cover(ctx, img, x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,246,223,.52)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 9.5, y - 9.5, w + 19, h + 19);
  ctx.restore();
}

function traceFrame(ctx, x, y, w, h, p) {
  if (p <= 0) return;
  ctx.save();
  const perimeter = 2 * (w + h);
  ctx.strokeStyle = '#f9e5b9';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'square';
  ctx.setLineDash([perimeter * p, perimeter + 1]);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.stroke();
  ctx.restore();
}

function ornaments(ctx, x, y, w, h, opacity) {
  if (opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  for (const [px, py, dx, dy] of [
    [x, y, 1, 1], [x + w, y, -1, 1],
    [x, y + h, 1, -1], [x + w, y + h, -1, -1]
  ]) {
    ctx.beginPath();
    ctx.moveTo(px, py + dy * 18);
    ctx.lineTo(px, py);
    ctx.lineTo(px + dx * 18, py);
    ctx.stroke();
  }
  ctx.restore();
}

function logo(ctx, img, y, alpha) {
  const [iw, ih] = imageSize(img);
  if (!iw || !ih || alpha <= 0) return;
  const scale = Math.min(253 / iw, 52 / ih);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(img, (W - iw * scale) / 2, y, iw * scale, ih * scale);
  ctx.restore();
}

function signature(ctx, image, amount) {
  ctx.save();
  ctx.globalAlpha=amount;
  logo(ctx,image,1038,1);
  ctx.direction='ltr';
  ctx.textAlign='center';
  ctx.textBaseline='alphabetic';
  ctx.font='600 25px Arial, sans-serif';
  ctx.fillStyle=GOLD;
  ctx.fillText('@misswakeiran',360,1118);
  ctx.restore();
}

function demoMark(ctx, demo) {
  if (!demo) return;
  ctx.fillStyle = 'rgba(255,246,230,.07)';
  box(ctx, 55, 121, 104, 39, 20);
  ctx.fill();
  type(ctx, 'تمرینی', 107, 148, 22, 500, '#e0d4be');
}

/** Draw a complete frame synchronously. No playback, capture or storage. */
export function paint(canvas, t, data) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.width || !canvas.height) return;
  data = data || {};
  t = clamp(Number.isFinite(t) ? t : 0, 0, DURATION);
  const scores = data.scores || [];
  const shots = data.shots || [];
  const gallery = data.gallery || [];
  const best = Number.isInteger(data.best) && data.best >= 0 && data.best < 10
    ? data.best : scores.reduce((a, v, i) => v > (scores[a] ?? -1) ? i : a, 0);
  const selected = gallery[best] || {};
  const rawScore = scores[best];
  const score = Number.isFinite(rawScore) ? clamp(Math.round(rawScore), 0, 100) : null;

  ctx.save();
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.setLineDash([]);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  background(ctx);

  if (t < 2) {
    // Multiplication gives exact 0.2 s boundaries without dividing by the
    // inexact binary representation of 0.2. The tenth cut is [1.8, 2).
    const index = Math.min(9, Math.floor(t * 5));
    const phase = t * 5 - index;
    signature(ctx,data.logo,1);
    type(ctx, 'گالری لبخند', 360, 212, 43, 700);
    ctx.strokeStyle = 'rgba(217,191,133,.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(284, 242);
    ctx.lineTo(436, 242);
    ctx.stroke();
    portrait(ctx, shots[index], 150, 302, 420, 560);
    // Motion lives on the frame, never in a zoom into the person's face.
    ornaments(ctx, 132, 284, 456, 596, 0.45 + phase * 0.45);
    type(ctx, `${fa(index + 1)} از ۱۰`, 360, 955, 51, 700, GOLD);
    ctx.save();
    for (let n = 0; n < 10; n++) {
      ctx.fillStyle = n === index ? '#f1d8a4' : n < index ? '#8c805f' : '#354253';
      box(ctx, 186 + n * 35, 990, 25, 4, 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    const move = ease(progress(t, 2.3, 3.35));
    const reveal = ease(progress(t, 2.62, 3.5));
    const lettering = ease(progress(t, 3.25, 4.08));
    const oldType = 1 - ease(progress(t, 2.3, 2.7));
    const faceX = lerp(150, 390, move);
    const faceY = lerp(302, 390, move);
    const faceW = lerp(420, 264, move);
    const faceH = faceW * 4 / 3;

    if (oldType > 0) {
      ctx.save();
      ctx.globalAlpha = oldType;
      type(ctx, 'گالری لبخند', 360, 212, 43, 700);
      ctx.restore();
    }
    // The painting arrives first behind the moving portrait.
    if (reveal > 0) {
      ctx.save();
      ctx.globalAlpha = reveal;
      portrait(ctx, selected.img, lerp(90, 66, reveal), 390, 264, 352, 1);
      ctx.restore();
    }
    portrait(ctx, shots[best], faceX, faceY, faceW, faceH, 1);
    traceFrame(ctx, faceX - 13, faceY - 13, faceW + 26, faceH + 26,
      ease(progress(t, 2.02, 3.18)));
    ornaments(ctx, faceX - 20, faceY - 20, faceW + 40, faceH + 40,
      ease(progress(t, 2.1, 3.35)));

    if (lettering > 0) {
      ctx.save();
      ctx.globalAlpha = lettering;
      const rise = 16 * (1 - lettering);
      type(ctx, 'با میسویک،', 360, 213 + rise, 44, 600, GOLD);
      type(ctx, 'چشمات هم می‌خنده!', 360, 282 + rise, 53, 800, CREAM, 604);
      // One shared line joins the two museum labels without crossing faces.
      ctx.fillStyle = 'rgba(217,191,133,.28)';
      ctx.fillRect(66, 779, 264, 1);
      ctx.fillRect(390, 779, 264, 1);
      type(ctx, data.sample?'لبخند نمونه':'بهترین لبخندت', 522, 822, 30, 600, GOLD, 260);
      titleLines(ctx, selected.title, 198, 822, 272);

      ctx.fillStyle = 'rgba(255,246,230,.045)';
      box(ctx, 208, 903, 304, 108, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(217,191,133,.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      const scoreText = score === null ? '—' : score === 0 ? 'صفر' : fa(score);
      type(ctx, scoreText, 360, 958, score === 0 ? 49 : 61, 800, GOLD);
      type(ctx, 'امتیاز شباهت از ۱۰۰', 360, 994, 25, 500, CREAM);
      ctx.restore();
    }
    signature(ctx,data.logo,1);
  }
  demoMark(ctx, data.demo);
  ctx.restore();
}
