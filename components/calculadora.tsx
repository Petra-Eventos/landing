"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, LoaderCircle, MessageCircle } from "lucide-react";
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
import { URL_PRIVACIDAD, URL_REGISTRARME } from "@/lib/enlaces";

/*
 * La calculadora de precio por invitado y el pedido "¿Te mandamos este presupuesto por WhatsApp?".
 * El resultado se ve al instante, sin pedir datos. Lo que escribiste queda en este navegador (no viaja a ningún lado
 * hasta que mandás el pedido). Los UTM y de dónde llegaste se guardan al entrar y viajan con el pedido.
 */

const GUARDADO = "petra-calc";
const ORIGEN = "petra-calc-origen";
const CONTADO = "petra-calc-contado";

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

  const cambiar = (campo: Campo, valor: string) => {
    setValores((v) => {
      const nuevos = { ...v, [campo]: valor };
      guardar("local", GUARDADO, nuevos);
      return nuevos;
    });
    // "calculo_realizado": una vez por visita, la primera vez que cambia un número.
    if (!tocado.current) {
      tocado.current = true;
      if (!leer<boolean>("session", CONTADO)) {
        guardar("session", CONTADO, true);
        void mandar({ tipo: "calculo" }).catch(() => {});
      }
    }
  };
  // Al salir del campo, el número con sus puntos ("150000" → "150.000"). El margen queda como está.
  const prolijar = (campo: Campo) => {
    if (campo === "mar") return;
    setValores((v) => ({ ...v, [campo]: conPuntos(leerNumero(v[campo])) }));
  };

  const ok = !("error" in resultado);
  const total = ok ? resultado.total || 1 : 1;

  // En el celular el presupuesto queda debajo de los números: mientras no se ve, una barra fija abajo muestra el precio
  // por invitado, que cambia mientras escribís, y lleva al presupuesto.
  const presupuesto = useRef<HTMLElement>(null);
  const [presupuestoVisible, setPresupuestoVisible] = useState(true);
  useEffect(() => {
    const el = presupuesto.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const obs = new IntersectionObserver(([e]) => setPresupuestoVisible(e.isIntersecting), { threshold: 0.15 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div className="mt-6 grid items-start gap-5 sm:mt-10 md:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <form
        onSubmit={(e) => e.preventDefault()}
        autoComplete="off"
        className="rounded-[18px] border border-line bg-surface-raised p-[clamp(18px,2.4vw,28px)]"
      >
        <h2 className="font-display text-[22px] leading-tight font-semibold text-ink">Tus números</h2>
        <p className="mt-1 mb-3.5 text-[14px] text-ink-muted">
          Vienen cargados con valores de ejemplo: reemplazalos por los tuyos.
        </p>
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

      <div className="flex min-w-0 flex-col gap-5">
        <aside
          ref={presupuesto}
          id="presupuesto"
          aria-label="Tu presupuesto"
          className="overflow-hidden rounded-[18px] border border-line bg-surface-raised shadow-[0_24px_48px_-28px_#2a457373]"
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
                  {pesos(resultado.precioPorInvitado)}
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

        <PedirPorWhatsApp resultado={ok ? resultado : null} />
      </div>

      {!presupuestoVisible && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface-raised/95 px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),10px)] shadow-[0_-8px_24px_-12px_#2a457340] lg:hidden">
          <div className="mx-auto flex max-w-[640px] items-center justify-between gap-3">
            <p className="min-w-0 leading-tight">
              <span className="block text-[12px] font-semibold text-ink-muted">Precio por invitado</span>
              <span aria-live="polite" className="font-display text-[24px] font-semibold text-ink tabular-nums">
                {ok ? pesos(resultado.precioPorInvitado) : "—"}
              </span>
            </p>
            <button
              type="button"
              onClick={() => presupuesto.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="inline-flex min-h-11 shrink-0 items-center rounded-[12px] bg-azul px-4 text-[15px] font-bold text-on-azul"
            >
              Ver presupuesto
            </button>
          </div>
        </div>
      )}
    </div>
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
          Mientras tanto, armá tu cotizador: tus clientes eligen fecha, invitados, menú y extras, ven un precio al
          instante y el pedido te llega por WhatsApp.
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
            <h2 id="contacto-titulo" className="font-display text-[22px] leading-tight font-semibold text-ink">
              ¿Querés que te contactemos?
            </h2>
            <p className="mt-1 text-[15px] text-ink-muted">Si te sirve, te escribimos por WhatsApp con:</p>
          </div>
        </div>
        <ul className="flex flex-col gap-2 text-[15px] text-ink">
          {[
            "Este presupuesto, para que lo tengas a mano.",
            "Cómo tus clientes pueden ver tu precio solos, con un cotizador con tu marca.",
          ].map((t) => (
            <li key={t} className="flex items-start gap-2.5">
              <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-oliva-text" strokeWidth={2.5} />
              {t}
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <button
            type="button"
            onClick={desplegar}
            aria-expanded={false}
            aria-controls="pedido-form"
            className="inline-flex min-h-12 items-center justify-center rounded-[12px] bg-azul px-6 text-[16px] font-bold text-on-azul transition-colors hover:bg-azul-hover"
          >
            Sí, que me contacten
          </button>
          <span className="text-[13px] text-ink-muted">Sin crear una cuenta. Solo tu nombre, rubro y WhatsApp.</span>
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
          Dejanos tus datos
        </h2>
        <p className="mt-1 text-[14px] text-ink-muted">Te escribimos por WhatsApp con este presupuesto.</p>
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
        <span>Acepto que Petra me escriba por WhatsApp sobre este presupuesto y sobre Petra.</span>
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
        Usamos tus datos solo para escribirte por WhatsApp sobre este presupuesto y contarte de Petra. No los
        compartimos con nadie.{" "}
        <a href={URL_PRIVACIDAD} className="font-semibold text-azul-text underline underline-offset-4">
          Privacidad
        </a>
      </p>
    </form>
  );
}

