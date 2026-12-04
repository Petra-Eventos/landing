import { createHash } from "node:crypto";

/*
 * La calculadora (petraeventos.com/calculadora) le habla a la base de Petra por acá, nunca desde el navegador:
 * - { tipo: "calculo" }: suma uno a los cálculos del día (solo números, sin datos de nadie).
 * - { tipo: "lead", ... }: guarda el contacto con calculadora_guardar, que revisa cada dato y pone los límites.
 * Usa la clave pública de Supabase (solo puede llamar a esas dos funciones): no hay llave maestra.
 * Variables en Vercel: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY y CALCULADORA_SAL (secreta, cifra la conexión).
 */

const ERROR_GENERAL = "No pudimos guardar tu pedido. Tu presupuesto sigue acá: probá de nuevo en un rato.";
const MAXIMO_BYTES = 4000;
// Quien completa el formulario en menos de esto es un programa, no una persona.
const MINIMO_MS = 2500;

function respuesta(cuerpo: object, status = 200) {
  return Response.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
}

async function llamar(funcion: string, cuerpo: object) {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const clave = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) throw new Error("Falta la configuración de Supabase");
  return fetch(`${url}/rest/v1/rpc/${funcion}`, {
    method: "POST",
    headers: { apikey: clave, Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
    cache: "no-store",
  });
}

/** La conexión cifrada con la sal (nunca la IP): solo sirve para el límite de envíos. */
function conexionCifrada(request: Request): string | null {
  const sal = process.env.CALCULADORA_SAL;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
  if (!sal || !ip) return null;
  return createHash("sha256").update(`${sal}:${ip}`).digest("hex");
}

const texto = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");

export async function POST(request: Request) {
  // Solo desde la misma página (no desde otros sitios).
  const origen = request.headers.get("origin");
  if (origen && new URL(origen).host !== request.headers.get("host")) return respuesta({ error: ERROR_GENERAL }, 403);

  const crudo = await request.text();
  if (crudo.length > MAXIMO_BYTES) return respuesta({ error: ERROR_GENERAL }, 413);
  let datos: Record<string, unknown>;
  try {
    datos = JSON.parse(crudo);
  } catch {
    return respuesta({ error: ERROR_GENERAL }, 400);
  }

  try {
    if (datos.tipo === "calculo") {
      await llamar("calculadora_contar", {});
      return respuesta({ ok: true });
    }
    if (datos.tipo !== "lead") return respuesta({ error: ERROR_GENERAL }, 400);

    // El campo trampa (invisible para las personas) o un envío demasiado rápido: es un programa. Se le contesta que
    // salió bien y no se guarda nada.
    const abierto = Number(datos.abierto_hace);
    if (texto(datos.sitio_web, 200) || !Number.isFinite(abierto) || abierto < MINIMO_MS) return respuesta({ ok: true });

    const r = await llamar("calculadora_guardar", {
      p_lead: {
        nombre: texto(datos.nombre, 80),
        rubro: texto(datos.rubro, 30),
        whatsapp: texto(datos.whatsapp, 40),
        invitados: Number(datos.invitados),
        precio_por_invitado: Number(datos.precio_por_invitado),
        total_evento: Number(datos.total_evento),
        margen: Number(datos.margen),
        acepto_contacto: datos.acepto_contacto === true,
        utm_source: texto(datos.utm_source, 100),
        utm_medium: texto(datos.utm_medium, 100),
        utm_campaign: texto(datos.utm_campaign, 100),
        referrer: texto(datos.referrer, 300),
      },
      p_ip_hash: conexionCifrada(request),
    });
    if (r.ok) return respuesta({ ok: true });
    // Los errores que la base explica (código 22023) se muestran tal cual: dicen qué pasó y cómo seguir.
    const error = (await r.json().catch(() => null)) as { code?: string; message?: string } | null;
    if (error?.code === "22023" && error.message) return respuesta({ error: error.message }, 422);
    console.error("[calculadora] la base no guardó el contacto", r.status, error?.code);
    return respuesta({ error: ERROR_GENERAL }, 502);
  } catch (e) {
    console.error("[calculadora] no se pudo llamar a la base", (e as Error).message);
    return respuesta({ error: ERROR_GENERAL }, 503);
  }
}
