// Đồng hồ số lăn như công-tơ-mét: chữ số cuối quay liên tục, các chữ số trước chỉ nhích khi đến lượt.
import { dong } from './format.js';
import { reduced } from './ticker.js';

const STRIP = '01234567890'.split('').map((d) => `<i>${d}</i>`).join('');
const DECIMALS = 2;

export class Odometer {
  constructor(el) {
    this.el = el;
    this.cols = [];
    this.digits = 0;
    this.value = 0;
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
    html += `<span class="odo-x"><span class="odo-s">,</span>${`<span class="odo-d"><span>${STRIP}</span></span>`.repeat(DECIMALS)}<span class="odo-u">₫</span></span>`;
    this.el.innerHTML = `<span class="odo-in" aria-hidden="true">${html}</span>`;
    this.cols = [...this.el.querySelectorAll('.odo-d > span')].reverse();
    this.at = [];
    // Co chữ cho vừa khung khi số dài.
    this.el.style.setProperty('--len', String(digits + Math.floor((digits - 1) / 3) * 0.45 + 2.6));
  }

  set(value) {
    this.value = Math.max(0, value);
    const digits = Math.max(1, String(Math.floor(this.value)).length);
    if (digits !== this.digits) this.layout(digits);
    let rest = this.value * 10 ** DECIMALS;
    if (reduced()) rest = Math.floor(rest);
    let carry = 0;
    for (let i = 0; i < this.cols.length; i++) {
      const digit = i === 0 ? rest % 10 : Math.floor(rest) % 10;
      const pos = i === 0 ? digit : digit + carry;
      carry = pos > 9 ? pos - 9 : 0;
      rest /= 10;
      const y = Math.round(pos * 500) / 500;
      if (this.at[i] !== y) { this.at[i] = y; this.cols[i].style.transform = `translate3d(0,${(-y * 100) / 11}%,0)`; }
    }
    const t = performance.now();
    if (t - this.spoken > 5000) { this.spoken = t; this.el.setAttribute('aria-label', dong(this.value)); }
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
