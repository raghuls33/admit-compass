# Admit Compass

Admission chance estimates for English-taught master's programmes in Germany. Paste your
syllabus, and the site maps every course to a subject area, checks each programme's published
entry rules, and gives a chance with an uncertainty range.

**Live site:** https://raghuls33.github.io/admit-compass/

## What it does

1. **Syllabus mapping.** A multinomial Naive Bayes classifier with bigram features labels each
   course by subject area and converts credits to ECTS. Correct a label and it learns from it.
2. **Rule engine.** Deterministic gates: minimum grade, total and per-subject ECTS, GRE, English
   proof and MOI, German level, work experience, student-visa eligibility, deadline against today.
   Every verdict shows the rule behind it.
3. **Chance model.** A bootstrap ensemble of 15 L2-regularised logistic regressions over 11
   features, trained with Adam. The 10th and 90th percentile across the ensemble is the range.
4. **Learning loop.** Reported admissions and rejections are written to the shared database and
   retrain the model, each real outcome weighted as 15 simulated ones.

## Honest limits

- Until enough real outcomes exist the model trains on simulated applicants drawn from an expert
  prior, so its AUC measures how well it recovers that prior, not real committees.
- Entry rules are confirmed with the university for a small number of programmes. The rest are
  parsed from official listings, and parsed credit rules never block a programme because the
  listing text often states the degree total where a subject minimum is meant.
- The Model lab page shows accuracy, calibration and learned weights so a reader can judge it.

## Layout

```
index.html          the whole interface
config.js           which database to use; no secrets
db.js               storage layer: Supabase, Firestore, Claude artifact, or this device
ml.js               Naive Bayes, TF-IDF, logistic regression, ensemble, metrics
consts.js           countries, fields, grade conversion, deadline logic
rules.js            subject areas, seed corpus, the rule engine
data/english-N.json 1,783 English-taught programmes (DAAD), split into 3 parts
data/german.json    8,480 German-taught programmes (HRK), search only
data/extra.json     programmes missing from both listings, added by hand
data/knowledge.json rules confirmed with universities, which override the listings
data/schema.sql     the shared database, for Supabase or any Postgres
scripts/rules.py    the supported way to edit confirmed rules, with validation
```

## Running it

Any static server. No build step.

```bash
python3 -m http.server 8765      # then open http://localhost:8765
```

## Connecting a database

Without one the site still works; reports are kept in the visitor's own browser.

**Supabase.** This repository is already wired to a Supabase project: the tables and policies
from `data/schema.sql` are in place and `config.js` holds the project URL and publishable key.
To point it at a different project, create one, run `data/schema.sql` in its SQL editor, and
replace those two values.

**Firebase.** Create a Firestore database, then uncomment the `firebase` block in `config.js`
with your project id and web API key, and allow reads and creates on the `outcomes` and
`missing` collections.

Both keys are public by design. Access is controlled by the row-level security policies in
`schema.sql`, or by Firestore rules, not by hiding the key. Anonymous visitors may insert and
read; nobody may update or delete.

## Updating the data

Confirmed rules override the listings, and `scripts/rules.py` is the supported way to add them.
It refuses a subject requirement above 60 ECTS, which is the mistake that put "120 ECTS of
mathematics" on a programme that actually wanted 120 ECTS of maths and computer science together.

```bash
python3 scripts/rules.py show 1618
python3 scripts/rules.py set 1618 --moi yes --note "..." --source "programme FAQ, 9 Dec 2026"
python3 scripts/rules.py req 1287 --area math --min 5 --label "Linear algebra"
python3 scripts/rules.py deadline 127 --intake s --day 15 --month 1
python3 scripts/rules.py validate
```

Push to `main` and the workflow validates every data file, the rule set and the JavaScript,
then deploys to GitHub Pages. A broken rule fails the build instead of reaching the site.

## Adding a missing programme

The DAAD and HRK listings do leave programmes out, and visitors can report them from the site.
Add one to `data/extra.json` using an existing record as the template, give it an id of 90000 or
above, and set `src` to say where it came from.

## Licence

MIT.
