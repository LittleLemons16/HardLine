# HARDLINE

A first-person shooter that runs in your browser, on a computer or a phone. No download, no account needed.

**[Play it now](https://littlelemons16.github.io/HardLine/)**

![The title screen](docs/title.webp)

| | |
|---|---|
| ![Three Zones on Old Town](docs/three-zones.webp) | ![Zombies on Candlewick](docs/zombies.webp) |
| ![The Rescue mission](docs/mission.webp) | ![The Gunsmith](docs/gunsmith.webp) |

## What is in it

**Ways to play**

- **Matches** against bots, people or both, 1v1 up to 16v16: Hardline, Three Zones, Infection, Team Deathmatch, Hardpoint, Kill Confirmed, Capture the Flag, Search and Destroy, Gun Game, Snipers Only and Shotguns Only. Search and Destroy is against bots only.
- **Zombies** on three maps, alone or with up to three friends. Doors, perks, a mystery crate, gun upgrades, traps, bosses, and a secret to find on each map.
- **Missions** for one to four players: blow up a supply depot, bring a captive home, or hold out in a snowstorm until the helicopter comes. Each has three stars to earn.
- **Ranked**, a **daily challenge**, **weekend events**, a **training course** and a **shooting range** where every gun is free to try.
- **Wild cards**: low gravity, giant heads, explosive bullets and other silly rules.

**Maps**: Dry Dock, Outpost, Killhouse, Old Town, Midtown, Whiteout, Coral Bay, Foundry, Railyard, Airbase and Heronmere, a lake valley with buggies and patrol boats. Ravenmoor, Frostholt and Candlewick are the Zombies maps. You can also build your own map in the **map maker** and publish it for others.

**Guns**: 80 of them, with 7 kinds of parts to change (up to 5 at once), and 61 camos. Parts and camos unlock with kills. The guns are checked against each other so each one has a distance where it does well.

**Getting better**: 100 levels, 17 perks, prestige, daily and weekly challenges, and **season rewards**: a free track of 30 tiers that fills up just by playing, with camos, badges, name cards and emotes. It starts again every month, and three themes take turns. Nothing in the game costs money.

**With others**: find a match with one button, or open a room and share its code. Friends list, clans with weekend battles, quick chat, emotes, voting for the next map, and a mute button for anyone you would rather not hear from.

## Controls

| Computer | |
|---|---|
| Move, look, shoot, aim | W A S D, mouse, left button, right button |
| Sprint, jump, crouch or slide, lie down | Shift (twice for a tactical sprint), Space, C, Z |
| Lean | Q and E |
| Reload, swap gun, inspect gun | R, X (or 1 and 2), I |
| Grenade, smoke or flash, knife | G, T, V |
| Use (doors, bomb, vehicles, shops) | F |
| Mortar strike, once you have earned it | 4 |
| Quick chat, scoreboard, pause | B, Tab, P |

On a phone everything is on the screen: left thumb moves, right thumb looks. The buttons can be moved and resized in **Settings**. Xbox and PlayStation style controllers work too.

## Run it yourself

```bash
npm install
npm run dev
```

Open the address it prints (normally http://localhost:5173). Phones on the same network can open the "Network" address. `npm run build` makes the finished game in `dist`.

Every push to `main` is built and published to GitHub Pages by `.github/workflows`.

## How it is made

[Three.js](https://threejs.org) and [Vite](https://vite.dev), and nothing else for the game itself. Every model, texture, sound effect and piece of music is made by code while the game runs. The one exception is the announcer's voice (`public/announcer-*.mp3`), made with the Kokoro speech model (Apache 2.0). The fonts are Rajdhani, Teko and Share Tech Mono (Open Font License, see `fonts/OFL.txt`).

**Online play** uses Firebase. Rooms live in the Realtime Database: every player writes their own position about 12 times a second, and shots, kills and round changes are sent as events. One player's game, the host's, runs the bots and the rules, and if they leave somebody else takes over. Accounts, friends, clans, leaderboards and shared maps are in Firestore. Playing as a guest works, and progress is then kept in the browser.

To use your own Firebase project, put its web config in `src/firebase-config.js`, turn on Anonymous and Email sign-in, and copy in the rules from `firestore.rules` and `database.rules.json`. Without a connection the game still works against bots.

### Where things are

**The game**

| File | What it does |
|------|---------|
| `src/main.js` | Where it starts: renderer, scene, lighting, game loop, match state (menu / playing / paused / game over), scoring, killstreaks |
| `src/player.js` | First-person controller: walk / sprint / tactical sprint / slide / crouch / prone / jump / climb, camera bob, ADS FOV, recoil, flinch, health regen |
| `src/weapons.js` | Weapons: build-driven firing profiles, procedural viewmodels, hitscan (single-ball and multi-pellet), recoil, bloom, mag / shell-by-shell reloads, bolt & pump cycling, tracers, muzzle flash, brass and lasers |
| `src/handling.js` | How a gun feels in the hands: weight, inertia, recoil through the shoulder, footfalls, breathing and keeping the muzzle clear of walls |
| `src/gear.js` | What you carry besides guns: frag, smoke and flash grenades and a knife |
| `src/physics.js` | Lightweight custom physics: static AABB colliders, wedge ramps, character movement with step-up / snapping, and analytic raycasts |
| `src/hitshapes.js` | What a bullet can hit on a prop |
| `src/ai.js` | Bots: nav-grid A* pathfinding, perception (vision cone + LOS raycast + hearing) and a state machine (Patrol / Chase / Engage = strafe & shoot / Take Cover) |
| `src/skill.js` | Skill rank: the first few bot matches place the player on one of the bot difficulties |
| `src/controls.js` | Unified input: PC (Pointer Lock + keyboard/mouse) and Mobile (floating joystick, drag-to-look, multi-touch action buttons) |
| `src/gamepad.js` | Game controllers (Xbox, PlayStation and anything else the browser reports with the standard layout) |
| `src/spectate.js` | Watching teammates while you are down: by choice in modes where you come back, and always when you are out for the round |

**Modes**

| File | What it does |
|------|---------|
| `src/modes.js` | Game modes layered on the team-deathmatch core |
| `src/frontline.js` | The Hardline: one glowing line across the map |
| `src/zones.js` | Three Zones: A, B and C are open to both teams |
| `src/infection.js` | Infection: one of you turns, and everybody the infected catch turns too |
| `src/objectives.js` | Capture the Flag and Search and Destroy |
| `src/missions.js` | Co-op missions: a short story told in steps, against soldiers who guard places, raise the alarm and call for more |
| `src/missioninfo.js` | The co-op missions: where they are played, what happens in them, and the stars you have earned |
| `src/heli.js` | The helicopter that picks you up at the end of a mission: the model, the way in and the way out |
| `src/wildcards.js` | Wild cards: one silly rule on top of any mode |
| `src/daily.js` | The daily challenge: the same map, gun and goal for everybody, a new one each day |
| `src/event.js` | Weekend events: from Friday noon to Monday noon (UTC) one odd mix of a mode and a wild card, with a camo you can only win then |
| `src/ranked.js` | Ranked: 5 against 5 with fixed rules |
| `src/training.js` | Training: a short course that teaches the controls one step at a time, with the right button names for a mouse, touch buttons or a controller |
| `src/range.js` | Shooting range: soldiers that stand, walk and run at known distances, and numbers for every hit |

**Zombies**

| File | What it does |
|------|---------|
| `src/zombies.js` | Zombies: hold out for as many rounds as you can, alone, with bots or with friends online |
| `src/zm_body.js` | How one of the undead thinks and moves |
| `src/zm_data.js` | Everything in Zombies that is a name, a price or a number |
| `src/zm_shop.js` | Everything points can buy, and everything that makes a gun stranger |
| `src/zm_stage.js`, `src/zm_fair.js` | The moving parts of the Zombies maps: boards, barricades, machines, the crate, the trap, rift pads and the old secret |
| `src/zm_boss.js` | The three bosses of Zombies: what they do, where their glowing core sits, and the guns they leave behind |
| `src/zm_story.js` | The story behind the three Zombies maps, told on pages pinned to their walls, and small upgrades that stay with you |
| `src/zm_relics.js` | Glowing parts bolted onto forged guns and onto the three strange ones |
| `src/zm_link.js` | Zombies with friends: one player's game runs the horde, the others see a copy |
| `src/undead.js` | The undead: their own body, face, walk and fall on the same skeleton the soldiers use |

**Guns and soldiers**

| File | What it does |
|------|---------|
| `src/weapondata.js` | Weapon database: base guns, attachments, camos and the stat pipeline that turns a build (gun + attachments) into the final firing profile |
| `src/gunrecipes.js`, `src/gunrecipes2.js` | One recipe per weapon: its receiver, furniture, magazine and sights |
| `src/gunmodel.js` | Gun builder: runs a weapon's recipe (gunrecipes.js) with its attachments and camo to make a viewmodel, a gunsmith preview or a soldier's weapon |
| `src/attachments.js` | Every attachment that can be mounted on a gun |
| `src/gunskin.js` | Gun surfaces: metal, polymer, wood and camos, with wear |
| `src/gunanim.js` | How each kind of gun is reloaded |
| `src/hands.js` | Gloved hands and sleeved arms |
| `src/soldier.js` | The soldiers: body, clothing, boots, helmet and kit |
| `src/emotes.js` | Emotes: short moves a soldier makes in the lobby and on the winners' stage |

**Maps**

| File | What it does |
|------|---------|
| `src/maps.js`, `src/maps_*.js` | The maps |
| `src/mapkit.js` | Map construction kit: procedural canvas textures (with generated normal and roughness maps), themed sky dome with clouds, weather, and a MapBuilder that collects static geometry per material (merged into one mesh each), detailed instanced containers/crates, explosive barrels, props, colliders, minimap rects and spawn points |
| `src/structures.js` | Buildings, from a mud hut to a six-storey block |
| `src/props.js` | Things that stand around on a map: street furniture, market stalls, trees, rail cars, camp gear and what goes inside rooms |
| `src/ground.js` | Ground for every map: sand, asphalt, snow, grass and what lies on it |
| `src/surfaces.js` | Building surfaces: brick, plaster, cut stone, roof tiles, siding, corrugated iron, floors, window panes and distant tower faces |
| `src/weather.js` | Time of day and weather, laid over any map's own look |
| `src/vehicles.js` | Buggies and patrol boats: getting in and out, driving, the gun on top, damage, bots at the wheel and keeping everyone in an online match in step |
| `src/lake.js` | A lake: the shape of its bed (used by walking, bullets, bots and boats) and how it is drawn |
| `src/breakables.js` | Things that break: glass in window openings and wooden crates |
| `src/custommap.js` | Maps that players build: a grid of 2 m squares with one piece on each, written as a short line of text |
| `src/maker.js` | The map maker: paint pieces on a grid seen from above, look at the result, play on it and share it with a code |
| `src/mapfeed.js` | Community maps: every map its maker has published, with the ones people liked most lately at the top |

**Online**

| File | What it does |
|------|---------|
| `src/net.js` | Rooms: who is in them, where everybody is, and shots and kills between players |
| `src/firebase.js` | The connection to Firebase: sign-in, rooms and saved data |
| `src/matchmaking.js` | "Find match": a game with other people who are looking for one, without a code |
| `src/modes_net.js` | Modes between people: the leader's game runs the rules for everybody |
| `src/bots_net.js` | Bots that everybody in an online match sees in the same place |
| `src/account.js` | In-game account: a callsign, optional cloud save and a friends list |
| `src/players.js` | The people you play with: who they are, and who you would rather not hear from |
| `src/clan.js` | Clans: a group of friends with a short tag by their names, and a race between clans that starts again every Monday |
| `src/battle.js` | Clan battles: from Friday noon to Monday noon (UTC) two clans race for the most XP |
| `src/quickchat.js` | Ready-made messages you can send with two taps in an online match |
| `src/mapvote.js` | After an online match everyone in the room picks the next map |

**Progress**

| File | What it does |
|------|---------|
| `src/progression.js` | Player progression: XP and levels, the unlock tables for weapons, attachments, camos, maps and perks, plus the perk effects applied to a weapon's stats |
| `src/challenges.js` | Daily and weekly challenges |
| `src/career.js` | The Career page: challenges, prestige and your numbers |
| `src/season.js` | Season rewards: a free row of thirty tiers that fills up with the XP you earn anyway |
| `src/looks.js` | Badges and name cards: the small round picture next to your name and the picture behind it |

**Screen and sound**

| File | What it does |
|------|---------|
| `src/ui.js` | Menus: title, first-play login, top bar tabs, lobby, settings, pause and results |
| `src/gunsmith.js` | Gunsmith: weapon browser, attachment editor with stat deltas, camo picker and a rotating 3D preview rendered by its own small renderer |
| `src/hud.js` | DOM/Canvas tactical HUD: crosshair, hitmarkers, damage numbers, directional damage, killfeed, minimap with UAV sweep, banners, medals |
| `src/hudlayout.js` | Touch HUD layouts |
| `src/fit.js` | Screen fit: measures the screen the moment the game opens and after every resize, rotation or fullscreen change, then sets the scale every menu, HUD and touch button is drawn at |
| `src/stage.js` | Soldiers standing together: everyone in your room above the lobby, and the best three after a match |
| `src/killcam.js` | Kill cam: the last few seconds are kept in memory and played back from behind whoever got you |
| `src/highlights.js` | Highlights: the best kill of the match, played again on the results screen, filmed while it plays, and kept as a clip |
| `src/menuscene.js` | What you see behind the menus: your soldier with the gun from your loadout, standing in a good-looking corner of the map that is loaded |
| `src/icons.js` | Every small picture in the menus and the HUD, drawn as thin lines on a 24 by 24 grid, and the side-on gun pictures (made by tools/gun-pictures.cjs) |
| `src/postfx.js` | Post-processing pipeline: HDR render -> ambient occlusion (GTAO) -> bloom -> ACES tone mapping / sRGB -> film grade (color grade, sharpening, vignette, grain) |
| `src/graphics.js` | Graphics options: presets, and applying them to the running game without a reload |
| `src/effects.js` | Pooled visual effects: bullet tracers, GPU point particles, bullet-hole decals and a shared flash light |
| `src/audio.js` | Procedural Web Audio synthesizer: every sound is generated at runtime from oscillators and filtered noise |
| `src/music.js` | Original music made on the spot: a slow, tense loop for the menus and short pieces for how a match ends |
| `src/announcer.js` | The voice on the radio during a match |

`tools/gun-pictures.cjs` makes the small gun pictures in `public/guns` again after a gun changes (it needs the dev server on port 5174 and Playwright).
