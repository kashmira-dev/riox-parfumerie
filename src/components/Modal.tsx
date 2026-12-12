import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  wide?: boolean;
}

export default function Modal({ open, onClose, title, children, wide }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div
        className={`relative bg-espresso border border-[#C5A46D]/25 rounded-none w-full ${
          wide ? 'max-w-3xl' : 'max-w-lg'
        } max-h-[88vh] overflow-y-auto animate-fade-in-up shadow-2xl shadow-black/60`}
      >
        <div className="sticky top-0 flex items-center justify-between px-6 py-4 bg-espresso/95 backdrop-blur-md border-b border-[#C5A46D]/20 z-10">
          <h3 className="font-serif text-xl text-brandgold">{title}</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-softwhite/60 hover:text-brandgold hover:bg-[#C5A46D]/10 transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
