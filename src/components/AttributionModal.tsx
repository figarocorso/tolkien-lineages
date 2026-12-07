import { X, ExternalLink } from "lucide-react";
import type { AncestryTreeData } from "../types";

interface AttributionModalProps {
  open: boolean;
  source: AncestryTreeData["source"];
  onClose: () => void;
}

export function AttributionModal({
  open,
  source,
  onClose,
}: AttributionModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Fuentes y sistema de pesos"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>Sobre Areion Lineages</h3>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p>
            <strong>Areion Lineages</strong> muestra genealogías curadas de la
            Tierra Media pensadas para personas normales: claras, interactivas y
            sin abrumar con ramas secundarias interminables.
          </p>

          <h4>Sistema de pesos y podado de ramas</h4>
          <p>
            Cada personaje tiene un <strong>peso del 1 al 5</strong> según su
            importancia narrativa. En el modo <em>Esencial (3+)</em>, las ramas
            desconocidas o de lore muy profundo se cortan automáticamente en una
            etiqueta <code>+ N ancestros</code> que puedes expandir o contraer
            cuando quieras.
          </p>

          <h4>Fuentes y licencia de datos</h4>
          <p>
            Los datos genealógicos base, fechas y biografías provienen de{" "}
            <a href={source.repo} target="_blank" rel="noreferrer">
              {source.name} <ExternalLink size={12} />
            </a>{" "}
            bajo licencia{" "}
            <a href={source.licenseUrl} target="_blank" rel="noreferrer">
              {source.license} <ExternalLink size={12} />
            </a>
            . Los enlaces externos dirigen a{" "}
            <a
              href="https://lotr.fandom.com/wiki/Main_Page"
              target="_blank"
              rel="noreferrer"
            >
              LotR Fandom Wiki
            </a>{" "}
            y{" "}
            <a
              href="https://tolkiengateway.net/"
              target="_blank"
              rel="noreferrer"
            >
              Tolkien Gateway
            </a>
            .
          </p>
          <p className="modal-footnote">
            Proyecto fan no oficial, no afiliado con Tolkien Estate ni
            Middle-earth Enterprises.
          </p>
        </div>
      </div>
    </div>
  );
}
