# Release checklist

Checked against Google's pages on 22 December 2026. Check again before submitting.

| Requirement | Status |
|---|---|
| Target Android 16 (API 36), required for new apps since 31 Aug 2026 ([source](https://support.google.com/googleplay/android-developer/answer/11926878)) | React Native 0.88 defaults to 36; confirm in the built bundle |
| Signed AAB | Production build, after the playtest |
| Icon 512×512, feature graphic 1024×500, screenshots ([source](https://support.google.com/googleplay/android-developer/answer/9866151)) | In `design/store`. Screenshots come from the real game code running in a browser; retake them on a phone |
| Families policy, because children are part of the audience ([source](https://support.google.com/googleplay/android-developer/answer/9893335)) | No ads, analytics or identifiers today. Any future ads must come from a Families self-certified SDK and must not be personalised |
| Privacy policy URL | https://ahsanz89.github.io/games-legal/hopsong.html (also linked in Settings) |
| Data safety | Draft below |
| Content rating, target age groups, ads declaration | Owner confirms in Play Console |
| Closed test: 12 testers for 14 days in a row, only for personal accounts created after 13 Nov 2023 ([source](https://support.google.com/googleplay/android-developer/answer/14151465)) | Depends on the account |
| Public release | Only with the owner's explicit approval |

**Data safety draft:** no data collected, no data shared. The app makes no network requests. Scores are saved only in app storage (Android's own backup may copy them to the player's Google account).

**Name:** our searches found no game called Hopsong; that is not a trademark check. The application ID is still `com.hopsong.game` and can never change after the first upload, so decide on it before then.

## Store listing draft
- **Title:** Hopsong: Jump the Tune
- **Short description:** Every gap is a note. Jump through them all and you play the song!
- **Full description:**
  In Hopsong, the walls are the music. High notes have high gaps, low notes have low ones, and they arrive right on the beat. Tap to hop, hold to jump higher, and you'll hear a tune you know come together one jump at a time.
  Three musicians play along. Bump a wall and one goes quiet; play eight clean notes and they come back.
  Five classics, from Twinkle, Twinkle to Ode to Joy. Each verse plays a little faster, from dawn to starlight.
  For everyone: note names and colours for young musicians, close calls and high scores for the rest, and an Easy mode where a bump never ends the song.
  No ads. No account. Plays offline.
- **Category:** Music

## Manual check on a phone
- [ ] Music stays in time with the walls, also after pausing and over Bluetooth
- [ ] A child of about 5 can finish the tutorial and a song on Easy
- [ ] Jump responds instantly; play stays smooth for two minutes on a mid-range phone
- [ ] Sound, music and vibration switches each work
- [ ] Back button pauses, then leaves; switching apps pauses; Resume counts down
- [ ] "Keep going" works once; notes are not paid twice
- [ ] Stars, best scores, skin and settings survive closing the app
- [ ] Airplane mode; large text; TalkBack on menus; "Fewer effects"
