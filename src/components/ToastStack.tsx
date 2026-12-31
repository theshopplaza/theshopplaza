import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../context/StoreContext';

export function ToastStack() {
  const { toasts } = useStore();

  return (
    <div
      className="fixed bottom-24 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`px-4 py-2.5 rounded-full text-xs font-semibold shadow-lg max-w-xs border ${
              toast.tone === 'error'
                ? 'bg-[#B42318] text-white border-[#912018]'
                : toast.tone === 'success'
                ? 'bg-[#16A34A] text-white border-[#15803D]'
                : 'bg-white text-[#0E241C] border-[#E6E6E2]'
            }`}
          >
            {toast.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
