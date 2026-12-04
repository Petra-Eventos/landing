import type { Metadata } from "next";
import { Calculadora } from "@/components/calculadora";
import { Firma } from "@/components/logo";
import { LinkInstagram } from "@/components/redes";
import { URL_PRIVACIDAD, URL_REGISTRARME, URL_TERMINOS, URL_WHATSAPP } from "@/lib/enlaces";

// La calculadora de precio por invitado (decisión 0106 del sistema): una herramienta gratis para proveedores de
// eventos. El resultado se ve sin dejar datos; quien quiere, pide que le escribamos por WhatsApp.

const TITULO = "Calculadora de precio por invitado para eventos · Petra";
const DESCRIPCION =
  "¿Cuánto cobrar por invitado? Cargá tus costos de comida, bebida, personal y alquileres y el margen que querés ganar: te damos el precio por invitado y el presupuesto del evento al instante. Gratis.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  keywords: [
    "calculadora de precio por invitado",
    "cuánto cobrar por invitado",
    "presupuesto para eventos",
    "precio por cubierto",
    "calcular presupuesto catering",
  ],
  alternates: { canonical: "/calculadora" },
  openGraph: {
    title: "Calculadora de precio por invitado · Petra",
    description: DESCRIPCION,
    locale: "es_AR",
    type: "website",
    url: "/calculadora",
    siteName: "Petra",
  },
  twitter: { card: "summary_large_image" },
};

// Para Google: una herramienta web gratis. Solo datos ciertos.
const FICHA_GOOGLE = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Calculadora de precio por invitado",
  url: "https://www.petraeventos.com/calculadora",
  description: DESCRIPCION,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  inLanguage: "es-AR",
  isAccessibleForFree: true,
  provider: { "@type": "Organization", name: "Petra", url: "https://www.petraeventos.com" },
};

const contenedor = "mx-auto w-full max-w-[1240px] px-4 sm:px-[max(5vw,16px)]";

const PASOS = [
  {
    titulo: "Sumás tus costos",
    texto: "Lo de cada invitado (comida y bebida) más lo fijo del evento (personal, vajilla, traslados).",
  },
  {
    titulo: "Los repartís por invitado",
    texto: "El costo total dividido los invitados.",
  },
  {
    titulo: "Le sumás tu margen",
    texto: "Costo por invitado ÷ (1 − margen): el margen es sobre lo que cobrás.",
  },
];

export default function PaginaCalculadora() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FICHA_GOOGLE).replace(/</g, "\\u003c") }}
      />
      <header className={`${contenedor} flex items-center justify-between gap-4 py-[18px]`}>
        <a href="/" aria-label="Petra, inicio" className="flex shrink-0 items-center rounded-md">
          <Firma />
        </a>
        <a
          href={URL_REGISTRARME}
          className="inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-line px-5 text-[15px] font-semibold whitespace-nowrap text-ink hover:border-line-strong"
        >
          Crear mi cotizador
        </a>
      </header>

      <main>
        <section aria-labelledby="titulo-calculadora" className="pt-2 pb-[clamp(28px,4vw,64px)]">
          <div className={contenedor}>
            <p className="calc-entrar text-[13px] font-bold tracking-[0.06em] text-azul-text uppercase">
              Calculadora gratis para proveedores de eventos
            </p>
            <h1
              id="titulo-calculadora"
              style={{ "--demora": "0.1s" } as React.CSSProperties}
              className="calc-entrar mt-2 max-w-[18ch] font-display text-[clamp(32px,4.6vw,52px)] leading-[1.05] font-semibold tracking-[-0.01em] text-balance text-ink"
            >
              Calculá cuánto cobrar por invitado
            </h1>
            <p
              style={{ "--demora": "0.2s" } as React.CSSProperties}
              className="calc-entrar mt-3 max-w-[52ch] text-[17px] text-ink-muted"
            >
              Cargá tus costos y tu margen: te damos el precio por invitado al instante.
            </p>
            <Calculadora />
          </div>
        </section>

        <section aria-labelledby="titulo-como" className="border-t border-line py-[clamp(28px,4vw,64px)]">
          <div className={contenedor}>
            <h2
              id="titulo-como"
              className="mb-5 font-display text-[clamp(26px,3vw,36px)] leading-[1.05] font-semibold text-ink"
            >
              Cómo se calcula
            </h2>
            <ol className="grid gap-6 md:grid-cols-3">
              {PASOS.map((p) => (
                <li key={p.titulo} className="border-t-2 border-marino pt-3.5">
                  <b className="mb-1 block text-[17px] text-ink">{p.titulo}</b>
                  <p className="max-w-[44ch] text-ink-muted">{p.texto}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 max-w-[70ch] text-[14px] text-ink-muted">
              Con 30 % de margen, de cada $ 100 que cobrás, $ 30 son ganancia.
            </p>
          </div>
        </section>

        <section aria-labelledby="titulo-petra" className="bg-marino py-[clamp(28px,4vw,64px)] text-on-marino">
          <div className={`${contenedor} grid items-center gap-8 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]`}>
            <div>
              <h2
                id="titulo-petra"
                className="font-display text-[clamp(28px,3.6vw,44px)] leading-[1.05] font-semibold text-on-marino"
              >
                Que tus clientes vean el precio solos
              </h2>
              <p className="mt-3.5 max-w-[56ch] text-on-marino-muted">
                Con Petra armás un cotizador con tu marca: tu cliente ve el precio al instante y el pedido te llega por
                WhatsApp.
              </p>
              <ul className="mt-[18px] grid gap-2 text-on-marino-muted">
                {["Empezar es gratis", "Petra Premium gratis por 1 año"].map((t) => (
                  <li key={t} className="flex items-center gap-2.5">
                    <span aria-hidden="true" className="size-2 rounded-full bg-dorado" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={URL_REGISTRARME}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-dorado px-5 font-semibold whitespace-nowrap text-on-dorado hover:bg-dorado-hover"
              >
                Crear mi cotizador gratis
              </a>
              <a
                href="/"
                className="inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-on-marino/40 px-5 font-semibold whitespace-nowrap text-on-marino hover:border-on-marino"
              >
                Conocer Petra
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-marino">
        <div
          className={`${contenedor} flex flex-col gap-6 border-t border-on-marino/15 py-10 text-[14px] text-on-marino-muted sm:flex-row sm:items-center sm:justify-between`}
        >
          <Firma variante="clara" />
          <nav aria-label="Contacto y legales" className="flex flex-wrap gap-x-5 gap-y-2">
            <a href={URL_WHATSAPP} target="_blank" rel="noopener noreferrer" className="hover:text-on-marino">
              WhatsApp
            </a>
            <LinkInstagram className="hover:text-on-marino" />
            <a href="mailto:hola@petraeventos.com" className="hover:text-on-marino">
              hola@petraeventos.com
            </a>
            <a href={URL_TERMINOS} className="hover:text-on-marino">
              Términos
            </a>
            <a href={URL_PRIVACIDAD} className="hover:text-on-marino">
              Privacidad
            </a>
            <span>© 2026 Petra</span>
          </nav>
        </div>
      </footer>
    </>
  );
}
