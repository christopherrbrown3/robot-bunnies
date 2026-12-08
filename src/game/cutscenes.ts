/**
 * Short storybook cutscenes: skippable, replayable, captioned and optionally
 * narrated with text-to-speech, so story never depends on reading ability.
 *
 * Canon from Zoey is kept as-is. Lines marked PROPOSED in docs/DECISIONS.md
 * (why Lyla keeps collecting flowers, the monster's change of heart, the
 * ending) are adult proposals awaiting Zoey's review.
 */

export type PanelArt =
  | 'lyla-hello' | 'king-phone' | 'castle-cage' | 'police-key'
  | 'rainbow-jump' | 'zoo-warning' | 'workshop' | 'bow-hint'
  | 'monster-appears' | 'monster-friendly' | 'robots-free' | 'flowers-home'
  | 'christmas-village' | 'christmas-elves'
  | 'bow-ready' | 'zoo-shrink'
  | 'pink-note' | 'gus-hello' | 'moon-whisper' | 'cable-trail' | 'vault-glow' | 'king-secret';

export interface Panel { art: PanelArt; caption: string }
export interface Cutscene { id: string; title: string; panels: Panel[] }

export const CUTSCENES: Record<string, Cutscene> = {
  intro: {
    id: 'intro', title: 'The Hot Pink Castle',
    panels: [
      { art: 'lyla-hello', caption: 'This is Lyla. She looks like a normal fluffy white bunny with a pink fanny pack.' },
      { art: 'king-phone', caption: 'But Lyla is secretly a robot bunny! The king controls the robot bunnies with his phone.' },
      { art: 'castle-cage', caption: 'The king sends bunnies to collect magic flowers with money inside. He seems nice, but he locked Lyla in a cage in his hot pink castle.' },
      { art: 'police-key', caption: 'Then the Bunny Police sneak in with a key...' }
    ]
  },
  rainbow: {
    id: 'rainbow', title: 'Into the Rainbow',
    panels: [
      { art: 'rainbow-jump', caption: 'Lyla escapes the castle and jumps right inside a giant rainbow!' },
      { art: 'lyla-hello', caption: 'Now that she knows the king is evil, Lyla will keep the magic flowers safe from him.' }
    ]
  },
  zoo: {
    id: 'zoo', title: 'Zoo Surprise',
    panels: [
      { art: 'zoo-warning', caption: 'Lyla reaches the zoo. Watch out! Zoo animals jump down to grab bunnies carrying flowers.' },
      { art: 'zoo-shrink', caption: 'When you see the warning, tap Lyla to shrink as small as an ant!' }
    ]
  },
  christmas: {
    id: 'christmas', title: 'A Very Bunny Christmas',
    panels: [
      { art: 'christmas-village', caption: 'Lyla jumps through the portal into a snowy Christmas village! Twinkly trees, candy canes and snow everywhere!' },
      { art: 'christmas-elves', caption: 'Friendly elves wrapped a giant present for Lyla. Oh! Jingle bells fell off the sleigh. Tap them to pick them up!' }
    ]
  },
  workshop: {
    id: 'workshop', title: 'The Robot Workshop',
    panels: [
      { art: 'workshop', caption: 'Lyla sneaks into a secret workshop full of robot bunny parts.' },
      { art: 'king-phone', caption: 'Somewhere in here is a message about the king and his phone.' }
    ]
  },
  bow: {
    id: 'bow', title: 'Finding the Bow',
    panels: [
      { art: 'bow-hint', caption: 'The Bunny Police whisper: a magic bow and arrows are hidden in the training meadow.' },
      { art: 'lyla-hello', caption: 'Lyla will need it for the biggest challenge of all!' }
    ]
  },
  monster: {
    id: 'monster', title: 'The Giant Monster',
    panels: [
      { art: 'monster-appears', caption: 'A GIANT monster guards the last magic flowers!' },
      { art: 'bow-ready', caption: 'Lyla gets her bow and arrows ready. Tap the glowing stars to aim!' }
    ]
  },
  // Extra story beats (PROPOSED, not Zoey's canon): a clue about the king's phone in each act and a
  // snail named Gus who is always "almost there". STORYBOOK_ORDER stays as is so the map list is unchanged.
  clouds: {
    id: 'clouds', title: 'A Note in the Clouds',
    panels: [
      { art: 'rainbow-jump', caption: 'Lyla hops up, up, up into the fluffy clouds.' },
      { art: 'pink-note', caption: 'A sparkly pink note floats by! It has a tiny battery drawn on it, and it says 1%.' },
      { art: 'gus-hello', caption: "A little snail waves. \"Hi! I'm Gus! I'm almost there!\" Where is Gus going? Nobody knows." }
    ]
  },
  moonlight: {
    id: 'moonlight', title: 'The Moonlight Whisper',
    panels: [
      { art: 'lyla-hello', caption: 'Lyla tiptoes into the moonlit meadow. Shh! The flowers are glowing.' },
      { art: 'moon-whisper', caption: 'The Bunny Police whisper: "Every flower the bunnies bring makes the king\'s phone glow a little brighter."' },
      { art: 'gus-hello', caption: 'Plop! Gus slides in. "Am I late?" Lyla is already leaving. "Almost there!" says Gus.' }
    ]
  },
  cable: {
    id: 'cable', title: 'The Sparkly Cable',
    panels: [
      { art: 'lyla-hello', caption: 'Lyla reaches the sparkling river. Is that Gus, riding a lily pad? "Almost there!" he calls.' },
      { art: 'cable-trail', caption: 'Look! A long, sparkly cable lies on the ground. It glows brighter with every flower.' },
      { art: 'king-phone', caption: "Lyla follows the cable with her eyes. It goes all the way to the king's phone!" }
    ]
  },
  'sky-note': {
    id: 'sky-note', title: 'Gus Gets There First',
    panels: [
      { art: 'rainbow-jump', caption: 'Back in the rainbow! Gus is already waiting at the top. "Told you I would get here!"' },
      { art: 'pink-note', caption: 'He found another pink note. It says: "Sparkle low! Bring more flowers!" The king wrote it.' },
      { art: 'king-phone', caption: "So the king's phone needs flowers to work! Lyla's ears wiggle. She is close to the secret." }
    ]
  },
  vault: {
    id: 'vault', title: 'The Glowing Vault',
    panels: [
      { art: 'vault-glow', caption: 'The vault is full of glowing flowers. Their sparkle trickles down a cable, toward the castle.' },
      { art: 'workshop', caption: 'Uh-oh. Gus is stuck in a flowerpot! "Almost there," he says. "Almost out, too."' },
      { art: 'lyla-hello', caption: 'Lyla pulls Gus out and keeps the flowers safe. No more sparkle for the king!' }
    ]
  },
  'king-secret': {
    id: 'king-secret', title: "The King's Secret",
    panels: [
      { art: 'king-secret', caption: 'Lyla peeks into the castle. The king hugs his phone. It says 1%! "Please, a few more flowers!"' },
      { art: 'monster-appears', caption: 'That is the secret! The phone runs on flower sparkle. The last flowers are guarded by a GIANT monster!' },
      { art: 'gus-hello', caption: 'Gus slides in at last. "I am here! Right on time!" Everybody laughs.' }
    ]
  },
  ending: {
    id: 'ending', title: 'The End... for Now',
    panels: [
      { art: 'monster-friendly', caption: 'The rainbow arrow tickles the monster, and it shrinks into a tiny, friendly monster!' },
      { art: 'robots-free', caption: "The king's phone stops working. All the robot bunnies are free!" },
      { art: 'flowers-home', caption: 'Lyla brings the magic flowers home for everyone. You did it!' }
    ]
  }
};

export const STORYBOOK_ORDER = ['intro', 'rainbow', 'zoo', 'christmas', 'workshop', 'bow', 'monster', 'ending'];
