import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ title, subtitle, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    style={{ background: 'rgba(3,4,10,0.78)', backdropFilter: 'blur(8px)' }}
    onClick={onClose}
  >
    <div
      role="dialog"
      aria-label={title}
      className="dsm-glass-card w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-b-none sm:rounded-[28px] p-4 sm:p-5 space-y-4 dsm-enter"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-3 sticky top-0 z-10 pb-3 border-b border-white/10" style={{ background: 'rgba(20,22,36,0.96)' }}>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-extrabold truncate">{title}</h2>
          {subtitle && <p className="text-xs text-[var(--dsm-muted)] mt-0.5 truncate">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);
