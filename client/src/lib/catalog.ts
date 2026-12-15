import { Bath, Bone, Footprints, Heart, House, Sparkles, Stethoscope, Utensils, type LucideIcon } from "lucide-react";

export type CatalogService = { id: string; title: string; category: string; icon: LucideIcon; text: string };

export const catalog: CatalogService[] = [
  { id: "viagem", title: "Visita domiciliar", category: "Visita e companhia", icon: House, text: "Alimentação, água, higiene, companhia e fotos do seu pet." },
  { id: "pos", title: "Pós-operatório", category: "Saúde e recuperação", icon: Stethoscope, text: "Acompanhamento atento seguindo as orientações do veterinário." },
  { id: "fluido", title: "Fluido terapia", category: "Saúde e recuperação", icon: Bath, text: "Administração de fluido com técnica e calma, conforme orientação veterinária." },
  { id: "banho", title: "Banho simples", category: "Higiene", icon: Bath, text: "Banho simples, com calma e atenção ao jeito de cada pet." },
  { id: "alimentacao", title: "Alimentação e hidratação", category: "Rotina e bem-estar", icon: Utensils, text: "Comida conforme a rotina, água fresca, potes higienizados e petiscos autorizados." },
  { id: "higiene", title: "Higiene e limpeza", category: "Rotina e bem-estar", icon: Sparkles, text: "Limpeza do ambiente, tapetes, fezes, urina e caixas de areia." },
  { id: "passeios", title: "Passeios e atividades", category: "Atividades", icon: Footprints, text: "Passeios combinados, exercícios e atividades adequadas ao seu pet." },
  { id: "especiais", title: "Cuidados especiais", category: "Cuidados especiais", icon: Heart, text: "Medicamentos orientados, atenção a idosos e observação de alterações." },
];

export const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export type ServicePrice = { id: string; priceCents: number; duration: number };
