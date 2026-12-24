import { useEffect, useRef, useState } from 'react';

/**
 * Long lists start with what fits on screen and grow as you scroll towards the end, well before you get there.
 * Render `total` items up to `count`, then `more` (nothing once everything is out).
 */
export function useGrow(total: number, first: number, step = first) {
  const [count, setCount] = useState(first);
  const end = useRef<HTMLDivElement>(null);
  const left = count < total;
  useEffect(() => {
    const el = end.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setCount((c) => c + step), { rootMargin: '1500px 0px' });
    io.observe(el);
    return () => io.disconnect();
    // Watching again after each step keeps it growing while the end is still close.
  }, [count, left, step]);
  return { count, end: left ? end : null };
}
