# Robot Bunnies: Lyla's Spelling Quest 🐰🌸

An iPad spelling-test adventure designed around **Zoey's actual weekly spelling words** (up to 20 per week), set in her 23-level cartoon Robot Bunnies world.

> **Authoritative design:** [Final Game Specification v1.0](docs/FINAL_SPEC.md). This supersedes earlier discussion, especially keyboard entry, the mastery threshold, audio, and in-game spelling.

## Current status

The 23-level game is playable in the browser. See [DECISIONS.md](docs/DECISIONS.md) for the original story ideas and additions made during development.

- **Find discoveries along the trail.** Stop at an Explore sign to match a picture, copy a pattern, or find hidden friends. A completed discovery adds three flowers and a stamp to the chapter trail. You can run past a sign or skip the activity.
- **Look for spring pads.** Step onto a pad to bounce through a flower arc. The trail continues if you jump past a pad.
- **Follow the chapter trail.** The illustrated cover introduces Lyla's world, and the map shows where you're headed and which stops you've stamped.

- **23 side-scrolling levels:** each has its own look, from the hot pink castle cage (Level 1) and inside the rainbow (Level 2), through a snowy Christmas village (Level 12), to the giant monster (Level 23). Lyla runs by herself. Tap anywhere to do her one high jump. When danger is coming, tap Lyla to shrink to ant size; she grows back when it's safe. Small obstacles bounce her back a little, and after a couple of bumps she gets a free helper hop. There are no pits, lives, timers or game over.
- **Zoey's ideas in the game:** the Bunny Police give Lyla the key and reveal that the king is evil. The tiger jumps out of a bush. If it catches Lyla, Ridensee rescues her automatically and puts her back where she was caught, and that tiger is gone. Zoo animals jump down from trees. Beads must be tapped to pick them up. A big hand presses down. There are rainbow paint doors, flowers with money inside, the purple-and-blue portal, the bow and arrows (found in Level 19), and the giant monster with star targets.
- **Christmas level (Level 12, "A Very Bunny Christmas"):** Zoey designed 22 levels; this one was added in the middle in November 2026. It has a snowy village at dusk with a sleigh across the moon, decorated Christmas trees, wrapped gifts to hop over, candy-cane platforms, a welcome arch hung with bells, a snowman, friendly elves who wave and cheer, and falling snow. Jingle bells that fell off the sleigh take the place of beads (tap them to pick them up), and the spelling object is the elves' giant present, which pops open full of flowers.
- **Spelling inside the platforming:** each level has one story object (cage lock, magic flower, gate, bow, the king's phone or the monster's heart). When Lyla reaches it, the whole world freezes and the spelling panel opens. After the word is answered, the object opens and play resumes with a short safe period. A level's prompt is saved the moment it is answered, so reloading never asks it again.
- **Letter tiles, not typing:** a full a–z tile bank with reusable letters. Apostrophe, hyphen and space tiles appear when any saved list uses them. Answer slots show the word's length. Tap a placed letter to take it out. There are Back, Clear, Hear word, Peek, Hint and Check buttons, and the iPad keyboard never opens. A wrong answer shows the correct spelling, with the missed letters glowing. The child can then hide it and retry, try with a hint, or skip. Hints, Peek and corrected answers are counted as help, never as independent.
- **Audio:** a parent's own recording of a word plays first, then a pre-generated storybook-voice clip, then (only if a grown-up turned on **Storybook voice for new words** in Parent Corner) a clip this device made earlier with Kokoro, then the iPad's text-to-speech. Speech never waits for a clip to be made. If neither works, the panel says so and offers Peek → hide → spell.
- **Mastery:** a word is **secure** after two independent correct spellings since its last miss, hint, peek or skip. Successes on different days are tracked and shown, but never required.
- **Scheduling:** every word on the active weekly list (1–20 words) appears at least once across the 23 levels. Spare levels go to weak current-week words first. Earlier weeks' words come back only while every current word is secure, and this is re-checked before each spare level.
- **Saving:** progress saves at checkpoints, right after each spelling answer, and on Pause → Save & leave. Leaving and coming back resumes at the same level and checkpoint. After all 23 levels, a gentle summary appears and a new playthrough can start.
- **Parent Corner:** a grown-up check (a math question, not security), then 1–20 words per week with earlier weeks kept. Each word shows a status (Not tried / Needs practice / Secure / Secure · 2+ days) and its counts. There is a summary line (covered in this run, needs practice, secure, secure across multiple days) and per-word **Record / Play / Delete** for parent voice clips. While recording, a red banner names the word, the word's row is highlighted, and the button turns into a pulsing **■ Stop** with a countdown (up to 5 s) and a live microphone level meter. Short tones mark the start and end. Word-list backup and recordings backup are separate files, and both can be erased. Extra practice is available: tricky words, or a full mock spelling test.
- **Privacy:** word lists, progress, stamps and voice recordings stay in this browser on the iPad (localStorage and IndexedDB). No backend, sign-in, tracking, ads or purchases. The illustrated cover and scenery are included in the offline game cache. Characters and props are drawn in code, and sound effects are synthesized locally. The optional on-device storybook voice is off by default; turning it on downloads the Kokoro model (~88 MB) once from huggingface.co, pinned to one commit. That download carries no words or other user data; everything else it needs is served by this site, and words are made and stored only on the device.

### Documentation

- **[Final Game Specification v1.0 — authoritative](docs/FINAL_SPEC.md)**
- [Research and evidence for spelling instruction](docs/SPELLING_RESEARCH.md)
- [Spelling-only learning design](docs/LEARNING_DESIGN.md)
- [Game design and narrative integration](docs/GAME_DESIGN.md)
- [Level-by-level storyline plan](docs/LEVEL_OUTLINE.md)
- [Character and story canon](docs/STORY_BIBLE.md)
- [Technical architecture](docs/TECHNICAL_DESIGN.md)
- [Implementation roadmap](docs/IMPLEMENTATION_PLAN.md)
- [What Zoey decided vs. our proposals](docs/DECISIONS.md)

## Tech

Phaser 3, TypeScript, Vite, vite-plugin-pwa, GitHub Pages. Home screen PWA; landscape-first iPad experience for older devices; static hosting; no backend. The game's 23 story locations are in [src/content/levels.json](src/content/levels.json).

## Run

```bash
npm install
npm test          # content validation, campaign, mastery and level-layout tests
npm run dev       # http://localhost:5173/
npm run build
npm run preview   # production build at http://localhost:4173/robot-bunnies/
npm run e2e       # optional: plays all 23 levels in Chromium (needs Playwright and a running preview)
npm run e2e:recording  # optional: checks the voice-recording cue with Chromium's fake microphone
```

On a computer, Space/↑ jumps, ↓ shrinks when in danger, P pauses, and letters, Backspace and Enter work in the spelling panel. On the iPad, everything is done by tapping.

## Deploy

GitHub Pages is set to **GitHub Actions** with the custom domain **[robotbunnies.christopherbrown.ai](https://robotbunnies.christopherbrown.ai/)**. Every push to `main` runs [deploy.yml](.github/workflows/deploy.yml). The workflow asks Pages for the site's base path and builds with it: `/` for the custom domain, or `/robot-bunnies/` if the custom domain is ever removed and the site goes back to `christopherrbrown3.github.io/robot-bunnies/`. If the page ever shows only a loading or error message, it reports which file failed to load.

On an iPad, open in Safari, then **Share → Add to Home Screen**. After an initial connected visit, the service-worker cache can help make the app available offline. **Speech synthesis may still need device voices or network** on older iPads.

### Updating the game on the iPad

The installed game checks for a new version when it opens, whenever it comes back on screen, and every 30 minutes while it is open. A new version downloads in the background and **waits**: the game never reloads by itself, so a level, a spelling answer or a voice recording is never cut off. When it is ready:

- The title screen and the adventure map show a green **✨ New version! Update** button (never during a level). Tapping it restarts the game into the new version, and the title screen says "Robot Bunnies is up to date!". Progress, word lists and recordings are all kept.
- **Parent Corner → Game version** shows which version is installed (for example `v0.1.0 · f9eafe9 · Nov 7, 2026`: package version, commit and build date; the title screen shows it in the top-left corner too), with **Check for updates** and **Update now** buttons.
- If nobody taps Update, the new version starts the next time the game is fully closed and reopened.

The first time an iPad gets this update system, it arrives that last way: the older version already on the iPad downloads it quietly, and it takes over after the game is closed (swipe it away in the app switcher) and opened again.

## Scope

This is **not** a general first-grade literacy and math application anymore. Spellings supplied by school are the learning target. The game world remains Zoey's original invention, but any educational interaction should directly support spelling retrieval, corrective feedback or later review.

## License & child privacy

No license selected. The repository is public; do not commit private records, a child's spelling progress, identifying information or recordings. Local browser data may disappear if Safari storage is cleared; use a backup. All game artwork should be original or properly licensed.
