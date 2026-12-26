import { Type } from "class-transformer";
import { IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from "class-validator";

/** Correo escrito por el equipo desde la ficha de un usuario. */
export class CorreoUsuarioDto {
  @IsString()
  @IsNotEmpty({ message: "Escribe el asunto del correo" })
  @MaxLength(150)
  asunto!: string;

  /** Nombre para el saludo ("Buenas noches, Ana:"). Sin él, solo el saludo. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  nombre?: string;

  /** Sin saludo: lo pone el servidor. Texto plano: cada salto de línea separa un párrafo. */
  @IsString()
  @IsNotEmpty({ message: "Escribe el mensaje del correo" })
  @MaxLength(5000)
  mensaje!: string;
}

export class EliminarUsuarioDto {
  /** El email (o usuario) de la cuenta, escrito a mano para confirmar. */
  @IsString()
  @MaxLength(320)
  confirmacion!: string;

  /** Si viene, se le envía este correo al eliminar la cuenta. */
  @IsOptional()
  @ValidateNested()
  @Type(() => CorreoUsuarioDto)
  correo?: CorreoUsuarioDto;
}
