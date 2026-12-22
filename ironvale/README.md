# Ironvale

A 3D open-city action game with a property war at its heart, built as the grown-up follow-up to Willowvale. It lives in its own folder and is **not** part of the children's game: the Willowvale website, Android app and Reddit post don't include it.

## How it plays

- **Two views:** third person or first person. Press V to switch at any time.
- **Property:** 24 blocks in six districts. Buy them, collect rent every day, own a whole district to double it, then build up to four levels. Walk onto a rival's block in peacetime and you pay them.
- **War:** two gangs, the Iron Fangs and the Gilded Claw. Declare war, clear a block's defenders and hold its ring to take it. They raid yours in return, so hire guards or get there yourself. Beat both bosses to win.
- **Good or bad:** honour runs from Kingpin to Hero. Rescue people and the City Guard helps you; rob them and it hunts you. Prices, allies and the ending change.
- **Fighting:** fists, pistol, SMG, shotgun, rifle, marksman rifle, launcher and grenades, with headshots, armour and cover.
- **City:** cars to drive or take, a hired crew, chance crates, muggings, pedestrians, traffic, and day and night.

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
| `src/world.js` | City, sky, collision, pathfinding |
| `src/models.js` | Animals, guns, cars and their movement |
| `src/main.js` | The game: combat, AI, raids, objectives, controls, interface |
| `src/audio.js` | Sound, made live |
