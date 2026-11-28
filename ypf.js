// Human DAT / YPF parser ported from the project's established Python renderer.
// Source images and DAT bytes are supplied at runtime by the visitor.
const korean = new TextDecoder('euc-kr');

class Reader {
  constructor(bytes, pos = 0) { this.bytes = bytes; this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); this.pos = pos; }
  need(n) { if (n < 0 || this.pos + n > this.bytes.length) throw Error('DAT/YPF のメタデータが途中で切れています'); }
  u8() { this.need(1); return this.bytes[this.pos++]; }
  u16() { this.need(2); const n = this.view.getUint16(this.pos, true); this.pos += 2; return n; }
  i16() { this.need(2); const n = this.view.getInt16(this.pos, true); this.pos += 2; return n; }
  u32() { this.need(4); const n = this.view.getUint32(this.pos, true); this.pos += 4; return n; }
  skip(n) { this.need(n); this.pos += n; }
}

export function openHumanDat(buffer, filename) {
  const bytes = new Uint8Array(buffer), r = new Reader(bytes);
  const count = r.u16(), reserved = r.u16();
  if (count < 2 || count > 10000 || reserved) throw Error(`${filename}: DATテーブルが不正です`);
  let ypf, ypfName;
  for (let i = 0; i < count - 1; i++) {
    const start = r.u32(); r.need(32);
    const nameBytes = bytes.subarray(r.pos, r.pos + 32); const terminator = nameBytes.indexOf(0);
    const name = korean.decode(terminator < 0 ? nameBytes : nameBytes.subarray(0, terminator));
    r.skip(32); r.need(4); const end = r.view.getUint32(r.pos, true);
    if (name.toLowerCase().endsWith('.ypf')) {
      if (start > end || end > bytes.length) throw Error(`${filename}: YPFの範囲が不正です`);
      ypf = bytes.subarray(start, end); ypfName = name; break;
    }
  }
  if (!ypf) throw Error(`${filename}: YPFが見つかりません`);
  const source = parseYpf(ypf);
  return { ...source, filename, ypfName, bytes: ypf };
}

function parseYpf(bytes) {
  const r = new Reader(bytes);
  r.u16(); r.u16(); r.u16(); r.u32(); const paletteFlag = r.u32();
  if (paletteFlag !== 0 && paletteFlag !== 1) throw Error('YPFのパレット指定が不正です');
  const palette = paletteFlag ? Array.from({ length: 256 }, () => r.u16()) : null;
  const dataPos = r.u32(), imageCount = r.u16();
  if (dataPos > bytes.length || imageCount < 1 || imageCount > 128) throw Error('YPFのヘッダーが不正です');
  const sets = [];
  for (let s = 0; s < imageCount; s++) {
    if (r.u32()) r.u32();
    const frames = [], frameCount = r.u16();
    if (frameCount > 20000) throw Error('フレーム数が大きすぎます');
    for (let i = 0; i < frameCount; i++) {
      const top = r.i16(), left = r.i16(), bottom = r.i16(), right = r.i16(), flags = r.u32();
      const alpha = flags & 8 ? null : [r.u32(), r.u32()];
      // Python source swaps the alpha pair before accessing the data block.
      const alphaPair = alpha ? [alpha[1], alpha[0]] : null;
      const base = flags & 4 ? [r.u32(), r.u32()] : null;
      if (flags & 1) r.skip(13);
      if (r.u32()) r.skip(4);
      frames.push({ top, left, bottom, right, flags, alpha: alphaPair, base });
    }
    const actions = [], actionCount = r.u16();
    if (actionCount > 20000) throw Error('action数が大きすぎます');
    for (let i = 0; i < actionCount; i++) {
      if (r.u32()) r.skip(4);
      r.skip(12); const elements = [], n = r.u16();
      if (n > 2000) throw Error('action要素数が大きすぎます');
      for (let j = 0; j < n; j++) {
        const frame = r.u16(), time = r.u32();
        if (r.u32()) r.skip(4);
        elements.push({ frame, time });
      }
      actions.push(elements);
    }
    for (let i = r.u16(); i > 0; i--) {
      if (r.u32()) r.skip(4);
      for (let j = r.u16(); j > 0; j--) {
        const isFrame = r.u8(); r.skip(4); if (isFrame) r.skip(4);
        if (r.u32()) r.skip(4);
      }
    }
    for (let i = r.u16(); i > 0; i--) {
      r.skip(6); if (r.u32()) r.skip(4);
    }
    sets.push({ frames, actions });
  }
  if (r.pos > dataPos) throw Error('YPFのメタデータが画像領域を越えています');
  return { sets, dataPos, palette };
}

function block(source, pair) {
  if (!pair) return new Uint8Array();
  const [offset, length] = pair, start = source.dataPos + offset;
  if (start > source.bytes.length || length > source.bytes.length - start) throw Error('画像ブロックの範囲が不正です');
  return source.bytes.subarray(start, start + length);
}

export function decodeFrame(source, setIndex, frameId) {
  const f = source.sets[setIndex]?.frames[frameId];
  if (!f) return null;
  const w = f.right - f.left, h = f.bottom - f.top;
  if (w <= 0 || h <= 0) return { frame: f, width: 1, height: 1, pixels: new Uint8ClampedArray(4) };
  if (w * h > 4_000_000) throw Error('画像フレームが大きすぎます');
  const alpha = new Uint8Array(w * h);
  if (f.flags & 8) alpha.fill(255);
  else {
    const data = block(source, f.alpha), head = h * 4;
    if (data.length < head) throw Error('透過データが途中で切れています');
    const table = new DataView(data.buffer, data.byteOffset, data.byteLength);
    for (let y = 0; y < h; y++) {
      const begin = table.getUint32(y * 4, true), end = y + 1 < h ? table.getUint32((y + 1) * 4, true) : data.length - head;
      if (end < begin || end > data.length - head || (end - begin) % 2) throw Error('透過データが不正です');
      let x = 0;
      for (let j = head + begin; j < head + end; j += 2) {
        const first = data[j], count = ((first & 7) << 8) | data[j + 1];
        if (!count) throw Error('透過ラン長が不正です');
        alpha.fill(first & 0xf8, y * w + Math.min(w, x), y * w + Math.min(w, x + count));
        x += count;
      }
    }
  }
  const colors = f.base ? block(source, f.base) : new Uint8Array(), pixels = new Uint8ClampedArray(w * h * 4);
  let pos = 0;
  const expand = v => ((v & 31) << 3) | ((v & 31) >> 2);
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i]; if (!a || !colors.length) continue;
    let color;
    if (source.palette) {
      if (pos >= colors.length) throw Error('色データが途中で切れています');
      color = source.palette[colors[pos++]];
    } else {
      if (pos + 2 > colors.length) throw Error('色データが途中で切れています');
      color = colors[pos] | (colors[pos + 1] << 8); pos += 2;
    }
    pixels.set([expand(color >> 11), expand(color >> 6), expand(color), a], i * 4);
  }
  if (pos !== colors.length) throw Error('色データの長さが一致しません');
  return { frame: f, width: w, height: h, pixels };
}

export function actionParts(source, action) {
  return source.sets.flatMap((s, i) => s.actions[action]?.length ? [{ dat: source.filename, ypf: source.ypfName, set: i, frames: s.actions[action].map(e => e.frame), times: s.actions[action].map(e => e.time) }] : []);
}

export function availableActions(source) {
  return source.sets[0]?.actions.map((a, i) => a.length ? i : -1).filter(i => i >= 0) ?? [];
}
