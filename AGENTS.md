# AGENTS.md

## Project Overview

**`areion-lineages`** is a dynamic, modern web application that displays curated parts of the genealogy of *The Lord of the Rings* (Middle-earth) in an approachable, visual way.

## Core Design Philosophy

- **Regular-human friendly, not nerdy-human exhaustive:** Family trees should be curated, clear, and easy to understand for everyday fans (including people who mainly know the movies or main books). Avoid overwhelming users with hyper-precise, academic *Silmarillion* minutiae unless explicitly requested as an optional detail.
- **Dynamic & modern UI:** Prioritize clean visual design, smooth interactivity, and readability over dense encyclopedic tables.

## Local Context & Session Continuity

- **Untracked context folder:** `local-notes/` is listed in `.gitignore` and must **never** be committed to Git.
- **Start of every session:** Check `local-notes/` (starting with `local-notes/vision.md`) to read the user's original intent, design decisions, and open questions from previous sessions.
- **End of / during sessions:** Update `local-notes/` whenever new product decisions, scope changes, or iteration notes are agreed upon so future sessions stay aligned.

## Repository Rules

- This is a **public** repository (`figarocorso/areion-lineages`).
- Never commit anything inside `local-notes/` or any secrets/local environment files.
- Keep commits clean, focused, and descriptive.
