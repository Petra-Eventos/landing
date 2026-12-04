/*
 * La calculadora de precio por invitado (petraeventos.com/calculadora): las cuentas, sin pantalla.
 * Precio por invitado = costo por invitado ÷ (1 − margen): el margen es sobre lo que se cobra, no sobre lo que se gasta.
 */

export const CAMPOS = ["inv", "com", "beb", "per", "alq", "otr", "mar"] as const;
export type Campo = (typeof CAMPOS)[number];
export type Valores = Record<Campo, string>;

/** Los valores precargados. Son de ejemplo y la página lo dice. */
export const VALORES_EJEMPLO: Valores = {
  inv: "100",
  com: "8.000",
  beb: "3.000",
  per: "150.000",
  alq: "100.000",
  otr: "0",
  mar: "30",
};

export const RUBROS = [
  { valor: "catering", texto: "Catering" },
  { valor: "dj_sonido", texto: "DJ y sonido" },
  { valor: "ambientacion", texto: "Ambientación y decoración" },
  { valor: "organizacion", texto: "Organización de eventos" },
  { valor: "otro", texto: "Otro" },
] as const;

const formato = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

/** "8.000", "$ 8.000", "8000,5" → número (0 si no se puede leer). */
export function leerNumero(v: string): number {
  const limpio = String(v).trim().replace(/\$/g, "").replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  if (!limpio) return 0;
  const n = Number.parseFloat(limpio);
  return Number.isFinite(n) ? n : 0;
}

export const conPuntos = (n: number) => formato.format(Math.round(n));
export const pesos = (n: number) => `$ ${formato.format(Math.round(n))}`;

export type Resultado =
  | { error: string }
  | {
      invitados: number;
      comidaYBebida: number;
      fijos: number;
      costo: number;
      costoPorInvitado: number;
      precioPorInvitado: number;
      total: number;
      ganancia: number;
      margen: number;
    };

export function calcular(v: Valores): Resultado {
  const n = Object.fromEntries(CAMPOS.map((c) => [c, leerNumero(v[c])])) as Record<Campo, number>;
  const invitados = Math.round(n.inv);
  const m = n.mar / 100;
  if (invitados <= 0) return { error: "Cargá la cantidad de invitados" };
  if (invitados > 5000) return { error: "Hasta 5.000 invitados" };
  if (m < 0 || m >= 1) return { error: "El margen tiene que ser menor a 100 %" };
  const comidaYBebida = (n.com + n.beb) * invitados;
  const fijos = n.per + n.alq + n.otr;
  const costo = comidaYBebida + fijos;
  const costoPorInvitado = costo / invitados;
  const precioPorInvitado = costoPorInvitado / (1 - m);
  const total = precioPorInvitado * invitados;
  return {
    invitados,
    comidaYBebida,
    fijos,
    costo,
    costoPorInvitado,
    precioPorInvitado,
    total,
    ganancia: total - costo,
    margen: n.mar,
  };
}

/**
 * El WhatsApp argentino como lo escribe la gente ("11 5555-1234", "011 15 5555-1234", "+54 9 351 555 1234"), pasado a
 * +549 y 10 números; null si no se puede leer. Igual que privado.whatsapp_argentino en la base, que es la que decide.
 */
export function whatsappArgentino(texto: string): string | null {
  let d = texto.replace(/\D/g, "");
  if (/^549\d{10}$/.test(d)) return `+${d}`;
  if (/^54\d{10}$/.test(d)) d = d.slice(2);
  d = d.replace(/^0/, "");
  if (d.length === 12) {
    if (d.slice(2, 4) === "15") d = d.slice(0, 2) + d.slice(4);
    else if (d.slice(3, 5) === "15") d = d.slice(0, 3) + d.slice(5);
    else if (d.slice(4, 6) === "15") d = d.slice(0, 4) + d.slice(6);
  }
  return /^[1-9]\d{9}$/.test(d) ? `+549${d}` : null;
}
