// Một vòng lặp hình ảnh chung cho cả app. Tự nghỉ khi app bị ẩn để đỡ tốn pin.
import { vnNow } from './calc.js';

const jobs = new Set();
let frame = 0;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => motion.matches;

function loop(t) {
  frame = requestAnimationFrame(loop);
  const now = vnNow();
  for (const j of jobs) {
    if (t - j.last < j.every) continue;
    j.last = t;
    j.run(now, t);
  }
}
const start = () => { if (!frame && jobs.size && !document.hidden) frame = requestAnimationFrame(loop); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else start();
});

// run(now, t): now là giờ Việt Nam (ms), t là đồng hồ của trình duyệt. Trả về hàm để dừng.
export function every(ms, run) {
  const j = { every: ms, run, last: -Infinity };
  jobs.add(j); start();
  return () => jobs.delete(j);
}
