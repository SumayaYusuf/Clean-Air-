"""Render the six "Key findings at a glance" charts for the survey explorer.

Run locally after prep_survey_data.py:
    python scripts/make_summary_charts.py

Reads only the committed aggregate JSON in public/data/survey (never the
workbook), so a chart can show nothing the explorer doesn't already publish.
Suppressed cells stay suppressed. Writes PNG + SVG to public/img/summary/.
"""

from __future__ import annotations

import json
import urllib.request
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
from matplotlib import font_manager
from matplotlib.patches import FancyBboxPatch, Patch, Rectangle

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data" / "survey"
OUT = ROOT / "public" / "img" / "summary"
CACHE = Path(__file__).resolve().parent / ".cache"

# Brand tokens (src/styles/global.css). Data colours validated with the dataviz
# skill's validator: brand teal + ember pass every categorical check on white.
DEEP = "#0E5A66"
BRAND = "#1FA2B5"
EMBER = "#EC6A42"
AMBER = "#F2A93B"
AQUA = "#E3F5F7"
HAZE = "#9CCBD3"
INK = "#0B3B43"
SLATE = "#3F5E64"
GRID = "#E3ECEE"
MUTED = "#5E7A80"

SOURCE = "Source: Clear Air Childcare survey, Seattle, 2023, N=134"
FONT_URL = "https://raw.githubusercontent.com/Outfitio/Outfit-Fonts/main/fonts/ttf/Outfit-{}.ttf"


def load_fonts() -> str:
    """Use the site's Outfit face; fetch the OFL static files once into .cache."""
    CACHE.mkdir(exist_ok=True)
    for weight in ("Regular", "Medium", "SemiBold"):
        path = CACHE / f"Outfit-{weight}.ttf"
        if not path.exists():
            try:
                urllib.request.urlretrieve(FONT_URL.format(weight), path)
            except OSError:
                print(f"Could not fetch Outfit-{weight}; falling back to the default sans")
                return "sans-serif"
        font_manager.fontManager.addfont(str(path))
    return "Outfit"


def questions() -> dict:
    out = {}
    for theme in ("alerts", "risk", "protect", "monitors", "gov"):
        for q in json.loads((DATA / f"{theme}.json").read_text(encoding="utf-8"))["questions"]:
            out[q["id"]] = q
    return out


def cat(q: dict, key: str) -> dict:
    return next(c for c in q["categories"] if c["key"] == key)


def whole(v: float) -> str:
    """Round half up, matching the explorer's Math.round (Python's round() goes to even)."""
    return str(Decimal(str(v)).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def pct(c: dict, group: str = "overall") -> float | None:
    v = c["values"][group]
    return None if v["suppressed"] else v["pct"]


# ── Drawing helpers ─────────────────────────────────────────────────────────

def new_figure(rows: int, height_per_row: float = 0.42, extra: float = 1.55):
    fig, ax = plt.subplots(figsize=(8, rows * height_per_row + extra))
    ax.set_facecolor("white")
    fig.patch.set_facecolor("white")
    return fig, ax


def frame(fig, ax, title: str, subtitle: str, note: str | None = None, xmax: float = 100, top_pad: float = 0) -> None:
    ax.set_xlim(0, xmax)
    ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda v, _: f"{v:.0f}%"))
    ax.tick_params(axis="x", colors=MUTED, labelsize=9, length=0, pad=6)
    ax.tick_params(axis="y", colors=INK, labelsize=10.5, length=0, pad=8)
    ax.grid(axis="x", color=GRID, linewidth=1, linestyle="-")
    ax.grid(axis="y", visible=False)
    ax.set_axisbelow(True)
    for side in ("top", "right", "bottom"):
        ax.spines[side].set_visible(False)
    ax.spines["left"].set_color(HAZE)
    ax.spines["left"].set_linewidth(1)
    ax.set_xlabel("")
    ax.set_ylabel("")

    fig.text(0.02, 0.985, title, ha="left", va="top", fontsize=14.5, fontweight="semibold", color=DEEP, wrap=True)
    fig.text(0.02, 0.985 - 0.36 / fig.get_figheight(), subtitle, ha="left", va="top", fontsize=10, color=SLATE)
    foot = SOURCE if not note else f"{note}\n{SOURCE}"
    fig.text(0.02, 0.015, foot, ha="left", va="bottom", fontsize=8.5, color=MUTED, linespacing=1.5)
    top = 1 - (1.0 + top_pad) / fig.get_figheight()
    bottom = (0.62 if note else 0.45) / fig.get_figheight()
    fig.subplots_adjust(left=0.30, right=0.94, top=top, bottom=bottom)


def round_bar_ends(ax, radius_px: float = 4) -> None:
    """Swap each bar for one with a 4px rounded data end and a square baseline."""
    fig = ax.figure
    fig.canvas.draw()
    bbox = ax.get_window_extent()
    x0, x1 = ax.get_xlim()
    y0, y1 = ax.get_ylim()
    px_x = (x1 - x0) / bbox.width
    px_y = abs(y1 - y0) / bbox.height
    for bar in list(ax.patches):
        if not isinstance(bar, Rectangle) or bar.get_width() <= 0:
            continue
        x, y, w, h = bar.get_x(), bar.get_y(), bar.get_width(), bar.get_height()
        r = min(radius_px * px_x, w / 2)
        color = bar.get_facecolor()
        bar.remove()
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}",
                                    mutation_aspect=px_y / px_x, facecolor=color, edgecolor="none", zorder=2))
        ax.add_patch(Rectangle((x, y), min(w, r * 2), h, facecolor=color, edgecolor="none", zorder=2))


def label_bars(ax, values: list, positions: list, offset: float = 1.2, bold_index: int | None = None) -> None:
    for i, (v, y) in enumerate(zip(values, positions)):
        if v is None:
            ax.text(offset, y, "n<5, suppressed", va="center", ha="left", fontsize=9, color=MUTED, style="italic")
        else:
            ax.text(v + offset, y, f"{whole(v)}%", va="center", ha="left", fontsize=10,
                    color=INK, fontweight="semibold" if i == bold_index else "regular")


def hbar(ax, labels: list[str], values: list, colors: list[str] | str, height: float = 0.52) -> list:
    ys = list(range(len(labels)))
    widths = [v or 0 for v in values]
    ax.barh(ys, widths, height=height, color=colors, edgecolor="none", zorder=2)
    ax.set_yticks(ys, labels)
    ax.invert_yaxis()
    return ys


def save(fig, name: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT / f"{name}.png", dpi=200, facecolor="white")
    fig.savefig(OUT / f"{name}.svg", facecolor="white")
    plt.close(fig)
    print(f"   {name}.png / .svg")


# ── The six charts ──────────────────────────────────────────────────────────

def chart_alert_type(qs: dict) -> None:
    q = qs["alerts-smoke-type"]
    media, people = cat(q, "media"), cat(q, "interpersonal")
    labels = ["Media or a device", "Word of mouth"]
    values = [pct(media), pct(people)]
    fig, ax = new_figure(2, height_per_row=0.6, extra=1.9)
    # Emphasis: the word-of-mouth bar carries the finding; media recedes.
    ys = hbar(ax, labels, values, [HAZE, EMBER], height=0.5)
    frame(fig, ax, "Over 1 in 5 providers hear about wildfire smoke by word of mouth",
          f"How providers find out smoke may affect their setting (n = {q['n']['overall']})",
          note="Word of mouth: family or friends, a supervisor, or a child's parent or guardian. Providers can be in both groups.")
    round_bar_ends(ax)
    label_bars(ax, values, ys, bold_index=1)
    save(fig, "01-alert-tech-vs-word-of-mouth")


def chart_monitors(qs: dict) -> None:
    indoor, outdoor = qs["monitor-indoor-own"], qs["monitor-outdoor-own"]
    labels = [f"Indoor monitor\n(n = {indoor['n']['overall']})", f"Outdoor monitor\n(n = {outdoor['n']['overall']})"]
    values = [pct(cat(indoor, "yes")), pct(cat(outdoor, "yes"))]
    fig, ax = new_figure(2, height_per_row=0.65, extra=1.75)
    ys = hbar(ax, labels, values, BRAND, height=0.5)
    frame(fig, ax, "Fewer than 1 in 3 providers have an indoor air monitor",
          "Share of providers with an air quality monitor at their facility")
    round_bar_ends(ax)
    label_bars(ax, values, ys)
    save(fig, "02-monitor-ownership")


def chart_preferred_vs_actual(qs: dict) -> None:
    actual, preferred = qs["alerts-smoke-sources"], qs["alerts-preferred"]
    keys = ["cell", "computer", "tv_radio", "family_friend", "supervisor", "parent", "monitor"]
    a_keys = {c["key"] for c in actual["categories"]}
    labels = [cat(preferred, k)["label"].replace("An air monitor showing the risk level", "Air monitor showing risk")
              .replace("Computer alert or news site", "Computer or news site")
              .replace("A child's parent or guardian", "Child's parent or guardian") for k in keys]
    a_vals = [pct(cat(actual, k)) if k in a_keys else None for k in keys]
    p_vals = [pct(cat(preferred, k)) for k in keys]

    fig, ax = new_figure(len(keys), height_per_row=0.62, extra=2.0)
    ys = list(range(len(keys)))
    h = 0.34
    gap = 0.03  # surface gap between the paired bars
    ax.barh([y - h / 2 - gap / 2 for y in ys], [v or 0 for v in a_vals], height=h, color=BRAND, edgecolor="none", zorder=2)
    ax.barh([y + h / 2 + gap / 2 for y in ys], [v or 0 for v in p_vals], height=h, color=EMBER, edgecolor="none", zorder=2)
    ax.set_yticks(ys, labels)
    ax.invert_yaxis()
    frame(fig, ax, "How providers get smoke alerts, and how they'd prefer to",
          f"Share of providers. Actual n = {actual['n']['overall']}, preferred n = {preferred['n']['overall']}; up to two sources each.",
          note="'Air monitor' was offered only as a preference. Preferred cell phone and TV/radio labels are pending confirmation.",
          xmax=80)
    round_bar_ends(ax)
    for y, a, p, k in zip(ys, a_vals, p_vals, keys):
        ya, yp = y - h / 2 - gap / 2, y + h / 2 + gap / 2
        if k in a_keys:
            label_bars(ax, [a], [ya], offset=0.9)
        else:
            ax.text(0.9, ya, "not asked", va="center", fontsize=9, color=MUTED, style="italic")
        label_bars(ax, [p], [yp], offset=0.9)
    ax.legend(handles=[Patch(color=BRAND, label="How they get alerts now"), Patch(color=EMBER, label="How they'd prefer to")],
              loc="lower right", frameon=False, fontsize=9.5, labelcolor=INK, handlelength=1, handleheight=1)
    save(fig, "03-alerts-preferred-vs-actual")


def chart_protect_indoors(qs: dict) -> None:
    q = qs["protect-indoors"]
    cats = q["categories"]
    labels = [c["label"] for c in cats]
    values = [pct(c) for c in cats]
    fig, ax = new_figure(len(cats), height_per_row=0.4)
    ys = hbar(ax, labels, values, BRAND, height=0.5)
    frame(fig, ax, "Closing windows and running air cleaners lead indoor steps",
          f"What providers do inside on smoky days, all that apply (n = {q['n']['overall']})")
    round_bar_ends(ax)
    label_bars(ax, values, ys)
    save(fig, "04-protective-actions-indoors")


def chart_government(qs: dict) -> None:
    q = qs["gov-top-two"]
    cats = q["categories"]
    labels = [c["label"] for c in cats]
    values = [pct(c) for c in cats]
    fig, ax = new_figure(len(cats), height_per_row=0.42)
    ys = hbar(ax, labels, values, BRAND, height=0.5)
    frame(fig, ax, "Half of providers want government to share information",
          f"Top two things providers want government to do (n = {q['n']['overall']}; each picked two)", xmax=70)
    round_bar_ends(ax)
    label_bars(ax, values, ys)
    save(fig, "05-government-support")


def chart_zone_facility(qs: dict) -> None:
    """Q6 by zone. Only published cells are drawn; the rest of each bar is hatched."""
    q = qs["risk-facility-affected"]
    colors = {"not_affected": BRAND, "affected_no_problem": AMBER, "affected": EMBER}
    zones = ["B", "C", "D"]
    fig, ax = new_figure(3, height_per_row=0.62, extra=2.3)
    for i, z in enumerate(zones):
        left = 0.0
        hidden = 0.0
        for c in q["categories"]:
            v = c["values"][z]
            if v["suppressed"]:
                continue
            ax.barh(i, v["pct"], left=left, height=0.5, color=colors[c["key"]], edgecolor="white", linewidth=2, zorder=2)
            ax.text(left + 1.5, i, f"{whole(v['pct'])}% {c['label'].lower()}", va="center", ha="left", fontsize=9.5,
                    color=INK, fontweight="medium", zorder=3)
            left += v["pct"]
        hidden = 100 - left
        ax.barh(i, hidden, left=left, height=0.5, color=AQUA, edgecolor=HAZE, hatch="////", linewidth=0, zorder=2)
    ax.set_yticks(range(3), [f"Zone {z} (n = {q['n'][z]})" for z in zones])
    ax.invert_yaxis()
    sig = q["significance"]
    frame(fig, ax, "Whether smoke affects the facility differs across HOLC zones",
          f"Significant difference across zones (chi-square p = {sig['p']:.3f}; threshold p ≤ 0.1)",
          note="Hatched: answers hidden because a category has fewer than 5 providers in that zone.", top_pad=0.1)
    ax.legend(handles=[Patch(color=BRAND, label="Not affected"), Patch(color=AMBER, label="Affected, but not a problem"),
                       Patch(color=EMBER, label="Affected"), Patch(facecolor=AQUA, edgecolor=HAZE, hatch="////", label="Suppressed (n<5)")],
              loc="lower left", bbox_to_anchor=(-0.02, 1.01), ncol=4, frameon=False, fontsize=9, labelcolor=INK,
              handlelength=1, handleheight=1, columnspacing=1.2)
    save(fig, "06-zone-facility-affected")


def main() -> None:
    family = load_fonts()
    sns.set_theme(style="white", rc={"font.family": [family, "DejaVu Sans"], "svg.fonttype": "path", "hatch.linewidth": 0.8, "hatch.color": HAZE})
    qs = questions()
    print(f"Rendering summary charts to {OUT.relative_to(ROOT)}")
    chart_alert_type(qs)
    chart_monitors(qs)
    chart_preferred_vs_actual(qs)
    chart_protect_indoors(qs)
    chart_government(qs)
    chart_zone_facility(qs)


if __name__ == "__main__":
    main()
