import { useEffect, useState } from "react";

/** Animates a number from 90% of its value up to the value (eased), respecting reduced-motion. */
export function useCountUp(value: number, duration = 1100) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const from = value * 0.9;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      setShown(from + (value - from) * (1 - Math.pow(1 - k, 4)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return shown;
}
