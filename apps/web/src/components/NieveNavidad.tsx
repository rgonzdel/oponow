import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// Nieve de Navidad en la zona de usuario. Cae por detrás de todo: nítida en
// los márgenes y desenfocada y tenue tras la columna de contenido, para que
// el texto se lea siempre. Las tarjetas se vuelven translúcidas mientras
// nieva (ver "Nieve de Navidad" en index.css).

// Fuera a propósito: examen, test, lectura de temas, sesión de flashcards y
// pago, donde un fondo en movimiento distrae.
const PANTALLAS = [
  /^\/dashboard\/?$/,
  /^\/cuenta\/?$/,
  /^\/fallos\/?$/,
  /^\/agenda\/?$/,
  /^\/flashcards\/?$/,
  /^\/oposiciones\/[^/]+\/(flashcards|temario)\/?$/,
];

const ANCHO_CONTENIDO = 1152; // max-w-6xl
const TRANSICION = 70; // px en los que un copo pasa de nítido a desenfocado

/** Del 1 de diciembre al 7 de enero, según el reloj del usuario. */
function esNavidad(hoy = new Date()) {
  const mes = hoy.getMonth();
  return mes === 11 || (mes === 0 && hoy.getDate() <= 7);
}

/** Cristales de seis brazos: posición y largo (0-1) de cada par de ramas. */
const RAMAS = [
  [[0.45, 0.26], [0.7, 0.2]],
  [[0.35, 0.2], [0.58, 0.3], [0.8, 0.14]],
  [[0.62, 0.34]],
];

function lienzo(lado: number) {
  const c = document.createElement("canvas");
  c.width = c.height = lado;
  return c;
}

/** Cada forma se dibuja una sola vez, en versión nítida y desenfocada. */
function crearForma(ramas: number[][]) {
  const nitida = lienzo(96);
  const g = nitida.getContext("2d")!;
  g.translate(48, 48);
  g.strokeStyle = "#fff";
  g.lineWidth = 5;
  g.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -43);
    for (const [pos, largo] of ramas) {
      const y = -43 * pos;
      const l = 43 * largo;
      g.moveTo(-l * 0.87, y - l * 0.5);
      g.lineTo(0, y);
      g.lineTo(l * 0.87, y - l * 0.5);
    }
    g.stroke();
    g.rotate(Math.PI / 3);
  }
  // Desenfoque sumando copias desplazadas en espiral: vale para todos los
  // navegadores (ctx.filter no existe en Safari antiguo).
  const suave = lienzo(144);
  const s = suave.getContext("2d")!;
  const copias = 72;
  s.globalCompositeOperation = "lighter";
  s.globalAlpha = 1 / copias;
  for (let i = 0; i < copias; i++) {
    const d = 13 * Math.sqrt((i + 0.5) / copias);
    const a = i * 2.39996; // ángulo áureo: reparte las copias sin dejar huecos
    s.drawImage(nitida, 24 + Math.cos(a) * d, 24 + Math.sin(a) * d);
  }
  return { nitida, suave };
}

function iniciarNieve(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const formas = RAMAS.map(crearForma);
  let ancho = 0;
  let alto = 0;
  let dpr = 1;
  let antes = 0;
  let frame = 0;

  const nuevoCopo = (desdeArriba: boolean) => {
    const cerca = Math.random() ** 2; // 0 = lejos (pequeño y lento), 1 = cerca
    return {
      x: Math.random() * ancho,
      y: desdeArriba ? -30 : Math.random() * alto,
      radio: 4 + cerca * 9,
      caida: 18 + cerca * 38,
      alfa: 0.25 + cerca * 0.45,
      forma: formas[Math.floor(Math.random() * formas.length)],
      giro: Math.random() * 6.28,
      vGiro: Math.random() - 0.5,
      vaiven: Math.random() * 6.28,
      vVaiven: 0.4 + Math.random() * 0.6,
      amplitud: 8 + Math.random() * 14,
    };
  };
  let copos: ReturnType<typeof nuevoCopo>[] = [];

  const medir = () => {
    const anchoPrevio = ancho;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = window.innerWidth;
    alto = window.innerHeight;
    canvas.width = ancho * dpr;
    canvas.height = alto * dpr;
    if (anchoPrevio) copos.forEach((c) => (c.x *= ancho / anchoPrevio));
    const total = Math.round(Math.max(28, Math.min(120, (ancho * alto) / 13000)));
    copos = Array.from({ length: total }, (_, i) => copos[i] ?? nuevoCopo(false));
  };

  const pintar = (t: number) => {
    const dt = Math.min((t - antes) / 1000, 0.05);
    antes = t;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const mitad = Math.min(ANCHO_CONTENIDO, ancho) / 2;
    copos.forEach((c, i) => {
      c.y += c.caida * dt;
      c.x += 4 * dt;
      c.giro += c.vGiro * dt;
      c.vaiven += c.vVaiven * dt;
      if (c.y > alto + 30 || c.x > ancho + 40) {
        copos[i] = nuevoCopo(true);
        return;
      }
      const x = c.x + Math.sin(c.vaiven) * c.amplitud;
      // 0 en los márgenes, 1 detrás del contenido.
      const dentro = Math.max(0, Math.min(1, (mitad + TRANSICION - Math.abs(x - ancho / 2)) / TRANSICION));
      ctx.setTransform(dpr, 0, 0, dpr, x * dpr, c.y * dpr);
      ctx.rotate(c.giro);
      if (dentro < 1) {
        ctx.globalAlpha = c.alfa * (1 - dentro);
        ctx.drawImage(c.forma.nitida, -c.radio, -c.radio, c.radio * 2, c.radio * 2);
      }
      if (dentro > 0) {
        const r = c.radio * 1.8; // el sprite suave lleva margen para el halo
        ctx.globalAlpha = c.alfa * dentro * 0.5;
        ctx.drawImage(c.forma.suave, -r, -r, r * 2, r * 2);
      }
    });
    frame = requestAnimationFrame(pintar);
  };

  medir();
  window.addEventListener("resize", medir);
  frame = requestAnimationFrame(pintar);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", medir);
  };
}

function Nieve() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const raiz = document.documentElement;
    raiz.dataset.nieve = "";
    const parar = iniciarNieve(ref.current);
    return () => {
      parar();
      delete raiz.dataset.nieve;
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}

export function NieveNavidad() {
  const { pathname } = useLocation();
  if (!esNavidad() || !PANTALLAS.some((p) => p.test(pathname))) return null;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return <Nieve />;
}
