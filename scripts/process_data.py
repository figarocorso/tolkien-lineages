#!/usr/bin/env python3
"""Data processing pipeline for Areion Lineages.

Reads:
  - data/raw/tolkien-legendarium/*.json  (CC BY-SA 4.0 — Peoples of Middle-earth)
  - data/weights.json                    (curated weights 1-5 & wiki slugs)

Writes:
  - data/processed/characters.json
  - data/processed/trees/<tree-id>.json
  - public/data/<tree-id>.json
"""

from __future__ import annotations

import json
import re
from collections import deque
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw" / "tolkien-legendarium"
WEIGHTS_PATH = ROOT / "data" / "weights.json"
PROCESSED_DIR = ROOT / "data" / "processed"
PUBLIC_DATA_DIR = ROOT / "public" / "data"

SOURCE_META = {
    "name": "Peoples of Middle-earth (thelegendarium.app) and its contributors",
    "repo": "https://github.com/ajbates93/tolkien-legendarium",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
}

AGE_MAP = {
    "Y": "YT",
    "F": "FA",
    "S": "SA",
    "T": "TA",
    "Fo": "FoA",
}

DATE_TOKEN_RE = re.compile(r"^(Fo|[YFST])(\d+)$")


@dataclass(frozen=True)
class AncestryTreeSpec:
    id: str
    title: str
    subtitle: str
    root_ids: list[str]
    root_label: str
    root_parent_ids: list[str]
    default_min_weight: int = 3


TREE_SPECS: list[AncestryTreeSpec] = [
    AncestryTreeSpec(
        id="elros-elrond-ancestry",
        title="Ascendencia de Elros y Elrond",
        subtitle=(
            "Hacia la antigüedad por rama paterna y materna — desde los Peredhil "
            "hasta los reyes de los Noldor, los Sindar, los Edain y los Maiar."
        ),
        root_ids=["elrond", "elros"],
        root_label="Los gemelos Peredhil (Medio-elfos)",
        root_parent_ids=["earendil", "elwing"],
        default_min_weight=3,
    ),
]


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def format_age_date(token: str | None) -> str | None:
    if not token or token == "-":
        return None
    m = DATE_TOKEN_RE.match(token)
    if not m:
        return token
    age, year = m.groups()
    return f"{AGE_MAP.get(age, age)} {year}"


def parse_dates(raw_date_str: str | None) -> dict[str, str | None]:
    if not raw_date_str:
        return {"birth": None, "death": None, "reign": None}
    parts = raw_date_str.strip().split()
    birth = format_age_date(parts[0]) if len(parts) > 0 else None
    death = format_age_date(parts[1]) if len(parts) > 1 else None
    reign = None
    if len(parts) > 2 and "-" in parts[2]:
        r_start, r_end = parts[2].split("-", 1)
        reign = f"{format_age_date(r_start) or '?'} – {format_age_date(r_end) or '?'}"
    return {"birth": birth, "death": death, "reign": reign}


def default_wiki_slug(name: str) -> str:
    return re.sub(r"\s+", "_", name.strip())


def build_wiki_links(
    person: dict[str, Any], weight_entry: dict[str, Any] | None
) -> dict[str, str]:
    fandom_slug = (weight_entry or {}).get("fandomSlug") or default_wiki_slug(
        person["name"]
    )
    gateway_slug = (weight_entry or {}).get("gatewaySlug") or default_wiki_slug(
        person["name"]
    )
    return {
        "fandom": f"https://lotr.fandom.com/wiki/{quote(fandom_slug, safe='/_()-')}",
        "tolkienGateway": f"https://tolkiengateway.net/wiki/{quote(gateway_slug, safe='/_()-')}",
    }


def load_character_graph() -> tuple[dict[str, dict[str, Any]], dict[str, list[str]]]:
    """Loads raw legendarium files + curated weights into a normalized character map."""
    raw_people: list[dict[str, Any]] = read_json(RAW_DIR / "people.json")
    raw_links: dict[str, Any] = read_json(RAW_DIR / "links.json")
    raw_dates: dict[str, str] = read_json(RAW_DIR / "dates.json")
    raw_groups: dict[str, Any] = read_json(RAW_DIR / "groups.json")
    weights_config: dict[str, Any] = read_json(WEIGHTS_PATH)

    groups_map: dict[str, list[str]] = raw_groups.get("groups", {})
    weight_entries: dict[str, dict[str, Any]] = weights_config.get("characters", {})
    default_weight: int = weights_config.get("defaultWeight", 1)

    parents_map: dict[str, set[str]] = {}
    children_map: dict[str, set[str]] = {}
    spouses_map: dict[str, set[str]] = {}

    for fam in [
        *raw_links.get("families", []),
        *raw_links.get("hiddenFamilies", []),
    ]:
        parents = fam.get("p", [])
        children = fam.get("c", [])
        if len(parents) == 2:
            p1, p2 = parents
            spouses_map.setdefault(p1, set()).add(p2)
            spouses_map.setdefault(p2, set()).add(p1)
        for child in children:
            parents_map.setdefault(child, set())
            for par in parents:
                parents_map[child].add(par)
                children_map.setdefault(par, set()).add(child)

    for pair in [
        *raw_links.get("marriages", []),
        *raw_links.get("hiddenMarriages", []),
    ]:
        if isinstance(pair, list) and len(pair) == 2:
            a, b = pair
            spouses_map.setdefault(a, set()).add(b)
            spouses_map.setdefault(b, set()).add(a)

    characters_by_id: dict[str, dict[str, Any]] = {}
    for p in raw_people:
        if p.get("kind") != "person":
            continue
        pid = p["id"]
        w_entry = weight_entries.get(pid)
        group_key = p.get("g") or "other"
        group_meta = groups_map.get(group_key, [group_key, ""])

        characters_by_id[pid] = {
            "id": pid,
            "name": p["name"],
            "aka": p.get("aka"),
            "title": p.get("title"),
            "roleTag": (w_entry or {}).get("roleTag"),
            "pruneHint": (w_entry or {}).get("pruneHint"),
            "sex": p.get("sex") or None,
            "group": group_key,
            "groupLabel": group_meta[0],
            "groupSub": group_meta[1] if len(group_meta) > 1 else "",
            "bio": p.get("bio") or "",
            "tags": p.get("tags") or [],
            "fate": p.get("fate"),
            "dates": parse_dates(raw_dates.get(pid)),
            "weight": (w_entry or {}).get("weight", default_weight),
            "parents": sorted(parents_map.get(pid, set())),
            "children": sorted(children_map.get(pid, set())),
            "spouses": sorted(spouses_map.get(pid, set())),
            "links": build_wiki_links(p, w_entry),
        }

    # Order parents consistently: [father, mother] when sex is known
    def parent_sort_key(cid: str) -> tuple[int, str]:
        sex = characters_by_id.get(cid, {}).get("sex")
        if sex == "m":
            return (0, cid)
        if sex == "f":
            return (1, cid)
        return (2, cid)

    for char in characters_by_id.values():
        char["parents"].sort(key=parent_sort_key)

    return characters_by_id, groups_map


def build_ancestry_tree(
    characters_by_id: dict[str, dict[str, Any]], spec: AncestryTreeSpec
) -> dict[str, Any]:
    """Extracts an upward ancestry subgraph starting from `spec.root_ids`."""
    ancestry_ids: set[str] = set()
    generation_by_id: dict[str, int] = {}
    queue: deque[tuple[str, int]] = deque((rid, 0) for rid in spec.root_ids)

    while queue:
        cid, gen = queue.popleft()
        if cid in ancestry_ids or cid not in characters_by_id:
            continue
        ancestry_ids.add(cid)
        generation_by_id[cid] = gen
        for par_id in characters_by_id[cid]["parents"]:
            queue.append((par_id, gen + 1))

    def get_ancestors_above(cid: str, seen: set[str] | None = None) -> set[str]:
        if seen is None:
            seen = set()
        char = characters_by_id.get(cid)
        if not char:
            return seen
        for par_id in char["parents"]:
            if par_id not in seen and par_id in characters_by_id:
                seen.add(par_id)
                get_ancestors_above(par_id, seen)
        return seen

    ancestry_nodes: dict[str, dict[str, Any]] = {}
    for cid in sorted(ancestry_ids):
        base = characters_by_id[cid]
        above = get_ancestors_above(cid)
        max_weight_above = max(
            (characters_by_id[aid]["weight"] for aid in above),
            default=0,
        )
        ancestry_nodes[cid] = {
            **base,
            "generation": generation_by_id[cid],
            "ancestorsCount": len(above),
            "maxWeightAbove": max_weight_above,
        }

    by_weight = {
        str(w): sum(1 for n in ancestry_nodes.values() if n["weight"] == w)
        for w in range(1, 6)
    }

    return {
        "id": spec.id,
        "title": spec.title,
        "subtitle": spec.subtitle,
        "direction": "ancestors-up",
        "rootPair": {
            "ids": spec.root_ids,
            "label": spec.root_label,
            "parentIds": spec.root_parent_ids,
        },
        "defaultMinWeight": spec.default_min_weight,
        "stats": {
            "totalCharacters": len(ancestry_ids),
            "maxGeneration": max(generation_by_id.values(), default=0),
            "byWeight": by_weight,
        },
        "source": SOURCE_META,
        "nodes": ancestry_nodes,
    }


def process_all() -> dict[str, Any]:
    characters_by_id, groups_map = load_character_graph()

    write_json(
        PROCESSED_DIR / "characters.json",
        {
            "meta": {
                "generatedAt": datetime.now(timezone.utc).isoformat(),
                "totalCharacters": len(characters_by_id),
                "source": SOURCE_META,
            },
            "groups": groups_map,
            "characters": characters_by_id,
        },
    )

    trees_summary: dict[str, dict[str, Any]] = {}
    for spec in TREE_SPECS:
        payload = build_ancestry_tree(characters_by_id, spec)
        write_json(PROCESSED_DIR / "trees" / f"{spec.id}.json", payload)
        write_json(PUBLIC_DATA_DIR / f"{spec.id}.json", payload)
        trees_summary[spec.id] = {
            "characters": payload["stats"]["totalCharacters"],
            "generations": payload["stats"]["maxGeneration"] + 1,
            "byWeight": payload["stats"]["byWeight"],
        }

    primary = trees_summary["elros-elrond-ancestry"]
    return {
        "totalCharacters": len(characters_by_id),
        "ancestryCharacters": primary["characters"],
        "generations": primary["generations"],
        "byWeight": primary["byWeight"],
        "trees": trees_summary,
    }


def main() -> None:
    summary = process_all()
    print(f"Processed {summary['totalCharacters']} total characters.")
    for tree_id, stats in summary["trees"].items():
        print(
            f"Built {tree_id}: {stats['characters']} characters "
            f"across {stats['generations']} generations."
        )
        print("  Weight distribution:", stats["byWeight"])


if __name__ == "__main__":
    main()
