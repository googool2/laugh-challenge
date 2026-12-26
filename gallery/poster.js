/** Local-only, stateless 1080 × 1920 story composition. */
const W = 1080, H = 1920;
const FONT = 'Morabba, Tahoma, sans-serif';
const CREAM = '#fff6e6', GOLD = '#d9bf85';
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);

function size(image) {
  return [image?.naturalWidth || image?.videoWidth || image?.width || 0,
    image?.naturalHeight || image?.videoHeight || image?.height || 0];
}
function text(ctx, value, x, y, px, weight = 400, color = CREAM, width = 900) {
  ctx.save();
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `${weight} ${px}px ${FONT}`;
  const measured = ctx.measureText(String(value)).width;
  if (measured > width) ctx.font = `${weight} ${px * width / measured}px ${FONT}`;
  ctx.fillStyle = color; ctx.fillText(String(value), x, y); ctx.restore();
}
function roundBox(ctx, x, y, w, h, radius) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius);
}
function frame(ctx, image, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = '#020811'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#091524'; ctx.fillRect(x - 9, y - 9, w + 18, h + 18);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  const metal = ctx.createLinearGradient(x, y, x + w, y + h);
  metal.addColorStop(0, '#f2dfb6'); metal.addColorStop(.35, '#9e8050');
  metal.addColorStop(.68, '#e8cea0'); metal.addColorStop(1, '#a98e5d');
  ctx.fillStyle = metal; ctx.fillRect(x - 7, y - 7, w + 14, h + 14);
  ctx.fillStyle = '#091524'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  const [iw, ih] = size(image);
  if (iw && ih) {
    // Both destinations retain the supplied canvas ratio: portrait 3:4 and
    // square 1:1. No face zoom, second mirroring, or expression changes.
    const scale = Math.min(w / iw, h / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  ctx.strokeStyle = 'rgba(255,244,218,.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(x - 7.5, y - 7.5, w + 15, h + 15);
  ctx.restore();
}

/** Images and fonts must be loaded by the caller before invoking this painter.
 * `round` is optional metadata; it never changes the selected supplied images.
 * Caller may export canvas.toBlob(callback, 'image/jpeg', 0.94).
 */
export function drawPoster(canvas, {photo, painting, title = '', score, color = '#b7ef72', logo, round} = {}) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#101e32'; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(540, 770, 80, 540, 770, 1200);
  glow.addColorStop(0, '#263e55'); glow.addColorStop(.6, '#14263c'); glow.addColorStop(1, '#0b1728');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  // Quiet gallery architecture, leaving all imagery unobstructed.
  ctx.strokeStyle = 'rgba(217,191,133,.13)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(65, 1690); ctx.lineTo(65, 490);
  ctx.bezierCurveTo(65, 40, 1015, 40, 1015, 490); ctx.lineTo(1015, 1690); ctx.stroke();

  const [lw, lh] = size(logo);
  if (lw && lh) {
    const sw = 282, sh = sw * lh / lw;
    ctx.drawImage(logo, (W - sw) / 2, 135, sw, sh);
  }
  text(ctx, 'با میسویک، چشمات هم می‌خنده!', 540, 231, 43, 900, CREAM, 940);
  text(ctx, title, 540, 284, 32, 400, GOLD, 840);

  // Original composite above, the user's complete square selfie below.
  frame(ctx, painting, 252, 320, 576, 768);
  frame(ctx, photo, 240, 1146, 600, 600);

  // A bright museum label lives beside the image; neither face is covered.
  const value = Number.isFinite(score) ? Math.min(100, Math.max(0, Math.round(score))) : null;
  const badgeColor = /^#[0-9a-f]{6}$/i.test(color) ? color : '#b7ef72';
  ctx.fillStyle = badgeColor;
  roundBox(ctx, 55, 889, 162, 164, 24); ctx.fill();
  text(ctx, value === null ? '—' : fa(value), 136, 974, 68, 900, '#101e32', 140);
  text(ctx, 'از ۱۰۰', 136, 1014, 25, 400, '#101e32', 136);
  text(ctx, 'شباهت لبخند', 136, 1082, 22, 400, GOLD, 170);

  // Small typographic bridge, placed in the gap between the two frames.
  text(ctx, 'لبخند من', 540, 1127, 24, 400, GOLD, 550);
  ctx.save(); ctx.direction = 'ltr'; ctx.textAlign = 'center';
  ctx.font = '400 31px Arial, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText('@misswakeiran', 540, 1810); ctx.restore();
  ctx.restore();
  return canvas;
}
