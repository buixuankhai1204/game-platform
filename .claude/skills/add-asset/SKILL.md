---
name: add-asset
description: Bring art or sound into the game with its license recorded - Kenney, Freesound, or our own.
argument-hint: "<what is needed>"
---

# Adding an asset

1. Pick the source.
   - **Kenney** (art, UI, audio): the All-in-1 page on itch.io states CC0, no attribution. Check
     the license file inside each pack.
   - **Freesound**: filter to Creative Commons 0. CC BY is allowed with visible credit. Reject
     BY-NC and Sampling+. Download on the website: originals need OAuth2 through the API, and
     commercial use of the API needs an agreement with its operator.
2. Tell the user the file, source, license and size, and wait for a yes before downloading.
3. Unpack into `raw-assets/` (ignored by git). Copy only the files the game uses into
   `public/assets/`.
4. Add to `credits.json`:
   `{"path":"audio/coin.ogg","author":"<uploader>","license":"CC0-1.0","source":"https://..."}`
5. `npm run check:assets`, then ask for an `asset-reviewer` pass.
