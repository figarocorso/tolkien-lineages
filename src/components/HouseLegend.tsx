import type { ReactNode } from "react";
import { HOUSE_LEGEND_ITEMS } from "../utils/houseTheme";

interface HouseLegendFooterProps {
  actions?: ReactNode;
}

export function HouseLegendFooter({ actions }: HouseLegendFooterProps) {
  return (
    <footer className="bottom-strip">
      <div className="house-legend" aria-label="Leyenda de linajes">
        {HOUSE_LEGEND_ITEMS.map((item) => (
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
