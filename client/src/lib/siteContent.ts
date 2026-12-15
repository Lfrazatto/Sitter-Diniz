import { useEffect, useState } from "react";

/**
 * Textos editáveis pelo admin ("Conteúdo do site").
 * A página pública lê /api/site-content e, se a API falhar ou o campo estiver
 * vazio, usa o texto padrão abaixo — nunca fica uma tela vazia.
 */
export const DEFAULT_SITE_CONTENT = {
  "home.heroTitle": "Seu pet cuidado com carinho, <em>mesmo quando você não está por perto.</em>",
  "home.heroSubtitle": "Cuidado domiciliar para cães, gatos, aves e pets ornamentais em Osasco e região.",
  "about.heroTitle": "Mariana Diniz: cuidado com <em>nome, rosto e rotina.</em>",
  "about.heroSubtitle": "Pet sitter formada em Auxiliar Veterinária. Cuido de cães, gatos, aves e pets ornamentais na casa deles, em Osasco e região.",
  "about.historyIntro": "Eu sou a Mariana, apaixonada por animais e fundadora da Diniz Sitter. Criei este espaço para que você possa viajar, trabalhar ou simplesmente respirar tranquilo sabendo que seu melhor amigo está em boas mãos.",
  "about.historyStarted": "Muitos tutores precisam de alguém de confiança para cuidar do pet quando saem, viajam ou passam longos períodos fora de casa. Foi pensando nisso que transformei minha paixão e meus estudos em um serviço de pet sitter com atendimento domiciliar em Osasco (SP).",
  "about.historyAnimals": "Os animais fazem parte da minha vida pessoal. Tenho contato próximo com várias espécies, especialmente aves: meu agapornis, o Pipo, me mostra todos os dias que cada espécie tem comportamento, necessidades e personalidade próprias.",
  "about.historyClosing": "Sou formada em Auxiliar Veterinária e meu trabalho respeita a rotina de cada animal, transformando cada visita em um momento seguro, leve e cheio de carinho.",
  "about.highlight": "Carinho é importante, mas cuidar de animais exige responsabilidade, paciência, conhecimento e compromisso.",
  "about.card1Title": "Auxiliar Veterinária",
  "about.card1Text": "Formada em Auxiliar Veterinária, com estudos em anatomia animal, comportamento, manejo e contenção, biossegurança, parâmetros vitais e rotina clínica.",
  "about.card2Title": "Em constante aprendizado",
  "about.card2Text": "Sempre buscando ampliar meus conhecimentos sobre saúde, comportamento e bem-estar animal.",
  "about.card3Title": "Experiência",
  "about.card3Text": "Atendimento domiciliar a cães, gatos, aves e pets ornamentais em Osasco e região, respeitando a rotina de cada pet.",
  "about.legalNotice": "O serviço de pet sitter não substitui consultas, diagnósticos ou procedimentos veterinários. Em caso de necessidade, o tutor é avisado para buscar atendimento profissional.",
  "footer.text": "Cuidado domiciliar para cães, gatos, aves e pets ornamentais, com atenção individual e atualizações para o tutor.",
  "contact.email": "dinizsitter@gmail.com",
  "contact.whatsapp": "5511933753207",
} as const;

export type SiteContentKey = keyof typeof DEFAULT_SITE_CONTENT;
export type SiteContent = Record<SiteContentKey, string>;

export const SITE_CONTENT_LABELS: Array<[SiteContentKey, string]> = [
  ["home.heroTitle", "Início — título do topo (aceita <em>…</em> para destaque)"],
  ["home.heroSubtitle", "Início — subtítulo do topo"],
  ["about.heroTitle", "Sobre a Mariana — título do topo (aceita <em>…</em>)"],
  ["about.heroSubtitle", "Sobre a Mariana — subtítulo do topo"],
  ["about.historyIntro", "História — parágrafo de abertura"],
  ["about.historyStarted", "História — como a Diniz Sitter começou"],
  ["about.historyAnimals", "História — os animais na vida da Mariana"],
  ["about.historyClosing", "História — parágrafo de fechamento"],
  ["about.highlight", "História — frase de destaque"],
  ["about.card1Title", "Card 1 — título"],
  ["about.card1Text", "Card 1 — texto"],
  ["about.card2Title", "Card 2 — título"],
  ["about.card2Text", "Card 2 — texto"],
  ["about.card3Title", "Card 3 — título"],
  ["about.card3Text", "Card 3 — texto"],
  ["about.legalNotice", "Aviso legal abaixo dos cards"],
  ["footer.text", "Rodapé — texto da marca"],
  ["contact.email", "Contato — e-mail"],
  ["contact.whatsapp", "Contato — WhatsApp (só números, com 55)"],
];

export const MAX_FIELD_LENGTH = 2000;

let cache: Promise<Partial<SiteContent>> | null = null;

function load(): Promise<Partial<SiteContent>> {
  if (!cache) {
    cache = fetch("/api/site-content")
      .then((response): Promise<unknown> => (response.ok ? response.json() : Promise.resolve({})))
      .then((raw) => { const data = raw as { content?: Partial<SiteContent> } | null; return data && data.content && typeof data.content === "object" ? data.content : {}; })
      .catch(() => ({}));
  }
  return cache;
}

/** Textos padrão na primeira renderização (sem atraso) e os salvos quando chegarem. */
export function useSiteContent(): SiteContent {
  const [content, setContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  useEffect(() => {
    let active = true;
    load().then((saved) => {
      if (!active || !saved) return;
      const merged = { ...DEFAULT_SITE_CONTENT } as SiteContent;
      for (const key of Object.keys(DEFAULT_SITE_CONTENT) as SiteContentKey[]) {
        const value = typeof saved[key] === "string" ? String(saved[key]).trim() : "";
        if (value) merged[key] = value;
      }
      setContent(merged);
    });
    return () => { active = false; };
  }, []);
  return content;
}

/** Escapa o texto e deixa só <em>…</em> como marcação (destaque da marca). */
export function brandHtml(text: string): string {
  return String(text)
    .replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char)
    .replace(/&lt;em&gt;/g, "<em>")
    .replace(/&lt;\/em&gt;/g, "</em>");
}
