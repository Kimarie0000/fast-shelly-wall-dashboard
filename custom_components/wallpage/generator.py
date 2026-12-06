"""Turn a page layout into one static HTML file."""

from __future__ import annotations

import json
import re
from pathlib import Path

from .const import THEMES, TILE_SIZES, TILE_TYPES, VERSION

HERE = Path(__file__).parent
_TEMPLATE: str | None = None
_ICONS: dict[str, str] | None = None


def _template() -> str:
    global _TEMPLATE
    if _TEMPLATE is None:
        _TEMPLATE = (HERE / "www" / "template.html").read_text(encoding="utf-8")
    return _TEMPLATE


def icons() -> dict[str, str]:
    global _ICONS
    if _ICONS is None:
        _ICONS = json.loads((HERE / "www" / "icons.json").read_text(encoding="utf-8"))
    return _ICONS


def slugify(name: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return s or "page"


def clean_layout(layout: dict) -> dict:
    """Keep only what the page understands, with safe defaults."""
    tiles_in = list(layout.get("status") or []) + list(layout.get("actions") or [])
    used_icons = {"chevron-left", "backspace-outline", "lightbulb-on", "lightbulb", "window-open-variant",
                  "window-closed-variant", "door-open", "door-closed", "shield-home", "camera"}

    def tile(t: dict) -> dict:
        typ = t.get("type") if t.get("type") in TILE_TYPES else "switch"
        ents = [{"entity": str(e.get("entity", "")), "name": str(e.get("name", ""))[:40]}
                for e in (t.get("entities") or []) if isinstance(e, dict) and e.get("entity")]
        out = {
            "id": re.sub(r"[^a-z0-9_-]", "", str(t.get("id") or "t"))[:24] or "t",
            "type": typ,
            "name": str(t.get("name") or "")[:40],
            "sub": str(t.get("sub") or "")[:60],
            "icon": str(t.get("icon") or "lightbulb")[:40],
            "color": str(t.get("color") or "yellow")[:12],
            "entity": str(t.get("entity") or "")[:120],
            "entities": ents[:40],
            "slider": bool(t.get("slider")),
            "arm_mode": str(t.get("arm_mode") or "arm_home")[:20],
            "interval": max(0.3, min(30.0, float(t.get("interval") or 1.0))),
            "big": bool(t.get("big")),
            "size": t.get("size") if t.get("size") in TILE_SIZES else "1x1",
        }
        used_icons.add(out["icon"])
        return out

    status = [tile(t) for t in (layout.get("status") or []) if isinstance(t, dict)][:6]
    actions = [tile(t) for t in (layout.get("actions") or []) if isinstance(t, dict)][:12]
    # unique tile ids
    seen: set[str] = set()
    for t in status + actions:
        base = t["id"]
        i = 1
        while t["id"] in seen:
            i += 1
            t["id"] = f"{base}{i}"
        seen.add(t["id"])

    header = layout.get("header") or {}
    bg_in = layout.get("bg") or {}

    def hexcol(v, d):
        return v if isinstance(v, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", v) else d

    image = str(bg_in.get("image") or "")[:300]
    if not re.fullmatch(r"(https?://|/)[^\s'\"<>]+", image):
        image = ""
    bg = {
        "type": bg_in.get("type") if bg_in.get("type") in ("color", "gradient", "image") else "preset",
        "color": hexcol(bg_in.get("color"), "#b9cbd0"),
        "color2": hexcol(bg_in.get("color2"), "#5e7a85"),
        "angle": max(0, min(360, int(bg_in.get("angle") or 160))),
        "image": image,
        "text": "light" if bg_in.get("text") == "light" else "dark",
    }
    out = {
        "name": str(layout.get("name") or "Wall page")[:40],
        "slug": slugify(str(layout.get("slug") or layout.get("name") or "page")),
        "title": str(layout.get("title") or layout.get("name") or "Home")[:40],
        "width": int(layout.get("width") or 480),
        "height": int(layout.get("height") or 480),
        "theme": layout.get("theme") if layout.get("theme") in THEMES else "pastel",
        "bg": bg,
        "columns": max(1, min(4, int(layout.get("columns") or 2))),
        "rows": max(1, min(6, int(layout.get("rows") or 2))),
        "clock": bool(layout.get("clock", True)),
        "sleep_after": max(0, min(3600, int(layout.get("sleep_after") or 0))),
        "sleep_clock": layout.get("sleep_clock") if layout.get("sleep_clock") in ("digital", "analog") else "digital",
        "header": {
            "outside": str(header.get("outside") or "")[:120],
            "temp": str(header.get("temp") or "")[:120],
            "humidity": str(header.get("humidity") or "")[:120],
        },
        "status": status,
        "actions": actions,
        "doorbell": str(layout.get("doorbell") or "")[:120],
        "chime": bool(layout.get("chime", True)),
    }
    return out, used_icons


def entity_ids(layout: dict) -> list[str]:
    ids: list[str] = []
    for key in ("outside", "temp", "humidity"):
        if layout["header"].get(key):
            ids.append(layout["header"][key])
    for t in layout["status"] + layout["actions"]:
        if t.get("entity"):
            ids.append(t["entity"])
        for e in t.get("entities") or []:
            ids.append(e["entity"])
    if layout.get("doorbell"):
        ids.append(layout["doorbell"])
    return sorted(set(ids))


def render(layout: dict, build_stamp: str) -> str:
    """Return the finished HTML for a (cleaned) layout."""
    clean, used = clean_layout(layout)
    all_icons = icons()
    subset = {k: all_icons[k] for k in used if k in all_icons}
    html = _template()
    html = html.replace("__LAYOUT__", json.dumps(clean, separators=(",", ":")).replace("</", "<\\/"))
    html = html.replace("__ICONS__", json.dumps(subset, separators=(",", ":")))
    html = html.replace("__BUILD__", f"{build_stamp} · Wall Dashboard {VERSION}")
    html = html.replace("__TITLE__", clean["title"].replace("<", "&lt;"))
    return html
