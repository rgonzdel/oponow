// Formato de marca de los correos escritos desde el módulo Mail. Mismos
// colores y estructura que apps/api/src/correo/plantilla-aviso.ts (los avisos
// automáticos): si cambias uno, cambia el otro.
export const CID_CABECERA = "cabecera-oponow@oponow.com";
const WEB = "https://www.oponow.com";
const C = { fondo: "#eef0f8", tarjeta: "#ffffff", cabecera: "#161826", texto: "#292b31", suave: "#595d6c", tenue: "#75798c", borde: "#e4e7f5", acento: "#9184d9", acentoOscuro: "#5d5294" };
const FUENTE = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MOTIVO = "Te escribe el equipo de Oponow. Puedes responder directamente a este correo.";
const escapar = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** `cuerpo` y `cita` son HTML; la cita (mensaje anterior) va fuera de la tarjeta. */
export function htmlOponow({ asunto, titulo, cuerpo, cita }) {
  return `<!doctype html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>${escapar(asunto)}</title>
<style>
  .cuerpo a { color: ${C.acentoOscuro}; }
  @media (max-width: 540px) {
    .contenedor { padding: 16px 10px !important; }
    .cuerpo { padding: 28px 22px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.fondo};-webkit-text-size-adjust:100%;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.fondo};">
    <tr>
      <td align="center" class="contenedor" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:${C.tarjeta};border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:${C.cabecera};padding:0;line-height:0;font-size:0;">
              <a href="${WEB}" style="text-decoration:none;display:block;">
                <img src="cid:${CID_CABECERA}" width="520" alt="Oponow · Preparación de oposiciones" style="display:block;border:0;outline:none;width:100%;max-width:520px;height:auto;color:${C.acento};font-family:${FUENTE};font-size:22px;font-weight:600;line-height:84px;text-indent:32px;" />
              </a>
            </td>
          </tr>
          <tr><td style="height:3px;line-height:3px;font-size:0;background:${C.acento};">&nbsp;</td></tr>
          <tr>
            <td class="cuerpo" style="padding:32px;font-family:${FUENTE};font-size:15px;line-height:1.6;color:${C.texto};">
              ${titulo ? `<h1 style="margin:0 0 14px;font-family:${FUENTE};font-size:22px;line-height:1.3;font-weight:600;color:${C.cabecera};">${escapar(titulo)}</h1>` : ""}${cuerpo}
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
          <tr>
            <td align="center" style="padding:22px 24px 8px;font-family:${FUENTE};font-size:12px;line-height:1.6;color:${C.tenue};">
              <a href="${WEB}" style="color:${C.acentoOscuro};text-decoration:none;font-weight:600;">Oponow</a> · Preparación de oposiciones<br />
              <a href="${WEB}/legal/privacidad" style="color:${C.tenue};text-decoration:underline;">Privacidad</a> ·
              <a href="${WEB}/legal/terminos" style="color:${C.tenue};text-decoration:underline;">Términos</a><br />
              ${escapar(MOTIVO)}
            </td>
          </tr>
          ${cita ? `<tr><td style="padding:20px 8px 0;border-top:1px solid ${C.borde};font-family:${FUENTE};font-size:13px;line-height:1.55;color:${C.suave};">${cita}</td></tr>` : ""}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function textoOponow(texto, cita) {
  return [texto.trim(), "", "—", "Oponow · Preparación de oposiciones · https://www.oponow.com", MOTIVO, ...(cita ? ["", cita.trim()] : [])].join("\n");
}
