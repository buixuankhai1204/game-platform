---
name: trailer
description: Prepare a gameplay trailer - capture footage and a shot list for the user to edit in CapCut.
---

# Trailer

CapCut has no public API or CLI we found, and its terms bar automated use: the user edits and
exports. You prepare:

1. Footage: a Playwright script with `recordVideo` at 1280x768 driving real input; save under
   `raw-assets/trailer/`.
2. A shot list: time, clip, on-screen text, sound.
3. Sound from our own `public/assets` (CC0 or credited CC BY), with the credit lines to paste.

Tell the user: CapCut's ordinary "Sounds" are for personal use and its "Commercial Sounds" are
limited to CapCut and TikTok, and uploading grants CapCut a broad licence over the content.
For a trailer published elsewhere, use none of CapCut's music and check each template and effect.
