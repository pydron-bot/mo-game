# Mơ

A story told in dreams. Ella, a Vietnamese-American girl, grows up by day, and every night a trouble she carries becomes a small story of [scenes, puzzles and short films](docs/dreams.md). (The version online still has the older dreams with fights.) Whoever plays learns some Vietnamese with her. Built on [Fresnel Engine](https://github.com/pydron-bot/fresnel-engine).

**In work.** One room can be played from start to finish. Next is [the demo](docs/demo.md): title, story, five levels, ending. The [whole plan](docs/plan.md) and the [drawings](docs/art/README.md) are here too.

## Run it

You need Node 22 or newer and Git. The engine comes first, because the game is built against it:

```sh
npm run engine      # builds the engine commit named in package.json, a few minutes
npm install
npm run dev
```

With the engine checked out next door: `npm run engine -- ../fresnel-engine`.

| | Phone, held sideways | Keyboard and mouse | Gamepad |
| --- | --- | --- | --- |
| Move | Left thumb | WASD | Left stick |
| Hit, hold for the strong one | HIT | Left button | A or X |
| Throw the hat | HAT | Right button or E | Y or LB |
| Dash | DASH | Space | B or RB |
| Gift | GIFT | F | LT or RT |

## Where things are

| | |
| --- | --- |
| `src/rules/` | The fight, without graphics, so tests can play whole nights |
| `src/render.ts`, `src/lacquer.ts` | The picture |
| `src/people/` | The girl, her moves and the enemies, with pages to look at them alone |
| `docs/` | Plan and drawings |

`npm test`, `npm run typecheck` and `npm run build` run on GitHub with every push.
