// Chú heo đất: hình vẽ SVG và các cử động.
import { reduced } from './ticker.js';

export const LEVELS = [
  [0, 'Heo sơ sinh'], [1e6, 'Heo tập ăn'], [5e6, 'Heo ham ăn'], [1e7, 'Heo má phính'], [2.5e7, 'Heo tròn xoe'],
  [5e7, 'Heo sành điệu'], [1e8, 'Heo phú quý'], [2e8, 'Heo đại gia'], [5e8, 'Heo hoàng gia'], [1e9, 'Heo tỷ phú'],
];
export function levelOf(total) {
  let i = 0;
  while (i + 1 < LEVELS.length && total >= LEVELS[i + 1][0]) i++;
  const [from, name] = LEVELS[i], next = LEVELS[i + 1] || null;
  return { i, name, from, next: next && { at: next[0], name: next[1] }, progress: next ? (total - from) / (next[0] - from) : 1 };
}

const eye = (x) => `<g class="pig-eye" style="transform-origin:${x}px 108px"><ellipse cx="${x}" cy="108" rx="7.5" ry="9" fill="#3a2036"/><circle cx="${x + 2.6}" cy="104.5" r="3" fill="#fff"/><circle cx="${x - 2.4}" cy="111.5" r="1.5" fill="#fff" opacity=".7"/></g>`;
const shut = (x) => `<path d="M${x - 9} 108q9 8 18 0" fill="none" stroke="#3a2036" stroke-width="3.6" stroke-linecap="round"/>`;

const WEAR = {
  bow: '<g transform="translate(64 60) rotate(-24)"><path d="M0 0C-8-16-26-15-25 0c-1 15 17 16 25 0zM0 0C8-16 26-15 25 0c1 15-17 16-25 0z" fill="#ff4f7e"/><path d="M-6-2c-5-6-10-6-13-3M6-2c5-6 10-6 13-3" stroke="#c92b5b" stroke-width="2" fill="none" stroke-linecap="round"/><circle r="6.5" fill="#ff86a7"/></g>',
  shades: '<g><path d="M76 98q44-9 88 0l-3 13c-2 10-10 13-19 13-10 0-15-7-17-16q-5-3-10 0c-2 9-7 16-17 16-9 0-17-3-19-13z" fill="#2a1f3d"/><path d="M86 102l12 1-8 14q-5-5-4-15zM136 104l12-1-9 15q-4-6-3-14z" fill="#fff" opacity=".28"/></g>',
  chain: '<g fill="none"><path d="M66 164q54 38 108 0" stroke="#e79a00" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 9.5"/><circle cx="120" cy="186" r="12" fill="#ffc736" stroke="#e79a00" stroke-width="3"/><path d="M116 181h8M120 181v11M115 187h10" stroke="#a86400" stroke-width="2.4" stroke-linecap="round"/></g>',
  crown: '<g transform="translate(171 57) rotate(24)"><path d="M-21 8l-4-24 13 9L0-24l12 17 13-9-4 24z" fill="#ffc736" stroke="#e79a00" stroke-width="3" stroke-linejoin="round"/><circle cy="-1" r="3.6" fill="#ff4f7e"/><circle cx="-12" cy="1" r="2.6" fill="#4cb6ff"/><circle cx="12" cy="1" r="2.6" fill="#4cb6ff"/></g>',
  santa: '<g transform="translate(66 56) rotate(-26)"><path d="M-25 6C-22-26-2-44 24-34c9 4 13 12 12 19C27-22 21-10 25 6z" fill="#e5304f"/><path d="M-6-30C6-33 16-30 21-20" stroke="#b81d3a" stroke-width="2.4" fill="none" stroke-linecap="round"/><rect x="-31" y="1" width="62" height="14" rx="7" fill="#fff"/><circle cx="37" cy="-12" r="8" fill="#fff"/></g>',
  nightcap: '<g transform="translate(66 56) rotate(-26)"><path d="M-25 6C-22-26-2-44 24-34c9 4 13 12 12 19C27-22 21-10 25 6z" fill="#5b6ee1"/><g fill="#ffd968"><circle cx="-6" cy="-16" r="3"/><circle cx="10" cy="-24" r="2.4"/><circle cx="8" cy="-6" r="3"/></g><rect x="-31" y="1" width="62" height="13" rx="6.5" fill="#dfe5ff"/><circle cx="37" cy="-12" r="7" fill="#ffd968"/></g>',
};

export function pigSVG({ level = 0, sleepy = false, season = '', gold = level >= 9 } = {}) {
  const hat = sleepy ? 'nightcap' : season === 'noel' ? 'santa' : level >= 1 ? 'bow' : '';
  const c = gold ? ['#fff0b8', '#ffd35c', '#f0a417', '#c97a00'] : ['#ffdbe5', '#ffa9c1', '#f77fa3', '#d9557f'];
  return `<svg class="pig-svg" viewBox="0 0 240 230" aria-hidden="true">
  <defs>
    <radialGradient id="pg-b" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="${c[0]}"/><stop offset=".48" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>
    <linearGradient id="pg-l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>
  </defs>
  <ellipse class="pig-shadow" cx="120" cy="217" rx="78" ry="9"/>
  <g class="pig-all">
    <path class="pig-tail" d="M203 132c18-2 22-20 10-22-10-1-11 13 2 14 9 1 15-5 17-10" fill="none" stroke="${c[2]}" stroke-width="7" stroke-linecap="round"/>
    <g fill="url(#pg-l)"><rect x="62" y="176" width="32" height="40" rx="14"/><rect x="146" y="176" width="32" height="40" rx="14"/></g>
    <g class="pig-body">
      <g class="pig-ear pig-ear-l"><path d="M60 84C44 62 42 44 48 36c18-1 36 10 44 26z" fill="${c[2]}"/><path d="M64 77C55 63 52 52 54 46c11 1 22 8 28 17z" fill="${c[3]}" opacity=".55"/></g>
      <g class="pig-ear pig-ear-r"><path d="M180 84c16-22 18-40 12-48-18-1-36 10-44 26z" fill="${c[2]}"/><path d="M176 77c9-14 12-25 10-31-11 1-22 8-28 17z" fill="${c[3]}" opacity=".55"/></g>
      <ellipse cx="120" cy="130" rx="92" ry="76" fill="url(#pg-b)"/>
      <ellipse cx="88" cy="80" rx="26" ry="11" fill="#fff" opacity=".42" transform="rotate(-24 88 80)"/>
      <rect x="97" y="58" width="46" height="9" rx="4.5" fill="#7c2f4c"/><rect x="97" y="58" width="46" height="4" rx="2" fill="#4d1a30"/>
      <ellipse cx="62" cy="134" rx="14" ry="9" fill="#ff5c86" opacity=".38"/><ellipse cx="178" cy="134" rx="14" ry="9" fill="#ff5c86" opacity=".38"/>
      ${level >= 6 ? WEAR.chain : ''}
      <g class="pig-face">
        ${sleepy ? shut(86) + shut(154) : eye(86) + eye(154)}
        <g class="pig-happy">${`<path d="M77 111q9-13 18 0M145 111q9-13 18 0" fill="none" stroke="#3a2036" stroke-width="4.4" stroke-linecap="round"/>`}</g>
        <path class="pig-mouth" d="M104 156q16 14 32 0" fill="none" stroke="#8f2f52" stroke-width="4" stroke-linecap="round"/>
        <ellipse class="pig-open" cx="120" cy="161" rx="11" ry="9" fill="#8f2f52"/>
        <ellipse cx="120" cy="133" rx="27" ry="19" fill="${c[1]}"/><ellipse cx="120" cy="131" rx="27" ry="18" fill="${c[0]}"/>
        <ellipse cx="110" cy="132" rx="4.6" ry="7" fill="${c[3]}"/><ellipse cx="130" cy="132" rx="4.6" ry="7" fill="${c[3]}"/>
        ${level >= 5 && !sleepy ? WEAR.shades : ''}
      </g>
      ${hat ? WEAR[hat] : ''}
      ${level >= 8 && !sleepy ? WEAR.crown : ''}
    </g>
  </g></svg>`;
}

// Đầu heo nhỏ chạy trên thanh tiến độ.
export const pigHead = `<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M7 12C3 6 4 2 6 1c5 0 9 3 11 7zM33 12c4-6 3-10 1-11-5 0-9 3-11 7z" fill="#e8618a"/><ellipse cx="20" cy="20" rx="17" ry="14.5" fill="#ff9dba"/><ellipse cx="20" cy="23.5" rx="7" ry="5" fill="#ffd3e0"/><circle cx="17.6" cy="23.5" r="1.4" fill="#c4456f"/><circle cx="22.4" cy="23.5" r="1.4" fill="#c4456f"/><circle cx="12" cy="16.5" r="2.1" fill="#3a2036"/><circle cx="28" cy="16.5" r="2.1" fill="#3a2036"/></svg>`;

const play = (el, frames, opts) => el && !reduced() && el.animate(frames, opts);

export function munch(root) {
  play(root.querySelector('.pig-body'), [
    { transform: 'scale(1,1)' }, { transform: 'scale(1.05,.94)', offset: 0.25 }, { transform: 'scale(.975,1.035)', offset: 0.55 }, { transform: 'scale(1,1)' },
  ], { duration: 420, easing: 'ease-out' });
}
export function hop(root) {
  play(root.querySelector('.pig-all'), [
    { transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(6px) scale(1.09,.88)', offset: 0.14 },
    { transform: 'translateY(-46px) scale(.95,1.07) rotate(-3deg)', offset: 0.45 }, { transform: 'translateY(4px) scale(1.07,.91)', offset: 0.76 }, { transform: 'translateY(0) scale(1,1)' },
  ], { duration: 720, easing: 'cubic-bezier(.35,0,.4,1)' });
  play(root.querySelector('.pig-shadow'), [{ transform: 'scale(1)' }, { transform: 'scale(.62)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 720 });
  root.classList.add('is-happy');
  clearTimeout(root._happy);
  root._happy = setTimeout(() => root.classList.remove('is-happy'), 1300);
}
