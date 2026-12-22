// Mưa xu, pháo giấy và tiếng leng keng.
import { reduced } from './ticker.js';
import { prefs } from './store.js';

let canvas, ctx, bits = [], raf = 0, last = 0, W = 0, H = 0;
const COLORS = ['#ff5f8f', '#ffc736', '#3fb6ff', '#5ccf7c', '#ff8a3d', '#a98bff'];

function coinSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d');
  const fill = g.createRadialGradient(36, 32, 6, 48, 48, 46);
  fill.addColorStop(0, '#fff3b0'); fill.addColorStop(0.5, '#ffcf3f'); fill.addColorStop(1, '#f2a30d');
  g.fillStyle = '#d98500'; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.fill();
  g.fillStyle = fill; g.beginPath(); g.arc(48, 48, 42, 0, 7); g.fill();
  g.strokeStyle = '#e39a10'; g.lineWidth = 4; g.beginPath(); g.arc(48, 48, 33, 0, 7); g.stroke();
  g.fillStyle = '#b86e00'; g.font = '700 44px "Baloo 2 Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₫', 48, 52);
  return c;
}
let sprite;

function resize() {
  const r = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = W * r; canvas.height = H * r;
  ctx.setTransform(r, 0, 0, r, 0, 0);
}
function begin() {
  if (!canvas) {
    canvas = document.createElement('canvas'); canvas.className = 'fx'; canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas); ctx = canvas.getContext('2d'); addEventListener('resize', () => canvas && resize());
  }
  if (!raf) { resize(); last = performance.now(); raf = requestAnimationFrame(draw); }
}
function draw(t) {
  const dt = Math.min(0.04, (t - last) / 1000); last = t;
  ctx.clearRect(0, 0, W, H);
  for (const b of bits) {
    b.age += dt;
    if (b.age < 0) continue;
    b.vy += b.g * dt; b.vx *= 1 - b.drag * dt; b.vy *= 1 - b.drag * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.flip += b.vf * dt;
    if (b.coin && b.bounce && b.y > H - b.r && b.vy > 0) { b.y = H - b.r; b.vy *= -0.42; b.vx *= 0.8; b.bounce--; }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, (b.life - b.age) * 2.5));
    ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.scale(Math.cos(b.flip) || 0.05, 1);
    if (b.coin) ctx.drawImage(sprite, -b.r, -b.r, b.r * 2, b.r * 2);
    else { ctx.fillStyle = b.color; ctx.fillRect(-b.r, -b.r * 0.55, b.r * 2, b.r * 1.1); }
    ctx.restore();
  }
  bits = bits.filter((b) => b.age < b.life && b.y < H + 80);
  if (bits.length) raf = requestAnimationFrame(draw); else { ctx.clearRect(0, 0, W, H); raf = 0; }
}
const rnd = (a, b) => a + Math.random() * (b - a);

export function coinRain(n = 46, seconds = 1.5) {
  if (reduced()) return;
  sprite ||= coinSprite();
  for (let i = 0; i < n; i++) bits.push({ coin: true, x: rnd(0, innerWidth), y: -40, vx: rnd(-30, 30), vy: rnd(60, 260), g: 900, drag: 0.15, a: rnd(-0.4, 0.4), va: rnd(-2, 2), flip: rnd(0, 6), vf: rnd(4, 9), r: rnd(11, 19), age: -rnd(0, seconds), life: 3.4, bounce: 2 });
  begin();
}
export function coinBurst(x, y, n = 12) {
  if (reduced()) return;
  sprite ||= coinSprite();
  for (let i = 0; i < n; i++) bits.push({ coin: true, x, y, vx: rnd(-230, 230), vy: rnd(-560, -300), g: 1300, drag: 0.1, a: 0, va: rnd(-3, 3), flip: rnd(0, 6), vf: rnd(6, 12), r: rnd(9, 15), age: 0, life: 1.7, bounce: 0 });
  begin();
}
export function confetti(n = 110) {
  if (reduced()) return;
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0;
    bits.push({ x: left ? -10 : innerWidth + 10, y: innerHeight * rnd(0.45, 0.75), vx: (left ? 1 : -1) * rnd(120, 620), vy: rnd(-860, -360), g: 780, drag: 1.1, a: rnd(0, 6), va: rnd(-8, 8), flip: rnd(0, 6), vf: rnd(5, 14), r: rnd(4, 7), color: COLORS[i % COLORS.length], age: -rnd(0, 0.25), life: 3.2 });
  }
  begin();
}

let audio;
export function ding(step = 0) {
  if (!prefs.get('sound', true)) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime, base = 988 * 2 ** ([0, 2, 4, 7, 9][step % 5] / 12);
    [[base, 0, 0.08], [base * 1.335, 0.07, 0.34]].forEach(([f, d, len]) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.16, t + d + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
      o.connect(g).connect(audio.destination); o.start(t + d); o.stop(t + d + len + 0.02);
    });
  } catch { /* máy không phát được thì thôi */ }
}
