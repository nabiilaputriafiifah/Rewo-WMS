import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useWms } from '../context/WmsContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useWms();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'error'
            ? AlertCircle
            : toast.variant === 'info'
            ? Info
            : CheckCircle2;
        const iconColor =
          toast.variant === 'error'
            ? 'text-[#B42318]'
            : toast.variant === 'info'
            ? 'text-[#536B48]'
            : 'text-[#3D5A31]';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 bg-white border border-[#DCE0D2] shadow-lg rounded-xl px-4 py-3.5 text-[#252A26]"
          >
            <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold leading-snug">{toast.title}</div>
              {toast.description && (
                <div className="text-xs text-[#5E665F] mt-0.5 leading-relaxed">
                  {toast.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="text-[#858D86] hover:text-[#252A26] p-0.5 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
