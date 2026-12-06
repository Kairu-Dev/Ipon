"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { registerRippleRunner } from "@/lib/theme";
import { MOTION_TOKENS, prefersReducedMotion } from "@/lib/motion";

export function ThemeRippleOverlay() {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const washRef = useRef<HTMLDivElement | null>(null);
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);
  const activeTlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const runRipple = (commit: () => void) => {
      if (activeTlRef.current) {
        activeTlRef.current.kill();
        activeTlRef.current = null;
      }

      commit();

      if (prefersReducedMotion()) {
        return;
      }

      const overlay = overlayRef.current;
      const wash = washRef.current;
      const rings = ringRefs.current.filter(
        (el): el is HTMLDivElement => el !== null
      );

      if (!overlay || !wash || rings.length === 0) {
        return;
      }

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set([overlay, wash, ...rings], {
            opacity: 0,
            scale: 0.2,
          });
          activeTlRef.current = null;
        },
      });

      tl.set(overlay, { opacity: 1 })
        .fromTo(
          wash,
          { scale: 0.2, opacity: 0.72 },
          {
            scale: 2.6,
            opacity: 0,
            duration: MOTION_TOKENS.duration.ripple,
            ease: MOTION_TOKENS.ease.out,
          },
          0
        )
        .fromTo(
          rings,
          { scale: 0.12, opacity: 0.65 },
          {
            scale: 2.5,
            opacity: 0,
            duration: MOTION_TOKENS.duration.ripple,
            stagger: 0.08,
            ease: MOTION_TOKENS.ease.out,
          },
          0
        )
        .to(
          overlay,
          {
            opacity: 0,
            duration: 0.16,
            ease: MOTION_TOKENS.ease.sineOut,
          },
          "-=0.16"
        );

      activeTlRef.current = tl;
    };

    registerRippleRunner(runRipple);

    return () => {
      registerRippleRunner(null);
      if (activeTlRef.current) {
        activeTlRef.current.kill();
        activeTlRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      data-testid="theme-ripple-overlay"
      aria-hidden="true"
      className="fixed inset-0 z-[9999] pointer-events-none flex items-center justify-center overflow-hidden opacity-0"
      style={{ contain: "strict" }}
    >
      <div
        ref={washRef}
        className="w-[85vmax] h-[85vmax] rounded-full will-change-transform opacity-0"
        style={{
          background:
            "radial-gradient(circle, var(--theme-ripple-glow) 0%, transparent 70%)",
        }}
      />
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          ref={(el) => {
            ringRefs.current[index] = el;
          }}
          data-ripple-ring="true"
          className="absolute w-[65vmax] h-[65vmax] rounded-full border-2 will-change-transform opacity-0"
          style={{
            borderColor: "var(--theme-ripple-ring)",
          }}
        />
      ))}
    </div>
  );
}
