// Đồng hồ số lăn như công-tơ-mét, đếm theo từng đồng: 110.275 lăn sang 110.276 rồi đứng yên chờ đồng kế tiếp.
import { dong } from './format.js';
import { reduced } from './ticker.js';

const STRIP = '01234567890'.split('').map((d) => `<i>${d}</i>`).join('');
const ROLL = 220; // ms để lăn qua một đồng

export class Odometer {
  constructor(el) {
    this.el = el;
    this.cols = [];
    this.digits = 0;
    this.shown = 0; // số đang hiện, có phần lẻ khi đang lăn dở
    this.last = 0;
    this.spoken = 0;
    el.classList.add('odo');
    el.setAttribute('role', 'img');
  }

  layout(digits) {
    this.digits = digits;
    let html = '';
    for (let i = digits - 1; i >= 0; i--) {
      html += `<span class="odo-d"><span>${STRIP}</span></span>`;
      if (i && i % 3 === 0) html += '<span class="odo-s">.</span>';
    }
    html += `<span class="odo-x"><span class="odo-u">₫</span></span>`;
    this.el.innerHTML = `<span class="odo-in" aria-hidden="true">${html}</span>`;
    this.cols = [...this.el.querySelectorAll('.odo-d > span')].reverse();
    this.at = [];
    // Co chữ cho vừa khung khi số dài.
    this.el.style.setProperty('--len', String(digits + Math.floor((digits - 1) / 3) * 0.45 + 1));
  }

  set(value) {
    const target = Math.floor(Math.max(0, value)), t = performance.now(), gap = target - this.shown;
    // Tăng một hai đồng thì lăn, nhảy xa hoặc giảm thì tới thẳng.
    if (reduced() || gap < 0 || gap > 2.5) this.shown = target;
    else this.shown = Math.min(target, this.shown + (Math.min(t - this.last, 50) / ROLL) * Math.max(1, gap));
    this.last = t;
    const digits = String(Math.ceil(this.shown)).length;
    if (digits !== this.digits) this.layout(digits);
    let rest = this.shown, carry = 0;
    for (let i = 0; i < this.cols.length; i++) {
      const digit = i === 0 ? rest % 10 : Math.floor(rest) % 10;
      const pos = i === 0 ? digit : digit + carry;
      carry = pos > 9 ? pos - 9 : 0;
      rest /= 10;
      const y = Math.round(pos * 500) / 500;
      if (this.at[i] !== y) { this.at[i] = y; this.cols[i].style.transform = `translate3d(0,${(-y * 100) / 11}%,0)`; }
    }
    if (t - this.spoken > 5000) { this.spoken = t; this.el.setAttribute('aria-label', dong(target)); }
  }
}

// Chạy số từ a đến b rồi giao lại cho giá trị thật (vẫn đang tăng).
export function rollTo(from, read, ms, onFrame, done) {
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms));
    const e = 1 - (1 - k) ** 4;
    const to = read();
    onFrame(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step); else done?.();
  };
  requestAnimationFrame(step);
}
