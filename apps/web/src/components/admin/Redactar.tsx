import { useEffect, useRef, useState, type ReactNode } from "react";
import DOMPurify from "dompurify";
import { buttonClass } from "../button";
import { ApiError } from "../../lib/api-client";
import { borrarDefinitivo, guardarBorrador, previsualizar, type AdjuntoFicha, type Persona, type Redaccion, type Referencia } from "../../lib/mail-client";
import { CuerpoCorreo } from "./CuerpoCorreo";

export interface Inicio {
  titulo: string;
  para?: string;
  cc?: string;
  cco?: string;
  asunto?: string;
  /** HTML editable de partida (borradores). */
  html?: string;
  /** Mensaje citado: se ve aparte y se añade debajo al enviar. */
  cita?: string;
  adjuntos?: AdjuntoFicha[];
  /** De dónde salen esos adjuntos: el mensaje reenviado o el propio borrador. */
  origenAdjuntos?: Referencia;
  borrador?: Referencia;
  respuestaA?: Referencia;
  reenvio?: boolean;
}
export type Envio = Redaccion & { borradorCarpeta?: string; borradorUid?: number };

const MAX_ARCHIVO = 3 * 1024 * 1024; // por el límite del cuerpo de una petición en Vercel
const FIRMA = "oponow.mail.firma";
const CAMPO = "min-w-0 flex-1 bg-transparent py-2 text-sm text-ink-text outline-none placeholder-neutral-600";

export const tamano = (n: number) =>
  n < 1024 ? `${n} B` : n < 1_048_576 ? `${Math.round(n / 1024)} KB` : `${(n / 1_048_576).toFixed(1).replace(".", ",")} MB`;
const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const limpiar = (html: string) =>
  DOMPurify.sanitize(html, { FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"], ADD_ATTR: ["target"] });
const leerFirma = () => {
  try {
    return localStorage.getItem(FIRMA) ?? "";
  } catch {
    return "";
  }
};
const base64 = (f: File) =>
  new Promise<string>((ok, mal) => {
    const l = new FileReader();
    l.onload = () => ok(String(l.result).split(",")[1] ?? "");
    l.onerror = () => mal(l.error);
    l.readAsDataURL(f);
  });

const HERRAMIENTAS: { orden: string; texto: string; titulo: string; clase?: string }[] = [
  { orden: "bold", texto: "N", titulo: "Negrita", clase: "font-bold" },
  { orden: "italic", texto: "K", titulo: "Cursiva", clase: "italic" },
  { orden: "underline", texto: "S", titulo: "Subrayado", clase: "underline" },
  { orden: "strikeThrough", texto: "ab", titulo: "Tachado", clase: "line-through" },
  { orden: "insertUnorderedList", texto: "• Lista", titulo: "Lista con viñetas" },
  { orden: "insertOrderedList", texto: "1. Lista", titulo: "Lista numerada" },
  { orden: "createLink", texto: "Enlace", titulo: "Insertar enlace" },
  { orden: "removeFormat", texto: "Quitar formato", titulo: "Quitar formato" },
];

export function Redactar({ inicio, contactos, onCerrar, onEnviar, onBorradores }: {
  inicio: Inicio;
  contactos: Persona[];
  onCerrar: () => void;
  /** El envío lo hace el módulo, para poder deshacerlo unos segundos. */
  onEnviar: (envio: Envio, reabrir: Inicio) => void;
  onBorradores: () => void;
}) {
  const [para, setPara] = useState(inicio.para ?? "");
  const [cc, setCc] = useState(inicio.cc ?? "");
  const [cco, setCco] = useState(inicio.cco ?? "");
  const [conCc, setConCc] = useState(!!(inicio.cc || inicio.cco));
  const [asunto, setAsunto] = useState(inicio.asunto ?? "");
  const [adjuntos, setAdjuntos] = useState<AdjuntoFicha[]>(inicio.adjuntos ?? []);
  const [verCita, setVerCita] = useState(false);
  const [estado, setEstado] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [cambios, setCambios] = useState(0);
  const [editandoFirma, setEditandoFirma] = useState(false);
  const [firma, setFirma] = useState(leerFirma);
  const [enlace, setEnlace] = useState<string | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const editor = useRef<HTMLDivElement>(null);
  const seleccion = useRef<Range | null>(null);
  const borrador = useRef(inicio.borrador);
  const origen = useRef(inicio.origenAdjuntos);
  // Los guardados van en fila: cada uno sustituye al borrador anterior.
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const cerrado = useRef(false);

  useEffect(() => {
    if (!editor.current) return;
    const f = leerFirma();
    editor.current.innerHTML =
      inicio.html !== undefined ? limpiar(inicio.html) : f ? `<br><br><div>-- <br>${escapar(f).replace(/\n/g, "<br>")}</div>` : "";
    if (inicio.para) editor.current.focus();
  }, [inicio]);

  const redaccion = (lista = adjuntos): Redaccion => {
    const cita = inicio.cita ? limpiar(inicio.cita) : "";
    return {
      para,
      cc,
      cco,
      asunto,
      // Aquí va solo el contenido: el formato de Oponow lo pone el servidor.
      html: limpiar(editor.current?.innerHTML ?? ""),
      texto: editor.current?.innerText ?? "",
      cita: cita || undefined,
      textoCita: cita ? (new DOMParser().parseFromString(cita, "text/html").body.textContent ?? "") : undefined,
      adjuntosDe: origen.current && lista.length ? { ...origen.current, indices: lista.map((a) => a.i) } : undefined,
      respuestaA: inicio.respuestaA,
      reenvio: inicio.reenvio,
    };
  };
  const ultima = useRef(redaccion);
  ultima.current = redaccion;

  /** Guarda el borrador. Los archivos nuevos se suben y pasan a formar parte de él. */
  const guardar = (nuevos?: Redaccion["adjuntos"], lista?: AdjuntoFicha[]) => {
    const tarea = cola.current
      .catch(() => {})
      .then(async () => {
        if (cerrado.current) return;
        setEstado("Guardando…");
        try {
          const r = await guardarBorrador({ ...ultima.current(lista), adjuntos: nuevos, borradorUid: borrador.current?.uid });
          borrador.current = { carpeta: r.carpeta, uid: r.uid };
          origen.current = borrador.current;
          setAdjuntos(r.adjuntos);
          setEstado("Borrador guardado");
          onBorradores();
        } catch (e) {
          setEstado("Borrador sin guardar");
          throw e;
        }
      });
    cola.current = tarea;
    return tarea;
  };
  const guardarRef = useRef(guardar);
  guardarRef.current = guardar;

  useEffect(() => {
    if (!cambios) return;
    const t = setTimeout(() => void guardarRef.current().catch(() => {}), 3_000);
    return () => clearTimeout(t);
  }, [cambios]);
  const cambio = () => {
    setCambios((n) => n + 1);
    setError("");
  };

  const conBloqueo = async (tarea: () => Promise<unknown>, fallo: string) => {
    setOcupado(true);
    setError("");
    try {
      await tarea();
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : fallo);
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const adjuntar = (archivos: File[]) => {
    const grande = archivos.find((f) => f.size > MAX_ARCHIVO);
    if (grande) return setError(`${grande.name} pesa ${tamano(grande.size)}: el máximo por archivo es 3 MB.`);
    // De uno en uno, para no pasar del límite de cada petición. Se espera a
    // que React aplique la lista nueva antes de subir el siguiente.
    void conBloqueo(async () => {
      for (const f of archivos) {
        await guardar([{ nombre: f.name, tipo: f.type || "application/octet-stream", datos: await base64(f) }]);
        await new Promise((r) => setTimeout(r, 30));
      }
    }, "No se ha podido adjuntar el archivo");
  };
  const quitar = (i: number) => {
    const lista = adjuntos.filter((a) => a.i !== i);
    void conBloqueo(() => guardar(undefined, lista), "No se ha podido quitar el adjunto");
  };

  const enviar = async () => {
    if (ocupado) return;
    if (![para, cc, cco].some((v) => v.trim())) return setError("Añade al menos un destinatario.");
    if (!asunto.trim() && !window.confirm("¿Enviar el correo sin asunto?")) return;
    // El borrador es la red de seguridad si se cierra la pestaña antes de que salga.
    if (!(await conBloqueo(() => guardar(), "No se ha podido preparar el envío"))) return;
    await new Promise((r) => setTimeout(r, 30));
    cerrado.current = true;
    onEnviar(
      { ...ultima.current(), borradorCarpeta: borrador.current?.carpeta, borradorUid: borrador.current?.uid },
      { ...inicio, para, cc, cco, asunto, html: editor.current?.innerHTML, adjuntos, origenAdjuntos: origen.current, borrador: borrador.current },
    );
  };
  const cerrar = async () => {
    if (cambios && !(await conBloqueo(() => guardar(), "")) && !window.confirm("No se ha podido guardar el borrador. ¿Cerrar y perder el texto?")) return;
    cerrado.current = true;
    onCerrar();
  };
  const descartar = async () => {
    if (!window.confirm("¿Descartar este borrador?")) return;
    setOcupado(true);
    await cola.current.catch(() => {});
    cerrado.current = true;
    if (borrador.current) await borrarDefinitivo(borrador.current.carpeta, [borrador.current.uid]).catch(() => {});
    onBorradores();
    onCerrar();
  };

  const verVista = () =>
    void conBloqueo(async () => setVista((await previsualizar(ultima.current())).html), "No se ha podido preparar la vista previa");

  const formato = (orden: string) => {
    editor.current?.focus();
    if (orden === "createLink") {
      const s = window.getSelection();
      seleccion.current = s?.rangeCount ? s.getRangeAt(0).cloneRange() : null;
      return setEnlace("https://");
    }
    document.execCommand(orden);
    cambio();
  };
  const ponerEnlace = () => {
    const url = (enlace ?? "").trim();
    if (!/^(https?:\/\/|mailto:)[^\s"<>]+$/i.test(url)) return setError("Escribe una dirección completa, con https://");
    setEnlace(null);
    editor.current?.focus();
    const s = window.getSelection();
    if (seleccion.current && s) {
      s.removeAllRanges();
      s.addRange(seleccion.current);
    }
    // Sin texto seleccionado se escribe la propia dirección como enlace.
    if (!s || s.isCollapsed) document.execCommand("insertHTML", false, `<a href="${escapar(url)}">${escapar(url)}</a>&nbsp;`);
    else document.execCommand("createLink", false, url);
    cambio();
  };

  const fila = (etiqueta: string, valor: string, poner: (v: string) => void, extra?: ReactNode) => (
    <div className="flex items-center gap-2 border-b border-ink-divider px-4">
      <span aria-hidden className="w-12 flex-none text-xs text-neutral-500">{etiqueta}</span>
      <input
        value={valor}
        onChange={(e) => {
          poner(e.target.value);
          cambio();
        }}
        list={etiqueta === "Asunto" ? undefined : "mail-contactos"}
        autoComplete="off"
        aria-label={etiqueta}
        className={CAMPO}
      />
      {extra}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-label={inicio.titulo}
      className="fixed inset-0 z-40 flex flex-col border border-ink-divider bg-ink-surface shadow-2xl sm:inset-auto sm:bottom-0 sm:right-6 sm:max-h-[90vh] sm:w-[600px] sm:rounded-t-lg"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          void enviar();
        }
      }}
    >
      {vista !== null && (
        <div role="dialog" aria-modal aria-label="Vista previa" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setVista(null)}>
          <div className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-ink-divider bg-ink-surface" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3">
              <p className="text-sm font-medium text-ink-text">Así lo recibirán</p>
              <button type="button" autoFocus onClick={() => setVista(null)} className={buttonClass("ghost")}>Cerrar</button>
            </div>
            <div className="overflow-y-auto"><CuerpoCorreo html={vista} texto="" /></div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 bg-ink px-4 py-2.5 sm:rounded-t-lg">
        <p className="truncate text-sm font-medium text-ink-text">{inicio.titulo}</p>
        <div className="flex flex-none items-center gap-3">
          <span role="status" className="text-xs text-neutral-500">{estado}</span>
          <button type="button" onClick={cerrar} disabled={ocupado} aria-label="Guardar y cerrar" title="Guardar y cerrar" className="px-1 text-lg leading-none text-neutral-400 hover:text-ink-text">
            ×
          </button>
        </div>
      </div>
      <datalist id="mail-contactos">
        {contactos.map((c) => (
          <option key={c.email} value={c.nombre ? `"${c.nombre.replace(/"/g, "")}" <${c.email}>` : c.email} />
        ))}
      </datalist>
      {fila("Para", para, setPara, !conCc && (
        <button type="button" onClick={() => setConCc(true)} className="whitespace-nowrap text-xs text-neutral-400 hover:text-ink-text">CC y CCO</button>
      ))}
      {conCc && fila("CC", cc, setCc)}
      {conCc && fila("CCO", cco, setCco)}
      {fila("Asunto", asunto, setAsunto)}

      <div
        className="min-h-0 flex-1 overflow-y-auto"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          adjuntar([...e.dataTransfer.files]);
        }}
      >
        <div
          ref={editor}
          contentEditable
          role="textbox"
          aria-multiline
          aria-label="Mensaje"
          onInput={cambio}
          onPaste={(e) => {
            const html = e.clipboardData.getData("text/html");
            if (html) {
              e.preventDefault();
              document.execCommand("insertHTML", false, limpiar(html));
              cambio();
            } else if (e.clipboardData.files.length) {
              e.preventDefault();
              adjuntar([...e.clipboardData.files]);
            }
          }}
          className="min-h-[220px] bg-white px-4 py-3 text-sm leading-relaxed text-[#1f2030] outline-none [&_a]:text-accent-700 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6"
        />
        {inicio.cita && (
          <div className="border-t border-ink-divider px-4 py-2">
            <button type="button" onClick={() => setVerCita((v) => !v)} className="text-xs text-neutral-400 hover:text-ink-text">
              {verCita ? "Ocultar" : "Ver"} el mensaje citado
            </button>
            {verCita && <div className="mt-2"><CuerpoCorreo html={limpiar(inicio.cita)} texto="" /></div>}
          </div>
        )}
        {adjuntos.length > 0 && (
          <ul className="flex flex-wrap gap-2 border-t border-ink-divider px-4 py-3">
            {adjuntos.map((a) => (
              <li key={a.i} className="flex items-center gap-2 rounded-md border border-ink-divider px-2.5 py-1 text-xs text-neutral-300">
                <span className="max-w-[200px] truncate">{a.nombre}</span>
                <span className="text-neutral-500">{tamano(a.tam)}</span>
                <button type="button" disabled={ocupado} onClick={() => quitar(a.i)} aria-label={`Quitar ${a.nombre}`} className="text-neutral-400 hover:text-red-300">×</button>
              </li>
            ))}
          </ul>
        )}
        {editandoFirma && (
          <div className="border-t border-ink-divider px-4 py-3">
            <textarea aria-label="Firma" rows={3} value={firma} onChange={(e) => setFirma(e.target.value)} placeholder="Firma para los correos nuevos" className="w-full rounded-md border border-ink-divider bg-ink px-3 py-2 text-sm text-ink-text outline-none focus:border-accent" />
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.setItem(FIRMA, firma);
                } catch {
                  setError("Este navegador no deja guardar la firma");
                }
                setEditandoFirma(false);
              }}
              className={buttonClass("secondary", "mt-2")}
            >
              Guardar firma
            </button>
          </div>
        )}
      </div>

      {error && <p role="alert" className="border-t border-ink-divider px-4 py-2 text-xs text-red-400">{error}</p>}
      <div className="border-t border-ink-divider px-3 py-2">
        {enlace !== null ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ponerEnlace();
            }}
            className="flex gap-2 pb-2"
          >
            <input autoFocus value={enlace} onChange={(e) => setEnlace(e.target.value)} aria-label="Dirección del enlace" className="min-w-0 flex-1 rounded-md border border-ink-divider bg-ink px-2 py-1 text-sm text-ink-text outline-none focus:border-accent" />
            <button type="submit" className={buttonClass("secondary")}>Poner</button>
            <button type="button" onClick={() => setEnlace(null)} className={buttonClass("ghost")}>Cancelar</button>
          </form>
        ) : (
          <div className="flex flex-wrap gap-0.5 pb-2">
            {HERRAMIENTAS.map((h) => (
              // onMouseDown: así el editor no pierde la selección.
              <button key={h.orden} type="button" title={h.titulo} aria-label={h.titulo} onMouseDown={(e) => e.preventDefault()} onClick={() => formato(h.orden)} className={`rounded px-2 py-1 text-xs text-neutral-300 hover:bg-white/5 ${h.clase ?? ""}`}>
                {h.texto}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={enviar} disabled={ocupado} title="Ctrl+Intro" className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-ink transition-colors hover:bg-accent-400 disabled:opacity-45">
            {ocupado ? "Un momento…" : "Enviar"}
          </button>
          <label className={buttonClass("secondary", "cursor-pointer")}>
            Adjuntar
            <input
              type="file"
              multiple
              className="sr-only"
              disabled={ocupado}
              onChange={(e) => {
                const f = [...(e.target.files ?? [])];
                e.target.value = "";
                if (f.length) adjuntar(f);
              }}
            />
          </label>
          <button type="button" onClick={verVista} disabled={ocupado} className={buttonClass("secondary")}>Vista previa</button>
          <button type="button" onClick={() => setEditandoFirma((v) => !v)} className={buttonClass("ghost")}>Firma</button>
          <button type="button" onClick={descartar} disabled={ocupado} className="ml-auto text-sm text-neutral-400 hover:text-red-300">Descartar</button>
        </div>
      </div>
    </div>
  );
}
