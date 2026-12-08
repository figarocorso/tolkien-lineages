import { X, ExternalLink } from "lucide-react";
import { UI, type Lang } from "../i18n";
import type { AncestryTreeData } from "../types";

interface AttributionModalProps {
  open: boolean;
  source: AncestryTreeData["source"];
  lang: Lang;
  onClose: () => void;
}

export function AttributionModal({
  open,
  source,
  lang,
  onClose,
}: AttributionModalProps) {
  if (!open) return null;
  const t = UI[lang];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label={t.modalAria}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>{t.modalTitle}</h3>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label={t.drawerClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p>
            <strong>Tolkien Lineages</strong> {t.modalIntro}
          </p>

          <h4>{t.modalWeightsHeading}</h4>
          <p>
            {t.modalWeightsBody1} <strong>{t.modalWeightsStrong}</strong>{" "}
            {t.modalWeightsBody2} <em>{t.modalWeightsEm}</em>
            {t.modalWeightsBody3} <code>{t.modalWeightsCode}</code>{" "}
            {t.modalWeightsBody4}
          </p>

          <h4>{t.modalSourcesHeading}</h4>
          <p>
            {t.modalSourcesBody1}{" "}
            <a href={source.repo} target="_blank" rel="noreferrer">
              {source.name} <ExternalLink size={12} />
            </a>{" "}
            {t.modalSourcesLicense}{" "}
            <a href={source.licenseUrl} target="_blank" rel="noreferrer">
              {source.license} <ExternalLink size={12} />
            </a>
            . {t.modalSourcesLinks}{" "}
            <a
              href="https://lotr.fandom.com/wiki/Main_Page"
              target="_blank"
              rel="noreferrer"
            >
              LotR Fandom Wiki
            </a>{" "}
            {t.modalSourcesAnd}{" "}
            <a
              href="https://tolkiengateway.net/"
              target="_blank"
              rel="noreferrer"
            >
              Tolkien Gateway
            </a>
            .
          </p>
          <p className="modal-footnote">{t.modalFootnote}</p>
        </div>
      </div>
    </div>
  );
}
