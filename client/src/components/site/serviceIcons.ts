import { Bath, Bone, Droplets, HeartPulse, Home, PawPrint, Sparkles, Sun, type LucideIcon } from "lucide-react";

export const serviceIcons: Record<string, LucideIcon> = {
  viagem: Home,
  alimentacao: Bone,
  higiene: Bath,
  passeios: Sun,
  banho: Droplets,
  pos: HeartPulse,
  fluido: Droplets,
  especiais: Sparkles,
};

export function serviceIcon(key: string): LucideIcon {
  return serviceIcons[key] ?? PawPrint;
}
