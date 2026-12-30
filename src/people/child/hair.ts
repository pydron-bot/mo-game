import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import { Pattern, type Point, type Binding, fade, mix } from './pattern';
const dark = 0x3c2e2a,
  warm = 0x41332e;
const moving: Binding = ([, y]) =>
  y > 1030
    ? ['head', 'mane', 1 - fade(y, 1030, 1090)]
    : y > 875
      ? ['mane', 'plait', 1 - fade(y, 874, 948)]
      : ['plait', 'tip', 1 - fade(y, 762, 821)];

function strand(
  g: Pattern,
  bone: Binding,
  points: Point[],
  width: number[],
  tone = dark,
  d = 0.8,
  detail = 1,
  plain = false,
) {
  const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const n = Math.ceil((points.length - 1) * (g.close ? 3 : 2) * detail);
  const line = path.getPoints(n);
  const around = plain ? 6 : g.close ? 8 : 6;
  // Sample the ink and the lock from one guide. A tiny outward offset
  // keeps the lines attached as the tips follow the head.
  function at(turn: number, j: number, pad = 0): Point {
    const t = (j / n) * (width.length - 1),
      k = Math.min(width.length - 2, Math.floor(t));
    const f = t - k;
    const r =
      width[k] +
      (width[k + 1] - width[k]) * (k === width.length - 2 && width[k + 1] >= 1 ? 1 - Math.sqrt(1 - f * f) : f) +
      pad;
    const start = line[Math.max(0, j - 1)],
      end = line[Math.min(j + 1, n)];
    const a = Math.atan2(end.x - start.x, start.y - end.y);
    const w = Math.cos(turn) * r;
    const { x, y, z } = line[j];
    return [x + Math.cos(a) * w, y + Math.sin(a) * w, z + Math.sin(turn) * r * d];
  }
  g.ink = tone === 0xfa6b8f ? 'bow' : 'hair';
  g.surface(around, n, bone, tone, (u, _v, _i, j) => at(u * Math.PI * 2, j), true);
  g.ink = undefined;
  if (g.close && !plain && (tone === warm || tone === dark) && points.length >= 5) {
    const sign = Math.sign(points[0][0]) || 1;
    for (const [a, color] of [
      [Math.PI / 2, 0x211613],
      [sign === 1 ? 0 : Math.PI, 0x251917],
    ]) {
      g.surface(1, n - 2, bone, color, (u, v, _i, j) => {
        const w = Math.min(0.28, 1.65 / Math.max(1, width[Math.round(v * (width.length - 1))]));
        return at(a + (u - 0.5) * 2 * w * (0.35 + Math.sin(Math.PI * v)), j + 1, 0.7);
      });
    }
  }
}

// Turn the completed loops and knot together, so the ribbon keeps its volume.
export function bow(g: Pattern, bone: Binding, x: number, y: number, z: number, scale: number, turn = 0) {
  const start = g.points.length;
  const pink = 0xfa6b8f;
  g.ink = 'bow';
  for (const s of [-1, 1]) {
    // Full, soft loops: narrow at the knot, tall and rounded outside.
    const ring = [
      [3, 8, 0],
      [13, 13, 0],
      [27, 23, 1],
      [39, 28, 2],
      [48, 28, 3],
      [53, 22, 3],
      [54.5, 1, 3],
    ];
    g.surface(
      g.close ? 14 : 8,
      ring.length - 1,
      bone,
      pink,
      (u, _v, _i, j) => {
        const [a, r, lift] = ring[j],
          t = u * Math.PI * 2;
        return [
          x + s * a * scale,
          y + (r * Math.cos(t) + s * lift) * scale,
          z + (0.4 * r * Math.sin(t) + 2) * scale,
        ];
      },
      true,
    );
  }
  g.loft(
    bone,
    pink,
    [
      [y + 12 * scale, 1, 1, x, z + 4],
      [y + 11 * scale, 8 * scale, 9 * scale, x, z + 4],
      [y - 11 * scale, 8 * scale, 9 * scale, x, z + 4],
      [y - 12 * scale, 1, 1, x, z + 4],
    ],
    8,
  );
  for (const s of [-1, 1])
    g.stroke(
      bone,
      0xcd345a,
      [
        [x + s * 10 * scale, y + 1, z + 9 * scale],
        [x + s * 25 * scale, y + 3, z + 12 * scale],
      ],
      1.3,
      0.2,
      3,
    );
  g.ink = undefined;
  if (turn) {
    const c = Math.cos(turn),
      s = Math.sin(turn);
    for (let i = start; i < g.points.length; i += 3) {
      const a = g.points[i] - x / 1000,
        d = g.points[i + 2] - z / 1000;
      g.points[i] = x / 1000 + a * c + d * s;
      g.points[i + 2] = z / 1000 - a * s + d * c;
    }
  }
}
export function hair(g: Pattern, braid: boolean) {
  g.outline = true;
  g.part = 'crown';
  const ink = 0x1a1212;
  // Sweep the hairline down from a part above the left eye.
  const cap = (a: number, v: number, pad = 0): Point => {
    const c = Math.cos(a);
    const part = Math.exp(-((a - 0.36) ** 2) / 0.17);
    const angle = v * (2.16 - 0.86 * c - 0.32 * part - 0.38 * Math.sin(a) ** 4);
    return [
      (135 + pad) * Math.sin(angle) * Math.sin(a),
      1136 + (144 + pad) * Math.cos(angle),
      -2 + (145 + pad) * Math.sin(angle) * c - 18 * Math.max(0, c) * fade(v, 0.72, 1),
    ];
  };
  g.surface(g.close ? 42 : 27, g.close ? 16 : 11, 'head', dark, (u, v) => cap((u - 0.5) * Math.PI * 2, v), true);
  g.outline = false;
  const sweep: Point[] = [
    [47, 1222, 57],
    [22, 1226, 85],
    [-23, 1201, 112],
    [-56, 1170, 110],
    [-92, 1143, 83],
    [-111, 1090, 31],
  ];
  strand(g, 'head', sweep, [11, 23, 25, 22, 20, 1], warm, 0.68);
  strand(
    g,
    'head',
    [
      [46, 1232, 61],
      [35, 1222, 92],
      [8, 1192, 119],
      [-19, 1170, 129],
      [-45, 1152, 112],
    ],
    [9, 13, 11, 6, 0.15],
    dark,
    0.46,
  );
  strand(
    g,
    'head',
    [
      [49, 1229, 66],
      [82, 1209, 64],
      [112, 1174, 46],
      [122, 1133, 18],
      [125, 1096, 2],
      [127, 1054, -6],
      [125, 1010, -19],
    ],
    [11, 20, 21, 18, 18, 15, 0.2],
    warm,
    0.74,
  );
  // Wide temple lock tucked just in front of the ear.
  strand(
    g,
    'head',
    [
      [-86, 1172, 76],
      [-104, 1134, 48],
      [-108, 1094, 33],
      [-103, 1054, 34],
      [-86, 1014, 55],
    ],
    [18, 19, 12, 7, 0.2],
    dark,
    0.76,
  );
  for (const s of [-1, 1])
    strand(
      g,
      'head',
      [
        [s * 108, 1172, 52],
        [s * 119, 1134, 26],
        [s * 122, 1114, 2],
        [s * 120, 1100, -26],
        [s * 116, 1086, -52],
      ],
      [10, 18, 16, 16, 8],
      dark,
      0.9,
      0.7,
      true,
    );
  g.part = 'lock';
  strand(
    g,
    // Only the tip follows secondary motion.
    ([, y]) => ['head', 'lock', 1 - fade(y, 992, 1030)],
    [
      [104, 1168, 62],
      [122, 1128, 58],
      [148, 1088, 58],
      [152, 1056, 60],
      [134, 1026, 64],
      [130, 1000, 68],
      [142, 980, 72],
      [156, 984, 74],
      [154, 994, 74],
    ],
    [1, 9, 9.5, 8, 7, 6, 4.5, 3, 0.4],
    warm,
    0.95,
    1,
    true,
  );
  g.part = 'crown';
  if (g.close) {
    // Fine lines follow the comb strokes from the part.
    for (const line of [
      [
        [30, 1256, 72],
        [-30, 1240, 92],
        [-84, 1192, 88],
        [-118, 1130, 54],
      ],
      [
        [44, 1246, 74],
        [4, 1240, 100],
        [-48, 1208, 116],
        [-92, 1160, 92],
      ],
      [
        [-12, 1281, 10],
        [-70, 1254, 22],
        [-118, 1196, 28],
        [-136, 1140, 16],
      ],
      [
        [60, 1248, 60],
        [98, 1214, 56],
        [122, 1168, 44],
      ],
    ] as Point[][])
      g.stroke('head', ink, line, 1.1, 0.2, 2);
    for (const line of [
      [
        [40, 1234, 74],
        [12, 1220, 102],
        [-23, 1204, 115],
        [-63, 1162, 112],
        [-101, 1129, 81],
      ],
      [
        [37, 1229, 100],
        [20, 1204, 114],
        [-6, 1179, 125],
        [-28, 1163, 124],
        [-45, 1152, 111],
      ],
      [
        [51, 1233, 71],
        [82, 1212, 82],
        [110, 1174, 71],
        [121, 1133, 46],
      ],
    ] as Point[][])
      g.stroke('head', ink, line, 1.7, 0.28, 3);
  }
  // The combing runs over the crown and into the waves below.
  if (g.close)
    for (const a of [-1.15, -1.5, -1.9, -2.35, -2.85, 1.35, 1.75, 2.2, 2.7])
      g.stroke(
        'head',
        ink,
        Array.from({ length: 7 }, (_, i) =>
          cap(a + 0.34 * Math.sin(i / 2.4) * Math.sign(a) * -1, 0.2 + (i / 6) * 0.72, 0.6),
        ),
        0.5,
        1.4,
        2,
      );
  g.part = 'bow';
  bow(g, 'head', -130, 1170, 22, 0.69, -1.08);
  g.part = 'long';
  if (braid) {
    // Plait travels around the shoulder, then lies in front of the tunic.
    for (let j = 0; j < 3; j++) {
      const path: Point[] = [],
        width: number[] = [];
      for (let i = 0; i <= 30; i++) {
        const v = i / 30,
          a = v * Math.PI * 6 + (j * Math.PI * 2) / 3;
        const travel = fade(v, 0.06, 0.56);
        const x = 47 + 52 * Math.sin(Math.min(1, v * 2) * 1.8) - 40 * fade(v, 0.53, 1);
        path.push([
          -x - (23 - 10 * v) * Math.cos(a),
          1100 - 380 * v,
          -98 + 209 * travel + (18 - 8 * v) * Math.sin(2 * a),
        ]);
        width.push(23 - 8 * v);
      }
      strand(g, moving, path, width, [dark, warm, 0x2e2220][j], 0.98, 0.71);
    }
    strand(
      g,
      'tip',
      [
        [-59, 724, 111],
        [-69, 688, 118],
        [-82, 628, 126],
      ],
      [14, 24, 0.3],
    );
    for (const s of [-1, 1])
      g.stroke(
        'tip',
        0xe75883,
        [
          [-59 + s * 9, 725, 125],
          [-59 + s * 22, 686, 131],
          [-59 + s * 33, 646 + s * 7, 136],
        ],
        9,
        5,
        5,
      );
    bow(g, 'tip', -59, 722, 134, 1.55);
    strand(
      g,
      'head',
      [
        [93, 1156, 36],
        [116, 1122, 0],
        [115, 1088, -24],
        [113, 1051, -51],
        [97, 1030, -72],
        [36, 1049, -86],
      ],
      [14, 21, 22, 21, 16, 1],
    );
  } else {
    // One mass around the back of the head, as in the drawing. Its edge rolls
    // under behind the ears and the hem ends in soft points of its own.
    const span = 1.46,
      low = 640;
    const beat = (y: number) => ((1112 - y) / 124) * Math.PI * 2;
    const hem = (k: number) => {
      const p = (k + 1) * 4.5,
        n = Math.floor(p);
      const tips = [96, 52, 24, 0, 14, 6, 30, 60, 100, 100, 100];
      const f = p - n;
      return low + mix(tips[n], tips[n + 1], fade(f, 0, 1)) + 52 * (0.5 + 0.5 * Math.cos(2 * Math.PI * f));
    };
    const mass = (k: number, y: number, pad = 0): Point => {
      const turn = Math.PI + k * span,
        s = Math.sin(turn),
        c = Math.cos(turn);
      const under = Math.sqrt(Math.max(0, 1 - (Math.max(0, y - 1136) / 144) ** 2));
      const fall = fade(1135 - y, 0, 230);
      const wave = 15 * Math.sin(beat(y) - 0.7 + 0.8 * k) * fade(1135 - y, 0, 125);
      const roll = Math.sqrt(Math.max(0, 1 - (Math.max(0, Math.abs(k) - 0.72) / 0.28) ** 2));
      const taper = 26 * fade(1 - (y - low) / 240, 0, 1);
      const flute = 3.5 * Math.cos(k * span * 9 + Math.sin(beat(y))) * fall;
      const rx = 131 * under + (k > 0 ? 79 : 31) * fall + wave + flute - taper + pad,
        rz = 137 * under + 92 * fall + wave + flute - taper + pad;
      const deep = 0.5 + 0.5 * roll;
      return [
        s * rx * deep + 7 * fall * Math.cos(beat(y)),
        y,
        -4 +
          c * rz * deep +
          (8 * fade(1060 - y, 0, 70) - 13 * fall + 13 * Math.sin(beat(y) * 0.75) * fall) * (1 - roll),
      ];
    };
    const cols = g.close ? 34 : 20,
      rows = g.close ? 34 : 18;
    g.ink = 'hair';
    g.surface(cols, rows, moving, dark, (u, v) => {
      const k = u * 2 - 1;
      return mass(k, mix(1196, hem(k), v));
    });
    g.ink = undefined;
    if (g.close)
      for (const [k, top, end] of [
        [-0.93, 1090, 0.86],
        [-0.8, 1130, 0.94],
        [-0.67, 1080, 0.8],
        [-0.5, 1130, 0.95],
        [-0.33, 1060, 0.85],
        [-0.14, 1130, 0.95],
        [0.05, 1090, 0.85],
        [0.24, 1130, 0.95],
        [0.41, 1070, 0.85],
        [0.56, 1130, 0.95],
        [0.7, 1080, 0.8],
        [0.82, 1130, 0.94],
        [0.94, 1090, 0.86],
      ])
        g.stroke(
          moving,
          ink,
          Array.from({ length: 13 }, (_, i): Point => {
            const y = mix(top, mix(top, hem(k), end), i / 12);
            return mass(k + 0.022 * Math.sin(beat(y) + 5 * k), y, 1.8);
          }),
          2,
          0.6,
          2,
        );
    // Loose ends leave the outline in a round flick.
    for (const [k, y, size] of [
      [0.8, 1010, 1],
      [0.74, 880, 1.1],
      [0.78, 760, 1],
      [-0.78, 960, 0.9],
      [-0.74, 830, 1],
      [0.45, 930, 1.1],
      [-0.42, 900, 1.1],
      [0.12, 850, 1],
    ]) {
      const turn = Math.PI + k * span,
        s = Math.sin(turn),
        c = Math.cos(turn);
      const path = [
        [96, -24],
        [64, -14],
        [32, -7],
        [6, 1],
        [-12, 13],
        [-19, 26],
        [-13, 40],
      ].map(([dy, out]): Point => {
        const [x, , z] = mass(k, y + dy * size);
        return [x + s * out * size, y + dy * size, z + c * out * size];
      });
      strand(
        g,
        moving,
        path,
        [4, 14, 18, 18, 13, 7, 1].map((w) => w * size),
        dark,
        1,
        0.62,
        true,
      );
    }
  }
  g.part = '';
  g.outline = true;
}
