/** A held line has its own clock. Speech ends even when the player takes longer to read. */
export class LineTrack<T> {
  seconds = 0;
  private lines: readonly T[] = [];
  private index = 0;
  get current(): T | null {
    return this.lines[this.index] ?? null;
  }
  get last() {
    return this.index >= this.lines.length - 1;
  }
  start(lines: readonly T[]) {
    if (!lines.length) throw Error('Supply at least one line');
    this.lines = lines;
    this.index = 0;
    this.seconds = 0;
    return lines[0];
  }
  next() {
    if (this.last) this.stop();
    else {
      this.index++;
      this.seconds = 0;
    }
    return this.current;
  }
  stop() {
    this.index = 0;
    this.lines = [];
    this.seconds = 0;
  }
}

/** A silent syllable envelope, sampled by absolute time so pause and seek agree. */
export function speech(seconds: number, text: string) {
  const end = Math.max(0.5, Math.min(8, text.length * 0.061));
  if (seconds <= 0 || seconds >= end) return 0;
  const pulse = 0.55 * Math.sin(seconds * 19) + 0.45 * Math.sin(seconds * 11 + 0.4);
  return Math.min(1, seconds * 14, (end - seconds) * 9) * Math.max(0, pulse);
}

export interface TalkView {
  camera: [number, number, number];
  look: [number, number, number];
}

/** Both of them from the side, a little from the front of the house, where the walls fold away. */
export function twoShot(
  origin: readonly [number, number],
  ellaX: number,
  ellaZ: number,
  aspect: number,
  seated: boolean,
  others: readonly { at: readonly [number, number] }[],
  blocked: (ax: number, az: number, bx: number, bz: number) => boolean,
  /** Whether something as tall as a fridge stands between two points. */
  behind: (ax: number, az: number, bx: number, bz: number) => boolean = () => false,
): TalkView {
  const [px, pz] = origin;
  const dx = px - ellaX,
    dz = pz - ellaZ;
  const len = Math.hypot(dx, dz) || 1;
  let nx = -dz / len,
    nz = dx / len;
  if (nz < 0 || (Math.abs(nz) < 0.05 && nx < 0)) {
    nx = -nx;
    nz = -nz;
  }
  const south = Math.atan2(nx, nz + 0.6);
  const far = 2.55 + Math.max(0, 1.2 - aspect) * 1.9;
  const mx = ellaX + dx * 0.5,
    mz = ellaZ + dz * 0.5;
  const sits = seated;
  // The clearest angle: no wall in between, neither hides the other, and as little swing as that takes.
  let cx = mx + Math.sin(south) * far,
    cz = mz + Math.cos(south) * far;
  let best = Infinity;
  // Seen from the middle and from a shoulder's width outside of both of them.
  const ux = (dx / len) * 0.35,
    uz = (dz / len) * 0.35;
  const seen = [
    [mx, mz],
    [ellaX - ux, ellaZ - uz],
    [px + ux, pz + uz],
  ];
  for (const r of [far, far * 0.88, far * 0.76, far * 0.64]) {
    for (let turn = -1.5; turn <= 1.501; turn += 0.15) {
      const sx = Math.sin(south + turn),
        sz = Math.cos(south + turn);
      const x = mx + sx * r,
        z = mz + sz * r;
      // A little behind the camera must be free too, or its corner looks into the wall.
      if (sz * r < 0.45 || seen.some(([ax, az]) => blocked(ax, az, x + sx * 0.45, z + sz * 0.45))) continue;
      let hidden = 0;
      for (const o of others) {
        const along = (o.at[0] - mx) * sx + (o.at[1] - mz) * sz;
        const aside = Math.abs((o.at[0] - mx) * sz - (o.at[1] - mz) * sx);
        if (along > 0.3 && along < r + 0.5) hidden += 2 * Math.max(0, 1.2 - aside);
      }
      if (behind(x, z, ellaX, ellaZ)) hidden += 3;
      if (behind(x, z, px, pz)) hidden += 3;
      const apart = Math.abs(Math.atan2(sx * dz - sz * dx, r * 2 + 0.001 + Math.abs(sx * dx + sz * dz)));
      const cost = Math.abs(turn) + 6 * Math.max(0, 0.2 - apart) + (1 - r / far) * 1.6 + hidden;
      if (cost < best) {
        best = cost;
        cx = x;
        cz = z;
      }
    }
  }
  return {
    camera: [cx, sits ? 1.35 : 1.5, cz],
    look: [mx, sits ? 0.84 : 1.02, mz],
  };
}
