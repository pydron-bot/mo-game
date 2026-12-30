import { Pattern, hoodieDrawing, type Section } from './pattern';
import { hands, legs, side, torso } from './body';
import { print } from './prints';

export function pajamas(g: Pattern) {
  const teal = 0x228785,
    band = 0x17696f;
  hands(g, false);
  legs(g, teal, 'sleep');
  for (const s of [-1, 1]) {
    const { leg, arm } = side(s);
    const x = s * 72;
    g.outline = true;
    g.loft(
      leg,
      teal,
      [
        [103, 42, 47, x],
        [78, 50, 54, x],
        [48, 58, 83, x, 26],
        [28, 63, 110, x, 49],
        [9, 63, 111, x, 49],
        [2, 55, 103, x, 49],
        [1, 2, 4, x, 45],
      ],
      12,
    );
    g.loft(
      arm,
      teal,
      [
        [921, 9, 15, s * 101],
        [902, 44, 52, s * 110],
        [850, 52, 62, s * 120],
        [742, 46, 55, s * 139],
        [638, 46, 52, s * 145],
        [579, 44, 50, s * 148],
        [553, 32, 41, s * 149],
      ],
      12,
    );
    g.outline = false;
    g.loft(arm, band, [
      [572, 37, 44, s * 149],
      [546, 36, 42, s * 149],
      [544, 18, 20, s * 149],
    ]);
  }
  g.loft(
    'chest',
    band,
    [
      [966, 44, 46],
      [950, 66, 54],
      [931, 88, 63],
    ],
    14,
  );
  g.outline = true;
  const start = g.vertexCount;
  g.loft(
    torso,
    teal,
    [
      [953, 55, 42],
      [920, 108, 67],
      [875, 124, 85],
      [804, 116, 87],
      [729, 115, 86],
      [648, 125, 94],
      [579, 135, 98],
      [553, 124, 91],
    ],
    20,
  );
  return print(g, start, 'cat');
}

function sneakers(g: Pattern) {
  const ivory = 0xffebc1;
  for (const s of [-1, 1]) {
    const { foot } = side(s),
      x = s * 72;
    g.outline = true;
    g.loft(
      foot,
      ivory,
      [
        [31, 65, 110, x, 50],
        [24, 66, 113, x, 50],
        [5, 67, 114, x, 50],
        [1, 61, 111, x, 50],
        [0, 3, 3, x, 52],
      ],
      16,
    );
    g.loft(
      foot,
      0xb33132,
      [
        [128, 30, 47, x],
        [98, 47, 61, x, 2],
        [78, 53, 75, x, 15],
        [55, 59, 97, x, 37],
        [31, 64, 107, x, 48],
        [25, 65, 108, x, 49],
      ],
      16,
    );
    g.outline = false;
    g.loft(
      foot,
      0x653333,
      [
        [17, 68, 115, x, 50],
        [13, 68, 115, x, 50],
      ],
      16,
    );
    g.loft(
      foot,
      ivory,
      [
        [58, 4, 7, x, 112],
        [55, 36, 32, x, 114],
        [43, 53, 48, x, 114],
        [26, 59, 54, x, 111],
      ],
      14,
    );
    for (let k = 0; k < 3; k++) {
      const z = 64 + k * 22,
        y = 99 - k * 17;
      g.stroke(
        foot,
        ivory,
        [
          [x - 23, y - 4, z - 4],
          [x, y + 2, z + 9],
          [x + 23, y - 4, z - 6],
        ],
        4.5,
      );
    }
  }
}
export function hoodie(g: Pattern) {
  const rose = 0xee4d82,
    berry = 0xad2b56,
    navy = 0x244987;
  legs(g, 0x26242b, 'jeans');
  sneakers(g);
  hands(g, false);
  for (const s of [-1, 1]) {
    const { arm } = side(s),
      x = 149 * s;
    g.outline = true;
    // Reuse the exact boundary rings. A stripe laid over the sleeve
    // cuts into the fabric once the elbow flexes past ninety degrees.
    const top: Section = [812, 43, 58, s * 117],
      bottom: Section = [724, 46, 57, s * 129];
    g.loft(
      arm,
      rose,
      [[922, 7, 9, s * 92], [912, 27, 39, s * 97], [896, 38, 48, s * 103], [863, 44, 54, s * 108], top],
      12,
    );
    g.loft(arm, navy, [top, [753, 46, 59, s * 124], bottom], 12);
    const cuff: Section = [578, 39, 47, x];
    g.loft(
      arm,
      rose,
      [bottom, [685, 45, 58, s * 136], [628, 54, 65, x], [605, 55, 65, x], [588, 45, 57, x], cuff],
      12,
    );
    g.outline = false;
    const lip: Section = [547, 40, 48, x];
    g.loft(arm, rose, [cuff, [571, 44, 53, x], lip], 12);
    g.loft(arm, berry, [lip, [544, 36, 43, x], [544, 17, 20, x]], 12);
    g.loft(
      'hips',
      0x344768,
      [
        [545, 47, 5, s * 70, -75],
        [502, 41, 6, s * 70, -73],
        [479, 4, 4, s * 70, -75],
      ],
      8,
    );
    for (let j = -2; j <= 2; j++) {
      const p = x + j * 12,
        z = 53 - j * j * 2;
      g.stroke(
        arm,
        berry,
        [
          [p, 580, z],
          [p, 549, z - 2],
        ],
        1.5,
      );
    }
  }
  g.outline = true;
  const start = g.vertexCount;
  g.loft(
    torso,
    rose,
    [
      [952, 32, 38],
      [934, 55, 50],
      [927, 87, 66],
      [897, 113, 78],
      [856, 119, 89],
      [809, 112, 96],
      [759, 110, 96],
      [708, 115, 96],
      [631, 132, 103],
      [596, 139, 107],
      [579, 124, 98],
    ],
    24,
  );
  // Let the neckline dip inside the rolled lip.
  for (let i = start; i < start + (g.close ? 36 : 24) * 3; i++) {
    const z = g.points[3 * i + 2],
      x = g.points[3 * i];
    if (z > 0) g.points[3 * i + 1] -= 0.041 * Math.max(0, 1 - Math.abs(x) / 0.061) * Math.min(1, z / 0.029);
  }
  const mark = print(g, start, hoodieDrawing);
  g.outline = false;
  g.loft(
    'hips',
    berry,
    [
      [594, 140, 114],
      [540, 140, 114],
    ],
    20,
  );
  g.loft(
    'hips',
    rose,
    [
      [589, 142, 116],
      [546, 142, 116],
    ],
    20,
  );
  for (let j = -8; j <= 8; j++) {
    const x = 14 * j,
      z = 118 * Math.sqrt(1 - (x / 143) ** 2);
    g.stroke(
      'hips',
      berry,
      [
        [x, 589, z],
        [x, 546, z],
      ],
      1.35,
    );
  }
  // Pouch, folded hood and opening.
  for (const s of [-1, 1]) {
    g.stroke(
      torso,
      berry,
      [
        [0, 692, 100],
        [s * 65, 692, 84],
        [s * 78, 653, 83],
        [s * 108, 615, 68],
        [s * 96, 595, 79],
      ],
      2.8,
    );
    // Rolled lip continues around the neck and disappears into the
    // simulated hood. The two halves meet at the point of the opening.
    const fold = (u: number, v: number): [number, number, number] => {
      const a = u * 2.25,
        r = 5 + 27 * Math.sin(u * Math.PI * 0.84),
        theta = v * Math.PI * 2;
      const swell = r * Math.sin(theta);
      return [
        s * (71 + swell) * Math.sin(a),
        901 + 56 * Math.sin(u * Math.PI * 0.74) + r * Math.cos(theta),
        (80 + swell) * Math.cos(a) - 5,
      ];
    };
    g.ink = 'hood';
    g.surface(g.close ? 15 : 10, 9, 'chest', rose, fold);
    g.ink = undefined;
    for (const arc of [0.09, 0.42]) {
      const edge = Array.from({ length: 10 }, (_, i) => fold(i / 10, arc));
      g.stroke('chest', arc < 0.3 ? 0x792142 : 0x531227, edge, 2.4, 1.1, 3);
    }
    g.stroke(
      'chest',
      0x782344,
      [
        [s * 95, 860, 57],
        [s * 99, 826, 51],
        [s * 100, 791, 49],
      ],
      1.65,
      1,
    );
  }
  return mark;
}
