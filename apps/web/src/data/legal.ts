// Un bloque es un párrafo o una lista. Dentro del texto, [texto](url) se
// convierte en enlace y las URL sueltas (https://…) también (ver
// components/LegalDocumento.tsx).
export type LegalBloque = string | { lista: string[] };

export interface LegalSeccion {
  titulo: string;
  bloques: LegalBloque[];
}

export interface LegalPagina {
  slug: string;
  titulo: string;
  /** Una frase para <meta name="description"> en el HTML pre-renderizado. */
  descripcion: string;
  actualizado: string;
  secciones: LegalSeccion[];
}

// Los datos del titular se han retirado mientras la web está cerrada.
// PENDIENTE antes de abrir al público: el art. 10 LSSI-CE y el art. 13 RGPD
// exigen identificar aquí al titular (nombre o razón social, NIF y domicilio).
const TITULAR = "en construcción";
const CONTACTO = "info@oponow.com";
const ACTUALIZADO = "15 de octubre de 2026";
const POLITICA_API_GOOGLE =
  "https://developers.google.com/terms/api-services-user-data-policy";

export const LEGAL_PAGINAS: Record<string, LegalPagina> = {
  privacidad: {
    slug: "privacidad",
    titulo: "Política de privacidad",
    descripcion:
      "Qué datos personales recoge Oponow, para qué los usa, qué datos obtiene de Google (inicio de sesión y Google Calendar), con quién los comparte, cuánto tiempo los conserva y cómo ejercer tus derechos.",
    actualizado: ACTUALIZADO,
    secciones: [
      {
        titulo: "1. Responsable del tratamiento",
        bloques: [
          `Responsable del tratamiento de los datos personales que se recogen a través de oponow.com y de la aplicación de Oponow: ${TITULAR}.`,
          `Para cualquier cuestión sobre privacidad o para ejercer tus derechos puedes escribir a ${CONTACTO}.`,
          "Oponow es una plataforma de preparación de oposiciones: temario digital, tests de práctica basados en exámenes oficiales y una agenda de estudio. Esta política explica qué datos personales tratamos para prestar ese servicio.",
        ],
      },
      {
        titulo: "2. Qué datos recogemos y de dónde",
        bloques: [
          "Solo recogemos los datos necesarios para que funcione el servicio. Los obtenemos de ti directamente, de Google si decides usar sus servicios con Oponow y de forma automática cuando usas la plataforma.",
          {
            lista: [
              "Datos de la cuenta: tu correo electrónico y tu contraseña. La contraseña nunca se guarda en claro: solo almacenamos una huella criptográfica (hash Argon2id) que no permite recuperarla.",
              "Inicio de sesión con Google (opcional): el identificador de tu cuenta de Google y tu correo electrónico, junto con la indicación de Google de si está verificado. Google también nos envía tu nombre y tu foto de perfil, pero no los guardamos. Más detalle en la sección «Datos obtenidos de Google».",
              "Verificación en dos pasos por correo: cuando inicias sesión con contraseña desde un navegador o dispositivo nuevo, te enviamos un código de 6 dígitos. Guardamos solo una huella criptográfica del código, su caducidad y el número de intentos. Si lo introduces correctamente, guardamos un identificador aleatorio de ese navegador o dispositivo (y el tipo de navegador que informa) para no volver a pedírtelo durante 30 días.",
              "Datos de sesión: identificadores de sesión (guardados solo como huella criptográfica), el tipo de navegador o dispositivo desde el que entras y las fechas de inicio y caducidad de la sesión.",
              "Datos de estudio: los tests que haces, las respuestas que eliges, si son correctas, tus puntuaciones y las fechas, para mostrarte tu progreso y repasar tus fallos.",
              "Agenda de estudio: las tareas que creas (título, descripción opcional, fecha y si están completadas).",
              "Google Calendar (opcional): si conectas tu calendario, los datos que se describen en la sección «Datos obtenidos de Google».",
              "Suscripción: el plan contratado, la oposición elegida, las fechas de inicio, fin y periodo de prueba, el estado de la suscripción, su identificador en la pasarela de pago y la marca, los cuatro últimos dígitos y la caducidad de la tarjeta. Oponow nunca recibe el número completo de la tarjeta ni su código de seguridad.",
              "Registro de acceso al temario: cuando abres un bloque del temario de pago guardamos la fecha y hora, el bloque consultado, tu dirección IP y tu correo electrónico, para detectar y acreditar usos indebidos del contenido.",
              "Datos técnicos: como cualquier servicio web, nuestros proveedores de alojamiento registran de forma automática datos de las peticiones (dirección IP, fecha y hora, dirección solicitada y tipo de navegador) por motivos de seguridad y funcionamiento.",
            ],
          },
          "No recogemos categorías especiales de datos (salud, ideología, etc.), no usamos herramientas de analítica ni de publicidad y no elaboramos perfiles con fines comerciales.",
        ],
      },
      {
        titulo: "3. Para qué usamos tus datos y con qué base legal",
        bloques: [
          {
            lista: [
              "Crear y gestionar tu cuenta, permitirte iniciar sesión (con contraseña o con Google) y prestarte el servicio contratado (temario, tests, progreso y agenda). Base legal: ejecución del contrato que aceptas al registrarte (art. 6.1.b RGPD).",
              "Proteger tu cuenta con la verificación en dos pasos y mantener tus sesiones seguras. Base legal: ejecución del contrato e interés legítimo en la seguridad del servicio (art. 6.1.b y 6.1.f RGPD).",
              "Sincronizar tus tareas de estudio con Google Calendar, solo si lo activas tú. Base legal: tu consentimiento, que das al conectar el calendario y puedes retirar en cualquier momento (art. 6.1.a RGPD).",
              "Gestionar la suscripción y los cobros. Base legal: ejecución del contrato y cumplimiento de obligaciones legales, como las fiscales (art. 6.1.b y 6.1.c RGPD).",
              "Prevenir el fraude y la redistribución no autorizada del contenido de pago. Base legal: interés legítimo en proteger el contenido y el servicio (art. 6.1.f RGPD).",
              "Enviarte correos necesarios para el servicio, como los códigos de verificación, la confirmación de la contratación, el recordatorio de fin de la prueba gratuita y avisos sobre tu cuenta o tu suscripción. Base legal: ejecución del contrato.",
              "Enviarte comunicaciones comerciales sobre Oponow (novedades, ofertas) solo si nos has dado tu consentimiento o, si ya eres cliente, sobre servicios de Oponow similares a los contratados, como permite el artículo 21 de la Ley 34/2002 (LSSI-CE). Puedes oponerte en cualquier momento, gratis, desde el enlace que incluye cada comunicación o escribiendo a info@oponow.com. Base legal: consentimiento o interés legítimo (art. 6.1.a y 6.1.f RGPD).",
            ],
          },
        ],
      },
      {
        titulo: "4. Datos obtenidos de Google",
        bloques: [
          "Oponow solo accede a datos de Google si tú decides usar alguna de estas dos funciones, que son opcionales: iniciar sesión con tu cuenta de Google y conectar Google Calendar a la agenda de estudio.",
          "Permisos (scopes) que solicita Oponow:",
          {
            lista: [
              "Inicio de sesión con Google: «openid», «email» y «profile». Nos permiten conocer el identificador de tu cuenta de Google, tu correo electrónico y si está verificado. Google incluye también tu nombre y tu foto de perfil, que Oponow no guarda.",
              "Google Calendar: «https://www.googleapis.com/auth/calendar.events», que permite ver y editar eventos de tus calendarios. Oponow solo lo usa sobre tu calendario principal y solo para lo que se describe a continuación. Este permiso solo se solicita si pulsas «Conectar Google Calendar» en la agenda.",
            ],
          },
          "Para qué usamos cada dato:",
          {
            lista: [
              "El identificador de tu cuenta de Google y tu correo sirven para crear tu cuenta de Oponow o para identificarte cuando vuelves a entrar. Si ya tenías una cuenta de Oponow con el mismo correo y Google confirma que está verificado, se vincula a esa cuenta.",
              "Con el permiso de Google Calendar, Oponow crea, actualiza y elimina en tu calendario principal los eventos que corresponden a las tareas de estudio que tú creas, modificas o borras en la agenda de Oponow.",
              "También lee los eventos de tu calendario principal en el rango de fechas que estás viendo (título, fecha y hora de inicio, si duran todo el día y, en los creados por Oponow, el identificador de la tarea) para mostrártelos junto a tus tareas. Esos eventos no se guardan en Oponow: se muestran y se descartan. Lo único que guardamos es el identificador del evento que corresponde a cada tarea creada por Oponow, para poder actualizarlo o borrarlo después.",
            ],
          },
          "Lo que no hacemos con los datos de Google: no los vendemos, no los usamos para publicidad ni para elaborar perfiles, no los usamos para desarrollar ni entrenar modelos de inteligencia artificial y no permitimos que ninguna persona los lea, salvo que nos des tu permiso expreso para un caso concreto (por ejemplo, para resolver una incidencia que nos plantees), cuando sea necesario por seguridad o cuando lo exija la ley.",
          "Con quién se comparten: con nadie, salvo con los proveedores que alojan la plataforma y su base de datos, que actúan como encargados del tratamiento y solo los tratan para prestarnos el servicio (ver la sección «Encargados del tratamiento y transferencias internacionales»), o cuando lo exija la ley.",
          "Cómo se guardan y protegen: el token de acceso a tu Google Calendar (refresh token) se guarda cifrado con AES-256-GCM, con una clave que solo conoce el servidor de Oponow. Los tokens de acceso temporales solo se mantienen en la memoria del servidor mientras son válidos (como máximo, una hora). Todas las comunicaciones con Google y con Oponow van cifradas (HTTPS) y la base de datos aplica controles de acceso por usuario.",
          "Cuánto tiempo se conservan: el identificador de tu cuenta de Google y tu correo, mientras tengas tu cuenta de Oponow. La conexión con Google Calendar (el token cifrado), hasta que la desconectes, revoques el acceso desde Google o elimines tu cuenta; si Google invalida el token, la conexión se borra automáticamente. Los identificadores de los eventos creados por Oponow, mientras exista la tarea correspondiente o tu cuenta.",
          "Cómo revocar el acceso y pedir el borrado:",
          {
            lista: [
              "Desde Oponow: en la agenda, pulsa «Desconectar Google Calendar». Oponow revoca el acceso ante Google y borra la conexión guardada.",
              "Desde tu cuenta de Google, en cualquier momento: https://myaccount.google.com/permissions.",
              `Para que borremos todos los datos obtenidos de Google, o tu cuenta completa, escribe a ${CONTACTO}. Los eventos que Oponow creó en tu calendario son tuyos: puedes borrarlos desde Google Calendar, y se borran también si eliminas la tarea en Oponow mientras el calendario está conectado.`,
            ],
          },
          `El uso y la transferencia a cualquier otra aplicación de la información recibida de las API de Google por parte de Oponow se ajustará a la [Política de datos de usuario de los servicios de API de Google](${POLITICA_API_GOOGLE}), incluidos los requisitos de Uso Limitado.`,
        ],
      },
      {
        titulo: "5. Encargados del tratamiento y transferencias internacionales",
        bloques: [
          "No cedemos tus datos a terceros, salvo obligación legal. Para prestar el servicio utilizamos estos proveedores, que tratan los datos por cuenta de Oponow y bajo contrato de encargo conforme al artículo 28 del RGPD:",
          {
            lista: [
              "Vercel Inc. (Estados Unidos): alojamiento de la web oponow.com.",
              "Render Services, Inc. (Estados Unidos): alojamiento del servidor de la aplicación (api.oponow.com), con servidores en Estados Unidos.",
              "Supabase, Inc. (Estados Unidos): base de datos, alojada en Amazon Web Services en Estados Unidos (región de Oregón).",
              "Hostinger International Ltd. (Unión Europea): correo electrónico de Oponow (info@oponow.com), desde el que se envían los códigos de verificación y los avisos de la cuenta.",
            ],
          },
          "Pagos: Stripe (Stripe Technology Europe, Limited, en Irlanda, y sus empresas del grupo) procesa los pagos de las suscripciones a través de su servicio Link. Con nuestra configuración de pagos, Link actúa como vendedor registrado del pago y trata los datos de pago, facturación y prevención del fraude como responsable independiente, conforme a su propia política de privacidad: https://stripe.com/es/privacy. Oponow solo recibe de Stripe el estado de tu suscripción y su identificador y, para mostrártelos en «Mi cuenta», la marca, los cuatro últimos dígitos y la fecha de caducidad de la tarjeta; nunca el número completo ni el código de seguridad.",
          "Google LLC trata los datos de inicio de sesión con Google y de Google Calendar como responsable independiente, de acuerdo con su propia política de privacidad: https://policies.google.com/privacy.",
          "Algunos de estos proveedores están en Estados Unidos, lo que implica una transferencia internacional de datos. Estas transferencias se realizan con las garantías previstas en el RGPD: el Marco de Privacidad de Datos UE-EE. UU. cuando el proveedor está adherido o, en su defecto, las cláusulas contractuales tipo aprobadas por la Comisión Europea.",
        ],
      },
      {
        titulo: "6. Cuánto tiempo conservamos los datos",
        bloques: [
          {
            lista: [
              "Cuenta, progreso de estudio y agenda: mientras mantengas tu cuenta. Al eliminarla se borran todos los datos asociados a ella.",
              "Sesiones: 30 días desde el último inicio o renovación de la sesión.",
              "Dispositivos de confianza de la verificación en dos pasos: 30 días.",
              "Códigos de verificación: caducan a los 10 minutos y solo valen una vez; el registro del intento (sin el código) se conserva como registro de seguridad mientras exista la cuenta.",
              "Registro de acceso al temario: mientras exista la cuenta, como evidencia frente a usos indebidos del contenido.",
              "Datos de facturación: el tiempo que exija la normativa fiscal y mercantil, aunque elimines tu cuenta.",
              "Registros técnicos de los proveedores de alojamiento: según sus plazos, que en general son de semanas.",
            ],
          },
          "Cuando ya no sean necesarios, los datos se eliminan o se anonimizan.",
        ],
      },
      {
        titulo: "7. Tus derechos",
        bloques: [
          "Puedes ejercer en cualquier momento tus derechos de acceso, rectificación, supresión, oposición, limitación del tratamiento y portabilidad, así como retirar el consentimiento que hayas dado (por ejemplo, para Google Calendar) sin que ello afecte a la licitud del tratamiento anterior.",
          `Para ejercerlos, escribe a ${CONTACTO} desde el correo asociado a tu cuenta, indicando el derecho que quieres ejercer. Si no podemos comprobar tu identidad por ese medio, podremos pedirte información adicional. Te responderemos en el plazo máximo de un mes.`,
          "Si consideras que no hemos tratado tus datos correctamente, puedes presentar una reclamación ante la Agencia Española de Protección de Datos (C/ Jorge Juan, 6, 28001 Madrid, https://www.aepd.es).",
        ],
      },
      {
        titulo: "8. Cookies y almacenamiento en el navegador",
        bloques: [
          "Oponow solo usa cookies técnicas, estrictamente necesarias para el funcionamiento del servicio, que no requieren consentimiento:",
          {
            lista: [
              "oponow_refresh_token: mantiene tu sesión iniciada. Caduca a los 30 días. Es inaccesible para JavaScript (httpOnly) y solo se envía al servidor de autenticación.",
              "oponow_dispositivo: recuerda durante 30 días que ya verificaste este navegador con el código del correo. También es httpOnly.",
            ],
          },
          "No usamos cookies de analítica ni de publicidad. En las pantallas de inicio de sesión, el botón «Continuar con Google» lo proporciona Google, que puede usar sus propias cookies de acuerdo con su política de privacidad.",
          "Más información en la [Política de cookies](/legal/cookies).",
        ],
      },
      {
        titulo: "9. Seguridad",
        bloques: [
          "Aplicamos medidas técnicas y organizativas adecuadas al riesgo: comunicaciones cifradas (HTTPS), contraseñas guardadas con Argon2id, tokens de sesión y de dispositivo guardados solo como huella criptográfica, cifrado AES-256-GCM de los tokens de Google, verificación en dos pasos por correo en dispositivos nuevos y control de acceso en la base de datos para que cada usuario solo pueda acceder a sus propios datos.",
        ],
      },
      {
        titulo: "10. Menores de edad",
        bloques: [
          `Oponow está dirigido a personas mayores de 14 años. Si tienes menos de 14 años no puedes registrarte sin el consentimiento de tus padres o tutores. Si detectamos una cuenta de un menor de 14 años sin ese consentimiento, la eliminaremos. Si eres padre, madre o tutor y crees que tu hijo o hija nos ha facilitado datos, escríbenos a ${CONTACTO}.`,
        ],
      },
      {
        titulo: "11. Cambios en esta política",
        bloques: [
          "Podemos actualizar esta política para reflejar cambios en el servicio o en la normativa. Publicaremos siempre la versión vigente en esta página, con su fecha de última actualización, y te avisaremos por correo o en la propia aplicación si los cambios son relevantes.",
          `Última actualización: ${ACTUALIZADO}.`,
        ],
      },
    ],
  },

  terminos: {
    slug: "terminos",
    titulo: "Términos y condiciones",
    descripcion:
      "Condiciones de uso y de contratación de Oponow, la plataforma de tests para preparar oposiciones: cuenta, precio y pago, prueba gratuita, renovación y cancelación, derecho de desistimiento, uso del contenido, responsabilidad y ley aplicable.",
    actualizado: ACTUALIZADO,
    secciones: [
      {
        titulo: "1. Titular y objeto del servicio",
        bloques: [
          `Titular del servicio Oponow (oponow.com): ${TITULAR}. Contacto: ${CONTACTO}.`,
          "Oponow es una plataforma online para preparar oposiciones practicando con tests: bancos de preguntas tipo test por tema, preguntas de exámenes de convocatorias oficiales, simulacros, flashcards, seguimiento de fallos y progreso, temario digital de apoyo y una agenda de estudio.",
          "Existe un nivel de acceso gratuito limitado y planes de pago con acceso completo a los contenidos de la oposición elegida. Las funciones concretas de cada plan se describen en la página de cada oposición y en la de contratación.",
          "Estos términos regulan el uso de Oponow y, cuando contratas un plan de pago, el contrato entre tú y el titular. Al registrarte o contratar declaras haberlos leído y aceptado. Puedes guardarlos o imprimirlos desde esta página en cualquier momento.",
        ],
      },
      {
        titulo: "2. Registro, inicio de sesión y seguridad de la cuenta",
        bloques: [
          "Para usar Oponow necesitas una cuenta. Puedes crearla con tu correo electrónico y una contraseña, o iniciar sesión con tu cuenta de Google.",
          "Cuando inicias sesión con contraseña desde un navegador o dispositivo nuevo, te enviamos un código de verificación a tu correo electrónico. Ese navegador o dispositivo queda recordado durante 30 días.",
          "Los datos que facilites deben ser veraces. Eres responsable de mantener la confidencialidad de tu contraseña y del acceso a tu correo, y de la actividad que se realice desde tu cuenta. Avísanos en cuanto detectes un uso no autorizado.",
          "La cuenta es personal: no puede compartirse ni cederse a terceros.",
          "Debes ser mayor de 14 años, o contar con el consentimiento de tus padres o tutores, para crear una cuenta. Para contratar un plan de pago debes ser mayor de edad o contar con la autorización de tus padres o tutores.",
        ],
      },
      {
        titulo: "3. Cómo se contrata un plan de pago",
        bloques: [
          "La contratación se hace íntegramente online y en castellano, siguiendo estos pasos:",
          {
            lista: [
              "Eliges la oposición y el ciclo de facturación (mensual o anual) en la página de contratación, donde se muestran el precio total con impuestos, la duración del periodo de prueba y las condiciones de renovación y cancelación.",
              "Aceptas estos términos y confirmas expresamente que el pedido implica una obligación de pago.",
              "Introduces tus datos de pago en el formulario seguro de pago de Stripe. Antes de confirmar puedes revisar y corregir los datos introducidos, o cerrar el formulario sin contratar.",
              "Al confirmar, el contrato queda celebrado. Recibirás por correo electrónico la confirmación de la contratación con sus condiciones, además del recibo y la factura del pago.",
            ],
          },
          "Oponow conserva el registro electrónico de cada contratación (fecha, plan, precio y estado), al que puedes acceder desde tu cuenta y del que te enviaremos copia si nos lo pides.",
        ],
      },
      {
        titulo: "4. Precio, pago y renovación",
        bloques: [
          "El precio de cada plan es el que se muestra en la página de contratación en el momento de contratar, expresado en euros y con el IVA incluido. No hay gastos adicionales.",
          "El pago se realiza con tarjeta u otros medios que admita la pasarela (por ejemplo, Apple Pay o Google Pay). Los pagos se gestionan a través de Link, un servicio de Stripe, que actúa como vendedor registrado del pago («merchant of record»): cobra el precio, calcula e ingresa los impuestos aplicables y te envía directamente el recibo y la factura. Por eso el cargo aparece en tu extracto como «LINK.COM* Oponow» o similar. Al pagar se aplican también las condiciones de compra de Link que se muestran en el formulario de pago.",
          "Oponow es quien te presta el servicio y responde frente a ti de su contenido y funcionamiento en los términos de estas condiciones. Oponow no recibe ni guarda los datos completos de tu tarjeta.",
          "La suscripción se renueva automáticamente al final de cada periodo (mensual o anual) por el mismo periodo, y se cobra el precio vigente al inicio de cada periodo, hasta que la canceles.",
          "Si cambiamos el precio de un plan, te avisaremos por correo con al menos 30 días de antelación a la siguiente renovación. Si no estás de acuerdo, puedes cancelar antes de esa fecha sin coste; si no cancelas, el nuevo precio se aplicará desde la siguiente renovación.",
          "Si un cobro no se puede realizar, la pasarela lo reintentará durante unos días y te avisaremos para que actualices el medio de pago. Si finalmente no se puede cobrar, la suscripción se cancelará y la cuenta pasará al nivel gratuito, sin perder tu historial de estudio.",
        ],
      },
      {
        titulo: "5. Prueba gratuita y cancelación",
        bloques: [
          "La primera contratación de un plan incluye un periodo de prueba gratuito (actualmente de 7 días), durante el cual no se te cobra nada. Si no cancelas antes de que termine, al final de la prueba se cobra automáticamente el primer periodo del ciclo elegido. Te enviaremos un recordatorio por correo unos días antes de que termine la prueba. La prueba se ofrece una sola vez por oposición: si vuelves a contratar la misma oposición, el cobro es inmediato.",
          "Puedes cancelar la suscripción en cualquier momento desde «Mi cuenta», sin penalización ni permanencia. La cancelación impide las renovaciones futuras y surte efecto al final del periodo ya pagado, hasta el cual conservas el acceso. Si cancelas durante la prueba, no se te cobrará nada.",
          "Lo anterior no limita tu derecho de desistimiento, que se explica en el apartado siguiente.",
        ],
      },
      {
        titulo: "6. Derecho de desistimiento",
        bloques: [
          "Si contratas como consumidor, tienes derecho a desistir del contrato en un plazo de 14 días naturales desde el día de la contratación, sin necesidad de justificación y sin ninguna penalización (artículos 102 y 104 del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios).",
          `Para ejercerlo, comunícanos tu decisión de forma inequívoca antes de que venza el plazo: escribiendo a ${CONTACTO} desde el correo de tu cuenta o usando el modelo de formulario que figura más abajo, aunque su uso no es obligatorio.`,
          "Si desistes en plazo, te devolveremos todos los importes que se te hayan cobrado por esa contratación, sin descontar la parte del servicio ya utilizada, en un plazo máximo de 14 días naturales desde que recibamos tu comunicación, por el mismo medio de pago que usaste, sin ningún coste para ti. Desde ese momento dejarás de tener acceso a los contenidos de pago y deberás abstenerte de utilizarlos.",
          "Modelo de formulario de desistimiento (solo debe cumplimentar y enviar el presente formulario si desea desistir del contrato):",
          {
            lista: [
              `A la atención de: Oponow (datos del titular ${TITULAR}). Correo electrónico: ${CONTACTO}.`,
              "Por la presente le comunico/comunicamos (*) que desisto de mi/desistimos de nuestro (*) contrato de prestación del siguiente servicio (*): suscripción a Oponow — [oposición y plan].",
              "Pedido el/recibido el (*): [fecha de la contratación].",
              "Nombre del consumidor y usuario o de los consumidores y usuarios.",
              "Domicilio del consumidor y usuario o de los consumidores y usuarios.",
              "Firma del consumidor y usuario o de los consumidores y usuarios (solo si el presente formulario se presenta en papel).",
              "Fecha.",
              "(*) Táchese lo que no proceda.",
            ],
          },
        ],
      },
      {
        titulo: "7. Uso permitido y uso prohibido",
        bloques: [
          "El acceso a los contenidos es personal, intransferible y para tu estudio. Te comprometes a usar Oponow de buena fe y conforme a la ley y a estos términos. En particular, queda prohibido:",
          {
            lista: [
              "Compartir tu cuenta, ceder tus credenciales o permitir el acceso de terceros.",
              "Copiar, descargar de forma masiva, capturar, redistribuir, revender, publicar o poner a disposición de terceros los contenidos de pago (preguntas, explicaciones, flashcards, temario, simulacros), total o parcialmente, gratis o a cambio de un precio.",
              "Extraer contenidos de forma automatizada (robots, scrapers u otras herramientas) o utilizarlos para entrenar, ajustar o alimentar sistemas de inteligencia artificial.",
              "Intentar acceder a cuentas o datos de otros usuarios, eludir las medidas de seguridad o de control de acceso, realizar ingeniería inversa o sobrecargar deliberadamente la plataforma.",
              "Usar Oponow para fines ilícitos o que perjudiquen a otros usuarios, al titular o a terceros.",
            ],
          },
          "Para proteger el contenido, Oponow registra internamente (correo electrónico y dirección IP) el acceso a cada bloque de temario, tal y como se describe en la [Política de privacidad](/legal/privacidad).",
          "Si incumples este apartado, podremos suspender o cancelar tu cuenta tras avisarte por correo, salvo que la gravedad del incumplimiento (por ejemplo, la redistribución masiva del contenido o un ataque a la plataforma) justifique la suspensión inmediata. Si la cuenta se cancela por un incumplimiento grave imputable a ti, no se devolverá la parte del periodo ya pagado, sin perjuicio de los derechos que te reconozca la ley y de las acciones legales que procedan.",
        ],
      },
      {
        titulo: "8. Naturaleza del contenido",
        bloques: [
          "Los tests, explicaciones, flashcards y el temario de Oponow son material de práctica y apoyo al estudio elaborado por Oponow. No son publicaciones oficiales ni sustituyen a la convocatoria, a sus bases, al programa oficial ni al texto de las normas publicado en el Boletín Oficial del Estado o en el boletín autonómico correspondiente, que prevalecen siempre. Te corresponde consultar la convocatoria vigente de tu oposición.",
          "Las preguntas de legislación se redactan a partir del texto consolidado de las normas publicado por el BOE en la fecha de su elaboración. Las normas cambian y puede transcurrir un tiempo hasta que una reforma se refleje en la plataforma.",
          "Las preguntas de exámenes de convocatorias anteriores se reproducen con fines de preparación, indicando su procedencia, y se presentan tal y como figuraron en el examen y en la plantilla de respuestas publicada; pueden no reflejar cambios normativos posteriores al examen.",
          `Ponemos el máximo cuidado en la exactitud de los contenidos, pero pueden contener errores. Si encuentras uno, escríbenos a ${CONTACTO}: lo revisaremos y, si procede, lo corregiremos.`,
          "Oponow es una herramienta de preparación: el resultado de cualquier proceso selectivo depende de muchos factores ajenos a la plataforma, por lo que no podemos garantizar que apruebes ni la obtención de una plaza.",
        ],
      },
      {
        titulo: "9. Disponibilidad del servicio",
        bloques: [
          "Trabajamos para que Oponow esté disponible de forma continua, pero puede haber interrupciones puntuales por mantenimiento, actualizaciones, fallos de nuestros proveedores técnicos o causas de fuerza mayor. Cuando sea posible, avisaremos con antelación de las interrupciones programadas.",
          "Podemos mejorar, actualizar o modificar las funciones y los contenidos de la plataforma. Si un cambio supone una reducción sustancial del servicio contratado, te avisaremos con antelación y podrás cancelar y obtener la devolución de la parte proporcional del periodo pagado y no disfrutado.",
        ],
      },
      {
        titulo: "10. Responsabilidad",
        bloques: [
          "El titular responde del correcto cumplimiento del contrato en los términos previstos por la ley. Si el servicio no se presta conforme a lo contratado, puedes exigir que se ponga en conformidad, una reducción proporcional del precio o la resolución del contrato, de acuerdo con la normativa de consumidores.",
          "Oponow no responde de los daños derivados del uso de la plataforma contrario a estos términos, de la falta de diligencia del usuario en la custodia de sus credenciales, de las decisiones que el usuario tome basándose exclusivamente en los contenidos sin consultar la normativa y la convocatoria oficiales, ni de las interrupciones causadas por terceros ajenos a su control o por fuerza mayor.",
          "Nada de lo dispuesto en estos términos excluye ni limita la responsabilidad del titular en los casos en que la ley no permite excluirla o limitarla, ni los derechos que te reconoce como consumidor la normativa vigente, que prevalecerá en caso de contradicción.",
        ],
      },
      {
        titulo: "11. Propiedad intelectual",
        bloques: [
          "Los contenidos propios de Oponow (redacción de las preguntas y explicaciones, flashcards, resúmenes, selección y estructura de los bancos de preguntas, diseño, marca y software) están protegidos por la normativa de propiedad intelectual e industrial. La suscripción te concede únicamente una licencia personal, no exclusiva e intransferible para su uso con fines de estudio mientras dure tu acceso, sin cesión de ningún otro derecho.",
          "Las normas legales y reglamentarias y los actos de los organismos públicos no son objeto de propiedad intelectual (artículo 13 del texto refundido de la Ley de Propiedad Intelectual). Más información en el [Aviso legal](/legal/aviso-legal).",
        ],
      },
      {
        titulo: "12. Integración con Google Calendar",
        bloques: [
          "La agenda de estudio puede conectarse, si tú lo decides, a tu Google Calendar para que tus tareas de estudio aparezcan en tu calendario y para ver tus eventos junto a ellas. La conexión es opcional y puedes desconectarla en cualquier momento desde la agenda o desde https://myaccount.google.com/permissions.",
          "Lo que hace Oponow con los datos de Google se explica en la [Política de privacidad](/legal/privacidad), en la sección «Datos obtenidos de Google».",
        ],
      },
      {
        titulo: "13. Baja de la cuenta",
        bloques: [
          `Puedes pedir la eliminación de tu cuenta en cualquier momento desde «Mi cuenta» o escribiendo a ${CONTACTO}. Si tienes una suscripción activa, se cancelará. Al eliminar la cuenta se borran tus datos, salvo los que debamos conservar por obligación legal, tal y como se indica en la [Política de privacidad](/legal/privacidad).`,
        ],
      },
      {
        titulo: "14. Modificación de estos términos",
        bloques: [
          "Podemos actualizar estos términos para reflejar cambios en el servicio o en la normativa. Publicaremos siempre la versión vigente en esta página con su fecha. Si los cambios afectan a tu suscripción, te los comunicaremos por correo con al menos 30 días de antelación; si no estás de acuerdo, podrás cancelar antes de que entren en vigor sin coste. Las condiciones aplicables a cada contratación son las vigentes en el momento en que se realizó, hasta que entren en vigor las nuevas.",
        ],
      },
      {
        titulo: "15. Reclamaciones, ley aplicable y jurisdicción",
        bloques: [
          `Si tienes cualquier queja o reclamación, escríbenos a ${CONTACTO}. Te responderemos lo antes posible y, en todo caso, en el plazo máximo de un mes.`,
          "Si no quedas satisfecho, puedes acudir a los servicios de consumo de tu comunidad autónoma o de tu ayuntamiento, o al sistema arbitral de consumo si ambas partes aceptan someterse a él.",
          "Estos términos se rigen por la ley española. Si eres consumidor, para cualquier controversia serán competentes los juzgados y tribunales de tu domicilio, y conservas la protección que te otorguen las normas imperativas del país en el que residas.",
          "Si alguna cláusula de estos términos fuera declarada nula, el resto seguirá siendo válido.",
          `Última actualización: ${ACTUALIZADO}.`,
        ],
      },
    ],
  },

  "aviso-legal": {
    slug: "aviso-legal",
    titulo: "Aviso legal",
    descripcion: "Datos identificativos del titular de Oponow, propiedad intelectual y responsabilidad sobre el contenido.",
    actualizado: ACTUALIZADO,
    secciones: [
      {
        titulo: "1. Datos identificativos",
        bloques: [
          `En cumplimiento del artículo 10 de la Ley 34/2002, de 11 de julio, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), se facilitan los datos del titular de este sitio web (oponow.com): ${TITULAR}. Para cualquier consulta puede escribirse a ${CONTACTO}.`,
        ],
      },
      {
        titulo: "2. Objeto",
        bloques: [
          "Oponow es una plataforma online para preparar oposiciones practicando con tests: bancos de preguntas por tema, preguntas de exámenes de convocatorias oficiales, simulacros, flashcards y seguimiento del progreso, con temario digital de apoyo.",
          "El acceso y uso de este sitio web atribuye la condición de usuario e implica la aceptación de las condiciones incluidas en este Aviso legal, en la [Política de privacidad](/legal/privacidad), en la [Política de cookies](/legal/cookies) y en los [Términos y condiciones](/legal/terminos).",
        ],
      },
      {
        titulo: "3. Propiedad intelectual e industrial",
        bloques: [
          "El diseño y el software de la plataforma, la marca y el logotipo de Oponow, y los contenidos elaborados por Oponow (la redacción de las preguntas, opciones y explicaciones, las flashcards, los resúmenes y la selección, estructura y presentación de los bancos de preguntas y del temario) son titularidad de Oponow o de sus licenciantes y están protegidos por la normativa de propiedad intelectual e industrial.",
          "«No son objeto de propiedad intelectual las disposiciones legales o reglamentarias y sus correspondientes proyectos, las resoluciones de los órganos jurisdiccionales y los actos, acuerdos, deliberaciones y dictámenes de los organismos públicos» (artículo 13 del texto refundido de la Ley de Propiedad Intelectual, aprobado por el Real Decreto Legislativo 1/1996). Al amparo de este precepto, Oponow reproduce el texto de normas publicadas en el BOE y las preguntas de exámenes de convocatorias publicadas por los organismos convocantes, indicando su procedencia. Oponow no reclama ningún derecho sobre esos textos oficiales.",
          "Si eres titular de derechos sobre algún contenido publicado en Oponow y consideras que su uso no está amparado por la ley, escríbenos a info@oponow.com indicando el contenido y el derecho afectado: lo revisaremos con rapidez y, si procede, lo retiraremos.",
          "Queda prohibida la reproducción, distribución, comunicación pública, transformación o extracción, total o parcial, de los contenidos propios de Oponow sin autorización expresa, salvo el uso personal de estudio que permite la suscripción y los usos que autorice la ley.",
        ],
      },
      {
        titulo: "4. Responsabilidad",
        bloques: [
          "Los contenidos de Oponow son material de práctica y apoyo al estudio. No constituyen una fuente oficial: la convocatoria, las bases, el programa y el texto de las normas publicados en el BOE (o en el boletín autonómico correspondiente) prevalecen siempre.",
          "Oponow pone el máximo cuidado en la exactitud y actualización de los contenidos, pero no puede garantizar la ausencia total de errores ni el resultado de ningún proceso selectivo. No responde de las decisiones que el usuario tome basándose exclusivamente en los contenidos sin contrastarlos con la normativa y la convocatoria oficiales, ni de los daños causados por un uso de la plataforma contrario a la ley o a los [Términos y condiciones](/legal/terminos).",
          "Lo anterior se entiende sin perjuicio de la responsabilidad que, conforme a la ley, no pueda excluirse o limitarse, y de los derechos que la normativa de consumidores reconoce a los usuarios.",
        ],
      },
      {
        titulo: "5. Enlaces a sitios de terceros",
        bloques: [
          "Oponow puede incluir enlaces a sitios de terceros, como el BOE o las sedes de los organismos convocantes, para facilitar la consulta de las fuentes oficiales. Oponow no controla esos sitios ni responde de sus contenidos, salvo que, teniendo conocimiento efectivo de que un contenido enlazado es ilícito, no retire el enlace con diligencia (artículo 17 de la Ley 34/2002, LSSI-CE).",
        ],
      },
      {
        titulo: "6. Legislación aplicable",
        bloques: [
          "Este sitio web se rige por la legislación española. Las controversias con usuarios consumidores se someterán a los juzgados y tribunales de su domicilio.",
          `Última actualización: ${ACTUALIZADO}.`,
        ],
      },
    ],
  },

  cookies: {
    slug: "cookies",
    titulo: "Política de cookies",
    descripcion: "Qué cookies usa Oponow (solo técnicas, sin analítica ni publicidad) y cómo gestionarlas.",
    actualizado: ACTUALIZADO,
    secciones: [
      {
        titulo: "1. Qué son las cookies",
        bloques: [
          "Las cookies son pequeños archivos que un sitio web guarda en el navegador del usuario. Oponow utiliza un enfoque minimalista: no usa cookies de publicidad ni de seguimiento.",
        ],
      },
      {
        titulo: "2. Cookies que utilizamos",
        bloques: [
          "Solo usamos cookies técnicas, estrictamente necesarias para prestar el servicio, que no requieren consentimiento según el artículo 22.2 de la LSSI-CE:",
          {
            lista: [
              "oponow_refresh_token: mantiene tu sesión iniciada. Caduca a los 30 días. Es httpOnly (inaccesible para JavaScript) y solo se envía al servidor de autenticación de Oponow.",
              "oponow_dispositivo: recuerda durante 30 días que ya verificaste este navegador con el código enviado a tu correo, para no pedírtelo en cada inicio de sesión. También es httpOnly.",
            ],
          },
          "No usamos cookies de analítica ni de publicidad. Si en el futuro se incorporan, se actualizará este texto y se pedirá el consentimiento correspondiente antes de instalarlas.",
          "En las pantallas de inicio de sesión, el botón «Continuar con Google» lo carga Google, que puede usar sus propias cookies según su política: https://policies.google.com/technologies/cookies.",
        ],
      },
      {
        titulo: "3. Cómo desactivar las cookies",
        bloques: [
          "Puedes configurar tu navegador para bloquear o eliminar las cookies. Al ser cookies estrictamente necesarias, bloquearlas impedirá mantener la sesión iniciada y hará que se te pida el código de verificación en cada inicio de sesión.",
          `Última actualización: ${ACTUALIZADO}.`,
        ],
      },
    ],
  },
};
