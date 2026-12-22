import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// Kho dữ liệu bằng một file JSON, dùng khi chạy thử trên máy hoặc trên một máy chủ riêng.
export function fileStore(path) {
  let db = { home: null, subs: {} };
  if (path) { try { db = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
  const save = () => {
    if (!path) return;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(`${path}.tmp`, JSON.stringify(db));
    renameSync(`${path}.tmp`, path);
  };
  return {
    async getHome() { return structuredClone(db.home); },
    async putHome(home, expected) {
      if ((db.home?.rev ?? null) !== expected) return false;
      db.home = structuredClone(home); save();
      return true;
    },
    async listSubs() { return Object.values(db.subs); },
    async putSub(sub) { db.subs[sub.id] = sub; save(); },
    async delSub(id) { delete db.subs[id]; save(); },
  };
}
