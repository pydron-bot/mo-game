import { describe, expect, it } from 'vitest';
import { doorIsOpen, hashWord, isRightWord } from '../src/gate';

describe('the door of the page', () => {
  it('stays closed for a wrong word, an empty one and an old mark', async () => {
    for (const word of ['', 'ella', 'password']) expect(await isRightWord(word)).toBe(false);
    expect(doorIsOpen('deeek.org', '', null)).toBe(false);
    expect(doorIsOpen('deeek.org', '', 'yes')).toBe(false);
  });
  it('takes a word with capitals and spaces as the same word', async () => {
    expect(await hashWord('  Dream ')).toBe(await hashWord('dream'));
  });
  it('is open where the game is made, unless a test closes it', () => {
    expect(doorIsOpen('localhost', '?webgl', null)).toBe(true);
    expect(doorIsOpen('127.0.0.1', '?gate', null)).toBe(false);
  });
});
