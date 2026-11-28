import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react';
import { Volume2, VolumeX, Sparkles } from 'lucide-react';

/**
 * Desktop-only bespoke cursor badge that reveals contextual labels ("Explore", "View Suite", "Inspect", "Drag")
 * on interactive visual surfaces while remaining unobtrusive on standard UI inputs/buttons.
 */
export function LuxuryCursor() {
  const [enabled, setEnabled] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);
  const x = useSpring(rawX, { stiffness: 420, damping: 32, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 420, damping: 32, mass: 0.4 });

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarseOnly = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
    if (reducedMotion || coarseOnly) return;

    setEnabled(true);

    const onMove = (e: MouseEvent) => {
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      setVisible(true);
      const target = (e.target as HTMLElement | null)?.closest?.('[data-cursor]') as HTMLElement | null;
      setLabel(target ? target.getAttribute('data-cursor') : null);
    };

    const onLeave = () => {
      setVisible(false);
      setLabel(null);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [rawX, rawY]);

  if (!enabled || !visible || !label) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ x, y }}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="fixed top-0 left-0 z-[70] pointer-events-none -translate-x-1/2 -translate-y-1/2"
    >
      <div className="px-3.5 py-1.5 rounded-full bg-[#123F38]/92 backdrop-blur-md border border-[#B79A65]/70 text-[#F7F3EC] shadow-xl flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-[#B79A65]" />
        <span className="text-[10px] font-medium tracking-[0.2em] uppercase whitespace-nowrap">{label}</span>
      </div>
    </motion.div>
  );
}

/**
 * Masked upward editorial reveal inspired by luxury hospitality typography.
 * Observes the outer container without clipping text outside IntersectionObserver bounds,
 * and ensures hero `h1` headings render visibly from frame 0.
 */
export function RevealHeading({
  children,
  className = '',
  delay = 0,
  as = 'h2',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: 'h1' | 'h2' | 'h3';
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inView = useInView(wrapperRef, { once: true, amount: 0.01 });
  const [revealed, setRevealed] = useState(as === 'h1');

  useEffect(() => {
    if (inView || as === 'h1') {
      setRevealed(true);
      return;
    }
    const checkPosition = () => {
      const el = wrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 80) {
        setRevealed(true);
      }
    };
    checkPosition();
    window.addEventListener('scroll', checkPosition, { passive: true });
    return () => window.removeEventListener('scroll', checkPosition);
  }, [inView, as]);

  const Component = motion[as];
  return (
    <div ref={wrapperRef}>
      <Component
        initial={as === 'h1' ? { y: 12, opacity: 1 } : { y: 18, opacity: 0.01 }}
        animate={revealed ? { y: 0, opacity: 1 } : undefined}
        transition={{ duration: 0.65, delay: as === 'h1' ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </Component>
    </div>
  );
}

/**
 * Scroll-driven vertical parallax plate for editorial photography.
 */
export function ParallaxPlate({
  src,
  alt,
  caption,
  aspectClass = 'aspect-[4/3]',
  cursorLabel = 'Inspect',
  onClick,
}: {
  src: string;
  alt: string;
  caption?: string;
  aspectClass?: string;
  cursorLabel?: string;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);

  return (
    <figure ref={ref} className="group">
      <div
        data-cursor={cursorLabel}
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className={`relative overflow-hidden bg-[#172B3A]/15 ${aspectClass} ${onClick ? 'cursor-pointer' : ''}`}
      >
        <motion.img
          src={src}
          alt={alt}
          style={{ y, scale: 1.12 }}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:brightness-105"
          loading="lazy"
        />
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-[#252724]/10" />
      </div>
      {caption && (
        <figcaption className="mt-2.5 flex items-center justify-between text-xs text-[#77746C] tracking-wide">
          <span>{caption}</span>
          {onClick && <span className="text-[10px] uppercase tracking-[0.16em] text-[#B79A65]">Expand</span>}
        </figcaption>
      )}
    </figure>
  );
}

export interface HotspotItem {
  id: string;
  title: string;
  tag: string;
  detail: string;
  xPercent: number;
  yPercent: number;
}

/**
 * Interactive architectural hotspot explorer allowing guests to inspect cedarwood craftsmanship
 * and verified amenities directly on houseboat interior/exterior plates.
 */
export function HouseboatHotspots({
  imageUrl,
  imageAlt,
  hotspots,
}: {
  imageUrl: string;
  imageAlt: string;
  hotspots: HotspotItem[];
}) {
  const [activeId, setActiveId] = useState<string>(hotspots[0]?.id ?? '');
  const activeSpot = hotspots.find((h) => h.id === activeId) ?? hotspots[0];

  return (
    <div className="space-y-4">
      <div className="border border-[#B79A65]/30 shadow-2xl bg-[#172B3A]">
        <div className="relative overflow-hidden">
          <img
            src={imageUrl}
            alt={imageAlt}
            className="w-full aspect-[16/10] object-cover brightness-[0.94]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#123F38]/55 via-transparent to-transparent pointer-events-none" />

          {/* Unobstructed Coordinate Pins */}
          {hotspots.map((spot, idx) => {
            const isActive = spot.id === activeId;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => setActiveId(spot.id)}
                onMouseEnter={() => setActiveId(spot.id)}
                aria-label={`Inspect feature: ${spot.title}`}
                style={{ left: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer focus:outline-none"
              >
                <span
                  className={`absolute inset-0 rounded-full ${
                    isActive ? 'bg-[#B79A65]/60 animate-ping' : 'bg-[#F7F3EC]/40 group-hover:animate-ping'
                  }`}
                />
                <span
                  className={`relative flex items-center justify-center w-8 h-8 rounded-full text-xs font-mono font-semibold border transition-all duration-300 shadow-lg ${
                    isActive
                      ? 'bg-[#B79A65] text-[#172B3A] border-[#F7F3EC] scale-110'
                      : 'bg-[#123F38]/90 text-[#F7F3EC] border-[#B79A65]/70 hover:scale-110'
                  }`}
                >
                  {idx + 1}
                </span>
              </button>
            );
          })}
        </div>

        {/* Flush Below-Image Architectural Inspector Panel (Zero pin overlap) */}
        {activeSpot && (
          <motion.div
            key={activeSpot.id}
            initial={{ opacity: 0.4, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="bg-[#123F38] border-t border-[#B79A65]/40 p-4 sm:p-5 text-[#F7F3EC]"
          >
            <div className="flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase text-[#B79A65] mb-1">
              <Sparkles className="w-3 h-3" />
              <span>{activeSpot.tag}</span>
            </div>
            <h4 className="font-serif text-xl text-[#F7F3EC] font-light">{activeSpot.title}</h4>
            <p className="mt-1 text-xs text-[#F7F3EC]/85 leading-relaxed">{activeSpot.detail}</p>
          </motion.div>
        )}
      </div>

      {/* Interactive Pill Selector Bar */}
      <div className="flex flex-wrap gap-2">
        {hotspots.map((spot, idx) => (
          <button
            key={spot.id}
            type="button"
            onClick={() => setActiveId(spot.id)}
            className={`px-3.5 py-2 text-xs border transition-colors cursor-pointer inline-flex items-center gap-2 ${
              spot.id === activeId
                ? 'bg-[#123F38] text-[#F7F3EC] border-[#B79A65]'
                : 'bg-[#F7F3EC] text-[#252724] border-[#252724]/15 hover:border-[#123F38]'
            }`}
          >
            <span className="font-mono text-[10px] text-[#B79A65]">0{idx + 1}</span>
            <span>{spot.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Opt-in ambient Dal Lake soundscape synthesizer (muted by default).
 * Uses Web Audio API gentle low-pass filtered water texture—no external audio downloads or third-party dependencies.
 */
export function AmbientLakeAudio() {
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    return () => {
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, []);

  const toggleAudio = async () => {
    try {
      if (!playing) {
        if (!ctxRef.current) {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          if (!AudioCtx) return;
          const ctx = new AudioCtx();
          const bufferSize = ctx.sampleRate * 3;
          const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const output = noiseBuffer.getChannelData(0);
          // Pink-ish noise for soft lakeside lapping ambiance
          let b0 = 0, b1 = 0, b2 = 0;
          for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99765 * b0 + white * 0.099046;
            b1 = 0.963 * b1 + white * 0.2965164;
            b2 = 0.57 * b2 + white * 1.0526913;
            output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.04;
          }

          const source = ctx.createBufferSource();
          source.buffer = noiseBuffer;
          source.loop = true;

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 340;

          // Subtle LFO modulating cutoff frequency for slow water swells
          const lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 0.14;
          const lfoGain = ctx.createGain();
          lfoGain.gain.value = 140;
          lfo.connect(lfoGain);
          lfoGain.connect(filter.frequency);

          const masterGain = ctx.createGain();
          masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
          masterGain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.8);

          source.connect(filter);
          filter.connect(masterGain);
          masterGain.connect(ctx.destination);

          source.start();
          lfo.start();
          ctxRef.current = ctx;
          gainRef.current = masterGain;
        } else {
          if (ctxRef.current.state === 'suspended') {
            await ctxRef.current.resume();
          }
          if (gainRef.current) {
            gainRef.current.gain.setTargetAtTime(0.18, ctxRef.current.currentTime, 0.25);
          }
        }
        setPlaying(true);
      } else {
        if (ctxRef.current && gainRef.current) {
          gainRef.current.gain.setTargetAtTime(0.0001, ctxRef.current.currentTime, 0.2);
          setTimeout(() => {
            ctxRef.current?.suspend().catch(() => {});
          }, 280);
        }
        setPlaying(false);
      }
    } catch {
      setPlaying(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggleAudio}
      aria-label={playing ? 'Mute Dal Lake ambient sound' : 'Play calm Dal Lake water ambiance'}
      title={playing ? 'Mute Dal Lake ambiance' : 'Listen to calm Dal Lake ambiance'}
      className="hidden md:flex fixed bottom-5 left-5 z-40 h-10 px-3.5 bg-[#123F38]/92 backdrop-blur-md text-[#F7F3EC] border border-[#B79A65]/40 shadow-lg items-center gap-2 text-[11px] tracking-[0.14em] uppercase hover:border-[#B79A65] transition-all cursor-pointer"
    >
      {playing ? (
        <>
          <Volume2 className="w-3.5 h-3.5 text-[#B79A65] animate-pulse" />
          <span className="hidden sm:inline">Dal Lake Audio</span>
        </>
      ) : (
        <>
          <VolumeX className="w-3.5 h-3.5 text-[#F7F3EC]/70" />
          <span className="hidden sm:inline text-[#F7F3EC]/80">Sound Off</span>
        </>
      )}
    </button>
  );
}
