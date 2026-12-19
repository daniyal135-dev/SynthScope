'use client';

import {
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type HTMLMotionProps,
} from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useCoarsePointer } from './useTheme';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Fades + lifts children into view when scrolled to. */
export function Reveal({
  children,
  delay = 0,
  y = 24,
  className = '',
  as = 'div',
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: 'div' | 'section' | 'li' | 'span';
}) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease: EASE }}
    >
      {children}
    </Comp>
  );
}

/** Parent that staggers its <StaggerItem> children. */
export function Stagger({
  children,
  className = '',
  gap = 0.08,
}: {
  children: ReactNode;
  className?: string;
  gap?: number;
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-60px' }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 26, scale: 0.97 },
        show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Card that tilts in 3D toward the pointer, with a moving glare highlight.
 * Children can use `style={{ transform: 'translateZ(40px)' }}` to pop out in depth.
 */
export function TiltCard({
  children,
  className = '',
  max = 10,
  glare = true,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  max?: number;
  glare?: boolean;
} & Omit<HTMLMotionProps<'div'>, 'children'>) {
  const reduceMotion = useReducedMotion();
  const coarse = useCoarsePointer();
  const reduce = reduceMotion || coarse;
  const ref = useRef<HTMLDivElement>(null);
  const rect = useRef<DOMRect | null>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 220, damping: 20 });
  const sy = useSpring(py, { stiffness: 220, damping: 20 });
  const rotateX = useTransform(sy, [0, 1], [max, -max]);
  const rotateY = useTransform(sx, [0, 1], [-max, max]);
  const gx = useTransform(sx, (v) => `${v * 100}%`);
  const gy = useTransform(sy, (v) => `${v * 100}%`);
  const glareBg = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.16), transparent 55%)`;

  const onEnter = () => {
    // measure once per hover instead of on every pointer move (avoids layout thrash)
    rect.current = ref.current?.getBoundingClientRect() ?? null;
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce) return;
    const r = rect.current;
    if (!r) return;
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };

  return (
    <div style={{ perspective: 1000 }} className="h-full">
      <motion.div
        ref={ref}
        onPointerEnter={onEnter}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={reduce ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className={`relative h-full ${className}`}
        {...rest}
      >
        {children}
        {glare && !reduce ? (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit]"
            style={{ background: glareBg }}
          />
        ) : null}
      </motion.div>
    </div>
  );
}

/** Animated number that counts up when scrolled into view (writes text directly, no re-renders). */
export function CountUp({
  to,
  decimals = 0,
  suffix = '',
  prefix = '',
  duration = 1.6,
  className = '',
}: {
  to: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const controls = animate(0, to, {
      duration,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = `${prefix}${v.toFixed(decimals)}${suffix}`;
      },
    });
    return () => controls.stop();
  }, [inView, to, duration, decimals, prefix, suffix]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>{`${prefix}${(0).toFixed(decimals)}${suffix}`}</span>
  );
}

/** Circular confidence gauge that sweeps to its value. */
export function ConfidenceRing({
  value,
  color,
  size = 180,
  stroke = 12,
  label = 'confidence',
}: {
  value: number; // 0..100
  color: string;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--app-border)" strokeWidth={stroke} />
        {/* tick marks */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r - stroke - 4}
          fill="none"
          stroke="var(--app-border-strong)"
          strokeWidth={1}
          strokeDasharray="2 6"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (clamped / 100) * c }}
          transition={{ duration: 1.6, ease: EASE, delay: 0.2 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <CountUp to={clamped} className="font-display text-4xl font-bold text-app-text" suffix="%" />
        <span className="mt-1 text-[11px] uppercase tracking-[0.2em] text-app-muted">{label}</span>
      </div>
    </div>
  );
}

/** Section eyebrow label. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-app-border bg-app-accent-soft px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-app-accent">
      <span className="status-dot !h-1.5 !w-1.5" />
      {children}
    </span>
  );
}
