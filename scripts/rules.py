#!/usr/bin/env python3
"""Edit the confirmed-rules file from the command line, with validation.

Every rule a university confirms goes in data/knowledge.json. This script is the only
supported way to change it, so that nothing lands without a source and a sanity check.

  python3 scripts/rules.py show 1618
  python3 scripts/rules.py set 1618 --moi yes --note "..." --source "programme FAQ, 9 Dec 2026"
  python3 scripts/rules.py req 1287 --area math --min 5 --label "Linear algebra"
  python3 scripts/rules.py deadline 127 --intake s --day 15 --month 1
  python3 scripts/rules.py validate
"""
import json, sys, argparse, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KPATH = os.path.join(ROOT, 'data', 'knowledge.json')
AREAS = ['math','stat','tcs','prog','ai','data','sys','elec','se','eng','mgmt','proj']
MOI = ['yes','no','maybe','committee','cond','na']
MAX_SUBJECT_ECTS = 60
COMBINED = {'csmath','mathcsai','mathtcs','mathstat'}   # gates that span several areas   # above this a "subject requirement" is almost always the degree total

def load():
    with open(KPATH, encoding='utf-8') as f: return json.load(f)
def save(k):
    with open(KPATH, 'w', encoding='utf-8') as f: json.dump(k, f, ensure_ascii=False)

def programmes():
    out = {}
    names = ['english-1.json', 'english-2.json', 'english-3.json', 'extra.json']
    for name in names:
        p = os.path.join(ROOT, 'data', name)
        if not os.path.exists(p): continue
        for x in json.load(open(p, encoding='utf-8')): out[x['id']] = x
    return out

def cmd_show(a):
    k, P = load(), programmes()
    x = P.get(int(a.id))
    print(f"{a.id}: {x['p']} — {x['u']}" if x else f"{a.id}: NOT IN THE CATALOGUE")
    print(json.dumps(k['KNOWN'].get(str(a.id), {}), indent=2, ensure_ascii=False))

def cmd_set(a):
    k, P = load(), programmes()
    if int(a.id) not in P: sys.exit(f"id {a.id} is not in the catalogue; add it to data/extra.json first")
    e = k['KNOWN'].setdefault(str(a.id), {})
    if a.moi:
        if a.moi not in MOI: sys.exit(f"--moi must be one of {MOI}")
        e['moi'] = a.moi
    if a.grade: e['mg'] = float(a.grade)
    if a.act: e['act'] = a.act
    if a.note:
        if not a.source: sys.exit("--note needs --source: every confirmed fact records where it came from")
        e['note'] = f"{a.note} (source: {a.source})"
    if a.visa: e['visa'] = a.visa
    if a.experience is not None: e['expyears'] = int(a.experience)
    save(k); print(f"updated {a.id}"); cmd_show(a)

def cmd_req(a):
    k = load(); e = k['KNOWN'].setdefault(str(a.id), {})
    if a.min > MAX_SUBJECT_ECTS:
        sys.exit(f"{a.min} ECTS in one subject is above the {MAX_SUBJECT_ECTS} sanity limit. "
                 "Check you have not picked up the degree total; use --force if the university really says this.")
    areas = None
    if a.area:
        bad = [x for x in a.area if x not in AREAS]
        if bad: sys.exit(f"unknown area(s) {bad}; valid: {AREAS}")
        areas = a.area
    e.setdefault('reqs', []).append([areas, a.min, a.label])
    save(k); print(f"added requirement to {a.id}: {a.label} >= {a.min} ECTS "
                   f"({'areas ' + ','.join(areas) if areas else 'shown as a manual check'})")

def cmd_deadline(a):
    k = load(); e = k['KNOWN'].setdefault(str(a.id), {})
    dls = [d for d in e.get('dls', []) if d[0] != a.intake]
    dls.append([a.intake, a.who, a.day, a.month])
    e['dls'] = dls; save(k)
    print(f"{a.id}: {'summer' if a.intake=='s' else 'winter'} deadline set to {a.day}/{a.month} for {a.who}")

def cmd_validate(a):
    k, P = load(), programmes()
    errs, warns = [], []
    for sid, e in k['KNOWN'].items():
        if not sid.isdigit(): errs.append(f"{sid}: id is not numeric")
        elif int(sid) not in P: errs.append(f"{sid}: no such programme in the catalogue")
        if e.get('moi') and e['moi'] not in MOI: errs.append(f"{sid}: moi '{e['moi']}' is not valid")
        for r in e.get('reqs', []):
            if len(r) != 3: errs.append(f"{sid}: a reqs entry is malformed")
            elif r[0] and [x for x in r[0] if x not in AREAS]: errs.append(f"{sid}: reqs names an unknown area")
            elif r[1] > MAX_SUBJECT_ECTS: warns.append(f"{sid}: {r[1]} ECTS for '{r[2]}' looks like a degree total")
        for g, n in e.get('sc', []):
            # combined gates legitimately run high; a single-subject gate does not
            if n > MAX_SUBJECT_ECTS and g not in COMBINED:
                warns.append(f"{sid}: sc rule of {n} ECTS in {g} looks like a degree total")
        for d in e.get('dls', []):
            if not (1 <= d[2] <= 31 and 1 <= d[3] <= 12): errs.append(f"{sid}: deadline {d} is not a real date")
        if e.get('note') and not re.search(r'source:|from the programme|official|FAQ|admission page|university', e['note'], re.I):
            warns.append(f"{sid}: note records no source")
    # the same sanity check across the parsed catalogue
    for x in P.values():
        for area, n in (x.get('sc_req') or []):
            if n > MAX_SUBJECT_ECTS: warns.append(f"{x['id']}: parsed rule of {n} ECTS in {area} is impossible")
    ver = sum(1 for e in k['KNOWN'].values() if e.get('reqs') or e.get('sc'))
    print(f"{len(k['KNOWN'])} confirmed records, {ver} with credit rules, over {len(P)} programmes")
    for w in warns: print("  warning:", w)
    for e_ in errs: print("  ERROR:  ", e_)
    print(f"{len(errs)} errors, {len(warns)} warnings")
    sys.exit(1 if errs else 0)

p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
s = p.add_subparsers(dest='cmd', required=True)
q = s.add_parser('show'); q.add_argument('id'); q.set_defaults(f=cmd_show)
q = s.add_parser('set'); q.add_argument('id'); q.add_argument('--moi'); q.add_argument('--grade')
q.add_argument('--act'); q.add_argument('--note'); q.add_argument('--source'); q.add_argument('--visa', choices=['parttime'])
q.add_argument('--experience', type=int); q.set_defaults(f=cmd_set)
q = s.add_parser('req'); q.add_argument('id'); q.add_argument('--area', nargs='*'); q.add_argument('--min', type=int, required=True)
q.add_argument('--label', required=True); q.add_argument('--force', action='store_true'); q.set_defaults(f=cmd_req)
q = s.add_parser('deadline'); q.add_argument('id'); q.add_argument('--intake', choices=['s','w'], required=True)
q.add_argument('--day', type=int, required=True); q.add_argument('--month', type=int, required=True)
q.add_argument('--who', default='all'); q.set_defaults(f=cmd_deadline)
q = s.add_parser('validate'); q.set_defaults(f=cmd_validate)
a = p.parse_args(); a.f(a)
