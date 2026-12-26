import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { IsUUID } from "class-validator";
import { AdminService } from "./admin.service";
import { ListUsuariosQueryDto } from "./dto/list-usuarios-query.dto";
import { UpdatePlanDto } from "./dto/update-plan.dto";
import { UpdateRolDto } from "./dto/update-rol.dto";
import { CrearCuentaPruebaDto, UpdateAccesoDto } from "./dto/crear-cuenta-prueba.dto";
import { CorreoUsuarioDto, EliminarUsuarioDto } from "./dto/eliminar-usuario.dto";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermisoGuard, RequierePermiso } from "../auth/guards/permiso.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/strategies/jwt.strategy";

class AsignarOposicionDto {
  @IsUUID()
  oposicionId!: string;
}

// Cada ruta exige un permiso concreto según el rol (ver auth/roles.ts).
@Controller("admin")
@UseGuards(JwtAuthGuard, PermisoGuard)
@RequierePermiso("panel")
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get("resumen")
  @RequierePermiso("ver_estadisticas")
  resumen() {
    return this.adminService.resumen();
  }

  @Get("roles")
  roles(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.roles(user.permisos.includes("ver_usuarios"));
  }

  @Get("contenido")
  @RequierePermiso("ver_contenido")
  contenido() {
    return this.adminService.contenido();
  }

  @Get("usuarios")
  @RequierePermiso("ver_usuarios")
  listUsuarios(@Query() query: ListUsuariosQueryDto) {
    return this.adminService.listUsuarios(query);
  }

  @Post("usuarios/prueba")
  @RequierePermiso("crear_usuarios")
  crearCuentaPrueba(@CurrentUser() user: AuthenticatedUser, @Body() dto: CrearCuentaPruebaDto) {
    return this.adminService.crearCuentaPrueba(user.id, dto);
  }

  @Patch("usuarios/:id/acceso")
  @RequierePermiso("crear_usuarios")
  updateAcceso(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateAccesoDto) {
    return this.adminService.updateAcceso(user.id, id, dto.accesoExpira);
  }

  @Get("usuarios/:id")
  @RequierePermiso("ver_usuarios")
  getUsuario(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.adminService.getUsuario(id, user.permisos.includes("ver_suscripciones"));
  }

  @Patch("usuarios/:id/plan")
  @RequierePermiso("cambiar_plan")
  updatePlan(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdatePlanDto) {
    return this.adminService.updatePlan(id, dto);
  }

  @Get("usuarios/:id/nombre")
  @RequierePermiso("eliminar_usuarios")
  nombre(@Param("id", ParseUUIDPipe) id: string) {
    return this.adminService.nombre(id);
  }

  @Post("usuarios/:id/correo")
  @RequierePermiso("eliminar_usuarios")
  enviarCorreo(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: CorreoUsuarioDto) {
    return this.adminService.enviarCorreo(user.id, id, dto);
  }

  @Delete("usuarios/:id")
  @RequierePermiso("eliminar_usuarios")
  eliminarUsuario(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: EliminarUsuarioDto) {
    return this.adminService.eliminarUsuario(user.id, id, dto);
  }

  @Get("oposiciones")
  @RequierePermiso("asignar_oposiciones")
  oposiciones() {
    return this.adminService.oposiciones();
  }

  @Post("usuarios/:id/oposiciones")
  @RequierePermiso("asignar_oposiciones")
  asignarOposicion(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: AsignarOposicionDto,
  ) {
    return this.adminService.asignarOposicion(user.id, id, dto.oposicionId);
  }

  @Delete("usuarios/:id/oposiciones/:suscripcionId")
  @RequierePermiso("asignar_oposiciones")
  quitarOposicion(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("suscripcionId", ParseUUIDPipe) suscripcionId: string,
  ) {
    return this.adminService.quitarOposicion(user.id, id, suscripcionId);
  }

  @Patch("usuarios/:id/rol")
  @RequierePermiso("asignar_roles")
  updateRol(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateRolDto) {
    return this.adminService.updateRol(user.id, id, dto.rol);
  }
}
