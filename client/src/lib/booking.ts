export type Service = { id: string; title: string; category: string; tag: string; price: number; duration: number; desc: string };
export type Address = { cep: string; state: string; city: string; neighborhood: string; street: string; number: string; complement: string; reference: string };
export type PricingSnapshot = { mode: string; serviceCentsPerVisit: number; travelFeeCentsPerVisit: number; visits: number; totalCents: number; travelRoundTrip: boolean };
export type Hold = { token: string; expiresAt: string; holdMinutes: number; serviceLabel: string; date: string; times: string[]; totalCents: number; pricing?: PricingSnapshot | null; gatewayConfigured: boolean; provider?: string };
export type Booking = { code: string; customerName: string; phone?: string; email?: string | null; petName: string; address?: Address | null; serviceLabel: string; appointmentDate: string; appointmentTime: string; appointmentTimes?: string[]; totalCents: number; paymentCents?: number; pricing?: { mode: string; serviceCentsPerVisit: number; travelFeeCentsPerVisit: number; visits: number; totalCents: number; travelRoundTrip: boolean } | null; status: string; paymentStatus: string; token?: string; completedAt?: string | null; petProfile?: PetProfile | null };
export type PaymentTransaction = { id: string; provider?: string; method: string; installments: number; amountCents: number; status: string; checkoutUrl?: string | null; transactionNsu?: string | null; captureMethod?: string | null; orderNsu?: string };
export type SavedBooking = { token: string; code: string; petName: string };
export type Diagnosis = { title?: string; message?: string; action?: string; code?: string; status?: number };

export const defaultServices: Service[] = [
  { id: "viagem", title: "Visita domiciliar", category: "Visita e companhia", tag: "Para viagens", price: 49, duration: 60, desc: "Visita domiciliar para cuidar da rotina do seu pet: carinho, água fresca, passeio e o que foi combinado com você." },
  { id: "pos", title: "Cuidados pós-operatórios", category: "Saúde e recuperação", tag: "Cuidado especial", price: 54, duration: 60, desc: "Acompanhamento atento seguindo as orientações do veterinário." },
  { id: "fluido", title: "Fluidoterapia", category: "Saúde e recuperação", tag: "Atendimento pontual", price: 60, duration: 30, desc: "Administração de fluido com técnica e calma, conforme orientação veterinária." },
  { id: "banho", title: "Banho simples", category: "Higiene", tag: "Higiene", price: 40, duration: 60, desc: "Banho simples, com calma e atenção ao jeito de cada pet." },
  { id: "higiene", title: "Higiene e limpeza", category: "Rotina e bem-estar", tag: "Ambiente cuidado", price: 25, duration: 60, desc: "Limpeza do ambiente, tapetes, fezes, urina e caixas de areia." },
  { id: "passeios", title: "Passeios e atividades", category: "Atividades", tag: "Movimento", price: 40, duration: 60, desc: "Passeios combinados, exercícios e atividades adequadas ao seu pet." },
  { id: "especiais", title: "Cuidados especiais", category: "Cuidados especiais", tag: "Atenção individual", price: 45, duration: 60, desc: "Medicamentos orientados, idosos e observação de mudanças de saúde ou comportamento." },
];

export const petTypes = ["Cães", "Gatos", "Calopsitas", "Papagaios", "Agapornis", "Periquitos", "Coelhos", "Hamsters", "Porquinhos-da-índia", "Jabutis", "Outros"];
export const timeOptions = ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "19:00"];
export const maxTimes = 6;

/** Espelho das regras de functions/api/_availability.js (fonte da verdade no servidor). */
export const scheduleRules = {
  closedWeekdays: [0],
  weekday: { start: "08:00", end: "20:00" },
  saturday: { start: "08:00", lastStart: "14:00", close: "15:00" },
  packageSunday: { start: "08:00", close: "15:00" },
  defaultDuration: 60,
  slotMinutes: 30,
  ranges: [
    { start: "08:00", end: "11:30" },
    { start: "14:00", end: "20:00" },
  ],
};
export const hoursShort = "Seg a sex, 8h às 20h · Sábado, 8h às 15h";
export const hoursFull = "Avulsos: segunda a sexta, das 8h às 20h, e sábado, das 8h às 15h; domingo fechado. Pacotes podem incluir domingo, das 8h às 15h, conforme disponibilidade.";

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const timeOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export const weekdayOf = (iso: string) => parseISODate(iso).getDay();
export const isClosedDate = (iso: string) => scheduleRules.closedWeekdays.includes(weekdayOf(iso));

export function slotsForDate(iso: string, durationMinutes = scheduleRules.defaultDuration, { packageSundays = false }: { packageSundays?: boolean } = {}): string[] {
  const packageSunday = Boolean(iso && weekdayOf(iso) === 0 && packageSundays);
  if (!iso || (isClosedDate(iso) && !packageSunday)) return [];
  // O último início é o fechamento menos a duração: sábado (fecha 15h) com 60 min termina em 14:00.
  const weekendSchedule = weekdayOf(iso) === 6 || packageSunday;
  const limit = weekendSchedule ? Math.min(minutesOf(scheduleRules.saturday.lastStart), minutesOf(scheduleRules.saturday.close) - durationMinutes) : minutesOf(scheduleRules.weekday.end) - durationMinutes;
  const slots: string[] = [];
  for (const range of scheduleRules.ranges) {
    const end = Math.min(minutesOf(range.end), limit);
    for (let minutes = minutesOf(range.start); minutes <= end; minutes += scheduleRules.slotMinutes) slots.push(timeOf(minutes));
  }
  return slots;
}

export function nextOpenDate(iso: string): string {
  const date = parseISODate(iso);
  for (let guard = 0; guard < 14; guard += 1) {
    const candidate = toISODate(date);
    if (!isClosedDate(candidate)) return candidate;
    date.setDate(date.getDate() + 1);
  }
  return iso;
}

export type Availability = { date: string; closed: boolean; slots: string[]; bookedTimes: string[]; freeSlots?: number; hoursText?: string };
export type AvailabilityDay = { date: string; closed: boolean; totalSlots: number; freeSlots: number; availableVisits: number; available: boolean };
export type AvailabilityRange = { from: string; to: string; duration: number; requiredSlots: number; days: AvailabilityDay[]; hoursText?: string };

export async function fetchAvailability(date: string, duration = 0, signal?: AbortSignal): Promise<Availability> {
  const extra = duration > 0 ? `&duration=${encodeURIComponent(String(duration))}` : "";
  const response = await fetch(`/api/availability?date=${encodeURIComponent(date)}${extra}`, { signal });
  const data = await readApiResponse(response);
  if (!response.ok) throw new Error(data.error || "Não foi possível consultar a agenda.");
  if (typeof data.closed !== "boolean" || !Array.isArray(data.slots) || !Array.isArray(data.bookedTimes)) {
    throw new Error("A agenda não retornou uma disponibilidade válida.");
  }
  return {
    date,
    closed: data.closed,
    slots: data.slots,
    bookedTimes: data.bookedTimes,
    freeSlots: data.freeSlots,
    hoursText: data.hoursText,
  };
}

export async function fetchAvailabilityRange(from: string, to: string, duration: number, minFreeSlots: number, options: { signal?: AbortSignal; packageSchedule?: boolean } = {}): Promise<AvailabilityRange> {
  const query = new URLSearchParams({ from, to, duration: String(duration), minFreeSlots: String(minFreeSlots) });
  if (options.packageSchedule) query.set("schedule", "package");
  const response = await fetch(`/api/availability?${query.toString()}`, { signal: options.signal });
  const data = await readApiResponse(response);
  if (!response.ok) throw new Error(data.error || "Não foi possível consultar a agenda.");
  if (!Array.isArray(data.days)) throw new Error("A agenda não retornou a disponibilidade do período.");
  const days = data.days.map((day: Record<string, unknown>) => {
    if (typeof day.date !== "string" || typeof day.closed !== "boolean" || typeof day.available !== "boolean" || !Number.isInteger(day.totalSlots) || !Number.isInteger(day.freeSlots) || !Number.isInteger(day.availableVisits)) {
      throw new Error("A agenda retornou dados incompletos para o período.");
    }
    return {
      date: day.date,
      closed: day.closed,
      totalSlots: Number(day.totalSlots),
      freeSlots: Number(day.freeSlots),
      availableVisits: Number(day.availableVisits),
      available: day.available && !day.closed && Number(day.availableVisits) >= minFreeSlots,
    };
  });
  return { from, to, duration, requiredSlots: minFreeSlots, days, hoursText: data.hoursText };
}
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

export type PetProfile = {
  breed?: string; age?: string; weight?: string; sex?: string; size?: string; neutered?: string;
  conditions?: string; medications?: string; allergies?: string; vetName?: string; vetPhone?: string;
  emergencyName?: string; emergencyPhone?: string; feeding?: string; walk?: string; access?: string; notes?: string;
  medSchedules?: string; foodPortion?: string; vetAuthorization?: string; petPhoto?: string;
};
export const emptyPetProfile: PetProfile = {};
export const PET_PROFILE_KEY = "diniz_pet_profile";

export function loadPetProfile(): PetProfile {
  try {
    const raw = window.localStorage.getItem(PET_PROFILE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch { return {}; }
}

export function savePetProfile(profile: PetProfile) {
  try { window.localStorage.setItem(PET_PROFILE_KEY, JSON.stringify(profile)); } catch { /* navegador sem storage */ }
}
