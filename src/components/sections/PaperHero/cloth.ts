import * as THREE from 'three';

type Constraint = { a: number; b: number; length: number; stiffness: number };

/** A damped Verlet cloth with structural, shear and two-edge bending constraints. */
export class PaperCloth {
  readonly geometry: THREE.PlaneGeometry;
  private readonly rest: Float32Array;
  private readonly position: Float32Array;
  private readonly previous: Float32Array;
  private readonly constraints: Constraint[] = [];
  private readonly cols: number;
  private readonly rows: number;
  private readonly straightEdges: boolean;

  private readonly phase: number;
  private released: Float32Array | null = null;
  private returnVelocity: Float32Array | null = null;
  private releaseAge = 0;
  private coasting = false;

  constructor(phase: number, cols = 29, rows = 39, straightEdges = false) {
    this.phase = phase;
    this.cols = cols;
    this.rows = rows;
    this.straightEdges = straightEdges;
    this.geometry = new THREE.PlaneGeometry(2.15, 2.45, this.cols - 1, this.rows - 1);
    this.position = this.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < this.cols * this.rows; i++) {
      const x = this.position[i * 3] / 1.075;
      const y = this.position[i * 3 + 1] / 1.225;
      // Rest curvature, rolled edges and a shallow diagonal fold.
      const edgeCurve = straightEdges ? 0 : .045;
      this.position[i * 3] += edgeCurve * Math.sin(y * 3 + phase) * Math.abs(x) ** 3;
      this.position[i * 3 + 1] += edgeCurve * Math.sin(x * 3.5 + phase) * Math.abs(y) ** 4;
      this.position[i * 3 + 2] = .13 * x ** 4 + .09 * y ** 4
        + .055 * Math.sin(x * 3 + y * 2 + phase)
        + .07 * Math.exp(-((x + y * .65 - .8) ** 2) * 12);
    }
    this.rest = this.position.slice();
    this.previous = this.position.slice();
    const connect = (a: number, b: number, stiffness: number) => {
      const p = a * 3, q = b * 3;
      const length = Math.hypot(this.rest[p] - this.rest[q], this.rest[p + 1] - this.rest[q + 1], this.rest[p + 2] - this.rest[q + 2]);
      this.constraints.push({ a: p, b: q, length, stiffness });
    };
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
      const i = y * this.cols + x;
      if (x + 1 < this.cols) connect(i, i + 1, .86);
      if (y + 1 < this.rows) connect(i, i + this.cols, .86);
      if (x + 1 < this.cols && y + 1 < this.rows) {
        connect(i, i + this.cols + 1, .58);
        connect(i + 1, i + this.cols, .58);
      }
      if (x + 2 < this.cols) connect(i, i + 2, .24);
      if (y + 2 < this.rows) connect(i, i + this.cols * 2, .24);
    }
    this.geometry.computeVertexNormals();
  }

  capturePositions() { return this.position.slice(); }

  /** Keep the sheet centered on its moving mesh while allowing local folds. */
  anchorCenter() {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < this.position.length; i += 3) {
      x += this.position[i] - this.rest[i];
      y += this.position[i + 1] - this.rest[i + 1];
      z += this.position[i + 2] - this.rest[i + 2];
    }
    const count = this.position.length / 3;
    x /= count; y /= count; z /= count;
    for (let i = 0; i < this.position.length; i += 3) {
      this.position[i] -= x; this.position[i + 1] -= y; this.position[i + 2] -= z;
      this.previous[i] -= x; this.previous[i + 1] -= y; this.previous[i + 2] -= z;
    }
  }

  release(reducedMotion = false) {
    this.releaseAge = 0;
    this.coasting = !reducedMotion;
    this.released = reducedMotion ? this.position.slice() : null;
    this.returnVelocity = null;
    if (reducedMotion) this.releaseAge = 4;
  }

  step(time: number, grab: { origin: THREE.Vector3; target: THREE.Vector3; surface: Float32Array } | null, hover: THREE.Vector3 | null) {
    const p = this.position, old = this.previous, rest = this.rest;
    if (grab) { this.released = null; this.coasting = false; }
    if (this.coasting) {
      this.releaseAge += 1 / 60;
      if (this.releaseAge >= 1.5) {
        this.coasting = false;
        this.released = p.slice();
        this.returnVelocity = p.map((value, i) => (value - old[i]) * 60);
        this.releaseAge = 1.5;
      }
    }
    if (this.released) {
      this.releaseAge += 1 / 60;
      // Integrate a short acceleration and deceleration around a steady return speed.
      const t = Math.min(1, Math.max(0, (this.releaseAge - 1.5) / 2.5));
      const ramp = .18;
      const distanceAtStart = (v: number) => {
        const u = v / ramp;
        return ramp * (u ** 3 - .5 * u ** 4);
      };
      const ease = (t < ramp ? distanceAtStart(t)
        : t > 1 - ramp ? 1 - ramp - distanceAtStart(1 - t)
        : t - ramp / 2) / (1 - ramp);
      const carry = 2.5 * t * (1 - t) ** 4;
      const waveEnvelope = Math.sin(Math.PI * t) ** 2;
      for (let i = 0; i < p.length; i += 3) {
        const wave = waveEnvelope * .08
          * Math.sin(rest[i] * 3 + rest[i + 1] * 2 - t * 4 + this.phase);
        p[i] = this.released[i] + (rest[i] - this.released[i]) * ease + (this.returnVelocity?.[i] ?? 0) * carry;
        p[i + 1] = this.released[i + 1] + (rest[i + 1] - this.released[i + 1]) * ease + (this.returnVelocity?.[i + 1] ?? 0) * carry;
        p[i + 2] = this.released[i + 2] + (rest[i + 2] - this.released[i + 2]) * ease
          + (this.returnVelocity?.[i + 2] ?? 0) * carry + wave;
      }
      old.set(p);
      this.geometry.attributes.position.needsUpdate = true;
      if (t === 1) { this.released = null; this.returnVelocity = null; }
      return;
    }
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      const rx = rest[i], ry = rest[i + 1];
      const flutter = (this.straightEdges ? .45 : 1) *
        (.023 * Math.sin(ry * 3.2 + rx * 2 + time * 1.25 + this.phase)
        + .014 * Math.sin(rx * 5 - time * .85 + this.phase));
      const damping = this.coasting ? .98 : .965;
      const restoring = this.coasting ? .0008 : .012;
      const depthRestoring = this.coasting ? .0015 : .022;
      p[i] += (x - old[i]) * damping + (rx - x) * restoring;
      p[i + 1] += (y - old[i + 1]) * damping + (ry - y) * restoring;
      p[i + 2] += (z - old[i + 2]) * damping + (rest[i + 2] + flutter - z) * depthRestoring;
      old[i] = x; old[i + 1] = y; old[i + 2] = z;
    }
    for (let iteration = 0; iteration < 4; iteration++) {
      for (const c of this.constraints) {
        const a = c.a, b = c.b;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const length = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const correction = (length - c.length) / length * .5 * c.stiffness;
        p[a] += dx * correction; p[a + 1] += dy * correction; p[a + 2] += dz * correction;
        p[b] -= dx * correction; p[b + 1] -= dy * correction; p[b + 2] -= dz * correction;
      }
      if (grab) {
        const dx = grab.target.x - grab.origin.x;
        const dy = grab.target.y - grab.origin.y;
        const dz = grab.target.z - grab.origin.z;
        for (let i = 0; i < p.length; i += 3) {
          const dxFromGrip = grab.surface[i] - grab.origin.x;
          const dyFromGrip = grab.surface[i + 1] - grab.origin.y;
          // The hero grip is an ellipse covering approximately 20% of the sheet.
          const distance = this.straightEdges
            ? Math.hypot(dxFromGrip / 2.15, dyFromGrip / 2.45)
            : Math.hypot(dxFromGrip, dyFromGrip);
          const core = this.straightEdges ? .20 : .23;
          const spread = this.straightEdges ? .10 : .75;
          const falloff = Math.min(1, Math.max(0, (distance - core) / spread));
          const weight = (1 - falloff * falloff * (3 - 2 * falloff)) * (this.straightEdges ? .9 : .42);
          if (!weight) continue;
          p[i] += (grab.surface[i] + dx - p[i]) * weight;
          p[i + 1] += (grab.surface[i + 1] + dy - p[i + 1]) * weight;
          p[i + 2] += (grab.surface[i + 2] + dz - p[i + 2]) * weight;
        }
      }
    }
    if (hover && !grab && !this.coasting) {
      for (let i = 0; i < p.length; i += 3) {
        const d2 = (p[i] - hover.x) ** 2 + (p[i + 1] - hover.y) ** 2;
        p[i + 2] += Math.exp(-d2 / .22) * .0018;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
  }

  updateSurface() {
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
  }

  dispose() { this.geometry.dispose(); }
}
