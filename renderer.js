import { decodeFrame } from './ypf.js';

const CANVAS = 180;
const decoded = new WeakMap();

function frameCanvas(source, setIndex, frameId) {
  let cache = decoded.get(source);
  if (!cache) { cache = new Map(); decoded.set(source, cache); }
  const key = `${setIndex}:${frameId}`;
  if (cache.has(key)) return cache.get(key);
  const image = decodeFrame(source, setIndex, frameId);
  if (!image) return null;
  const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
  canvas.getContext('2d').putImageData(new ImageData(image.pixels, image.width, image.height), 0, 0);
  cache.set(key, canvas);
  return canvas;
}

function composite(source, frameId, ctx) {
  for (let set = 0; set < source.sets.length; set++) {
    const f = source.sets[set].frames[frameId]; if (!f) continue;
    const picture = frameCanvas(source, set, frameId); if (!picture) continue;
    ctx.drawImage(picture, CANVAS / 2 + f.left, CANVAS / 2 + 20 + f.top);
  }
}

function visibleBounds(canvas) {
  const pixels = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, CANVAS, CANVAS).data;
  let x0 = CANVAS, y0 = CANVAS, x1 = 0, y1 = 0;
  for (let y = 0; y < CANVAS; y++) for (let x = 0; x < CANVAS; x++) {
    if (!pixels[(y * CANVAS + x) * 4 + 3]) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
  }
  return x1 > x0 ? [x0, y0, x1, y1] : null;
}

export function makeAnimation(body, head, action) {
  const bodyElements = body?.sets[0]?.actions[action] ?? [];
  const headElements = head?.sets[0]?.actions[action] ?? [];
  const elements = bodyElements.length ? bodyElements : headElements;
  if (!elements?.length) return null;
  const scenes = [], durations = [];
  for (let i = 0; i < elements.length; i++) {
    const scene = document.createElement('canvas'); scene.width = scene.height = CANVAS;
    const ctx = scene.getContext('2d');
    if (bodyElements.length) composite(body, elements[i].frame, ctx);
    if (i < headElements.length) composite(head, headElements[i].frame, ctx);
    scenes.push(scene);
    durations.push(Math.max(20, Math.min(1000, elements[i].time || 120)));
  }
  const bounds = scenes.map(visibleBounds).filter(Boolean);
  if (bounds.length) {
    const left = Math.min(...bounds.map(b => b[0])), top = Math.min(...bounds.map(b => b[1]));
    const right = Math.max(...bounds.map(b => b[2])), bottom = Math.max(...bounds.map(b => b[3]));
    const dx = Math.floor((CANVAS - left - right) / 2), dy = Math.floor((CANVAS - top - bottom) / 2);
    return { frames: scenes.map(scene => {
      const centered = document.createElement('canvas'); centered.width = centered.height = CANVAS;
      centered.getContext('2d').drawImage(scene, dx, dy);
      return centered;
    }), durations };
  }
  return { frames: scenes, durations };
}

export function attachAnimations(root, body, head, onError) {
  let disposed = false;
  const active = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const canvas = entry.target;
      if (!entry.isIntersecting) { active.delete(canvas); continue; }
      try {
        const action = Number(canvas.dataset.action), animation = makeAnimation(body, head, action);
        if (!animation) continue;
        active.set(canvas, { animation, start: performance.now() });
        canvas.getContext('2d').drawImage(animation.frames[0], 0, 0);
      } catch (err) { onError(err); observer.unobserve(canvas); }
    }
  }, { rootMargin: '200px 0px' });
  root.querySelectorAll('canvas[data-action]').forEach(canvas => observer.observe(canvas));
  function tick(now) {
    if (disposed) return;
    if (!document.hidden) for (const [canvas, state] of active) {
      const { frames, durations } = state.animation;
      const period = durations.reduce((a, b) => a + b, 0);
      let time = (now - state.start) % period, index = 0;
      while (index < durations.length - 1 && time >= durations[index]) time -= durations[index++];
      if (state.index !== index) {
        const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, CANVAS, CANVAS);
        ctx.drawImage(frames[index], 0, 0); state.index = index;
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return () => { disposed = true; observer.disconnect(); active.clear(); };
}
