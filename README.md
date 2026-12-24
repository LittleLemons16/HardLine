# HARDLINE — Tactical Arena

A browser FPS built with Three.js, custom AABB/raycast physics and procedural Web Audio.
Every mesh, texture and sound effect is generated at runtime. The only recorded sound is the match announcer (`public/announcer-*.mp3`), made with the Kokoro speech model (Apache 2.0).

## Run

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173). `--host` is enabled, so phones on the
same network can open the "Network" URL. Production build: `npm run build && npm run preview`.

## Modules

| File | Purpose |
|------|---------|
| `src/main.js` | Renderer, scenes, lighting, game loop, match state, scoring, killstreaks, explosions |
| `src/player.js` | FPS controller: sprint / tac sprint / slide / crouch / jump, bob, ADS FOV, recoil, flinch, regen |
| `src/weapons.js` | Weapon manager: hitscan + pellets, recoil/bloom, ADS/scopes, mag/shell reloads, pump/bolt cycling |
| `src/weapondata.js` | 51 guns, 7 attachment slots (max 5 equipped), stat math, camos |
| `src/progression.js` | XP and 55 levels, unlock tables (weapons, attachments, camos, maps), 14 perks and their effects |
| `src/gunparts.js` | Bevelled primitives, procedural metal/polymer/wood textures, hands, optics, muzzles, grips, magazines |
| `src/soldier.js` | Bot bodies: merged low-poly soldiers carrying real gun models |
| `src/gunmodel.js` | Parametric viewmodels assembled from a gun + its attachment build |
| `src/gunsmith.js` | Gunsmith screen: 3D preview, attachment picker, stat deltas |
| `src/controls.js` | Pointer Lock + keyboard/mouse, floating joystick, drag-look, multi-touch buttons |
| `src/mapkit.js` | Map builder kit: walls with doors/windows, rooms, ramps, containers, props, sky, weather |
| `src/maps.js` | Maps: Dry Dock, Outpost (desert village), Killhouse (CQB), Whiteout (snowy rail depot) |
| `src/ai.js` | Bots: nav-grid A*, vision/hearing, Patrol / Chase / Engage (strafe & shoot) / Cover |
| `src/audio.js` | Procedural synth: gunshots, suppressed shots, reloads, footsteps, hitmarkers, explosions |
| `src/physics.js` | AABB + ramp colliders, character movement with step-up, ray casts, line of sight |
| `src/effects.js` | Pooled tracers, GPU particles, decals, flash light |
| `src/hud.js`, `src/ui.js` | HUD, minimap/UAV, killfeed, damage numbers; menus and settings |
| `src/menuscene.js` | The soldier with your gun who stands in the current map behind the menus |
| `src/icons.js` | Every line icon in the menus and the HUD, and the gun pictures in `public/guns` |
| `tools/gun-pictures.cjs` | Makes `public/guns/*.webp` again after a gun changes (needs the dev server on port 5174 and Playwright) |

## Match setup

- **Team Size** (1v1 to 8v8): the enemy team always matches your team's size, so 4v4 means you and 3 bot allies against 4 enemies.
- **Map**: pick one of the four maps from the Loadout panel.
- **Gunsmith**: tap either loadout card to pick from 51 weapons. Each gun has optic, muzzle, barrel, underbarrel, magazine, stock and ammo slots (up to 5 attachments), plus camos.
- **Weapon Size** (Settings): shrinks the weapon on screen. Sprinting lowers the gun out of the way, and you can reload while sprinting.

## Progression

- Earn XP from kills, headshots, long shots, multi-kills and a bonus when the match ends. Levels 1 to 55 unlock weapons, attachments, camos, maps and perks. Progress is saved in the browser.
- Equip one perk per tier: Gear, Movement and Tactics. Fourteen perks include Scavenger, Flak Jacket, Fast Hands, Dead Silence, Hardline, Ghost and Adrenaline.
- The **Unlock Roadmap** on the menu lists everything and when it unlocks. **Settings > Unlock Everything** turns every lock off.

## Online play
`src/net.js` runs team deathmatch between humans. In the artifact host it uses the `room` capability (friends need Contributor access to the artifact); elsewhere it falls back to a same-device BroadcastChannel room (two tabs). Open **ONLINE**, host a room or join by code, pick teams, and the host starts the match. Positions travel as presence (~12 Hz); hits and kills are events (`start`, `hit`, `kill`). The victim applies damage, so hits are client-trusted.

## Modes, large maps, accounts
- **Modes** (`src/modes.js`): Team Deathmatch, Hardpoint (moving zone), Kill Confirmed (dog tags), Gun Game (12-gun ladder), Snipers Only, Shotguns Only.
- **Hardline** (`src/frontline.js`): a glowing line splits the map; kills, headcount and surges push it into the enemy base.
- **Wild cards** (`src/wildcards.js`): one silly rule per match, picked alone or voted for in a room.
- **Daily challenge** (`src/daily.js`): the same map, gun and goal for everyone each day (UTC), with medals and a friends leaderboard.
- **Last kill replay** (`src/killcam.js`): every match ends with the last kill in slow motion.
- **Highlights** (`src/highlights.js`): your best run of kills can be watched on the results screen. It is filmed while it plays (MediaRecorder) and the last six clips are kept in IndexedDB, on the Career page.
- **Ranked** (`src/ranked.js`): 5 vs 5 on a random map and mode, seven tiers, a new season every month (UTC) with its own camo, and a leaderboard read from the players' public cards.
- **Community maps** (`src/mapfeed.js`): published maps are `names/map:<code>` pages with a `pub` time; a like is its own page, `names/like:<code>:<uid>`.
- **Zombies story** (`src/zm_story.js`): five pages hang in each Zombies map and tell one story. Grave coins from playing buy small permanent upgrades.
- **Clan battles** (`src/battle.js`): sign-ups are `names/war:<weekend>:<tag>` pages; the order they were made in decides who fights whom, and members' public cards carry the XP.
- **Shooting range** (`src/range.js`): every gun and part is free to try there (your own loadout waits in `game.trying`), with a recoil board and damage by distance.
- **Scoreboard** (`src/board.js`): hold Tab or the View button, or tap the score on a phone.
- **Controllers** (`src/gamepad.js`): five button layouts, swapped sticks, dead zone, and aim help that slows down near an enemy and can follow them a little.
- **Zombies bosses** (`src/zm_boss.js`): one of three every seventh round, each with its own attack, a moving core and a prize gun.
- **Candlewick** (`src/maps_fair.js`, `src/zm_fair.js`): the third Zombies map, a fairground with a carousel trap, its own secret (the organ tune, the hungry carousel, five candles) and The Ringmaster.
- **Heronmere** (`src/maps_lake.js`, `src/lake.js`, `src/vehicles.js`, `src/vehicle_models.js`): a lake valley, by far the biggest map, with buggies and patrol boats. Driver, gun on top and passengers; bots drive too. Online, whoever drove a vehicle last decides where it is (`vs` and `vh` in the player's presence).
- **Large maps** (`src/maps_big.js`): Midtown (city blocks), Airbase (hangars, runway, tower), Foundry (factory hall, silos, rail yard).
- **Accounts** (`src/account.js`): callsign, optional cloud save and friends list/invites. Cloud features use the artifact `db`, `user` and `room` capabilities and fall back to device-only saving.
- More optics (reflex, micro dot, hybrid, 6x), more muzzles/grips/barrels/stocks/ammo, and 20 new camos.
