import { useEffect, useRef, useState } from "react";
import { moneyFromCents } from "@/lib/booking";

type Props = { cents: number; className?: string; duration?: number };

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function AnimatedMoney({ cents, className, duration = 600 }: Props) {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  const [display, setDisplay] = useState(safe);
  const fromRef = useRef(safe);
  const frameRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    if (from === safe || prefersReducedMotion()) {
      fromRef.current = safe;
      setDisplay(safe);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(from + (safe - from) * eased);
      setDisplay(value);
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = safe;
      }
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frameRef.current);
      fromRef.current = safe;
    };
  }, [safe, duration]);

  return (
    <span className={className}>
      <span aria-hidden="true">{moneyFromCents(display)}</span>
      <span className="sr-only">{moneyFromCents(safe)}</span>
    </span>
  );
}
