// Icono de la pestaña del navegador. Alterna el anillo de Oponow con el símbolo
// y el color de la sección. El navegador no admite SVG animados como icono, así
// que se dibuja en un canvas y se cambia el <link rel="icon">.

export type Simbolo =
  | "inicio" | "temario" | "examen" | "flashcards" | "agenda"
  | "fallos" | "cuenta" | "admin" | "mail";

export interface Seccion {
  simbolo: Simbolo;
  /** Título de la pestaña; null deja el de index.html. */
  titulo: string | null;
  /** Donde hay que concentrarse, la animación se ve una vez y se queda quieta. */
  unaVez?: boolean;
}

const TINTA = "#161826";
const MARCA = "#a99df0";
const COLOR: Record<Simbolo, string> = {
  inicio: MARCA,
  temario: "#9184d9",
  examen: "#e8b45a",
  flashcards: "#6cbcec",
  agenda: "#63cb9b",
  fallos: "#ee8a8f",
  cuenta: "#b9aef5",
  admin: "#b9aef5",
  mail: "#9184d9",
};

export function seccionDe(ruta: string, seccionAdmin: string | null): Seccion {
  if (ruta === "/") return { simbolo: "inicio", titulo: null };
  if (ruta.startsWith("/examen/") || /\/examen$|\/simulacro$/.test(ruta))
    return { simbolo: "examen", titulo: "Examen", unaVez: true };
  if (/\/temario\/[^/]+\/test$/.test(ruta)) return { simbolo: "examen", titulo: "Test", unaVez: true };
  if (/\/temario\/[^/]+$/.test(ruta)) return { simbolo: "temario", titulo: "Temario", unaVez: true };
  if (ruta.endsWith("/temario")) return { simbolo: "temario", titulo: "Temario" };
  if (ruta.endsWith("/flashcards/repaso")) return { simbolo: "flashcards", titulo: "Flashcards", unaVez: true };
  if (ruta.endsWith("/flashcards")) return { simbolo: "flashcards", titulo: "Flashcards" };
  if (ruta.startsWith("/oposiciones")) return { simbolo: "temario", titulo: "Oposiciones" };
  if (ruta === "/fallos") return { simbolo: "fallos", titulo: "Mis fallos" };
  if (ruta === "/agenda") return { simbolo: "agenda", titulo: "Agenda" };
  if (ruta === "/admin")
    return seccionAdmin === "mail"
      ? { simbolo: "mail", titulo: "Mail" }
      : { simbolo: "admin", titulo: "Administración" };
  if (ruta === "/contabilidad") return { simbolo: "admin", titulo: "Contabilidad" };
  if (ruta === "/cuenta") return { simbolo: "cuenta", titulo: "Mi cuenta" };
  if (ruta.startsWith("/checkout")) return { simbolo: "cuenta", titulo: "Suscripción", unaVez: true };
  if (ruta === "/dashboard") return { simbolo: "inicio", titulo: "Panel" };
  if (ruta === "/login") return { simbolo: "inicio", titulo: "Iniciar sesión" };
  if (ruta === "/register") return { simbolo: "inicio", titulo: "Crear cuenta" };
  if (ruta.startsWith("/legal/")) return { simbolo: "inicio", titulo: "Información legal" };
  return { simbolo: "inicio", titulo: null };
}

const LADO = 64;
type Ctx = CanvasRenderingContext2D;

const suave = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const tramo = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

function linea(c: Ctx, puntos: [number, number][], avance = 1) {
  // Dibuja el trazo hasta `avance` (0 a 1) de su longitud.
  let total = 0;
  for (let i = 1; i < puntos.length; i++)
    total += Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]);
  let queda = total * avance;
  if (queda <= 0) return;
  c.beginPath();
  c.moveTo(...puntos[0]);
  for (let i = 1; i < puntos.length && queda > 0; i++) {
    const [x0, y0] = puntos[i - 1];
    const [x1, y1] = puntos[i];
    const largo = Math.hypot(x1 - x0, y1 - y0);
    const k = Math.min(1, queda / largo);
    c.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
    queda -= largo;
  }
  c.stroke();
}

/** El anillo abierto con la cuña, centrado. `giro` en vueltas, `empuje` en px. */
function marca(c: Ctx, color: string, giro: number, empuje: number) {
  c.save();
  c.translate(32, 32);
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 7.5;
  c.save();
  c.translate(-1.5, 0);
  c.rotate(giro * Math.PI * 2);
  c.beginPath();
  c.arc(0, 0, 18.5, 0.36, Math.PI * 2 - 0.36);
  c.stroke();
  c.restore();
  c.beginPath();
  c.moveTo(11 + empuje, -8.7);
  c.lineTo(24 + empuje, 0);
  c.lineTo(11 + empuje, 8.7);
  c.fill();
  c.restore();
}

/** Símbolo de la sección, en tinta sobre el color. `t` de 0 a 1 es su gesto. */
function simbolo(c: Ctx, s: Simbolo, t: number) {
  c.strokeStyle = c.fillStyle = TINTA;
  c.lineWidth = 7;
  switch (s) {
    case "temario": // las líneas del tema se escriben
      linea(c, [[15, 19], [49, 19]], tramo(t, 0, 0.35));
      linea(c, [[15, 32], [49, 32]], tramo(t, 0.3, 0.65));
      linea(c, [[15, 45], [36, 45]], tramo(t, 0.6, 0.9));
      break;
    case "examen": { // cronómetro
      c.lineWidth = 6.5;
      c.beginPath();
      c.arc(32, 32, 18.5, 0, Math.PI * 2);
      c.stroke();
      const a = -Math.PI / 2 + suave(t) * Math.PI * 2;
      linea(c, [[32, 32], [32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10]]);
      break;
    }
    case "flashcards": { // la tarjeta se da la vuelta
      const cara = Math.cos(suave(t) * Math.PI);
      c.save();
      c.translate(32, 32);
      c.scale(Math.max(0.08, Math.abs(cara)), 1);
      c.beginPath();
      c.roundRect(-15, -20, 30, 40, 6);
      if (cara >= 0) c.fill();
      else {
        c.lineWidth = 6;
        c.stroke();
        linea(c, [[-5, 0], [-1, 5], [6, -5]]);
      }
      c.restore();
      break;
    }
    case "agenda": // día marcado en el calendario
      c.beginPath();
      c.roundRect(13, 15, 38, 36, 6);
      c.lineWidth = 6;
      c.stroke();
      c.fillRect(13, 15, 38, 9);
      linea(c, [[24, 37], [30, 43], [41, 31]], tramo(t, 0.15, 0.7));
      break;
    case "fallos": { // el fallo se convierte en acierto
      const sale = tramo(t, 0.25, 0.5);
      if (sale < 1) {
        c.globalAlpha = 1 - sale;
        c.lineWidth = 8;
        linea(c, [[20, 20], [44, 44]]);
        linea(c, [[44, 20], [20, 44]]);
        c.globalAlpha = 1;
      }
      c.lineWidth = 8;
      linea(c, [[16, 33], [27, 44], [48, 20]], tramo(t, 0.45, 0.85));
      break;
    }
    case "cuenta": {
      const y = -4 * Math.sin(t * Math.PI);
      c.beginPath();
      c.arc(32, 23 + y, 9.5, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(32, 53, 18, Math.PI, 0);
      c.fill();
      break;
    }
    case "admin": // barras que suben
      [18, 32, 26].forEach((alto, i) => {
        const h = Math.max(4, alto * suave(tramo(t, i * 0.18, i * 0.18 + 0.5)));
        c.beginPath();
        c.roundRect(14 + i * 13, 48 - h, 10, h, 3);
        c.fill();
      });
      break;
    case "mail":
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(12, 17, 40, 30, 5);
      c.stroke();
      linea(c, [[14, 20], [32, 35], [50, 20]], tramo(t, 0.1, 0.75));
      break;
    case "inicio":
      break;
  }
}

// Un ciclo, en milisegundos: la marca gira, el color de la sección entra desde
// el centro con su símbolo, hace su gesto, se queda, y vuelve la marca.
const GIRO = 1100;
const CAMBIO = 420;
const GESTO = 1100;
const QUIETO = 5000;
const MARCA_QUIETA = 1600;
const FIN_GESTO = GIRO + CAMBIO + GESTO;
const FIN_QUIETO = FIN_GESTO + QUIETO;
const CICLO = FIN_QUIETO + CAMBIO + MARCA_QUIETA;

export function dibujar(c: Ctx, s: Simbolo, ms: number) {
  c.clearRect(0, 0, LADO, LADO);
  c.lineCap = c.lineJoin = "round";
  c.save();
  c.beginPath();
  c.roundRect(0, 0, LADO, LADO, 15);
  c.clip();
  c.fillStyle = TINTA;
  c.fillRect(0, 0, LADO, LADO);

  const g = tramo(ms, 0, GIRO);
  marca(c, MARCA, suave(g), 4 * Math.sin(Math.PI * tramo(ms, GIRO * 0.7, GIRO)));

  if (s !== "inicio") {
    const entra = suave(tramo(ms, GIRO, GIRO + CAMBIO)) * (1 - suave(tramo(ms, FIN_QUIETO, FIN_QUIETO + CAMBIO)));
    if (entra > 0) {
      c.beginPath();
      c.arc(32, 32, 47 * entra, 0, Math.PI * 2);
      c.clip();
      c.fillStyle = COLOR[s];
      c.fillRect(0, 0, LADO, LADO);
      simbolo(c, s, tramo(ms, GIRO + CAMBIO * 0.6, FIN_GESTO));
    }
  }
  c.restore();
}

/** Arranca el icono de una sección. Devuelve la función que lo para. */
export function animarIcono({ simbolo: s, unaVez }: Seccion): () => void {
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = LADO;
  const c = lienzo.getContext("2d");
  if (!c || typeof c.roundRect !== "function") return () => {};

  let enlace = document.querySelector<HTMLLinkElement>("link[data-icono-pestana]");
  if (!enlace) {
    // Fuera los estáticos: si quedan, algunos navegadores prefieren el SVG.
    document.querySelectorAll('link[rel="icon"]').forEach((l) => l.remove());
    enlace = document.createElement("link");
    enlace.rel = "icon";
    enlace.type = "image/png";
    enlace.dataset.iconoPestana = "";
    document.head.append(enlace);
  }
  const destino = enlace;
  let anterior = "";
  const pintar = (ms: number) => {
    dibujar(c, s, ms);
    const url = lienzo.toDataURL("image/png");
    if (url !== anterior) destino.href = anterior = url;
  };

  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reloj: number | undefined;
  let inicio = performance.now();

  const paso = () => {
    const pasado = performance.now() - inicio;
    // En segundo plano o con movimiento reducido, símbolo fijo y sin temporizador.
    if (document.hidden || reducido.matches || (unaVez && pasado >= FIN_GESTO)) return pintar(FIN_GESTO);
    const ms = pasado % CICLO;
    pintar(ms);
    // Solo hay fotogramas mientras algo se mueve; en las pausas, espera.
    const finMovimiento = s === "inicio" ? GIRO : FIN_GESTO;
    const espera =
      ms >= finMovimiento && ms < FIN_QUIETO
        ? FIN_QUIETO - ms
        : ms >= FIN_QUIETO + CAMBIO
          ? CICLO - ms
          : 70;
    reloj = window.setTimeout(paso, espera + 5);
  };
  const reiniciar = () => {
    window.clearTimeout(reloj);
    inicio = performance.now();
    paso();
  };

  reiniciar();
  document.addEventListener("visibilitychange", reiniciar);
  reducido.addEventListener("change", reiniciar);
  return () => {
    window.clearTimeout(reloj);
    document.removeEventListener("visibilitychange", reiniciar);
    reducido.removeEventListener("change", reiniciar);
  };
}
