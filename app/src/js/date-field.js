// Ô nhập ngày luôn hiện Ngày/Tháng/Năm. Ô ngày có sẵn của trình duyệt hiện theo ngôn ngữ của máy
// (máy tiếng Anh ra Tháng/Ngày/Năm), nên chỉ dùng nó để mở lịch, còn chữ thì app tự viết.
import { isDay, parseDay } from './calc.js';
import { date, esc } from './format.js';
import { ICON } from './icons.js';

const show = (iso) => (isDay(iso) ? date(parseDay(iso)) : '');

// "1/2/2026", "01022026", "1-2-2026" đều hiểu là ngày 1 tháng 2.
export function typeDay(raw, adding = true) {
  const part = ['', '', ''], size = [2, 2, 4];
  let i = 0;
  for (const c of raw) {
    if (c >= '0' && c <= '9') {
      if (part[i].length === size[i]) { if (i === 2) break; i++; }
      part[i] += c;
    } else if (part[i] && i < 2) { part[i] = part[i].padStart(2, '0'); i++; }
  }
  const open = adding && i < 2 && part[i].length === size[i] ? 1 : 0;
  return part.slice(0, i + 1 + open).join('/');
}
export function readDay(text) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(typeDay(text, false));
  const iso = m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  return isDay(iso) && m[3] >= '1990' && m[3] <= '2100' ? iso : '';
}

export const dateField = (label, name, value) => `<div class="f" data-f="${name}"><span>${label}</span><span class="date">
  <input class="in" type="text" inputmode="numeric" maxlength="10" placeholder="Ngày/Tháng/Năm" autocomplete="off" aria-label="${esc(label)}, ngày tháng năm" value="${show(value || '')}">${ICON.cal}
  <input type="date" name="${name}" min="1990-01-01" max="2100-12-31" aria-label="${esc(label)}, chọn trên lịch" value="${value || ''}"></span></div>`;

const paint = (native) => {
  const text = native.parentElement.querySelector('.in');
  text.value = show(native.value); text.removeAttribute('aria-invalid');
};
// Ô gốc (input[name]) luôn giữ giá trị dạng 2026-12-22 và phát sự kiện change như cũ.
export function setDay(native, iso) { native.value = iso; paint(native); }
export function wireDates(root) {
  for (const native of root.querySelectorAll('.date input[type="date"]')) {
    const text = native.parentElement.querySelector('.in');
    const tell = () => native.dispatchEvent(new Event('change'));
    native.addEventListener('input', () => paint(native));
    native.addEventListener('click', () => { if (matchMedia('(hover: hover)').matches) try { native.showPicker(); } catch { /* máy tự mở lịch */ } });
    text.addEventListener('input', (e) => {
      const adding = !e.inputType?.startsWith('delete');
      // Đang sửa ở giữa thì để yên, kẻo con trỏ nhảy xuống cuối.
      if (text.selectionStart === text.value.length) text.value = typeDay(text.value, adding);
      text.removeAttribute('aria-invalid');
      const iso = readDay(text.value);
      if (iso !== native.value) { native.value = iso; tell(); }
    });
    text.addEventListener('blur', () => {
      if (native.value) text.value = show(native.value);
      else if (text.value) text.setAttribute('aria-invalid', 'true');
    });
  }
}
