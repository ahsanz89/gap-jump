# Hopsong

Play a song by jumping. Every gap in the wall is a note: high note, high gap. Tap to hop, hold to jump higher, and clear them all to hear the whole tune. For all ages, offline, with no ads or account.

Game 1 of 20; the original brief calls it "Gap Jump". Built with React Native (Expo SDK 58) and TypeScript.

## What makes it different
- **The course is the sheet music.** Wall heights come straight from the melody (`src/engine/songs.ts`), walls stand exactly on the beat, and each shows its note's name and colour.
- **Your lives are the band.** A bump silences the drums, then the bass, then the bells. Eight clean notes bring a musician back.
- **Anyone can finish.** Easy mode widens the gaps and never ends the song.
- **Always fair.** Before a wall appears, the game follows the real jump arc and guarantees a press window of 0.24 s in verse one and never under 0.17 s.

## Run it
```bash
npm install
npm run check          # types, lint and tests
npx expo run:android   # needs Android Studio, or use a development build
```

## Structure
- `src/engine` – pure rules: `songs` (tunes), `config` (tuning), `fairness` (wall solver), `game`, `meta` (missions, skins, payouts)
- `src/game/GameView.tsx` – draws and runs the game on the UI thread
- `src/audio/sounds.ts` – effects and the three-layer song player
- `src/app` – screens (Expo Router); `src/ui`, `src/state`, `src/storage` – design kit, app state, saving
- `scripts` – generate every sound, song and icon in the project

Engine functions are worklets: helpers must be defined above the functions that call them.

**Adding a song:** add the notes to `SONGS` (one wall per 1.2 s), run `scripts/make_songs.py`, and list the files in `sounds.ts`. The tests check its length and that it can be played. Only use tunes that are in the public domain.

## Android release
```bash
npx eas-cli@latest build -p android --profile preview      # APK to install and try
npx eas-cli@latest build -p android --profile production   # signed AAB for Google Play
```
EAS keeps the signing key; never commit a keystore. See `docs/RELEASE.md`.

## Licences
Code: see `LICENSE`. Art and recordings are original to this project. Melodies are traditional or by composers long out of copyright. Fonts: Bowlby One and Figtree (SIL Open Font License).
