import { UI, type Lang } from "../i18n";

interface LanguageSwitchProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  compact?: boolean;
}

function FlagEs() {
  return (
    <svg
      className="lang-flag"
      viewBox="0 0 18 12"
      width="16"
      height="11"
      aria-hidden="true"
    >
      <rect width="18" height="12" rx="1.5" fill="#C60B1E" />
      <rect y="3" width="18" height="6" fill="#FFC400" />
      <rect x="4" y="4.5" width="2.2" height="3" rx="0.5" fill="#AD1519" />
    </svg>
  );
}

function FlagEn() {
  return (
    <svg
      className="lang-flag"
      viewBox="0 0 18 12"
      width="16"
      height="11"
      aria-hidden="true"
    >
      <clipPath id="uk-clip">
        <rect width="18" height="12" rx="1.5" />
      </clipPath>
      <g clipPath="url(#uk-clip)">
        <rect width="18" height="12" fill="#012169" />
        <path d="M0 0L18 12M18 0L0 12" stroke="#FFF" strokeWidth="2.4" />
        <path d="M0 0L18 12M18 0L0 12" stroke="#C8102E" strokeWidth="1.2" />
        <path d="M9 0V12M0 6H18" stroke="#FFF" strokeWidth="3.6" />
        <path d="M9 0V12M0 6H18" stroke="#C8102E" strokeWidth="2" />
      </g>
    </svg>
  );
}

export function LanguageSwitch({
  lang,
  onChangeLang,
  compact = false,
}: LanguageSwitchProps) {
  const t = UI[lang];

  if (compact) {
    const nextLang: Lang = lang === "es" ? "en" : "es";
    return (
      <button
        type="button"
        className="lang-mobile-btn"
        onClick={() => onChangeLang(nextLang)}
        aria-label={t.switchLangAria}
        title={t.switchLangAria}
      >
        {lang === "es" ? <FlagEs /> : <FlagEn />}
        <span>{lang.toUpperCase()}</span>
      </button>
    );
  }

  return (
    <div
      className="lang-segmented"
      role="group"
      aria-label={t.switchLangAria}
    >
      <button
        type="button"
        className={`lang-btn ${lang === "es" ? "active" : ""}`}
        onClick={() => onChangeLang("es")}
        aria-pressed={lang === "es"}
      >
        <FlagEs />
        <span>ES</span>
      </button>
      <button
        type="button"
        className={`lang-btn ${lang === "en" ? "active" : ""}`}
        onClick={() => onChangeLang("en")}
        aria-pressed={lang === "en"}
      >
        <FlagEn />
        <span>EN</span>
      </button>
    </div>
  );
}
