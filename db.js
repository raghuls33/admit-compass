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

  /* A Supabase project on the free tier pauses after about a week without traffic, and a paused
     project does not refuse a connection, it just never answers. Without a deadline the page would
     hang on startup waiting for it. Every request is given one, so a sleeping database costs a few
     seconds once rather than a broken page. */
  const MS = { init: 6000, read: 8000, write: 8000 };
  async function timed(url, opts, ms) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { return await fetch(url, { ...opts, signal: c.signal }); }
    finally { clearTimeout(t); }
  }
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
      async read(c, ms) { const r = await timed(base + c + '?select=*&limit=5000', { headers: h }, ms || MS.read); if (!r.ok) throw new Error(r.status); return r.json() },
      /* 409 is the unique index refusing a report this device already made: not a failure, just a no-op. */
      async write(c, rec) { const r = await timed(base + c, { method: 'POST', headers: { ...h, Prefer: 'return=minimal' }, body: JSON.stringify(rec) }, MS.write); return r.status === 409 ? 'dup' : r.ok }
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
        if (CFG.supabase && CFG.supabase.url) { this.backend = supabase(CFG.supabase); await this.backend.read('outcomes', MS.init); this.shared = true; }
        else if (CFG.firebase && CFG.firebase.projectId) { this.backend = firestore(CFG.firebase); await this.backend.read('outcomes'); this.shared = true; }
        else { const a = await artifact(); if (a) { this.backend = a; this.shared = true; } }
      } catch (e) {
        /* Tell the difference between a database that said no and one that never answered: the second
           is what a paused free-tier project looks like, and it is the one that comes back by itself. */
        this.remote = CFG.supabase && CFG.supabase.url ? supabase(CFG.supabase) : null;
        this.offline = (e && e.name === 'AbortError') ? 'asleep' : 'unreachable';
        this.backend = local; this.shared = false;
      }
      return this;
    },
    /* A paused project wakes on the first request that reaches it, so a later attempt can succeed
       where startup failed. Retried at most once a minute, and never in a way that blocks the page. */
    async retry() {
      if (this.shared || !this.remote) return false;
      if (Date.now() - (this._last || 0) < 60000) return false;
      this._last = Date.now();
      try { await this.remote.read('outcomes', MS.init); this.backend = this.remote; this.shared = true; this.offline = null; return true; }
      catch (e) { return false; }
    },
    /* Every write also lands on this device, so nothing is lost when the network fails. */
    async add(c, rec) {
      /* Not awaited on purpose. A request that reaches a paused project is what wakes it, but waiting
         out the deadline would leave the button dead for six seconds. The report is saved locally now,
         the project wakes in the background, and the next report reaches it. */
      if (!this.shared) this.retry();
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
