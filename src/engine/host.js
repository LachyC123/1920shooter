// Where the game is being kept. In an ordinary browser that is localStorage and a downloads folder. On a page that offers more
// (a private store for whoever is reading, a way to hand over a file) it uses those as well, and does without them when they are not there.
const cl = () => self.claude, use = (n) => Promise.resolve().then(() => cl()?.use?.(n)).catch(() => null), GAP = 90e3;
export const host = {
  db: null, dl: null, base: '', wait: {}, last: {}, busy: () => false,
  // read, write: raw text of a slot; at: when that text was written; pulled: called with a slot that has just been brought in from outside
  async connect({ read, write, at, pulled, slots = [0, 1, 2] }) {
    if (!cl()?.use) return false; use('downloads').then((d) => { this.dl = d; }); const [db, user] = await Promise.all([use('db'), use('user')]); if (!db || !user) return false;
    try { const id = await user.id(); if (!id) return false; this.base = `data/users/${id}/save`; for (const i of slots) { const q = await db.doc(this.base + i).get(), d = q.exists ? q.data() : null; if (d && d.text && !this.busy(i) && (d.at || 0) > (at(i) || 0)) { write(i, d.text, d.at); pulled?.(i); } else if (read(i) && (at(i) || 0) > ((d && d.at) || 0)) this.wait[i] = [read(i), at(i)]; } this.db = db; this.flush(true); return true; } catch { return false; }
  },
  put(i, text, at) { this.wait[i] = [text, at]; this.flush(); },
  async flush(now) { if (!this.db || this.going) return; this.going = true; try { for (const i of Object.keys(this.wait)) { if (!now && Date.now() - (this.last[i] || 0) < GAP) continue; const [text, at] = this.wait[i]; delete this.wait[i]; this.last[i] = Date.now(); await this.db.doc(this.base + i).set({ text, at }); } } catch { /* it is still in this browser */ } this.going = false; },
  async drop(i) { delete this.wait[i]; try { await this.db?.doc(this.base + i).delete(); } catch { /* */ } },
  async file(name, text) { // resolves true if somebody has it, false if they said no
    if (cl()?.use) { this.dl ||= await use('downloads'); if (this.dl) { await this.dl.save({ filename: name, data: text }); return true; } return false; }
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); return true;
  },
};
