"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, MessageCircle } from "lucide-react";
import {
  RUBROS,
  VALORES_EJEMPLO,
  calcular,
  conPuntos,
  leerNumero,
  pesos,
  whatsappArgentino,
  type Campo,
  type Valores,
} from "@/lib/calculadora";
import { InvitacionPetra } from "@/components/invitacion-petra";
import { URL_PRIVACIDAD, URL_REGISTRARME } from "@/lib/enlaces";

/*
 * La calculadora de precio por invitado y el pedido "¿Te mandamos este presupuesto por WhatsApp?".
 * El resultado se ve al instante, sin pedir datos. Lo que escribiste queda en este navegador (no viaja a ningún lado
 * hasta que mandás el pedido). Los UTM y de dónde llegaste se guardan al entrar y viajan con el pedido.
 */

const GUARDADO = "petra-calc";
const ORIGEN = "petra-calc-origen";
const CONTADO = "petra-calc-contado";
const LISTO = "petra-calc-listo";

type Origen = { utm_source: string; utm_medium: string; utm_campaign: string; referrer: string };

const FILAS: { campo: Campo; etiqueta: string; ayuda?: string; prefijo?: string; sufijo?: string; decimal?: boolean }[] =
  [
    { campo: "inv", etiqueta: "Invitados" },
    { campo: "com", etiqueta: "Comida", ayuda: "por invitado", prefijo: "$" },
    { campo: "beb", etiqueta: "Bebida", ayuda: "por invitado", prefijo: "$" },
    { campo: "per", etiqueta: "Personal", ayuda: "total del evento", prefijo: "$" },
    { campo: "alq", etiqueta: "Vajilla, alquileres y traslados", ayuda: "total del evento", prefijo: "$" },
    { campo: "otr", etiqueta: "Otros costos fijos", ayuda: "total del evento", prefijo: "$" },
    { campo: "mar", etiqueta: "Margen que querés ganar", ayuda: "sobre el precio final", sufijo: "%", decimal: true },
  ];

/** El paso a paso: una pregunta por pantalla, en el orden de FILAS. */
const PREGUNTAS: Record<Campo, { pregunta: string; ayuda: string }> = {
  inv: { pregunta: "¿Cuántos invitados tiene el evento?", ayuda: "Pensá en una fiesta típica tuya." },
  com: { pregunta: "¿Cuánto te cuesta la comida por invitado?", ayuda: "Lo que gastás vos, no lo que cobrás." },
  beb: { pregunta: "¿Y la bebida por invitado?", ayuda: "Si no das bebida, poné 0." },
  per: { pregunta: "¿Cuánto pagás de personal?", ayuda: "En total, por todo el evento." },
  alq: { pregunta: "¿Vajilla, alquileres y traslados?", ayuda: "En total, por todo el evento." },
  otr: { pregunta: "¿Algún otro costo fijo?", ayuda: "Si no tenés, dejalo en 0." },
  mar: { pregunta: "¿Qué margen querés ganar?", ayuda: "Sobre el precio final, no sobre el costo." },
};

/** El precio grande: al aparecer corre desde 0 (menos de un segundo); después sigue lo que escribís. */
function PrecioQueCorre({ valor }: { valor: number }) {
  const [mostrado, setMostrado] = useState(valor);
  const corrio = useRef(false);
  useEffect(() => {
    if (corrio.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      corrio.current = true;
      const t = setTimeout(() => setMostrado(valor), 0);
      return () => clearTimeout(t);
    }
    corrio.current = true;
    const inicio = performance.now();
    let cuadro = 0;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / 900);
      setMostrado(valor * (1 - Math.pow(1 - t, 3)));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [valor]);
  return <>{pesos(mostrado)}</>;
}

// localStorage y sessionStorage pueden fallar (navegación privada, sitio bloqueado): nunca frenan la calculadora.
function leer<T>(almacen: "local" | "session", clave: string): T | null {
  try {
    const s = (almacen === "local" ? window.localStorage : window.sessionStorage).getItem(clave);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}
function guardar(almacen: "local" | "session", clave: string, valor: unknown) {
  try {
    (almacen === "local" ? window.localStorage : window.sessionStorage).setItem(clave, JSON.stringify(valor));
  } catch {}
}

/** Manda a la landing: "calculo" (una vez por visita) o el pedido. */
async function mandar(cuerpo: object): Promise<{ ok?: boolean; error?: string }> {
  const r = await fetch("/api/calculadora", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  return (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
}

const entrada =
  "h-[46px] w-full rounded-[12px] border-[1.5px] border-line bg-surface px-3.5 text-right text-[16px] font-semibold text-ink tabular-nums outline-none focus:border-azul focus:ring-[3px] focus:ring-azul/30";

export function Calculadora() {
  const [valores, setValores] = useState<Valores>(VALORES_EJEMPLO);
  const tocado = useRef(false);
  // El paso a paso (pedido de Rodri: "mostrá la información de a poco"): una pregunta por vez y, al final, el
  // presupuesto. Quien ya lo terminó en este navegador vuelve directo al presupuesto.
  const [paso, setPaso] = useState(0);
  const terminado = paso >= FILAS.length;
  useEffect(() => {
    if (!leer<boolean>("local", LISTO)) return;
    const t = setTimeout(() => setPaso(FILAS.length), 0);
    return () => clearTimeout(t);
  }, []);

  // Al entrar: lo que había escrito antes en este navegador y de dónde llegó (UTM y referrer), una vez por visita.
  useEffect(() => {
    const previos = leer<Partial<Valores>>("local", GUARDADO);
    if (previos) {
      const t = setTimeout(() => setValores((v) => ({ ...v, ...previos })), 0);
      return () => clearTimeout(t);
    }
  }, []);
  useEffect(() => {
    if (leer<Origen>("session", ORIGEN)) return;
    const q = new URLSearchParams(window.location.search);
    let referrer = "";
    try {
      if (document.referrer && new URL(document.referrer).host !== window.location.host) referrer = document.referrer;
    } catch {}
    guardar("session", ORIGEN, {
      utm_source: q.get("utm_source") ?? "",
      utm_medium: q.get("utm_medium") ?? "",
      utm_campaign: q.get("utm_campaign") ?? "",
      referrer,
    } satisfies Origen);
  }, []);

  const resultado = useMemo(() => calcular(valores), [valores]);

  const contarUnaVez = () => {
    if (leer<boolean>("session", CONTADO)) return;
    guardar("session", CONTADO, true);
    void mandar({ tipo: "calculo" }).catch(() => {});
  };
  const terminar = () => {
    guardar("local", LISTO, true);
    contarUnaVez();
    setPaso(FILAS.length);
    requestAnimationFrame(() =>
      document.getElementById("calculadora")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const cambiar = (campo: Campo, valor: string) => {
    setValores((v) => {
      const nuevos = { ...v, [campo]: valor };
      guardar("local", GUARDADO, nuevos);
      return nuevos;
    });
    // "calculo_realizado": una vez por visita, la primera vez que cambia un número.
    if (!tocado.current) {
      tocado.current = true;
      contarUnaVez();
    }
  };
  // Al salir del campo, el número con sus puntos ("150000" → "150.000"). El margen queda como está.
  const prolijar = (campo: Campo) => {
    if (campo === "mar") return;
    setValores((v) => ({ ...v, [campo]: conPuntos(leerNumero(v[campo])) }));
  };

  const ok = !("error" in resultado);
  const total = ok ? resultado.total || 1 : 1;

  // El recorrido (pedido de Rodri): 1, simular; 2, crear la cuenta; 3, si quiere, que lo contactemos. En el celular,
  // mientras la invitación a crear la cuenta todavía está más abajo, una barra fija lleva a crearla con el precio a la vista.
  const presupuesto = useRef<HTMLElement>(null);
  const invitacion = useRef<HTMLDivElement>(null);
  const [invitacionMasAbajo, setInvitacionMasAbajo] = useState(false);
  useEffect(() => {
    const el = invitacion.current;
    if (!el || !("IntersectionObserver" in window)) return;
    // Solo mientras está más abajo: cuando la ve, o ya la pasó (está en el paso 3), la barra no aparece.
    const obs = new IntersectionObserver(
      ([e]) => setInvitacionMasAbajo(!e.isIntersecting && e.boundingClientRect.top > 0),
      { threshold: 0.3 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [terminado]);

  if (!terminado)
    return (
      <div className="mt-8 flex max-w-[560px] flex-col gap-5 sm:mt-10">
      <PasoAPaso
        paso={paso}
        valores={valores}
        cambiar={cambiar}
        prolijar={prolijar}
        atras={() => setPaso((p) => Math.max(0, p - 1))}
        siguiente={() => (paso + 1 >= FILAS.length ? terminar() : setPaso(paso + 1))}
        verEjemplo={terminar}
        error={paso === FILAS.length - 1 || FILAS[paso].campo === "inv" ? ("error" in resultado ? resultado.error : null) : null}
      />
      </div>
    );

  return (
    <>
    <Recorrido />
    <div
      id="calculadora"
      className="mt-5 grid scroll-mt-4 items-start gap-5 sm:mt-6 md:gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]"
    >
      {/* Izquierda: el presupuesto y, plegados debajo, los números para cambiarlo. */}
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
        <aside
          ref={presupuesto}
          id="presupuesto"
          aria-label="Tu presupuesto"
          className="calc-entrar order-1 overflow-hidden lg:order-none rounded-[18px] border border-line bg-surface-raised shadow-[0_24px_48px_-28px_#2a457373]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3 bg-marino px-[clamp(18px,2.4vw,28px)] py-[18px] text-on-marino">
            <b className="font-display text-[20px] font-semibold">Presupuesto</b>
            <span className="text-[14px] text-on-marino-muted">
              {ok ? `${conPuntos(resultado.invitados)} ${resultado.invitados === 1 ? "invitado" : "invitados"}` : "—"}
            </span>
          </div>
          <div aria-live="polite" className="bg-azul-soft px-[clamp(18px,2.4vw,28px)] py-[clamp(20px,3vw,32px)]">
            <p className="text-[14px] font-semibold text-ink-muted">Precio sugerido por invitado</p>
            {ok ? (
              <>
                <p className="my-2 font-display text-[clamp(44px,7vw,76px)] leading-none font-semibold whitespace-nowrap text-ink tabular-nums">
                  <PrecioQueCorre valor={resultado.precioPorInvitado} />
                </p>
                <p className="font-medium text-ink">
                  Total del evento: <strong>{pesos(resultado.total)}</strong>
                </p>
              </>
            ) : (
              <p role="alert" className="my-2 font-display text-[clamp(22px,3vw,28px)] font-semibold text-[#b3261e]">
                {resultado.error}
              </p>
            )}
          </div>
          <dl className="px-[clamp(18px,2.4vw,28px)] pt-2 pb-1">
            {[
              ["Comida y bebida", ok ? pesos(resultado.comidaYBebida) : "—"],
              ["Costos fijos", ok ? pesos(resultado.fijos) : "—"],
              ["Costo total", ok ? pesos(resultado.costo) : "—"],
              ["Costo por invitado", ok ? pesos(resultado.costoPorInvitado) : "—"],
              ["Tu ganancia", ok ? pesos(resultado.ganancia) : "—"],
            ].map(([dt, dd], i) => (
              <div key={dt} className="flex justify-between gap-4 border-b border-dashed border-line py-[11px]">
                <dt className="text-ink-muted">{dt}</dt>
                <dd className={`font-semibold whitespace-nowrap tabular-nums ${i === 4 ? "text-azul-text" : ""}`}>{dd}</dd>
              </div>
            ))}
          </dl>
          <div className="px-[clamp(18px,2.4vw,28px)] pt-3.5 pb-[22px]">
            <p className="mb-2 text-[14px] text-ink-muted">Cómo se reparte lo que cobrás</p>
            <div aria-hidden="true" className="flex h-3.5 overflow-hidden rounded-full bg-line">
              {(
                [
                  [ok ? resultado.comidaYBebida : 0, "bg-azul"],
                  [ok ? resultado.fijos : 0, "bg-marino"],
                  [ok ? resultado.ganancia : 0, "bg-dorado"],
                ] as const
              ).map(([valor, color]) => (
                <i
                  key={color}
                  className={`block h-full transition-[width] duration-300 ease-out motion-reduce:transition-none ${color}`}
                  style={{ width: `${(Math.max(0, valor) / total) * 100}%` }}
                />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-ink-muted">
              {(
                [
                  ["Comida y bebida", "bg-azul"],
                  ["Costos fijos", "bg-marino"],
                  ["Ganancia", "bg-dorado"],
                ] as const
              ).map(([t, c]) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className={`size-2.5 rounded-[3px] ${c}`} />
                  {t}
                </span>
              ))}
            </div>
          </div>
        </aside>

        {/* Los números, plegados: ya los cargó en el paso a paso; quedan a mano para ajustar sin tapar los pasos 2 y 3. */}
        <details
          style={{ "--demora": "1.2s" } as React.CSSProperties}
          className="calc-entrar group order-4 rounded-[18px] border border-line bg-surface-raised lg:order-none"
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-[clamp(18px,2.4vw,28px)] py-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
            Cambiar mis números
            <span aria-hidden="true" className="text-[20px] text-ink-muted transition-transform group-open:rotate-45">+</span>
          </summary>
      <form
        onSubmit={(e) => e.preventDefault()}
        autoComplete="off"
        className="rounded-b-[18px] border-t border-line px-[clamp(18px,2.4vw,28px)] pt-1 pb-[clamp(18px,2.4vw,28px)]"
      >
        <p className="mt-3 mb-3.5 text-[14px] text-ink-muted">El precio cambia mientras escribís.</p>
        {FILAS.map((f) => (
          <div
            key={f.campo}
            className="grid grid-cols-[minmax(0,1fr)_132px] items-center gap-3 border-t border-line py-2.5 sm:grid-cols-[minmax(0,1fr)_168px]"
          >
            <label htmlFor={`calc-${f.campo}`} className="font-medium text-ink">
              {f.etiqueta}
              {f.ayuda && <span className="block text-[13px] font-normal text-ink-muted">{f.ayuda}</span>}
            </label>
            <div className="relative">
              {f.prefijo && (
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[15px] text-ink-muted">
                  {f.prefijo}
                </span>
              )}
              <input
                id={`calc-${f.campo}`}
                inputMode={f.decimal ? "decimal" : "numeric"}
                value={valores[f.campo]}
                onChange={(e) => cambiar(f.campo, e.target.value)}
                onBlur={() => prolijar(f.campo)}
                className={`${entrada} ${f.prefijo ? "pl-7" : ""} ${f.sufijo ? "pr-8" : ""}`}
              />
              {f.sufijo && (
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[15px] text-ink-muted">
                  {f.sufijo}
                </span>
              )}
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            setValores(VALORES_EJEMPLO);
            guardar("local", GUARDADO, VALORES_EJEMPLO);
          }}
          className="mt-3 min-h-11 text-[14px] font-semibold text-azul-text hover:underline hover:underline-offset-4"
        >
          Volver a los valores de ejemplo
        </button>
      </form>
        </details>
      </div>

      {/* Derecha (abajo en el celular): paso 2, crear la cuenta, y paso 3, si quiere, que lo contactemos. */}
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
        {/* Paso 2: crear la cuenta, pegado al precio (pedido de Rodri). */}
        <div ref={invitacion} className="calc-entrar order-2 lg:order-none" style={{ "--demora": "0.7s" } as React.CSSProperties}>
          <InvitacionPetra etiqueta="Paso 2 · Tu cotizador" />
        </div>
        <div className="calc-entrar order-3 lg:order-none" style={{ "--demora": "1s" } as React.CSSProperties}>
          <PedirPorWhatsApp resultado={ok ? resultado : null} />
        </div>
      </div>

      {invitacionMasAbajo && (
        <div className="calc-entrar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface-raised/95 px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),10px)] shadow-[0_-8px_24px_-12px_#2a457340] lg:hidden">
          <div className="mx-auto flex max-w-[640px] items-center justify-between gap-3">
            <p className="min-w-0 leading-tight">
              <span className="block text-[12px] font-semibold text-ink-muted">Paso 2</span>
              <span className="font-semibold text-ink">Que tus clientes lo vean solos</span>
            </p>
            <a
              href={URL_REGISTRARME}
              className="boton-fiesta inline-flex min-h-11 shrink-0 items-center rounded-[12px] bg-dorado px-4 text-[15px] font-bold text-on-dorado"
            >
              Crear mi cuenta
            </a>
          </div>
        </div>
      )}
    </div>
    </>
  );
}

/** Los tres pasos, arriba del resultado: lo hecho con su tilde, lo que sigue marcado y el contacto como opcional. */
function Recorrido() {
  const pasos = [
    { texto: "Simulaste tu precio", estado: "hecho" },
    { texto: "Creá tu cotizador gratis", estado: "sigue" },
    { texto: "Si querés, te escribimos", estado: "opcional" },
  ] as const;
  return (
    <ol
      aria-label="Tus pasos"
      className="calc-entrar mt-6 flex flex-wrap items-center gap-x-2 gap-y-2 text-[14px] sm:mt-8"
    >
      {pasos.map((p, i) => (
        <li key={p.texto} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden="true" className="hidden h-px w-6 bg-line-strong sm:block" />}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold ${
              p.estado === "hecho"
                ? "bg-oliva-soft text-oliva-text"
                : p.estado === "sigue"
                  ? "bg-dorado-soft text-ink ring-1 ring-dorado"
                  : "text-ink-muted"
            }`}
          >
            {p.estado === "hecho" ? (
              <Check aria-hidden="true" className="size-4" strokeWidth={3} />
            ) : (
              <span aria-hidden="true">{i + 1}.</span>
            )}
            {p.texto}
            {p.estado === "hecho" && <span className="sr-only"> (hecho)</span>}
            {p.estado === "sigue" && <span className="sr-only"> (lo que sigue)</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Una pregunta por pantalla, con el avance arriba. Enter pasa a la siguiente. */
function PasoAPaso({
  paso,
  valores,
  cambiar,
  prolijar,
  atras,
  siguiente,
  verEjemplo,
  error,
}: {
  paso: number;
  valores: Valores;
  cambiar: (campo: Campo, valor: string) => void;
  prolijar: (campo: Campo) => void;
  atras: () => void;
  siguiente: () => void;
  verEjemplo: () => void;
  error: string | null;
}) {
  const fila = FILAS[paso];
  const { pregunta, ayuda } = PREGUNTAS[fila.campo];
  const ultimo = paso === FILAS.length - 1;
  const esEjemplo = valores[fila.campo] === VALORES_EJEMPLO[fila.campo];
  const entradaRef = useRef<HTMLInputElement>(null);
  const primera = useRef(true);
  // En cada pregunta nueva, el cursor va al número (no en la primera: en el celular abriría el teclado de entrada).
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    entradaRef.current?.focus({ preventScroll: true });
    entradaRef.current?.select();
  }, [paso]);

  return (
    <form
      id="calculadora"
      onSubmit={(e) => {
        e.preventDefault();
        if (!error) siguiente();
      }}
      autoComplete="off"
      style={{ "--demora": "0.35s" } as React.CSSProperties}
      className="calc-entrar w-full scroll-mt-4 rounded-[18px] border border-line bg-surface-raised p-[clamp(20px,3vw,32px)] shadow-[0_24px_48px_-28px_#2a457373] sm:mt-10"
    >
      <div className="flex items-center justify-between gap-3 text-[13px] font-semibold text-ink-muted">
        <span>
          Paso {paso + 1} de {FILAS.length}
        </span>
        <button type="button" onClick={verEjemplo} className="text-azul-text hover:underline hover:underline-offset-4">
          Ver con valores de ejemplo
        </button>
      </div>
      <div aria-hidden="true" className="mt-2.5 flex gap-1">
        {FILAS.map((f, i) => (
          <span key={f.campo} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <span
              className="block h-full rounded-full bg-azul transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: i <= paso ? "100%" : "0%" }}
            />
          </span>
        ))}
      </div>

      {/* La clave cambia con cada pregunta: así entra de nuevo, subiendo un poco. */}
      <div key={paso} style={{ "--demora": "0s" } as React.CSSProperties} className="calc-entrar mt-7">
        <label htmlFor="calc-pregunta" className="block font-display text-[clamp(24px,3.4vw,30px)] leading-tight font-semibold text-ink">
          {pregunta}
        </label>
        <p className="mt-1.5 text-[15px] text-ink-muted">{ayuda}</p>
        <div className="relative mt-5">
          {fila.prefijo && (
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[22px] text-ink-muted">
              {fila.prefijo}
            </span>
          )}
          <input
            ref={entradaRef}
            id="calc-pregunta"
            inputMode={fila.decimal ? "decimal" : "numeric"}
            value={valores[fila.campo]}
            onChange={(e) => cambiar(fila.campo, e.target.value)}
            onBlur={() => prolijar(fila.campo)}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? "calc-pregunta-error" : undefined}
            className={`h-16 w-full rounded-[14px] border-[1.5px] border-line bg-surface px-4 text-[26px] font-semibold text-ink tabular-nums outline-none focus:border-azul focus:ring-[3px] focus:ring-azul/30 ${fila.prefijo ? "pl-10" : ""} ${fila.sufijo ? "pr-11" : ""}`}
          />
          {fila.sufijo && (
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[22px] text-ink-muted">
              {fila.sufijo}
            </span>
          )}
        </div>
        {error ? (
          <p id="calc-pregunta-error" role="alert" className="mt-2 text-[14px] font-medium text-[#8c1d18]">
            {error}
          </p>
        ) : (
          esEjemplo && <p className="mt-2 text-[13px] text-ink-muted">Es un valor de ejemplo: cambialo por el tuyo.</p>
        )}
      </div>

      <div className="mt-7 flex items-center justify-between gap-3">
        {paso > 0 ? (
          <button
            type="button"
            onClick={atras}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] px-2 text-[15px] font-semibold text-ink-muted hover:text-ink"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Atrás
          </button>
        ) : (
          <span />
        )}
        <button
          disabled={!!error}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[12px] bg-azul px-6 text-[16px] font-bold text-on-azul transition-colors hover:bg-azul-hover disabled:opacity-60"
        >
          {ultimo ? "Ver mi precio" : "Siguiente"}
          <ArrowRight aria-hidden="true" className="size-5" />
        </button>
      </div>
    </form>
  );
}

type Calculo = Exclude<ReturnType<typeof calcular>, { error: string }>;

/** "¿Te mandamos este presupuesto por WhatsApp?": nombre, rubro, WhatsApp y el consentimiento. */
function PedirPorWhatsApp({ resultado }: { resultado: Calculo | null }) {
  const [nombre, setNombre] = useState("");
  const [rubro, setRubro] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [trampa, setTrampa] = useState("");
  const [estado, setEstado] = useState<"listo" | "enviando" | "enviado">("listo");
  const [error, setError] = useState<{ campo?: "nombre" | "rubro" | "whatsapp" | "acepto"; texto: string } | null>(
    null,
  );
  // Plegado hasta que la persona dice que quiere que la contacten (pedido de Rodri): primero, qué gana.
  const [desplegado, setDesplegado] = useState(false);
  // Cuándo se abrió el formulario: completarlo en menos de 2,5 s es de un programa, no de una persona.
  const abierto = useRef(0);
  const desplegar = () => {
    abierto.current = performance.now();
    setDesplegado(true);
    requestAnimationFrame(() => document.getElementById("pedido-nombre")?.focus());
  };
  // Al enviarse, el mensaje de éxito queda a la vista (reemplaza al formulario, que era más alto).
  const exito = useRef<HTMLElement>(null);
  useEffect(() => {
    if (estado === "enviado") exito.current?.scrollIntoView({ block: "center" });
  }, [estado]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (estado === "enviando") return;
    const problema =
      nombre.trim().length < 2
        ? ({ campo: "nombre", texto: "Escribí tu nombre." } as const)
        : !rubro
          ? ({ campo: "rubro", texto: "Elegí tu rubro." } as const)
          : !whatsappArgentino(whatsapp)
            ? ({ campo: "whatsapp", texto: "Revisá tu WhatsApp: con la característica, por ejemplo 11 5555 1234." } as const)
            : !acepto
              ? ({ campo: "acepto", texto: "Para escribirte, tildá que aceptás que te contactemos." } as const)
              : !resultado
                ? ({ texto: "Revisá los números de arriba: el presupuesto todavía no se puede calcular." } as const)
                : null;
    if (problema) {
      setError(problema);
      if ("campo" in problema && problema.campo) document.getElementById(`pedido-${problema.campo}`)?.focus();
      return;
    }
    setError(null);
    setEstado("enviando");
    try {
      const origen = leer<Origen>("session", ORIGEN) ?? { utm_source: "", utm_medium: "", utm_campaign: "", referrer: "" };
      const r = await mandar({
        tipo: "lead",
        nombre: nombre.trim(),
        rubro,
        whatsapp,
        acepto_contacto: acepto,
        invitados: resultado!.invitados,
        precio_por_invitado: Math.round(resultado!.precioPorInvitado),
        total_evento: Math.round(resultado!.total),
        margen: resultado!.margen,
        sitio_web: trampa,
        abierto_hace: Math.round(performance.now() - abierto.current),
        ...origen,
      });
      if (r.ok) setEstado("enviado");
      else {
        setEstado("listo");
        setError({ texto: r.error ?? "No pudimos guardar tu pedido. Tu presupuesto sigue acá: probá de nuevo en un rato." });
      }
    } catch {
      setEstado("listo");
      setError({ texto: "No pudimos conectarnos. Revisá tu internet y probá de nuevo: tu presupuesto sigue acá." });
    }
  }

  if (estado === "enviado")
    return (
      <section
        ref={exito}
        role="status"
        className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface-raised p-[clamp(18px,2.4vw,28px)]"
      >
        <p className="flex items-center gap-2.5 font-display text-[22px] leading-tight font-semibold text-ink">
          <Check aria-hidden="true" className="size-6 shrink-0 text-oliva-text" strokeWidth={2.5} />
          Listo, {nombre.trim().split(/\s+/)[0]}. Te escribimos por WhatsApp.
        </p>
        <p className="text-ink-muted">
          Mientras tanto, armá tu cotizador gratis.
        </p>
        <a
          href={URL_REGISTRARME}
          className="inline-flex min-h-12 items-center justify-center self-start rounded-[12px] bg-azul px-6 text-[16px] font-bold text-on-azul transition-colors hover:bg-azul-hover"
        >
          Crear mi cotizador gratis
        </a>
      </section>
    );

  const campo =
    "h-12 w-full rounded-[12px] border-[1.5px] border-line bg-surface px-3.5 text-[16px] text-ink outline-none focus:border-azul focus:ring-[3px] focus:ring-azul/30 aria-[invalid=true]:border-[#b3261e]";

  if (!desplegado)
    return (
      <section
        aria-labelledby="contacto-titulo"
        className="flex flex-col gap-4 rounded-[18px] border border-line bg-surface-raised p-[clamp(18px,2.4vw,28px)]"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-azul-soft text-azul-text"
          >
            <MessageCircle className="size-5" />
          </span>
          <div>
            <p className="text-[12px] font-bold tracking-[0.06em] text-ink-muted uppercase">Paso 3 · Opcional</p>
            <h2 id="contacto-titulo" className="mt-0.5 font-display text-[20px] leading-tight font-semibold text-ink">
              ¿Preferís que te escribamos?
            </h2>
            <p className="mt-1 text-[15px] text-ink-muted">Te mandamos este presupuesto por WhatsApp.</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <button
            type="button"
            onClick={desplegar}
            aria-expanded={false}
            aria-controls="pedido-form"
            className="inline-flex min-h-12 items-center justify-center rounded-[12px] border-[1.5px] border-line-strong bg-surface px-6 text-[16px] font-bold text-ink transition-colors hover:border-ink"
          >
            Sí, escribime
          </button>
        </div>
      </section>
    );

  return (
    <form
      id="pedido-form"
      onSubmit={enviar}
      noValidate
      aria-labelledby="pedido-titulo"
      className="relative flex flex-col gap-4 rounded-[18px] border border-line bg-surface-raised p-[clamp(18px,2.4vw,28px)]"
    >
      <div>
        <h2 id="pedido-titulo" className="font-display text-[22px] leading-tight font-semibold text-ink">
          Tus datos
        </h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-[14px] font-semibold text-ink">Nombre</span>
          <input
            id="pedido-nombre"
            value={nombre}
            maxLength={80}
            autoComplete="name"
            onChange={(e) => setNombre(e.target.value)}
            aria-invalid={error?.campo === "nombre" || undefined}
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[14px] font-semibold text-ink">Rubro</span>
          <select
            id="pedido-rubro"
            value={rubro}
            onChange={(e) => setRubro(e.target.value)}
            aria-invalid={error?.campo === "rubro" || undefined}
            className={campo}
          >
            <option value="">Elegí uno</option>
            {RUBROS.map((r) => (
              <option key={r.valor} value={r.valor}>
                {r.texto}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[14px] font-semibold text-ink">WhatsApp</span>
          <input
            id="pedido-whatsapp"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={whatsapp}
            maxLength={40}
            placeholder="11 5555 1234"
            onChange={(e) => setWhatsapp(e.target.value)}
            aria-invalid={error?.campo === "whatsapp" || undefined}
            className={campo}
          />
        </label>
      </div>

      {/* El campo trampa: las personas no lo ven ni lo completan; los programas que llenan todo, sí. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Sitio web
          <input tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} />
        </label>
      </div>

      <label className="flex items-start gap-3 text-[15px] text-ink">
        <input
          id="pedido-acepto"
          type="checkbox"
          checked={acepto}
          onChange={(e) => setAcepto(e.target.checked)}
          aria-invalid={error?.campo === "acepto" || undefined}
          className="mt-0.5 size-5 shrink-0 accent-azul"
        />
        <span>Acepto que Petra me escriba por WhatsApp.</span>
      </label>

      {error && (
        <p role="alert" className="rounded-[12px] bg-[#fbe9e7] px-4 py-3 text-[15px] font-medium text-[#8c1d18]">
          {error.texto}
        </p>
      )}

      <button
        disabled={estado === "enviando"}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[12px] bg-azul px-6 text-[16px] font-bold text-on-azul transition-colors hover:bg-azul-hover disabled:opacity-70 sm:self-start"
      >
        {estado === "enviando" && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
        {estado === "enviando" ? "Enviando…" : "Enviar"}
      </button>

      <p className="text-[13px] text-ink-muted">
        Solo los usamos para escribirte. No los compartimos.{" "}
        <a href={URL_PRIVACIDAD} className="font-semibold text-azul-text underline underline-offset-4">
          Privacidad
        </a>
      </p>
    </form>
  );
}

