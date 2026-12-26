import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Clock3, CreditCard, Loader2, MapPin, MessageCircle, PawPrint, QrCode, ShieldCheck, Sparkles } from "lucide-react";
import ProgressSteps from "./ProgressSteps";
import ServiceCard from "./ServiceCard";
import SummaryPanel from "./SummaryPanel";
import BookingCalendar from "./BookingCalendar";
import TimeSlots from "./TimeSlots";
import AnimatedMoney from "./AnimatedMoney";
import { Field, Notice, StatusPanel } from "./ui";
import {
  defaultServices, fetchAvailability, fetchAvailabilityRange, formatDate, formatDateLong, maskCep, maskPhone, maxBookingDate, money, nextOpenDate, paymentStatusText,
  emptyPetProfile, loadPetProfile, readApiResponse, rememberSavedBooking, savePetProfile, slotsForDate, tomorrow,
  type Address, type AvailabilityDay, type Booking, type Diagnosis, type Hold, type PaymentTransaction, type PetProfile, type Service,
} from "@/lib/booking";
import { track } from "@/lib/analytics";
import { catalogForPrices } from "@/lib/catalog";
import { fallbackCommercialPricing, type CommercialPricing } from "@/lib/prices";

const stepTitles = ["Escolha seus serviços", "Escolha a data e os horários", "Seus dados", "Pagamento seguro"];
const stepShort = ["Serviços", "Data e horários", "Seus dados", "Pagamento"];

type FormState = { customerName: string; phone: string; email: string; petName: string; petType: string; otherPetType: string; address: Address };
type Errors = Partial<Record<"customerName" | "phone" | "email" | "petName" | "petType" | "cep" | "state" | "city" | "neighborhood" | "street" | "number", string>>;
type PackageAvailabilityStatus = "idle" | "loading" | "ready" | "error";

const emptyAddress: Address = { cep: "", state: "", city: "", neighborhood: "", street: "", number: "", complement: "", reference: "" };
const emptyForm: FormState = { customerName: "", phone: "", email: "", petName: "", petType: "Cães", otherPetType: "", address: emptyAddress };

function addIsoDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function buildPackageDateRange(startDate: string, weeks: number) {
  return Array.from({ length: weeks * 7 }, (_, index) => addIsoDays(startDate, index));
}

function differenceInIsoDays(startDate: string, endDate: string) {
  return Math.round((Date.parse(`${endDate}T00:00:00.000Z`) - Date.parse(`${startDate}T00:00:00.000Z`)) / 86400000);
}

function formatPackageDate(isoDate: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${isoDate}T12:00:00.000Z`));
}

function packageWeekdayLabel(isoDate: string) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${isoDate}T12:00:00.000Z`)).replace(/\.$/, "");
}

function visitTimesOverlap(first: string, second: string, duration: number) {
  const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  const firstStart = minutes(first);
  const secondStart = minutes(second);
  return firstStart < secondStart + duration && secondStart < firstStart + duration;
}

export default function BookingWizard({ onSaved }: { onSaved?: () => void }) {
  const initialParams = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  const initialPackageService = initialParams.get("service") || "viagem";
  const initialPackageAllowed = Object.hasOwn(fallbackCommercialPricing.packagePricesCents, initialPackageService);
  const initialPackageWeeks = Math.min(4, Math.max(1, Number(initialParams.get("weeks")) || 1));
  const initialPackageStartDate = tomorrow();
  const [services, setServices] = useState<Service[]>(defaultServices);
  const [selected, setSelected] = useState<string[]>(["viagem"]);
  const [commercialPricing, setCommercialPricing] = useState<CommercialPricing>(fallbackCommercialPricing);
  const [mode, setMode] = useState<"avulsa" | "pacote">(initialParams.get("mode") === "package" && initialPackageAllowed ? "pacote" : "avulsa");
  const [packageService, setPackageService] = useState(initialPackageAllowed ? initialPackageService : "viagem");
  const [packageWeeks, setPackageWeeks] = useState(initialPackageWeeks);
  const [packageStartDate, setPackageStartDate] = useState(initialPackageStartDate);
  const [packageDates, setPackageDates] = useState<string[]>(() => buildPackageDateRange(initialPackageStartDate, initialPackageWeeks));
  const [packageAvailability, setPackageAvailability] = useState<Record<string, AvailabilityDay>>({});
  const [packageAvailabilityStatus, setPackageAvailabilityStatus] = useState<PackageAvailabilityStatus>("idle");
  const [dailyVisits, setDailyVisits] = useState(initialParams.get("mode") === "package" && initialPackageAllowed ? 2 : 1);
  const [date, setDate] = useState(() => nextOpenDate(tomorrow()));
  const [times, setTimes] = useState<string[]>(() => {
    const firstDay = slotsForDate(nextOpenDate(tomorrow()));
    return firstDay.includes("10:00") ? ["10:00"] : firstDay.slice(0, 1);
  });
  const [slots, setSlots] = useState<string[]>(() => slotsForDate(nextOpenDate(tomorrow())));
  const [closed, setClosed] = useState(false);
  const [bookedTimes, setBookedTimes] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState("");
  const [step, setStep] = useState(1);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [petProfile, setPetProfile] = useState<PetProfile>(emptyPetProfile);
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [cepStatus, setCepStatus] = useState<"" | "loading" | "ok" | "error">("");
  const [hold, setHold] = useState<Hold | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [paymentTransaction, setPaymentTransaction] = useState<PaymentTransaction | null>(null);
  const [paymentNotice, setPaymentNotice] = useState("");
  const [paymentDiagnosis, setPaymentDiagnosis] = useState<Diagnosis | null>(null);
  const [paymentLoading, setPaymentLoading] = useState<"PIX" | "CREDIT_CARD" | "REFRESH" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [remaining, setRemaining] = useState("");
  const [paid, setPaid] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(1);

  const minDate = tomorrow();
  const maxDate = maxBookingDate();
  const packagePeriodDates = useMemo(() => buildPackageDateRange(packageStartDate, packageWeeks), [packageStartDate, packageWeeks]);
  const packageEndDate = packagePeriodDates[packagePeriodDates.length - 1] || packageStartDate;
  const packageLatestStartDate = addIsoDays(maxDate, -(packageWeeks * 7 - 1));
  const selectedPackageDates = useMemo(() => packagePeriodDates.filter(day => packageDates.includes(day)), [packagePeriodDates, packageDates]);
  const packageDuration = services.find(service => service.id === packageService)?.duration || 60;
  const packageEligibleDates = useMemo(() => packagePeriodDates.filter(day => slotsForDate(day, packageDuration, { packageSundays: true }).length >= dailyVisits), [packagePeriodDates, packageDuration, dailyVisits]);
  const packageAvailableDates = useMemo(() => packageEligibleDates.filter(day => packageAvailability[day]?.available), [packageEligibleDates, packageAvailability]);

  useEffect(() => {
    fetch("/api/settings")
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (data?.commercialPricing && Number.isInteger(data.commercialPricing.travelFeeCents)) {
          setCommercialPricing({ ...fallbackCommercialPricing, ...data.commercialPricing, packageTravelIncluded: true });
        }
        if (Array.isArray(data?.services) && data.services.length) {
          const cards = catalogForPrices(data.services);
          const nextServices = cards.map(card => {
            const defaults = defaultServices.find(service => service.id === card.id);
            const price = data.services.find((item: { id: string }) => item.id === card.id);
            return {
              id: card.id,
              title: card.title,
              category: card.category,
              tag: defaults?.tag || card.category,
              price: price.priceCents / 100,
              duration: price.duration,
              desc: card.text,
            };
          });
          setServices(nextServices);
          setSelected(current => {
            const stillActive = current.filter(id => nextServices.some(service => service.id === id));
            return stillActive.length ? stillActive : [nextServices[0].id];
          });
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => { setPetProfile(loadPetProfile()); }, []);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("service");
    const requestedMode = new URLSearchParams(window.location.search).get("mode");
    if (requested && services.some(service => service.id === requested)) {
      setSelected([requested]);
      const packageAllowed = Object.hasOwn(fallbackCommercialPricing.packagePricesCents, requested);
      if (packageAllowed) setPackageService(requested);
      if (requestedMode === "package") setMode(packageAllowed ? "pacote" : "avulsa");
      window.setTimeout(() => document.getElementById("agendamento")?.scrollIntoView({ behavior: "smooth" }), 120);
    }
  }, [services]);

  // Cartões de serviço do site: seleciona o serviço sem recarregar a página.
  useEffect(() => {
    const onSelect = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (!id || !services.some(service => service.id === id)) return;
      setSelected([id]);
      setStep(1);
      document.getElementById("agendamento")?.scrollIntoView({ behavior: "smooth" });
    };
    window.addEventListener("ds:select-service", onSelect);
    return () => window.removeEventListener("ds:select-service", onSelect);
  }, [services]);

  // ViaCEP: preenche endereço a partir do CEP digitado.
  useEffect(() => {
    const digits = form.address.cep.replace(/\D/g, "");
    if (digits.length !== 8) { setCepStatus(""); return; }
    const controller = new AbortController();
    setCepStatus("loading");
    fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (data && !data.erro) {
          setCepStatus("ok");
          setForm(current => ({ ...current, address: { ...current.address, state: data.uf || current.address.state, city: data.localidade || current.address.city, neighborhood: data.bairro || current.address.neighborhood, street: data.logradouro || current.address.street } }));
          setErrors(current => ({ ...current, cep: undefined, state: undefined, city: undefined, neighborhood: undefined, street: undefined }));
        } else {
          setCepStatus("error");
        }
      })
      .catch((error: unknown) => {
        if ((error as Error)?.name !== "AbortError") setCepStatus("error");
      });
    return () => controller.abort();
  }, [form.address.cep]);

  const selectedServices = useMemo(() => services.filter(service => selected.includes(service.id)), [services, selected]);
  const servicePerVisit = useMemo(() => selectedServices.reduce((sum, service) => sum + service.price, 0), [selectedServices]);
  const perVisit = servicePerVisit + commercialPricing.travelFeeCents / 100;
  const duration = useMemo(() => selectedServices.length ? Math.max(...selectedServices.map(service => service.duration)) : 60, [selectedServices]);
  useEffect(() => {
    let active = true;
    setSlotsLoading(true);
    setSlotsError("");
    fetchAvailability(date, duration)
      .then(data => {
        if (!active) return;
        setSlots(data.slots);
        setClosed(data.closed);
        setBookedTimes(data.bookedTimes);
        setTimes(current => current.filter((time, index) => data.slots.includes(time) && !data.bookedTimes.includes(time) && !current.slice(0, index).some(previous => visitTimesOverlap(previous, time, duration))));
        if (data.closed) {
          setNotice("Domingo é nosso dia de descanso. Escolha outra data.");
          setDate(current => current === date ? nextOpenDate(date) : current);
        }
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
        setClosed(false);
        setBookedTimes([]);
        setTimes([]);
        setSlotsError("Não foi possível consultar a agenda. Os horários não serão exibidos até a consulta funcionar.");
      })
      .finally(() => { if (active) setSlotsLoading(false); });
    return () => { active = false; };
  }, [date, duration]);

  useEffect(() => {
    if (mode !== "pacote") return;
    const controller = new AbortController();
    setPackageAvailabilityStatus("loading");
    setPackageAvailability({});
    fetchAvailabilityRange(packageStartDate, packageEndDate, packageDuration, dailyVisits, { signal: controller.signal, packageSchedule: true })
      .then(result => {
        const byDate = Object.fromEntries(result.days.map(day => [day.date, day]));
        setPackageAvailability(byDate);
        setPackageDates(current => current.filter(day => byDate[day]?.available));
        setPackageAvailabilityStatus("ready");
      })
      .catch(error => {
        if ((error as Error)?.name === "AbortError") return;
        setPackageAvailability({});
        setPackageDates([]);
        setPackageAvailabilityStatus("error");
      });
    return () => controller.abort();
  }, [mode, packageStartDate, packageEndDate, packageDuration, dailyVisits]);

  const visits = Math.max(1, times.length);
  const total = perVisit * visits;

  function changePackageWeeks(nextWeeks: number) {
    const hadFullCoverage = packageFullCoverage;
    const nextRange = buildPackageDateRange(packageStartDate, nextWeeks);
    setPackageWeeks(nextWeeks);
    setPackageDates(current => hadFullCoverage ? nextRange : current.filter(day => nextRange.includes(day)));
  }

  function changePackageStartDate(nextStartDate: string) {
    if (!nextStartDate) return;
    const offsets = selectedPackageDates.map(day => differenceInIsoDays(packageStartDate, day));
    const nextRange = buildPackageDateRange(nextStartDate, packageWeeks);
    setPackageStartDate(nextStartDate);
    setPackageDates(offsets.filter(offset => offset >= 0 && offset < nextRange.length).map(offset => addIsoDays(nextStartDate, offset)));
  }

  function togglePackageDate(day: string) {
    if (packageAvailabilityStatus !== "ready" || !packageAvailability[day]?.available) return;
    setNotice("");
    setPackageDates(current => current.includes(day) ? current.filter(item => item !== day) : [...current, day].sort());
  }

  function requestPackageQuote() {
    if (packageAvailabilityStatus !== "ready" || selectedPackageDates.some(day => !packageAvailability[day]?.available)) {
      setNotice("A disponibilidade deste período ainda não foi confirmada. Aguarde a consulta ou tente novamente.");
      return;
    }
    const service = services.find(item => item.id === packageService);
    if (!service) return;
    const weeks = Math.min(4, Math.max(1, packageWeeks));
    const packagePriceCents = commercialPricing.packagePricesCents[packageService]?.[weeks - 1];
    if (!selectedPackageDates.length) {
      setNotice("Marque pelo menos uma data de atendimento para solicitar o pacote.");
      return;
    }
    if (!Object.hasOwn(fallbackCommercialPricing.packagePricesCents, packageService)) {
      setNotice("Este serviço não possui pacote fixo. Se precisar de mais visitas, peça um orçamento pelo WhatsApp.");
      return;
    }
    const count = selectedPackageDates.length * dailyVisits;
    const dates = selectedPackageDates.map(formatPackageDate).join(", ");
    const period = `${formatPackageDate(packageStartDate)} a ${formatPackageDate(packageEndDate)}`;
    const message = packageFixedPriceAvailable
      ? `Oi, Mariana! Quero solicitar o pacote de ${service.title} por ${weeks} ${weeks === 1 ? "semana" : "semanas"}.\nPeríodo: ${period}.\nDatas selecionadas (${selectedPackageDates.length}): ${dates}.\nFrequência: 2 visitas em cada data (${count} visitas no total).\n\nValor da tabela: ${money(packagePriceCents / 100)}.\nLocomoção de ida e volta inclusa, sem adicional.\n\nQuero combinar os horários com você antes de confirmar. Depois combinamos o pagamento; este pedido não inicia nenhuma cobrança. Meu pet: [nome]. Endereço/bairro: [informar].`
      : `Oi, Mariana! Quero pedir um orçamento para ${service.title} por ${weeks} ${weeks === 1 ? "semana" : "semanas"}.\nPeríodo: ${period}.\nDatas que desejo (${selectedPackageDates.length} de ${packageAvailableDates.length} datas com capacidade): ${dates}.\nFrequência: ${dailyVisits} ${dailyVisits === 1 ? "visita" : "visitas"} em cada data (${count} visitas no total).\n\nEntendi que o valor fixo depende de 2 visitas por dia em todas as datas atendíveis do período. Esta seleção precisa de orçamento personalizado. Por favor, confirme o valor total com a locomoção inclusa, sem somar a taxa avulsa, e os horários antes de qualquer confirmação ou pagamento. Este pedido não inicia cobrança. Meu pet: [nome]. Endereço/bairro: [informar].`;
    window.open(`https://wa.me/5511933753207?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  }

  // Anúncio e foco ao trocar de etapa (acessibilidade).
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    headingRef.current?.focus({ preventScroll: true });
    if (step <= 4) {
      const card = document.querySelector(".bk-card");
      card?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
  }, [step]);

  // Contagem regressiva do hold de 30 minutos.
  useEffect(() => {
    if (!hold?.expiresAt || step !== 4) return;
    const update = () => {
      const diff = Date.parse(hold.expiresAt) - Date.now();
      if (diff <= 0) { setRemaining("expirado"); return; }
      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setRemaining(`${minutes}min ${String(seconds).padStart(2, "0")}s`);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [hold, step]);

  // Consulta automática do pagamento enquanto o checkout está aberto.
  useEffect(() => {
    if (!hold?.token || step !== 4 || paid) return;
    let active = true;
    const poll = async () => {
      try {
        const response = await fetch(`/api/payments?token=${encodeURIComponent(hold.token)}`);
        if (!response.ok) return;
        const data = await response.json();
        if (!active) return;
        const latest = data.transactions?.[0];
        if (latest) setPaymentTransaction(latest);
        if (data.confirmed && data.booking) markPaid(data);
      } catch { /* tenta no próximo ciclo */ }
    };
    const timer = window.setInterval(poll, 6000);
    return () => { active = false; window.clearInterval(timer); };
  }, [hold, step, paid]);

  function markPaid(data: Record<string, any>) {
    const confirmed = data.booking as Booking;
    if (!confirmed) return;
    setBooking(confirmed);
    setPaid(true);
    setStep(5);
    track("purchase", { value: Number(confirmed.totalCents || 0) / 100, currency: "BRL", services: selected.length });
    rememberSavedBooking(hold?.token, confirmed.code, form.petName || confirmed.petName);
    onSaved?.();
  }

  const goTo = (next: number) => {
    setNotice("");
    setStep(next);
    // Um evento por etapa permite medir onde o visitante abandona o agendamento.
    if (next === 2) track("begin_checkout", { services: selected.length, slots: times.length });
    if (next === 3) track("add_shipping_info", { shipping_tier: "domicilio", slots: times.length });
    if (next === 4) track("add_payment_info", { payment_type: "pendente" });
  };

  const toggleService = (id: string) => {
    setNotice("");
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  };

  const changeDate = (value: string) => {
    setNotice("");
    if (!slotsForDate(value, duration).length) {
      setNotice("Não atendemos aos domingos. Escolha outra data.");
      return;
    }
    setDate(value);
    setTimes([]);
  };

  const toggleTime = (value: string) => {
    setNotice("");
    if (!times.includes(value) && times.some(time => visitTimesOverlap(time, value, duration))) { setNotice("Os horários escolhidos se sobrepõem considerando a duração do serviço. Selecione outro início."); return; }
    if (!times.includes(value) && times.length >= dailyVisits) { setNotice(`Você escolheu ${dailyVisits} ${dailyVisits === 1 ? "visita" : "visitas"} por dia. Selecione exatamente essa quantidade de horários.`); return; }
    setTimes(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value].sort());
  };

  function validate(): Errors {
    const next: Errors = {};
    if (form.customerName.trim().length < 2) next.customerName = "Informe seu nome completo.";
    if (form.phone.replace(/\D/g, "").length < 10) next.phone = "Informe um WhatsApp válido com DDD.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = "Informe um e-mail válido para receber a confirmação.";
    if (!form.petName.trim()) next.petName = "Como o seu pet se chama?";
    if (form.petType === "Outros" && !form.otherPetType.trim()) next.petType = "Conte qual é o tipo do animal.";
    if (!/^\d{5}-?\d{3}$/.test(form.address.cep)) next.cep = "Informe um CEP válido (00000-000).";
    if (!form.address.state.trim()) next.state = "Informe o estado.";
    if (!form.address.city.trim()) next.city = "Informe a cidade.";
    if (!form.address.neighborhood.trim()) next.neighborhood = "Informe o bairro.";
    if (!form.address.street.trim()) next.street = "Informe a rua ou avenida.";
    if (!form.address.number.trim()) next.number = "Informe o número.";
    return next;
  }

  function updateField<K extends keyof FormState>(key: K, value: FormState[K], errorKey?: keyof Errors) {
    setForm(current => ({ ...current, [key]: value }));
    if (errorKey) setErrors(current => ({ ...current, [errorKey]: undefined }));
  }

  function updateProfile<K extends keyof PetProfile>(key: K, value: string) {
    setPetProfile(current => ({ ...current, [key]: value }));
  }

  function updateAddress<K extends keyof Address>(key: K, value: string, errorKey?: keyof Errors) {
    setForm(current => ({ ...current, address: { ...current.address, [key]: value } }));
    if (errorKey) setErrors(current => ({ ...current, [errorKey]: undefined }));
  }

  async function submitBooking() {
    setNotice("");
    if (times.length !== dailyVisits) { setStep(2); setNotice(`Escolha exatamente ${dailyVisits} ${dailyVisits === 1 ? "horário" : "horários"}, conforme a frequência diária selecionada.`); return; }
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      setNotice("Revise os campos destacados para continuar.");
      requestAnimationFrame(() => document.querySelector<HTMLElement>(".bk-field.has-error input, .bk-field.has-error select")?.focus());
      return;
    }
    const petType = form.petType === "Outros" ? form.otherPetType.trim() : form.petType;
    const address = form.address;
    setSubmitting(true);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, email: form.email.trim(), petType, address: { ...address, cep: address.cep.replace(/\D/g, "").replace(/(\d{5})(\d{3})/, "$1-$2") }, services: selected, times, date, petProfile: { ...petProfile, lgpdConsent: "Sim" } }),
      });
      const data = await readApiResponse(response);
      if (!response.ok) {
        if (data.code === "slot_conflict") {
          setStep(2);
          setNotice(data.error || "Esse horário acabou de ser reservado. Escolha outro.");
          fetch(`/api/bookings?date=${encodeURIComponent(date)}`).then(item => item.ok ? item.json() : null).then(item => setBookedTimes(item?.bookedTimes || [])).catch(() => undefined);
          return;
        }
        throw new Error(data.error || "Não foi possível iniciar o agendamento.");
      }
      savePetProfile(petProfile);
      setLgpdConsent(false);
      setHold(data.hold);
      setStep(4);
      setPaymentNotice("Escolha Pix ou cartão. Você será levado ao checkout seguro da InfinitePay e o horário fica segurado por 30 minutos.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível iniciar o agendamento.");
    } finally {
      setSubmitting(false);
    }
  }

  function pickPetPhoto(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setNotice("Use uma foto do pet em JPG, PNG ou WebP."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const max = 320;
        const scale = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
        updateProfile("petPhoto", canvas.toDataURL("image/jpeg", 0.7).slice(0, 60000));
      };
      image.onerror = () => setNotice("Não foi possível ler a foto. Tente outra imagem.");
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function startPayment(method: "PIX" | "CREDIT_CARD") {
    const activeToken = hold?.token;
    if (!activeToken || paymentLoading) return;
    setPaymentLoading(method);
    setPaymentNotice("");
    setPaymentDiagnosis(null);
    try {
      const response = await fetch("/api/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: activeToken, method }) });
      const data = await readApiResponse(response);
      if (!response.ok) {
        setPaymentDiagnosis(data.diagnosis || null);
        throw new Error(data.error || "Não foi possível iniciar o pagamento.");
      }
      if (data.paid && data.booking) { markPaid(data); return; }
      if (data.checkoutUrl) {
        setPaymentTransaction(data.transaction || null);
        try { window.sessionStorage.setItem("diniz_checkout_token", activeToken); } catch { /* ignora navegador sem storage */ }
        setPaymentNotice("Abrindo o checkout seguro da InfinitePay...");
        window.location.assign(data.checkoutUrl);
        return;
      }
      setPaymentTransaction(data.transaction || null);
      setPaymentNotice("Cobrança criada. A reserva será confirmada assim que o pagamento for validado pela InfinitePay.");
    } catch (error) {
      setPaymentNotice(error instanceof Error ? error.message : "Não foi possível iniciar o pagamento.");
    } finally {
      setPaymentLoading(null);
    }
  }

  async function refreshPayment() {
    if (!hold?.token || paymentLoading) return;
    setPaymentLoading("REFRESH");
    try {
      const response = await fetch(`/api/payments?token=${encodeURIComponent(hold.token)}&refresh=1`);
      const data = await readApiResponse(response);
      const latest = data.transactions?.[0];
      if (latest) setPaymentTransaction(latest);
      if (data.confirmed && data.booking) markPaid(data);
      else setPaymentNotice("O pagamento ainda não foi identificado. A confirmação automática pode levar alguns segundos após a aprovação no checkout.");
    } catch {
      setPaymentNotice("Não foi possível consultar o pagamento agora.");
    } finally {
      setPaymentLoading(null);
    }
  }

  function resetBooking() {
    setHold(null); setBooking(null); setPaid(false); setStep(1);
    setPaymentTransaction(null); setPaymentNotice(""); setPaymentDiagnosis(null); setNotice("");
    const firstDay = nextOpenDate(tomorrow());
    setSelected(["viagem"]); setTimes(slotsForDate(firstDay).includes("10:00") ? ["10:00"] : []); setDate(firstDay);
    setForm(emptyForm); setErrors({}); setRemaining("");
    window.setTimeout(() => document.getElementById("agendamento")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  const expired = remaining === "expirado";
  const latestStatus = paymentTransaction?.status || "";
  const packagePriceCents = commercialPricing.packagePricesCents[packageService]?.[packageWeeks - 1];
  const packagePriceAvailable = Number.isSafeInteger(packagePriceCents) && packagePriceCents >= 0;
  const packageFullCoverage = packageAvailabilityStatus === "ready"
    && packageEligibleDates.length > 0
    && packageAvailableDates.length === packageEligibleDates.length
    && selectedPackageDates.length === packageEligibleDates.length
    && packageEligibleDates.every(day => selectedPackageDates.includes(day));
  const packageFixedPriceAvailable = dailyVisits === 2 && packageFullCoverage && packagePriceAvailable;
  const methodLabel = (method: string) => method === "PIX" ? "Pix" : "Cartão de crédito";

  return <section id="agendamento" className="booking-section section-pad">
    <div className="bk-intro">
      <div className="bk-intro-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> Agendamento fácil e seguro</p>
        <h2>Reserve um momento<br /><em>de cuidado.</em></h2>
        <p>Escolha a frequência de visitas por dia. No pacote, mostramos apenas datas com capacidade real para essa frequência, considerando duração e compromissos; os domingos seguem o horário de sábado, das 8h às 15h. Mariana confirma os horários antes de qualquer pagamento.</p>
      </div>
      <ProgressSteps current={step} onNavigate={goTo} />
    </div>

    <div className={`bk-layout ${step >= 5 ? "is-final" : ""}`}>
      <div className={`bk-card step-${step}`}>
        <div className="bk-card-head">
          <div>
            <small>{step >= 5 ? "Agendamento concluído" : `Etapa ${step} de 4`}</small>
            <b ref={headingRef} tabIndex={-1}>{step >= 5 ? "Tudo certo" : stepTitles[step - 1]}</b>
          </div>
          <span className="secure-label"><ShieldCheck size={15} aria-hidden="true" /> ambiente seguro</span>
        </div>
        <p className="bk-visually-hidden" aria-live="polite">{step <= 4 ? `Etapa ${step} de 4: ${stepShort[step - 1]}` : "Agendamento concluído"}</p>

        {step === 1 && (
          <div className="bk-body" key="step-1">
            <div className="bk-mode-toggle" role="group" aria-label="Modalidade de contratação">
              <button type="button" className={mode === "avulsa" ? "is-selected" : ""} aria-pressed={mode === "avulsa"} onClick={() => { setMode("avulsa"); setNotice(""); }}>Visita avulsa</button>
              <button type="button" className={mode === "pacote" ? "is-selected" : ""} aria-pressed={mode === "pacote"} onClick={() => { setMode("pacote"); setDailyVisits(2); setNotice(""); }}>Pacote semanal ou mensal</button>
            </div>
            {mode === "pacote" ? <div className="bk-package-request">
              <div className="bk-body-head"><b>Monte seu pedido de pacote</b><small>Escolha o período e marque as datas exatas em que deseja atendimento. Os horários serão combinados com a Mariana.</small></div>
              <label>Serviço do pacote<select value={packageService} onChange={event => setPackageService(event.target.value)}>{["viagem", "pos", "passeios", "fluido", "especiais"].map(id => { const item = services.find(service => service.id === id); return item ? <option key={id} value={id}>{item.title}</option> : null; })}</select></label>
              <label>Período<select value={packageWeeks} onChange={event => changePackageWeeks(Number(event.target.value))}>{[1, 2, 3, 4].map(weeks => <option key={weeks} value={weeks}>{weeks} {weeks === 1 ? "semana" : "semanas"} · {weeks * 7} dias</option>)}</select></label>
              <label>Início do período<input type="date" value={packageStartDate} min={minDate} max={packageLatestStartDate} onChange={event => changePackageStartDate(event.target.value)} /><small>O período de {packageWeeks * 7} dias termina em {formatPackageDate(packageEndDate)}.</small></label>
              <label>Quantas visitas por dia?<select value={dailyVisits} onChange={event => setDailyVisits(Number(event.target.value))}>{[1, 2, 3, 4, 5, 6].map(count => <option key={count} value={count}>{count} {count === 1 ? "visita" : "visitas"} por dia</option>)}</select></label>
              <section className="bk-package-date-picker" aria-label="Escolha as datas de atendimento do pacote">
                <div className="bk-package-date-heading"><span><b>Quais dias você precisa?</b><small>Marque apenas datas com capacidade para a frequência escolhida. Pacotes podem incluir domingos, das 8h às 15h; visitas avulsas permanecem fechadas nesse dia.</small></span><div className="bk-package-date-actions"><button type="button" disabled={packageAvailabilityStatus !== "ready" || !packageAvailableDates.length || selectedPackageDates.length === packageAvailableDates.length} onClick={() => setPackageDates(packageAvailableDates)}>Marcar todas disponíveis</button><button type="button" disabled={!selectedPackageDates.length} onClick={() => setPackageDates([])}>Desmarcar todos</button></div></div>
                {packageAvailabilityStatus === "loading" && <p className="bk-package-date-count" role="status">Consultando a agenda para este período…</p>}
                {packageAvailabilityStatus === "error" && <div className="bk-package-quote-state" role="alert"><b>Não foi possível confirmar a disponibilidade.</b><p>Atualize a página para consultar novamente. Enquanto isso, nenhuma data é considerada disponível.</p></div>}
                <div className="bk-package-date-grid" role="group" aria-label="Datas disponíveis no período selecionado">
                  {packagePeriodDates.map(day => {
                    const isAvailable = packageAvailabilityStatus === "ready" && packageAvailability[day]?.available === true;
                    const isSelected = isAvailable && packageDates.includes(day);
                    const stateLabel = packageAvailabilityStatus === "loading" ? ", consultando disponibilidade" : packageAvailabilityStatus === "error" ? ", disponibilidade não verificada" : isAvailable ? ", disponível" : ", indisponível";
                    return <button key={day} type="button" className={`bk-package-day ${isSelected ? "is-selected" : ""} ${!isAvailable ? "is-unavailable" : ""}`} aria-pressed={isSelected} aria-label={`${packageWeekdayLabel(day)} ${formatPackageDate(day)}${stateLabel}${isSelected ? ", selecionado" : ""}`} disabled={!isAvailable} onClick={() => togglePackageDate(day)}><small>{packageWeekdayLabel(day)}</small><b>{formatPackageDate(day).slice(0, 5)}</b></button>;
                  })}
                </div>
                {packageAvailabilityStatus === "ready" && packageAvailableDates.length === 0 && <p className="bk-package-date-count" role="status">Não há datas com capacidade suficiente para essa frequência neste período.</p>}
                <p className="bk-package-date-count" aria-live="polite">{selectedPackageDates.filter(day => packageAvailability[day]?.available).length} de {packageAvailableDates.length} datas disponíveis selecionadas · {selectedPackageDates.length * dailyVisits} visitas ({dailyVisits} {dailyVisits === 1 ? "visita" : "visitas"} por data).</p>
              </section>
              {packageAvailabilityStatus === "loading" ? <div className="bk-package-quote-state"><b>Consultando disponibilidade</b><p>O resumo do pacote aparece depois da verificação dos horários livres.</p></div> : packageAvailabilityStatus === "error" ? <div className="bk-package-quote-state"><b>Pedido indisponível no momento</b><p>Não é possível enviar datas sem confirmar a agenda.</p></div> : packageAvailableDates.length === 0 ? <div className="bk-package-quote-state"><b>Nenhuma data disponível neste período</b><p>Escolha outro início, período ou quantidade de visitas por dia.</p></div> : selectedPackageDates.length === 0 ? <div className="bk-package-quote-state"><b>Selecione ao menos uma data disponível</b><p>Marque no calendário os dias em que deseja atendimento para ver o resumo e enviar o pedido.</p></div> : packageFixedPriceAvailable ? <section className="bk-package-financial" aria-label="Resumo do valor e pagamento do pacote">
                <div className="bk-package-financial-head"><span>RESUMO DO PLANO</span><b>Valor final da tabela</b></div>
                <dl className="bk-package-breakdown">
                  <div><dt>Serviço</dt><dd>{services.find(item => item.id === packageService)?.title || packageService}</dd></div>
                  <div><dt>Período contratado</dt><dd>{packageWeeks} {packageWeeks === 1 ? "semana" : "semanas"}<small>{formatPackageDate(packageStartDate)} a {formatPackageDate(packageEndDate)}</small></dd></div>
                  <div><dt>Dias selecionados</dt><dd>{selectedPackageDates.length} de {packageAvailableDates.length} datas disponíveis</dd></div>
                  <div><dt>Frequência</dt><dd>2 visitas por dia</dd></div>
                  <div><dt>Total previsto</dt><dd>{selectedPackageDates.length * dailyVisits} visitas</dd></div>
                  <div className="bk-package-breakdown-price"><dt>Valor do pacote</dt><dd>{money(packagePriceCents / 100)}</dd></div>
                  <div className="bk-package-breakdown-travel"><dt>Locomoção adicional</dt><dd><b>{money(0)}</b><small>Ida e volta inclusas</small></dd></div>
                </dl>
                <div className="bk-package-grand-total"><span><b>Total do plano</b><small>Este é o valor integral previsto para o período selecionado.</small></span><strong>{money(packagePriceCents / 100)}</strong></div>
                <div className="bk-package-payment-next">
                  <div><b>Pagamento após combinar os horários</b><p>A Mariana confirma as datas e os horários com você primeiro. Depois, envia a forma segura de pagamento. Nenhuma cobrança é iniciada neste pedido.</p></div>
                  <div className="bk-package-payment-methods" aria-label="Formas de pagamento disponíveis"><span><QrCode size={15} aria-hidden="true" /> Pix</span><span><CreditCard size={15} aria-hidden="true" /> Cartão</span></div>
                </div>
              </section> : <div className="bk-package-quote-state"><b>Orçamento personalizado</b><p>A tabela fixa se aplica a 2 visitas por dia em todas as datas atendíveis do período. Você selecionou {selectedPackageDates.length} {selectedPackageDates.length === 1 ? "data" : "datas"} e {dailyVisits} {dailyVisits === 1 ? "visita" : "visitas"} por data ({selectedPackageDates.length * dailyVisits} visitas). A Mariana confirma o valor total antes do pagamento; não mostraremos estimativas.</p><small>Sem cobrança agora · a taxa avulsa não é somada ao pacote; confirme o valor final com a Mariana.</small></div>}
              <p className="bk-package-included"><b>LOCOMOÇÃO INCLUSA · SEM TAXA AVULSA</b><br />Os valores fixos da tabela já incluem ida e volta para as visitas previstas. Não somamos a taxa de locomoção avulsa aos pacotes. Para datas parciais ou outra frequência, a Mariana confirma o valor total antes de qualquer pagamento.</p>
              {notice && <Notice tone="error">{notice}</Notice>}
              <button type="button" className="bk-button" disabled={packageAvailabilityStatus !== "ready" || !selectedPackageDates.length} onClick={requestPackageQuote}><MessageCircle size={17} aria-hidden="true" /> {packageFixedPriceAvailable ? "Solicitar plano e combinar horários" : "Pedir orçamento e combinar horários"}</button>
            </div> : <>
              <div className="bk-body-head"><b>O que o seu pet precisa?</b><small>Combine quantos serviços quiser — a locomoção é cobrada uma vez por visita.</small></div>
              <div className="bk-services">{services.map(service => <ServiceCard key={service.id} service={service} selected={selected.includes(service.id)} onToggle={() => toggleService(service.id)} />)}</div>
              <label className="bk-frequency">Quantas visitas você quer neste dia?<select value={dailyVisits} onChange={event => { const count = Number(event.target.value); setDailyVisits(count); setTimes(current => current.slice(0, count)); }}>{[1, 2, 3, 4, 5, 6].map(count => <option key={count} value={count}>{count} {count === 1 ? "visita" : "visitas"}</option>)}</select></label>
              <div className="bk-inline-total"><span>Por visita <small>serviços {money(servicePerVisit)} + locomoção {money(commercialPricing.travelFeeCents / 100)} · {duration} min</small></span><b><AnimatedMoney cents={perVisit * 100} /></b></div>
              <p className="bk-transport-note">Taxa de locomoção de ida e volta: {money(commercialPricing.travelFeeCents / 100)} por visita. Se combinar mais de um serviço na mesma visita, a taxa continua sendo cobrada apenas uma vez.</p>
              {notice && <Notice tone="error">{notice}</Notice>}
              {!selected.length && <Notice>Escolha pelo menos um serviço para continuar.</Notice>}
              <button type="button" className="bk-button" disabled={!selected.length} onClick={() => goTo(2)}>Escolher data e horários <ArrowRight size={17} aria-hidden="true" /></button>
            </>}
          </div>
        )}

        {step === 2 && (
          <div className="bk-body" key="step-2">
            <button type="button" className="bk-back" onClick={() => goTo(1)}><ArrowLeft size={15} aria-hidden="true" /> Voltar para serviços</button>
            <div className="bk-body-head">
              <b>Quando vamos cuidar dele?</b>
              <small>Atendimentos avulsos: segunda a sexta, das 8h às 20h, e sábado até as 15h; não há avulsos aos domingos. Pacotes podem incluir domingo, das 8h às 15h, conforme capacidade. Selecione {dailyVisits} {dailyVisits === 1 ? "horário" : "horários"} no dia.</small>
            </div>
            <div className="bk-datetime">
              <BookingCalendar value={date} min={minDate} max={maxDate} duration={duration} requiredSlots={dailyVisits} onChange={changeDate} />
              <TimeSlots value={times} slots={slots} closed={closed} booked={bookedTimes} loading={slotsLoading} error={slotsError} onChange={toggleTime} onClear={() => setTimes([])} />
            </div>
            <div className="bk-selection-summary">
              <span><Sparkles size={15} aria-hidden="true" /> {formatDateLong(date)}</span>
              <b>{times.length ? times.join(" · ") : "escolha os horários"}</b>
              <small>{times.length}/{dailyVisits} {dailyVisits === 1 ? "visita" : "visitas"} · serviços {money(servicePerVisit * times.length)} + locomoção {money(commercialPricing.travelFeeCents * times.length / 100)} · total <AnimatedMoney cents={total * 100} /></small>
            </div>
            {notice && <Notice tone="error">{notice}</Notice>}
            <button type="button" className="bk-button" disabled={times.length !== dailyVisits} onClick={() => goTo(3)}>
              Continuar <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="bk-body" key="step-3">
            <button type="button" className="bk-back" onClick={() => goTo(2)}><ArrowLeft size={15} aria-hidden="true" /> Voltar para horários</button>
            <div className="bk-body-head">
              <b>Quem cuida e onde?</b>
              <small>Usamos esses dados só para organizar a visita e falar com você.</small>
            </div>

            <fieldset className="bk-fieldset">
              <legend>Responsável</legend>
              <div className="bk-form-grid">
                <Field label="Seu nome" htmlFor="bk-name" error={errors.customerName}>
                  <input id="bk-name" value={form.customerName} onChange={event => updateField("customerName", event.target.value, "customerName")} placeholder="Como podemos te chamar?" autoComplete="name" aria-invalid={Boolean(errors.customerName)} aria-describedby={errors.customerName ? "bk-name-error" : undefined} />
                </Field>
                <Field label="WhatsApp" htmlFor="bk-phone" error={errors.phone} hint="Com DDD, para combinarmos os detalhes.">
                  <input id="bk-phone" type="tel" inputMode="numeric" value={form.phone} onChange={event => updateField("phone", maskPhone(event.target.value), "phone")} placeholder="(11) 99999-9999" autoComplete="tel" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "bk-phone-error" : undefined} />
                </Field>
                <Field label="E-mail" htmlFor="bk-email" error={errors.email} hint="Enviamos a confirmação da reserva e o lembrete do atendimento." wide>
                  <input id="bk-email" type="email" value={form.email} onChange={event => updateField("email", event.target.value, "email")} placeholder="voce@email.com" autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "bk-email-error" : undefined} />
                </Field>
              </div>
            </fieldset>

            <fieldset className="bk-fieldset">
              <legend><MapPin size={15} aria-hidden="true" /> Endereço do atendimento</legend>
              <div className="bk-form-grid">
                <Field label="CEP" htmlFor="bk-cep" error={errors.cep} hint={cepStatus === "loading" ? "Buscando endereço..." : cepStatus === "ok" ? "Endereço preenchido pelo ViaCEP." : cepStatus === "error" ? "Não encontramos esse CEP — preencha o endereço." : "Preenchemos o endereço automaticamente."}>
                  <input id="bk-cep" inputMode="numeric" autoComplete="postal-code" value={form.address.cep} onChange={event => updateAddress("cep", maskCep(event.target.value), "cep")} placeholder="06000-000" maxLength={9} aria-invalid={Boolean(errors.cep)} aria-describedby={errors.cep ? "bk-cep-error" : undefined} />
                </Field>
                <Field label="Estado" htmlFor="bk-state" error={errors.state}>
                  <input id="bk-state" value={form.address.state} onChange={event => updateAddress("state", event.target.value, "state")} placeholder="São Paulo" autoComplete="address-level1" aria-invalid={Boolean(errors.state)} aria-describedby={errors.state ? "bk-state-error" : undefined} />
                </Field>
                <Field label="Cidade" htmlFor="bk-city" error={errors.city}>
                  <input id="bk-city" value={form.address.city} onChange={event => updateAddress("city", event.target.value, "city")} placeholder="Osasco" autoComplete="address-level2" aria-invalid={Boolean(errors.city)} aria-describedby={errors.city ? "bk-city-error" : undefined} />
                </Field>
                <Field label="Bairro" htmlFor="bk-neighborhood" error={errors.neighborhood}>
                  <input id="bk-neighborhood" value={form.address.neighborhood} onChange={event => updateAddress("neighborhood", event.target.value, "neighborhood")} placeholder="Centro" aria-invalid={Boolean(errors.neighborhood)} aria-describedby={errors.neighborhood ? "bk-neighborhood-error" : undefined} />
                </Field>
                <Field label="Rua ou avenida" htmlFor="bk-street" error={errors.street} wide>
                  <input id="bk-street" value={form.address.street} onChange={event => updateAddress("street", event.target.value, "street")} placeholder="Rua Exemplo" autoComplete="address-line1" aria-invalid={Boolean(errors.street)} aria-describedby={errors.street ? "bk-street-error" : undefined} />
                </Field>
                <Field label="Número" htmlFor="bk-number" error={errors.number}>
                  <input id="bk-number" inputMode="numeric" value={form.address.number} onChange={event => updateAddress("number", event.target.value, "number")} placeholder="123" aria-invalid={Boolean(errors.number)} aria-describedby={errors.number ? "bk-number-error" : undefined} />
                </Field>
                <Field label="Complemento" htmlFor="bk-complement" optional>
                  <input id="bk-complement" value={form.address.complement} onChange={event => updateAddress("complement", event.target.value)} placeholder="Casa 2, portão azul" />
                </Field>
                <Field label="Ponto de referência" htmlFor="bk-reference" optional wide>
                  <input id="bk-reference" value={form.address.reference} onChange={event => updateAddress("reference", event.target.value)} placeholder="Próximo ao supermercado" />
                </Field>
              </div>
            </fieldset>

            <fieldset className="bk-fieldset">
              <legend><PawPrint size={15} aria-hidden="true" /> Sobre o pet</legend>
              <div className="bk-form-grid">
                <Field label="Nome do pet" htmlFor="bk-pet" error={errors.petName}>
                  <input id="bk-pet" value={form.petName} onChange={event => updateField("petName", event.target.value, "petName")} placeholder="Ex.: Mel" autoComplete="off" aria-invalid={Boolean(errors.petName)} aria-describedby={errors.petName ? "bk-pet-error" : undefined} />
                </Field>
                <Field label="Animal" htmlFor="bk-pet-type" error={errors.petType}>
                  <select id="bk-pet-type" value={form.petType} onChange={event => updateField("petType", event.target.value, "petType")} aria-invalid={Boolean(errors.petType)}>
                    {["Cães", "Gatos", "Calopsitas", "Papagaios", "Agapornis", "Periquitos", "Coelhos", "Hamsters", "Porquinhos-da-índia", "Jabutis", "Outros"].map(type => <option key={type} value={type}>{type}</option>)}
                  </select>
                </Field>
                {form.petType === "Outros" && (
                  <Field label="Qual animal?" htmlFor="bk-other-pet" error={errors.petType} wide>
                    <input id="bk-other-pet" value={form.otherPetType} onChange={event => updateField("otherPetType", event.target.value.slice(0, 30), "petType")} placeholder="Ex.: chinchila" maxLength={30} aria-invalid={Boolean(errors.petType)} aria-describedby={errors.petType ? "bk-other-pet-error" : undefined} />
                  </Field>
                )}
              </div>
              <details className="bk-pet-profile">
                <summary>Ficha completa do pet <span>(opcional)</span></summary>
                <p className="bk-pet-profile-note">Quanto mais a Mariana souber, mais seguro o atendimento fica. Os campos são opcionais e ficam salvos neste navegador para as próximas reservas.</p>
                <div className="bk-form-grid">
                  <Field label="Raça ou tipo" htmlFor="bk-breed"><input id="bk-breed" value={petProfile.breed || ""} onChange={event => updateProfile("breed", event.target.value.slice(0, 40))} placeholder="Ex.: SRD, persa" /></Field>
                  <Field label="Idade" htmlFor="bk-age"><input id="bk-age" value={petProfile.age || ""} onChange={event => updateProfile("age", event.target.value.slice(0, 20))} placeholder="Ex.: 3 anos" /></Field>
                  <Field label="Peso" htmlFor="bk-weight"><input id="bk-weight" value={petProfile.weight || ""} onChange={event => updateProfile("weight", event.target.value.slice(0, 20))} placeholder="Ex.: 6 kg" /></Field>
                  <Field label="Sexo" htmlFor="bk-sex">
                    <select id="bk-sex" value={petProfile.sex || ""} onChange={event => updateProfile("sex", event.target.value)}>
                      <option value="">Não informar</option><option>Fêmea</option><option>Macho</option>
                    </select>
                  </Field>
                  <Field label="Porte" htmlFor="bk-size">
                    <select id="bk-size" value={petProfile.size || ""} onChange={event => updateProfile("size", event.target.value)}>
                      <option value="">Não informar</option><option>Pequeno</option><option>Médio</option><option>Grande</option>
                    </select>
                  </Field>
                  <Field label="Castrado" htmlFor="bk-neutered">
                    <select id="bk-neutered" value={petProfile.neutered || ""} onChange={event => updateProfile("neutered", event.target.value)}>
                      <option value="">Não informar</option><option>Sim</option><option>Não</option>
                    </select>
                  </Field>
                  <Field label="Condições de saúde" htmlFor="bk-conditions" wide><textarea id="bk-conditions" rows={2} value={petProfile.conditions || ""} onChange={event => updateProfile("conditions", event.target.value.slice(0, 300))} placeholder="Doenças, cirurgias recentes, limitações..." /></Field>
                  <Field label="Medicamentos" htmlFor="bk-medications" wide><textarea id="bk-medications" rows={2} value={petProfile.medications || ""} onChange={event => updateProfile("medications", event.target.value.slice(0, 300))} placeholder="Nome, dose, horário e forma de administrar" /></Field>
                  <Field label="Horários dos medicamentos" htmlFor="bk-med-schedules" wide><input id="bk-med-schedules" value={petProfile.medSchedules || ""} onChange={event => updateProfile("medSchedules", event.target.value.slice(0, 200))} placeholder="Ex.: 8h e 20h, com comida" /></Field>
                  <Field label="Alergias" htmlFor="bk-allergies" wide><input id="bk-allergies" value={petProfile.allergies || ""} onChange={event => updateProfile("allergies", event.target.value.slice(0, 200))} placeholder="Alimentos, medicamentos, produtos..." /></Field>
                  <Field label="Veterinário" htmlFor="bk-vet-name"><input id="bk-vet-name" value={petProfile.vetName || ""} onChange={event => updateProfile("vetName", event.target.value.slice(0, 80))} placeholder="Nome da clínica ou vet" /></Field>
                  <Field label="Telefone do veterinário" htmlFor="bk-vet-phone"><input id="bk-vet-phone" type="tel" value={petProfile.vetPhone || ""} onChange={event => updateProfile("vetPhone", event.target.value.slice(0, 30))} placeholder="(11) 0000-0000" /></Field>
                  <Field label="Contato de emergência" htmlFor="bk-em-name"><input id="bk-em-name" value={petProfile.emergencyName || ""} onChange={event => updateProfile("emergencyName", event.target.value.slice(0, 80))} placeholder="Nome e parentesco" /></Field>
                  <Field label="Telefone de emergência" htmlFor="bk-em-phone"><input id="bk-em-phone" type="tel" value={petProfile.emergencyPhone || ""} onChange={event => updateProfile("emergencyPhone", event.target.value.slice(0, 30))} placeholder="(11) 99999-9999" /></Field>
                  <Field label="Rotina de alimentação" htmlFor="bk-feeding" wide><textarea id="bk-feeding" rows={2} value={petProfile.feeding || ""} onChange={event => updateProfile("feeding", event.target.value.slice(0, 300))} placeholder="Ração, quantidade, horários, petiscos permitidos" /></Field>
                  <Field label="Alimentação e porção" htmlFor="bk-portion" wide><input id="bk-portion" value={petProfile.foodPortion || ""} onChange={event => updateProfile("foodPortion", event.target.value.slice(0, 120))} placeholder="Ex.: 60 g de ração úmida, 2 vezes ao dia" /></Field>
                  <Field label="Passeios e rotina" htmlFor="bk-walk" wide><textarea id="bk-walk" rows={2} value={petProfile.walk || ""} onChange={event => updateProfile("walk", event.target.value.slice(0, 200))} placeholder="Horários, coleira/peitoral, comportamento na rua" /></Field>
                  <Field label="Acesso à casa" htmlFor="bk-access" wide><textarea id="bk-access" rows={2} value={petProfile.access || ""} onChange={event => updateProfile("access", event.target.value.slice(0, 300))} placeholder="Chave, portaria, senha, onde ficam os itens do pet" /></Field>
                  <Field label="Autorização veterinária" htmlFor="bk-vet-auth" wide>
                    <label className="bk-check"><input id="bk-vet-auth" type="checkbox" checked={petProfile.vetAuthorization === "Sim"} onChange={event => updateProfile("vetAuthorization", event.target.checked ? "Sim" : "")} /> Em uma emergência, autorizo a Mariana a levar meu pet ao veterinário indicado acima e avisar o contato de emergência.</label>
                  </Field>
                  <Field label="Foto do pet (opcional)" htmlFor="bk-pet-photo" wide>
                    <input id="bk-pet-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => pickPetPhoto(event.target.files?.[0])} />
                    {petProfile.petPhoto && <span className="rv-photo-preview"><img src={petProfile.petPhoto} alt="Prévia da foto do pet" /><button type="button" onClick={() => updateProfile("petPhoto", "")}>Remover</button></span>}
                  </Field>
                  <Field label="Outras observações" htmlFor="bk-notes" wide><textarea id="bk-notes" rows={2} value={petProfile.notes || ""} onChange={event => updateProfile("notes", event.target.value.slice(0, 300))} placeholder="Medos, manias, sons que assustam, onde gosta de dormir" /></Field>
                </div>
              </details>
            </fieldset>

            <label className="bk-consent-check">
              <input type="checkbox" checked={lgpdConsent} onChange={event => setLgpdConsent(event.target.checked)} aria-describedby="bk-lgpd-note" />
              <span>Li e concordo com os <a href="/termos-de-uso" target="_blank" rel="noreferrer">Termos de Uso</a> e a <a href="/politica-de-privacidade" target="_blank" rel="noreferrer">Política de Privacidade</a>, e autorizo o uso dos dados para executar o atendimento.</span>
            </label>
            <p className="bk-consent" id="bk-lgpd-note">Os dados da reserva ficam guardados por até 24 meses para fins fiscais e de histórico do atendimento; depois disso são apagados ou anonimizados. Você pode pedir acesso, correção ou exclusão a qualquer momento pelo WhatsApp.</p>
            {notice && <Notice tone="error">{notice}</Notice>}
            <button type="button" className="bk-button" disabled={submitting || !lgpdConsent} onClick={submitBooking}>
              {submitting ? <><Loader2 size={17} className="bk-spin" aria-hidden="true" /> Reservando horário...</> : <>Revisar e ir para o pagamento <ArrowRight size={17} aria-hidden="true" /></>}
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="bk-body" key="step-4">
            <button type="button" className="bk-back" onClick={() => goTo(3)}><ArrowLeft size={15} aria-hidden="true" /> Voltar e revisar os dados</button>
            <div className="bk-body-head">
              <b>Pague o valor integral</b>
              <small>O horário fica segurado enquanto você conclui o pagamento.</small>
            </div>

            <div className={`bk-hold ${expired ? "is-expired" : ""}`}>
              <div className="bk-hold-info">
                <span className="bk-hold-chip"><Clock3 size={14} aria-hidden="true" /> {expired ? "Prazo encerrado" : remaining ? `Segurado por ${remaining}` : "Segurando seu horário..."}</span>
                <b>{formatDate(hold?.date || date)} · {(hold?.times || times).join(" · ")}</b>
                <small>{hold?.serviceLabel || selectedServices.map(service => service.title).join(" + ")}</small>
              </div>
              <div className="bk-hold-total">
                <small>Total</small>
                <b><AnimatedMoney cents={hold?.totalCents || total * 100} /></b>
              </div>
            </div>

            {expired ? (
              <StatusPanel variant="expired" title="O prazo para pagamento expirou" message="A segurada do horário terminou. Faça um novo agendamento para escolher outros horários.">
                <div className="bk-status-actions">
                  <button type="button" className="bk-button small" onClick={resetBooking}>Fazer novo agendamento</button>
                  <a className="bk-button ghost small" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" /> Falar com a Mariana</a>
                </div>
              </StatusPanel>
            ) : hold?.gatewayConfigured ? (
              <>
                <div className="bk-pay-head">
                  <span>Escolha como pagar</span>
                  <small>Processado pela InfinitePay. O site não vê nem armazena dados do seu cartão.</small>
                </div>
                <div className="bk-pay-methods">
                  <button type="button" className={`bk-pay-method ${paymentLoading === "PIX" ? "is-loading" : ""}`} disabled={Boolean(paymentLoading)} onClick={() => startPayment("PIX")}>
                    <span className="bk-pay-icon"><QrCode size={22} aria-hidden="true" /></span>
                    <span className="bk-pay-text"><b>Pix</b><small>Aprovação rápida, no app do seu banco.</small></span>
                    <span className="bk-pay-go" aria-hidden="true">{paymentLoading === "PIX" ? <Loader2 size={17} className="bk-spin" /> : <ArrowRight size={17} />}</span>
                  </button>
                  <button type="button" className={`bk-pay-method ${paymentLoading === "CREDIT_CARD" ? "is-loading" : ""}`} disabled={Boolean(paymentLoading)} onClick={() => startPayment("CREDIT_CARD")}>
                    <span className="bk-pay-icon"><CreditCard size={22} aria-hidden="true" /></span>
                    <span className="bk-pay-text"><b>Cartão de crédito</b><small>Em até 12x, conforme a InfinitePay oferece no checkout.</small></span>
                    <span className="bk-pay-go" aria-hidden="true">{paymentLoading === "CREDIT_CARD" ? <Loader2 size={17} className="bk-spin" /> : <ArrowRight size={17} />}</span>
                  </button>
                </div>
                <p className="bk-pay-note"><ShieldCheck size={14} aria-hidden="true" /> A reserva é confirmada automaticamente quando o backend valida o pagamento.</p>
              </>
            ) : (
              <StatusPanel variant="error" title="Pagamento online indisponível agora" message="Fale com a Mariana pelo WhatsApp para reservar este horário." />
            )}

            {paymentDiagnosis && <StatusPanel variant="error" title={paymentDiagnosis.title || "Não foi possível iniciar o pagamento"} message={`${paymentDiagnosis.message || ""} ${paymentDiagnosis.action || ""}`.trim()} />}
            {paymentNotice && !paymentDiagnosis && !expired && <Notice>{paymentNotice}</Notice>}

            {paymentTransaction && (
              <div className={`bk-payment-status status-${latestStatus}`}>
                <div>
                  <span>Status da cobrança</span>
                  <b>{paymentStatusText(latestStatus)}</b>
                  <small>{methodLabel(paymentTransaction.method)} · {money(paymentTransaction.amountCents / 100)}</small>
                </div>
                {latestStatus === "pending" && <span className="bk-status-dot" aria-hidden="true" />}
              </div>
            )}

            {latestStatus === "refused" && (
              <StatusPanel variant="refused" title="Pagamento não aprovado" message="A InfinitePay não autorizou esta cobrança. Você pode tentar de novo com outro cartão ou usar Pix.">
                <div className="bk-status-actions">
                  <button type="button" className="bk-button small" disabled={Boolean(paymentLoading)} onClick={() => startPayment(paymentTransaction?.method === "PIX" ? "PIX" : "CREDIT_CARD")}>Tentar novamente</button>
                </div>
              </StatusPanel>
            )}
            {latestStatus === "expired" && <StatusPanel variant="expired" title="Cobrança expirada" message="O prazo desta cobrança terminou. Faça um novo agendamento para reservar outro horário." />}

            {!expired && <div className="bk-pay-actions">
              {paymentTransaction?.checkoutUrl && <a className="bk-button ghost" href={paymentTransaction.checkoutUrl} target="_blank" rel="noreferrer">Reabrir o checkout da InfinitePay</a>}
              {paymentTransaction && latestStatus === "pending" && (
                <button type="button" className="bk-button ghost" disabled={Boolean(paymentLoading)} onClick={refreshPayment}>
                  {paymentLoading === "REFRESH" ? <Loader2 size={16} className="bk-spin" aria-hidden="true" /> : <Clock3 size={16} aria-hidden="true" />} Já paguei, verificar agora
                </button>
              )}
              <a className="bk-text-link" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" /> Falar no WhatsApp</a>
            </div>}
          </div>
        )}

        {step === 5 && (
          <div className="bk-body bk-success" key="step-5">
            <div className="bk-success-hero">
              <span className="bk-paw p1" aria-hidden="true"><PawPrint size={16} /></span>
              <span className="bk-paw p2" aria-hidden="true"><PawPrint size={13} /></span>
              <span className="bk-paw p3" aria-hidden="true"><PawPrint size={18} /></span>
              <span className="bk-success-check" aria-hidden="true">
                <svg viewBox="0 0 52 52" focusable="false"><circle cx="26" cy="26" r="23" /><path d="M15 27l7 7 15-16" /></svg>
              </span>
              <h3>Reserva confirmada!</h3>
              <p>Pagamento aprovado e horários reservados para você.</p>
            </div>
            {booking && (
              <>
                <div className="bk-success-code">
                  <span>Código da reserva</span>
                  <b>{booking.code}</b>
                </div>
                <dl className="bk-success-details">
                  <div><dt>Pet</dt><dd>{booking.petName}</dd></div>
                  <div><dt>Serviços</dt><dd>{booking.serviceLabel}</dd></div>
                  <div><dt>Data</dt><dd>{formatDate(booking.appointmentDate)}</dd></div>
                  <div><dt>Horários</dt><dd>{(booking.appointmentTimes?.length ? booking.appointmentTimes : [booking.appointmentTime]).join(" · ")}</dd></div>
                  {booking.pricing && <><div><dt>Serviços</dt><dd>{money(booking.pricing.serviceCentsPerVisit / 100)} por visita</dd></div><div><dt>Locomoção de ida e volta</dt><dd>{money(booking.pricing.travelFeeCentsPerVisit / 100)} × {booking.pricing.visits} visita(s)</dd></div></>}
                  <div><dt>Valor pago</dt><dd>{money((booking.paymentCents || booking.totalCents) / 100)}</dd></div>
                </dl>
                {booking.status === "payment_review" && (
                  <StatusPanel variant="review" title="Pagamento recebido, horário em revisão" message="Outro cliente ocupou o mesmo horário enquanto você finalizava. A Mariana vai entrar em contato para reorganizar ou estornar." />
                )}
                <p className="bk-success-note"><PawPrint size={14} aria-hidden="true" /> Guarde este código. Neste navegador a reserva aparece em “Minhas reservas”; em outro aparelho informe o código e o WhatsApp.</p>
              </>
            )}
            <a className="bk-button" href="/meus-agendamentos">Ver minhas reservas <ArrowRight size={17} aria-hidden="true" /></a>
            <button type="button" className="bk-button ghost" onClick={resetBooking}>Fazer outro agendamento</button>
          </div>
        )}
      </div>

      {step <= 4 && mode === "avulsa" && (
        <SummaryPanel
          selected={selectedServices}
          times={times}
          date={date}
          perVisit={perVisit}
          servicePerVisit={servicePerVisit}
          travelFeeCents={commercialPricing.travelFeeCents}
          duration={duration}
          totalCents={total * 100}
          step={step}
          holdTotalCents={hold?.totalCents}
        />
      )}
    </div>
  </section>;
}
