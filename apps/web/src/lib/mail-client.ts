import { apiFetch, apiFetchBlob } from "./api-client";

// Habla con apps/web/api/mail.js (función de Vercel, mismo dominio).
export interface Persona { nombre: string; email: string }
export type TipoCarpeta = "entrada" | "enviados" | "borradores" | "spam" | "papelera" | "archivo";
export interface Carpeta { ruta: string; nombre: string; tipo: TipoCarpeta | null; total: number; sinLeer: number }
export interface MensajeResumen {
  uid: number;
  de: Persona[];
  para: Persona[];
  asunto: string;
  fecha: string;
  leido: boolean;
  destacado: boolean;
  respondido: boolean;
  adjuntos: boolean;
}
export interface AdjuntoFicha { i: number; nombre: string; tipo: string; tam: number }
export interface MensajeCompleto {
  uid: number;
  de: Persona[];
  para: Persona[];
  cc: Persona[];
  cco: Persona[];
  responderA: Persona[];
  asunto: string;
  fecha: string;
  html: string | null;
  texto: string;
  destacado: boolean;
  adjuntos: AdjuntoFicha[];
}
export interface Pagina { mensajes: MensajeResumen[]; total: number; pagina: number; porPagina: number }
export interface Referencia { carpeta: string; uid: number }
export interface Redaccion {
  para: string;
  cc: string;
  cco: string;
  asunto: string;
  html: string;
  texto: string;
  /** Mensaje anterior, al responder o reenviar. */
  cita?: string;
  textoCita?: string;
  adjuntos?: { nombre: string; tipo: string; datos: string }[];
  adjuntosDe?: Referencia & { indices: number[] };
  respuestaA?: Referencia;
  reenvio?: boolean;
}

const pedir = <T>(accion: string, datos: object = {}) =>
  apiFetch<T>("/api/mail", { method: "POST", base: import.meta.env.VITE_MAIL_BASE ?? "", body: JSON.stringify({ accion, ...datos }) });

export const listarCarpetas = () => pedir<{ cuenta: string; carpetas: Carpeta[] }>("carpetas");
export const listarMensajes = (carpeta: string, pagina: number, q: string) => pedir<Pagina>("listar", { carpeta, pagina, q });
export const leerMensaje = (carpeta: string, uid: number) => pedir<MensajeCompleto>("leer", { carpeta, uid });
export const marcar = (carpeta: string, uids: number[], marca: "leido" | "destacado", valor: boolean) =>
  pedir("marcar", { carpeta, uids, marca, valor });
export const mover = (carpeta: string, uids: number[], a: { tipo: TipoCarpeta } | { destino: string }) =>
  pedir<{ destino: string; uids: number[] }>("mover", { carpeta, uids, ...a });
export const borrarDefinitivo = (carpeta: string, uids: number[] | "todo") =>
  pedir("borrar", { carpeta, ...(uids === "todo" ? { todo: true } : { uids }) });
export const crearCarpeta = (nombre: string) => pedir<{ ruta: string }>("crearCarpeta", { nombre });
export const borrarCarpeta = (carpeta: string) => pedir("borrarCarpeta", { carpeta });
export const previsualizar = (r: Redaccion) => pedir<{ html: string }>("previsualizar", r);
export const guardarBorrador = (r: Redaccion & { borradorUid?: number }) =>
  pedir<Referencia & { adjuntos: AdjuntoFicha[] }>("guardarBorrador", r);
export const enviarMensaje = (r: Redaccion & { borradorCarpeta?: string; borradorUid?: number }) =>
  pedir<{ enviado: true; copia: boolean; rechazados: string[] }>("enviar", r);

export async function descargar(datos: Referencia & { indice?: number }, nombre: string) {
  const blob = await apiFetchBlob("/api/mail", {
    method: "POST",
    base: import.meta.env.VITE_MAIL_BASE ?? "",
    body: JSON.stringify({ accion: datos.indice === undefined ? "original" : "adjunto", ...datos }),
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
