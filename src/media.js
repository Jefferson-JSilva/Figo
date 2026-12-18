import {
  Input,
  ALL_FORMATS,
  BlobSource,
  CanvasSink,
  AudioBufferSink,
  Output,
  AudioBufferSource,
  OggOutputFormat,
  BufferTarget,
} from "mediabunny";

export function square(n = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  return c;
}
export async function photo(file) {
  if (file.size > 48 * 1024 ** 2)
    throw Error("Escolha uma imagem de até 48 MB.");
  const img = await createImageBitmap(file);
  if (Math.max(img.width, img.height) < 2048) return img;
  const result = await createImageBitmap(img, {
    resizeWidth: Math.max(
      1,
      Math.round((2048 * img.width) / Math.max(img.width, img.height)),
    ),
    resizeQuality: "high",
  });
  img.close();
  return result;
}
// Remove apenas o fundo parecido com os cantos e ligado às bordas.
export function cut(img) {
  const c = square(img.width);
  c.height = img.height;
  const g = c.getContext("2d"),
    w = c.width,
    h = c.height;
  g.drawImage(img, 0, 0);
  const frame = g.getImageData(0, 0, w, h),
    d = frame.data,
    q = new Int32Array(w * h);
  for (const corner of [0, w - 1, w * (h - 1), w * h - 1]) {
    const [r, b, a] = d.slice(corner * 4, corner * 4 + 3);
    let end = 0;
    function visit(i) {
      const k = i * 4;
      if (d[k + 3] && Math.hypot(d[k] - r, d[k + 1] - b, d[k + 2] - a) < 62) {
        d[k + 3] = 0;
        q[end++] = i;
      }
    }
    visit(corner);
    for (let j = 0; j < end; j++) {
      const i = q[j];
      if (i % w) visit(i - 1);
      if (i % w < w - 1) visit(i + 1);
      visit(i - w);
      visit(i + w);
    }
  }
  g.putImageData(frame, 0, 0);
  return c;
}
export function draw(c, img, { zoom = 1, x = 0, y = 0, line = false } = {}) {
  const n = c.width,
    s = ((n - (20 * n) / 512) * zoom) / Math.max(img.width, img.height);
  const g = c.getContext("2d"),
    w = img.width * s,
    h = img.height * s;
  g.clearRect(0, 0, n, n);
  g.imageSmoothingQuality = "high";
  const paint = (dx, dy) =>
    g.drawImage(img, (n - w) / 2 + x * n + dx, (n - h) / 2 + y * n + dy, w, h);
  g.save();
  g.beginPath();
  g.rect(2, 2, n - 4, n - 4);
  g.clip();
  if (line) {
    for (let i = 0; i < 24; i++)
      paint(8 * Math.sin((i * Math.PI) / 12), 8 * Math.cos((i * Math.PI) / 12));
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "white";
    g.fillRect(0, 0, n, n);
    g.globalCompositeOperation = "source-over";
  }
  paint(0, 0);
  g.restore();
}
function encode(c, q) {
  return new Promise((ok, no) =>
    c.toBlob(
      (b) =>
        b?.type === "image/webp"
          ? ok(b)
          : no(Error("WebP indisponível. Atualize o WebView.")),
      "image/webp",
      q,
    ),
  );
}
export async function still(c) {
  const px = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  if (!px.some((a, i) => i % 4 === 3 && a))
    throw Error("Imagem vazia. Ajuste o enquadramento ou restaure o fundo.");
  for (const q of [0.98, 0.92, 0.84, 0.75, 0.6, 0.45, 0.3]) {
    const b = await encode(c, q);
    if (b.size <= (c.width === 96 ? 50 : 100) * 1024) return b;
  }
  throw Error("A imagem ficou pesada. Reduza o zoom.");
}
export const input = (file) =>
  new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
export async function video(file) {
  const source = input(file);
  const t = await source.getPrimaryVideoTrack();
  if (!t || !(await t.canDecode()))
    throw Error("Vídeo incompatível. Tente MP4 H.264 e atualize o WebView.");
  const start = await t.getFirstTimestamp(),
    duration = (await t.computeDuration()) - start;
  if (!Number.isFinite(duration) || duration < 0.1 || duration > 3600)
    throw Error("Use um vídeo entre 0,1 segundo e uma hora.");
  const sink = new CanvasSink(t, {
    width: Math.max(
      1,
      Math.round(
        (1024 * t.displayWidth) / Math.max(t.displayWidth, t.displayHeight),
      ),
    ),
    poolSize: 3,
  });
  const audio = await source.getPrimaryAudioTrack();
  const measured = await t
    .computePacketStats(100)
    .then((stats) => stats.averagePacketRate)
    .catch(() => 30);
  const rate =
    Number.isFinite(measured) && measured > 0
      ? Math.min(30, Math.max(1, Math.round(measured)))
      : 30;
  return {
    source,
    sink,
    rate,
    start,
    duration,
    audio: audio && (await audio.canDecode()) ? audio : null,
  };
}
export async function sound(track, start, ms) {
  const frames = Math.min(478080, Math.round(ms * 48));
  const ctx = new OfflineAudioContext(1, frames, 48000);
  let any = false;
  for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(
    start,
    start + frames / 48000,
  )) {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(ctx.destination);
    node.start(Math.max(0, timestamp - start), Math.max(0, start - timestamp));
    any = true;
  }
  if (!any)
    throw Error(
      "Sem áudio nesse trecho. Desmarque o som ou escolha outro áudio.",
    );
  const pcm = await ctx.startRendering();
  const target = new BufferTarget(),
    output = new Output({ format: new OggOutputFormat(), target });
  const src = new AudioBufferSource({ codec: "opus", bitrate: 32000 });
  output.addAudioTrack(src);
  await output.start();
  await src.add(pcm);
  await output.finalize();
  const blob = new Blob([target.buffer], { type: "audio/ogg" });
  await checkSound(blob);
  return blob;
}
const str = (a) => String.fromCharCode(...a);
export async function checkSound(blob) {
  const a = new Uint8Array(await blob.arrayBuffer()),
    v = new DataView(a.buffer);
  const fail = () => {
    throw Error(
      "Som inválido. Use Opus mono contínuo de até 10 s e 256 KB ou salve sem som.",
    );
  };
  if (a.length > 262144 || a.length < 48) fail();
  let i = 0,
    seq = 0,
    total = 0,
    skip = 0,
    eos = false;
  while (i < a.length) {
    if (
      eos ||
      i + 27 > a.length ||
      str(a.slice(i, i + 4)) !== "OggS" ||
      v.getUint32(i + 18, true) !== seq++
    )
      fail();
    const count = a[i + 26],
      gran = Number(v.getBigUint64(i + 6, true));
    eos = !!(a[i + 5] & 4);
    let j = i + 27 + count;
    for (let k = 0; k < count; k++) {
      let size = a[i + 27 + k];
      while (a[i + 27 + k] === 255 && k + 1 < count) size += a[i + 27 + ++k];
      if (j + size > a.length) fail();
      if (seq === 1) {
        if (str(a.slice(j, j + 8)) !== "OpusHead" || a[j + 9] !== 1) fail();
        skip = v.getUint16(j + 10, true);
      } else if (seq === 2) {
        if (str(a.slice(j, j + 8)) !== "OpusTags") fail();
      } else {
        const toc = a[j],
          cfg = toc >> 3;
        const samples =
          cfg >= 16
            ? 120 << (cfg & 3)
            : cfg >= 12
              ? 480 << (cfg & 1)
              : [480, 960, 1920, 2880][cfg & 3];
        total += samples * [1, 2, 2, a[j + 1] & 63][toc & 3];
      }
      j += size;
    }
    if (
      gran > 480000 + skip ||
      gran > total ||
      (!eos && gran !== total) ||
      (eos && (gran <= skip || total - gran > 5760))
    )
      fail();
    i = j;
  }
  if (!eos || seq < 3) fail();
}
const le = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
function chunk(id, parts) {
  const body = new Blob(parts);
  return new Blob([
    id,
    new Uint8Array([...le(body.size), 0]),
    body,
    new Uint8Array(body.size % 2),
  ]);
}
// Quality, working resolution and relative encoded cost. The WebP canvas
// stays at 512 px. The last column only guides retries, never validation.
const detail = [
  [0.88, 512, 1],
  [0.7, 512, 0.72],
  [0.5, 512, 0.55],
  [0.32, 448, 0.41],
  [0.21, 352, 0.32],
  [0.13, 288, 0.25],
  [0.08, 224, 0.19],
  [0.05, 160, 0.14],
  [0.02, 112, 0.1],
];
const priorities = {
  smooth: [
    [30, 0],
    [30, 1],
    [30, 2],
    [30, 3],
    [30, 4],
    [30, 5],
    [30, 6],
    [30, 7],
    [24, 7],
    [24, 8],
    [20, 8],
    [18, 8],
    [15, 8],
    [12, 8],
    [10, 8],
    [8, 8],
  ],
  balanced: [
    [30, 0],
    [30, 1],
    [30, 2],
    [24, 2],
    [24, 3],
    [20, 3],
    [20, 4],
    [18, 4],
    [15, 5],
    [12, 6],
    [10, 7],
    [8, 8],
  ],
  sharp: [
    [30, 0],
    [24, 0],
    [20, 0],
    [18, 1],
    [15, 1],
    [12, 1],
    [10, 1],
    [8, 1],
    [8, 2],
    [6, 2],
    [6, 3],
    [6, 4],
    [6, 5],
  ],
};
const LIMIT = 500 * 1024;
function plans(mode, rate) {
  const choices = [];
  for (const [cap, level] of priorities[mode]) {
    const fps = Math.min(cap, rate);
    // Avoid retrying the same or a more expensive plan for low-FPS sources.
    if (choices.some((p) => p.fps <= fps && p.level >= level)) continue;
    const [quality, side, cost] = detail[level];
    choices.push({ fps, quality, side, level, cost: cost * fps });
  }
  return choices;
}

// Compare with the last transmitted pixels. A slow colour change accumulates
// against that reference until it is visible. Always preserve alpha changes.
function changedRect(prev, rgba, threshold) {
  let l = 512,
    t = 512,
    r = -1,
    b = -1;
  const words = new Uint32Array(rgba.buffer);
  for (let y = 0; y < 512; y++) {
    const row = y * 512;
    for (let x = 0; x < 512; x++) {
      const i = row + x,
        a = words[i],
        z = prev[i];
      if (a === z) continue;
      if (
        a >>> 24 === z >>> 24 &&
        Math.abs((a & 255) - (z & 255)) <= threshold &&
        Math.abs(((a >>> 8) & 255) - ((z >>> 8) & 255)) <= threshold &&
        Math.abs(((a >>> 16) & 255) - ((z >>> 16) & 255)) <= threshold
      )
        continue;
      if (x < l) l = x;
      if (x > r) r = x;
      if (y < t) t = y;
      b = y;
    }
  }
  if (r < 0) return null;
  // WebP stores offsets in multiples of two. Align to compressor blocks
  // and include a small margin around the motion to limit seams.
  l = Math.max(0, l - 2) & ~15;
  t = Math.max(0, t - 2) & ~15;
  r = Math.min(512, (r + 18) & ~15);
  b = Math.min(512, (b + 18) & ~15);
  for (let y = t; y < b; y++) {
    const start = y * 512 + l;
    prev.set(words.subarray(start, y * 512 + r), start);
  }
  return { x: l, y: t, w: r - l, h: b - t };
}
async function payload(c, q) {
  const blob = await encode(c, q);
  const buffer = await blob.arrayBuffer(),
    a = new Uint8Array(buffer),
    view = new DataView(buffer);
  const parts = [];
  for (let pos = 12; pos + 8 <= a.length;) {
    const name = str(a.slice(pos, pos + 4)),
      size = view.getUint32(pos + 4, true);
    const end = pos + 8 + size + (size % 2);
    if (end > a.length) throw Error("WebP incompleto. Tente outro trecho.");
    if (["ALPH", "VP8 ", "VP8L"].includes(name))
      parts.push(a.subarray(pos, end));
    pos = end;
  }
  return new Blob(parts);
}
function packFrames(frames, ms) {
  const parts = [
    chunk("VP8X", [new Uint8Array([18, 0, 0, 0, ...le(511), ...le(511)])]),
    chunk("ANIM", [new Uint8Array(6)]),
  ];
  for (let i = 0; i < frames.length; i++) {
    const { x, y, w, h, at, data } = frames[i],
      dt = (frames[i + 1]?.at ?? ms) - at;
    // Replace this rectangle, including transparent pixels. Preserve the rest.
    parts.push(
      chunk("ANMF", [
        new Uint8Array([
          ...le(x / 2),
          ...le(y / 2),
          ...le(w - 1),
          ...le(h - 1),
          ...le(dt),
          2,
        ]),
        data,
      ]),
    );
  }
  return new Blob([chunk("RIFF", ["WEBP", ...parts])], { type: "image/webp" });
}
export async function animation(v, opts, ms, progress) {
  const mode = opts.mode ?? "smooth",
    choices = plans(mode, v.rate);
  const full = square(),
    scaled = square(),
    patch = square();
  const ctx = full.getContext("2d", { willReadFrequently: true });
  const prev = new Uint32Array(512 * 512);
  const start = v.start + opts.from;
  let attempt = 0;
  for (let trial = 0; trial < choices.length; trial++) {
    attempt++;
    const { fps, side, quality, cost, level } = choices[trial];
    const n = Math.max(2, Math.round((ms * fps) / 1000));
    if (scaled.width !== side) scaled.width = scaled.height = side;
    prev.fill(0);
    const frames = [];
    let size = 44,
      lastStamp = -Infinity,
      i = 0,
      ratio = 0;
    // Sample near the middle of each interval to absorb timestamp rounding.
    // The first frame is always the one chosen at the cut.
    const times = Array.from(
      { length: n },
      (_, k) => start + ((k ? k + 0.5 : 0) * ms) / n / 1000,
    );
    for await (const frame of v.sink.canvasesAtTimestamps(times)) {
      progress(i / n, fps, attempt);
      if (!frame) throw Error("Quadro indisponível. Mude o corte.");
      const at = Math.round((i++ * ms) / n);
      if (frame.timestamp === lastStamp) continue;
      lastStamp = frame.timestamp;
      if (side === 512) draw(full, frame.canvas, opts);
      else {
        draw(scaled, frame.canvas, opts);
        ctx.clearRect(0, 0, 512, 512);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(scaled, 0, 0, 512, 512);
      }
      const rect = changedRect(
        prev,
        ctx.getImageData(0, 0, 512, 512).data,
        level < 2 ? 2 : 5,
      );
      if (!rect && frames.length) continue;
      const { x, y, w, h } = rect ?? { x: 0, y: 0, w: 16, h: 16 };
      if (patch.width !== w || patch.height !== h) {
        patch.width = w;
        patch.height = h;
      }
      const g = patch.getContext("2d");
      g.clearRect(0, 0, w, h);
      g.drawImage(full, x, y, w, h, 0, 0, w, h);
      const data = await payload(patch, quality);
      frames.push({ x, y, w, h, at, data });
      size += 24 + data.size;
      ratio = (size * n) / (i * LIMIT);
      // Very large early samples would otherwise force many full decodes.
      if (
        size > LIMIT ||
        (i >= 12 && i < n / 2 && ratio > 1.8 && trial + 1 < choices.length)
      )
        break;
    }
    if (i === n && size <= LIMIT && frames.length) {
      if (frames.length === 1)
        frames.push({ ...frames[0], at: Math.floor(ms / 2) });
      const blob = packFrames(frames, ms);
      if (blob.size <= LIMIT)
        return {
          blob,
          stats: {
            mode,
            frames: frames.length,
            fps: (frames.length * 1000) / ms,
            side,
            quality: Math.round(100 * quality),
            ms,
          },
        };
    }
    // Skip only clearly oversized alternatives, then verify actual byte size.
    // A noisy full-resolution frame is a poor predictor after downsampling.
    // Re-measure at the new scale before sacrificing the frame rate.
    if (mode === "smooth" && level === 8 && fps > 8 && ratio > 1) {
      const target = Math.max(8, Math.floor((fps * 0.97) / ratio));
      while (choices[trial + 1]?.fps > target) choices.splice(trial + 1, 1);
      if (choices[trial + 1]?.fps < target)
        choices.splice(trial + 1, 0, {
          ...choices[trial],
          fps: target,
          cost: (cost * target) / fps,
        });
      continue;
    }
    const maxSkip = trial + 2;
    while (
      trial < maxSkip &&
      trial + 2 < choices.length &&
      choices[trial + 1].cost * ratio > cost * 1.24 &&
      (mode !== "smooth" || choices[trial + 2].fps === fps)
    )
      trial++;
  }
  throw Error("Não coube em 500 KB. Encurte o trecho ou diminua o zoom.");
}

export async function validate(blob, moving = false, cover = false) {
  const a = new Uint8Array(await blob.arrayBuffer()),
    view = new DataView(a.buffer);
  const bad = () => {
    throw Error(
      "WebP inválido ou acima do limite. Recrie " +
        (cover
          ? "a capa (96 × 96, 50 KB)."
          : "a figurinha (512 × 512, 100 KB fixa ou 500 KB animada)."),
    );
  };
  if (
    a.length > (cover ? 50 : moving ? 500 : 100) * 1024 ||
    str(a.slice(0, 4)) !== "RIFF" ||
    str(a.slice(8, 12)) !== "WEBP" ||
    view.getUint32(4, true) !== a.length - 8
  )
    bad();
  let frames = 0,
    time = 0;
  for (let i = 12; i < a.length;) {
    const len = view.getUint32(i + 4, true);
    if (str(a.slice(i, i + 4)) === "ANMF") {
      const dt = view.getUint32(i + 20, true) & 0xffffff;
      if (dt < 8) bad();
      frames++;
      time += dt;
    }
    i += 8 + len + (len % 2);
    if (i > a.length) bad();
  }
  if ((moving ? frames < 2 : frames > 0) || time > 10000) bad();
  const bitmap = await createImageBitmap(blob),
    n = cover ? 96 : 512;
  const valid = bitmap.width === n && bitmap.height === n;
  bitmap.close();
  if (!valid) bad();
}
