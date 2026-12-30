import * as T from 'three/webgpu';
import { joints, type Joint as Bone } from './skeleton';

// Model-space measurements in millimetres. X points to the character's left.
export const hoodieDrawing = 'unicorn';
export type Point = [x: number, y: number, z: number];
export type Section = [y: number, halfWidth: number, depth: number, x?: number, z?: number];
export type Binding = Bone | ((p: Point) => [Bone, Bone, number]);
export const mix = T.MathUtils.lerp;
export const fade = T.MathUtils.smoothstep;

export interface InkPatch {
  /** Trace every quad on surfaces that fold back over themselves. */
  exact?: boolean;
  base: number;
  cols: number;
  rows: number;
  loop: boolean;
  role: 'body' | 'skull' | 'ear' | 'hair' | 'bow' | 'gear' | 'hood' | 'finger';
}
export class Pattern {
  private patches: InkPatch[] = [];
  ink?: InkPatch['role'];
  part = '';
  private parts: string[] = [];
  readonly marks: Record<string, Point> = {};
  readonly points: number[] = [];
  private colors: number[] = [];
  readonly uv: number[] = [];
  private ids: number[] = [];
  private weights: number[] = [];
  outline = false;
  private hull: number[] = [];
  private triangles: number[] = [];
  constructor(readonly close: boolean) {}

  get vertexCount() {
    return this.points.length / 3;
  }

  surface(
    cols: number,
    rows: number,
    binding: Binding,
    color: number,
    at: (u: number, v: number, i: number, j: number) => Point,
    loop = false,
  ) {
    const c = new T.Color(color);
    const base = this.points.length / 3;
    const stride = loop ? cols : cols + 1;
    if (this.ink || (this.outline && loop && cols >= 6))
      this.patches.push({ base, cols, rows, loop, role: this.ink ?? 'body' });
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) {
        const p = at(i / cols, j / rows, i, j);
        this.parts.push(this.part);
        this.uv.push(i / cols, 1 - j / rows);
        const [a, b, t] = typeof binding === 'string' ? ([binding, binding, 0] as const) : binding(p);
        this.points.push(p[0] * 0.001, p[1] * 0.001, p[2] * 0.001);
        this.ids.push(joints.indexOf(a), joints.indexOf(b), 0, 0);
        this.weights.push(1 - t, t, 0, 0);
        this.colors.push(c.r, c.g, c.b);
        if (i < cols && j < rows) {
          const k = base + j * stride + i,
            right = i + 1 === stride ? k + 1 - stride : k + 1;
          (this.outline ? this.hull : this.triangles).push(
            k,
            k + stride,
            right,
            right,
            k + stride,
            right + stride,
          );
        }
      }
    }
    return base;
  }

  loft(binding: Binding, color: number, sections: Section[], sides = 10) {
    this.surface(
      this.close ? Math.ceil(sides * 1.5) : sides,
      sections.length - 1,
      binding,
      color,
      (u, _v, _i, j) => {
        const [y, w, d, x = 0, z = 0] = sections[j],
          angle = u * 2 * Math.PI;
        return [x + w * Math.sin(angle), y, z + d * Math.cos(angle)];
      },
      true,
    );
  }

  // Tapered strokes with depth for the flyaways, piping and laces.
  stroke(binding: Binding, color: number, path: Point[], radius: number, end = radius, sides = 4) {
    const guide = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    const steps = (path.length - 1) * (this.close ? 2 : 1);
    const frames = guide.computeFrenetFrames(steps, false);
    const previous = this.ink;
    if (typeof binding === 'string' && /^(thumb|middle|index|ring|pinky)/.test(binding) && radius >= 5)
      this.ink = 'finger';
    this.surface(
      sides,
      steps,
      binding,
      color,
      (u, t, _i, j) => {
        const a = u * 2 * Math.PI,
          r = mix(radius, end, t);
        return guide
          .getPointAt(t)
          .addScaledVector(frames.normals[j], r * Math.cos(a))
          .addScaledVector(frames.binormals[j], r * Math.sin(a))
          .toArray();
      },
      true,
    );
    this.ink = previous;
  }

  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.ids, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.weights, 4));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.hull.concat(this.triangles));
    g.userData.hull = this.hull.length;
    g.userData.patches = this.patches;
    g.userData.parts = this.parts;
    g.userData.marks = this.marks;
    g.computeVertexNormals();
    return g;
  }
}
