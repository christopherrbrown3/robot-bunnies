/**
 * Optional bonus discoveries, one per level (stable ids from src/content/levels.json).
 *
 * These are side-treats, never required: no spelling is obligatory here and
 * there is no time pressure or penalty for skipping. Prompts are short and
 * friendly for early readers.
 *
 * Kinds:
 * - 'spot':   tokens[0] is the correct answer and the prompt names it plainly;
 *             the runtime shuffles the choice order.
 * - 'echo':   tokens list a three-symbol sequence (all unique) for the child
 *             to watch and repeat back; prompts never describe by color only.
 * - 'rescue': tokens are three things to find and tap individually.
 *
 * Labels stay at 15 characters or fewer, titles at 28, rewards at 24.
 */

export interface DiscoveryContent {
  kind: 'spot' | 'echo' | 'rescue';
  title: string;
  prompt: string;
  tokens: readonly [string, string, string];
  reward: string;
}

export const DISCOVERIES: Readonly<Record<number, DiscoveryContent>> = {
  // Level 1 — cage in the hot pink castle, Bunny Police handover
  1: {
    kind: 'spot',
    title: 'The Shiny Key',
    prompt: 'Tap the key that the Bunny Police gave Lyla.',
    tokens: ['Key', 'Sock', 'Spoon'],
    reward: 'Bonus flowers for Lyla!'
  },
  // Level 2 — inside the giant rainbow
  2: {
    kind: 'echo',
    title: 'Rainbow Echo',
    prompt: 'Watch the rainbow sparkles blink, then repeat them!',
    tokens: ['Star', 'Clover', 'Rainbow'],
    reward: 'Sparkle flowers galore!'
  },
  // Level 3 — Prism Hall paint doors
  3: {
    kind: 'spot',
    title: 'The Winking Pot',
    prompt: 'Tap the smiley pot hiding with the paint pots.',
    tokens: ['Smiley pot', 'Striped pot', 'Dotty pot'],
    reward: 'Paint-splash bonus!'
  },
  // Level 4 — sky clouds
  4: {
    kind: 'rescue',
    title: 'Cloud Friends',
    prompt: 'Tap the bird, the moon and the star hiding in the clouds.',
    tokens: ['Bird', 'Moon', 'Star'],
    reward: 'Bonus flowers! Hooray!'
  },
  // Level 5 — castle garden with beads and topiaries
  5: {
    kind: 'rescue',
    title: 'Flutter Friends',
    prompt: 'Tap the butterfly, ladybug and bumblebee in the garden!',
    tokens: ['Butterfly', 'Ladybug', 'Bumblebee'],
    reward: 'Bonus flower shower!'
  },
  // Level 6 — moonlit meadow with glowing mushrooms
  6: {
    kind: 'echo',
    title: 'Glow Blink',
    prompt: 'Watch the meadow lights blink, then copy them!',
    tokens: ['Mushroom', 'Flower', 'Star'],
    reward: 'Moonlight bonus flowers!'
  },
  // Level 7 — woodland bridge of stepping stones
  7: {
    kind: 'spot',
    title: 'The Lucky Stone',
    prompt: 'Tap the clover stone that looks lucky.',
    tokens: ['Clover stone', 'Dot stone', 'Swirl stone'],
    reward: 'Bridge bonus flowers!'
  },
  // Level 8 — colorful zoo, giraffe and acacia trees
  8: {
    kind: 'rescue',
    title: 'Zoo Peekaboo',
    prompt: 'Tap the giraffe, the parrot and the turtle at the zoo!',
    tokens: ['Giraffe', 'Parrot', 'Turtle'],
    reward: 'Zoo bonus flowers!'
  },
  // Level 9 — zoo treetop walkways
  9: {
    kind: 'echo',
    title: 'Bird Beat Echo',
    prompt: 'Watch the birds tap three beats, then tap them back!',
    tokens: ['Leaf', 'Bell', 'Drum'],
    reward: 'Treetop bonus flowers!'
  },
  // Level 10 — river of numbered stones
  10: {
    kind: 'spot',
    title: 'The Fish Stone',
    prompt: 'Tap the fish stone by the sparkling river.',
    tokens: ['Fish stone', 'Frog stone', 'Duck stone'],
    reward: 'Splash-tastic flowers!'
  },
  // Level 11 — golden greenhouse flower sorting
  11: {
    kind: 'spot',
    title: 'The Starry Pot',
    prompt: 'Tap the gold star pot in the greenhouse.',
    tokens: ['Gold star pot', 'Blue dot pot', 'Red stripe pot'],
    reward: 'Golden bonus flowers!'
  },
  // Level 12 — snowy Christmas village
  12: {
    kind: 'rescue',
    title: 'Snowman Rescue',
    prompt: "Tap the snowman's hat, scarf and button!",
    tokens: ['Hat', 'Scarf', 'Button'],
    reward: 'Snowman says thanks!'
  },
  // Level 13 — the bouncing hand hall
  13: {
    kind: 'spot',
    title: 'Pillow for the Hands',
    prompt: 'Tap the soft pillow for the sleepy hands.',
    tokens: ['Pillow', 'Drum', 'Cake'],
    reward: 'Cozy bonus flowers!'
  },
  // Level 14 — sunny orchard with clue signs
  14: {
    kind: 'spot',
    title: 'The Winking Apple',
    prompt: 'Tap the smiling apple up in the tree.',
    tokens: ['Smiling apple', 'Big apple', 'Leafy apple'],
    reward: 'Orchard bonus flowers!'
  },
  // Level 15 — rainbow skybridge return
  15: {
    kind: 'echo',
    title: 'Skybridge Echo',
    prompt: 'Watch the bridge sparkles blink, then copy them!',
    tokens: ['Star', 'Moon', 'Cloud'],
    reward: 'Sky bonus flowers!'
  },
  // Level 16 — town lanterns and clock tower
  16: {
    kind: 'spot',
    title: 'The Star Lantern',
    prompt: 'Tap the star lantern glowing by the tower.',
    tokens: ['Star lantern', 'Round lantern', 'Tall lantern'],
    reward: 'Tick-tock bonus!'
  },
  // Level 17 — robot workshop
  17: {
    kind: 'echo',
    title: 'Robot Blink Code',
    prompt: 'Watch the robot blink three symbols, then copy them!',
    tokens: ['Gear', 'Bolt', 'Battery'],
    reward: 'Beep! Bonus flowers!'
  },
  // Level 18 — the flower vault
  18: {
    kind: 'rescue',
    title: 'Hidden Bundles',
    prompt: 'Tap the tulip, rose and daisy bundles hiding here!',
    tokens: ['Tulip bundle', 'Rose bundle', 'Daisy bundle'],
    reward: 'Vault bonus flowers!'
  },
  // Level 19 — training meadow bow practice
  19: {
    kind: 'spot',
    title: 'The Bunny Target',
    prompt: 'Tap the bunny target on its stand.',
    tokens: ['Bunny target', 'Star target', 'Heart target'],
    reward: 'Target bonus flowers!'
  },
  // Level 20 — return to the castle garden
  20: {
    kind: 'rescue',
    title: 'Banner Hunt',
    prompt: 'Tap the lion, crown and flower banners!',
    tokens: ['Lion banner', 'Crown banner', 'Flower banner'],
    reward: 'Banner bonus flowers!'
  },
  // Level 21 — the king's control room
  21: {
    kind: 'echo',
    title: 'Blinking Panel',
    prompt: 'Watch the panel lights blink, then copy them!',
    tokens: ['Moon', 'Star', 'Bolt'],
    reward: 'Buzz! Bonus flowers!'
  },
  // Level 22 — the monster's giant flower garden
  22: {
    kind: 'rescue',
    title: 'Brave Flowers',
    prompt: 'Tap the sunflower, bluebell and clover to feel brave!',
    tokens: ['Sunflower', 'Bluebell', 'Clover'],
    reward: 'Bravery bonus flowers!'
  },
  // Level 23 — the final flower clearing
  23: {
    kind: 'echo',
    title: 'Monster Echo',
    prompt: 'Watch the monster blink three symbols, then copy them!',
    tokens: ['Heart', 'Star', 'Moon'],
    reward: 'Monster bonus flowers!'
  }
};