# Ironvale

A realistic 3D open-world action game with a property war at its heart, built as the grown-up follow-up to Willowvale. It lives in its own folder and is **not** part of the children's game: the Willowvale website, Android app and Reddit post don't include it.

## How it plays

- **One open world, no loading screens:** the city of Ironvale, the hills and coast to its west, and the town of Willowvale, rebuilt at full size from the original game's own map (`public/js/world.js`). A hill road joins them, and you can drive it end to end.
- **Bullet time:** press Q to slow the world to about a quarter speed while you move at roughly half. Bullets are real objects that take time to arrive, so you can see and dodge them. Knocking people out refills the meter.
- **Shoot-dodge:** press C with a direction to dive. Time slows while you are in the air and you can keep firing.
- **Painkillers:** health only creeps back to 25 by itself. Press H to take one.
- **Last one standing:** the final hit of a fight is shown in slow motion.
- **A noir story**, told in inked comic pages drawn live from the game world.
- **Two views:** third person or first person. Press V to switch at any time.
- **Property:** 32 blocks in eight districts, eight of them in Willowvale. Buy them, collect rent every day, own a whole district to double it, then build up to four levels.
- **War:** two gangs, the Iron Fangs and the Gilded Claw. Clear a block's defenders and hold its ring to take it. They raid yours in return. Beat both bosses to win.
- **Good or bad:** honour runs from Kingpin to Hero, and changes prices, allies, the Guard and the ending.
- **Fighting:** fists, pistol, twin pistols, SMG, shotgun, rifle, marksman rifle, launcher and grenades.
- **Day, night and rain**, with wet streets, lit windows and headlights.

All money is in-game cash. There is nothing to buy.

## Run it

    npm install
    npm run build     # writes dist/ironvale.html, one self-contained page
    npm test          # the property, rent and war rules

## Code

| File | What it holds |
| --- | --- |
| `src/economy.js` | Rules: blocks, rent, building, capture, rivals (no graphics, fully tested) |
| `src/weapons.js` | Weapon numbers |
| `src/world.js` | Land, city, town, roads, trees, water, sky, collision, pathfinding |
| `src/gfx.js` | Unpacks the assets and makes materials from them |
| `src/models.js` | Characters, movement blending, guns and cars |
| `src/post.js` | Contact shadows, glow, film tone, bullet-time look, comic ink |
| `src/fx.js` | Bullets, sparks, smoke, explosions, rain |
| `src/story.js` | Narration and comic pages |
| `src/main.js` | The game: combat, AI, raids, objectives, controls, interface |
| `src/audio.js` | Sound, made live |
| `src/boot.js` | Loading screen, then the game |
| `assets/` | Ready-to-ship textures and meshes, about 10 MB |
| `tools/` | How the assets were made. Not needed to build the game |

## Assets

Everything is CC0 (public domain), so no credit is required. Thanks all the same to [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) for the scanned surfaces, plants, props and skies, and to [Quaternius](https://quaternius.com) for the movement library and some of the guns. The animal characters were sculpted for this game in `tools/char.mjs`.
