// Módulo Mail del panel: lee y gestiona por IMAP el buzón del dominio
// (info@oponow.com) y envía por SMTP. Vive aquí, y no en la API de Render,
// porque esta parte ya tiene las credenciales del buzón (SMTP_*) y porque
// Render bloquea el SMTP saliente en su plan gratuito.
//
// Acceso: el navegador manda el mismo token que usa con la API; se comprueba
// contra /auth/me que la cuenta tenga el permiso "correo" (solo admin).
import { createHash, randomUUID } from "node:crypto";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { createTransport } from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer/index.js";
import addressparser from "nodemailer/lib/addressparser/index.js";
import { CABECERA_GIF } from "./_cabecera.js";
import { CID_CABECERA, htmlOponow, textoOponow } from "./_plantilla.js";

const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const POR_PAGINA = 30;
const MAX_DESTINATARIOS = 50;
const MAX_ADJUNTOS = 20 * 1024 * 1024;
const MAX_INCRUSTADO = 3 * 1024 * 1024;

class ErrorMail extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

// ---------- Acceso ----------
const permitidos = new Map(); // huella del token → caducidad

async function comprobarAcceso(cabecera) {
  if (typeof cabecera !== "string" || !cabecera.startsWith("Bearer ")) throw new ErrorMail(401, "Inicia sesión");
  const huella = createHash("sha256").update(cabecera).digest("hex");
  if ((permitidos.get(huella) ?? 0) > Date.now()) return;
  const api = (process.env.VITE_API_URL ?? "").replace(/\/$/, "");
  if (!api) throw new ErrorMail(503, "Falta VITE_API_URL");
  const res = await fetch(`${api}/auth/me`, { headers: { Authorization: cabecera }, signal: AbortSignal.timeout(50_000) }).catch(() => null);
  if (!res) throw new ErrorMail(502, "La API de Oponow no responde. Inténtalo de nuevo.");
  if (res.status === 401) throw new ErrorMail(401, "Sesión caducada");
  if (!res.ok) throw new ErrorMail(502, "No se ha podido comprobar tu sesión");
  const yo = await res.json();
  if (!Array.isArray(yo.permisos) || !yo.permisos.includes("correo")) throw new ErrorMail(403, "Tu rol no tiene acceso al correo");
  if (permitidos.size > 200) permitidos.clear();
  permitidos.set(huella, Date.now() + 60_000);
}

// ---------- Conexión IMAP ----------
let conexion = null; // se reutiliza mientras la función siga viva

async function conectar() {
  if (conexion?.usable) {
    const viva = await Promise.race([
      conexion.noop().then(() => true, () => false),
      new Promise((r) => setTimeout(() => r(false), 2_500)),
    ]);
    if (viva && conexion.usable) return conexion;
    conexion.close();
  }
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  const host = process.env.IMAP_HOST ?? SMTP_HOST?.replace(/^smtp\./, "imap.");
  if (!host || !SMTP_USER || !SMTP_PASS) throw new ErrorMail(503, "El buzón no está configurado en Vercel (SMTP_*)");
  const port = Number(process.env.IMAP_PORT ?? 993);
  const c = new ImapFlow({
    host,
    port,
    secure: port === 993,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    logger: false,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 60_000,
  });
  // Sin este oyente, un corte de red tumbaría el proceso.
  c.on("error", (e) => console.error("mail imap:", e?.message));
  try {
    await c.connect();
  } catch (e) {
    console.error("mail conectar:", e?.message, e?.responseText ?? "");
    throw new ErrorMail(502, e?.authenticationFailed ? "El buzón rechaza el usuario o la contraseña" : "No se ha podido conectar con el buzón");
  }
  conexion = c;
  return c;
}

async function enCarpeta(c, carpeta, fn) {
  const bloqueo = await c.getMailboxLock(texto(carpeta, "carpeta")).catch(() => {
    throw new ErrorMail(404, "No se encuentra esa carpeta");
  });
  try {
    return await fn();
  } finally {
    bloqueo.release();
  }
}

// ---------- Utilidades ----------
function texto(v, campo, max = 500) {
  if (typeof v !== "string" || !v || v.length > max) throw new ErrorMail(400, `Dato no válido: ${campo}`);
  return v;
}
function uidsDe(v) {
  const lista = Array.isArray(v) ? v : [v];
  if (!lista.length || lista.length > 200 || !lista.every((n) => Number.isInteger(n) && n > 0)) throw new ErrorMail(400, "Mensajes no válidos");
  return lista.join(",");
}
const persona = (a) => ({ nombre: a?.name || "", email: a?.address || "" });
const personas = (campo) => (Array.isArray(campo) ? campo : campo ? [campo] : []).flatMap((c) => c.value ?? []).flatMap((a) => a.group ?? [a]).map(persona);

const ESPECIALES = { "\\Inbox": "entrada", "\\Sent": "enviados", "\\Drafts": "borradores", "\\Junk": "spam", "\\Trash": "papelera", "\\Archive": "archivo" };
const NOMBRES = { sent: "enviados", drafts: "borradores", junk: "spam", spam: "spam", trash: "papelera", archive: "archivo" };
function tipoDe(b) {
  if (b.path.toUpperCase() === "INBOX") return "entrada";
  return ESPECIALES[b.specialUse] ?? NOMBRES[b.name.toLowerCase()] ?? null;
}
async function rutaDe(c, tipo, crear) {
  const encontrada = (await c.list()).find((b) => tipoDe(b) === tipo);
  if (encontrada) return encontrada.path;
  if (!crear) throw new ErrorMail(404, `El buzón no tiene carpeta de ${tipo}`);
  const r = await c.mailboxCreate(await rutaNueva(c, crear));
  await c.mailboxSubscribe(r.path).catch(() => {});
  return r.path;
}
/** Hostinger cuelga las carpetas de INBOX ("INBOX.Sent"); se respeta su prefijo. */
async function rutaNueva(c, nombre) {
  const prefijo = c.namespace?.prefix ?? "";
  return `${prefijo}${nombre}`;
}

function tieneAdjuntos(nodo) {
  if (!nodo) return false;
  if (nodo.disposition === "attachment") return true;
  return (nodo.childNodes ?? []).some(tieneAdjuntos);
}

/** Búsqueda al estilo de Gmail: from: to: subject: before: after: is: y texto libre. */
export function interpretarBusqueda(q) {
  const criterio = {};
  const libre = [];
  for (const [, clave, conComillas, suelto, frase, palabra] of String(q).matchAll(/(?:(\w+):(?:"([^"]*)"|(\S+)))|"([^"]*)"|(\S+)/g)) {
    const valor = conComillas ?? suelto;
    const k = clave?.toLowerCase();
    const fecha = () => {
      const d = new Date(valor.replaceAll("/", "-"));
      if (Number.isNaN(d.getTime())) throw new ErrorMail(400, `Fecha no válida: ${valor} (usa 2026-12-31)`);
      return d;
    };
    if (k === "from" || k === "de") criterio.from = valor;
    else if (k === "to" || k === "para") criterio.to = valor;
    else if (k === "subject" || k === "asunto") criterio.subject = valor;
    else if (k === "before" || k === "antes") criterio.before = fecha();
    else if (k === "after" || k === "desde") criterio.since = fecha();
    else if (k === "is" || k === "es") {
      if (["unread", "noleido"].includes(valor)) criterio.seen = false;
      else if (["read", "leido"].includes(valor)) criterio.seen = true;
      else if (["starred", "destacado"].includes(valor)) criterio.flagged = true;
    } else if (clave) libre.push(`${clave}:${valor}`);
    else libre.push(frase ?? palabra);
  }
  // TEXT busca en cabeceras y cuerpo: cubre remitente, asunto y contenido.
  if (libre.length) criterio.text = libre.join(" ");
  if (!Object.keys(criterio).length) criterio.all = true;
  return criterio;
}

async function parsear(c, uid) {
  const m = await c.fetchOne(uidsDe(uid), { source: true, flags: true, uid: true }, { uid: true });
  if (!m) throw new ErrorMail(404, "El mensaje ya no está en esta carpeta");
  const p = await simpleParser(m.source, { skipImageLinks: true, skipTextToHtml: true });
  return { m, p };
}
/** Los adjuntos "de verdad": las imágenes incrustadas en el cuerpo se ven dentro del HTML. */
function visibles(p) {
  const html = typeof p.html === "string" ? p.html : "";
  return p.attachments.map((a, i) => ({ a, i })).filter(({ a }) => !(a.contentId && html.includes(`cid:${a.contentId.replace(/[<>]/g, "")}`)));
}
const ficha = ({ a, i }) => ({ i, nombre: a.filename || (a.contentType === "message/rfc822" ? "mensaje.eml" : "adjunto"), tipo: a.contentType, tam: a.size });

// ---------- Redacción ----------
function direcciones(v, campo, borrador) {
  if (!v) return [];
  const lista = addressparser(texto(v, campo, 5_000), { flatten: true });
  // En un borrador la dirección puede estar a medio escribir.
  if (borrador) return lista.filter((d) => EMAIL.test(d.address));
  for (const d of lista) if (!EMAIL.test(d.address)) throw new ErrorMail(400, `Dirección no válida: ${d.address || d.name}`);
  return lista;
}

const cadena = (v) => (typeof v === "string" ? v : "");

/** Cuerpo con el formato de Oponow. Las respuestas y reenvíos no llevan titular. */
function conFormato(d) {
  const asunto = cadena(d.asunto).replace(/\s+/g, " ").trim().slice(0, 500);
  const titulo = d.cita || d.respuestaA ? "" : asunto;
  return { html: htmlOponow({ asunto, titulo, cuerpo: cadena(d.html), cita: cadena(d.cita) }), text: textoOponow(cadena(d.texto), cadena(d.textoCita)) };
}

/** Monta el mensaje; los adjuntos salen de los subidos ahora y de otro mensaje del buzón. */
async function componer(c, d, borrador = false) {
  const para = direcciones(d.para, "para", borrador);
  const cc = direcciones(d.cc, "cc", borrador);
  const bcc = direcciones(d.cco, "cco", borrador);
  const adjuntos = [];
  for (const a of Array.isArray(d.adjuntos) ? d.adjuntos : []) {
    adjuntos.push({ filename: texto(a?.nombre, "adjunto", 255), contentType: String(a.tipo || "application/octet-stream"), content: Buffer.from(String(a.datos ?? ""), "base64") });
  }
  if (d.adjuntosDe) {
    const { p } = await enCarpeta(c, d.adjuntosDe.carpeta, () => parsear(c, d.adjuntosDe.uid));
    const previos = (d.adjuntosDe.indices ?? []).map((i) => p.attachments[i]).filter(Boolean);
    adjuntos.unshift(...previos.map((a) => ({ filename: a.filename || "adjunto", contentType: a.contentType, content: a.content })));
  }
  if (adjuntos.reduce((n, a) => n + a.content.length, 0) > MAX_ADJUNTOS) throw new ErrorMail(413, "Los adjuntos pasan de 20 MB");

  const cabeceras = {};
  if (d.respuestaA) {
    const { p } = await enCarpeta(c, d.respuestaA.carpeta, () => parsear(c, d.respuestaA.uid)).catch(() => ({ p: null }));
    if (p?.messageId) {
      cabeceras.inReplyTo = p.messageId;
      cabeceras.references = [...(Array.isArray(p.references) ? p.references : p.references ? [p.references] : []), p.messageId].slice(-20);
    }
  }
  const { SMTP_USER, MAIL_FROM } = process.env;
  const correo = {
    from: MAIL_FROM ?? `Oponow <${SMTP_USER}>`,
    to: para,
    cc,
    bcc,
    subject: typeof d.asunto === "string" ? d.asunto.replace(/\s+/g, " ").slice(0, 500) : "",
    // El borrador se guarda sin formato, para poder seguir editándolo; la
    // cita va marcada para volver a separarla al abrirlo (ver Mail.tsx).
    ...(borrador
      ? { text: [cadena(d.texto), cadena(d.textoCita)].filter(Boolean).join("\n\n"), html: cadena(d.html) + (d.cita ? `<div title="oponow-cita">${cadena(d.cita)}</div>` : "") }
      : conFormato(d)),
    attachments: borrador
      ? adjuntos
      : [{ filename: "cabecera-oponow.gif", content: Buffer.from(CABECERA_GIF, "base64"), contentType: "image/gif", cid: CID_CABECERA, contentDisposition: "inline" }, ...adjuntos],
    messageId: `<${randomUUID()}@${SMTP_USER.split("@")[1]}>`,
    date: new Date(),
    ...cabeceras,
  };
  const montar = (conCco) => {
    const nodo = new MailComposer(correo).compile();
    nodo.keepBcc = conCco;
    return nodo.build();
  };
  return { correo, montar, destinatarios: [...para, ...cc, ...bcc].map((x) => x.address), hayAdjuntos: adjuntos.length };
}

async function borrarUid(c, ref) {
  if (!ref?.uid) return;
  await enCarpeta(c, ref.carpeta, () => c.messageDelete(uidsDe(ref.uid), { uid: true })).catch(() => {});
}

// ---------- Acciones ----------
const acciones = {
  async carpetas(c) {
    const lista = await c.list({ statusQuery: { messages: true, unseen: true } });
    return {
      cuenta: process.env.SMTP_USER,
      carpetas: lista
        .filter((b) => !b.flags?.has("\\Noselect"))
        .map((b) => ({ ruta: b.path, nombre: b.name, tipo: tipoDe(b), total: b.status?.messages ?? 0, sinLeer: b.status?.unseen ?? 0 })),
    };
  },

  async listar(c, { carpeta, pagina = 1, q }) {
    const n = Math.max(1, Math.min(10_000, Number(pagina) || 1));
    return enCarpeta(c, carpeta, async () => {
      let uids = ((await c.search(interpretarBusqueda(q ?? ""), { uid: true })) || []).sort((a, b) => b - a);
      // Por fecha de llegada: al mover un correo cambia su uid, y sin esto uno
      // antiguo que vuelve a la carpeta saldría el primero.
      if (uids.length && uids.length <= 3_000) {
        const llegada = new Map();
        for await (const m of c.fetch(uids.join(","), { uid: true, internalDate: true }, { uid: true })) llegada.set(m.uid, +new Date(m.internalDate));
        uids = uids.sort((a, b) => (llegada.get(b) ?? 0) - (llegada.get(a) ?? 0) || b - a);
      }
      const tramo = uids.slice((n - 1) * POR_PAGINA, n * POR_PAGINA);
      const mensajes = [];
      if (tramo.length) {
        for await (const m of c.fetch(tramo.join(","), { uid: true, envelope: true, flags: true, bodyStructure: true, internalDate: true }, { uid: true })) {
          mensajes.push({
            uid: m.uid,
            de: (m.envelope.from ?? []).map(persona),
            para: (m.envelope.to ?? []).map(persona),
            asunto: m.envelope.subject ?? "",
            fecha: new Date(m.envelope.date ?? m.internalDate).toISOString(),
            leido: m.flags.has("\\Seen"),
            destacado: m.flags.has("\\Flagged"),
            respondido: m.flags.has("\\Answered"),
            adjuntos: tieneAdjuntos(m.bodyStructure),
          });
        }
      }
      mensajes.sort((a, b) => tramo.indexOf(a.uid) - tramo.indexOf(b.uid));
      return { mensajes, total: uids.length, pagina: n, porPagina: POR_PAGINA };
    });
  },

  async leer(c, { carpeta, uid }) {
    return enCarpeta(c, carpeta, async () => {
      const { m, p } = await parsear(c, uid);
      if (!m.flags.has("\\Seen")) await c.messageFlagsAdd(uidsDe(uid), ["\\Seen"], { uid: true });
      let html = typeof p.html === "string" ? p.html : null;
      let usado = 0;
      if (html) {
        for (const a of p.attachments) {
          if (!a.contentId || !a.contentType.startsWith("image/")) continue;
          if ((usado += a.size) > MAX_INCRUSTADO) break;
          html = html.replaceAll(`cid:${a.contentId.replace(/[<>]/g, "")}`, `data:${a.contentType};base64,${a.content.toString("base64")}`);
        }
      }
      return {
        uid: m.uid,
        de: personas(p.from),
        para: personas(p.to),
        cc: personas(p.cc),
        cco: personas(p.bcc),
        responderA: personas(p.replyTo),
        asunto: p.subject ?? "",
        fecha: (p.date ?? new Date()).toISOString(),
        html,
        texto: p.text ?? "",
        destacado: m.flags.has("\\Flagged"),
        adjuntos: visibles(p).map(ficha),
      };
    });
  },

  async original(c, { carpeta, uid }) {
    return enCarpeta(c, carpeta, async () => {
      const m = await c.fetchOne(uidsDe(uid), { source: true }, { uid: true });
      if (!m) throw new ErrorMail(404, "El mensaje ya no está en esta carpeta");
      return { fichero: { nombre: `mensaje-${uid}.eml`, tipo: "message/rfc822", contenido: m.source } };
    });
  },

  async adjunto(c, { carpeta, uid, indice }) {
    return enCarpeta(c, carpeta, async () => {
      const { p } = await parsear(c, uid);
      const a = p.attachments[indice];
      if (!a) throw new ErrorMail(404, "No se encuentra el adjunto");
      return { fichero: { nombre: a.filename || "adjunto", tipo: a.contentType, contenido: a.content } };
    });
  },

  async marcar(c, { carpeta, uids, marca, valor }) {
    const flag = { leido: "\\Seen", destacado: "\\Flagged" }[marca];
    if (!flag) throw new ErrorMail(400, "Marca no válida");
    await enCarpeta(c, carpeta, () => c[valor ? "messageFlagsAdd" : "messageFlagsRemove"](uidsDe(uids), [flag], { uid: true }));
    return { ok: true };
  },

  /** `tipo` (archivo, papelera, spam…) o `destino` (ruta de una carpeta). */
  async mover(c, { carpeta, uids, destino, tipo }) {
    const CREAR = { archivo: "Archive", papelera: "Trash", spam: "Junk" };
    const ruta = tipo ? await rutaDe(c, tipo, CREAR[tipo]) : texto(destino, "destino");
    const r = await enCarpeta(c, carpeta, () => c.messageMove(uidsDe(uids), ruta, { uid: true }));
    if (!r) throw new ErrorMail(502, "El buzón no ha podido mover los mensajes");
    // Para poder deshacer: los uid que tienen ahora en la carpeta de destino.
    return { ok: true, destino: ruta, uids: [...(r.uidMap?.values() ?? [])] };
  },

  /** Borrado definitivo: solo desde Papelera, Spam o Borradores. */
  async borrar(c, { carpeta, uids, todo }) {
    const caja = (await c.list()).find((b) => b.path === carpeta);
    if (!caja || !["papelera", "spam", "borradores"].includes(tipoDe(caja))) throw new ErrorMail(400, "Muévelos antes a la papelera");
    await enCarpeta(c, carpeta, async () => {
      if (todo && !c.mailbox.exists) return;
      await c.messageDelete(todo ? "1:*" : uidsDe(uids), { uid: !todo });
    });
    return { ok: true };
  },

  async crearCarpeta(c, { nombre }) {
    const limpio = texto(nombre, "nombre", 60).trim();
    if (!limpio || /[./\\%*"]/.test(limpio)) throw new ErrorMail(400, "El nombre no puede llevar . / \\ % * ni comillas");
    const r = await c.mailboxCreate(await rutaNueva(c, limpio));
    if (r.created === false) throw new ErrorMail(409, "Ya existe una carpeta con ese nombre");
    await c.mailboxSubscribe(r.path).catch(() => {});
    return { ruta: r.path };
  },

  async borrarCarpeta(c, { carpeta }) {
    const caja = (await c.list({ statusQuery: { messages: true } })).find((b) => b.path === carpeta);
    if (!caja || tipoDe(caja)) throw new ErrorMail(400, "Esa carpeta no se puede eliminar");
    if (caja.status?.messages) throw new ErrorMail(409, "Vacía antes la carpeta: todavía tiene mensajes");
    if (c.mailbox?.path === carpeta) await c.mailboxClose();
    await c.mailboxDelete(carpeta);
    return { ok: true };
  },

  /** Cómo quedará el correo, con la cabecera incrustada. */
  async previsualizar(_c, d) {
    return { html: conFormato(d).html.replace(`cid:${CID_CABECERA}`, `data:image/gif;base64,${CABECERA_GIF}`) };
  },

  async guardarBorrador(c, d) {
    const { montar, correo } = await componer(c, d, true);
    const ruta = await rutaDe(c, "borradores", "Drafts");
    const r = await c.append(ruta, await montar(true), ["\\Draft", "\\Seen"]);
    return enCarpeta(c, ruta, async () => {
      const uid = r?.uid ?? ((await c.search({ header: { "message-id": correo.messageId } }, { uid: true })) || []).at(-1);
      if (!uid) throw new ErrorMail(502, "No se ha podido guardar el borrador");
      const { p } = await parsear(c, uid);
      if (d.borradorUid && d.borradorUid !== uid) await c.messageDelete(uidsDe(d.borradorUid), { uid: true });
      return { carpeta: ruta, uid, adjuntos: visibles(p).map(ficha) };
    });
  },

  async enviar(c, d) {
    const { correo, montar, destinatarios } = await componer(c, d);
    if (!destinatarios.length) throw new ErrorMail(400, "Añade al menos un destinatario");
    if (destinatarios.length > MAX_DESTINATARIOS) throw new ErrorMail(400, `Como mucho ${MAX_DESTINATARIOS} destinatarios por correo`);
    const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
    const puerto = Number(process.env.SMTP_PORT ?? 465);
    const smtp = createTransport({
      host: SMTP_HOST,
      port: puerto,
      secure: puerto === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 60_000,
    });
    let rechazados = [];
    try {
      const r = await smtp.sendMail({ envelope: { from: SMTP_USER, to: destinatarios }, raw: await montar(false) });
      rechazados = r.rejected ?? [];
    } catch (e) {
      console.error("mail enviar:", e?.message);
      throw new ErrorMail(502, "El servidor no ha aceptado el correo. No se ha enviado; sigue en borradores.");
    } finally {
      smtp.close();
    }
    // Ya está enviado: un fallo a partir de aquí no debe parecer que no salió.
    let copia = true;
    try {
      await c.append(await rutaDe(c, "enviados", "Sent"), await montar(true), ["\\Seen"], correo.date);
    } catch (e) {
      console.error("mail copia en enviados:", e?.message);
      copia = false;
    }
    if (d.borradorUid && d.borradorCarpeta) await borrarUid(c, { carpeta: d.borradorCarpeta, uid: d.borradorUid });
    if (d.respuestaA && !d.reenvio) {
      await enCarpeta(c, d.respuestaA.carpeta, () => c.messageFlagsAdd(uidsDe(d.respuestaA.uid), ["\\Answered"], { uid: true })).catch(() => {});
    }
    return { enviado: true, copia, rechazados };
  },
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ message: "Método no permitido" });
  try {
    await comprobarAcceso(req.headers.authorization);
    let d = req.body;
    if (typeof d === "string") d = JSON.parse(d);
    const accion = d && Object.hasOwn(acciones, d.accion) ? acciones[d.accion] : null;
    if (!accion) throw new ErrorMail(400, "Acción no válida");
    const r = await accion(await conectar(), d);
    if (r.fichero) {
      const { nombre, contenido } = r.fichero;
      // Siempre como descarga y sin tipo ejecutable: el navegador nunca lo abre como página.
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(nombre)}`);
      res.statusCode = 200;
      // A trozos: las respuestas en streaming no tienen el límite de 4,5 MB.
      for (let i = 0; i < contenido.length; i += 256 * 1024) res.write(contenido.subarray(i, i + 256 * 1024));
      return res.end();
    }
    return res.status(200).json(r);
  } catch (e) {
    if (e instanceof ErrorMail) return res.status(e.estado).json({ message: e.message });
    console.error("mail:", e instanceof Error ? `${e.message} ${e.responseText ?? ""}` : e);
    return res.status(502).json({ message: "El buzón ha dado un error. Inténtalo de nuevo." });
  }
}
