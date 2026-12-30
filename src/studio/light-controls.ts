import { LIGHTS, type LightSettings } from '../people/lights/motion';

type Control = {
  title: string;
  min: number;
  max: number;
  step: number;
  get: (settings: LightSettings) => number;
  set: (settings: LightSettings, value: number) => void;
};

function setting<G extends 'star' | 'sister'>(
  group: G,
  key: keyof LightSettings[G],
  title: string,
  min: number,
  max: number,
  step = 0.01,
): Control {
  return {
    title,
    min,
    max,
    step,
    get: (s) => s[group][key] as number,
    set: (s, v) => {
      (s[group][key] as number) = v;
    },
  };
}

export const lightGroups: [string, Control[]][] = [
  [
    'Star lantern',
    [
      setting('star', 'size', 'Lantern size ×', 0.6, 1.4),
      setting('star', 'height', 'Lantern height (m)', 1.3, 2.1),
      setting('star', 'ahead', 'Forward (m)', 0.2, 0.8),
      setting('star', 'aside', 'To the side (m)', 0.4, 0.9),
      setting('star', 'follow', 'Follow rate (/s)', 2, 8, 0.1),
      setting('star', 'swing', 'Swing (rad)', 0, 0.2),
    ],
  ],
  [
    'Pearl',
    [
      setting('sister', 'size', 'Pearl size ×', 0.6, 1.4),
      setting('sister', 'ring', 'Circle radius (m)', 0.35, 0.85),
      setting('sister', 'height', 'Circle height (m)', 0.9, 1.35),
      setting('sister', 'tilt', 'Rise and fall (m)', 0, 0.5),
      setting('sister', 'turn', 'Circle speed (rad/s)', 0.5, 3, 0.1),
      setting('sister', 'spring', 'Spring', 16, 40, 1),
      setting('sister', 'drag', 'Damping', 5, 10, 0.1),
      {
        title: 'Sparks',
        min: 0,
        max: LIGHTS.sparks,
        step: 1,
        get: (s) => s.sparks,
        set: (s, v) => {
          s.sparks = v;
        },
      },
    ],
  ],
  [
    'Timing',
    [
      {
        title: 'Fade (s)',
        min: 0.2,
        max: LIGHTS.come, // Keep the fade inside the original pre-fight interval.
        step: 0.1,
        get: (s) => s.come,
        set: (s, v) => {
          s.come = v;
        },
      },
      ...['First circle', 'Rest by hood', 'Visit object', 'Second circle', 'Visit lantern'].map(
        (title, i): Control => ({
          title: title + ' (s)',
          min: 0.5,
          max: 12,
          step: 0.5,
          get: (s) => s.round[i][1],
          set: (s, v) => {
            s.round[i][1] = v;
          },
        }),
      ),
    ],
  ],
];

export function checkLights(s: LightSettings) {
  if (
    !s?.star ||
    !s.sister ||
    !Array.isArray(s.round) ||
    s.round.length !== LIGHTS.round.length ||
    LIGHTS.round.some(
      ([mode], i) => !Array.isArray(s.round[i]) || s.round[i].length !== 2 || s.round[i][0] !== mode,
    )
  )
    throw new Error('Invalid two lights settings or sequence');
  for (const [, controls] of lightGroups)
    for (const c of controls) {
      const v = c.get(s);
      const ticks = (v - c.min) / c.step;
      if (!Number.isFinite(v) || v < c.min || v > c.max || Math.abs(ticks - Math.round(ticks)) > 1e-6)
        throw new Error(c.title + ' must be between ' + c.min + ' and ' + c.max + ' in steps of ' + c.step);
    }
}
