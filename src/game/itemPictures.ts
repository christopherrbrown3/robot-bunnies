/** The emoji shown while a painted picture loads or if the request fails. */
export const ITEM_EMOJI = {
  moon: '🌙', mushroom: '🍄', mouse: '🐭', owl: '🦉', butterfly: '🦋', frog: '🐸', flower: '🌷',
  star: '⭐', snail: '🐌', sunflower: '🌻', bunny: '🐰', bee: '🐝',
  pear: '🍐', peach: '🍑', pineapple: '🍍', apple: '🍎', cherries: '🍒', lemon: '🍋', orange: '🍊',
  tent: '⛺', guitar: '🎸', turtle: '🐢', grapes: '🍇', snake: '🐍',
  drum: '🥁', kite: '🪁', zebra: '🦓', umbrella: '☂️', penguin: '🐧'
} as const;

export type ItemPicture = keyof typeof ITEM_EMOJI;
