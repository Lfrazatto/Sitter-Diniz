import { useEffect } from "react";

// Ao publicar no domínio próprio, rode o build com VITE_SITE_URL=https://dinizsitter.com.br
export const SITE_URL = (String(import.meta.env.VITE_SITE_URL || "").trim().replace(/\/$/, "")) || "https://pet-amor.pages.dev";

type Seo = { title: string; description: string; path?: string; image?: string; noindex?: boolean; jsonLd?: Record<string, unknown> | null };

function setMeta(attr: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

/** Título, descrição, canonical e Open Graph específicos de cada rota. */
export function useSeo({ title, description, path = "/", image = "/assets/og-image.jpg", noindex = false, jsonLd = null }: Seo) {
  useEffect(() => {
    document.title = title;
    setMeta("name", "description", description);
    setMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow");
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:type", "website");
    setMeta("property", "og:url", `${SITE_URL}${path}`);
    setMeta("property", "og:image", `${SITE_URL}${image}`);
    setMeta("property", "og:locale", "pt_BR");
    setMeta("property", "og:site_name", "Diniz Sitter");
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", `${SITE_URL}${image}`);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = `${SITE_URL}${path}`;
    let script: HTMLScriptElement | null = null;
    if (jsonLd) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.dataset.seoJsonLd = path;
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
    return () => { script?.remove(); };
  }, [title, description, path, image, noindex, jsonLd]);
}
