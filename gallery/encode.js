// Local, silent portrait video export. No network or persistent storage.
const WIDTH = 720, HEIGHT = 1280, FPS = 25, STEP = 40000;
const utf8 = new TextEncoder();
const bytes = (...parts) => {
  const arrays = parts.map(p => typeof p === 'string' ? utf8.encode(p) : p);
  const result = new Uint8Array(arrays.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of arrays) { result.set(p, offset); offset += p.length; }
  return result;
};
const u16 = n => new Uint8Array([(n >>> 8) & 255, n & 255]);
const u32 = n => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const zeros = n => new Uint8Array(n);
const box = (name, ...parts) => {
  const body = bytes(...parts);
  return bytes(u32(body.length + 8), name, body);
};
const full = (name, version, flags, ...parts) => box(name,
  new Uint8Array([version, flags >>> 16 & 255, flags >>> 8 & 255, flags & 255]), ...parts);
const matrix = () => bytes(u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000));

// One video track; one chunk; decoding order is encoder output order.
function muxMP4(samples, avcc) {
  const duration = samples.length * STEP;
  const ftyp = box('ftyp', 'isom', u32(0x200), 'isom', 'iso2', 'avc1', 'mp41');
  const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(1000000), u32(duration),
    u32(0x10000), u16(0x100), zeros(10), matrix(), zeros(24), u32(2));
  const tkhd = full('tkhd', 0, 7, u32(0), u32(0), u32(1), u32(0), u32(duration),
    zeros(8), u16(0), u16(0), u16(0), u16(0), matrix(), u32(WIDTH * 65536), u32(HEIGHT * 65536));
  const mdhd = full('mdhd', 0, 0, u32(0), u32(0), u32(1000000), u32(duration), u16(0x55c4), u16(0));
  const hdlr = full('hdlr', 0, 0, u32(0), 'vide', zeros(12), 'Video\0');
  const avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(WIDTH), u16(HEIGHT),
    u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), u16(0xffff), box('avcC', avcc));
  const stsd = full('stsd', 0, 0, u32(1), avc1);
  const stts = full('stts', 0, 0, u32(1), u32(samples.length), u32(STEP));
  const offsets = samples.map((s, i) => s.timestamp - i * STEP);
  const hasOffsets = offsets.some(n => n !== 0);
  const ctts = hasOffsets ? full('ctts', 1, 0, u32(offsets.length),
    ...offsets.map(n => bytes(u32(1), u32(n)))) : zeros(0);
  const stss = full('stss', 0, 0, u32(samples.filter(s => s.key).length),
    ...samples.flatMap((s, i) => s.key ? [u32(i + 1)] : []));
  const stsc = full('stsc', 0, 0, u32(1), u32(1), u32(samples.length), u32(1));
  const stsz = full('stsz', 0, 0, u32(0), u32(samples.length), ...samples.map(s => u32(s.data.length)));
  const makeMoov = offset => {
    const stco = full('stco', 0, 0, u32(1), u32(offset));
    const stbl = box('stbl', stsd, stts, ctts, stss, stsc, stsz, stco);
    const dinf = box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1)));
    const minf = box('minf', full('vmhd', 0, 1, zeros(8)), dinf, stbl);
    return box('moov', mvhd, box('trak', tkhd, box('mdia', mdhd, hdlr, minf)));
  };
  const header = makeMoov(0);
  const moov = makeMoov(ftyp.length + header.length + 8);
  const payloadSize = samples.reduce((n, s) => n + s.data.length, 0);
  return new File([ftyp, moov, u32(payloadSize + 8), utf8.encode('mdat'), ...samples.map(s => s.data)],
    'misswake-story.mp4', { type: 'video/mp4' });
}

function abortError() { return new DOMException('ذخیرهٔ ویدئو لغو شد.', 'AbortError'); }

function makeGuard(signal, timeout) {
  let fail, reason, timer;
  const pending = new Promise((_, reject) => { fail = reject; });
  // Keep the rejection handled even between awaited encoder operations.
  pending.catch(() => {});
  const stop = error => { if (!reason) { reason = error; fail(error); } };
  const aborted = () => stop(abortError());
  if (signal?.aborted) aborted();
  else signal?.addEventListener('abort', aborted, { once: true });
  timer = setTimeout(() => stop(new Error('ساخت ویدئو بیش از حد طول کشید؛ دوباره امتحان کن.')), timeout);
  return {
    check() { if (reason) throw reason; },
    race(promise) { this.check(); return Promise.race([promise, pending]); },
    stop,
    dispose() { clearTimeout(timer); signal?.removeEventListener('abort', aborted); }
  };
}

async function encodeAVC(canvas, paint, count, guard, progress) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  let config;
  // Baseline AVC level 3.1 covers 720x1280 at 25 fps and avoids B frames.
  for (const codec of ['avc1.42E01F', 'avc1.42001F']) {
    try {
      const candidate = { codec, width: WIDTH, height: HEIGHT, bitrate: 3000000,
        framerate: FPS, latencyMode: 'realtime', avc: { format: 'avc' } };
      if ((await guard.race(VideoEncoder.isConfigSupported(candidate))).supported) { config = candidate; break; }
    } catch (error) { guard.check(); }
  }
  if (!config) return null;
  const samples = [];
  let avcc, encoder, paintFailure, rejectCodec;
  const codecFailure = new Promise((_, reject) => { rejectCodec = reject; });
  codecFailure.catch(() => {});
  const flush = () => guard.race(Promise.race([encoder.flush(), codecFailure]));
  try {
    encoder = new VideoEncoder({
      output(chunk, metadata) {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        samples.push({ data, timestamp: chunk.timestamp, key: chunk.type === 'key' });
        if (metadata?.decoderConfig?.description) avcc = new Uint8Array(metadata.decoderConfig.description).slice();
      },
      error(error) { rejectCodec(error); }
    });
    encoder.configure(config);
    for (let n = 0; n < count; n++) {
      guard.check();
      try { paint(canvas, n / FPS); } catch (error) { paintFailure = error; throw error; }
      const frame = new VideoFrame(canvas, { timestamp: n * STEP, duration: STEP });
      try { encoder.encode(frame, { keyFrame: n % 50 === 0 }); } finally { frame.close(); }
      // Bound the codec queue and yield so cancel/UI events are processed.
      if (encoder.encodeQueueSize >= 4) await flush();
      if (n % 4 === 3) await guard.race(new Promise(resolve => setTimeout(resolve, 0)));
      progress((n + 1) / count * 0.96);
    }
    await flush();
    if (!avcc || samples.length !== count || !samples[0]?.key) throw new Error('خروجی ویدئو کامل نشد.');
    const ordered = [...samples].sort((a, b) => a.timestamp - b.timestamp);
    if (ordered.some((s, i) => s.timestamp !== i * STEP)) throw new Error('زمان‌بندی ویدئو کامل نشد.');
    return muxMP4(samples, avcc);
  } catch (error) {
    guard.check();
    if (paintFailure) throw paintFailure;
    return null;
  } finally { if (encoder && encoder.state !== 'closed') encoder.close(); }
}

async function recordCanvas(canvas, paint, count, guard, progress) {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    throw new Error('این مرورگر امکان ذخیرهٔ ویدئو ندارد؛ در Safari یا Chrome به‌روز امتحان کن.');
  }
  const types = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'];
  const supportedTypes = types.filter(type => MediaRecorder.isTypeSupported(type));
  if (!supportedTypes.length) throw new Error('این مرورگر فرمت مناسبی برای ذخیرهٔ ویدئو ندارد.');
  let stream, recorder, timer, rejectDone, mimeType;
  const chunks = [];
  const hidden = () => {
    if (document.hidden) guard.stop(new Error('برای ذخیرهٔ ویدئو صفحه را باز نگه دار و دوباره امتحان کن.'));
  };
  try {
    hidden(); guard.check();
    paint(canvas, 0);
    stream = canvas.captureStream(FPS);
    for (const candidate of supportedTypes) {
      try {
        recorder = new MediaRecorder(stream, { mimeType: candidate, videoBitsPerSecond: 3000000 });
        mimeType = candidate;
        break;
      } catch (_) { /* Some platforms advertise a type they cannot instantiate. */ }
    }
    if (!recorder) throw new Error('این مرورگر نتوانست ضبط ویدئو را شروع کند.');
    const done = new Promise((resolve, reject) => {
      rejectDone = reject;
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = resolve;
      recorder.onerror = event => reject(event.error || new Error('ذخیرهٔ ویدئو متوقف شد.'));
    });
    done.catch(() => {});
    document.addEventListener('visibilitychange', hidden);
    recorder.start(250);
    const start = performance.now();
    for (let n = 1; n < count; n++) {
      await guard.race(new Promise(resolve => { timer = setTimeout(resolve, Math.max(0, start + n * 1000 / FPS - performance.now())); }));
      paint(canvas, n / FPS);
      progress(n / count * 0.96);
    }
    await guard.race(new Promise(resolve => { timer = setTimeout(resolve, Math.max(0, start + count * 1000 / FPS - performance.now())); }));
    recorder.stop();
    await guard.race(done);
    if (!chunks.length) throw new Error('فایل ویدئو ساخته نشد؛ دوباره امتحان کن.');
    const actualType = recorder.mimeType || mimeType;
    return new File(chunks, actualType.includes('mp4') ? 'misswake-story.mp4' : 'misswake-story.webm', { type: actualType });
  } finally {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', hidden);
    if (recorder?.state !== 'inactive' && recorder) { try { recorder.stop(); } catch (_) {} }
    stream?.getTracks().forEach(track => track.stop());
    if (recorder) recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
    rejectDone?.(abortError());
  }
}

export async function exportStory({ paint, duration = 7.6, signal, onProgress } = {}) {
  if (typeof paint !== 'function') throw new TypeError('تابع ترسیم ویدئو لازم است.');
  if (!Number.isFinite(duration) || duration <= 0 || duration > 60) throw new RangeError('زمان ویدئو باید بین صفر و ۶۰ ثانیه باشد.');
  const count = Math.max(1, Math.round(duration * FPS));
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const progress = value => { try { onProgress?.(value); } catch (_) {} };
  const guard = makeGuard(signal, Math.max(30000, count / FPS * 1000 + 20000));
  try {
    guard.check(); progress(0);
    let file = await encodeAVC(canvas, paint, count, guard, progress);
    guard.check();
    if (!file) file = await recordCanvas(canvas, paint, count, guard, progress);
    guard.check(); progress(1);
    return file;
  } finally {
    guard.dispose();
    canvas.width = canvas.height = 1;
  }
}
