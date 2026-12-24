import { Bath, Footprints, Heart, House, PawPrint, Sparkles, Stethoscope, type LucideIcon } from "lucide-react";

export type CatalogService = { id: string; title: string; category: string; icon: LucideIcon; text: string };

export const catalog: CatalogService[] = [
  { id: "viagem", title: "Visita domiciliar", category: "Visita e companhia", icon: House, text: "Visita domiciliar para cuidar da rotina do seu pet: carinho, água fresca, passeio e o que foi combinado com você." },
  { id: "pos", title: "Cuidados pós-operatórios", category: "Saúde e recuperação", icon: Stethoscope, text: "Acompanhamento atento seguindo as orientações do veterinário." },
  { id: "fluido", title: "Fluidoterapia", category: "Saúde e recuperação", icon: Bath, text: "Administração de fluido com técnica e calma, conforme orientação veterinária." },
  { id: "banho", title: "Banho simples", category: "Higiene", icon: Bath, text: "Banho simples, com calma e atenção ao jeito de cada pet." },
  { id: "higiene", title: "Higiene e limpeza", category: "Rotina e bem-estar", icon: Sparkles, text: "Limpeza do ambiente, tapetes, fezes, urina e caixas de areia." },
  { id: "passeios", title: "Passeios e atividades", category: "Atividades", icon: Footprints, text: "Passeios combinados, exercícios e atividades adequadas ao seu pet." },
  { id: "especiais", title: "Cuidados especiais", category: "Cuidados especiais", icon: Heart, text: "Medicamentos orientados, atenção a idosos e observação de alterações." },
];

export const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export type ServicePrice = { id: string; title?: string; priceCents: number; duration: number };

export function catalogForPrices(prices: ServicePrice[]) {
  return prices.map((price) => {
    const existing = catalog.find((item) => item.id === price.id);
    if (existing) return { ...existing, title: price.title || existing.title };
    return {
      id: price.id,
      title: price.title || price.id.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
      category: "Cuidado personalizado",
      icon: PawPrint,
      text: "Atendimento personalizado para o seu pet. Consulte os detalhes com a Mariana antes de agendar.",
    };
  });
}
