// Signed-distance morphing keeps the silhouette solid as the blob becomes type.
// The target is rasterized from the same loaded font and baselines as the heading.
const vertexSource = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_uv = vec2(a_position.x * .5 + .5, .5 - a_position.y * .5);
}`;

const fragmentSource = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_mask;
uniform vec2 u_size;
uniform float u_range;
uniform float u_time;
uniform float u_lineHeight;
uniform float u_stagger;
uniform vec2 u_lineSpan;
uniform vec3 u_color;
void main() {
  // GBA store the nearest line's center and horizontal radius.
  vec4 line = texture2D(u_mask, v_uv);
  float delay = u_stagger * clamp((line.a - u_lineSpan.x) / max(.001, u_lineSpan.y), 0.0, 1.0);
  float t = clamp((u_time - delay) / (1.0 - u_stagger), 0.0, 1.0);
  if (t <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec2 center = vec2(line.g, line.a);
  vec2 p = (v_uv - center) * u_size / u_size.y;
  float angle = atan(p.y, p.x);
  float grow = max(.001, smoothstep(0.0, .24, t));
  vec2 radius = max(vec2(.001), vec2(line.b * u_size.x / u_size.y * .74, u_lineHeight * .32)) * grow;
  float ripple = .045 * sin(3.0 * angle + t * .8)
               + .02 * sin(5.0 * angle - t * .6);
  float blob = (1.0 + ripple - length(p / radius)) * min(radius.x, radius.y);
  float bend = sin(3.14159265 * t);
  vec2 wave = vec2(
    sin(p.y * 15.0 + t * 1.5) + .45 * sin(p.y * 27.0 - t * 1.0),
    sin(p.x * 13.0 - t * 1.3) + .4 * sin(p.x * 23.0 + t * 1.0)
  ) * .018 * bend;
  vec2 sampleUV = v_uv + wave * u_size.y / u_size;
  float target = (texture2D(u_mask, clamp(sampleUV, 0.0, 1.0)).r - .5)
                 * 2.0 * u_range / u_size.y;
  float morph = smoothstep(.12, .94, t);
  float field = mix(blob, target, morph);
  float edge = 1.2 / u_size.y;
  float coverage = smoothstep(-edge, edge, field);
  gl_FragColor = vec4(u_color * coverage, coverage);
}`;

function shader(gl: WebGLRenderingContext, type: number, source: string) {
  const result = gl.createShader(type);
  if (!result) return null;
  gl.shaderSource(result, source);
  gl.compileShader(result);
  if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
    gl.deleteShader(result);
    return null;
  }
  return result;
}

// Squared Euclidean distance transform, applied in each dimension.
export function distanceTransform(mask: Uint8ClampedArray, width: number, height: number, inside: boolean) {
  const size = Math.max(width, height);
  const f = new Float64Array(size);
  const d = new Float64Array(size);
  const sites = new Int32Array(size);
  const cuts = new Float64Array(size + 1);
  const result = new Float64Array(width * height);
  const transform = (length: number) => {
    let k = 0;
    sites[0] = 0;
    cuts[0] = -Infinity;
    cuts[1] = Infinity;
    for (let q = 1; q < length; q++) {
      let s = ((f[q] + q * q) - (f[sites[k]] + sites[k] * sites[k])) / (2 * (q - sites[k]));
      while (s <= cuts[k] && k > 0) {
        k--;
        s = ((f[q] + q * q) - (f[sites[k]] + sites[k] * sites[k])) / (2 * (q - sites[k]));
      }
      k++;
      sites[k] = q;
      cuts[k] = s;
      cuts[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < length; q++) {
      while (cuts[k + 1] < q) k++;
      const delta = q - sites[k];
      d[q] = delta * delta + f[sites[k]];
    }
  };
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) f[y] = (mask[(y * width + x) * 4 + 3] >= 128) === inside ? 0 : 1e12;
    transform(height);
    for (let y = 0; y < height; y++) result[y * width + x] = d[y];
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) f[x] = result[y * width + x];
    transform(width);
    for (let x = 0; x < width; x++) result[y * width + x] = d[x];
  }
  return result;
}

export function createLiquidRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!context) return null;
  const gl: WebGLRenderingContext = context;
  const vertex = shader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = shader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    if (program) gl.deleteProgram(program);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  if (!buffer || !texture) {
    gl.deleteBuffer(buffer);
    gl.deleteTexture(texture);
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const sizeUniform = gl.getUniformLocation(program, 'u_size');
  const rangeUniform = gl.getUniformLocation(program, 'u_range');
  const timeUniform = gl.getUniformLocation(program, 'u_time');
  const lineHeightUniform = gl.getUniformLocation(program, 'u_lineHeight');
  const staggerUniform = gl.getUniformLocation(program, 'u_stagger');
  const lineSpanUniform = gl.getUniformLocation(program, 'u_lineSpan');
  const colorUniform = gl.getUniformLocation(program, 'u_color');

  type LineBox = { left: number; right: number; top: number; bottom: number };
  function upload(ctx: CanvasRenderingContext2D, w: number, h: number, cssWidth: number, cssHeight: number, left: number, top: number, color: string, lines: LineBox[], fontSize: number) {
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const inner = distanceTransform(pixels, w, h, true);
    const outer = distanceTransform(pixels, w, h, false);
    const range = Math.max(8, h * .5);
    const field = new Uint8Array(w * h * 4);
    const centers = lines.map((line) => ({
      x: ((line.left + line.right) / 2) / cssWidth,
      y: ((line.top + line.bottom) / 2) / cssHeight,
      radius: Math.min(.5, Math.max(.01, (line.right - line.left) * .55 / cssWidth)),
    }));
    for (let y = 0; y < h; y++) {
      const rowY = (y + .5) / h;
      let nearest = centers[0];
      for (const line of centers) {
        if (Math.abs(line.y - rowY) < Math.abs(nearest.y - rowY)) nearest = line;
      }
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const signed = Math.sqrt(outer[i]) - Math.sqrt(inner[i]);
        field[i * 4] = Math.round(Math.max(0, Math.min(1, .5 + signed / (2 * range))) * 255);
        field[i * 4 + 1] = Math.round(nearest.x * 255);
        field[i * 4 + 2] = Math.round(nearest.radius * 255);
        field[i * 4 + 3] = Math.round(nearest.y * 255);
      }
    }
    canvas.width = w;
    canvas.height = h;
    Object.assign(canvas.style, {
      width: `${cssWidth}px`, height: `${cssHeight}px`,
      left: `${left}px`, top: `${top}px`,
    });
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, field);
    gl.uniform2f(sizeUniform, w, h);
    gl.uniform1f(rangeUniform, range);
    gl.uniform1f(lineHeightUniform, Math.min(1, fontSize * 1.15 / cssHeight));
    gl.uniform1f(staggerUniform, lines.length > 1 ? .34 : 0);
    gl.uniform2f(lineSpanUniform, centers[0].y, centers[centers.length - 1].y - centers[0].y);
    const rgb = color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
    gl.uniform3f(colorUniform, rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    return true;
  }

  return {
    // Rasterize the browser's laid-out glyphs, including nested and offset lines.
    prepareText(heading: HTMLElement) {
      const bounds = heading.getBoundingClientRect();
      const scaleX = bounds.width / (heading.offsetWidth || bounds.width) || 1;
      const scaleY = bounds.height / (heading.offsetHeight || bounds.height) || 1;
      const style = getComputedStyle(heading);
      const fontSize = parseFloat(style.fontSize);
      const padding = Math.ceil(fontSize * .35);
      const scratch = document.createElement('canvas').getContext('2d');
      if (!scratch) return false;
      const glyphs: { text: string; x: number; y: number; right: number; bottom: number; font: string }[] = [];
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let node: Node | null;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (!parent || parent.closest('canvas, [data-text-motion-canvas]')) continue;
        const computed = getComputedStyle(parent);
        const font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`;
        scratch.font = font;
        const ascent = scratch.measureText('Mg').fontBoundingBoxAscent;
        let offset = 0;
        for (const char of node.textContent || '') {
          const next = offset + char.length;
          range.setStart(node, offset);
          range.setEnd(node, next);
          const rect = range.getBoundingClientRect();
          if (rect.width && rect.height && !/\s/.test(char)) {
            const x = (rect.left - bounds.left) / scaleX;
            const y = (rect.top - bounds.top) / scaleY;
            const right = x + rect.width / scaleX;
            const bottom = y + rect.height / scaleY;
            minX = Math.min(minX, x); minY = Math.min(minY, y);
            maxX = Math.max(maxX, right); maxY = Math.max(maxY, bottom);
            glyphs.push({ text: char, x, y: y + ascent, right, bottom, font });
          }
          offset = next;
        }
      }
      if (!glyphs.length) return false;
      const cssWidth = Math.ceil(maxX - minX + padding * 2);
      const cssHeight = Math.ceil(maxY - minY + padding * 2);
      const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      // Bound distance-field work on large displays.
      const ratio = Math.min(window.devicePixelRatio || 1, 1, maxTexture / cssWidth, maxTexture / cssHeight, 1000 / Math.max(cssWidth, cssHeight));
      const w = Math.max(1, Math.round(cssWidth * ratio));
      const h = Math.max(1, Math.round(cssHeight * ratio));
      const mask = document.createElement('canvas');
      mask.width = w; mask.height = h;
      const ctx = mask.getContext('2d', { willReadFrequently: true });
      if (!ctx) return false;
      ctx.scale(ratio, ratio);
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      for (const glyph of glyphs) {
        ctx.font = glyph.font;
        ctx.fillText(glyph.text, glyph.x - minX + padding, glyph.y - minY + padding);
      }
      // Group glyphs by baseline, including lines that wrap naturally in the browser.
      const rows: { baseline: number; box: LineBox }[] = [];
      for (const glyph of [...glyphs].sort((a, b) => a.y - b.y)) {
        const row = rows.find((item) => Math.abs(item.baseline - glyph.y) < Math.max(3, fontSize * .32));
        const box = {
          left: glyph.x - minX + padding, right: glyph.right - minX + padding,
          top: glyph.bottom - fontSize - minY + padding, bottom: glyph.bottom - minY + padding,
        };
        if (row) {
          row.box.left = Math.min(row.box.left, box.left);
          row.box.right = Math.max(row.box.right, box.right);
          row.box.top = Math.min(row.box.top, box.top);
          row.box.bottom = Math.max(row.box.bottom, box.bottom);
        } else rows.push({ baseline: glyph.y, box });
      }
      return upload(ctx, w, h, cssWidth, cssHeight, minX - padding - heading.clientLeft, minY - padding - heading.clientTop, style.color, rows.map((row) => row.box), fontSize);
    },
    draw(progress: number) {
      gl.uniform1f(timeUniform, progress);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
