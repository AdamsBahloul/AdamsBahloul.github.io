import { distanceTransform } from '../../common/LiquidHeadline/liquidRenderer';

/** Morph two centered wordmarks through their signed-distance silhouettes. */
export function createWordmarkMorph(canvas: HTMLCanvasElement, title: HTMLElement) {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const style = getComputedStyle(title);
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const fontSize = parseFloat(style.fontSize);
  const spacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  const scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!scratch) return null;
  scratch.font = font;
  scratch.letterSpacing = spacing;
  const words = ['Work 24-26', 'All Works'];
  const width = Math.ceil(Math.max(...words.map((word) => scratch.measureText(word).width)) + fontSize * .6);
  const height = Math.ceil(fontSize * 1.5);
  const ratio = Math.min(window.devicePixelRatio || 1, 1.25, 900 / width, 300 / height);
  const w = Math.max(1, Math.round(width * ratio));
  const h = Math.max(1, Math.round(height * ratio));
  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const ctx = mask.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.scale(ratio, ratio);
  ctx.font = font;
  ctx.letterSpacing = spacing;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  const metrics = ctx.measureText('Mg');
  const baseline = (height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
  const fields = words.map((word) => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillText(word, width / 2, baseline);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const inside = distanceTransform(pixels, w, h, true);
    const outside = distanceTransform(pixels, w, h, false);
    const field = new Float32Array(w * h);
    for (let i = 0; i < field.length; i++) field[i] = Math.sqrt(outside[i]) - Math.sqrt(inside[i]);
    return field;
  });
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const frame = context.createImageData(w, h);
  const color = style.color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
  return {
    draw(progress: number) {
      const t = progress * progress * (3 - 2 * progress);
      for (let i = 0; i < w * h; i++) {
        const distance = fields[0][i] * (1 - t) + fields[1][i] * t;
        const alpha = Math.max(0, Math.min(1, .5 + distance / 1.5));
        const p = i * 4;
        frame.data[p] = color[0];
        frame.data[p + 1] = color[1];
        frame.data[p + 2] = color[2];
        frame.data[p + 3] = Math.round(alpha * 255);
      }
      context.putImageData(frame, 0, 0);
    },
  };
}
