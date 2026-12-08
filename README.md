# Tolkien Lineages

A dynamic, modern, and human-friendly interactive genealogy explorer for Middle-earth.

**Live demo:** https://figarocorso.github.io/tolkien-lineages/

## Current Scope

- **Ascendencia de Elros y Elrond:** Bottom-up ancestry tree going back into antiquity through both paternal and maternal lines (50 ancestors across 10 generations), with curated character weights (`1–5`) that automatically prune minor/deep-lore branches into expandable `+N` pills.
- **At-a-glance layout:** Contour-packed couples with rounded orthogonal lines, persistent click-highlight for ancestors & descendants, character detail drawer, and direct links to LotR Fandom Wiki and Tolkien Gateway.

## Local Usage

Requires **Python 3.11+ (`uv`)** and **Node.js 20+**.

```bash
# Serve the compiled static site locally (http://127.0.0.1:8000)
./tolkien-lineages serve

# Reprocess data/raw + data/weights.json -> public/data/
./tolkien-lineages data

# Reprocess data and build static bundle into dist/
./tolkien-lineages build

# Run Python data tests + Vitest layout tests
./tolkien-lineages test

# Vite dev server with hot reload
./tolkien-lineages dev
```

## Data Attribution & License

- Genealogy base data (`data/raw/tolkien-legendarium/` and derived processed data) is adapted from **[Peoples of Middle-earth (thelegendarium.app)](https://github.com/ajbates93/tolkien-legendarium)** and its contributors, licensed under **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)**. Adapted genealogy data in this repository is likewise shared under CC BY-SA 4.0.
- External character links point to [LotR Fandom Wiki](https://lotr.fandom.com/wiki/Main_Page) and [Tolkien Gateway](https://tolkiengateway.net/).
- Unofficial fan project — not affiliated with or endorsed by the Tolkien Estate or Middle-earth Enterprises.
