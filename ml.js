/* Admit Compass: machine-learning core. Pure functions, no DOM, runs in the browser and in Node.
   1. SubjectNB     multinomial Naive Bayes that maps a course title to a subject area (online-learning).
   2. TfIdf         sparse TF-IDF vectors and cosine similarity (programme-to-profile fit, similar programmes).
   3. Logit         L2-regularised logistic regression (batch gradient descent), bootstrap ensemble, AUC, Brier, calibration.
   4. makeSynthetic simulated applicants drawn from expert admission heuristics (the prior), until real outcomes arrive. */
(function (g) {
  'use strict';
  const STOP = new Set('and of to the for in on a an i ii iii iv v vi vii viii with using use lab laboratory theory practical course basics fundamentals introduction intro advanced applied principles elective open'.split(' '));
  function tokens(s) {
    const w = String(s || '').toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').split(' ').filter(t => t && !STOP.has(t) && !/^\d+$/.test(t));
    const out = w.slice();
    for (let i = 0; i < w.length - 1; i++) out.push(w[i] + '_' + w[i + 1]);
    return out;
  }
  /* ---------- 1. Naive Bayes ---------- */
  class SubjectNB {
    constructor(areas, alpha = 0.5) { this.areas = areas; this.alpha = alpha; this.cnt = {}; this.tot = {}; this.docs = {}; this.vocab = new Set(); areas.forEach(a => { this.cnt[a] = new Map(); this.tot[a] = 0; this.docs[a] = 0; }); this.n = 0; }
    learn(area, text, w = 1) {
      for (const t of tokens(text)) { this.cnt[area].set(t, (this.cnt[area].get(t) || 0) + w); this.tot[area] += w; this.vocab.add(t); }
      this.docs[area] += w; this.n += w;
    }
    predict(text) {
      const tk = tokens(text), V = this.vocab.size + 1, ls = {};
      for (const a of this.areas) {
        let s = Math.log((this.docs[a] + 1) / (this.n + this.areas.length));
        for (const t of tk) { const c = this.cnt[a].get(t) || 0; s += Math.log((c + this.alpha) / (this.tot[a] + this.alpha * V)); }
        ls[a] = s;
      }
      const m = Math.max(...Object.values(ls)); let z = 0; const p = {};
      for (const a of this.areas) { p[a] = Math.exp(ls[a] - m); z += p[a]; }
      let best = this.areas[0]; for (const a of this.areas) { p[a] /= z; if (p[a] > p[best]) best = a; }
      return { area: best, conf: p[best], probs: p };
    }
    state() { const o = { cnt: {}, tot: this.tot, docs: this.docs, n: this.n }; for (const a of this.areas) o.cnt[a] = [...this.cnt[a]]; return o; }
    load(o) { for (const a of this.areas) { this.cnt[a] = new Map(o.cnt[a] || []); this.tot[a] = o.tot[a] || 0; this.docs[a] = o.docs[a] || 0; for (const k of this.cnt[a].keys()) this.vocab.add(k); } this.n = o.n || 0; }
  }
  /* ---------- 2. TF-IDF ---------- */
  class TfIdf {
    constructor(docs) {
      this.df = new Map(); this.N = docs.length;
      this.tf = docs.map(d => { const m = new Map(); for (const t of tokens(d).filter(t => t.indexOf('_') < 0)) m.set(t, (m.get(t) || 0) + 1); for (const t of m.keys()) this.df.set(t, (this.df.get(t) || 0) + 1); return m; });
      this.vec = this.tf.map(m => this.weigh(m));
    }
    weigh(m) { const v = new Map(); let n = 0; for (const [t, c] of m) { const d = this.df.get(t) || 0; if (!d) continue; const w = (1 + Math.log(c)) * Math.log(1 + this.N / d); v.set(t, w); n += w * w; } n = Math.sqrt(n) || 1; for (const [t, w] of v) v.set(t, w / n); return v; }
    embed(text, weight = 1) { const m = new Map(); for (const t of tokens(text).filter(t => t.indexOf('_') < 0)) m.set(t, (m.get(t) || 0) + weight); return this.weigh(m); }
    static cos(a, b) { if (a.size > b.size) [a, b] = [b, a]; let s = 0; for (const [t, w] of a) { const x = b.get(t); if (x) s += w * x; } return s; }
    similar(i, k = 5) { const a = this.vec[i], r = []; for (let j = 0; j < this.vec.length; j++) if (j !== i) r.push([j, TfIdf.cos(a, this.vec[j])]); r.sort((x, y) => y[1] - x[1]); return r.slice(0, k); }
  }
  /* ---------- 3. Logistic regression ---------- */
  const sig = z => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  const dot = (w, x) => { let s = 0; for (let i = 0; i < w.length; i++) s += w[i] * x[i]; return s; };
  class Logit {
    constructor(d) { this.w = new Float64Array(d); this.loss = []; }
    fit(X, y, sw, o = {}) {
      const { iters = 200, lr = 0.5, l2 = 0.002 } = o, n = X.length, d = this.w.length; let sumw = 0; for (let i = 0; i < n; i++) sumw += sw[i];
      const m = new Float64Array(d), v = new Float64Array(d);
      for (let it = 1; it <= iters; it++) {
        const gr = new Float64Array(d); let L = 0;
        for (let i = 0; i < n; i++) { const p = sig(dot(this.w, X[i])), e = (p - y[i]) * sw[i]; for (let j = 0; j < d; j++) gr[j] += e * X[i][j]; L -= sw[i] * (y[i] ? Math.log(p + 1e-12) : Math.log(1 - p + 1e-12)); }
        for (let j = 0; j < d; j++) {
          const gj = gr[j] / sumw + (j ? l2 * this.w[j] : 0);
          m[j] = 0.9 * m[j] + 0.1 * gj; v[j] = 0.999 * v[j] + 0.001 * gj * gj;
          this.w[j] -= lr * (m[j] / (1 - Math.pow(0.9, it))) / (Math.sqrt(v[j] / (1 - Math.pow(0.999, it))) + 1e-8) * 0.2 * Math.max(0.04, Math.pow(0.975, it));
        }
        if (it % 8 === 0 || it === 1) this.loss.push(L / sumw);
      }
      return this;
    }
    prob(x) { return sig(dot(this.w, x)); }
  }
  /* Bootstrap ensemble: the spread across members is the uncertainty shown to the user. */
  class Ensemble {
    constructor(d, B = 15, seed = 7) { this.d = d; this.B = B; this.members = []; this.seed = seed; }
    fit(X, y, sw) {
      const rnd = rng(this.seed), n = X.length; this.members = [];
      for (let b = 0; b < this.B; b++) {
        const bx = [], by = [], bw = [];
        for (let i = 0; i < n; i++) { const k = (rnd() * n) | 0; bx.push(X[k]); by.push(y[k]); bw.push(sw[k]); }
        this.members.push(new Logit(this.d).fit(bx, by, bw));
      }
      return this;
    }
    predict(x) {
      const ps = this.members.map(m => m.prob(x)).sort((a, b) => a - b), n = ps.length;
      return { p: ps.reduce((a, b) => a + b, 0) / n, lo: ps[Math.floor(0.1 * (n - 1))], hi: ps[Math.ceil(0.9 * (n - 1))] };
    }
    weights() { const w = new Float64Array(this.d); for (const m of this.members) for (let j = 0; j < this.d; j++) w[j] += m.w[j] / this.B; return w; }
  }
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); }
  /* ---------- metrics ---------- */
  function auc(p, y) { const idx = p.map((v, i) => i).sort((a, b) => p[a] - p[b]); let rs = 0, np = 0; idx.forEach((i, r) => { if (y[i]) { rs += r + 1; np++; } }); const nn = p.length - np; return np && nn ? (rs - np * (np + 1) / 2) / (np * nn) : 0.5; }
  const brier = (p, y) => p.reduce((s, v, i) => s + (v - y[i]) * (v - y[i]), 0) / p.length;
  function calibration(p, y, bins = 10) { const b = Array.from({ length: bins }, () => ({ n: 0, p: 0, y: 0 })); p.forEach((v, i) => { const k = Math.min(bins - 1, (v * bins) | 0); b[k].n++; b[k].p += v; b[k].y += y[i]; }); return b.map(o => ({ n: o.n, p: o.n ? o.p / o.n : null, y: o.n ? o.y / o.n : null })); }
  /* ---------- 4. Feature schema and simulated prior ---------- */
  const FEATURES = [
    ['bias', 'Baseline'], ['grade', 'Grade vs typical cut-off'], ['subj', 'Required-subject ECTS coverage'], ['sim', 'Syllabus similarity (TF-IDF)'],
    ['ects', 'Total ECTS vs required'], ['exp', 'Work experience vs asked'], ['eng', 'English proof in hand'], ['t1', 'Highly competitive university'],
    ['t3', 'University of applied sciences'], ['fit', 'Subject area fit'], ['gre', 'Required test missing (GRE/GMAT)']
  ];
  /* Expert prior: how a committee weighs a file, written as coefficients. Used only to simulate applicants. */
  const PRIOR = [-3.0, 2.0, 1.5, 1.3, 0.9, 0.8, 0.7, -1.1, 0.4, 1.0, -1.3];
  function makeSynthetic(n, seed = 11) {
    const r = rng(seed), X = [], y = [];
    for (let i = 0; i < n; i++) {
      const tier = r() < 0.22 ? 1 : r() < 0.7 ? 2 : 3, cut = tier === 1 ? 2.0 : tier === 2 ? 2.5 : 2.7;
      const gr = Math.min(4, Math.max(1, 1.0 + 2.6 * Math.pow(r(), 1.2))), gm = Math.max(-1.5, Math.min(1.5, cut - gr));
      const subj = Math.min(1, Math.max(0, 0.35 + 0.8 * r() + 0.15 * gauss(r))), sim = Math.min(1, Math.max(0, 0.15 + 0.7 * r() * r() + 0.5 * subj * r()));
      const ects = 0.75 + 0.45 * r(), exp = Math.max(-2, Math.min(1, -1 + 2 * r() * (r() < 0.4 ? 1 : 0.3))), eng = r() < 0.7 ? 1 : 0, fit = r() < 0.45 ? 1 : r() < 0.7 ? 0.4 : 0, gre = r() < 0.12 ? 1 : 0;
      const x = [1, gm, subj, sim, ects - 1, exp, eng, tier === 1 ? 1 : 0, tier === 3 ? 1 : 0, fit, gre];
      const z = dot(PRIOR, x) + 0.45 * gauss(r); X.push(x); y.push(r() < sig(z) ? 1 : 0);
    }
    return { X, y };
  }
  g.ML = { tokens, SubjectNB, TfIdf, Logit, Ensemble, rng, auc, brier, calibration, makeSynthetic, FEATURES, PRIOR, sig };
})(typeof window !== 'undefined' ? window : globalThis);
