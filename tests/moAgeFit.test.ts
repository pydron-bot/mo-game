import { it, expect } from 'vitest';
import { face } from '../src/people/child/face';
import { createHash } from 'node:crypto';

it('keeps the accepted child vertices, skinning, expressions, paint, indices and ink patches intact', () => {
  const hashes: string[] = [];
  for (const close of [false, true])
    for (const mood of ['rest', 'smile', 'stubborn', 'notice', 'laugh'] as const) {
      for (const g of [face(close, mood), face(close, mood, 8)]) {
        const hash = createHash('sha256');
        for (const a of [...Object.values(g.attributes), g.index!])
          hash.update(new Uint8Array(a.array.buffer));
        hash.update(JSON.stringify(g.userData));
        const digest = hash.digest('hex');
        if (hashes.length % 2) expect(digest).toBe(hashes.at(-1));
        hashes.push(digest);
        g.dispose();
      }
    }
  expect(hashes.filter((_, i) => i % 2 === 0)).toMatchInlineSnapshot(`
    [
      "c93ae41345a1c78c64be2a81e59930df36d68bb2beb7b1680034edc4fd5cb4de",
      "8b66ee211d213c292cb8cd599e0208e89841bb284d2ecc3525601ed0b0b19adb",
      "d357443906c6aff33afe3f5740daf770ef19597e5e83517812f9adb95b226d6e",
      "378038a5288d88e4a8513c3eb8a28243c06646aea96be8f61cc582952624b0c1",
      "c6a176c1e8a6c7ae6c7b041b34b9b156f895e4ec523f5ee040996a3223b85cb8",
      "28f07ac14d7e3e0bda2256248f5c457cb98a21446b50a5b02dada26365c9e979",
      "fb3ed542a4ae21dd42af9974fe60537238f44aaa7fa23d964275ed6d2829aff8",
      "87f69c51cf93dc280366a1518084bee05c0989c3765eabe819c6f9bec5840fc9",
      "5cd78b44f7bf7c716ef466bac02b526d96705f309892923c5e6a626ee9c2bae7",
      "a1837499267038650eaaabbfae193371044e4c620cfdd927fdbd095ee999885e",
    ]
  `);
});
