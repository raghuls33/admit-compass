/* Storage layer for Admit Compass.
   Picks the first backend that is actually available, so the same page works
   published as a Claude artifact, hosted on GitHub Pages with a database, or opened from a file.

   Collections used by the app:
     outcomes  { pid, r, x[], p, ts }   an applicant's reported result, used to retrain the model
     missing   { u, p, ts }             a programme a user says is absent from the catalogue
*/
(function (g) {
  'use strict';
  const CFG = g.AC_CONFIG || {};
  const local = {
    name: 'this device',
    async read(c) { try { return JSON.parse(localStorage.getItem('ac.db.' + c) || '[]') } catch (e) { return [] } },
    async write(c, rec) { try { const l = await this.read(c); l.push(rec); localStorage.setItem('ac.db.' + c, JSON.stringify(l.slice(-500))); return true } catch (e) { return false } }
  };

  function supabase(cfg) {
    const base = cfg.url.replace(/\/$/, '') + '/rest/v1/';
    const h = { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey, 'Content-Type': 'application/json' };
    return {
      name: 'the shared database',
      async read(c) { const r = await fetch(base + c + '?select=*&limit=5000', { headers: h }); if (!r.ok) throw new Error(r.status); return r.json() },
      /* 409 is the unique index refusing a report this device already made: not a failure, just a no-op. */
      async write(c, rec) { const r = await fetch(base + c, { method: 'POST', headers: { ...h, Prefer: 'return=minimal' }, body: JSON.stringify(rec) }); return r.status === 409 ? 'dup' : r.ok }
    };
  }

  function firestore(cfg) {
    const base = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/`;
    const q = '?key=' + encodeURIComponent(cfg.apiKey);
    /* Firestore's REST shape wraps every value in a type tag, so convert both ways. */
    const enc = v => Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
      : v === null ? { nullValue: null }
      : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
      : typeof v === 'boolean' ? { booleanValue: v }
      : { stringValue: String(v) };
    const dec = f => { const k = Object.keys(f)[0]; const v = f[k];
      return k === 'arrayValue' ? (v.values || []).map(dec) : k === 'integerValue' ? +v : k === 'doubleValue' ? +v : k === 'nullValue' ? null : v; };
    return {
      name: 'the shared database',
      async read(c) {
        const r = await fetch(base + c + q + '&pageSize=1000'); if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        return (j.documents || []).map(d => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, dec(v)])));
      },
      async write(c, rec) {
        const body = { fields: Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, enc(v)])) };
        const r = await fetch(base + c + q, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        return r.ok;
      }
    };
  }

  /* The Claude artifact database, when the page is served as an artifact. */
  async function artifact() {
    if (!(g.claude && g.claude.use)) return null;
    const d = await g.claude.use('db'); if (!d) return null;
    return {
      name: 'the shared database',
      async read(c) { const s = await d.collection(c).get(); return s.docs.map(x => x.data()) },
      async write(c, rec) { await d.doc(c + '/' + rec.ts.toString(36) + Math.random().toString(36).slice(2, 6)).set(rec); return true }
    };
  }

  g.ACDB = {
    backend: local, shared: false,
    async init() {
      try {
        if (CFG.supabase && CFG.supabase.url) { this.backend = supabase(CFG.supabase); await this.backend.read('outcomes'); this.shared = true; }
        else if (CFG.firebase && CFG.firebase.projectId) { this.backend = firestore(CFG.firebase); await this.backend.read('outcomes'); this.shared = true; }
        else { const a = await artifact(); if (a) { this.backend = a; this.shared = true; } }
      } catch (e) { this.backend = local; this.shared = false; }
      return this;
    },
    /* Every write also lands on this device, so nothing is lost when the network fails. */
    async add(c, rec) {
      const ok = this.shared ? await this.backend.write(c, rec).catch(() => false) : false;
      /* A duplicate the database refused is not kept on the device either, or it would be counted locally. */
      if (ok !== 'dup') await local.write(c, rec);
      return ok;
    },
    async all(c) {
      const mine = await local.read(c);
      if (!this.shared) return mine;
      try {
        const remote = await this.backend.read(c);
        const seen = new Set(remote.map(r => r.ts + ':' + (r.pid ?? r.p)));
        return remote.concat(mine.filter(r => !seen.has(r.ts + ':' + (r.pid ?? r.p))));
      } catch (e) { return mine; }
    }
  };
})(window);
