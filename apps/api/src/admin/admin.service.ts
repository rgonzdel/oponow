import { BadGatewayException, BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import * as argon2 from "argon2";
import { and, count, countDistinct, eq, gte, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { schema } from "@oponow/db";
import { getRequestDb } from "../database/request-context";
import { DEFINICION_ROLES, PERMISOS, ROLES, type Rol } from "../auth/roles";
import type { ListUsuariosQueryDto } from "./dto/list-usuarios-query.dto";
import type { UpdatePlanDto } from "./dto/update-plan.dto";
import type { CrearCuentaPruebaDto } from "./dto/crear-cuenta-prueba.dto";
import type { CorreoUsuarioDto, EliminarUsuarioDto } from "./dto/eliminar-usuario.dto";
import { ARGON2_OPTIONS } from "../auth/auth.service";
import { StripeBillingService } from "../billing/stripe-billing.service";
import { CorreoService } from "../correo/correo.service";

const DEFAULT_PAGE_SIZE = 20;
// Orden en el panel: de más a menos permisos, y el opositor al final.
const ORDEN_ROLES: Rol[] = ["admin", "contabilidad", "soporte", "lectura", "editor", "opositor"];
const DIA_MS = 86_400_000;
// Copia oculta de los correos que el equipo envía desde el panel.
const COPIA_OCULTA = "info@oponow.com";

/** "ANA MARÍA LÓPEZ" → "Ana". */
function nombreDePila(completo: string): string {
  const primero = completo.trim().split(/\s+/)[0].toLocaleLowerCase("es");
  return primero.replace(/(^|-)\p{L}/gu, (l) => l.toLocaleUpperCase("es"));
}

/** Saludo según la hora peninsular en el momento del envío (mismas franjas que el panel del usuario). */
export function saludo(nombre?: string, ahora = new Date()): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Madrid" }).format(ahora));
  const hola = h < 6 || h >= 21 ? "Buenas noches" : h < 14 ? "Buenos días" : "Buenas tardes";
  const limpio = nombre?.replace(/\s+/g, " ").trim();
  return limpio ? `${hola}, ${limpio}:` : `${hola}:`;
}

/**
 * Panel de administración. Qué filas ve cada rol lo deciden las políticas
 * RLS (usuarios_equipo_read, suscripciones_oposicion_equipo_read y las de
 * contenido con app.current_role); qué rutas puede usar, PermisoGuard.
 */
@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly stripe: StripeBillingService,
    private readonly correo: CorreoService,
  ) {}

  async resumen() {
    const db = getRequestDb();
    const ahora = Date.now();
    const [porPlan, porRol, [altas7], [altas30], porEstado] = await Promise.all([
      db.select({ plan: schema.usuarios.plan, n: count() }).from(schema.usuarios).groupBy(schema.usuarios.plan),
      db.select({ rol: schema.usuarios.rol, n: count() }).from(schema.usuarios).groupBy(schema.usuarios.rol),
      db.select({ n: count() }).from(schema.usuarios).where(gte(schema.usuarios.createdAt, new Date(ahora - 7 * DIA_MS))),
      db.select({ n: count() }).from(schema.usuarios).where(gte(schema.usuarios.createdAt, new Date(ahora - 30 * DIA_MS))),
      db
        .select({ estado: schema.suscripcionesOposicion.estado, n: count() })
        .from(schema.suscripcionesOposicion)
        .where(eq(schema.suscripcionesOposicion.activa, true))
        .groupBy(schema.suscripcionesOposicion.estado),
    ]);
    const plan = (p: string) => porPlan.find((x) => x.plan === p)?.n ?? 0;
    const estado = (e: string) => porEstado.find((x) => x.estado === e)?.n ?? 0;
    return {
      usuarios: porPlan.reduce((n, x) => n + x.n, 0),
      porPlan: { free: plan("free"), lite: plan("lite"), vip: plan("vip"), prueba: plan("prueba") },
      equipo: Object.fromEntries(ROLES.filter((r) => r !== "opositor").map((r) => [r, porRol.find((x) => x.rol === r)?.n ?? 0])),
      altas: { dias7: altas7?.n ?? 0, dias30: altas30?.n ?? 0 },
      suscripciones: {
        activas: estado("active"),
        enPrueba: estado("trialing"),
        pagoPendiente: estado("past_due"),
      },
    };
  }

  /** Roles con sus permisos y cuántas personas tienen cada uno. */
  async roles(incluirMiembros: boolean) {
    const db = getRequestDb();
    const recuento = incluirMiembros
      ? await db.select({ rol: schema.usuarios.rol, n: count() }).from(schema.usuarios).groupBy(schema.usuarios.rol)
      : [];
    return {
      permisos: PERMISOS,
      roles: ORDEN_ROLES.map((rol) => ({
          rol,
          ...DEFINICION_ROLES[rol],
          miembros: incluirMiembros ? (recuento.find((x) => x.rol === rol)?.n ?? 0) : null,
        })),
    };
  }

  /** Cuánto contenido hay por oposición (para el equipo de contenido). */
  async contenido() {
    const db = getRequestDb();
    const oposiciones = await db
      .select({ id: schema.oposiciones.id, slug: schema.oposiciones.slug, nombre: schema.oposiciones.nombre })
      .from(schema.oposiciones)
      .orderBy(schema.oposiciones.nombre);
    const [temas, bloques, preguntas, flashcards] = await Promise.all([
      db.select({ op: schema.temas.oposicionId, n: count() }).from(schema.temas).groupBy(schema.temas.oposicionId),
      db
        .select({ op: schema.temas.oposicionId, n: count() })
        .from(schema.bloquesContenido)
        .innerJoin(schema.temas, eq(schema.temas.id, schema.bloquesContenido.temaId))
        .groupBy(schema.temas.oposicionId),
      db
        .select({ op: schema.temas.oposicionId, n: count() })
        .from(schema.preguntas)
        .innerJoin(schema.temas, eq(schema.temas.id, schema.preguntas.temaId))
        .groupBy(schema.temas.oposicionId),
      db
        .select({ op: schema.temas.oposicionId, n: countDistinct(schema.flashcardsTemas.flashcardId) })
        .from(schema.flashcardsTemas)
        .innerJoin(schema.temas, eq(schema.temas.id, schema.flashcardsTemas.temaId))
        .groupBy(schema.temas.oposicionId),
    ]);
    const de = (lista: { op: string; n: number }[], id: string) => lista.find((x) => x.op === id)?.n ?? 0;
    // Temas sin ninguna pregunta: lo primero que conviene completar.
    const temasSinPreguntas = await db
      .select({ op: schema.temas.oposicionId, orden: schema.temas.orden, titulo: schema.temas.titulo })
      .from(schema.temas)
      .where(sql`not exists (select 1 from ${schema.preguntas} p where p.tema_id = ${schema.temas.id})`)
      .orderBy(schema.temas.orden);
    return oposiciones.map((o) => ({
      slug: o.slug,
      nombre: o.nombre,
      temas: de(temas, o.id),
      bloques: de(bloques, o.id),
      preguntas: de(preguntas, o.id),
      flashcards: de(flashcards, o.id),
      temasSinPreguntas: temasSinPreguntas.filter((t) => t.op === o.id).map((t) => ({ orden: t.orden, titulo: t.titulo })),
    }));
  }

  async listUsuarios(query: ListUsuariosQueryDto) {
    const db = getRequestDb();
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const filtros = [
      query.q ? or(ilike(schema.usuarios.email, `%${query.q}%`), ilike(schema.usuarios.usuario, `%${query.q}%`)) : undefined,
      query.rol ? eq(schema.usuarios.rol, query.rol) : undefined,
    ].filter(Boolean);
    const where = filtros.length ? and(...filtros) : undefined;

    const [usuarios, [{ total }]] = await Promise.all([
      db
        .select({
          id: schema.usuarios.id,
          email: schema.usuarios.email,
          usuario: schema.usuarios.usuario,
          plan: schema.usuarios.plan,
          rol: schema.usuarios.rol,
          planExpira: schema.usuarios.planExpira,
          accesoExpira: schema.usuarios.accesoExpira,
          emailVerified: schema.usuarios.emailVerified,
          createdAt: schema.usuarios.createdAt,
        })
        .from(schema.usuarios)
        .where(where)
        .orderBy(schema.usuarios.createdAt)
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ total: count() }).from(schema.usuarios).where(where),
    ]);

    return { usuarios, total, page, pageSize };
  }

  async getUsuario(id: string, conSuscripciones: boolean) {
    const db = getRequestDb();
    const [usuario] = await db
      .select({
        id: schema.usuarios.id,
        email: schema.usuarios.email,
        usuario: schema.usuarios.usuario,
        plan: schema.usuarios.plan,
        rol: schema.usuarios.rol,
        planExpira: schema.usuarios.planExpira,
        accesoExpira: schema.usuarios.accesoExpira,
        emailVerified: schema.usuarios.emailVerified,
        createdAt: schema.usuarios.createdAt,
      })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.id, id))
      .limit(1);
    if (!usuario) throw new NotFoundException("Usuario no encontrado");

    const suscripciones = conSuscripciones
      ? await db
          .select({
            id: schema.suscripcionesOposicion.id,
            oposicionId: schema.suscripcionesOposicion.oposicionId,
            oposicionNombre: schema.oposiciones.nombre,
            // Sin suscripción en la pasarela: la asignó el equipo desde el panel.
            asignadaPorEquipo: sql<boolean>`${schema.suscripcionesOposicion.stripeSubscriptionId} is null`,
            activa: schema.suscripcionesOposicion.activa,
            estado: schema.suscripcionesOposicion.estado,
            fechaInicio: schema.suscripcionesOposicion.fechaInicio,
            fechaFin: schema.suscripcionesOposicion.fechaFin,
          })
          .from(schema.suscripcionesOposicion)
          .innerJoin(schema.oposiciones, eq(schema.oposiciones.id, schema.suscripcionesOposicion.oposicionId))
          .where(eq(schema.suscripcionesOposicion.usuarioId, id))
      : null;

    return { ...usuario, suscripciones };
  }

  /** Oposiciones del catálogo, para elegir cuál asignar. */
  async oposiciones() {
    const db = getRequestDb();
    return db
      .select({ id: schema.oposiciones.id, slug: schema.oposiciones.slug, nombre: schema.oposiciones.nombre })
      .from(schema.oposiciones)
      .orderBy(schema.oposiciones.nombre);
  }

  /**
   * Da acceso a una oposición sin pasar por el pago: una suscripción activa
   * sin id de pasarela (así se distingue de las de Stripe), que desbloquea el
   * contenido igual que una de pago (RLS temas_visibles). Si el usuario ya la
   * tuvo y está inactiva, se reactiva; si tiene una de pago activa, no se toca.
   */
  async asignarOposicion(actorId: string, usuarioId: string, oposicionId: string) {
    const db = getRequestDb();
    const [usuario] = await db
      .select({ email: schema.usuarios.email, plan: schema.usuarios.plan, accesoExpira: schema.usuarios.accesoExpira })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.id, usuarioId))
      .limit(1);
    if (!usuario) throw new NotFoundException("Usuario no encontrado");
    const [oposicion] = await db
      .select({ nombre: schema.oposiciones.nombre })
      .from(schema.oposiciones)
      .where(eq(schema.oposiciones.id, oposicionId))
      .limit(1);
    if (!oposicion) throw new NotFoundException("Oposición no encontrada");

    const [existente] = await db
      .select({
        id: schema.suscripcionesOposicion.id,
        activa: schema.suscripcionesOposicion.activa,
        externa: schema.suscripcionesOposicion.stripeSubscriptionId,
      })
      .from(schema.suscripcionesOposicion)
      .where(
        and(
          eq(schema.suscripcionesOposicion.usuarioId, usuarioId),
          eq(schema.suscripcionesOposicion.oposicionId, oposicionId),
        ),
      )
      .limit(1);
    if (existente?.activa) {
      throw new ConflictException(
        existente.externa
          ? "Ya tiene una suscripción de pago activa a esta oposición"
          : "Ya tiene asignada esta oposición",
      );
    }

    const datos = {
      activa: true,
      estado: "active" as const,
      fechaInicio: new Date(),
      // Cuentas de prueba: el acceso acaba cuando caduca la cuenta, y sin coste.
      fechaFin: usuario.plan === "prueba" ? usuario.accesoExpira : null,
      trialEndsAt: null,
      stripeSubscriptionId: null,
      importeCentimos: usuario.plan === "prueba" ? 0 : null,
      proximoCobro: null,
      metodoPago: null,
      tarjetaMarca: null,
      tarjetaUltimos4: null,
      tarjetaCaducidad: null,
      bizumTelefonoUltimos: null,
    };
    if (existente) {
      await db.update(schema.suscripcionesOposicion).set(datos).where(eq(schema.suscripcionesOposicion.id, existente.id));
    } else {
      await db.insert(schema.suscripcionesOposicion).values({ usuarioId, oposicionId, ...datos });
    }
    await this.ajustarPlan(usuarioId);
    this.logger.log(`Oposición asignada por ${actorId}: ${usuario.email ?? usuarioId} → ${oposicion.nombre}`);
    return this.getUsuario(usuarioId, true);
  }

  /** Quita una oposición asignada desde el panel. Las de pago se cancelan en Stripe. */
  async quitarOposicion(actorId: string, usuarioId: string, suscripcionId: string) {
    const db = getRequestDb();
    const [sub] = await db
      .select({
        id: schema.suscripcionesOposicion.id,
        activa: schema.suscripcionesOposicion.activa,
        externa: schema.suscripcionesOposicion.stripeSubscriptionId,
        oposicion: schema.oposiciones.nombre,
      })
      .from(schema.suscripcionesOposicion)
      .innerJoin(schema.oposiciones, eq(schema.oposiciones.id, schema.suscripcionesOposicion.oposicionId))
      .where(and(eq(schema.suscripcionesOposicion.id, suscripcionId), eq(schema.suscripcionesOposicion.usuarioId, usuarioId)))
      .limit(1);
    if (!sub) throw new NotFoundException("Suscripción no encontrada");
    if (sub.externa) {
      throw new ConflictException("Es una suscripción de pago: se cancela desde Stripe o desde «Mi cuenta» del usuario");
    }
    if (sub.activa) {
      await db
        .update(schema.suscripcionesOposicion)
        .set({ activa: false, estado: "canceled", fechaFin: new Date() })
        .where(eq(schema.suscripcionesOposicion.id, sub.id));
      await this.ajustarPlan(usuarioId);
      this.logger.log(`Oposición retirada por ${actorId}: ${usuarioId} → ${sub.oposicion}`);
    }
    return this.getUsuario(usuarioId, true);
  }

  /** Mismo criterio que la pasarela: Lite con alguna suscripción activa, Free sin ninguna; VIP no se toca. */
  private async ajustarPlan(usuarioId: string) {
    const db = getRequestDb();
    const [user] = await db
      .select({ plan: schema.usuarios.plan })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.id, usuarioId))
      .limit(1);
    const [{ n }] = await db
      .select({ n: count() })
      .from(schema.suscripcionesOposicion)
      .where(and(eq(schema.suscripcionesOposicion.usuarioId, usuarioId), eq(schema.suscripcionesOposicion.activa, true)));
    if (user?.plan === "free" && n > 0) {
      await db.update(schema.usuarios).set({ plan: "lite" }).where(eq(schema.usuarios.id, usuarioId));
    } else if (user?.plan === "lite" && n === 0) {
      await db.update(schema.usuarios).set({ plan: "free" }).where(eq(schema.usuarios.id, usuarioId));
    }
  }

  /**
   * Cuenta de prueba y testeo: entra con un usuario corto y contraseña, sin
   * email ni pago. Plan "prueba", acceso completo a las oposiciones elegidas
   * (suscripciones sin pasarela ni importe) y caduca en accesoExpira: desde
   * ese momento no puede entrar ni renovar la sesión (ver auth.service.ts).
   */
  async crearCuentaPrueba(actorId: string, dto: CrearCuentaPruebaDto) {
    const db = getRequestDb();
    const usuario = dto.usuario.trim().toLowerCase();
    const accesoExpira = this.fechaCaducidad(dto.accesoExpira);
    const oposicionIds = [...new Set(dto.oposicionIds)];

    const [existente] = await db
      .select({ id: schema.usuarios.id })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.usuario, usuario))
      .limit(1);
    if (existente) throw new ConflictException("Ya existe una cuenta con ese usuario");
    if (oposicionIds.length) {
      const encontradas = await db
        .select({ id: schema.oposiciones.id })
        .from(schema.oposiciones)
        .where(inArray(schema.oposiciones.id, oposicionIds));
      if (encontradas.length !== oposicionIds.length) throw new NotFoundException("Alguna oposición no existe");
    }

    const id = randomUUID();
    await db.insert(schema.usuarios).values({
      id,
      usuario,
      passwordHash: await argon2.hash(dto.password, ARGON2_OPTIONS),
      plan: "prueba",
      accesoExpira,
    });
    if (oposicionIds.length) {
      await db.insert(schema.suscripcionesOposicion).values(
        oposicionIds.map((oposicionId) => ({
          usuarioId: id,
          oposicionId,
          activa: true,
          estado: "active" as const,
          fechaFin: accesoExpira,
          importeCentimos: 0,
        })),
      );
    }
    this.logger.log(`Cuenta de prueba creada por ${actorId}: ${usuario} (caduca ${accesoExpira.toISOString()})`);
    return this.getUsuario(id, true);
  }

  /** Cambia la fecha de caducidad de una cuenta de prueba (alargarla o adelantarla). */
  async updateAcceso(actorId: string, id: string, fecha: string) {
    const db = getRequestDb();
    const accesoExpira = this.fechaCaducidad(fecha);
    const [u] = await db
      .select({ plan: schema.usuarios.plan, usuario: schema.usuarios.usuario })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.id, id))
      .limit(1);
    if (!u) throw new NotFoundException("Usuario no encontrado");
    if (u.plan !== "prueba") throw new BadRequestException("Solo las cuentas de prueba y testeo tienen caducidad");
    await db.update(schema.usuarios).set({ accesoExpira }).where(eq(schema.usuarios.id, id));
    await db
      .update(schema.suscripcionesOposicion)
      .set({ fechaFin: accesoExpira })
      .where(and(eq(schema.suscripcionesOposicion.usuarioId, id), eq(schema.suscripcionesOposicion.activa, true)));
    this.logger.log(`Caducidad cambiada por ${actorId}: ${u.usuario ?? id} → ${accesoExpira.toISOString()}`);
    return this.getUsuario(id, true);
  }

  private fechaCaducidad(iso: string): Date {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) throw new BadRequestException("Fecha de caducidad no válida");
    if (fecha.getTime() <= Date.now()) throw new BadRequestException("La fecha de caducidad tiene que ser futura");
    return fecha;
  }

  async updatePlan(id: string, dto: UpdatePlanDto) {
    const db = getRequestDb();
    const [usuario] = await db
      .update(schema.usuarios)
      .set({ plan: dto.plan })
      .where(eq(schema.usuarios.id, id))
      .returning({ id: schema.usuarios.id, email: schema.usuarios.email, plan: schema.usuarios.plan });
    if (!usuario) throw new NotFoundException("Usuario no encontrado");
    return usuario;
  }

  /** Nombre de pila para el saludo, según los datos de pago en Stripe. */
  async nombre(id: string): Promise<{ nombre: string | null }> {
    const subs = await getRequestDb()
      .select({ externa: schema.suscripcionesOposicion.stripeSubscriptionId })
      .from(schema.suscripcionesOposicion)
      .where(eq(schema.suscripcionesOposicion.usuarioId, id));
    for (const { externa } of subs) {
      if (!externa?.startsWith("sub_")) continue;
      const completo = await this.stripe.nombreCliente(externa);
      if (completo) return { nombre: nombreDePila(completo) };
    }
    return { nombre: null };
  }

  /** Correo a un usuario desde info@oponow.com, con copia oculta al buzón. */
  async enviarCorreo(actorId: string, id: string, dto: CorreoUsuarioDto) {
    const [u] = await getRequestDb()
      .select({ email: schema.usuarios.email })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.id, id))
      .limit(1);
    if (!u) throw new NotFoundException("Usuario no encontrado");
    if (!u.email) throw new BadRequestException("Esta cuenta no tiene email");
    if (!(await this.mandar(u.email, dto))) {
      throw new BadGatewayException("No se ha podido enviar el correo. No se ha cambiado nada en la cuenta.");
    }
    this.logger.log(`Correo enviado desde el panel por ${actorId} a ${id}: ${dto.asunto}`);
    return { enviado: true };
  }

  /**
   * Elimina la cuenta y todos sus datos (cuelgan de usuarios con ON DELETE
   * CASCADE). Orden: primero se cancela en Stripe, para que nadie siga
   * pagando sin cuenta; si falla, no se borra nada. El correo sale al final,
   * cuando lo que cuenta ya es cierto; si no se puede enviar, se avisa al
   * administrador, porque la cuenta ya no existe para reintentarlo.
   */
  async eliminarUsuario(actorId: string, id: string, dto: EliminarUsuarioDto) {
    if (actorId === id) throw new BadRequestException("No puedes eliminar tu propia cuenta desde aquí");
    const db = getRequestDb();
    const [u] = await db
      .select({ email: schema.usuarios.email, usuario: schema.usuarios.usuario, rol: schema.usuarios.rol })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.id, id))
      .limit(1);
    if (!u) throw new NotFoundException("Usuario no encontrado");
    if (u.rol === "admin") throw new ConflictException("Es administrador: quítale antes ese rol");
    const esperado = u.email ?? u.usuario ?? id;
    if (dto.confirmacion.trim().toLowerCase() !== esperado.toLowerCase()) {
      throw new BadRequestException("La confirmación no coincide con el email o usuario de la cuenta");
    }
    if (dto.correo && !u.email) throw new BadRequestException("Esta cuenta no tiene email: elimínala sin enviar correo");

    const subs = await db
      .select({ externa: schema.suscripcionesOposicion.stripeSubscriptionId })
      .from(schema.suscripcionesOposicion)
      .where(and(eq(schema.suscripcionesOposicion.usuarioId, id), eq(schema.suscripcionesOposicion.activa, true)));
    for (const { externa } of subs) {
      if (!externa?.startsWith("sub_")) continue;
      try {
        await this.stripe.cancelarYa(externa);
      } catch (e) {
        this.logger.error(`No se pudo cancelar ${externa} al eliminar ${id}: ${e instanceof Error ? e.message : String(e)}`);
        throw new BadGatewayException("No se ha podido cancelar su suscripción en Stripe, así que no se ha eliminado la cuenta. Inténtalo de nuevo.");
      }
    }

    const borradas = await db.delete(schema.usuarios).where(eq(schema.usuarios.id, id)).returning({ id: schema.usuarios.id });
    // Sin la política RLS usuarios_admin_delete, el DELETE no da error: borra 0 filas.
    if (!borradas.length) throw new ConflictException("La base de datos no ha permitido eliminar la cuenta");
    this.logger.log(`Cuenta eliminada desde el panel por ${actorId}: ${id}`);

    const correo = dto.correo && u.email ? ((await this.mandar(u.email, dto.correo)) ? "enviado" : "fallido") : "no-solicitado";
    return { eliminada: true, correo };
  }

  private async mandar(email: string, dto: CorreoUsuarioDto): Promise<boolean> {
    if (!this.correo.configurado) return false;
    const asunto = dto.asunto.replace(/\s+/g, " ").trim();
    try {
      await this.correo.enviarAviso(
        {
          email,
          asunto,
          titulo: asunto,
          parrafos: [saludo(dto.nombre), ...dto.mensaje.split(/\n+/).map((p) => p.trim()).filter(Boolean)],
          motivo: "Has recibido este correo porque tienes o has tenido una cuenta en Oponow.",
        },
        COPIA_OCULTA,
      );
      return true;
    } catch (e) {
      this.logger.error(`No se pudo enviar el correo del panel: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  }

  /**
   * Asigna un rol. Salvaguardas: nadie cambia su propio rol (no puede
   * quedarse fuera por error) y siempre queda al menos un administrador.
   * El cambio se aplica en la siguiente renovación de su sesión (≤ 15 min).
   */
  async updateRol(actorId: string, id: string, rol: Rol) {
    if (actorId === id) throw new BadRequestException("No puedes cambiar tu propio rol");
    const db = getRequestDb();
    const [actual] = await db
      .select({ rol: schema.usuarios.rol, email: schema.usuarios.email })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.id, id))
      .limit(1);
    if (!actual) throw new NotFoundException("Usuario no encontrado");
    if (actual.rol === "admin" && rol !== "admin") {
      const [{ n }] = await db
        .select({ n: count() })
        .from(schema.usuarios)
        .where(and(eq(schema.usuarios.rol, "admin"), ne(schema.usuarios.id, id)));
      if (n === 0) throw new ConflictException("Tiene que quedar al menos un administrador");
    }
    const [usuario] = await db
      .update(schema.usuarios)
      .set({ rol, esAdmin: rol === "admin" })
      .where(eq(schema.usuarios.id, id))
      .returning({ id: schema.usuarios.id, email: schema.usuarios.email, rol: schema.usuarios.rol });
    this.logger.log(`Rol cambiado por ${actorId}: ${actual.email ?? id} ${actual.rol} → ${rol}`);
    return usuario;
  }
}
