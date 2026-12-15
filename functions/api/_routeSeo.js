/**
 * Metadados das páginas públicas injetados no HTML pelo middleware, para que
 * título, descrição, canonical e Open Graph cheguem prontos a buscadores e
 * prévias de link antes do React executar. O conteúdo editorial das páginas de
 * bairro fica em client/src/lib/neighborhoods.ts; o teste de rotas confere se
 * as duas listas continuam iguais.
 */
import { siteUrl } from "./_site.js";
let SITE = "https://pet-amor.pages.dev";
function useSite(env) { if (env) SITE = siteUrl(env); return SITE; }

export const NEIGHBORHOOD_SEO = {
  "centro": { name: "Centro", title: "Pet sitter no Centro de Osasco | Visitas domiciliares — Diniz Sitter", description: "Pet sitter no Centro de Osasco: visita domiciliar, banho simples, passeios e cuidados especiais no apartamento ou na casa do seu pet. Agende online.", intro: "Quem mora no Centro de Osasco e trabalha fora o dia inteiro sabe como é voltar para casa preocupado com o pet. A Diniz Sitter vai até o seu endereço, segue a rotina combinada e envia fotos e recados durante a visita." },
  "km-18": { name: "Km 18", title: "Pet sitter no Km 18, Osasco | Cuidado em casa — Diniz Sitter", description: "Pet sitter no Km 18: visita domiciliar para cães, gatos, aves e pets ornamentais, com alimentação, higiene e atualizações durante a visita. Agende online.", intro: "No Km 18, entre casas com quintal e ruas mais tranquilas, muitos pets passam boa parte do dia sozinhos. A visita domiciliar garante companhia, alimentação no horário e um olhar atento a qualquer mudança de comportamento." },
  "presidente-altino": { name: "Presidente Altino", title: "Pet sitter em Presidente Altino, Osasco | Diniz Sitter", description: "Pet sitter em Presidente Altino: visitas domiciliares para quem sai cedo para o trabalho ou viaja, com fotos e recados durante o atendimento.", intro: "Presidente Altino tem muita gente que sai cedo e volta tarde por causa do trem. Para esses tutores, a visita no meio do dia faz diferença: o pet come, bebe água, faz as necessidades e recebe companhia." },
  "vila-yara": { name: "Vila Yara", title: "Pet sitter na Vila Yara, Osasco | Cuidado domiciliar — Diniz Sitter", description: "Pet sitter na Vila Yara: visita domiciliar, banho simples e passeios para cães e gatos, com agendamento online e pagamento por Pix ou cartão.", intro: "Na Vila Yara, perto do comércio e de prédios residenciais, a rotina é corrida. A Diniz Sitter entra nessa rotina para que o seu pet continue com alimentação, higiene e companhia nos horários de sempre." },
  "jardim-dabril": { name: "Jardim D'Abril", title: "Pet sitter no Jardim D'Abril, Osasco | Visita em casa — Diniz Sitter", description: "Pet sitter no Jardim D'Abril: visitas para cães, gatos, aves e pets ornamentais, com rotina registrada e atualizações para o tutor. Agende online.", intro: "No Jardim D'Abril, casas e ruas residenciais pedem um cuidado que respeite o jeito de cada pet. A visita acontece no ambiente dele, com a rotina que ele já conhece." },
  "bela-vista": { name: "Bela Vista", title: "Pet sitter na Bela Vista, Osasco | Diniz Sitter", description: "Pet sitter na Bela Vista, Osasco: visita domiciliar, higiene, passeios e cuidados especiais para o seu pet, com horários das 8h às 20h.", intro: "Na Bela Vista, quem tem rotina de trabalho fora de casa encontra na visita domiciliar uma forma de manter o pet cuidado sem mudar a rotina dele para um hotel ou creche." },
};

export const ROUTE_SEO = {
  "/": {
    title: "Diniz Sitter — Pet sitter em Osasco | Visita domiciliar e cuidado em casa",
    description: "Pet sitter em Osasco e região: visita domiciliar, passeios, higiene e cuidados especiais para cães, gatos, aves e pets ornamentais. Agende online com Pix ou cartão.",
    h1: "Diniz Sitter — pet sitter em Osasco",
    intro: "Cuidado domiciliar para cães, gatos, aves e pets ornamentais em Osasco e região, com Mariana Diniz, formada em Auxiliar Veterinária. Serviços: visita domiciliar, higiene e limpeza, passeios e atividades, cuidados especiais, banho simples, pós-operatório e fluido terapia conforme orientação veterinária. Atendimento de segunda a sexta, das 8h às 20h, e sábado, das 8h às 15h.",
    crumb: ["Início", "/"],
  },
  "/servicos": {
    title: "Serviços de pet sitter em Osasco | Diniz Sitter",
    description: "Visita domiciliar, pós-operatório, fluido terapia, banho simples, higiene, passeios e cuidados especiais em Osasco e região. Veja valores e agende online.",
    h1: "Serviços de pet sitter em Osasco",
    intro: "Sete cuidados para cães, gatos, aves e pets ornamentais, com horários de 8h às 20h de segunda a sexta e 8h às 15h no sábado.",
    crumb: ["Serviços", "/servicos"],
  },
  "/avaliacoes": {
    title: "Avaliações de tutores — Diniz Sitter | Pet sitter em Osasco",
    description: "O que tutores de Osasco e região dizem sobre a visita domiciliar, o banho simples e os passeios da Diniz Sitter. Leia e compartilhe sua experiência.",
    h1: "Avaliações de tutores",
    intro: "Depoimentos de quem já recebeu a Mariana em casa, com o cuidado registrado durante cada visita.",
    crumb: ["Avaliações", "/avaliacoes"],
  },
  "/sobre-a-mariana": {
    title: "Sobre a Mariana Diniz — pet sitter em Osasco | Diniz Sitter",
    description: "Conheça a Mariana Diniz, fundadora da Diniz Sitter, formada em Auxiliar Veterinária, apaixonada por animais e que atende cães, gatos, aves e pets ornamentais em Osasco e região.",
    h1: "Sobre a Mariana",
    intro: "Formação em Auxiliar Veterinária, convivência com diferentes espécies e o cuidado que respeita a rotina de cada pet.",
    crumb: ["Sobre a Mariana", "/sobre-a-mariana"],
  },
  "/bairros": {
    title: "Bairros atendidos em Osasco | Diniz Sitter",
    description: "Atendimento domiciliar no Centro, Km 18, Presidente Altino, Vila Yara, Jardim D'Abril e Bela Vista, em Osasco. Veja como funciona em cada bairro.",
    h1: "Bairros atendidos em Osasco",
    intro: "Visita domiciliar, banho simples, passeios e cuidados especiais nos bairros onde a Diniz Sitter já atende.",
    crumb: ["Bairros", "/bairros"],
  },
};

function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function headFor(path, title, description, jsonld) {
  const url = `${SITE}${path}`;
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  return [
    `<title>${safeTitle}</title>`,
    `<meta name="description" content="${safeDescription}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDescription}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>`,
  ].join("\n    ");
}

function crumbList(items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: `${SITE}${path}`,
    })),
  };
}

/** Dados de SEO de uma rota pública, ou null quando não há regra. */
export function routeSeo(pathname, env) {
  useSite(env);
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const neighborhoodSlug = path.startsWith("/bairros/") ? path.slice("/bairros/".length) : "";
  if (neighborhoodSlug) {
    const item = NEIGHBORHOOD_SEO[neighborhoodSlug];
    if (!item) return null;
    return {
      path,
      title: item.title,
      description: item.description,
      h1: `Pet sitter no ${item.name}`,
      intro: item.intro,
      jsonld: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Service",
            "@id": `${SITE}${path}#servico`,
            name: `Pet sitter no ${item.name}`,
            description: item.description,
            areaServed: { "@type": "Place", name: `${item.name}, Osasco - SP` },
            provider: { "@type": "LocalBusiness", "@id": `${SITE}/#business`, name: "Diniz Sitter", url: SITE },
            url: `${SITE}${path}`,
          },
          crumbList([["Início", "/"], ["Bairros", "/bairros"], [item.name, path]]),
        ],
      },
    };
  }
  const data = ROUTE_SEO[path];
  if (!data) return null;
  return {
    path,
    title: data.title,
    description: data.description,
    h1: data.h1,
    intro: data.intro,
    jsonld: data.crumb[1] === "/" && data.crumb[0] === "Início" ? { "@context": "https://schema.org", "@type": "LocalBusiness", "@id": `${SITE}/#business`, name: "Diniz Sitter", url: `${SITE}/`, description: data.description, telephone: "+55-11-93375-3207", areaServed: { "@type": "City", name: "Osasco" } } : { "@context": "https://schema.org", "@graph": [crumbList([["Início", "/"], data.crumb])] },
  };
}

function noscriptBlock(info) {
  return `<noscript><div style="max-width:720px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;color:#33272b"><h1>${escapeHtml(info.h1)}</h1><p>${escapeHtml(info.intro)}</p><p><a href="/">Início</a> · <a href="/servicos">Serviços</a> · <a href="/avaliacoes">Avaliações</a> · <a href="/bairros">Bairros</a> · <a href="/#agendamento">Agendar</a> · WhatsApp (11) 93375-3207</p></div></noscript>`;
}

/** Reescreve o index.html para a rota pública informada. */
export function applyRouteHead(html, pathname, env) {
  const info = routeSeo(pathname, env);
  if (!info) return html;
  return html
    .replace(/\s*<meta name="description"[^>]*>/g, "")
    .replace(/\s*<link rel="canonical"[^>]*>/g, "")
    .replace(/\s*<meta property="og:(title|description|url)"[^>]*>/g, "")
    .replace(/<title>[\s\S]*?<\/title>/, headFor(info.path, info.title, info.description, info.jsonld))
    .replace('<div id="root"></div>', `<div id="root"></div>${noscriptBlock(info)}`);
}
