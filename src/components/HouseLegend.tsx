import type { ReactNode } from "react";
import { UI, type Lang } from "../i18n";
import type { CharacterNode } from "../types";
import { getLegendItemsForNodes } from "../utils/houseTheme";

interface HouseLegendFooterProps {
  nodes?: Record<string, CharacterNode>;
  lang: Lang;
  actions?: ReactNode;
}

export function HouseLegendFooter({
  nodes,
  lang,
  actions,
}: HouseLegendFooterProps) {
  const items = getLegendItemsForNodes(nodes, lang);

  return (
    <footer className="bottom-strip">
      <div className="house-legend" aria-label={UI[lang].legendAria}>
        {items.map((item) => (
          <span key={item.group} className="legend-chip">
            <span
              className="legend-dot"
              style={{ backgroundColor: item.accent }}
            />
            {item.label}
          </span>
        ))}
      </div>

      {actions && <div className="bottom-actions">{actions}</div>}
    </footer>
  );
}
