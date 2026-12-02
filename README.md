# Gap Jump
One-tap endless jumper built with React Native (Expo, TypeScript). Offline, no backend.

## Run / test
    npm install
    npm test            # engine rules, fairness, scoring, storage
    npx tsc --noEmit
    npx expo start --android

## Structure
- `src/engine` pure game rules (seeded, deterministic, unit-tested)
- `src/storage` storage abstraction (AsyncStorage)
- `App.tsx` native RN screens: home, tutorial, game, pause, results, settings, skins
- `design/` generated app icons and Play Store assets (`design/store`)

## Release checklist
- [ ] `eas login`, `eas init`, `eas build -p android --profile production` (AAB)
- [ ] Verify target API level and policies in current Play docs
- [ ] Privacy policy URL, Data safety, content rating, ads declaration
- [ ] Replace stylised screenshots with real device captures
- [ ] Upload AAB to Internal testing; no production without approval

## Manual QA
Tap-to-start; jump; pause via button/back/app background; revive once; retry; settings persist after restart; best score persists; airplane mode works.
