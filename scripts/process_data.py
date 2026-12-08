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
BIOS_ES_PATH = ROOT / "data" / "bios_es.json"
TAGS_ES_PATH = ROOT / "data" / "tags_es.json"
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
    title_en: str
    subtitle: str
    subtitle_en: str
    root_ids: list[str]
    root_label: str
    root_label_en: str
    root_parent_ids: list[str]
    direction: str = "ancestors-up"
    relation: str = "siblings"
    default_min_weight: int = 3
    parent_overrides: dict[str, list[str]] | None = None
    extra_nodes: dict[str, dict[str, Any]] | None = None
    include_groups: tuple[str, ...] | None = None
    exclude_ids: tuple[str, ...] = ()
    max_depth: int = 12
    child_order: dict[str, list[str]] | None = None
    child_overrides: dict[str, list[str]] | None = None
    include_spouses: bool = False
    spouses_for: tuple[str, ...] = ()


DUNEDAIN_BRIDGE_NODE: dict[str, Any] = {
    "id": "dunedain-bridge",
    "name": "Linaje de los Dúnedain",
    "aka": "Reyes de Arnor y Capitanes del Norte",
    "title": "37 generaciones entre Valandil y Arador",
    "sex": None,
    "group": "arnor",
    "groupLabel": "Dúnedain of Arnor",
    "groupSub": "Line of Isildur",
    "bioEn": (
        "Thirty-seven generations of Kings of Arnor, Kings of Arthedain, and "
        "Chieftains of the Dúnedain — from Valandil, youngest son of Isildur, "
        "to Arador — kept the line of Elendil alive in secret across three thousand years."
    ),
    "tags": ["Arnor", "Arthedain", "Dúnedain", "37 generations"],
    "fate": None,
    "dates": {"birth": "TA 2", "death": "TA 2930", "reign": "TA 2 – TA 2930"},
    "parents": ["isildur"],
    "children": ["arathorn2"],
    "spouses": [],
}


TREE_SPECS: list[AncestryTreeSpec] = [
    AncestryTreeSpec(
        id="elros-elrond-ancestry",
        title="Ascendencia de Elros y Elrond",
        title_en="Ancestry of Elros & Elrond",
        subtitle=(
            "Hacia la antigüedad por rama paterna y materna — desde los Peredhil "
            "hasta los reyes de los Noldor, los Sindar, los Edain y los Maiar."
        ),
        subtitle_en=(
            "Upward into antiquity through both paternal and maternal lines — from "
            "the Half-elven to the kings of the Noldor, Sindar, Edain, and Maiar."
        ),
        root_ids=["elrond", "elros"],
        root_label="Los gemelos Peredhil (Medio-elfos)",
        root_label_en="The Half-elven twins (Peredhil)",
        root_parent_ids=["earendil", "elwing"],
        relation="siblings",
        default_min_weight=3,
    ),
    AncestryTreeSpec(
        id="aragorn-arwen-ancestry",
        title="Ascendencia de Aragorn y Arwen",
        title_en="Ancestry of Aragorn & Arwen",
        subtitle=(
            "La unión de los linajes de Elendil e Isildur con la casa de Elrond, "
            "Galadriel, Beren y Lúthien."
        ),
        subtitle_en=(
            "The union of the lines of Elendil and Isildur with the house of Elrond, "
            "Galadriel, Beren, and Lúthien."
        ),
        root_ids=["aragorn", "arwen"],
        root_label="Aragorn y Arwen · Rey Elessar y Undómiel",
        root_label_en="Aragorn & Arwen · King Elessar & Undómiel",
        root_parent_ids=[],
        relation="spouses",
        default_min_weight=3,
        parent_overrides={"arathorn2": ["dunedain-bridge"]},
        extra_nodes={"dunedain-bridge": DUNEDAIN_BRIDGE_NODE},
    ),
    AncestryTreeSpec(
        id="galadriel-finrod-ancestry",
        title="Ascendencia de Galadriel y Finrod",
        title_en="Ancestry of Galadriel & Finrod",
        subtitle=(
            "Los hijos de Finarfin y Eärwen — unión de las casas reales de los "
            "Noldor, los Vanyar y los Teleri en Valinor."
        ),
        subtitle_en=(
            "Children of Finarfin and Eärwen — union of the royal houses of the "
            "Noldor, Vanyar, and Teleri in Valinor."
        ),
        root_ids=["galadriel", "finrod"],
        root_label="Hermanos de la Casa de Finarfin",
        root_label_en="Siblings of the House of Finarfin",
        root_parent_ids=["finarfin", "earwen"],
        relation="siblings",
        default_min_weight=3,
    ),
    AncestryTreeSpec(
        id="galadriel-elrond-ancestry",
        title="Ascendencia de Galadriel y Elrond",
        title_en="Ancestry of Galadriel & Elrond",
        subtitle=(
            "El linaje real de Valinor frente a la estirpe de los Peredhil — "
            "dos ramas unidas en la antigüedad por Finwë e Indis."
        ),
        subtitle_en=(
            "The royal line of Valinor beside the Half-elven lineage — two branches "
            "joined in antiquity through Finwë and Indis."
        ),
        root_ids=["galadriel", "elrond"],
        root_label="Galadriel y Elrond · Dos ramas de la Casa de Finwë",
        root_label_en="Galadriel & Elrond · Two branches of the House of Finwë",
        root_parent_ids=[],
        relation="relatives",
        default_min_weight=3,
    ),
    AncestryTreeSpec(
        id="noldor-elves",
        title="Elfos Noldor · Casa de Finwë",
        title_en="Noldor Elves · House of Finwë",
        subtitle=(
            "Desde Finwë hacia sus descendientes: las casas de Fëanor, Fingolfin y "
            "Finarfin hasta Celebrimbor, Galadriel y Gil-galad."
        ),
        subtitle_en=(
            "Descending from Finwë through the houses of Fëanor, Fingolfin, and "
            "Finarfin down to Celebrimbor, Galadriel, and Gil-galad."
        ),
        root_ids=["finwe"],
        root_label="Finwë · Primer Rey Supremo de los Noldor",
        root_label_en="Finwë · First High King of the Noldor",
        root_parent_ids=[],
        direction="descendants-down",
        relation="founder",
        default_min_weight=3,
        include_groups=("noldor", "sindar"),
        exclude_ids=("elrond", "elros", "arwen", "elladan", "elrohir", "earendil"),
        max_depth=4,
        child_order={
            "finwe": ["feanor", "fingolfin", "finarfin", "findis", "irime"],
            "feanor": [
                "maedhros",
                "maglor",
                "celegorm",
                "caranthir",
                "curufin",
                "amrod",
                "amras",
            ],
            "fingolfin": ["fingon", "turgon", "aredhel", "argon"],
            "finarfin": ["finrod", "angrod", "aegnor", "galadriel"],
            "orodreth": ["gilgalad", "finduilas"],
        },
    ),
    AncestryTreeSpec(
        id="sindar-teleri",
        title="Elfos Sindar y Teleri · De Cuiviénen a Doriath",
        title_en="Sindar & Teleri Elves · From Cuiviénen to Doriath",
        subtitle=(
            "Desde Enel y Enelyë (1ª generación en Cuiviénen) hacia los tres hermanos "
            "Elwë Thingol, Olwë y Elmo — y sus descendientes hasta Elrond y Galadriel."
        ),
        subtitle_en=(
            "From Enel and Enelyë (1st generation at Cuiviénen) to the three brothers "
            "Elwë Thingol, Olwë, and Elmo — down to Elrond and Galadriel."
        ),
        root_ids=["enel"],
        root_label="Enel y Enelyë · 1ª generación Teleri (Cuiviénen)",
        root_label_en="Enel & Enelyë · 1st Generation Teleri (Cuiviénen)",
        root_parent_ids=[],
        direction="descendants-down",
        relation="founder",
        default_min_weight=3,
        include_groups=("sindar", "teleri", "noldor", "halfelven"),
        exclude_ids=(
            "angrod",
            "aegnor",
            "orodreth",
            "gilgalad",
            "finduilas",
            "arwen",
            "elladan",
            "elrohir",
            "daughters",
            "eldarion",
            "vardamir",
            "manwendil",
            "tindomiel",
            "atanalcar",
        ),
        max_depth=5,
        child_overrides={"enel": ["elwe", "olwe", "elmo"]},
        spouses_for=("enel",),
        child_order={
            "enel": ["elwe", "olwe", "elmo"],
            "dior": ["elwing", "elured", "elurin"],
            "elwing": ["elrond", "elros"],
            "earwen": ["finrod", "galadriel"],
            "galadhon": ["celeborn", "galathil"],
        },
    ),
    AncestryTreeSpec(
        id="woodland-elves",
        title="Elfos de los Bosques · Bosque Negro y Lothlórien",
        title_en="Woodland Elves · Mirkwood & Lothlórien",
        subtitle=(
            "Los dos grandes reinos élficos del bosque: el linaje de Legolas "
            "(Bosque Negro) y el de Celeborn y Arwen (Lothlórien)."
        ),
        subtitle_en=(
            "The two great forest realms: Legolas's line (Mirkwood) beside "
            "Celeborn and Arwen's line (Lothlórien)."
        ),
        root_ids=["oropher", "celeborn"],
        root_label="Reyes del Bosque Negro y Señores de Lothlórien",
        root_label_en="Kings of Mirkwood & Lords of Lothlórien",
        root_parent_ids=[],
        direction="descendants-down",
        relation="founders",
        default_min_weight=3,
        include_groups=("sindar", "halfelven"),
        exclude_ids=("elladan", "elrohir", "daughters", "eldarion"),
        max_depth=2,
        include_spouses=True,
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
    bios_es_map: dict[str, str] = (
        read_json(BIOS_ES_PATH).get("bios", {}) if BIOS_ES_PATH.exists() else {}
    )
    tags_es_map: dict[str, str] = (
        read_json(TAGS_ES_PATH).get("tags", {}) if TAGS_ES_PATH.exists() else {}
    )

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

        bio_en = p.get("bio") or ""
        bio_es = bios_es_map.get(pid) or bio_en
        tags_en = p.get("tags") or []
        tags_es = [tags_es_map.get(t, t) for t in tags_en]

        characters_by_id[pid] = {
            "id": pid,
            "name": p["name"],
            "aka": p.get("aka"),
            "title": p.get("title"),
            "roleTag": (w_entry or {}).get("roleTag"),
            "roleTagEn": (w_entry or {}).get("roleTagEn"),
            "pruneHint": (w_entry or {}).get("pruneHint"),
            "pruneHintEn": (w_entry or {}).get("pruneHintEn"),
            "sex": p.get("sex") or None,
            "group": group_key,
            "groupLabel": group_meta[0],
            "groupSub": group_meta[1] if len(group_meta) > 1 else "",
            "bio": bio_es,
            "bioEn": bio_en,
            "tags": tags_es,
            "tagsEn": tags_en,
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
    characters_by_id: dict[str, dict[str, Any]],
    spec: AncestryTreeSpec,
    weight_entries: dict[str, dict[str, Any]] | None = None,
    bios_es_map: dict[str, str] | None = None,
    tags_es_map: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Extracts an upward ancestry or downward descendants subgraph."""
    graph: dict[str, dict[str, Any]] = dict(characters_by_id)
    weights = weight_entries or {}
    bios_es = bios_es_map or {}
    tags_es_lookup = tags_es_map or {}

    if spec.extra_nodes:
        for extra_id, extra_raw in spec.extra_nodes.items():
            w_entry = weights.get(extra_id)
            bio_en = extra_raw.get("bioEn") or ""
            raw_tags_en = extra_raw.get("tags") or []
            raw_tags_es = [tags_es_lookup.get(t, t) for t in raw_tags_en]
            graph[extra_id] = {
                **extra_raw,
                "roleTag": (w_entry or {}).get("roleTag") or extra_raw.get("roleTag"),
                "roleTagEn": (w_entry or {}).get("roleTagEn"),
                "pruneHint": (w_entry or {}).get("pruneHint"),
                "pruneHintEn": (w_entry or {}).get("pruneHintEn"),
                "bio": bios_es.get(extra_id) or bio_en,
                "bioEn": bio_en,
                "tags": raw_tags_es,
                "tagsEn": raw_tags_en,
                "weight": (w_entry or {}).get("weight", 3),
                "links": build_wiki_links(extra_raw, w_entry),
            }

    if spec.parent_overrides:
        for cid, new_parents in spec.parent_overrides.items():
            if cid in graph:
                graph[cid] = {**graph[cid], "parents": list(new_parents)}
        for extra_id in (spec.extra_nodes or {}):
            for par_id in graph[extra_id].get("parents", []):
                if par_id in graph:
                    existing_children = set(graph[par_id].get("children", []))
                    existing_children.add(extra_id)
                    graph[par_id] = {
                        **graph[par_id],
                        "children": sorted(existing_children),
                    }

    if spec.direction == "descendants-down":
        if spec.child_overrides:
            for pid_ov, new_children in spec.child_overrides.items():
                if pid_ov in graph:
                    graph[pid_ov] = {**graph[pid_ov], "children": list(new_children)}
                    for ch_id in new_children:
                        if ch_id in graph:
                            existing_parents = list(graph[ch_id].get("parents", []))
                            if pid_ov not in existing_parents:
                                existing_parents.append(pid_ov)
                            graph[ch_id] = {**graph[ch_id], "parents": existing_parents}

        included_ids: set[str] = set()
        generation_by_id: dict[str, int] = {}
        queue: deque[tuple[str, int]] = deque((rid, 0) for rid in spec.root_ids)
        excluded = set(spec.exclude_ids)

        while queue:
            cid, gen = queue.popleft()
            if cid in included_ids or cid not in graph or gen > spec.max_depth:
                continue
            if cid in excluded:
                continue
            if (
                gen > 0
                and spec.include_groups
                and graph[cid]["group"] not in spec.include_groups
            ):
                continue
            included_ids.add(cid)
            generation_by_id[cid] = gen
            for ch_id in graph[cid]["children"]:
                queue.append((ch_id, gen + 1))

        spouse_ids: set[str] = set()
        if spec.include_spouses or spec.spouses_for:
            spouse_targets = (
                list(included_ids)
                if spec.include_spouses
                else [cid for cid in spec.spouses_for if cid in included_ids]
            )
            for cid in spouse_targets:
                for sid in graph[cid].get("spouses", []):
                    if sid in graph and sid not in included_ids and sid not in excluded:
                        spouse_ids.add(sid)
                        generation_by_id[sid] = generation_by_id[cid]
            included_ids.update(spouse_ids)

        def ordered_children(cid: str) -> list[str]:
            if cid in spouse_ids:
                return []
            kids = [
                c
                for c in graph[cid]["children"]
                if c in included_ids and c not in spouse_ids
            ]
            order_pref = (spec.child_order or {}).get(cid)
            if order_pref:
                rank = {k: i for i, k in enumerate(order_pref)}
                kids.sort(key=lambda x: (rank.get(x, 999), x))
            return kids

        def get_descendants_below(cid: str, seen: set[str] | None = None) -> set[str]:
            if seen is None:
                seen = set()
            for ch_id in ordered_children(cid):
                if ch_id not in seen:
                    seen.add(ch_id)
                    get_descendants_below(ch_id, seen)
            return seen

        tree_nodes: dict[str, dict[str, Any]] = {}
        for cid in sorted(included_ids):
            base = graph[cid]
            below = get_descendants_below(cid)
            max_weight_below = max(
                (graph[did]["weight"] for did in below),
                default=0,
            )
            tree_nodes[cid] = {
                **base,
                "children": ordered_children(cid),
                "generation": generation_by_id[cid],
                "ancestorsCount": 0,
                "maxWeightAbove": 0,
                "descendantsCount": len(below),
                "maxWeightBelow": max_weight_below,
            }

        by_weight = {
            str(w): sum(1 for n in tree_nodes.values() if n["weight"] == w)
            for w in range(1, 6)
        }

        return {
            "id": spec.id,
            "title": spec.title,
            "titleEn": spec.title_en,
            "subtitle": spec.subtitle,
            "subtitleEn": spec.subtitle_en,
            "direction": "descendants-down",
            "showSpouses": bool(spec.include_spouses or spec.spouses_for),
            "rootPair": {
                "ids": spec.root_ids,
                "label": spec.root_label,
                "labelEn": spec.root_label_en,
                "parentIds": [],
                "relation": spec.relation,
            },
            "defaultMinWeight": spec.default_min_weight,
            "stats": {
                "totalCharacters": len(included_ids),
                "maxGeneration": max(generation_by_id.values(), default=0),
                "byWeight": by_weight,
            },
            "source": SOURCE_META,
            "nodes": tree_nodes,
        }

    ancestry_ids: set[str] = set()
    generation_by_id = {}
    queue = deque((rid, 0) for rid in spec.root_ids)

    while queue:
        cid, gen = queue.popleft()
        if cid in ancestry_ids or cid not in graph:
            continue
        ancestry_ids.add(cid)
        generation_by_id[cid] = gen
        for par_id in graph[cid]["parents"]:
            queue.append((par_id, gen + 1))

    def get_ancestors_above(cid: str, seen: set[str] | None = None) -> set[str]:
        if seen is None:
            seen = set()
        char = graph.get(cid)
        if not char:
            return seen
        for par_id in char["parents"]:
            if par_id not in seen and par_id in graph:
                seen.add(par_id)
                get_ancestors_above(par_id, seen)
        return seen

    ancestry_nodes: dict[str, dict[str, Any]] = {}
    for cid in sorted(ancestry_ids):
        base = graph[cid]
        above = get_ancestors_above(cid)
        max_weight_above = max(
            (graph[aid]["weight"] for aid in above),
            default=0,
        )
        ancestry_nodes[cid] = {
            **base,
            "generation": generation_by_id[cid],
            "ancestorsCount": len(above),
            "maxWeightAbove": max_weight_above,
            "descendantsCount": 0,
            "maxWeightBelow": 0,
        }

    by_weight = {
        str(w): sum(1 for n in ancestry_nodes.values() if n["weight"] == w)
        for w in range(1, 6)
    }

    return {
        "id": spec.id,
        "title": spec.title,
        "titleEn": spec.title_en,
        "subtitle": spec.subtitle,
        "subtitleEn": spec.subtitle_en,
        "direction": "ancestors-up",
        "rootPair": {
            "ids": spec.root_ids,
            "label": spec.root_label,
            "labelEn": spec.root_label_en,
            "parentIds": spec.root_parent_ids,
            "relation": spec.relation,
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
    weight_entries: dict[str, dict[str, Any]] = read_json(WEIGHTS_PATH).get(
        "characters", {}
    )
    bios_es_map: dict[str, str] = (
        read_json(BIOS_ES_PATH).get("bios", {}) if BIOS_ES_PATH.exists() else {}
    )
    tags_es_map: dict[str, str] = (
        read_json(TAGS_ES_PATH).get("tags", {}) if TAGS_ES_PATH.exists() else {}
    )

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
        payload = build_ancestry_tree(
            characters_by_id, spec, weight_entries, bios_es_map, tags_es_map
        )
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
