import { apiFetch } from "./api-client";

export type PlanTipo = "free" | "lite" | "vip" | "prueba";
// Refleja apps/api/src/auth/roles.ts.
export type Rol = "opositor" | "admin" | "editor" | "soporte" | "lectura" | "contabilidad";
export type Permiso =
  | "panel"
  | "ver_estadisticas"
  | "ver_usuarios"
  | "ver_suscripciones"
  | "cambiar_plan"
  | "asignar_roles"
  | "asignar_oposiciones"
  | "crear_usuarios"
  | "eliminar_usuarios"
  | "correo"
  | "ver_contenido"
  | "ver_contabilidad";

export interface UsuarioResumen {
  id: string;
  email: string | null;
  /** Nombre de usuario de las cuentas de prueba (entran sin email). */
  usuario: string | null;
  plan: PlanTipo;
  rol: Rol;
  planExpira: string | null;
  /** Caducidad de la cuenta (cuentas de prueba), o null. */
  accesoExpira: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface UsuariosPagina {
  usuarios: UsuarioResumen[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SuscripcionResumen {
  id: string;
  oposicionId: string;
  oposicionNombre: string;
  /** Dada desde el panel, sin pago (no tiene suscripción en Stripe). */
  asignadaPorEquipo: boolean;
  activa: boolean;
  estado: string;
  fechaInicio: string;
  fechaFin: string | null;
}

export interface UsuarioDetalle extends UsuarioResumen {
  /** null si el rol no permite ver suscripciones. */
  suscripciones: SuscripcionResumen[] | null;
}

export interface ResumenPanel {
  usuarios: number;
  porPlan: Record<PlanTipo, number>;
  equipo: Record<Exclude<Rol, "opositor">, number>;
  altas: { dias7: number; dias30: number };
  suscripciones: { activas: number; enPrueba: number; pagoPendiente: number };
}

export interface RolesPanel {
  permisos: Record<Permiso, string>;
  roles: { rol: Rol; nombre: string; descripcion: string; permisos: Permiso[]; miembros: number | null }[];
}

export interface ContenidoOposicion {
  slug: string;
  nombre: string;
  temas: number;
  bloques: number;
  preguntas: number;
  flashcards: number;
  temasSinPreguntas: { orden: number; titulo: string }[];
}

export function listUsuarios(params: { q?: string; page?: number; rol?: Rol }) {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.page) qs.set("page", String(params.page));
  if (params.rol) qs.set("rol", params.rol);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiFetch<UsuariosPagina>(`/admin/usuarios${suffix}`);
}

export function getUsuario(id: string) {
  return apiFetch<UsuarioDetalle>(`/admin/usuarios/${id}`);
}

export function updatePlan(id: string, plan: PlanTipo) {
  return apiFetch<UsuarioResumen>(`/admin/usuarios/${id}/plan`, {
    method: "PATCH",
    body: JSON.stringify({ plan }),
  });
}

export interface OposicionCatalogo {
  id: string;
  slug: string;
  nombre: string;
}

export function listOposiciones() {
  return apiFetch<OposicionCatalogo[]>("/admin/oposiciones");
}

export function asignarOposicion(usuarioId: string, oposicionId: string) {
  return apiFetch<UsuarioDetalle>(`/admin/usuarios/${usuarioId}/oposiciones`, {
    method: "POST",
    body: JSON.stringify({ oposicionId }),
  });
}

export function quitarOposicion(usuarioId: string, suscripcionId: string) {
  return apiFetch<UsuarioDetalle>(`/admin/usuarios/${usuarioId}/oposiciones/${suscripcionId}`, {
    method: "DELETE",
  });
}

export function crearCuentaPrueba(datos: { usuario: string; password: string; oposicionIds: string[]; accesoExpira: string }) {
  return apiFetch<UsuarioDetalle>("/admin/usuarios/prueba", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}

export function updateAcceso(id: string, accesoExpira: string) {
  return apiFetch<UsuarioDetalle>(`/admin/usuarios/${id}/acceso`, {
    method: "PATCH",
    body: JSON.stringify({ accesoExpira }),
  });
}

export function updateRol(id: string, rol: Rol) {
  return apiFetch<{ id: string; email: string | null; rol: Rol }>(`/admin/usuarios/${id}/rol`, {
    method: "PATCH",
    body: JSON.stringify({ rol }),
  });
}

export interface CorreoUsuario {
  asunto: string;
  /** Para el saludo, que añade el servidor al enviar. */
  nombre?: string;
  mensaje: string;
}

/** Nombre de pila según sus datos de pago en Stripe, si los hay. */
export function getNombreUsuario(id: string) {
  return apiFetch<{ nombre: string | null }>(`/admin/usuarios/${id}/nombre`);
}

export function enviarCorreoUsuario(id: string, correo: CorreoUsuario) {
  return apiFetch<{ enviado: true }>(`/admin/usuarios/${id}/correo`, {
    method: "POST",
    body: JSON.stringify(correo),
  });
}

export function eliminarUsuario(id: string, datos: { confirmacion: string; correo?: CorreoUsuario }) {
  return apiFetch<{ eliminada: true; correo: "enviado" | "fallido" | "no-solicitado" }>(`/admin/usuarios/${id}`, {
    method: "DELETE",
    body: JSON.stringify(datos),
  });
}

export function getResumen() {
  return apiFetch<ResumenPanel>("/admin/resumen");
}

export function getRoles() {
  return apiFetch<RolesPanel>("/admin/roles");
}

export function getContenido() {
  return apiFetch<ContenidoOposicion[]>("/admin/contenido");
}
