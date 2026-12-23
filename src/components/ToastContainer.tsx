import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useOrderin } from '../context/OrderinContext';

const TOAST_STYLES = {
  success: {
    container: 'border-emerald-500/35 bg-[#0F172A]/95',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />,
  },
  warning: {
    container: 'border-amber-500/35 bg-[#0F172A]/95',
    icon: <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />,
  },
  error: {
    container: 'border-rose-500/35 bg-[#0F172A]/95',
    icon: <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />,
  },
  info: {
    container: 'border-sky-500/35 bg-[#0F172A]/95',
    icon: <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />,
  },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useOrderin();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const style = TOAST_STYLES[toast.type];
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-lg border shadow-xl shadow-black/40 backdrop-blur-md transition-all duration-200 ${style.container}`}
            role="status"
          >
            {style.icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-100 leading-snug">
                {toast.title}
              </p>
              {toast.description && (
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="text-slate-500 hover:text-slate-200 transition-colors p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
