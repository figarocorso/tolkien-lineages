import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AncestryTreeData } from "../src/types";
import {
  CARD_W,
  computeAncestryLayout,
  computeRelatedLineage,
} from "../src/utils/treeLayout";

const treeData: AncestryTreeData = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../public/data/elros-elrond-ancestry.json"),
    "utf8"
  )
);

function assertNoOverlaps(cards: ReturnType<typeof computeAncestryLayout>["cards"]) {
  const byDepth = new Map<number, typeof cards>();
  for (const c of cards) {
    const list = byDepth.get(c.depth) || [];
    list.push(c);
    byDepth.set(c.depth, list);
  }
  for (const [depth, row] of byDepth.entries()) {
    row.sort((a, b) => a.x - b.x);
    for (let i = 1; i < row.length; i++) {
      const gap = row[i].x - row[i - 1].x - CARD_W;
      expect(
        gap,
        `Overlap at depth ${depth} between ${row[i - 1].charId} and ${row[i].charId}`
      ).toBeGreaterThanOrEqual(8);
    }
  }
}

function assertStrictlyOrthogonal(
  edges: ReturnType<typeof computeAncestryLayout>["edges"]
) {
  for (const edge of edges) {
    expect(edge.points.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < edge.points.length; i++) {
      const [x1, y1] = edge.points[i - 1];
      const [x2, y2] = edge.points[i];
      const isHorizontal = Math.abs(y1 - y2) < 0.01;
      const isVertical = Math.abs(x1 - x2) < 0.01;
      expect(
        isHorizontal || isVertical,
        `Non-orthogonal segment in edge ${edge.id}: (${x1},${y1}) -> (${x2},${y2})`
      ).toBe(true);
    }
  }
}

describe("computeAncestryLayout", () => {
  for (const mode of ["couples", "branches"] as const) {
    for (const minWeight of [4, 3, 2, 1]) {
      it(`mode=${mode}: produces zero overlaps and strictly orthogonal edges at minWeight=${minWeight}`, () => {
        const layout = computeAncestryLayout(
          treeData,
          minWeight,
          {},
          undefined,
          mode
        );
        expect(layout.cards.length).toBeGreaterThanOrEqual(16);
        assertNoOverlaps(layout.cards);
        assertStrictlyOrthogonal(layout.edges);

        // Verify bottom-up ordering: depth 0 (Elrond & Elros) is at the bottom (largest Y)
        const rootCards = layout.cards.filter((c) => c.depth === 0);
        expect(rootCards.map((c) => c.charId).sort()).toEqual([
          "elrond",
          "elros",
        ]);
        for (const card of layout.cards) {
          if (card.depth > 0) {
            expect(card.y).toBeLessThan(layout.rootCenterY);
          }
        }
      });
    }
  }

  it("expands and collapses pruned branches cleanly without overlaps", () => {
    const base = computeAncestryLayout(treeData, 3, {});
    const expanded = computeAncestryLayout(treeData, 3, {
      "root/elwing/nimloth": true,
      "root/earendil/tuor/huor": true,
    });
    expect(expanded.visibleCount).toBeGreaterThan(base.visibleCount);
    assertNoOverlaps(expanded.cards);
    assertStrictlyOrthogonal(expanded.edges);
  });

  it("computes exact ancestors and descendants for persistent click highlight", () => {
    const rel = computeRelatedLineage("turgon", treeData.nodes);
    expect([...rel.ancestors].sort()).toEqual([
      "anaire",
      "fingolfin",
      "finwe",
      "indis",
    ]);
    expect([...rel.descendants].sort()).toEqual([
      "earendil",
      "elrond",
      "elros",
      "idril",
    ]);
    expect(rel.all.has("luthien")).toBe(false);
    expect(rel.all.has("dior")).toBe(false);
  });
});
