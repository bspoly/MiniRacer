# Mini Racer

A top-down racing game in a single web page: GT3 cars, 23 tracks (12 of them real circuits, to scale), generated tracks and
a track editor for your own, AI rivals with personalities, weather, night races, championships, a career, endurance,
commentary and a lot more. Everything runs in the browser, with no installs.

**Play:** open `MiniRacer.html` in a browser (Edge or Chrome). Press **F** for fullscreen and **H** for the controls.

- `MiniRacer.html` is always the latest version.
- The code lives in `src/`: `src/shell.html` plus the script in parts, `src/js/01-core.js` … `29-…js`, joined in name
  order. `node tools/build.js` (or `npm run build`) builds `MiniRacer.html` from them. Don't edit `MiniRacer.html` by
  hand: the build refuses to overwrite hand edits (move them into `src/`, or use `--force`). Commit `MiniRacer.html`
  together with `src/`, since GitHub Pages serves the built file.
- `versions/` holds a snapshot of every earlier version, and `CHANGELOG.txt` says what changed in each.

## Put it online so friends can play from a link (GitHub Pages)

1. In GitHub Desktop, **Publish repository** (it needs to be public for free GitHub Pages), or push your latest commit.
2. On github.com, open the repository, then **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick the **main** branch and the **/ (root)** folder, then **Save**.
4. After a minute or two the game is live at `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/` (the page shows the exact address).
   `index.html` sends visitors straight to the game.
5. In the game, **Options → Online → Game link** copies that link for you to send to friends.

Every time you push a new commit, the online copy updates by itself within a minute or two.

## Online league (optional)

A leaderboard shared with friends: everyone's best lap on every track.

1. Go to [npoint.io](https://www.npoint.io), create a new JSON bin, type `{}` in it and save.
2. Copy the bin's ID: the letters at the end of its address.
3. In the game, **Options → Online → League ID**: paste the ID. Send the same ID to your friends to paste into theirs.
4. Set your name in the **Garage**. Your best laps go up after each race, and **Records → Leaderboard** shows the board.

Anyone who knows the ID can write to the bin, so only share it with friends.

The same bin also carries the **community gallery** (Records → Gallery: tracks, liveries and helmets) and the
**room codes** for online races.

## Install it as an app

From the GitHub Pages link, Mini Racer installs like an app (**Options → System → App**, or the browser's own
menu; on an iPhone: Share → Add to Home Screen) and then plays offline. `manifest.webmanifest`, `sw.js` and the
`icon-*.png` files (drawn by `node tools/icons.js`) make that work: keep them next to `MiniRacer.html`.

## Online races

The 🌐 button by START on the RACE tab: one friend hosts (their track and settings), the others join and take
AI drivers' places. With a league, a 4-letter room code connects you; without one, swap the two codes it gives
you by chat. It's browser to browser (WebRTC), so it needs the GitHub Pages link (or `localhost`), not a file
opened from disk. A few very strict networks block direct connections; then it can't connect.

## Mods

**Records → Mods**: open a `.mrmod` file (or drop it on the menu) to add its tracks, liveries and helmets;
**Make a mod** saves your own. A mod is plain JSON:
`{ "miniRacerMod": 1, "name": "...", "by": "...", "tracks": ["MT1-..."], "liveries": [{ "n": "...", "colHex": "#7fc8ff", "col2": "#ff8a00", "livery": 1 }], "helmets": [{ "n": "...", "c1": "#2244ff", "c2": "#ffffff", "pat": 2, "v": 1 }] }`.

## Credits

- Real circuit maps for Spa-Francorchamps, Monza, Silverstone and the Nürburgring: [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits)
  (MIT licence, © 2019-2025 Tomislav Bacinger).
- Brands Hatch (and Indy), Mount Panorama (Bathurst), Silverstone National and International, and Bahrain Outer and
  Endurance, plus the corner names of the real circuits: map data © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors (ODbL).
- The real circuits' heights (the hills): [Open-Meteo](https://open-meteo.com/) Elevation API (CC BY 4.0), from the
  Copernicus DEM GLO-90 (© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by
  the European Union and ESA).
- The real circuits are fitted to the game: 1 pixel is half a metre, the tightest hairpins are eased a little, and any
  two stretches of track that ran too close together are nudged apart.

## Testing locally

`node .claude/serve.js` serves the folder at `http://localhost:8765/MiniRacer.html` (a real web address, so saving and the
installable app work just like online). It rebuilds `MiniRacer.html` from `src/` whenever the page is loaded.
