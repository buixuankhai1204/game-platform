---
name: add-asset
description: Bring art or sound into a game with its license recorded - Kenney, Poly Haven, Freesound, or made here.
argument-hint: "<what is needed>"
---

# Adding an asset

1. **Pick a source.**
   - **Kenney** (art, UI, sound): CC0, no credit needed. Read the license file inside the pack.
   - **Poly Haven** (3D: sky photographs, scanned textures, models): CC0, no credit needed. Take 1k
     unless more is seen on screen. Do not scrape the site, which its terms bar; calls to its API need a
     `User-Agent` naming the game, never a person.
   - **Freesound**: on the website, filter by license "Creative Commons 0". CC BY only when nothing
     else fits. Never BY-NC or Sampling+: they rule out ever earning from the game. Use the website, not
     the API: originals need OAuth2 and commercial API use needs an agreement.
   - **Made here**: placeholder shapes and short sounds from a script are fine and are `original`.
2. **Ask.** Tell the user the page, file, license and size, and wait for a yes before downloading.
3. **Trim.** Unpack in `raw-assets/` (ignored by git). Copy only what the game loads.
   - Pixel art: PNG at its native size. Sound: mono where it can be, `.ogg` plus `.mp3` or `.m4a`,
     loaded in Phaser as `this.load.audio('coin', ['audio/coin.ogg', 'audio/coin.mp3'])`. A short sound
     made here may be a single `.wav`.
   - 3D: sky as `.hdr`; textures as `.jpg` with power-of-two sides that tile; a normal map in the OpenGL
     form (`nor_gl` on Poly Haven).
4. **Record** in `credits.json`:
   `{ "path": "audio/coin.ogg", "author": "<uploader>", "license": "CC0-1.0", "source": "https://freesound.org/s/<id>/" }`.
   The first CC BY asset also needs a credits screen in the game: title, author, link, license.
5. **Check**: `npm run check:assets`, then `asset-reviewer` on the PR.
