interface HouseSigilProps {
  group: string;
  color: string;
}

export function HouseSigil({ group, color }: HouseSigilProps) {
  switch (group) {
    case "halfelven":
      // 8-point Star of Eärendil
      return (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path
            d="M12 2.2 13.7 9.3 20.8 12 13.7 14.7 12 21.8 10.3 14.7 3.2 12 10.3 9.3Z"
            fill={color}
            fillOpacity="0.22"
            stroke={color}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="1.7" fill={color} />
        </svg>
      );
    case "noldor":
      // Faceted Silmaril / Finwëan diamond
      return (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <polygon
            points="12,2.5 19.5,12 12,21.5 4.5,12"
            fill={color}
            fillOpacity="0.18"
            stroke={color}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="12,6.8 15.6,12 12,17.2 8.4,12"
            fill={color}
            fillOpacity="0.55"
          />
        </svg>
      );
    case "vanyar":
      // Radiant Golden Sun of Valinor
      return (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="4.2"
            fill={color}
            fillOpacity="0.3"
            stroke={color}
            strokeWidth="1.4"
          />
          <path
            d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"
            stroke={color}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case "sindar":
    case "teleri":
      // Silver Crescent & Forest Leaf
      return (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path
            d="M15.8 4.2a7.8 7.8 0 1 0 4 13.6A6.4 6.4 0 0 1 15.8 4.2Z"
            fill={color}
            fillOpacity="0.24"
            stroke={color}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="16.5" cy="9.5" r="1.4" fill={color} />
        </svg>
      );
    case "maia":
      // Angelic Halo & Flame of Anor
      return (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="7.8"
            fill="none"
            stroke={color}
            strokeWidth="1.2"
            strokeDasharray="2.5 2"
          />
          <path
            d="M12 5.2c2.2 3.2 3.8 5 3.8 7.5a3.8 3.8 0 1 1-7.6 0c0-2.5 1.6-4.3 3.8-7.5Z"
            fill={color}
            fillOpacity="0.35"
            stroke={color}
            strokeWidth="1.3"
          />
        </svg>
      );
    default:
      // Edain (House of Bëor, Hador, Haladin) — Heraldic Shield
      return (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path
            d="M12 3 19 5.8v5.5c0 4.6-3 7.9-7 9.7-4-1.8-7-5.1-7-9.7V5.8L12 3Z"
            fill={color}
            fillOpacity="0.2"
            stroke={color}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M12 7v9.5M8.5 10.5h7"
            stroke={color}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
