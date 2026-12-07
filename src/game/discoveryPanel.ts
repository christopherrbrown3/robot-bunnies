import { play } from '../audio/sfx';
import type { DiscoveryContent } from './discoveryContent';
import { tokenPicture } from './discoverySymbols';

const css = `
.rb-field { box-sizing:border-box; width:calc(100vw - 24px); max-width:640px; max-height:calc(100vh - 16px); max-height:calc(100dvh - 16px); overflow:auto;
  border:3px solid #554467; border-radius:20px; padding:clamp(12px,2.2vh,24px) clamp(14px,3vw,30px); color:#392c49;
  background:#fff9e8; box-shadow:0 6px 0 #563d64,0 16px 54px #24153566; font:600 clamp(14px,2.6vh,18px)/1.3 "Avenir Next","Trebuchet MS",sans-serif;
  touch-action:pan-y; text-align:center; }
.rb-field-shade { position:fixed; inset:0; z-index:1100; background:#241c3ec4; }
.rb-field.fallback[open] { display:block; position:fixed; z-index:1101; top:50%; left:50%; margin:0; transform:translate(-50%,-50%); }
.rb-field::backdrop { background:#241c3ec4; }
.rb-field * { box-sizing:border-box; }
.rb-field header { display:flex; justify-content:space-between; align-items:center; }
.rb-field header small { color:#76577c; font-weight:800; letter-spacing:.09em; text-transform:uppercase; }
.rb-field h2 { margin:2px 0 4px; font-size:clamp(23px,5.5vh,36px); line-height:1.04; color:#48335e; }
.rb-field p { margin:5px 0 9px; }
.rb-field button { color:inherit; font:inherit; cursor:pointer; touch-action:manipulation; min-height:44px; }
.rb-field button:focus-visible { outline:3px solid #24638b; outline-offset:2px; }
.rb-field .plain { border:0; padding:0 10px; background:transparent; font-size:.9em; text-decoration:underline; }
.rb-field .ink { color:white; background:#64427d; padding:6px 20px; border:0; border-radius:12px; }
.rb-field .clue { display:flex; align-items:center; justify-content:center; gap:8px; padding:4px; }
.rb-field figure { display:grid; justify-items:center; margin:0; padding:4px 9px; background:#fff; border:2px dashed #b5a182; border-radius:10px; }
.rb-field figure.done { border-style:solid; border-color:#33765d; background:#dbf2dc; }
.rb-field svg { display:block; width:clamp(34px,8.2vh,56px); height:clamp(34px,8.2vh,56px); }
.rb-field figcaption { font-size:.8em; }
.rb-field .choices { display:flex; justify-content:center; gap:clamp(6px,2vw,18px); margin:10px 0 5px; }
.rb-field .choice { position:relative; display:grid; justify-items:center; align-content:center; flex:1; max-width:170px; min-width:0;
  background:#faf0d7; border:2px solid #a78a62; border-radius:12px; padding:7px 4px; box-shadow:0 3px 0 #ae956d; line-height:1.1; }
.rb-field .choice:active { transform:translateY(2px); box-shadow:none; }
.rb-field .choice b { font-size:clamp(12px,2.6vh,18px); }
.rb-field kbd { position:absolute; top:3px; left:5px; color:#66516d; font:700 12px/1.2 monospace; }
.rb-field .hinted { outline:4px solid #e79229; }
.rb-field .meadow { position:relative; display:block; height:clamp(130px,30vh,205px); overflow:hidden; border-radius:45% 17% 12px 12px / 13% 12% 12px 12px;
  background:radial-gradient(ellipse at 5% 108%,#75a67d 0 29%,transparent 30%),radial-gradient(ellipse at 94% 105%,#83b98b 0 38%,transparent 39%),
  linear-gradient(#d8f1eb 0 45%,#bdde9f 46% 100%); }
.rb-field .meadow .choice { position:absolute; width:29%; max-width:150px; min-height:54px; padding:3px; border-radius:50% 50% 12px 12px;
  background:#f7f6d3; border:2px dashed #54785c; box-shadow:none; overflow:hidden; }
.rb-field .meadow .choice:nth-child(1) { left:4%; bottom:7%; }
.rb-field .meadow .choice:nth-child(2) { left:35%; top:4%; }
.rb-field .meadow .choice:nth-child(3) { right:4%; bottom:14%; }
.rb-field .meadow .choice:not(:disabled)::after { content:''; position:absolute; pointer-events:none; inset:26% 0 22%;
  background:linear-gradient(32deg,#3e7d58 0 31%,transparent 32%),linear-gradient(-32deg,#6a9e62 0 36%,transparent 37%); }
.rb-field .choice:disabled { cursor:default; border-style:solid; background:#e8f9da; color:#315b44; }
.rb-field .meadow.clouds { background:radial-gradient(ellipse at 25% 105%,#fcfbff 0 34%,transparent 35%),radial-gradient(ellipse at 86% 97%,#f6f1ff 0 32%,transparent 33%),#bddded; }
.rb-field .meadow.snow { background:radial-gradient(ellipse at 25% 95%,white 0 35%,transparent 36%),linear-gradient(#bcd7e4,#edf6ff); }
.rb-field .meadow.clouds .choice:not(:disabled)::after,.rb-field .meadow.snow .choice:not(:disabled)::after { background:radial-gradient(ellipse at 8% 98%,#cadce9 0 38%,transparent 40%),radial-gradient(ellipse at 93% 99%,#c9dbe9 0 44%,transparent 45%); }
.rb-field .progress { display:flex; gap:7px; justify-content:center; margin:8px; }
.rb-field .step { width:22px; height:22px; border:2px dashed #9f8ca9; border-radius:50%; }
.rb-field .step.filled { background:#60a486; border:2px solid #447b66; }
.rb-field .feedback { min-height:1.4em; color:#4b5360; }
.rb-field .seal { display:grid; place-content:center; justify-items:center; width:104px; height:104px; border-radius:50%;
  margin:14px auto 8px; background:#f7dc9e; border:6px double #885d3e; box-shadow:0 0 0 4px #ffeabb;
  color:#674530; font-size:12px; font-weight:800; letter-spacing:.08em; }
@media (prefers-reduced-motion:no-preference) {
  .rb-field .pattern figure { animation:rb-echo .62s ease-in-out both; }
  .rb-field .pattern figure:nth-child(2) { animation-delay:.65s; }
  .rb-field .pattern figure:nth-child(3) { animation-delay:1.3s; }
  @keyframes rb-echo { 0%,100% {background:white} 45% {background:#ffe3a1; box-shadow:0 0 0 3px #a67828} }
  .rb-field .seal { animation:rb-imprint .24s ease-out; }
  @keyframes rb-imprint { from {transform:scale(1.12) rotate(-8deg);opacity:.55} to {transform:none;opacity:1} }
}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
}

function button(text: string, cls: string, action: () => void): HTMLButtonElement {
  const node = el('button', text, cls);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function shuffled(): number[] {
  const slots = [0, 1, 2];
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return slots;
}

export interface FieldPanel {
  suspend(): void;
  resume(): void;
  destroy(): void;
}

/** The whole encounter is input-driven. Pausing preserves the exact clue and answers. */
export function openFieldPanel(content: DiscoveryContent, levelId: number, award: () => boolean,
  leave: () => void, pause: () => void): FieldPanel {
  const { tokens, kind } = content;
  const dialog = el('dialog', '', 'rb-field');
  const native = typeof dialog.showModal === 'function';
  const shade = el('div', '', 'rb-field-shade');
  if (!native) {
    dialog.classList.add('fallback');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(shade);
  }
  let visible = false;
  const show = (): void => {
    visible = true;
    if (native) dialog.showModal();
    else { shade.hidden = false; dialog.setAttribute('open', ''); dialog.hidden = false; }
  };
  const hide = (): void => {
    visible = false;
    if (native) dialog.close();
    else {
      if (dialog.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      dialog.hidden = true;
      dialog.removeAttribute('open');
      shade.hidden = true;
    }
  };
  const style = el('style', css);
  const header = el('header');
  const kicker = el('small', `Field journal · ${levelId}`);
  const close = button('Skip', 'plain', leave);
  const tools = el('div');
  tools.append(button('Pause', 'plain', () => { if (visible) pause(); }), close);
  header.append(kicker, tools);
  const title = el('h2', content.title);
  title.id = 'rb-field-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const prompt = el('p', content.prompt);
  const clue = el('div', '', 'clue');
  const choices = el('div', '', kind === 'rescue' ? 'choices meadow' : 'choices');
  if (kind === 'rescue' && levelId === 4) choices.classList.add('clouds');
  if (kind === 'rescue' && levelId === 12) choices.classList.add('snow');
  const feedback = el('p', '', 'feedback');
  feedback.setAttribute('role', 'status');
  const actions = el('div');
  dialog.append(style, header, title, prompt, clue, choices, feedback, actions);

  const order = shuffled();
  const cards: HTMLButtonElement[] = [];
  const found = new Set<number>();
  let step = 0;
  let finished = false;
  let previewing = false;

  function finish(): void {
    finished = true;
    const saved = award();
    play('correct');
    const seal = el('div', '', 'seal');
    seal.append(tokenPicture(tokens[0], 0), el('span', `LEVEL ${levelId}`));
    title.textContent = content.reward;
    prompt.textContent = saved ? 'Stamp added to your field journal!' : 'Stamp earned! Device storage is unavailable.';
    clue.className = 'clue';
    clue.replaceChildren(seal);
    if (kind === 'rescue') {
      for (const [i, token] of tokens.entries()) {
        const friend = el('figure', '', 'done');
        friend.append(tokenPicture(token, i), el('figcaption', token));
        clue.append(friend);
      }
      seal.remove();
    }
    choices.remove();
    feedback.textContent = '+3 flowers';
    close.hidden = true;
    const next = button('Back to the trail', 'ink', leave);
    actions.replaceChildren(next);
    next.focus();
  }

  function choose(index: number): void {
    if (!visible || previewing || finished) return;
    const slot = order.indexOf(index);
    const card = cards[slot];
    if (kind === 'rescue') {
      if (found.has(index)) return;
      found.add(index);
      card.disabled = true;
      card.querySelector('b')!.textContent = tokens[index];
      card.setAttribute('aria-label', `${tokens[index]} rescued`);
      feedback.textContent = `${tokens[index]} is safe!  ${found.size} of 3`;
      play('bead');
      if (found.size < 3) return;
    } else {
      const expected = kind === 'spot' ? 0 : step;
      if (index !== expected) {
        feedback.textContent = kind === 'spot' ? 'Look at the picture and try another.' : `Try again, or use Show next for a hint.`;
        play('gentle');
        return;
      }
      if (kind === 'echo') {
        card.classList.remove('hinted');
        clue.children[step].classList.add('filled');
        step++;
        play('tile');
        feedback.textContent = `${step} of 3 echoed`;
        if (step < 3) return;
      }
    }
    finish();
  }

  function showClues(count: number): void {
    clue.replaceChildren();
    for (let i = 0; i < count; i++) {
      const fig = el('figure');
      const caption = kind === 'spot' ? tokens[i] : `${i + 1} · ${tokens[i]}`;
      fig.append(tokenPicture(tokens[i], i), el('figcaption', caption));
      clue.append(fig);
    }
  }
  if (kind === 'spot') showClues(1);
  for (const [slot, i] of order.entries()) {
    const card = button('', 'choice', () => choose(i));
    card.setAttribute('aria-label', kind === 'rescue' ? `Search hiding place ${slot + 1}` : tokens[i]);
    card.append(el('kbd', String(slot + 1)), tokenPicture(tokens[i], i), el('b', kind === 'rescue' ? 'Look here' : tokens[i]));
    choices.append(card);
    cards.push(card);
  }
  const hint = (): void => {
    if (finished || previewing || kind !== 'echo' || !visible) return;
    cards[order.indexOf(step)].classList.add('hinted');
    feedback.textContent = `Next up: ${tokens[step]}`;
  };
  function startEcho(): void {
    if (finished || !visible) return;
    previewing = false;
    clue.className = 'progress';
    clue.replaceChildren(...tokens.map((_, i) => el('span', '', i < step ? 'step filled' : 'step')));
    choices.hidden = false;
    feedback.textContent = `Your turn · ${step} of 3 echoed`;
    actions.replaceChildren(button('Show pattern', 'plain', previewEcho), button('Show next · H', 'plain', hint));
    cards[0].focus();
  }

  function previewEcho(): void {
    if (finished || !visible) return;
    previewing = true;
    choices.hidden = true;
    cards.forEach(card => card.classList.remove('hinted'));
    clue.className = 'clue pattern';
    showClues(3);
    feedback.textContent = 'Look from left to right. Press Ready when you want to try.';
    const ready = button('Ready', 'ink', startEcho);
    actions.replaceChildren(ready);
    ready.focus();
  }

  feedback.textContent = kind === 'rescue' ? 'Tap each hiding place to see who is inside.' : 'Choose the matching picture.';
  dialog.addEventListener('cancel', event => { event.preventDefault(); leave(); });
  dialog.addEventListener('keydown', event => {
    if (!visible) return;
    event.stopPropagation();
    if (event.repeat) { event.preventDefault(); return; }
    const key = event.key.toLowerCase();
    if (key === 'escape') { event.preventDefault(); leave(); }
    else if (/^[1-3]$/.test(key)) choose(order[Number(key) - 1]);
    else if (key === 'h') hint();
    else if (key === 'p') { event.preventDefault(); pause(); }
    else if (key === 'tab' && !native) {
      const buttons = Array.from(dialog.querySelectorAll('button')).filter(b => !b.disabled && b.offsetWidth > 0);
      const edge = event.shiftKey ? 0 : buttons.length - 1;
      if (document.activeElement === buttons[edge]) {
        event.preventDefault();
        buttons[event.shiftKey ? buttons.length - 1 : 0]?.focus();
      }
    }
  });
  dialog.addEventListener('keyup', event => { if (visible) event.stopPropagation(); });
  document.body.append(dialog);
  show();
  if (kind === 'echo') previewEcho();
  else cards[0].focus();
  let lastFocus: HTMLElement | null = null;
  return {
    suspend: () => { lastFocus = document.activeElement as HTMLElement; hide(); },
    resume: () => { if (dialog.isConnected && !visible) { show(); lastFocus?.focus(); } },
    destroy: () => { hide(); dialog.remove(); shade.remove(); }
  };
}
