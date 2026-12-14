import { useEffect, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
}

const STATUS_MESSAGES = [
  'Inicializando sedes y capacidades (PAX)...',
  'Cargando agenda multi-sede y disponibilidad...',
  'Preparando tablero operativo y ejecutivo...',
];

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setProgress(100);
      const fastTimer = setTimeout(() => {
        setVisible(false);
        onComplete();
      }, 150);
      return () => clearTimeout(fastTimer);
    }

    const startRaf = requestAnimationFrame(() => {
      setProgress(100);
    });

    const msgTimer1 = setTimeout(() => setStepIndex(1), 420);
    const msgTimer2 = setTimeout(() => setStepIndex(2), 920);

    const fadeOutTimer = setTimeout(() => {
      setVisible(false);
    }, 1350);

    const doneTimer = setTimeout(() => {
      onComplete();
    }, 1680);

    return () => {
      cancelAnimationFrame(startRaf);
      clearTimeout(msgTimer1);
      clearTimeout(msgTimer2);
      clearTimeout(fadeOutTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-slate-50 px-6 no-print"
          aria-live="polite"
        >
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md flex flex-col items-center text-center space-y-5"
          >
            {/* Animated Calendar Icon */}
            <div className="w-16 h-16 rounded-2xl bg-white border border-emerald-200 shadow-sm flex items-center justify-center text-[#045D44] animate-gentle-float">
              <CalendarRange className="w-8 h-8" />
            </div>

            {/* Title & Discreet Beta Label */}
            <div className="space-y-1.5">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                SISTEMA DE RESERVAS – MULTI-SEDE
              </h1>
              <div className="flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
                <span className="font-mono-tabular">15 Dic 2026 – 28 Jun 2027</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-emerald-700">Versión Beta</span>
              </div>
            </div>

            {/* Smooth Progress Bar */}
            <div className="w-full max-w-xs space-y-2">
              <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden border border-slate-200/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#045D44] to-emerald-500 transition-[width] duration-[1250ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <p className="text-xs font-medium text-slate-500 min-h-[18px] transition-opacity duration-200">
                {STATUS_MESSAGES[stepIndex]}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
