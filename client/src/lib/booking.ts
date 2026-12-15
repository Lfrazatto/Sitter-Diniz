export type Service = { id: string; title: string; category: string; tag: string; price: number; duration: number; desc: string };
export type Address = { cep: string; state: string; city: string; neighborhood: string; street: string; number: string; complement: string; reference: string };
export type Hold = { token: string; expiresAt: string; holdMinutes: number; serviceLabel: string; date: string; times: string[]; totalCents: number; gatewayConfigured: boolean; provider?: string };
export type Booking = { code: string; customerName: string; phone?: string; petName: string; address?: Address | null; serviceLabel: string; appointmentDate: string; appointmentTime: string; appointmentTimes?: string[]; totalCents: number; paymentCents?: number; status: string; paymentStatus: string; token?: string };
export type PaymentTransaction = { id: string; provider?: string; method: string; installments: number; amountCents: number; status: string; checkoutUrl?: string | null; transactionNsu?: string | null; captureMethod?: string | null; orderNsu?: string };
export type SavedBooking = { token: string; code: string; petName: string };
export type Diagnosis = { title?: string; message?: string; action?: string; code?: string; status?: number };

export const defaultServices: Service[] = [
  { id: "viagem", title: "Visita domiciliar", category: "Atendimentos", tag: "Para viagens", price: 49, duration: 60, desc: "Alimentação, água, higiene, companhia e fotos do seu pet." },
  { id: "pos", title: "Pós-operatório", category: "Atendimentos", tag: "Cuidado especial", price: 54, duration: 60, desc: "Acompanhamento atento seguindo as orientações do veterinário." },
  { id: "fluido", title: "Fluido terapia", category: "Atendimentos", tag: "Atendimento pontual", price: 20, duration: 30, desc: "Administração de fluido com técnica e calma, conforme orientação veterinária." },
  { id: "banho", title: "Banho simples", category: "Atendimentos", tag: "Higiene", price: 20, duration: 60, desc: "Banho simples, com calma e atenção ao jeito de cada pet." },
  { id: "alimentacao", title: "Alimentação e hidratação", category: "Rotina e bem-estar", tag: "Rotina essencial", price: 25, duration: 60, desc: "Comida conforme a rotina, água fresca, potes higienizados e petiscos autorizados." },
  { id: "higiene", title: "Higiene e limpeza", category: "Rotina e bem-estar", tag: "Ambiente cuidado", price: 25, duration: 60, desc: "Limpeza do ambiente, tapetes, fezes, urina e caixas de areia." },
  { id: "passeios", title: "Passeios e atividades", category: "Atividades", tag: "Movimento", price: 35, duration: 60, desc: "Passeios combinados, exercícios e atividades adequadas ao seu pet." },
  { id: "especiais", title: "Cuidados especiais", category: "Cuidados especiais", tag: "Atenção individual", price: 45, duration: 60, desc: "Medicamentos orientados, idosos e observação de mudanças de saúde ou comportamento." },
];

export const petTypes = ["Cães", "Gatos", "Calopsitas", "Papagaios", "Agapornis", "Periquitos", "Coelhos", "Hamsters", "Porquinhos-da-índia", "Jabutis", "Outros"];
export const timeOptions = ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "19:00"];
export const maxTimes = 6;
export const STORAGE_KEY = "diniz_saved_bookings";

export const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const moneyFromCents = (cents: number) => money((Number.isFinite(cents) ? cents : 0) / 100);
export const formatDate = (value: string) => String(value || "").split("-").reverse().join("/");
export const capitalize = (text: string) => text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
export const formatDateLong = (value: string) => {
  const [year, month, day] = String(value || "").split("-").map(Number);
  if (!year || !month || !day) return "";
  return capitalize(new Date(year, month - 1, day).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }));
};
export const toISODate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const parseISODate = (value: string) => {
  const [year, month, day] = String(value || "").split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : new Date();
};
export const tomorrow = () => { const date = new Date(); date.setDate(date.getDate() + 1); return toISODate(date); };
export const maxBookingDate = () => { const date = new Date(); date.setDate(date.getDate() + 120); return toISODate(date); };
export const todayISO = () => toISODate(new Date());

export const maskPhone = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};
export const maskCep = (value: string) => value.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");

export const paymentStatusText = (status: string) => ({ pending: "Aguardando pagamento", approved: "Pagamento aprovado", refused: "Pagamento recusado", expired: "Pagamento expirado", cancelled: "Pagamento cancelado", refund_pending: "Reembolso solicitado", refunded: "Reembolso concluído", review: "Em análise" }[status] || status);

export async function readApiResponse(response: Response): Promise<Record<string, any>> {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {
      error: response.status >= 500
        ? "O servidor encontrou um erro inesperado. Tente novamente em instantes."
        : "A resposta do servidor não pôde ser interpretada. Tente novamente.",
      code: "invalid_json_response",
    };
  }
}

export function loadSaved(): SavedBooking[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item?.token && item?.code).slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function rememberSavedBooking(token: string | undefined, code: string, petName: string) {
  if (!token || !code) return;
  const next = [{ token, code, petName: petName || "Pet" }, ...loadSaved().filter(item => item.code !== code)].slice(0, 8);
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* navegador sem storage */ }
}
