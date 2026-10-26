"""Aggregate the Clear Air Childcare survey workbook into small public JSON/CSV files.

Run locally:
    python scripts/prep_survey_data.py [path/to/workbook.xlsx]

The workbook is human-subjects data and is gitignored. This script reads an
explicit allowlist of coded (0/1 or small integer) columns, never the email or
free-text columns, and writes aggregate counts only, never per-respondent rows.
Counts under 5 are suppressed, along with any complementary cell that would let
a suppressed count be worked back out from totals.

Significance values are read from the workbook's CHISQT / Chi-tests sheets as
the research team computed them; nothing here recomputes a test.
"""

from __future__ import annotations

import csv
import glob
import json
import re
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "survey"
DATA_SHEET = "Data (2)"
ZONES = ["B", "C", "D"]  # Zone A has one respondent and is dropped as identifying
MIN_CELL = 5
SIG_THRESHOLD = 0.1  # the paper's threshold
SURVEY_YEAR = 2023

# Headers that must never be selected. Checked against every column we read.
FORBIDDEN_HEADER = re.compile(r"email|_text\b|_text\)|- text|\btext\b|words?\b|_words", re.I)

# ── Question spec ───────────────────────────────────────────────────────────
# Each category maps to one column (header matched after .strip()). "kind":
#   multi  - select-all / pick-two; each option is a 0/1 column, base = anyone who answered
#   single - one coded column; categories are its codes and sum to the base
# Bucket questions are blank unless 1, so "base_from" takes who-answered from
# the detailed question they summarise.
# "indicator" columns are the sheet's own bucket labels (non-empty = in bucket);
# their allowed values are asserted so nothing unexpected can pass through.

ALERT_ACTUAL_NOTE = "Respondents could pick up to two sources."

QUESTIONS = [
    # Information & alerts
    {
        "id": "alerts-smoke-sources",
        "theme": "alerts",
        "label": "How providers find out about wildfire smoke",
        "description": "Sources providers use to learn that wildfire smoke may affect their childcare setting.",
        "kind": "multi",
        "note": ALERT_ACTUAL_NOTE,
        "pair": {"id": "alerts-preferred", "role": "actual"},
        "categories": [
            ("cell", "Cell phone alert", "Q10a_fire_affected_cell"),
            ("computer", "Computer alert or news site", "Q10a) Computer Alert_news"),
            ("tv_radio", "Television or radio", "Q10a) Television_radio"),
            ("family_friend", "Family or friends", "Q10a)family_friend"),
            ("supervisor", "Supervisor", "Q10a)Supervisor"),
            ("parent", "A child's parent or guardian", "Q10a) parent_guardian"),
            ("other", "Other", "Q10a)other_Q10a"),
            ("unknown", "I don't always find out", "Q10a)unkown_Q10a"),
        ],
    },
    {
        "id": "alerts-smoke-type",
        "theme": "alerts",
        "label": "Technology vs. word of mouth for smoke alerts",
        "description": "Whether providers hear about wildfire smoke through media or devices, or from other people.",
        "kind": "multi",
        "sig": "Q10a",
        "base_from": "alerts-smoke-sources",
        "note": "Interpersonal covers family or friends, a supervisor, or a child's parent or guardian. A provider can be in both groups.",
        "categories": [
            ("media", "Media or device", "Q10a)_Media"),
            ("interpersonal", "Interpersonal (word of mouth)", "Q10a)Interpersonal"),
        ],
    },
    {
        "id": "alerts-preferred",
        "theme": "alerts",
        "label": "How providers would prefer to get smoke alerts",
        "description": "The sources providers said they would most like to receive wildfire smoke information from.",
        "kind": "multi",
        "note": "The workbook labels two columns as TV/radio and none as cell phone; the first is shown here as cell phone alerts pending confirmation.",
        "pair": {"id": "alerts-smoke-sources", "role": "preferred"},
        "categories": [
            ("cell", "Cell phone alert", "Q14) Television_radio"),
            ("computer", "Computer alert or news site", "Q14) Computer_alert"),
            ("tv_radio", "Television or radio", "Q14) Television_radio2"),
            ("family_friend", "Family or friends", "Q14) family_friend"),
            ("supervisor", "Supervisor", "Q14) supervisor"),
            ("parent", "A child's parent or guardian", "Q14) parent_guardian"),
            ("monitor", "An air monitor showing the risk level", "Q14) Monitor_level_risk"),
        ],
    },
    {
        "id": "alerts-smoke-over",
        "theme": "alerts",
        "label": "How providers find out the smoke is over",
        "description": "Sources providers use to learn that a wildfire smoke event has ended.",
        "kind": "multi",
        "note": ALERT_ACTUAL_NOTE,
        "categories": [
            ("cell", "Cell phone alert", "Q10b_fire_over_cell"),
            ("computer", "Computer alert or news site", "Q10b) Computer_alert"),
            ("tv_radio", "Television or radio", "Q10b) Television_radio"),
            ("family_friend", "Family or friends", "Q10b) family_friend"),
            ("supervisor", "Supervisor", "Q10b) Supervisor"),
            ("parent", "A child's parent or guardian", "Q10b) parent_guardian"),
            ("other", "Other", "Q10b) other_Q10b"),
            ("unknown", "I don't always find out", "Q10b)unkown_Q10b"),
        ],
    },
    {
        "id": "alerts-events-sources",
        "theme": "alerts",
        "label": "How providers find out about events like bad weather",
        "description": "Sources providers use to learn about any event that may affect their childcare setting, such as bad weather.",
        "kind": "multi",
        "categories": [
            ("cell", "Cell phone alert", "Q9a) event_Notification_Cellphone_Alert"),
            ("computer", "Computer alert or news site", "Q9_computer_Alert_news"),
            ("tv_radio", "Television or radio", "Q9_television_Radio"),
            ("family_friend", "Family or friends", "Q9)friends_Family"),
            ("supervisor", "Supervisor", "Q9)Supervisor"),
            ("parent", "A child's parent or guardian", "Q9_parent_Guardian"),
            ("other", "Other", "Q9) other_Q9a"),
            ("unknown", "I don't always find out", "Q9) unknown_Q9"),
        ],
    },
    {
        "id": "alerts-events-type",
        "theme": "alerts",
        "label": "Technology vs. word of mouth for event alerts",
        "description": "Whether providers hear about events like bad weather through media or devices, or from family and friends.",
        "kind": "multi",
        "sig": "Q9",
        "base_from": "alerts-events-sources",
        "note": "Grouped as in the research team's analysis: interpersonal here counts family or friends only.",
        "categories": [
            ("media", "Media or device", "Q9)Media_Device", {"cellphone"}),
            ("interpersonal", "Interpersonal (family or friends)", "Q9)friends_Family"),
        ],
    },
    {
        "id": "alerts-events-over-sources",
        "theme": "alerts",
        "label": "How providers find out an event like bad weather is over",
        "description": "Sources providers use to learn that an event affecting their setting has ended.",
        "kind": "multi",
        "categories": [
            ("cell", "Cell phone alert", "Q9b_event_cell"),
            ("computer", "Computer alert or news site", "Q9b) Computer Alert_news"),
            ("tv_radio", "Television or radio", "Q9b) television_radio"),
            ("family_friend", "Family or friends", "Q9b)friends_family"),
            ("supervisor", "Supervisor", "Q9b)Supervisor"),
            ("parent", "A child's parent or guardian", "Q9b) Child's parent/guardian"),
            ("other", "Other", "Q9b)other_Q9b"),
            ("unknown", "I don't always find out", "Q9b) unknown_Q9b"),
        ],
    },
    {
        "id": "alerts-events-over-type",
        "theme": "alerts",
        "label": "Technology vs. word of mouth for learning an event is over",
        "description": "Whether providers learn an event has ended through media or devices, or from other people.",
        "kind": "multi",
        "sig": "Q9b",
        "base_from": "alerts-events-over-sources",
        "categories": [
            ("media", "Media or device", "Q9b)Media_Device"),
            ("interpersonal", "Interpersonal (word of mouth)", "Q9b)Interpersonal"),
        ],
    },
    # Risk perception
    {
        "id": "risk-facility-affected",
        "theme": "risk",
        "label": "Is the facility affected on smoky days?",
        "description": "Whether wildfire smoke affects the childcare facility, and whether that is a problem.",
        "kind": "single",
        "sig": "Q6",
        "note": "The zone test compared 'Not affected' with the two 'Affected' answers combined.",
        "column": "Q6_affected_smoke_overall",
        "categories": [
            ("not_affected", "Not affected", 1),
            ("affected_no_problem", "Affected, but not a problem", 2),
            ("affected", "Affected", 3),
        ],
    },
    {
        "id": "risk-kids-outdoors",
        "theme": "risk",
        "label": "Share of children affected by smoke outdoors",
        "description": "Providers' estimate of the share of children in their care affected by wildfire smoke when outdoors.",
        "kind": "single",
        "sig": "Q7",
        "note": "The zone test compared 10% or fewer with more than 10%.",
        "column": "Q7) kids_Affected_Smoke_Percentage_outdoors",
        "categories": [
            ("none", "None", 0),
            ("lt10", "Fewer than 10%", 1),
            ("10to50", "10% to 50%", 2),
            ("gt50", "More than 50%", 3),
        ],
    },
    {
        "id": "risk-kids-indoors",
        "theme": "risk",
        "label": "Share of children affected by smoke indoors",
        "description": "Providers' estimate of the share of children in their care affected by wildfire smoke while indoors.",
        "kind": "single",
        "sig": "Q8",
        "note": "The zone test compared 10% or fewer with more than 10%.",
        "column": "Q8) kids_Affected_Smoke_Indoors_Percentage",
        "categories": [
            ("none", "None", 0),
            ("lt10", "Fewer than 10%", 1),
            ("10to50", "10% to 50%", 2),
            ("gt50", "More than 50%", 3),
        ],
    },
    # Monitors
    {
        "id": "monitor-indoor-own",
        "theme": "monitors",
        "label": "Has an indoor air quality monitor",
        "description": "Whether the facility has an indoor air quality monitor.",
        "kind": "single",
        "sig": "Q11a",
        "column": "Q11a) indoor_monitor_quality",
        "categories": [("yes", "Yes", 1), ("no", "No", 0)],
    },
    {
        "id": "monitor-indoor-useful",
        "theme": "monitors",
        "label": "Finds an indoor monitor useful",
        "description": "Whether providers find (or would find) an indoor air quality monitor useful.",
        "kind": "single",
        "note": "More providers answered this than own an indoor monitor.",
        "column": "Q11b) indoor_useful",
        "categories": [("yes", "Yes", 1), ("no", "No", 0)],
    },
    {
        "id": "monitor-outdoor-own",
        "theme": "monitors",
        "label": "Has an outdoor air quality monitor",
        "description": "Whether the facility has an outdoor air quality monitor.",
        "kind": "single",
        "sig": "Q11c",
        "column": "Q11c) outdoor_monitor_quality",
        "categories": [("yes", "Yes", 1), ("no", "No", 0)],
    },
    {
        "id": "monitor-outdoor-useful",
        "theme": "monitors",
        "label": "Finds an outdoor monitor useful",
        "description": "Whether providers find an outdoor air quality monitor useful.",
        "kind": "single",
        "column": "Q11d) outdoor_useful",
        "categories": [("yes", "Yes", 1), ("no", "No", 0)],
    },
    # Protective actions
    {
        "id": "protect-indoors",
        "theme": "protect",
        "label": "What providers do indoors on smoky days",
        "description": "Steps providers take inside the facility when it is smoky.",
        "kind": "multi",
        "categories": [
            ("close_windows", "Close windows", "Q16b)Smoky_indoors_close"),
            ("portable_air", "Run a portable air cleaner", "Q16b) Portable_air"),
            ("central_ac", "Run central AC", "Central_AC"),
            ("seal", "Seal windows and doors", "Q16b) seal_WD"),
            ("avoid_stove", "Avoid using the stove", "Q16b)avoid_stove"),
            ("masks", "Give children masks", "Q16b)Give_masks"),
            ("other_ac", "Run another kind of AC", "Q16b) Other_AC"),
            ("clean_room", "Use a clean indoor room", "Q16b) clean_indoor"),
            ("other", "Other", "Q16b) Other_Q16b"),
            ("nothing", "Nothing", "Q16b) Nothing_Q16b"),
        ],
    },
    {
        "id": "protect-outdoors",
        "theme": "protect",
        "label": "What providers do when it's smoky outdoors",
        "description": "Steps providers take when outdoor air is smoky.",
        "kind": "multi",
        "categories": [
            ("keep_inside", "Keep children inside", "Q16a)Smoky_outdoor_inside"),
            ("cancel", "Cancel outdoor activities", "Q16) Cancel"),
            ("masks", "Give children masks", "Q16) Give_masks"),
            ("other", "Other", "Q16) Other_Q16"),
            ("nothing", "Nothing", "Q16) Nothing_Q16"),
        ],
    },
    {
        "id": "protect-actions",
        "theme": "protect",
        "label": "Ways providers protect children from smoke",
        "description": "All the ways providers say they protect children from wildfire smoke.",
        "kind": "multi",
        "pair": {"id": "protect-top-two", "role": "actual"},
        "categories": [
            ("keep_inside", "Keep children inside", "Q12) protect_children_inside"),
            ("cancel", "Cancel outdoor activities", "Q12)Cancel"),
            ("close_windows", "Close windows", "Q12) Close_W"),
            ("portable_air", "Run a portable air cleaner", "Q12) Portable_air"),
            ("masks", "Give children masks", "Q12) Give_Masks"),
            ("seal", "Seal windows and doors", "Q12) Seal_WD (WD=Windows/Doors)"),
            ("central_ac", "Run central AC", "Q12) central_AC"),
            ("clean_room", "Use a clean indoor room", "Q12) clean_indoor"),
            ("avoid_stove", "Avoid using the stove", "Q12)Avoid_stove"),
            ("other_ac", "Run another kind of AC", "Q12) Other_AC"),
        ],
    },
    {
        "id": "protect-top-two",
        "theme": "protect",
        "label": "Top two ways providers would protect children",
        "description": "The two ways providers think work best to protect children from wildfire smoke.",
        "kind": "multi",
        "note": "Respondents picked two, so these shares run lower than the 'all that apply' question.",
        "pair": {"id": "protect-actions", "role": "preferred"},
        "categories": [
            ("keep_inside", "Keep children inside", "Q13) Two_answers_Children_inside"),
            ("cancel", "Cancel outdoor activities", "Q13) Cancel"),
            ("close_windows", "Close windows", "Q13) Close_W"),
            ("portable_air", "Run a portable air cleaner", "Q13) Portable_air"),
            ("masks", "Give children masks", "Q13) Give_Masks"),
            ("seal", "Seal windows and doors", "Q13) Seal_WD"),
            ("central_ac", "Run central AC", "Q13) Central_AC"),
            ("clean_room", "Use a clean indoor room", "Q13) clean_indoor"),
            ("avoid_stove", "Avoid using the stove", "Q13) Avoid_stove"),
            ("other_ac", "Run another kind of AC", "Q13) Other_AC"),
        ],
    },
    # Government support
    {
        "id": "gov-top-two",
        "theme": "gov",
        "label": "Top two things government should do",
        "description": "The two government actions providers think would help most with wildfire smoke.",
        "kind": "multi",
        "note": "Respondents picked two.",
        "categories": [
            ("info", "Provide information", "Q15) Best_two_government"),
            ("monitors", "Fund air quality monitors", "Q15) funding_monitor"),
            ("clean_space", "Fund a clean indoor space", "Q15) Clean_Indoor"),
            ("portable", "Fund portable air cleaners", "Q15) funding_portable"),
            ("phone_alerts", "Send phone alerts", "Q15) alert_phone"),
            ("building", "Fund building improvements", "Q15) funding_building"),
            ("center", "A neighborhood center with clean air", "Q15)Neighborhood_Center"),
        ],
    },
]

BY_ID = {q["id"]: q for q in QUESTIONS}

THEMES = [
    ("alerts", "Information & alerts"),
    ("risk", "Risk perception"),
    ("protect", "Protective actions"),
    ("monitors", "Monitors"),
    ("gov", "Government support"),
]

# Workbook test label -> where the p-value sits. Located by label text, then
# checked against the nearby pivot header, so a moved block fails loudly.
CHI_TESTS_BLOCKS = {
    # question: (label cell text, offset to value (row, col), header text expected nearby)
    "Q11a": ("CHI-SQUARE TEST", (1, 0), "Q11a"),
    "Q11c": ("Chi-Square Test 2:", (0, 1), "Q11c"),
}


def find_workbook(arg: str | None) -> Path:
    if arg:
        return Path(arg)
    hits = glob.glob(str(ROOT / "src" / "data" / "Chi_Tests_MASTERFILE*.xlsx"))
    if not hits:
        sys.exit("Workbook not found. Pass its path as the first argument.")
    return Path(hits[0])


def norm(h) -> str:
    return str(h).strip()


# ── Privacy guards ──────────────────────────────────────────────────────────

def detect_sensitive_columns(raw: pd.DataFrame) -> tuple[list[str], list[str]]:
    """Return (email columns, free-text columns) found anywhere in the sheet."""
    emails, free_text = [], []
    for col in raw.columns:
        name = norm(col)
        values = raw[col].dropna()
        as_text = values[values.map(lambda v: isinstance(v, str))].astype(str)
        if "email" in name.lower() or as_text.str.contains("@", regex=False).any():
            emails.append(name)
        # Qualtrics "Other: ___" fields: *_TEXT, "- Text", or an option suffix like "Q9a_8 How ..."
        elif re.search(r"_text|- text|^Q\d+\w?_\d+\s", name, re.I) or as_text.str.strip().nunique() > 8:
            free_text.append(name)
    return emails, free_text


def check_selected(columns: list[str], emails: list[str], free_text: list[str]) -> None:
    for name in columns:
        if FORBIDDEN_HEADER.search(name):
            raise SystemExit(f"Refusing to read forbidden column: {name!r}")
        if name in emails or name in free_text:
            raise SystemExit(f"Refusing to read sensitive column: {name!r}")


def column_values(df: pd.DataFrame, header: str, allowed_text: set[str] | None = None) -> pd.Series:
    """A 0/1 (or coded) numeric series. NaN means unanswered."""
    col = df[header]
    if allowed_text is not None:
        seen = {str(v).strip().lower() for v in col.dropna()}
        if not seen <= allowed_text:
            raise SystemExit(f"{header!r} holds unexpected values; refusing to use it")
        return col.notna().astype(float).where(col.notna())
    num = pd.to_numeric(col, errors="coerce")
    stray = col.notna() & num.isna()
    if stray.any():
        raise SystemExit(f"{header!r} has non-numeric entries; refusing to use it")
    return num


# ── Aggregation ─────────────────────────────────────────────────────────────

def answered_mask(df: pd.DataFrame, q: dict) -> pd.Series:
    cols = [column_values(df, spec[2], spec[3] if len(spec) > 3 else None) for spec in q["categories"]]
    return pd.concat(cols, axis=1).notna().any(axis=1)


def aggregate(df: pd.DataFrame, q: dict) -> dict:
    groups = {"overall": df, **{z: df[df["zone"] == z] for z in ZONES}}
    cats = []
    if q["kind"] == "single":
        series = column_values(df, q["column"])
        answered = series.notna()
        bases = {g: int(answered[sub.index].sum()) for g, sub in groups.items()}
        for key, label, code in q["categories"]:
            hit = series == code
            cats.append({"key": key, "label": label, "counts": {g: int(hit[sub.index].sum()) for g, sub in groups.items()}})
    else:
        cols = {}
        for spec in q["categories"]:
            key, label, header = spec[:3]
            cols[key] = column_values(df, header, spec[3] if len(spec) > 3 else None)
        frame = pd.DataFrame(cols)
        answered = answered_mask(df, BY_ID[q["base_from"]]) if "base_from" in q else frame.notna().any(axis=1)
        bases = {g: int(answered[sub.index].sum()) for g, sub in groups.items()}
        for key, label, *_ in q["categories"]:
            hit = frame[key].fillna(0) == 1
            cats.append({"key": key, "label": label, "counts": {g: int((hit & answered)[sub.index].sum()) for g, sub in groups.items()}})
    return {"bases": bases, "categories": cats}


def suppress(agg: dict, single: bool) -> int:
    """Mark cells under MIN_CELL, then any cell that would reveal one. Returns cells suppressed."""
    cols = ["overall", *ZONES]
    cats = agg["categories"]
    hidden = {(c["key"], g) for c in cats for g in cols if c["counts"][g] < MIN_CELL}

    def count(key, g):
        return next(c for c in cats if c["key"] == key)["counts"][g]

    changed = True
    while changed:
        changed = False
        # Zone cells sum to the overall cell for every category.
        for c in cats:
            row = [(c["key"], g) for g in cols]
            if sum(cell in hidden for cell in row) == 1:
                open_zones = [(c["key"], z) for z in ZONES if (c["key"], z) not in hidden]
                hidden.add(min(open_zones, key=lambda cell: count(*cell)))
                changed = True
        # Single-choice categories sum to the base within each column.
        if single:
            for g in cols:
                col_cells = [(c["key"], g) for c in cats]
                if sum(cell in hidden for cell in col_cells) == 1:
                    open_cells = [cell for cell in col_cells if cell not in hidden]
                    hidden.add(min(open_cells, key=lambda cell: count(*cell)))
                    changed = True

    for c in cats:
        c["values"] = {}
        for g in cols:
            base = agg["bases"][g]
            if (c["key"], g) in hidden:
                c["values"][g] = {"count": None, "pct": None, "suppressed": True}
            else:
                n = c["counts"][g]
                c["values"][g] = {"count": n, "pct": round(100 * n / base, 1) if base else None, "suppressed": False}
        del c["counts"]
    return len(hidden)


# ── Significance (read, not recomputed) ─────────────────────────────────────

def read_significance(path: Path) -> dict:
    found = {}
    chisqt = pd.read_excel(path, sheet_name="CHISQT", header=None)
    current = None
    for r in range(chisqt.shape[0]):
        for c in range(chisqt.shape[1]):
            v = chisqt.iat[r, c]
            if isinstance(v, str):
                m = re.fullmatch(r"\s*Question\s+(Q\w+)\s*", v)
                if m:
                    current = m.group(1)
                elif v.strip() == "CHISQT" and current:
                    found[current] = {"p": float(chisqt.iat[r, c + 1]), "test": "Chi-square", "source": "CHISQT"}
                    current = None

    sheet = next(s for s in pd.ExcelFile(path).sheet_names if s.strip() == "Chi-tests")
    tests = pd.read_excel(path, sheet_name=sheet, header=None)
    for q, (label, (dr, dc), expect) in CHI_TESTS_BLOCKS.items():
        hits = [(r, c) for r in range(tests.shape[0]) for c in range(tests.shape[1]) if isinstance(tests.iat[r, c], str) and tests.iat[r, c].strip() == label]
        if len(hits) != 1:
            raise SystemExit(f"Expected one {label!r} cell in {sheet!r}, found {len(hits)}")
        r, c = hits[0]
        nearby = tests.iloc[max(r - 6, 0) : r + 1, max(c - 1, 0) : c + 3].astype(str).to_string()
        if expect not in nearby:
            raise SystemExit(f"{label!r} block no longer sits next to the {expect} table")
        found[q] = {"p": float(tests.iat[r + dr, c + dc]), "test": "Chi-square", "source": sheet}

    for v in found.values():
        v["p"] = round(v["p"], 4)
        v["significant"] = v["p"] <= SIG_THRESHOLD
    return found


# ── Output ──────────────────────────────────────────────────────────────────

def cell_text(v: dict) -> tuple[str, str]:
    if v["suppressed"]:
        return "n<5, suppressed", "n<5, suppressed"
    return str(v["count"]), "" if v["pct"] is None else f"{v['pct']}"


def write_csv(q: dict, path: Path) -> None:
    cols = ["overall", *ZONES]
    names = {"overall": "all_providers", "B": "zone_B", "C": "zone_C", "D": "zone_D"}
    with path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["# " + q["label"]])
        w.writerow(["# Clear Air Childcare survey, Seattle, 2023. Aggregate counts only; cells under 5 respondents suppressed."])
        header = ["response"]
        for g in cols:
            header += [f"{names[g]}_count", f"{names[g]}_percent"]
        w.writerow(header)
        w.writerow(["Respondents (n)"] + sum(([str(q["n"][g]), ""] for g in cols), []))
        for c in q["categories"]:
            row = [c["label"]]
            for g in cols:
                row += list(cell_text(c["values"][g]))
            w.writerow(row)


def main() -> None:
    path = find_workbook(sys.argv[1] if len(sys.argv) > 1 else None)
    raw = pd.read_excel(path, sheet_name=DATA_SHEET)
    raw.columns = [norm(c) for c in raw.columns]
    emails, free_text = detect_sensitive_columns(raw)

    used = []
    for q in QUESTIONS:
        used += [q["column"]] if q["kind"] == "single" else [spec[2] for spec in q["categories"]]
    missing = [h for h in used if h not in raw.columns]
    if missing:
        raise SystemExit(f"Columns not found in workbook: {missing}")
    check_selected(used, emails, free_text)

    zone = raw["Section"].astype(str).str.strip()
    total_rows = int(raw.notna().any(axis=1).sum())
    respondent_rows = int(zone.isin(["A", *ZONES]).sum())
    dropped_a = int((zone == "A").sum())
    # Keep only the allowlisted analysis columns plus zone, in memory only.
    df = raw.loc[zone.isin(ZONES), list(dict.fromkeys(used))].copy()
    df["zone"] = zone[zone.isin(ZONES)]
    zone_n = df["zone"].value_counts().reindex(ZONES).astype(int).to_dict()

    sig = read_significance(path)

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "csv").mkdir(exist_ok=True)

    built, suppressed_log = {}, []
    for q in QUESTIONS:
        agg = aggregate(df, q)
        n_hidden = suppress(agg, q["kind"] == "single")
        entry = {
            "id": q["id"],
            "theme": q["theme"],
            "label": q["label"],
            "description": q["description"],
            "type": q["kind"],
            "n": agg["bases"],
            "categories": agg["categories"],
            "note": q.get("note"),
            "pair": q.get("pair"),
            "significance": None,
            "csv": f"/data/survey/csv/{q['id']}.csv",
        }
        if "sig" in q:
            s = sig[q["sig"]]
            entry["significance"] = {"question": q["sig"], "p": s["p"], "significant": s["significant"], "test": s["test"], "threshold": SIG_THRESHOLD}
        built[q["id"]] = entry
        write_csv(entry, OUT / "csv" / f"{q['id']}.csv")
        for c in entry["categories"]:
            for g, v in c["values"].items():
                if v["suppressed"]:
                    suppressed_log.append(f"{q['id']:<28} {c['label']:<40} {g}")

    for theme, _ in THEMES:
        qs = [built[q["id"]] for q in QUESTIONS if q["theme"] == theme]
        (OUT / f"{theme}.json").write_text(json.dumps({"theme": theme, "questions": qs}, indent=1), encoding="utf-8")

    index = {
        "meta": {
            "title": "Clear Air Childcare wildfire smoke survey",
            "place": "Seattle licensed childcare providers",
            "year": SURVEY_YEAR,
            "n": sum(zone_n.values()),
            "zones": zone_n,
            "suppressionThreshold": MIN_CELL,
            "significanceThreshold": SIG_THRESHOLD,
            "source": "Clear Air Childcare survey, Seattle, 2023, N=134",
        },
        "themes": [
            {"id": t, "label": label, "file": f"/data/survey/{t}.json", "questions": [
                {k: built[q["id"]][k] for k in ("id", "label", "type", "pair", "significance")}
                for q in QUESTIONS if q["theme"] == t
            ]}
            for t, label in THEMES
        ],
        "codebook": "/data/survey/codebook.csv",
    }
    (OUT / "index.json").write_text(json.dumps(index, indent=1), encoding="utf-8")

    with (OUT / "codebook.csv").open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["question_id", "theme", "question", "description", "type", "response_categories", "who_answered", "zone_test_p", "note"])
        theme_label = dict(THEMES)
        for q in QUESTIONS:
            e = built[q["id"]]
            w.writerow([
                e["id"], theme_label[e["theme"]], e["label"], e["description"],
                "Choose one" if e["type"] == "single" else "Choose all that apply / pick two",
                "; ".join(c["label"] for c in e["categories"]),
                f"{e['n']['overall']} of {sum(zone_n.values())} respondents",
                "" if not e["significance"] else e["significance"]["p"],
                e["note"] or "",
            ])

    # Final guard: nothing in the output may look like an email or raw text answer.
    leaks = [p.name for p in OUT.rglob("*") if p.is_file() and "@" in p.read_text(encoding="utf-8")]
    if leaks:
        raise SystemExit(f"Output contains '@' in {leaks}; aborting")

    print("Clear Air Childcare survey prep")
    print("=" * 64)
    print(f"Workbook rows with any data: {total_rows}  respondents with a zone: {respondent_rows}")
    print(f"Dropped zone A: {dropped_a} respondent  ->  analysed: {sum(zone_n.values())} {zone_n}")
    print(f"Sheet columns: {raw.shape[1]}  selected analysis columns: {len(set(used))}")
    print(f"Email columns detected & excluded ({len(emails)}): {emails}")
    print(f"Free-text columns detected & excluded ({len(free_text)}):")
    for name in free_text:
        print(f"   - {name[:90]}")
    sel_sensitive = [h for h in used if h in emails or h in free_text or FORBIDDEN_HEADER.search(h)]
    print(f"CONFIRMED: email/free-text columns in output = {len(sel_sensitive)}")
    print("CONFIRMED: no per-respondent rows written; output scanned for '@': none")
    print()
    print(f"Significance read from workbook (p <= {SIG_THRESHOLD} flagged):")
    for k, v in sorted(sig.items()):
        shown = [q["id"] for q in QUESTIONS if q.get("sig") == k]
        print(f"   {k:<5} p={v['p']:<8} {'SIGNIFICANT' if v['significant'] else 'n.s.':<12} -> {', '.join(shown) or '(not in explorer)'}")
    print()
    print(f"Suppressed cells (count < {MIN_CELL}, plus complementary): {len(suppressed_log)}")
    for line in suppressed_log:
        print("   " + line)
    print()
    print(f"Wrote {OUT.relative_to(ROOT)}: index.json, {len(THEMES)} theme files, {len(QUESTIONS)} CSVs, codebook.csv")


if __name__ == "__main__":
    main()
