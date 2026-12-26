import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { animarIcono, seccionDe } from "../lib/icono-pestana";

const TITULO_BASE = document.title;

/** Título e icono animado de la pestaña según la sección. No pinta nada. */
export function PestanaNavegador() {
  const { pathname, search } = useLocation();
  const seccion = seccionDe(pathname, new URLSearchParams(search).get("seccion"));
  const { simbolo, titulo, unaVez } = seccion;

  useEffect(() => {
    document.title = titulo ? `${titulo} · Oponow` : TITULO_BASE;
  }, [titulo]);

  useEffect(() => animarIcono({ simbolo, titulo, unaVez }), [simbolo, titulo, unaVez]);

  return null;
}
