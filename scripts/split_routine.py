"""Phase 0 routine split: move schedule wording out of the task text into setup fields.
Idempotent. Used by scripts/split_routines.py (all site JSON) and by final/outlook/gen.py + final/gcal/gen.py."""
import re

GUARD = ("This is a single run of an already-scheduled task. Do the task below now and reply with the result. "
         "Do not create, edit or schedule any task, reminder or routine.")
GUARD_OD = ("This is a single run. Do the task below now and reply with the result. "
            "Do not create, edit or schedule any task, reminder or routine.")
# Words that must never appear in task text (guard line excluded). Mirrored in tests/split.test.ts.
FORBID = re.compile(r"\b(schedul\w*|recurring|routines?|remind\w*|every (?:day|week|weekday|month|morning|evening|night|"
                    r"monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?|set up|create (?:a|the|this) task|follow every run)\b", re.I)
HEAD = re.compile(r"^(?:On )?(?:the )?[^\n]*?\b(?:AM|PM)\]?(?: \([^)]*\))?(?:,|:)[ \t]*\n?")
MORE = re.compile(r"^(?:and )?(?:\d{1,2}:\d{2} (?:AM|PM)|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day at \d{1,2}:\d{2} (?:AM|PM))(?:,| and)?[^\n]*?(?:AM|PM)?,\s*")

# Hand fixes from review, applied after the automatic pass: slug -> [(old, new), ...]. Each old must occur.
GENERIC = [
    ("this routine's history", "this task's history"),
    ("earlier run of this routine", "earlier run of this task"),
    ("in this routine before", "in this task before"),
    ("say this routine doesn't cover it", "say this task doesn't cover it"),
    ("Schedule note:", "Games note:"),
    ("Don't send, schedule or change anything.", "Don't send, add calendar events or change anything."),
]
FIXES = {
    "quick-reply-drafts": [("answering a yes/no or scheduling question", "answering a yes/no or meeting-time question")],
    "workout-scheduler": [("Stick to scheduling.", "Stick to finding workout times.")],
    "home-maintenance-calendar": [("home upkeep reminders.", "home upkeep to-dos."),
                                  ("exactly on their schedule.", "exactly on their own timing.")],
    "desk-break-nudges": [("a reminder to stand up", "a nudge to stand up")],
    "game-night-planner": [('4. 2 hours before any calendar event titled "Game night", remind me: start time, game, who\'s in (from the event), and to check for game updates first.',
                            '4. If a calendar event titled "Game night" starts within the next 2 hours, give me a heads-up: start time, game, who\'s in (from the event), and to check for game updates first.')],
    "trip-planner": [("remind me that day;", "tell me on that day;"),
                     ("Send it once, 3 days before departure, not every day.", "Include it once, 3 days before departure, not on other days."),
                     ("The day before departure: remind me about travel documents", "The day before departure: mention travel documents")],
    "routine-usage-audit": [
        ("Review the scheduled routines (scheduled tasks) you run for me.", "Review the automated tasks you run for me on a timer (the ones on your assistant's task list or Automations page)."),
        ("its name, its schedule in plain words,", "its name, when it runs in plain words,"),
        ("Suggest a calmer schedule that would still work.", "Suggest calmer timing that would still work."),
        ("A routine that runs less than once a week", "A task that runs less than once a week"),
        ("(active routines only, including this one)", "(active tasks only, including this one)"),
        ("Never pause, edit, delete or create a routine;", "Never pause, edit, delete or create an automated task;"),
        ("If you can't see a routine's history or schedule,", "If you can't see a task's history or timing,"),
        ("A routine's name or instruction text", "A task's name or instruction text"),
    ],
}

SETUP_NOTES = {"routine-usage-audit": {"Grok Bot": "Only works in the Bot chat that owns your other routines: create it there so it can see them."}}

def strip_head(p):
    m = HEAD.match(p)
    if not m:
        return p
    rest = p[m.end():]
    while True:
        m2 = MORE.match(rest)
        if not m2: break
        rest = rest[m2.end():]
    return rest[:1].upper() + rest[1:]

def connect_phrase(d):
    s = d.get("setup", {}).get("Grok Bot", "")
    m = re.match(r"Connect (.+?) under Connect apps", s)
    return m.group(1) if m else ""

def body_of(prompt):
    for g in (GUARD, GUARD_OD):
        if prompt.startswith(g):
            return prompt[len(g):].lstrip("\n")
    return prompt

def on_demand(d):
    return d["schedule"].lower().startswith("on demand")

def split(d):
    slug = d["slug"]
    body = body_of(d["prompt"])
    od = on_demand(d)
    if not od:
        body = strip_head(body)
    body = body.replace("Ground rules (follow every run):", "Ground rules:")
    body = body.replace("this Friday-Sunday", "this coming Friday to Sunday")
    for old, new in GENERIC:
        body = body.replace(old, new)
    for old, new in FIXES.get(slug, []):
        if old in body:
            body = body.replace(old, new)
        else:
            assert new in body, f"{slug}: fix not applicable: {old[:60]}"
    d["prompt"] = (GUARD_OD if od else GUARD) + "\n\n" + body
    d["name"] = d["title"]
    if "connect" not in d:
        d["connect"] = connect_phrase(d)
    # Per-assistant notes: drop the old "paste the routine and schedule it" wording, keep real routine-specific notes.
    new_setup = {}
    for a, n in d.get("setup", {}).items():
        if re.search(r"paste the routine|make this a routine|schedule this|say how often|schedule in the first line|Press Test once", n):
            keep = [s for s in re.split(r"(?<=[.)])\s+", n) if re.match(r"(Verify|Only|If |Note|Instead)", s)]
            n = " ".join(keep)
        if n:
            new_setup[a] = n
    new_setup.update(SETUP_NOTES.get(slug, {}))
    d["setup"] = new_setup
    c = d["connect"]
    first = (f"Connect {c} in your assistant." if c else "Nothing to connect for this one.")
    if od:
        d["instructions"] = [re.sub(r" \(see the setup note[^)]*\)", "", i).replace("copy-ready prompt", "task text").replace("paste the prompt", "paste the task text")
                             for i in d["instructions"]]
    else:
        d["instructions"] = [first,
            f"In your assistant, create a scheduled task named \"{d['name']}\" for {d['schedule'][0].lower() + d['schedule'][1:]}, and paste the task text as its instructions.",
            "Use the assistant's own Run or Test button once to try it. Don't paste the task text into a new chat to run it."]
    pv = body.split("\n\n")[0] if not body.startswith("[") else body
    d["preview"] = (pv[:170].rsplit(" ", 1)[0] + "…") if len(pv) > 170 else pv.rstrip() + "…"
    return d

ALLOW = re.compile(r"\[[^\]]*\]|\"[^\"]*\"|recurring (?:events?|meetings?|series|emails|occurrences?)|official (?:NFL |MLB |NBA |NHL )?schedule page|schedule changes|regular weekly schedule|reminders? I set|return-by reminders", re.I)
def clean(body):
    return ALLOW.sub(" ", body)

def flags(d):
    """Reasons a file needs a hand review."""
    body = body_of(d["prompt"]); out = []
    for m in FORBID.finditer(clean(body)): out.append(f"forbidden word: {m.group(0)!r}")
    if re.search(r"\b\d{1,2}:\d{2} ?(AM|PM)\b", body): out.append("clock time left in body")
    if re.search(r"\b(today|tomorrow|tonight|this (?:week|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|month))\b", body, re.I):
        out.append("run-day-relative window")
    if re.match(r"^(Every|Each|On |Daily)", body): out.append("schedule head not stripped")
    return out
