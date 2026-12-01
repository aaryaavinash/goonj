import gsap from 'gsap';
import Lenis from 'lenis';
import { RefObject, useEffect, useRef } from 'react';

export function useLenisScroll(
  wrapperRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  routeKey: string
) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!wrapper || !content) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      return;
    }

    const lenis = new Lenis({
      wrapper,
      content,
      lerp: 0.12,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.4,
      autoRaf: false,
    });

    lenisRef.current = lenis;

    // Single unified ticker driven by GSAP to prevent competing requestAnimationFrame loops
    const tick = (timeSec: number) => {
      lenis.raf(timeSec * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [wrapperRef, contentRef]);

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else if (wrapperRef.current) {
      wrapperRef.current.scrollTop = 0;
    }
  }, [routeKey, wrapperRef]);

  return lenisRef;
}
