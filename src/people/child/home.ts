import { Pattern } from './pattern';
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
