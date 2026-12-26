import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { buttonClass } from "../button";
import { ApiError } from "../../lib/api-client";
import {
  borrarCarpeta,
  borrarDefinitivo,
  crearCarpeta,
  descargar,
  enviarMensaje,
  leerMensaje,
  listarCarpetas,
  listarMensajes,
  marcar,
  mover,
  type Carpeta,
  type MensajeCompleto,
  type MensajeResumen,
  type Pagina,
  type Persona,
  type TipoCarpeta,
} from "../../lib/mail-client";
import { CuerpoCorreo } from "./CuerpoCorreo";
import { Redactar, tamano, type Envio, type Inicio } from "./Redactar";

const NOMBRE: Record<TipoCarpeta, string> = {
  entrada: "Recibidos",
  enviados: "Enviados",
  borradores: "Borradores",
  archivo: "Archivados",
  spam: "Spam",
  papelera: "Papelera",
};
const ORDEN: TipoCarpeta[] = ["entrada", "borradores", "enviados", "archivo", "spam", "papelera"];
const SEGUNDOS_DESHACER = 8;
const FILTROS = [
  { q: "", texto: "Todos" },
  { q: "is:unread", texto: "No leídos" },
  { q: "is:starred", texto: "Destacados" },
];

const nombreCarpeta = (c: Carpeta) => (c.tipo ? NOMBRE[c.tipo] : c.nombre);
const quien = (p?: Persona) => p?.nombre || p?.email || "(desconocido)";
const conNombre = (p: Persona) => (p.nombre ? `"${p.nombre.replace(/"/g, "")}" <${p.email}>` : p.email);
const lista = (ps: Persona[]) => ps.map(conNombre).join(", ");
const fallo = (e: unknown) => (e instanceof ApiError ? e.message : "No se ha podido completar. Inténtalo de nuevo.");
const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fechaCorta = (iso: string) => {
  const d = new Date(iso);
  const hoy = new Date();
  if (d.toDateString() === hoy.toDateString()) return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("es-ES", d.getFullYear() === hoy.getFullYear() ? { day: "numeric", month: "short" } : { day: "2-digit", month: "2-digit", year: "2-digit" });
};
const fechaLarga = (iso: string) => new Date(iso).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Cuerpo citado para responder o reenviar. Las imágenes incrustadas se quitan: pesan demasiado para reenviarlas dentro del texto. */
function citar(m: MensajeCompleto, reenvio: boolean): string {
  const cuerpo = (m.html ?? `<pre style="white-space:pre-wrap;font:inherit">${escapar(m.texto)}</pre>`).replace(/<img\b[^>]*\bsrc\s*=\s*["']?data:[^>]*>/gi, "");
  if (reenvio) {
    return `<div>---------- Mensaje reenviado ----------<br>De: ${escapar(lista(m.de))}<br>Fecha: ${fechaLarga(m.fecha)}<br>Asunto: ${escapar(m.asunto)}<br>Para: ${escapar(lista(m.para))}</div><br>${cuerpo}`;
  }
  return `<div>El ${fechaLarga(m.fecha)}, ${escapar(quien(m.de[0]))} escribió:</div><blockquote style="margin:0 0 0 8px;padding-left:12px;border-left:2px solid #ccc">${cuerpo}</blockquote>`;
}

/** Un borrador de respuesta lleva dentro el mensaje citado, marcado por el servidor. */
function separarCita(html: string): { html: string; cita?: string } {
  const d = new DOMParser().parseFromString(html, "text/html");
  const cita = d.querySelector('div[title="oponow-cita"]');
  if (!cita) return { html };
  cita.remove();
  return { html: d.body.innerHTML, cita: cita.innerHTML };
}

export default function Mail() {
  const qc = useQueryClient();
  const [ruta, setRuta] = useState("INBOX");
  const [pagina, setPagina] = useState(1);
  const [texto, setTexto] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("");
  const [abierto, setAbierto] = useState<number | null>(null);
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  const [redactando, setRedactando] = useState<{ id: number; inicio: Inicio } | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; malo?: boolean; accion?: { texto: string; hacer: () => void } } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carpetas = useQuery({ queryKey: ["mail", "carpetas"], queryFn: listarCarpetas, refetchInterval: 60_000 });
  const cuenta = carpetas.data?.cuenta ?? "info@oponow.com";
  const actual = carpetas.data?.carpetas.find((c) => c.ruta === ruta);
  const q = [busqueda, filtro].filter(Boolean).join(" ");
  const claveLista = ["mail", "lista", ruta, pagina, q];
  const mensajes = useQuery({
    queryKey: claveLista,
    queryFn: () => listarMensajes(ruta, pagina, q),
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  });
  const filas = mensajes.data?.mensajes ?? [];
  const refrescar = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["mail", "carpetas"] });
    void qc.invalidateQueries({ queryKey: ["mail", "lista"] });
  }, [qc]);

  // Autocompletar: las direcciones que ya han pasado por las listas abiertas.
  const contactos = useMemo(() => {
    const vistos = new Map<string, Persona>();
    for (const [, d] of qc.getQueriesData<Pagina>({ queryKey: ["mail", "lista"] })) {
      for (const m of d?.mensajes ?? []) for (const p of [...m.de, ...m.para]) if (p.email && p.email !== cuenta && !/no-?reply/i.test(p.email)) vistos.set(p.email.toLowerCase(), p);
    }
    return [...vistos.values()].slice(0, 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mensajes.data, cuenta, qc]);

  const irA = (r: string) => {
    setRuta(r);
    setPagina(1);
    setAbierto(null);
    setMarcados(new Set());
    setFiltro("");
    setTexto("");
    setBusqueda("");
  };
  useEffect(() => {
    const t = setTimeout(() => {
      setBusqueda(texto.trim());
      setPagina(1);
      setMarcados(new Set());
    }, 450);
    return () => clearTimeout(t);
  }, [texto]);
  useEffect(() => {
    if (!aviso || aviso.malo) return;
    const t = setTimeout(() => setAviso(null), (SEGUNDOS_DESHACER + 1) * 1000);
    return () => clearTimeout(t);
  }, [aviso]);

  const hacer = async (tarea: () => Promise<unknown>) => {
    setOcupado(true);
    try {
      await tarea();
    } catch (e) {
      setAviso({ texto: fallo(e), malo: true });
    } finally {
      setOcupado(false);
      refrescar();
    }
  };
  const enLista = (uids: number[], cambio: Partial<MensajeResumen>) =>
    qc.setQueryData<Pagina>(claveLista, (d) => d && { ...d, mensajes: d.mensajes.map((m) => (uids.includes(m.uid) ? { ...m, ...cambio } : m)) });

  const poner = (uids: number[], marca: "leido" | "destacado", valor: boolean) => {
    enLista(uids, { [marca]: valor });
    return hacer(() => marcar(ruta, uids, marca, valor));
  };
  const llevar = (uids: number[], a: { tipo: TipoCarpeta } | { destino: string }, hecho: string) => {
    const origen = ruta;
    setAbierto(null);
    setMarcados(new Set());
    return hacer(async () => {
      const r = await mover(origen, uids, a);
      setAviso({
        texto: hecho,
        accion: r.uids.length ? { texto: "Deshacer", hacer: () => { setAviso(null); void hacer(() => mover(r.destino, r.uids, { destino: origen })); } } : undefined,
      });
    });
  };
  const eliminar = (uids: number[]) => {
    const n = uids.length === 1 ? "El correo" : `${uids.length} correos`;
    if (actual?.tipo && ["papelera", "spam", "borradores"].includes(actual.tipo)) {
      if (!window.confirm(`¿Eliminar para siempre ${uids.length === 1 ? "este correo" : `${uids.length} correos`}? No se puede deshacer.`)) return;
      setAbierto(null);
      setMarcados(new Set());
      return void hacer(async () => {
        await borrarDefinitivo(ruta, uids);
        setAviso({ texto: uids.length === 1 ? "Correo eliminado" : "Correos eliminados" });
      });
    }
    void llevar(uids, { tipo: "papelera" }, `${n} a la papelera`);
  };

  // ---------- Redactar y enviar ----------
  const siguienteId = useRef(0);
  const abrirRedaccion = (inicio: Inicio) => {
    if (redactando) return setAviso({ texto: "Ya tienes un correo a medias: ciérralo o envíalo antes.", malo: true });
    setRedactando({ id: ++siguienteId.current, inicio });
  };
  const pendiente = useRef<{ reloj: ReturnType<typeof setTimeout>; salir: () => void } | null>(null);
  const programarEnvio = (envio: Envio, reabrir: Inicio) => {
    setRedactando(null);
    pendiente.current?.salir(); // si había otro esperando, sale ya
    const salir = () => {
      if (!pendiente.current || pendiente.current.salir !== salir) return;
      clearTimeout(pendiente.current.reloj);
      pendiente.current = null;
      setAviso({ texto: "Enviando…" });
      enviarMensaje(envio)
        .then((r) => {
          const pegas = [
            r.rechazados.length ? `No lo aceptan: ${r.rechazados.join(", ")}.` : "",
            r.copia ? "" : "No se ha podido guardar la copia en Enviados.",
          ].filter(Boolean);
          setAviso({ texto: ["Correo enviado.", ...pegas].join(" "), malo: pegas.length > 0 });
        })
        .catch((e) => setAviso({ texto: fallo(e), malo: true, accion: { texto: "Abrir de nuevo", hacer: () => { setAviso(null); setRedactando({ id: ++siguienteId.current, inicio: reabrir }); } } }))
        .finally(refrescar);
    };
    pendiente.current = { salir, reloj: setTimeout(salir, SEGUNDOS_DESHACER * 1000) };
    setAviso({
      texto: `Se enviará en ${SEGUNDOS_DESHACER} segundos`,
      accion: {
        texto: "Deshacer",
        hacer: () => {
          if (pendiente.current?.salir !== salir) return;
          clearTimeout(pendiente.current.reloj);
          pendiente.current = null;
          setAviso(null);
          setRedactando({ id: ++siguienteId.current, inicio: reabrir });
        },
      },
    });
  };
  // Al cambiar de pestaña del panel, lo que esté esperando sale sin más.
  useEffect(() => () => pendiente.current?.salir(), []);
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => { if (pendiente.current || redactando) e.preventDefault(); };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [redactando]);

  const responder = (m: MensajeCompleto, todos: boolean) => {
    const mio = (p: Persona) => p.email.toLowerCase() === cuenta.toLowerCase();
    const mandado = m.de.some(mio);
    const para = mandado ? m.para : m.responderA.length ? m.responderA : m.de;
    const cc = todos ? [...(mandado ? [] : m.para), ...m.cc].filter((p) => !mio(p) && !para.some((x) => x.email.toLowerCase() === p.email.toLowerCase())) : [];
    abrirRedaccion({
      titulo: todos ? "Responder a todos" : "Responder",
      para: lista(para),
      cc: lista(cc),
      asunto: /^re:/i.test(m.asunto) ? m.asunto : `Re: ${m.asunto}`,
      cita: citar(m, false),
      respuestaA: { carpeta: ruta, uid: m.uid },
    });
  };
  const reenviar = (m: MensajeCompleto) =>
    abrirRedaccion({
      titulo: "Reenviar",
      asunto: /^(fwd?|rv):/i.test(m.asunto) ? m.asunto : `Fwd: ${m.asunto}`,
      cita: citar(m, true),
      adjuntos: m.adjuntos,
      origenAdjuntos: m.adjuntos.length ? { carpeta: ruta, uid: m.uid } : undefined,
      respuestaA: { carpeta: ruta, uid: m.uid },
      reenvio: true,
    });
  const abrir = (uid: number) => {
    if (actual?.tipo !== "borradores") {
      setAbierto(uid);
      enLista([uid], { leido: true });
      return;
    }
    if (redactando) return abrirRedaccion({ titulo: "" });
    void hacer(async () => {
      const m = await leerMensaje(ruta, uid);
      const ref = { carpeta: ruta, uid };
      abrirRedaccion({
        titulo: "Borrador",
        para: lista(m.para),
        cc: lista(m.cc),
        cco: lista(m.cco),
        asunto: m.asunto,
        ...separarCita(m.html ?? escapar(m.texto).replace(/\n/g, "<br>")),
        adjuntos: m.adjuntos,
        origenAdjuntos: ref,
        borrador: ref,
      });
    });
  };

  // ---------- Atajos ----------
  const atajos = useRef<(e: KeyboardEvent) => void>(() => {});
  atajos.current = (e) => {
    const t = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || redactando || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    const uids = abierto ? [abierto] : [...marcados];
    if (e.key === "c") abrirRedaccion({ titulo: "Mensaje nuevo" });
    else if (e.key === "/") document.getElementById("mail-buscar")?.focus();
    else if (e.key === "u" && abierto) setAbierto(null);
    else if (e.key === "e" && uids.length && actual?.tipo !== "archivo") void llevar(uids, { tipo: "archivo" }, "Archivado");
    else if (e.key === "#" && uids.length) eliminar(uids);
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => atajos.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const ordenadas = [...(carpetas.data?.carpetas ?? [])].sort(
    (a, b) => (a.tipo ? ORDEN.indexOf(a.tipo) : 99) - (b.tipo ? ORDEN.indexOf(b.tipo) : 99) || a.nombre.localeCompare(b.nombre),
  );
  const total = mensajes.data?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / (mensajes.data?.porPagina ?? 30)));
  const uidsMarcados = [...marcados];
  const saliente = actual?.tipo === "enviados" || actual?.tipo === "borradores";

  const acciones = (uids: number[], leido: boolean) => (
    <>
      {actual?.tipo !== "archivo" && !saliente && <Boton onClick={() => void llevar(uids, { tipo: "archivo" }, "Archivado")} disabled={ocupado}>Archivar</Boton>}
      <Boton onClick={() => eliminar(uids)} disabled={ocupado}>{actual?.tipo && ["papelera", "spam", "borradores"].includes(actual.tipo) ? "Eliminar para siempre" : "Eliminar"}</Boton>
      <Boton onClick={() => { void poner(uids, "leido", !leido); setAbierto(null); setMarcados(new Set()); }} disabled={ocupado}>{leido ? "Marcar no leído" : "Marcar leído"}</Boton>
      {!saliente && (actual?.tipo === "spam"
        ? <Boton onClick={() => void llevar(uids, { tipo: "entrada" }, "Movido a Recibidos")} disabled={ocupado}>No es spam</Boton>
        : <Boton onClick={() => void llevar(uids, { tipo: "spam" }, "Marcado como spam")} disabled={ocupado}>Spam</Boton>)}
      <select
        value=""
        disabled={ocupado}
        aria-label="Mover a"
        onChange={(e) => {
          const c = carpetas.data?.carpetas.find((x) => x.ruta === e.target.value);
          if (c) void llevar(uids, { destino: c.ruta }, `Movido a ${nombreCarpeta(c)}`);
        }}
        className="rounded-md border border-ink-divider bg-ink-surface px-2 py-1.5 text-xs text-neutral-300 outline-none focus:border-accent"
      >
        <option value="">Mover a…</option>
        {ordenadas.filter((c) => c.ruta !== ruta && c.tipo !== "borradores").map((c) => <option key={c.ruta} value={c.ruta}>{nombreCarpeta(c)}</option>)}
      </select>
    </>
  );

  if (carpetas.isError && !carpetas.data) {
    return (
      <div className="rounded-lg border border-ink-divider bg-ink-surface p-5">
        <p role="alert" className="text-sm text-red-400">{fallo(carpetas.error)}</p>
        <button type="button" onClick={() => carpetas.refetch()} className={buttonClass("secondary", "mt-3")}>Reintentar</button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[200px_minmax(0,1fr)]">
      <aside className="min-w-0">
        <button type="button" onClick={() => abrirRedaccion({ titulo: "Mensaje nuevo" })} className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accent-400">
          Redactar
        </button>
        <nav aria-label="Carpetas" className="mt-3 flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {carpetas.isLoading && <p className="px-3 py-2 text-sm text-neutral-500">Conectando con el buzón…</p>}
          {ordenadas.map((c) => (
            <button
              key={c.ruta}
              type="button"
              onClick={() => irA(c.ruta)}
              aria-current={c.ruta === ruta ? "page" : undefined}
              className={`flex flex-none items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${c.ruta === ruta ? "bg-accent-900 text-ink-text" : "text-neutral-400 hover:bg-white/5 hover:text-ink-text"}`}
            >
              <span className="truncate">{nombreCarpeta(c)}</span>
              {c.tipo === "borradores" ? c.total > 0 && <span className="text-xs tabular-nums text-neutral-500">{c.total}</span> : c.sinLeer > 0 && <span className="text-xs font-semibold tabular-nums text-accent-300">{c.sinLeer}</span>}
            </button>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => {
            const n = window.prompt("Nombre de la carpeta nueva")?.trim();
            if (n) void hacer(async () => irA((await crearCarpeta(n)).ruta));
          }}
          className="mt-2 hidden px-3 py-1.5 text-xs text-neutral-500 hover:text-ink-text md:block"
        >
          Crear carpeta
        </button>
        <p className="mt-4 hidden truncate px-3 text-xs text-neutral-600 md:block">{cuenta}</p>
      </aside>

      <section className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="mail-buscar"
            type="search"
            value={texto}
            onChange={(e) => { setTexto(e.target.value); setAbierto(null); }}
            placeholder={`Buscar en ${actual ? nombreCarpeta(actual) : "el correo"}…`}
            title="También: from:ana  to:luis  subject:factura  after:2026-12-01  before:2026-12-31  is:unread"
            className="min-w-0 flex-1 rounded-md border border-ink-divider bg-ink-surface px-3 py-2 text-sm text-ink-text placeholder-neutral-600 outline-none focus:border-accent"
          />
          <button type="button" onClick={refrescar} className={buttonClass("secondary")}>{mensajes.isFetching ? "Actualizando…" : "Actualizar"}</button>
        </div>

        {abierto ? (
          <Lectura key={`${ruta}-${abierto}`} carpeta={ruta} uid={abierto} volver={() => setAbierto(null)} acciones={acciones([abierto], true)} onResponder={responder} onReenviar={reenviar} onDestacar={(v) => void poner([abierto], "destacado", v)} onFallo={(e) => setAviso({ texto: fallo(e), malo: true })} onLeido={refrescar} />
        ) : (
          <>
            <div className="mt-3 flex min-h-[38px] flex-wrap items-center gap-2">
              {uidsMarcados.length ? (
                <>
                  <span className="text-xs text-neutral-400">{uidsMarcados.length} {uidsMarcados.length === 1 ? "elegido" : "elegidos"}</span>
                  {acciones(uidsMarcados, uidsMarcados.every((u) => filas.find((m) => m.uid === u)?.leido))}
                </>
              ) : (
                <>
                  {FILTROS.map((f) => (
                    <button key={f.q} type="button" aria-pressed={filtro === f.q} onClick={() => { setFiltro(f.q); setPagina(1); }} className={`rounded-md px-3 py-1.5 text-xs font-medium ${filtro === f.q ? "bg-accent-900 text-ink-text" : "text-neutral-400 hover:text-ink-text"}`}>{f.texto}</button>
                  ))}
                  {actual && (actual.tipo === "papelera" || actual.tipo === "spam") && actual.total > 0 && (
                    <Boton disabled={ocupado} onClick={() => { if (window.confirm(`¿Eliminar para siempre los ${actual.total} correos de ${nombreCarpeta(actual)}?`)) void hacer(() => borrarDefinitivo(ruta, "todo")); }}>Vaciar {nombreCarpeta(actual).toLowerCase()}</Boton>
                  )}
                  {actual && !actual.tipo && <Boton disabled={ocupado} onClick={() => { if (window.confirm(`¿Eliminar la carpeta ${actual.nombre}?`)) void hacer(async () => { await borrarCarpeta(ruta); irA("INBOX"); }); }}>Eliminar carpeta</Boton>}
                </>
              )}
            </div>

            <div className="mt-2 overflow-hidden rounded-lg border border-ink-divider">
              {filas.length > 0 && (
                <label className="flex items-center gap-3 border-b border-ink-divider bg-ink-surface px-4 py-2 text-xs text-neutral-500">
                  <input type="checkbox" className="accent-accent" checked={filas.every((m) => marcados.has(m.uid))} onChange={(e) => setMarcados(e.target.checked ? new Set(filas.map((m) => m.uid)) : new Set())} />
                  Elegir todos los de esta página
                </label>
              )}
              <ul className={mensajes.isPlaceholderData ? "opacity-50" : ""}>
                {filas.map((m) => (
                  <li key={m.uid} className={`flex items-center gap-3 border-b border-ink-divider px-4 last:border-0 hover:bg-ink-surface ${marcados.has(m.uid) ? "bg-accent-900/50" : m.leido ? "" : "bg-white/[0.03]"}`}>
                    <input
                      type="checkbox"
                      aria-label={`Elegir ${m.asunto || "correo sin asunto"}`}
                      className="accent-accent"
                      checked={marcados.has(m.uid)}
                      onChange={() => setMarcados((s) => { const n = new Set(s); if (!n.delete(m.uid)) n.add(m.uid); return n; })}
                    />
                    <Estrella activa={m.destacado} onClick={() => void poner([m.uid], "destacado", !m.destacado)} />
                    <button type="button" onClick={() => abrir(m.uid)} className="flex min-w-0 flex-1 flex-col gap-0.5 py-2.5 text-left text-sm sm:flex-row sm:items-center sm:gap-4">
                      <span className={`truncate sm:w-44 sm:flex-none ${m.leido ? "text-neutral-400" : "font-semibold text-ink-text"}`}>{saliente ? `Para: ${m.para.map(quien).join(", ") || "(sin destinatario)"}` : quien(m.de[0])}</span>
                      <span className={`min-w-0 flex-1 truncate ${m.leido ? "text-neutral-400" : "font-semibold text-ink-text"}`}>
                        {m.respondido && <span className="mr-2 text-xs font-normal text-neutral-500">Respondido</span>}
                        {m.asunto || "(sin asunto)"}
                      </span>
                      {m.adjuntos && <span className="flex-none text-xs text-neutral-500">Adjunto</span>}
                    </button>
                    <time dateTime={m.fecha} className={`flex-none text-xs tabular-nums ${m.leido ? "text-neutral-500" : "font-semibold text-ink-text"}`}>{fechaCorta(m.fecha)}</time>
                  </li>
                ))}
              </ul>
              {mensajes.isLoading && <p className="px-4 py-10 text-center text-sm text-neutral-500">Cargando…</p>}
              {mensajes.isError && <p role="alert" className="px-4 py-10 text-center text-sm text-red-400">{fallo(mensajes.error)}</p>}
              {mensajes.isSuccess && filas.length === 0 && <p className="px-4 py-10 text-center text-sm text-neutral-500">{q ? "Ningún correo coincide con la búsqueda." : "No hay correos en esta carpeta."}</p>}
            </div>
            {total > 0 && (
              <div className="mt-3 flex items-center justify-between text-xs text-neutral-500">
                <span>{total} {total === 1 ? "correo" : "correos"}</span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={pagina <= 1} onClick={() => { setPagina((p) => p - 1); setMarcados(new Set()); }} className={buttonClass("ghost")}>Anterior</button>
                  <span className="tabular-nums">{pagina} / {paginas}</span>
                  <button type="button" disabled={pagina >= paginas} onClick={() => { setPagina((p) => p + 1); setMarcados(new Set()); }} className={buttonClass("ghost")}>Siguiente</button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {redactando && <Redactar key={redactando.id} inicio={redactando.inicio} contactos={contactos} onCerrar={() => setRedactando(null)} onEnviar={programarEnvio} onBorradores={refrescar} />}
      {aviso && (
        <div role={aviso.malo ? "alert" : "status"} className="fixed bottom-6 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-4 rounded-lg border border-ink-divider bg-ink px-4 py-3 text-sm shadow-2xl sm:left-6 sm:translate-x-0">
          <span className={aviso.malo ? "text-red-300" : "text-ink-text"}>{aviso.texto}</span>
          {aviso.accion && <button type="button" onClick={aviso.accion.hacer} className="flex-none font-medium text-accent hover:underline">{aviso.accion.texto}</button>}
          <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso" className="flex-none text-neutral-500 hover:text-ink-text">×</button>
        </div>
      )}
    </div>
  );
}

function Lectura({ carpeta, uid, volver, acciones, onResponder, onReenviar, onDestacar, onFallo, onLeido }: {
  carpeta: string;
  uid: number;
  volver: () => void;
  acciones: ReactNode;
  onResponder: (m: MensajeCompleto, todos: boolean) => void;
  onReenviar: (m: MensajeCompleto) => void;
  onDestacar: (v: boolean) => void;
  onFallo: (e: unknown) => void;
  onLeido: () => void;
}) {
  const qc = useQueryClient();
  const clave = ["mail", "mensaje", carpeta, uid];
  const consulta = useQuery({ queryKey: clave, queryFn: () => leerMensaje(carpeta, uid), staleTime: 5 * 60_000 });
  const m = consulta.data;
  useEffect(() => {
    if (m) onLeido();
    // Solo al abrirlo: el servidor lo marca como leído.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.uid]);
  const varios = m ? m.para.length + m.cc.length > 1 : false;
  const bajar = (indice: number | undefined, nombre: string) => descargar({ carpeta, uid, indice }, nombre).catch(onFallo);

  return (
    <article className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <Boton onClick={volver}>← Volver</Boton>
        {acciones}
      </div>
      <div className="mt-3 rounded-lg border border-ink-divider bg-ink-surface p-5">
        {consulta.isLoading && <p className="text-sm text-neutral-500">Abriendo…</p>}
        {consulta.isError && <p role="alert" className="text-sm text-red-400">{fallo(consulta.error)}</p>}
        {m && (
          <>
            <div className="flex items-start gap-3">
              <h2 className="min-w-0 flex-1 break-words text-lg font-medium text-ink-text">{m.asunto || "(sin asunto)"}</h2>
              <Estrella activa={m.destacado} onClick={() => { qc.setQueryData(clave, { ...m, destacado: !m.destacado }); onDestacar(!m.destacado); }} />
            </div>
            <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 text-sm">
                {/* La dirección siempre a la vista: el nombre lo elige quien escribe. */}
                <p className="break-all text-ink-text"><b className="font-medium">{quien(m.de[0])}</b>{m.de[0]?.nombre && <span className="ml-2 text-xs text-neutral-500">{m.de[0].email}</span>}</p>
                <p className="mt-0.5 break-all text-xs text-neutral-500">Para: {m.para.map((p) => p.email).join(", ") || "—"}</p>
                {m.cc.length > 0 && <p className="mt-0.5 break-all text-xs text-neutral-500">CC: {m.cc.map((p) => p.email).join(", ")}</p>}
                {m.cco.length > 0 && <p className="mt-0.5 break-all text-xs text-neutral-500">CCO: {m.cco.map((p) => p.email).join(", ")}</p>}
              </div>
              <time dateTime={m.fecha} className="text-xs text-neutral-500">{fechaLarga(m.fecha)}</time>
            </div>
            <div className="mt-4"><CuerpoCorreo html={m.html} texto={m.texto} /></div>
            {m.adjuntos.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {m.adjuntos.map((a) => (
                  <li key={a.i}>
                    <button type="button" onClick={() => void bajar(a.i, a.nombre)} className="flex items-center gap-2 rounded-md border border-ink-divider px-3 py-2 text-xs text-neutral-300 hover:border-accent">
                      <span className="max-w-[240px] truncate">{a.nombre}</span>
                      <span className="text-neutral-500">{tamano(a.tam)}</span>
                      <span className="text-accent">Descargar</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => onResponder(m, false)} className={buttonClass("primary")}>Responder</button>
              {varios && <button type="button" onClick={() => onResponder(m, true)} className={buttonClass("secondary")}>Responder a todos</button>}
              <button type="button" onClick={() => onReenviar(m)} className={buttonClass("secondary")}>Reenviar</button>
              <button type="button" onClick={() => void bajar(undefined, `mensaje-${uid}.eml`)} className="ml-auto text-xs text-neutral-500 hover:text-ink-text">Descargar original</button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

function Boton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="rounded-md border border-ink-divider px-3 py-1.5 text-xs text-neutral-300 transition-colors hover:border-accent hover:text-ink-text disabled:opacity-45">
      {children}
    </button>
  );
}

function Estrella({ activa, onClick }: { activa: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={activa} aria-label={activa ? "Quitar destacado" : "Destacar"} className={activa ? "text-amber-300" : "text-neutral-600 hover:text-neutral-300"}>
      <svg viewBox="0 0 24 24" width="17" height="17" fill={activa ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" aria-hidden>
        <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />
      </svg>
    </button>
  );
}
