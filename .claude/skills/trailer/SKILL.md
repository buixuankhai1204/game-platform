---
name: trailer
description: Prepare a gameplay trailer - record clips and write the shot list for the user to edit in CapCut.
argument-hint: "<game or feature>"
---

# Trailer

The user edits and exports in CapCut; there is no public API and its terms bar automated use.

1. **Clips**: a Playwright script with `recordVideo: { dir: 'raw-assets/trailer', size }`, one clip per
   shot, driving real input. Match the target: 1280x720 for YouTube, 720x1280 for TikTok or Reels. Output is
   `.webm`; if the user's CapCut does not import it, convert it to `.mp4`.
2. **Shot list**: time, clip, on-screen text, sound. Gameplay in the first two seconds; 15 to 30 seconds.
3. **Sound**: from `public/assets/`, with credit lines for anything CC BY.
4. **Tell the user**:
   - CapCut's music is not cleared for this: "Sounds" are personal use, "Commercial Sounds" only on CapCut
     and TikTok. Bring our own.
   - Free export has no watermark for our own clips and free tools; a Pro template or effect adds one, and
     the default ending clip has to be deleted.
   - Uploading gives CapCut a broad, lasting licence over the clips.
