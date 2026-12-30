/**
 * Who is at home on which day, where they are, what they do and what they say (`src/house/family.ts`).
 * Plain data and small pure functions: no DOM, Three.js or Node imports, so Studio can edit the rows.
 *
 * Grandma is never in this list. She lives far away and is met in the memories.
 * Vietnamese words stand between stars. They are drafts until a fluent reader has checked them.
 */
import type { HouseFloorId } from './data';
import { placePeople, wallBetween, type SolidDisc } from './geometry';

export type HousePersonId = 'mom' | 'dad' | 'nana' | 'paps';
export type HouseDay = 1 | 2 | 3;
export type HouseMove = 'mug' | 'sit' | 'stir' | 'color' | 'hips' | 'sign' | 'neck' | 'breathe' | 'laugh';

export interface TalkLine {
  who: HousePersonId | 'ella';
  text: string;
  /** What the person does during this line, in place of the everyday move. */
  move?: HouseMove;
  /** A word of the picture dictionary that Ella learns here. */
  learn?: string;
}

export interface HousePersonRow {
  who: HousePersonId;
  day: HouseDay;
  floor: HouseFloorId;
  room: string;
  at: [number, number];
  /** 0 looks toward the front of the house, a quarter turn toward the garage side's opposite wall. */
  yaw: number;
  move: HouseMove;
  /** Height of the seat for those who sit. They turn only the head to her. */
  seat?: number;
  /** Busy hands: turns the head, not the body. */
  busy?: boolean;
  /** Something they brought along that stands on the floor. */
  brings?: SolidDisc;
  lines: TalkLine[];
  /** For when she comes back the same day. */
  again: TalkLine;
}

export const PERSON_NAME: Record<TalkLine['who'], string> = {
  ella: 'Ella', mom: 'Mom', dad: 'Dad', nana: 'Nana', paps: 'Paps',
};

const RIGHT = Math.PI / 2;

export const HOUSE_PEOPLE: readonly HousePersonRow[] = [
  // Day 1: an ordinary afternoon.
  {
    who: 'mom', day: 1, floor: 'first', room: 'kitchen', at: [9.5, 2.84], yaw: 0, move: 'mug',
    lines: [
      { who: 'mom', text: 'There you are. You smelled the broth, didn’t you?' },
      { who: 'ella', text: 'It smells like Grandma’s.' },
      { who: 'mom', text: 'It is Grandma’s. I only stir.' },
      { who: 'mom', text: 'You know what she calls the first thing in the pot? *Nước.* Water.', learn: 'nuoc' },
    ],
    again: { who: 'mom', text: 'Not yet. Soup can tell when you’re in a hurry.' },
  },
  {
    who: 'dad', day: 1, floor: 'first', room: 'table', at: [7.69, 0.79], yaw: -RIGHT, move: 'sit', seat: 0.47,
    lines: [
      { who: 'dad', text: 'I told Grandma on the phone that I opened a window. She laughed for a whole minute.' },
      { who: 'ella', text: 'What did you say?' },
      { who: 'dad', text: '*Mơ.* Turns out I dreamed the window.' },
      { who: 'ella', text: 'Open goes down and up again. *Mở.* Like a slide with a bump at the end.', learn: 'mo' },
      { who: 'dad', text: 'How do you hear that? Okay. Slide. Bump. Got it.' },
    ],
    again: { who: 'dad', text: 'Slide, bump. Slide, bump. My whole office thinks I’m dancing.' },
  },
  // Day 2: Nana and Paps are here.
  {
    who: 'nana', day: 2, floor: 'first', room: 'kitchen', at: [11.17, 2.42], yaw: RIGHT, move: 'stir', busy: true,
    lines: [
      { who: 'nana', text: 'Spaghetti sauce! The secret is that you never stop stirring.' },
      { who: 'ella', text: 'You go around eight times. Then you tap twice.' },
      { who: 'nana', text: 'Do I? All these years, and nobody ever told me.' },
      { who: 'nana', text: 'Eight and two. Well, now it has to be.' },
    ],
    again: { who: 'nana', text: 'Six, seven, eight. Tap, tap. See? You’ve ruined me.' },
  },
  {
    who: 'paps', day: 2, floor: 'first', room: 'living', at: [1.2, 0.62], yaw: 0, move: 'color', seat: 0.45, brings: { x: 1.2, z: 1.04, r: 0.27 },
    lines: [
      { who: 'paps', text: 'Good, an expert. Is this horse brown or pink?' },
      { who: 'ella', text: 'It’s a unicorn, Paps. It just hasn’t got its horn yet.' },
      { who: 'paps', text: 'That explains the pink.' },
      { who: 'ella', text: 'Stay inside the line on the left. The right side is supposed to be wild.' },
      { who: 'paps', text: 'Yes, ma’am.' },
    ],
    again: { who: 'paps', text: 'I saved you the good pencil. The one that isn’t chewed.' },
  },
  {
    who: 'dad', day: 2, floor: 'first', room: 'table', at: [7.69, 0.79], yaw: -RIGHT, move: 'sit', seat: 0.47,
    lines: [
      { who: 'dad', text: 'Six meetings today. Five of them could have been a drawing.' },
      { who: 'ella', text: 'I can draw you one.' },
      { who: 'dad', text: 'Draw me asleep on the sofa. That’s my plan for movie night.' },
      { who: 'ella', text: 'That’s not a plan. That’s every movie night.' },
    ],
    again: { who: 'dad', text: 'I’ll stay awake tonight. Tell your mother I said it. No, don’t.' },
  },
  {
    who: 'mom', day: 2, floor: 'upper', room: 'guest', at: [9.95, 6.6], yaw: -0.4, move: 'breathe',
    lines: [
      { who: 'mom', text: 'Hold this end for me? No tape on the pretty side. Grandma keeps the paper.' },
      { who: 'ella', text: 'It has to be this one. *Hồng.* Pink.', learn: 'hong' },
      { who: 'mom', text: 'She’ll say it’s too beautiful to open.' },
      { who: 'ella', text: 'She says that about everything.' },
      { who: 'mom', text: 'No, honey. She says that about you.' },
    ],
    again: { who: 'mom', text: 'One more bow. All right, two.' },
  },
  // Day 3: the day before Christmas.
  {
    who: 'mom', day: 3, floor: 'upper', room: 'parents', at: [3.72, 1.32], yaw: RIGHT, move: 'breathe',
    lines: [
      { who: 'mom', text: 'Look. Your grandpa, laughing. He did it with his whole face.' },
      { who: 'ella', text: 'Grandma laughs like that at the Geckos.' },
      { who: 'mom', text: 'She does. I never noticed that.' },
      { who: 'mom', text: 'There’s a quiet word for love. *Thương.* He was good at it.', learn: 'thuong' },
    ],
    again: { who: 'mom', text: 'I’ll leave the drawer open a little. Come and look whenever you like.' },
  },
  {
    who: 'dad', day: 3, floor: 'first', room: 'kitchen', at: [9.5, 2.84], yaw: 0.25, move: 'neck',
    lines: [
      { who: 'dad', text: 'What a movie. I slept like a rock.' },
      { who: 'ella', text: 'You slept like a question mark.' },
      { who: 'dad', text: 'That would explain my neck.' },
    ],
    again: { who: 'dad', text: 'Who won, in the end? The snowman? Don’t tell me.' },
  },
  {
    who: 'nana', day: 3, floor: 'first', room: 'living', at: [2.36, 2.62], yaw: -0.25, move: 'hips',
    lines: [
      { who: 'nana', text: 'Paps has put that star on three times, and it still leans.' },
      { who: 'ella', text: 'It’s straight. The floor leans.' },
      { who: 'nana', text: 'Ha! Then nobody touches it.', move: 'laugh' },
      { who: 'nana', text: 'It’s the only one in this house who tells the truth. Besides you.' },
    ],
    again: { who: 'nana', text: 'There’s spaghetti left. There is always spaghetti left.' },
  },
  {
    who: 'paps', day: 3, floor: 'first', room: 'living', at: [1.45, 2.66], yaw: 0.25, move: 'sign',
    lines: [
      { who: 'paps', text: 'Thumb, first finger, little finger. You know this one.' },
      { who: 'ella', text: 'I love you!' },
      { who: 'paps', text: 'Works across a whole room, and nobody has to say a word.' },
      { who: 'ella', text: 'I’m going to show Grandma.' },
    ],
    again: { who: 'paps', text: 'Don’t tell Nana, but the star is fine with me either way.' },
  },
];

export const peopleOn = (day: number, rows = HOUSE_PEOPLE): HousePersonRow[] => rows.filter((p) => p.day === day);

/** Those who stand on open floor. The others are inside a chair or sofa that already stops her. */
export function peopleDiscs(day: number, floor: HouseFloorId, rows = HOUSE_PEOPLE): SolidDisc[] {
  return peopleOn(day, rows).filter((p) => p.floor === floor).flatMap((p) => [
    ...(p.seat === undefined ? [{ x: p.at[0], z: p.at[1], r: 0.2 }] : []),
    ...(p.brings ? [p.brings] : []),
  ]);
}

/** Put the family of a day into the house, so that Ella walks around them. */
export function movePeopleIn(day: number) {
  placePeople({ first: peopleDiscs(day, 'first'), upper: peopleDiscs(day, 'upper') });
}

export const TALK_REACH = 1.6;

/** The person she would talk to. Turned toward someone, she means them and not the lamp beside them. */
export function findNearestPerson(
  x: number, z: number, floor: HouseFloorId, day: number, nearestThing = Infinity,
  facingX = 0, facingZ = 0, rows = HOUSE_PEOPLE,
): HousePersonRow | null {
  let best: HousePersonRow | null = null;
  let bestD = TALK_REACH;
  for (const p of rows) {
    if (p.day !== day || p.floor !== floor) continue;
    const d = Math.hypot(p.at[0] - x, p.at[1] - z);
    const meant = ((p.at[0] - x) * facingX + (p.at[1] - z) * facingZ) / (d || 1) > 0.6;
    if (d <= bestD && d <= nearestThing + (meant ? 0.7 : 0.2) && !wallBetween(x, z, p.at[0], p.at[1], floor)) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

/** One conversation. It moves on when the player says so, never by itself. */
export class HouseTalk {
  person: HousePersonRow | null = null;
  seconds = 0;
  private lines: TalkLine[] = [];
  private index = 0;
  private readonly told = new Set<string>();

  get line(): TalkLine | null {
    return this.person ? this.lines[this.index] : null;
  }

  get last(): boolean {
    return this.index >= this.lines.length - 1;
  }

  start(person: HousePersonRow): TalkLine {
    const key = `${person.day}:${person.who}`;
    this.lines = this.told.has(key) ? [person.again] : person.lines;
    this.person = person;
    this.index = 0;
    this.seconds = 0;
    return this.lines[0];
  }

  /** The next line, or null when they are done. */
  next(): TalkLine | null {
    if (!this.person) return null;
    if (this.last) {
      this.told.add(`${this.person.day}:${this.person.who}`);
      this.stop();
      return null;
    }
    this.index++;
    this.seconds = 0;
    return this.line;
  }

  stop() {
    this.person = null;
    this.lines = [];
    this.index = 0;
  }
}

export interface TalkView {
  camera: [number, number, number];
  look: [number, number, number];
}

/** Both of them from the side, a little from the front of the house, where the walls fold away. */
export function talkView(person: HousePersonRow, ellaX: number, ellaZ: number, aspect: number, rows = HOUSE_PEOPLE): TalkView {
  const [px, pz] = person.at;
  const dx = px - ellaX, dz = pz - ellaZ;
  const len = Math.hypot(dx, dz) || 1;
  let nx = -dz / len, nz = dx / len;
  if (nz < 0 || (Math.abs(nz) < 0.05 && nx < 0)) { nx = -nx; nz = -nz; }
  const south = Math.atan2(nx, nz + 0.6);
  const far = 2.55 + Math.max(0, 1.2 - aspect) * 1.9;
  const mx = ellaX + dx * 0.5, mz = ellaZ + dz * 0.5;
  const sits = person.seat !== undefined;
  // The clearest angle: no wall in between, neither hides the other, and as little swing as that takes.
  let cx = mx + Math.sin(south) * far, cz = mz + Math.cos(south) * far;
  let best = Infinity;
  // Seen from the middle and from a shoulder's width outside of both of them.
  const ux = (dx / len) * 0.35, uz = (dz / len) * 0.35;
  const seen = [[mx, mz], [ellaX - ux, ellaZ - uz], [px + ux, pz + uz]];
  const others = peopleOn(person.day, rows).filter((o) => o !== person && o.floor === person.floor);
  for (const r of [far, far * 0.88, far * 0.76, far * 0.64]) {
    for (let turn = -1.5; turn <= 1.501; turn += 0.15) {
      const sx = Math.sin(south + turn), sz = Math.cos(south + turn);
      const x = mx + sx * r, z = mz + sz * r;
      // A little behind the camera must be free too, or its corner looks into the wall.
      if (sz * r < 0.45 || seen.some(([ax, az]) => wallBetween(ax, az, x + sx * 0.45, z + sz * 0.45, person.floor))) continue;
      let hidden = 0;
      for (const o of others) {
        const along = (o.at[0] - mx) * sx + (o.at[1] - mz) * sz;
        const aside = Math.abs((o.at[0] - mx) * sz - (o.at[1] - mz) * sx);
        if (along > 0.3 && along < r + 0.5) hidden += 2 * Math.max(0, 1.2 - aside);
      }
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
