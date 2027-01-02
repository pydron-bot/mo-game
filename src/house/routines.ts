/**
 * What the family does between their rows in `family.ts`, what they say in passing, and who comes to visit
 * (`src/house/routines.ts`). Plain data: no DOM, Three.js or Node imports.
 *
 * Grandma lives far away. She is never one of the household, but she can come to visit.
 * Vietnamese words stand between stars. They are drafts until a fluent reader has checked them.
 */
import type { HouseDay, HousePersonId, HousePersonRow, HouseMove, TalkLine } from './family';
import type { HouseFloorId } from './data';

export type LiveId = HousePersonId | 'grandma';
export type LiveMove = HouseMove;

export interface Stop {
  floor: HouseFloorId;
  room: string;
  at: readonly [number, number];
  yaw: number;
  move: LiveMove;
  seat?: number;
  busy?: boolean;
  /** How long they stay. */
  seconds: number;
  /** A row of `HOUSE_TOUCH_ROWS` that they use when they get there, and again when they leave if `back`. */
  uses?: string;
  back?: boolean;
  /** Said when Ella is near while they are here. */
  says?: readonly string[];
}

const RIGHT = Math.PI / 2, LEFT = -Math.PI / 2, AWAY = Math.PI;
const first = (room: string, at: readonly [number, number], yaw: number, move: LiveMove, seconds: number, more: Partial<Stop> = {}): Stop =>
  ({ floor: 'first', room, at, yaw, move, seconds, ...more });
const upper = (room: string, at: readonly [number, number], yaw: number, move: LiveMove, seconds: number, more: Partial<Stop> = {}): Stop =>
  ({ floor: 'upper', room, at, yaw, move, seconds, ...more });

/** Seats that a grown-up fits into. */
const SOFA = { at: [1.2, 0.62], yaw: 0, seat: 0.45 } as const;
const DESK_LEFT = { at: [6.17, 0.79], yaw: RIGHT, seat: 0.47 } as const;
const DESK_RIGHT = { at: [7.69, 0.79], yaw: LEFT, seat: 0.47 } as const;

const momDown: readonly Stop[] = [
  first('kitchen', [11.02, 2.34], RIGHT, 'look', 9, { uses: 'pot_kitchen', back: true, says: ['Needs a little more time. So do I.', 'Smell that? That’s the star anise.'] }),
  first('laundry', [1.4, 4.82], LEFT, 'breathe', 8, { uses: 'washer_laundry', says: ['Where do all the left socks go?', 'This one is yours. And this one. All yours.'] }),
  first('table', DESK_RIGHT.at, DESK_RIGHT.yaw, 'type', 26, { seat: DESK_RIGHT.seat, says: ['One more email. Then I’m all yours.', 'I’m listening. I can type and listen.'] }),
  first('living', [2.62, 2.3], AWAY, 'look', 8, { says: ['Who built a tower in front of the television?', 'I love this room when it’s messy. Don’t tell anyone.'] }),
  first('dining', [9.3, 8.7], RIGHT, 'breathe', 8, { uses: 'tree_dining', says: ['This tree needs one more bow. Or eleven.'] }),
];
const dadDown: readonly Stop[] = [
  first('kitchen', [10.02, 3.62], 0, 'breathe', 7, { uses: 'fridge_kitchen', back: true, says: ['You saw nothing. Want half?', 'I came in here for something. It was probably cheese.'] }),
  first('living', SOFA.at, SOFA.yaw, 'sit', 24, { seat: SOFA.seat, says: ['I’m not asleep. I’m checking the sofa.', 'Five minutes. Time me.'] }),
  first('hall', [7.9, 8.95], 0, 'look', 8, { says: ['Looks like snow. It looked like snow yesterday too.', 'Shoes, hat, scooter. In that order, please.'] }),
  first('dining', [9.3, 5.72], 0, 'neck', 7, { says: ['I bumped my head on the same lamp again.'] }),
  first('living', [2.62, 3.0], 0, 'laugh', 6, { uses: 'tv_living', back: true, says: ['The Geckos! No, wait. Which one is the little one?'] }),
];
const momUp: readonly Stop[] = [
  upper('upperhall', [5.62, 4.38], LEFT, 'breathe', 8, { uses: 'tree_upperhall', says: ['Upstairs trees get lonely. So I say hello.'] }),
  upper('ella', [9.96, 2.6], AWAY, 'look', 8, { says: ['I was going to tidy up. Then I saw it’s a zoo. I’ll leave it.'] }),
  upper('upperhall', [8.28, 3.14], AWAY, 'look', 9, { uses: 'books_upperhall', back: true, says: ['I read this one to you every night. Every. Night.'] }),
];
const nanaStops: readonly Stop[] = [
  first('kitchen', [11.02, 2.34], RIGHT, 'stir', 26, { busy: true, says: ['Five, six. Don’t talk to me until eight.', 'Who wants to lick the spoon? Silly question.'] }),
  first('table', [8.32, 1.3], AWAY, 'hips', 8, { uses: 'tree_kitchen', says: ['Now that is a tree with personality.'] }),
  first('dining', [9.3, 8.7], RIGHT, 'hips', 9, { says: ['Six chairs. We’ll need the folding ones.'] }),
  first('living', [2.62, 2.3], AWAY, 'laugh', 7, { says: ['Paps said he’d rest his eyes. Listen to that. He’s resting them loudly.'] }),
];
const papsStops: readonly Stop[] = [
  first('hall', [7.9, 8.95], LEFT, 'breathe', 10, { says: ['Imagine a golf hole right there by the cabinet. Now be very quiet.', 'In! Did you see that? No? It was wonderful.'] }),
  first('living', [5.56, 1.0], AWAY, 'look', 9, { uses: 'fish_living', says: ['The orange one knows me. We nod.'] }),
  first('living', [1.45, 2.5], 0.25, 'sign', 8, { says: ['Thumb, first finger, little finger. Across the whole room.'] }),
  first('living', SOFA.at, SOFA.yaw, 'color', 28, { seat: SOFA.seat, says: ['I went over the line. I’m calling it a cloud.', 'Blue or pink? Never mind. Both.'] }),
];
const grandmaStops: readonly Stop[] = [
  first('kitchen', [11.02, 2.34], RIGHT, 'fold', 20, { uses: 'pot_kitchen', back: true, says: ['*Ăn đi con!* Eat, eat!', 'Your mom makes it good. Almost.'] }),
  first('living', SOFA.at, SOFA.yaw, 'sit', 22, { seat: SOFA.seat, says: ['*Lại đây con.* Come, sit here.', 'This sofa is too soft. I like it.'] }),
  first('dining', [9.3, 8.7], RIGHT, 'look', 10, { uses: 'tree_dining', says: ['*Đẹp quá!* So many little lights.'] }),
  first('table', [6.9, 2.95], AWAY, 'fold', 9, { says: ['*Con ơi!* Look how tall you are.'] }),
];

/** The round that each of them makes on a day, after the place in their row. */
export const ROUNDS: Record<LiveId, Partial<Record<HouseDay, readonly Stop[]>>> = {
  mom: { 1: momDown, 2: momUp, 3: momUp },
  dad: { 1: dadDown, 2: dadDown, 3: dadDown },
  nana: { 1: nanaStops, 2: nanaStops.slice(1), 3: nanaStops },
  paps: { 1: papsStops, 2: papsStops.slice(0, 3), 3: [papsStops[1], papsStops[3], papsStops[0]] },
  grandma: { 1: grandmaStops, 2: grandmaStops, 3: grandmaStops },
};

/** For the third talk of a day and every one after it. They go round. */
export const MORE_TO_SAY: Record<LiveId, readonly TalkLine[][]> = {
  mom: [
    [
      { who: 'mom', text: 'When I was little, I thought the moon followed our car.' },
      { who: 'ella', text: 'It does follow our car.' },
      { who: 'mom', text: 'That’s what I told my teacher.' },
    ],
    [
      { who: 'mom', text: 'What was the best part of today?' },
      { who: 'ella', text: 'Right now. But also the scooter.' },
      { who: 'mom', text: 'I’ll take second place to a scooter.' },
    ],
    [
      { who: 'ella', text: 'Mom, how do you say “again”?' },
      { who: 'mom', text: '*Nữa.* Careful. You’ll be saying it all day.' },
      { who: 'ella', text: '*Nữa!*' },
    ],
  ],
  dad: [
    [
      { who: 'dad', text: 'Knock, knock.' },
      { who: 'ella', text: 'Dad. We are both inside.' },
      { who: 'dad', text: 'Then who knocked?' },
    ],
    [
      { who: 'dad', text: 'I’m learning to say good night. *Chúc ngủ ngon.* How was that?' },
      { who: 'ella', text: 'You told me to sleep deliciously.' },
      { who: 'dad', text: 'Well, sleep deliciously.' },
    ],
    [
      { who: 'dad', text: 'How fast does that scooter go?' },
      { who: 'ella', text: 'Faster than you.' },
      { who: 'dad', text: 'Everything goes faster than me. Take it out to the driveway.' },
    ],
  ],
  nana: [
    [
      { who: 'nana', text: 'Did I ever tell you how Paps and I met?' },
      { who: 'ella', text: 'He spilled lemonade on you.' },
      { who: 'nana', text: 'On purpose! He still says it was the wind.' },
    ],
    [
      { who: 'ella', text: 'Nana, how many meatballs is too many?' },
      { who: 'nana', text: 'Nobody has ever found out, sweetheart.' },
    ],
  ],
  paps: [
    [
      { who: 'paps', text: 'I hit a ball into a lake last week.' },
      { who: 'ella', text: 'Were you aiming for the lake?' },
      { who: 'paps', text: 'I’m going to say yes.' },
    ],
    [
      { who: 'paps', text: 'What should we draw next? Anything you like.' },
      { who: 'ella', text: 'A dumpling with legs. And a hat.' },
      { who: 'paps', text: 'A tall hat or a short hat? This is important.' },
    ],
  ],
  grandma: [
    [
      { who: 'grandma', text: '*Con ăn cơm chưa?*' },
      { who: 'ella', text: 'You’re asking if I ate. That one I always know.' },
      { who: 'grandma', text: 'Yes! And?' },
      { who: 'ella', text: 'I can eat again.' },
    ],
    [
      { who: 'grandma', text: 'Tap, tap, and the quick one. You still know it?' },
      { who: 'ella', text: 'I hear it in my head when I can’t sleep.' },
      { who: 'grandma', text: 'Me too, *con*. Me too.' },
    ],
    [
      { who: 'grandma', text: '*Nước*.' },
      { who: 'ella', text: 'Water! I’ll get you some.' },
      { who: 'grandma', text: 'Smart girl. *Đẹp*, and smart.' },
    ],
  ],
};

/** The line that starts a game of hide-and-seek, and who plays. */
export const HIDE_LINES: readonly TalkLine[] = [
  { who: 'dad', text: 'Hide-and-seek! You count to five. I’m very good at this.' },
  { who: 'ella', text: 'You always giggle.' },
];

/** Where somebody of Dad's size can hide on the first floor. */
export const HIDING: readonly Stop[] = [
  first('laundry', [1.62, 5.72], AWAY, 'breathe', 1),
  first('pantry', [11.72, 4.36], LEFT, 'breathe', 1),
  first('bathroom', [2.9, 5.66], RIGHT, 'breathe', 1),
  first('dining', [11.72, 5.9], 0, 'breathe', 1),
  first('dining', [11.7, 8.9], LEFT, 'breathe', 1),
  first('garage', [3.08, 6.55], 0, 'breathe', 1),
  first('living', [5.62, 2.9], 0, 'breathe', 1),
];

type VisitRow = Omit<HousePersonRow, 'who' | 'day' | 'at' | 'lines'> & { who: LiveId; at: readonly [number, number]; lines: readonly TalkLine[] };

export interface Visit {
  name: string;
  phone: string;
  /** Seconds until the bell rings. */
  after: number;
  sound: 'doorbell' | 'spoon_knock';
  hello: ReadonlyArray<readonly [LiveId, string]>;
  people: readonly VisitRow[];
}

/** Who can be called, and what they bring into the house with them. */
export const VISITS: Record<'nana_paps' | 'grandma', Visit> = {
  nana_paps: {
    name: 'Nana and Paps',
    phone: 'Nana: “We were just putting our coats on!”',
    after: 9,
    sound: 'doorbell',
    hello: [['nana', 'Where is my girl? Come here!'], ['paps', 'I brought the good pencils.']],
    people: [
      {
        who: 'nana', floor: 'first', room: 'kitchen', at: [11.02, 2.34], yaw: RIGHT, move: 'stir', busy: true,
        lines: [
          { who: 'nana', text: 'You called, we came. I had the sauce in the car already.' },
          { who: 'ella', text: 'You drove with sauce?' },
          { who: 'nana', text: 'Paps drove. I held the pot. With both hands.' },
        ],
        again: { who: 'nana', text: 'Twenty minutes, and then everybody eats. Everybody.' },
      },
      {
        who: 'paps', floor: 'first', room: 'living', at: [1.45, 2.5], yaw: 0.25, move: 'sign',
        lines: [
          { who: 'paps', text: 'I heard somebody here rides a scooter like lightning.' },
          { who: 'ella', text: 'Who told you?' },
          { who: 'paps', text: 'You did. On the phone. Four times.' },
        ],
        again: { who: 'paps', text: 'I’ll be at the finish line. Wherever you put it.' },
      },
    ],
  },
  grandma: {
    name: 'Grandma',
    phone: 'Grandma: “*Con ơi!* Listen. Is that somebody at your door?”',
    after: 7,
    sound: 'spoon_knock',
    hello: [['grandma', '*Trời ơi, đẹp quá!*']],
    people: [
      {
        who: 'grandma', floor: 'first', room: 'table', at: [6.9, 2.95], yaw: 0, move: 'fold',
        lines: [
          { who: 'ella', text: 'You’re here! You live so far away, and you’re here!' },
          { who: 'grandma', text: '*Đẹp quá.* You know this word?' },
          { who: 'ella', text: '*Đẹp.* Beautiful. You always say it.', learn: 'dep' },
          { who: 'grandma', text: 'Because I always see it.', move: 'cheek' },
        ],
        again: { who: 'grandma', text: 'Long airplane. Small seat. Good now.' },
      },
    ],
  },
};
export type VisitId = keyof typeof VISITS;
export const VISIT_IDS = Object.keys(VISITS) as VisitId[];
