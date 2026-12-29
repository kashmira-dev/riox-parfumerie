
import { useEffect, useState } from 'react';
import { Gift, Plus, Minus, Trash2, Truck } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { getPerfumes } from '@/services/dataService';
import type { Perfume } from '@/types';
import { UAE_FREE_SHIPPING_THRESHOLD_AED, SL_FREE_SHIPPING_THRESHOLD_LKR } from '@/config/storeConfig';
import TabbyPromo from '@/components/TabbyPromo';

interface Props {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

export default function CartDrawer({ open, onClose, onCheckout }: Props) {
  const {
    cart,
    setQty,
    removeFromCart,
    subtotal,
    format,
    currency,
    cartCount,
    giftBox,
    setGiftBox,
    engraving,
    setEngraving,
  } = useStore();
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getPerfumes()
      .then((list) => {
        if (active) setPerfumes(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const threshold = currency === 'AED' ? UAE_FREE_SHIPPING_THRESHOLD_AED : SL_FREE_SHIPPING_THRESHOLD_LKR;
  const progress = Math.min(100, (subtotal / threshold) * 100);
  const remaining = Math.max(0, threshold - subtotal);

  const stockMap = new Map<string, number | undefined>(
    perfumes.map((p) => [p.id, p.inStock === false ? 0 : p.stockQty]),
  );

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-midnight border-l border-[#C5A46D]/25 flex flex-col animate-slide-in-right">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-[#C5A46D]/20">
          <h2 className="font-serif text-xl sm:text-2xl text-softwhite">
            Your Bag {cartCount > 0 && <span className="text-sm text-softwhite/45">({cartCount})</span>}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-2 text-[10px] uppercase tracking-[0.2em] text-softwhite/65 hover:text-brandgold transition-colors duration-300"
          >
            Close
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center text-softwhite/45">
            <Gift size={36} strokeWidth={1} />
            <p className="text-sm">Your bag awaits its first flacon.</p>
          </div>
        ) : (
          <>
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#C5A46D]/15">
              <div className="flex items-start gap-2 text-xs text-softwhite/70">
                <Truck size={14} className="text-brandgold shrink-0 mt-0.5" />
                {remaining > 0 ? (
                  <span>
                    Add <span className="text-brandgold tabular-nums">{format(remaining, remaining)}</span> for complimentary express shipping
                  </span>
                ) : (
                  <span className="text-brandgold">Complimentary express shipping unlocked</span>
                )}
              </div>
              <div className="mt-2 h-px bg-softwhite/15 overflow-hidden">
                <div
                  className="h-full bg-brandgold transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3.5 sm:space-y-4">
              {cart.map((item) => {
                const maxStock = stockMap.get(item.perfumeId);
                const hasStockLimit = typeof maxStock === 'number';
                const atMaxStock = hasStockLimit && item.qty >= maxStock;

                return (
                  <div
                    key={`${item.perfumeId}-${item.size}`}
                    className="flex gap-3 rounded-none border border-[#C5A46D]/20 bg-espresso p-3 min-w-0"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="h-20 w-16 shrink-0 object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-serif text-sm sm:text-base text-softwhite truncate">{item.name}</h4>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.perfumeId, item.size)}
                          className="shrink-0 p-1 text-softwhite/40 hover:text-red-400 transition-colors duration-300"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <p className="text-[10px] uppercase tracking-[0.16em] text-softwhite/50 mt-0.5 truncate">
                        {item.size === 'discovery' ? 'Discovery Set' : item.size}
                        {hasStockLimit ? ` • ${maxStock} available` : ''}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 border border-[#C5A46D]/30 px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() => setQty(item.perfumeId, item.size, item.qty - 1)}
                            className="flex h-7 w-7 items-center justify-center text-softwhite/65 hover:text-brandgold transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus size={12} />
                          </button>
                          <span className="text-xs text-softwhite w-5 text-center tabular-nums">{item.qty}</span>
                          <button
                            type="button"
                            disabled={atMaxStock}
                            onClick={() => !atMaxStock && setQty(item.perfumeId, item.size, item.qty + 1)}
                            className="flex h-7 w-7 items-center justify-center text-softwhite/65 hover:text-brandgold transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                            aria-label="Increase quantity"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <span className="text-sm text-brandgold font-medium tabular-nums">
                          {format(item.unitPrice * item.qty, item.unitPrice * item.qty)}
                        </span>
                      </div>
                      {atMaxStock && (
                        <p className="mt-1 text-[10px] text-amber-300/85">
                          Maximum available stock ({maxStock}) reached.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              <div className="border border-[#C5A46D]/20 bg-espresso p-3.5 sm:p-4 space-y-3">
                <label className="flex items-center gap-2.5 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={giftBox}
                    onChange={(e) => setGiftBox(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[#C5A46D]"
                  />
                  <span className="flex items-center gap-1.5 text-xs text-softwhite/85">
                    <Gift size={13} className="text-brandgold shrink-0" /> Complimentary luxury gift box
                  </span>
                </label>
                {giftBox && (
                  <input
                    value={engraving}
                    onChange={(e) => setEngraving(e.target.value)}
                    placeholder="Custom bottle engraving note (optional)…"
                    maxLength={60}
                    className="w-full border border-[#C5A46D]/30 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-softwhite/35 focus:border-brandgold outline-none transition-colors"
                  />
                )}
              </div>
            </div>

            <div className="border-t border-[#C5A46D]/20 px-4 sm:px-6 py-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-softwhite/65">Subtotal</span>
                <span className="text-brandgold font-semibold tabular-nums">{format(subtotal, subtotal)}</span>
              </div>
              {currency === 'AED' && subtotal > 0 && (
                <TabbyPromo
                  key={`tabby-cart-${currency}-${subtotal}`}
                  amountAed={subtotal}
                  compact
                />
              )}
              <button
                type="button"
                onClick={onCheckout}
                className="min-h-[46px] w-full border border-brandgold bg-brandgold py-3.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-midnight transition-all duration-300 hover:bg-transparent hover:text-brandgold"
              >
                Proceed to Checkout
              </button>
              <p className="text-center text-[10px] text-softwhite/45">
                Secure checkout • Authenticity sealed • Insured delivery
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
