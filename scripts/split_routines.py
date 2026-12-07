import json, glob, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from split_routine import split, flags
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "../content/routines/*.json"))):
    d = split(json.load(open(f)))
    json.dump(d, open(f, "w"), indent=1, ensure_ascii=False)
    fl = flags(d)
    if fl: print(d["slug"], "|", "; ".join(sorted(set(fl))))
