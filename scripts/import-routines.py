import re,json,glob,os,sys
OUT="content/routines"
SRC=sys.argv[1] if len(sys.argv)>1 else "routines"
if not os.path.isdir(SRC):
    sys.exit("source directory not found: %s\nusage: python3 scripts/import-routines.py [source-dir]"%SRC)
FREE={"friday-weekly-review","package-tracker-digest"}
HOME={"bill-due-reminders","weekly-errand-planner","package-tracker-digest","store-email-sale-watch"}
LIVE={"bill-due-reminders","end-of-day-shutdown","follow-up-tracker","friday-weekly-review","meeting-prep-brief","morning-inbox-triage","package-tracker-digest","store-email-sale-watch","unread-newsletter-digest","weekly-errand-planner"}
def clean(s):
    s=re.sub(r"\s*\(\[[^\]]*\]\([^)]*\)(,\s*\[[^\]]*\]\([^)]*\))*\)","",s)
    s=re.sub(r"\[([^\]]*)\]\([^)]*\)",r"\1",s)
    s=re.sub(r"\s*\([^)]*verif[^)]*\)","",s,flags=re.I)
    return s.replace("**","").replace("*","").strip()
for f in [f for f in glob.glob(OUT+"/*.json")]: os.remove(f)
for p in sorted(glob.glob(SRC+"/*.md")):
    slug=os.path.basename(p)[:-3]
    if slug not in LIVE: continue
    t=open(p).read()
    meta=dict(re.findall(r"^- \*\*([^:*]+):\*\* (.+)$",t,re.M))
    prompt=re.search(r"```text\n(.*?)```",t,re.S).group(1).strip()
    setup={}
    for name,body in re.findall(r"^\*\*(Grok Bot|ChatGPT|Claude|Gemini)[^\n]*\*\*\n(.*?)(?=^\*\*|^## )",t,re.S|re.M):
        how=[clean(l[2:].replace("How:","",1)) for l in body.splitlines() if l.startswith("- How:")]
        v=" ".join(how); setup[name]=v[:1].upper()+v[1:]
    lim=re.search(r"## Limitations\n(.*?)(\n---|\Z)",t,re.S).group(1)
    lims=[clean(l[2:]) for l in lim.splitlines() if l.startswith("- ")]
    lims=[l for l in lims if "verif" not in l.lower()]
    home=slug in HOME
    sched=re.sub(r"\s*\([^)]*\)","",meta["Schedule"]).rstrip(".")
    who=[clean(x) for x in re.split(r"(?<=\.)\s+",meta["Who it's for"]) if x]
    r={"slug":slug,"title":re.search(r"^# (.+)$",t,re.M).group(1).strip(),
       "area":"home-errands" if home else "work-inbox","pack":"home-errands-pack" if home else "work-inbox-pack",
       "access":"free","summary":clean(meta["Summary"]),"schedule":sched,
       "lastTested":"Being tested","assistants":list(setup.keys()),"whoFor":who,
       "preview":prompt.split("\n")[0][:140]+"…",
       "instructions":["Connect the apps this routine reads (see the setup note for your assistant below).","Paste the copy-ready prompt into your assistant and ask it to make it a recurring routine on the schedule above.","Run it once by hand, check the result, and tweak the prompt if you like."],
       "prompt":prompt,"setup":setup,"limitations":lims}
    json.dump(r,open(f"{OUT}/{slug}.json","w"),indent=1,ensure_ascii=False)
    print(slug,r["access"],r["pack"],len(lims))
