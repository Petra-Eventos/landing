import type { MetadataRoute } from "next";

// Mapa del sitio para buscadores: la landing y la calculadora de precio por invitado.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://www.petraeventos.com", changeFrequency: "weekly", priority: 1 },
    { url: "https://www.petraeventos.com/calculadora", changeFrequency: "monthly", priority: 0.8 },
  ];
}
