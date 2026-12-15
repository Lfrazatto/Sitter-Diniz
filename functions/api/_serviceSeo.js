/**
 * Metadados das páginas /servicos/:slug injetados no HTML pelo middleware.
 * Assim o título, a descrição, o canonical, o Open Graph e o JSON-LD chegam
 * prontos para buscadores e prévias de link, mesmo antes do React executar.
 *
 * O texto editorial completo fica em client/src/lib/servicesContent.ts; os
 * testes comparam as duas listas para evitar divergência de slugs.
 */
export const SERVICE_SEO = {
  "visita-domiciliar": {
    title: "Visita domiciliar para pets em Osasco | Diniz Sitter",
    description: "Visita domiciliar em Osasco: alimentação, água, higiene, companhia e fotos durante a visita. Pet sitter com formação em Auxiliar Veterinária. Agende online.",
    name: "Visita domiciliar",
    intro: "A Mariana vai até a sua casa, segue a rotina combinada e envia fotos e recados enquanto você está fora.",
  },
  "pos-operatorio": {
    title: "Cuidados pós-operatórios para pets em Osasco | Diniz Sitter",
    description: "Acompanhamento pós-operatório em casa: medicação, repouso, observação de sinais e atualizações para o tutor. Pet sitter com formação em Auxiliar Veterinária.",
    name: "Pós-operatório",
    intro: "Repouso, medicação no horário e atenção a qualquer mudança, seguindo as orientações do veterinário.",
  },
  "fluido-terapia": {
    title: "Fluido terapia para pets em Osasco | Diniz Sitter",
    description: "Administração de fluido terapia em casa, com técnica e calma, conforme orientação veterinária. Agende a visita em Osasco e região.",
    name: "Fluido terapia",
    intro: "Aplicação de fluido subcutâneo no horário prescrito, com material conferido e o pet em ambiente tranquilo.",
  },
  "banho-simples": {
    title: "Banho simples em casa para pets em Osasco | Diniz Sitter",
    description: "Banho simples domiciliar para cães e gatos, com calma e atenção ao jeito de cada pet. Agende o banho em Osasco e região.",
    name: "Banho simples",
    intro: "Banho no ambiente conhecido, com água na temperatura certa e pausas sempre que o animal precisa.",
  },
  "alimentacao-e-hidratacao": {
    title: "Alimentação e hidratação de pets em Osasco | Diniz Sitter",
    description: "Visita para alimentação e hidratação: comida na medida, água fresca, potes higienizados e petiscos autorizados. Agende em Osasco e região.",
    name: "Alimentação e hidratação",
    intro: "Refeição no horário, quantidade certa, água fresca e registro de tudo o que foi servido.",
  },
  "higiene-e-limpeza": {
    title: "Higiene e limpeza do ambiente do pet em Osasco | Diniz Sitter",
    description: "Limpeza de caixa de areia, tapetes, fezes e urina durante a visita domiciliar em Osasco. Ambiente limpo e seguro para o seu pet.",
    name: "Higiene e limpeza",
    intro: "Caixa de areia limpa, tapetes trocados e potes higienizados para o pet manter a rotina.",
  },
  "passeios-e-atividades": {
    title: "Passeio de cães em Osasco | Diniz Sitter",
    description: "Passeios combinados, exercícios e atividades adequadas ao seu cão em Osasco e região. Pet sitter com formação em Auxiliar Veterinária.",
    name: "Passeios e atividades",
    intro: "Trajeto adaptado ao porte, à idade e ao comportamento do cão, com água e registro ao final.",
  },
  "cuidados-especiais": {
    title: "Cuidados especiais para pets idosos e com necessidades | Diniz Sitter",
    description: "Cuidados especiais em casa: medicação orientada, atenção a idosos, pets com necessidades e observação de alterações. Osasco e região.",
    name: "Cuidados especiais",
    intro: "Medicação, mobilidade assistida e observação cuidadosa para pets idosos ou com necessidades.",
  },
};

const SITE = "https://pet-amor.pages.dev";

function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** HTML de <head> específico da página de serviço. */
export function serviceHead(slug) {
  const data = SERVICE_SEO[slug];
  if (!data) return "";
  const url = `${SITE}/servicos/${slug}`;
  const title = escapeHtml(data.title);
  const description = escapeHtml(data.description);
  const jsonld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${url}#servico`,
        name: data.name,
        description: data.description,
        serviceType: data.name,
        areaServed: [{ "@type": "City", name: "Osasco" }, { "@type": "AdministrativeArea", name: "Região de Osasco" }],
        provider: { "@type": "LocalBusiness", "@id": `${SITE}/#business`, name: "Diniz Sitter", url: SITE },
        url,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: SITE },
          { "@type": "ListItem", position: 2, name: "Serviços", item: `${SITE}/servicos` },
          { "@type": "ListItem", position: 3, name: data.name, item: url },
        ],
      },
    ],
  };
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>`,
  ].join("\n    ");
}

/** Bloco visível sem JavaScript, para leitores que não executam o app. */
export function serviceNoscript(slug) {
  const data = SERVICE_SEO[slug];
  if (!data) return "";
  return `<noscript><div style="max-width:720px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;color:#33272b"><h1>${escapeHtml(data.name)} — Diniz Sitter</h1><p>${escapeHtml(data.intro)}</p><p>${escapeHtml(data.description)}</p><p><a href="/servicos">Ver todos os serviços</a> · <a href="/#agendamento">Agendar</a> · WhatsApp (11) 93375-3207</p></div></noscript>`;
}

/** Reescreve o index.html para a rota de serviço informada. */
export function applyServiceHead(html, slug) {
  const head = serviceHead(slug);
  if (!head) return html;
  return html
    .replace(/\s*<meta name="description"[^>]*>/g, "")
    .replace(/\s*<link rel="canonical"[^>]*>/g, "")
    .replace(/\s*<meta property="og:(title|description|url)"[^>]*>/g, "")
    .replace(/<title>[\s\S]*?<\/title>/, head)
    .replace('<div id="root"></div>', `<div id="root"></div>${serviceNoscript(slug)}`);
}
