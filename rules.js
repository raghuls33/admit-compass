/* Admit Compass: deterministic rule engine (hard gates) and feature builder for the ML model.
   Needs globals from consts.js: TAGS, T, FIELDS, COUNTRIES, LV, greNeeded, greWho, dlState, MOI_REFUSED, and P, KNOWN, UNI_MOI. */
const AREAS = [['math', 'Mathematics'], ['stat', 'Statistics & probability'], ['tcs', 'Theoretical computer science'], ['prog', 'Programming & software'], ['ai', 'AI & machine learning'], ['data', 'Data & databases'], ['sys', 'Systems & networks'], ['elec', 'Electronics & signals'], ['se', 'Software engineering'], ['eng', 'Other engineering'], ['mgmt', 'Management & humanities'], ['proj', 'Projects & thesis']];
const AREA_NAME = Object.fromEntries(AREAS);
const CS_ALL = a => a.tcs + a.prog + a.ai + a.data + a.sys + a.se;
const GATE_SUM = {
  maths: a => a.math, stats: a => a.stat, cs: a => CS_ALL(a),
  mathstat: a => a.math + a.stat,
  mathtcs: a => a.math + a.stat + a.tcs,
  mathcsai: a => a.math + a.stat + CS_ALL(a),
  csmath: a => a.math + a.stat + CS_ALL(a)
};
const GATE_NAME = {
  maths: 'mathematics', stats: 'statistics', cs: 'computer science',
  mathstat: 'maths and statistics combined',
  mathtcs: 'mathematics including theoretical computer science',
  mathcsai: 'maths, computer science and AI combined',
  csmath: 'computer science and mathematics combined'
};
/* Seed corpus the Naive Bayes classifier starts from. Students' corrections are added on top. */
const SEED = {
  math: ['Engineering Mathematics', 'Linear Algebra and Matrices', 'Calculus and Differential Equations', 'Discrete Mathematics', 'Numerical Methods', 'Mathematical Foundations of Computer Science', 'Transforms and Partial Differential Equations', 'Complex Variables and Vector Calculus', 'Graph Theory', 'Optimization Techniques', 'Linear Programming and Operations Research', 'Mathematics for Data Science'],
  stat: ['Probability and Statistics', 'Statistical Inference', 'Probability Theory and Random Processes', 'Applied Statistics for Data Analysis', 'Bayesian Statistics', 'Time Series Analysis and Forecasting', 'Regression Analysis', 'Design of Experiments', 'Stochastic Processes', 'Statistical Methods and Hypothesis Testing'],
  tcs: ['Theory of Computation', 'Automata Theory and Formal Languages', 'Design and Analysis of Algorithms', 'Computational Complexity', 'Compiler Design', 'Formal Methods and Verification', 'Discrete Structures for Computer Science', 'Logic for Computer Science', 'Graph Algorithms', 'Advanced Data Structures and Algorithms', 'Cryptography and Number Theory', 'Computability and Decidability'],
  prog: ['Programming in C', 'Python Programming', 'Data Structures', 'Object Oriented Programming with Java', 'Problem Solving using Computational Thinking', 'C++ Programming', 'Programming Paradigms', 'Competitive Programming', 'Functional Programming', 'Scripting and Automation'],
  ai: ['Machine Learning', 'Deep Learning', 'Artificial Intelligence', 'Neural Networks and Fuzzy Logic', 'Natural Language Processing', 'Computer Vision', 'Reinforcement Learning', 'Pattern Recognition', 'Generative AI and Large Language Models', 'Expert Systems and Knowledge Representation', 'Speech Processing', 'Explainable AI', 'Image Processing'],
  data: ['Database Management Systems', 'Data Mining', 'Big Data Analytics', 'Data Warehousing and Business Intelligence', 'Data Visualization', 'Exploratory Data Analysis', 'NoSQL Databases', 'Information Retrieval', 'Data Science Fundamentals', 'Data Engineering Pipelines'],
  sys: ['Operating Systems', 'Computer Networks', 'Computer Organization and Architecture', 'Distributed Systems', 'Cloud Computing', 'Cyber Security and Cryptography', 'Internet of Things', 'Embedded Systems Design', 'Network Security', 'Parallel and High Performance Computing', 'Microprocessors and Microcontrollers', 'Blockchain Technology'],
  elec: ['Digital Signal Processing', 'Analog and Digital Electronics', 'Digital Logic Design', 'Signals and Systems', 'Basic Electrical Engineering', 'Communication Engineering', 'VLSI Design', 'Control Systems', 'Electromagnetic Fields and Waves', 'Circuit Theory', 'Sensors and Instrumentation', 'Power Electronics'],
  se: ['Software Engineering', 'Software Testing and Quality Assurance', 'Web Technologies', 'Mobile Application Development', 'Agile Methodologies and DevOps', 'Software Project Management', 'Human Computer Interaction', 'Full Stack Development', 'Software Architecture and Design Patterns', 'Augmented and Virtual Reality', 'Game Development with Unity', 'UI UX Design'],
  eng: ['Engineering Graphics', 'Engineering Mechanics', 'Thermodynamics', 'Fluid Mechanics', 'Engineering Physics', 'Engineering Chemistry', 'Materials Science', 'Environmental Science', 'Workshop Practice', 'Manufacturing Processes', 'Robotics and Automation', 'Biology for Engineers'],
  mgmt: ['Professional Ethics', 'Communicative English', 'Technical Communication', 'Principles of Management', 'Engineering Economics and Entrepreneurship', 'Constitution of India', 'Soft Skills and Aptitude', 'Sociology and Society', 'Foreign Language German', 'Financial Accounting', 'Design Thinking and Innovation', 'Value Education and Yoga'],
  proj: ['Final Year Project', 'Capstone Project', 'Internship', 'Mini Project', 'Industrial Training', 'Project Work Phase II', 'Seminar and Technical Presentation', 'Research Methodology and Thesis', 'Bachelor Thesis', 'Industry Oriented Mini Project']
};
const EXAMPLE_SYLLABUS = `Engineering Mathematics I, 4
Linear Algebra and Calculus, 4
Probability and Statistics, 4
Discrete Mathematics, 3
Numerical Methods, 3
Programming in C, 4
Python Programming, 3
Data Structures, 4
Design and Analysis of Algorithms, 4
Object Oriented Programming with Java, 3
Database Management Systems, 4
Operating Systems, 4
Computer Networks, 3
Computer Organization and Architecture, 3
Machine Learning, 4
Deep Learning, 4
Artificial Intelligence, 4
Natural Language Processing, 3
Computer Vision, 3
Big Data Analytics, 3
Data Mining, 3
Data Visualization, 3
Cloud Computing, 3
Software Engineering, 3
Web Technologies, 3
Augmented and Virtual Reality, 3
Game Development with Unity, 3
Digital Logic Design, 3
Engineering Physics, 3
Engineering Chemistry, 3
Professional Ethics, 2
Communicative English, 2
Principles of Management, 3
Mini Project, 3
Internship, 3
Capstone Project, 8`;

const FIELD_FIT = (x) => {
  const F = FIELDS[P.field]; if (!F) return 'mis';
  if (x.tags.some(t => F.fit.some(i => T(i) === t))) return 'fit';
  if (x.tags.some(t => t === 'Other' || F.rel.some(i => T(i) === t))) return 'rel';
  return 'mis';
};
const PASSV = { cgpa10: 5, pct: 40, cgpa4: 2 }, MAXG = { cgpa10: 10, pct: 100, cgpa4: 4 };
function gGrade() {
  const mx = MAXG[P.scale], mn = +P.pass || PASSV[P.scale], v = +P.grade;
  if (!v || v > mx || mx <= mn) return null;
  const g = Math.max(1, Math.min(4, 1 + 3 * (mx - v) / (mx - mn)));
  return Math.floor(g * 10 + 1e-9) / 10;
}
const engLevel = () => { const i = +P.ielts, t = +P.toefl; return i >= 7 || t >= 95 ? 5 : i >= 5.5 || t >= 72 ? 4 : i >= 4 || t >= 42 ? 3 : 0; };
const CEF = { B1: 3, B2: 4, C1: 5, C2: 6, '': 4 };
const expCache = new Map();
function expReq(x) {
  if (expCache.has(x.id)) return expCache.get(x.id);
  const W = { one: 1, two: 2, three: 3 };
  const m = String(x.req || '').match(/(\d+|one|two|three)\s+years?[^.]{0,70}?(?:work|professional|practical)[^.]{0,25}?experience|(?:work|professional) experience[^.]{0,50}?(\d+|one|two|three)\s+years?/i);
  let v = 0;
  if (m) { const raw = (m[1] || m[2] || '').toLowerCase(); v = W[raw] || parseInt(raw, 10) || 0; if (v > 6) v = 0; }
  expCache.set(x.id, v); return v;
}
function cutoff(x) { const K = KNOWN[x.id] || {}; return K.mg || x.mg || ({ 1: 2.0, 2: 2.5, 3: 2.7 })[x.t]; }
/* Resolved MOI verdict for one programme, in the order confirmed reply, university-wide rule, official page, listing. */
function moiVerdict(x) {
  if (!/English/.test(x.lang)) return 'na';
  const WM = { yes: 'yes', no: 'no', cond_official: 'cond', thesis: 'thesis' }[(x.wv || {}).moi];
  const v = (KNOWN[x.id] || {}).moi || (UNI_MOI[x.u] || {}).moi || WM || x.moi;
  if (MOI_REFUSED.some(u => x.u.includes(u))) return 'no';
  return v === 'yes' ? 'yes' : v === 'no' ? 'no' : v === 'committee' ? 'maybe' : ['cond', 'maybe', 'thesis', 'ask'].includes(v) ? 'maybe' : 'unknown';
}

/* Rule engine: every verdict comes with its reason. AE = ECTS per subject area; haveSyl = a syllabus has been mapped. */
function evaluate(x, ctx) {
  const { g, AE, haveSyl } = ctx, C = [], K = KNOWN[x.id] || {}, CO = COUNTRIES[P.country] || {};
  const fit = FIELD_FIT(x), F = FIELDS[P.field] || { n: '', kw: [] };
  /* Several universities admit an applicant who is short on credits and let the gap be closed after enrolling.
     Where K.makeup records that route in the university's own words, a credit shortfall is a condition to meet,
     not a rejection, so it is reported as 'cond' and the programme lands in "Conditional admission" rather than
     "Blocked by a rule". Without K.makeup nothing changes and a shortfall still blocks. */
  const MK = K.makeup || null, short = m => MK ? ['cond', `${m}. ${MK}`] : ['bad', m];
  C.push(fit === 'fit' ? ['ok', `${F.n} fits this subject`] : fit === 'rel' ? ['act', 'Neighbouring subject: check required modules'] : ['bad', `Subject differs from ${F.n}`]);
  const DG = K.degs || x.degs;
  if (DG && DG.length) {
    const kw = F.kw.filter(k => k !== 'engineering' || P.years >= 4), asks = DG.join(', ');
    if (DG.some(d => kw.includes(d))) C.push(['ok', `Degree subject accepted (asks: ${asks})`]);
    else if (x.degrel || DG.length > 4) C.push(['act', `Asks for a degree in ${asks} or related: check yours counts`]);
    else C.push(['bad', `Requires a degree in ${asks}`]);
  }
  /* Credit rules come from two places. Those in K.sc were confirmed by the university, so they block.
     Those in x.sc_req were parsed from the listing text and are often the degree total misread, so they only ask you to check. */
  const confirmed = (K.sc || []).filter(r => r[1] > 0);
  /* Once a university has confirmed its credit rules, the parsed ones are superseded outright. */
  const parsed = (K.sc || K.reqs) ? [] : (x.sc_req || []).filter(r => r[1] > 0);
  const covs = [];
  for (const [a, n] of confirmed) {
    if (!haveSyl) { C.push(['act', `Needs ${n} ECTS in ${GATE_NAME[a] || a}: map your syllabus to check`]); continue; }
    const have = Math.round((GATE_SUM[a] || (() => 0))(AE));
    covs.push(Math.min(1, have / n));
    C.push(have >= n ? ['ok', `${have} ECTS ${GATE_NAME[a]} meets ${n}, confirmed by the university`] : short(`Needs ${n} ECTS in ${GATE_NAME[a]}, your syllabus maps to ${have} (confirmed by the university)`));
  }
  /* K.reqs holds a university's full published list: [[areas|null, minECTS, label]].
     areas null means the areas here cannot separate it, so it is shown as a check rather than scored. */
  for (const [areas, n, label] of (K.reqs || [])) {
    if (!areas) { C.push(['act', n > 0 ? `Check: ${label} — at least ${n} ECTS` : `Check: ${label}`]); continue; }
    if (!haveSyl) { C.push(['act', `Needs ${n} ECTS in ${label}: map your syllabus to check`]); continue; }
    const have = Math.round(areas.reduce((s, k) => s + (AE[k] || 0), 0));
    covs.push(Math.min(1, have / n));
    C.push(have >= n ? ['ok', `${have} ECTS ${label} meets ${n}`] : short(`${label}: needs ${n} ECTS, your syllabus maps to ${have}`));
  }
  for (const [a, n] of parsed) {
    if (!haveSyl) { C.push(['act', `The listing mentions ${n} ECTS in ${GATE_NAME[a] || a}: map your syllabus and check it on the programme page`]); continue; }
    const have = Math.round((GATE_SUM[a] || (() => 0))(AE));
    covs.push(Math.min(1, have / n));
    C.push(have >= n ? ['ok', `${have} ECTS ${GATE_NAME[a]} clears the ${n} the listing mentions`]
      : ['act', `The listing reads as ${n} ECTS in ${GATE_NAME[a]} and your syllabus maps to ${have}. This figure is parsed from the listing text and is often the degree total by mistake, so check the programme page before you rule it out.`]);
  }
  const mg = cutoff(x), hasMin = !!(K.mg || x.mg);
  if (g == null) C.push(['act', 'Enter your grade']);
  else if (hasMin) C.push(g <= mg ? ['ok', `Grade ${g.toFixed(1)} meets minimum ${mg.toFixed(1)}`] : ['bad', `Grade ${g.toFixed(1)} is below minimum ${mg.toFixed(1)}`]);
  else C.push(['info', `No minimum grade stated (typical cut-off about ${mg.toFixed(1)})`]);
  const ue = +P.ects || 180;
  /* A confirmed total-credit gate overrides the listing's. */
  const E1 = K.e1 !== undefined ? K.e1 : x.e1, E2 = K.e2 !== undefined ? K.e2 : x.e2;
  if (E1) { if (ue >= E1) C.push(['ok', `${ue} ECTS meets ${E1}`]); else if (E2 && ue >= E2) C.push([MK ? 'cond' : 'act', MK ? `${ue} ECTS is below the ${E1} asked, but ${E2} is enough to be admitted. ${MK}` : `${ue} ECTS: accepted only with extra credits (asks ${E1})`]); else C.push(short(`${ue} ECTS is below the ${E1} required`)); }
  let engOk = 0;
  if (/English/.test(x.lang)) {
    const lv = engLevel(), need = CEF[x.cefr] ?? 4, i = +P.ielts, t = +P.toefl;
    if (i && x.ie) { C.push(i >= x.ie ? ['ok', `IELTS ${i} meets ${x.ie}`] : ['bad', `IELTS ${i} is below ${x.ie}`]); engOk = i >= x.ie ? 1 : 0; }
    else if (t && x.to) { C.push(t >= x.to ? ['ok', `TOEFL ${t} meets ${x.to}`] : ['bad', `TOEFL ${t} is below ${x.to}`]); engOk = t >= x.to ? 1 : 0; }
    else if (lv) { C.push(lv >= need ? ['ok', `English test meets ${x.cefr || 'B2'}`] : ['bad', `English test below ${x.cefr || 'B2'}`]); engOk = lv >= need ? 1 : 0; }
    else if (CO.native) { C.push(['ok', `Degree from ${CO.n}: usually exempt from English tests, confirm`]); engOk = 1; }
    else if (P.moi) {
      const WM = { yes: 'yes_web', no: 'no', cond_official: 'cond_off', thesis: 'thesis' }[(x.wv || {}).moi];
      const mx = K.moi || (UNI_MOI[x.u] || {}).moi || WM || x.moi;
      const m = {
        yes_web: ['ok', 'MOI accepted (official page checked)'], yes: ['ok', 'MOI accepted (checked on university website)'],
        cond_off: CO.eng ? ['act', `MOI accepted for degrees from English-official countries: ${CO.n} qualifies, confirm`] : ['act', 'MOI accepted only from English-official countries: you will need a test'],
        thesis: ['act', 'MOI alone not accepted, but an English bachelor thesis counts'], cond: ['act', 'MOI accepted only for some countries: confirm yours counts'],
        maybe: ['act', 'Programme mentions an English-degree exemption: confirm MOI'], no: ['act', `MOI not accepted: take ${x.notest || 'IELTS'}`]
      }[mx] || ['act', 'MOI rule unclear: ask the university before applying'];
      if (MOI_REFUSED.some(u => x.u.includes(u))) C.push(['act', 'This university has refused MOI certificates for others: plan on a test']); else C.push(m);
      engOk = m[0] === 'ok' ? 1 : 0;
    } else C.push(['act', `English test needed: ${x.notest || 'IELTS / TOEFL'}`]);
  } else engOk = 1;
  /* A confirmed German-language rule overrides the listing's: K.gl null means the university accepts English instead. */
  const GL = K.gl !== undefined ? K.gl : x.gl;
  if (GL) { const need = LV.indexOf(GL); if (P.ger < need) C.push(x.gp ? (K.gerlate ? ['act', `German ${GL} needed, can be submitted by the end of enrolment`] : ['bad', `German ${GL} certificate required`]) : ['info', `German ${GL} recommended`]); else C.push(['ok', `German ${GL} met`]); }
  const W = x.wv || {}, gr = W.gre || x.gre; let greMiss = 0;
  if (gr === 'req') {
    const cd = W.gre_cond || 'all', who = greWho(cd), need = greNeeded(cd, g);
    if (need === null) C.push(['act', `GRE ${who}: choose your country`]);
    else if (!need) C.push(['info', `GRE only ${who}: not needed for you`]);
    else if (!P.gre) { C.push(['bad', `GRE${W.gate ? ' or GATE' : ''} required ${who}`]); greMiss = 1; } else C.push(['ok', 'GRE/GATE score held']);
  } else if (gr === 'alt_dmat') { if (P.gre || P.dmat) C.push(['ok', 'GRE or dMAT held']); else { C.push(['bad', 'GRE or dMAT required']); greMiss = 1; } }
  else if (gr === 'alt_test' && !P.gre) C.push(['act', 'GMAT/GRE or the school\'s own test required']);
  else if (gr === 'mention' && !P.gre) C.push(['act', 'GRE/GMAT mentioned in requirements']);
  const er = K.expyears || expReq(x);
  if (er) C.push(P.exp >= er ? ['ok', `Work experience ${P.exp} yr meets the ${er} yr asked`]
    : [K.expyears ? 'bad' : 'act', `Needs ${er} year${er > 1 ? 's' : ''} of work experience after the bachelor, you have ${P.exp}`]);
  /* A German student visa needs full-time, in-person study, so a part-time or online programme is not a route for someone who needs one. */
  if (K.visa === 'parttime') C.push(CO.eu ? ['info', 'Part-time or online: fine without a student visa, but check how it fits your plans']
    : ['bad', 'Part-time or online, so it does not support a German student visa, which requires full-time in-person study']);
  if (K.appfee) C.push(['act', K.appfee]);
  if (K.act) C.push(['act', K.act]); if (K.bad) C.push(['bad', K.bad]);
  if (K.note) C.push(['info', 'Confirmed: ' + K.note]);
  if (UNI_MOI[x.u]) C.push(['info', 'Confirmed: ' + UNI_MOI[x.u].note]);
  const dls = dlState(x); C.push(dls);
  C.push(['info', x.rt === 'vpd' ? 'Get a VPD from uni-assist, then apply in the university portal' : x.rt === 'ua' ? 'Apply through uni-assist' : 'Apply directly to the university']);
  if (x.fee == null) C.push(['act', x.priv ? 'Private university: tuition charged, check the website' : 'Tuition not stated: check the fee']);
  const st = C.some(c => c[0] === 'bad') ? 'blocked' : dls[0] === 'closed' ? 'closed'
    : C.some(c => c[0] === 'cond') ? 'conditional' : C.some(c => c[0] === 'act') ? 'action' : 'ready';
  /* features for the ML model */
  const core = (/AI|Data|Computer/.test(x.tags.join(' '))) ? Math.min(1, (AE.tcs + AE.prog + AE.ai + AE.data) / 60) : (/Electrical|Robotics/.test(x.tags.join(' '))) ? Math.min(1, (AE.elec + AE.math) / 50) : 0.6;
  const subj = !haveSyl ? 0.5 : covs.length ? covs.reduce((a, b) => a + b, 0) / covs.length : core;
  const fx = {
    gm: g == null ? 0 : Math.max(-1.5, Math.min(1.5, mg - g)), subj, ects: Math.max(-0.5, Math.min(0.3, ue / (E1 || 180) - 1)),
    exp: er ? Math.max(-2, Math.min(1, P.exp - er)) : 0.3 * Math.min(1, P.exp), eng: engOk, t1: x.t === 1 ? 1 : 0, t3: x.t === 3 ? 1 : 0,
    fit: fit === 'fit' ? 1 : fit === 'rel' ? 0.4 : 0, gre: greMiss
  };
  /* How far the entry rules behind this verdict can be trusted. */
  const named = ((x.req || '').match(/(?:at least|mindestens|minimum of)\s+\d{1,3}\s*(?:ECTS|CP|credit|LP)/gi) || []).length;
  const held = (K.reqs || K.sc || x.sc_req || []).length;
  const conf = (K.reqs || K.sc) ? 'verified' : named === 0 ? 'none' : held === 0 ? 'missing' : named > held ? 'partial' : 'listing';
  return { x, st, C, fx, fit, mg, er, conf };
}
const featureVec = (ev, sim) => [1, ev.fx.gm, ev.fx.subj, sim, ev.fx.ects, ev.fx.exp, ev.fx.eng, ev.fx.t1, ev.fx.t3, ev.fx.fit, ev.fx.gre];
