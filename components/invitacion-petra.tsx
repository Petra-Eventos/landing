import { ArrowRight } from "lucide-react";
import { Isotipo } from "@/components/logo";
import { URL_REGISTRARME } from "@/lib/enlaces";

/*
 * "Creá tu cuenta en Petra" pegado a lo que está haciendo la persona (pedido de Rodri): debajo del precio en la
 * calculadora y debajo del paso a paso. El logo de Petra salta sin parar bajo una guirnalda de luces de fiesta que
 * titilan; toda la tarjeta lleva a crear la cuenta. Sin movimiento si la persona lo pidió (globals.css).
 * Solo dice lo confirmado de Petra: cotizador con tu marca, el precio al instante, el pedido por WhatsApp y que empezar
 * es gratis.
 */

// La guirnalda: una cuerda con forma de ondas (dos caídas) y las lamparitas colgando de ella.
const ANCHO = 320;
const cuerda = (x: number) => 6 + 16 * Math.sin((Math.PI * x) / (ANCHO / 2)) ** 2;
const PUNTOS = Array.from({ length: 33 }, (_, i) => (i * ANCHO) / 32)
  .map((x) => `${x.toFixed(1)},${cuerda(x).toFixed(1)}`)
  .join(" ");
const COLORES = ["#caa23b", "#5fb3da", "#f3eee6", "#8c9a52", "#e3c9ae"];
const LUCES = Array.from({ length: 11 }, (_, i) => {
  const x = 16 + i * 28.8;
  return { x, y: cuerda(x) + 7, color: COLORES[i % COLORES.length], demora: `${(i % 4) * 0.35 + (i % 3) * 0.12}s` };
});

export function InvitacionPetra({ chica = false, etiqueta }: { chica?: boolean; etiqueta?: string }) {
  return (
    <a
      href={URL_REGISTRARME}
      aria-label="Crear mi cuenta gratis en Petra"
      className={`invitacion-petra group relative block overflow-hidden rounded-[18px] bg-marino text-on-marino shadow-[0_24px_48px_-28px_#2a4573a6] outline-none focus-visible:ring-[3px] focus-visible:ring-azul ${chica ? "px-5 pt-4 pb-5" : "px-[clamp(18px,2.4vw,28px)] pt-5 pb-6"}`}
    >
      {/* Las luces de fiesta */}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${ANCHO} 40`}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-0 h-10 w-full"
      >
        <polyline points={PUNTOS} fill="none" stroke="#c9d4e6" strokeOpacity="0.45" strokeWidth="1" />
        {LUCES.map((l) => (
          <g key={l.x}>
            <line x1={l.x} y1={l.y - 7} x2={l.x} y2={l.y - 3} stroke="#c9d4e6" strokeOpacity="0.5" strokeWidth="1" />
            <ellipse
              cx={l.x}
              cy={l.y}
              rx="3.4"
              ry="4.4"
              fill={l.color}
              className="luz-fiesta"
              style={{ "--demora": l.demora, color: l.color } as React.CSSProperties}
            />
          </g>
        ))}
      </svg>

      <div className={`relative flex items-center gap-4 ${chica ? "mt-6" : "mt-8"}`}>
        {/* El logo que salta, con su sombra que se achica cuando está arriba */}
        <div aria-hidden="true" className="relative flex w-14 shrink-0 flex-col items-center sm:w-16">
          <div className="petra-salta">
            <Isotipo variante="clara" className={chica ? "h-12 w-auto" : "h-14 w-auto sm:h-16"} />
          </div>
          <span className="petra-sombra mt-1 h-1.5 w-10 rounded-full bg-black/30" />
        </div>
        <div className="min-w-0">
          {etiqueta && (
            <p className="mb-1 text-[12px] font-bold tracking-[0.06em] text-dorado-soft uppercase">{etiqueta}</p>
          )}
          <p className={`font-display leading-tight font-semibold text-on-marino ${chica ? "text-[19px]" : "text-[22px]"}`}>
            Que tus clientes vean el precio solos
          </p>
          <p className="mt-1 text-[14px] text-on-marino-muted">
            Armá tu cotizador con tu marca. Empezar es gratis.
          </p>
        </div>
      </div>

      <span
        className={`boton-fiesta relative inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-dorado px-5 text-[16px] font-bold text-on-dorado transition-colors group-hover:bg-dorado-hover sm:w-auto ${chica ? "mt-4" : "mt-5"}`}
      >
        Crear mi cuenta gratis
        <ArrowRight aria-hidden="true" className="size-5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </a>
  );
}
