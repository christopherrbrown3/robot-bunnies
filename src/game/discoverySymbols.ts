/** Each picture is cut from a single ink outline, like a stamp in Lyla's journal. */
type Drawing = readonly [color: string, path: string];
const drawings: Record<string, Drawing> = {
  star: ['#ffc966', 'M24 4l5.7 12.4L44 18l-10.5 10 2.7 14L24 35l-12.2 7 2.7-14L4 18l14.3-1.6Z'],
  heart: ['#ed84a1', 'M24 40C18 35 4 26 4 15 4 4 19 1 24 12 32 0 46 5 44 17 43 26 32 35 24 40Z'],
  bell: ['#f6c463', 'M8 32c6-5 3-23 16-23s10 18 16 23v3H8ZM19 38q5 8 10 0M22 7V4h4v3'],
  leaf: ['#8bc486', 'M7 35C4 17 20 6 42 5c-1 23-13 36-32 32ZM6 42 33 15M16 31l-1-8m8 2 8-1'],
  flower: ['#f799bf', 'M24 33v10m0-4q6-8 13-6-4 8-13 7M17 13C9 1 25-2 27 10c7-10 20-1 10 7 14 0 10 16-1 13 4 12-12 15-15 3-8 9-19-1-10-9C0 19 6 8 17 13ZM19 22a5 5 0 1 0 10 0 5 5 0 1 0-10 0Z'],
  moon: ['#c1ace8', 'M32 4C21 10 18 24 28 31q7 6 16 2C31 55-1 41 6 19 10 9 20 3 32 4Z'],
  cloud: ['#c4dfec', 'M12 36C0 35 1 20 12 19c0-15 22-17 26-3 14 1 13 21-1 21Z'],
  key: ['#f3cb73', 'M21 25a12 12 0 1 1 7-7l16 16-1 8-7-1-1-6-5 1-1-6ZM10 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z'],
  bunny: ['#f6dfd0', 'M15 22C0-2 16-6 20 19l6-1C25-5 40-3 34 21c16 14 3 24-11 23C7 44 1 31 15 22ZM15 30h1m13 0h1m-9 6 3 2 3-2'],
  bird: ['#e8af73', 'M6 24 2 16l12 4c7-2 7-14 19-12q7 2 8 9l5 3-7 3c-1 16-19 21-30 10ZM14 26q9 7 16-4M32 14h1M20 37v5m6-6v6'],
  rainbow: ['#eeacac', 'M3 37C2-1 46-1 45 37H34c0-24-21-24-21 0ZM8 36C8 6 40 6 40 36'],
  apple: ['#e9918c', 'M24 14C8 4 0 21 8 35q7 12 16 5c11 6 18-2 20-17 1-12-10-16-20-9ZM24 13q-1-6 4-10m0 7q3-9 11-7-2 7-11 7Z'],
  gear: ['#a7c2cb', 'M18 8l2-5h8l2 5 6 3 5-1 4 7-4 4v6l4 4-4 7-6-2-5 3-2 6h-8l-2-6-5-3-6 2-4-7 4-4v-6l-4-4 4-7 5 1ZM16 24a8 8 0 1 0 16 0 8 8 0 1 0-16 0Z'],
  crown: ['#f4c761', 'M5 13l12 9 7-17 8 17 11-9-5 23H10ZM10 39h28'],
  fish: ['#88cbda', 'M14 24C22 7 37 9 45 24c-9 14-23 16-31 0ZM14 24 3 13v22Zm19-4h1'],
  sock: ['#9cbae1','M19 4h19l-2 23c-1 5-5 7-9 9l-9 6c-12 5-19-7-10-14l10-5ZM19 11h17M9 28l8 12'],
  spoon: ['#c1cbd2','M32 3c12 1 13 14 5 21q-4 4-9 3L13 44q-5 4-8-1-2-3 2-7l17-16C18 13 24 3 32 3Z'],
  clover: ['#85c393','M22 25C0 29 1 10 14 11c-4-15 15-14 15 0 10-11 23 3 9 12 17 6 4 22-8 10l-6-5q-1 12-11 16l-2-4q8-4 11-15Z'],
  smiley: ['#ffe4a7','M6 24a18 18 0 1 0 36 0 18 18 0 1 0-36 0ZM16 18h2m12 0h2M15 28q9 12 18-1'],
  striped: ['#92558a','M5 17l25-9 3 6-25 9Zm5 13 26-10 3 6-25 10Z'],
  dotty: ['#4c76a4','M8 14a5 5 0 1 0 10 0 5 5 0 1 0-10 0Zm18 6a6 6 0 1 0 12 0 6 6 0 1 0-12 0ZM12 33a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z'],
  swirl: ['#a1d6c5','M6 35C-4 13 21-2 36 10s4 31-9 30S7 23 19 17s17 7 10 12-11-4-5-5'],
  butterfly: ['#dc9acb','M22 22C12-4-5 5 7 24c-12 16 7 24 15 6l2 9 2-10c11 18 27 9 15-5C55 7 38-7 26 20l3-12m-6 12-5-12Z'],
  ladybug: ['#ea927e','M14 13c1-11 18-11 20 0 19 16 7 32-10 32S-4 29 14 13Zm0 0q10-4 20 0M24 14v29M13 22h2m-3 9h2m17-8h2m0 9h2'],
  bumblebee: ['#f0c75d','M19 18C2 3 23-1 25 15 31-2 48 9 32 18c16 5 14 21-2 23-13 4-25-2-25-12 0-5 4-10 14-11Zm-3 3-2 16m11-17-2 19m11-15h1'],
  mushroom: ['#da9e9e','M18 25h12l4 18q-9 5-19 0ZM3 25C3 15 15 4 24 4s20 10 21 21q-19 7-42 0ZM13 19h2m9-7h2m8 8h2'],
  giraffe: ['#eac87f','M14 43l5-21q-10-8-8-14l8 4 1-8h4l1 8 6-1 2-8h4l-1 10q9 3 8 10-1 9-14 7l-2 13ZM14 34l6 1m8-16h1m6 6h1'],
  parrot: ['#79bd94','M9 43l6-16c-6-13 4-25 16-22q7 1 8 9l6 3-6 8-2-6c-3 11-8 18-17 17l-7 8ZM19 20q-5 10 1 10l9-12m3-7h1'],
  turtle: ['#9ac187','M5 28c0-17 26-25 33-7 8-9 13 5 4 9l-7 1 2 7h-6l-3-6-10 1-6 6H7l4-8-8-1ZM7 27h29M14 21l5-7 7 1 4 7-7 5Z'],
  drum: ['#e9ad9b','M6 17q18-9 36 0v20q-18 9-36 0ZM6 17q18 9 36 0M8 22l7 12 6-10 7 12 9-13M10 3l18 11m10-11L22 13'],
  frog: ['#86c699','M8 20C3 6 20 3 21 15h7C30 3 45 8 40 21c14 15-6 23-16 21S-4 35 8 20ZM12 15h2m19 1h2m-23 12q12 11 24-1'],
  duck: ['#edca70','M4 23l10 4c5-1 8-6 8-8-8-16 13-21 16-7l7 3-7 4c-1 21-12 27-26 20Q4 35 4 23Zm25-11h1'],
  hat: ['#8698be','M12 31l3-25h19l3 25 8 2-1 5H4l-1-5Zm1-8h23v7H12Z'],
  scarf: ['#dd939d','M6 12q16 6 32-6l4 10-11 7 8 15-8 6-10-18-9 15-9-4 9-15-7-1Zm12 10 10-3m0 14 7-5'],
  button: ['#b09bca','M3 24a21 21 0 1 0 42 0 21 21 0 1 0-42 0ZM8 24a16 16 0 1 0 32 0 16 16 0 1 0-32 0ZM17 18h2m10 0h2m-14 12h2m10 0h2'],
  pillow: ['#d3b1dd','M5 9q7-5 10 0 11-4 19 0 6-5 10 0-4 13 0 27-4 6-11 2-13 3-20 0-7 5-10-1 5-16 2-28Zm6 7q2 5 0 10'],
  cake: ['#eea4b7','M6 23q17-9 36 0v17H6Zm0 2q5 7 11 0 6 8 12 0 8 8 13 0M21 18V9h6v9m-4-11q-3-3 2-6 3 5-2 6Z'],
  bolt: ['#f8c961','M25 3h14L29 18h12L11 45l7-21H8Z'],
  battery: ['#9bcda2','M18 7V3h12v4h5v37H12V7ZM16 21h15v18H16Z'],
  rose: ['#e992a9','M24 31v14m0-7 10-5M12 10l8-6 9 2 8 3 2 10-4 8-10 5-11-3-6-10Zm5 1 11-1 5 9-9 6-9-7 6-5 5 4'],
  tulip: ['#e493b7','M10 7l9 8 5-12 6 12 9-9v11c0 19-30 21-29 0ZM24 31v14m-1-2q-15-2-17-13 12 0 17 13Z'],
  bluebell: ['#9cace3','M21 43V22C16 1 36 0 36 13q8 2 7 11l-4-2-4 3-4-4-5 1q0-8 6-9M19 37Q13 25 5 27q5 13 14 10Z'],
  lion: ['#e3b578','M6 14 13 7l7 1 5-6 8 5 7 1 1 9 5 6-4 8-2 7-9 3-7 4-7-5-8-1-2-9-5-6Zm7 7q12-15 24 0v10q-12 14-24 0Zm5 2h1m11 0h1m-9 6 3 2 2-2'],
  round: ['#f7da96','M7 24a17 17 0 1 0 34 0 17 17 0 1 0-34 0Z'],
  tall: ['#efbe80','M16 5h16v38H16Z']
};

const namespace = 'http://www.w3.org/2000/svg';
function ink(drawing: Drawing, transform?: string): SVGPathElement {
  const path = document.createElementNS(namespace, 'path');
  path.setAttribute('fill', drawing[0]);
  path.setAttribute('d', drawing[1]);
  path.setAttribute('fill-rule', 'evenodd');
  if (transform) path.setAttribute('transform', transform);
  return path;
}

const frames: Record<string, Drawing> = {
  pot: ['#d7aa8e','M7 14h34l-5 29H12Zm-2-5h38v7H5Z'],
  stone: ['#c3cccb','M3 35C1 22 11 7 24 6c13-1 23 13 21 27-1 10-38 14-42 2Z'],
  lantern: ['#b0a1a9','M12 13h24l4 26H8ZM8 12l16-8 16 8Zm4 29h24'],
  banner: ['#e3c9d2','M7 5h34v38l-17-7-17 7ZM4 4h40'],
  target: ['#dcc4aa','M21 31h6v14h-6ZM4 21a20 18 0 1 0 40 0 20 18 0 1 0-40 0Z']
};

const aliases: Record<string, string> = {
  dot: 'dotty', stripe: 'striped', daisy: 'flower', sunflower: 'flower',
  smiling: 'apple', leafy: 'apple', big: 'apple'
};

export function tokenPicture(token: string, index: number): SVGSVGElement {
  const words = token.toLowerCase().split(' ');
  const shape = words.find(word => drawings[word] || aliases[word]) ?? '';
  const drawing = drawings[aliases[shape] ?? shape] ?? drawings[['star','heart','leaf'][index]];
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '-2 -2 52 52');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('stroke', '#493e48');
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const frame = frames[words[words.length - 1]];
  if (frame) svg.append(ink(frame));
  const color = words.includes('red') ? '#cf655a' : shape === 'sunflower' ? '#edbd55' : drawing[0];
  const transform = frame ? 'translate(10 13) scale(.59)' : shape === 'big' ? 'translate(-2 -2) scale(1.1)' : undefined;
  svg.append(ink([color, drawing[1]], transform));
  if (shape === 'smiling') svg.append(ink(['none', 'M15 23h1m14 0h1m-16 5q8 12 17-1']));
  if (shape === 'leafy') svg.append(ink(drawings.leaf, 'translate(2 -2) scale(.46)'));
  return svg;
}
