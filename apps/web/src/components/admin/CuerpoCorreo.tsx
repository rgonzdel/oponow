import { useMemo, useRef, useState } from "react";

const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Cuerpo de un correo ajeno: contenido NO fiable. Va en un iframe sin
 * scripts ni formularios, con una CSP propia. Las imágenes externas no se
 * cargan hasta que se piden: suelen usarse para saber si has abierto el correo.
 */
export function CuerpoCorreo({ html, texto }: { html: string | null; texto: string }) {
  const [externas, setExternas] = useState(false);
  const [alto, setAlto] = useState(160);
  const marco = useRef<HTMLIFrameElement>(null);
  const hayExternas = useMemo(
    () => !!html && /(?:src|background)\s*=\s*["']?\s*(?:https?:)?\/\/|url\(\s*["']?\s*(?:https?:)?\/\//i.test(html),
    [html],
  );

  const documento = useMemo(() => {
    const cuerpo =
      html ??
      `<pre style="white-space:pre-wrap;word-break:break-word;font:inherit;margin:0">${escapar(texto).replace(
        /https?:\/\/(?:(?!&quot;|&lt;|&gt;)\S)+/g,
        (u) => `<a href="${u}">${u}</a>`,
      )}</pre>`;
    const img = externas ? "data: https: http:" : "data:";
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src ${img}; form-action 'none'"><meta name="referrer" content="no-referrer"><base target="_blank"><style>html{color-scheme:light}body{margin:0;padding:20px;background:#fff;color:#1f2030;font:15px/1.6 Inter,system-ui,sans-serif;overflow-wrap:break-word}img{max-width:100%;height:auto}blockquote{margin:0 0 0 8px;padding-left:12px;border-left:2px solid #ccc;color:#555}</style></head><body>${cuerpo}</body></html>`;
  }, [html, texto, externas]);

  const medir = () => {
    const f = marco.current;
    const d = f?.contentDocument;
    if (!f || !d?.body) return;
    f.style.height = "0px"; // si no, nunca bajaría de la altura anterior
    const h = Math.min(20_000, Math.max(80, d.documentElement.scrollHeight));
    f.style.height = `${h}px`;
    setAlto(h);
  };

  return (
    <div>
      {hayExternas && !externas && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-ink-divider px-3 py-2 text-xs text-neutral-400">
          Las imágenes externas están bloqueadas para que no sepan que has abierto el correo.
          <button type="button" onClick={() => setExternas(true)} className="font-medium text-accent hover:underline">
            Mostrar imágenes
          </button>
        </div>
      )}
      {/* allow-same-origin solo sirve para medir la altura: sin allow-scripts nada puede ejecutarse. */}
      <iframe
        ref={marco}
        title="Contenido del correo"
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
        srcDoc={documento}
        onLoad={() => {
          medir();
          // Las imágenes cambian la altura al terminar de cargar.
          marco.current?.contentDocument?.querySelectorAll("img").forEach((i) => i.addEventListener("load", medir));
        }}
        style={{ height: alto }}
        className="block w-full rounded-lg border-0 bg-white"
      />
    </div>
  );
}
