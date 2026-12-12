import type { OrderStatus } from '@/config/storeConfig';
import { ORDER_STATUSES } from '@/config/storeConfig';
import { Check } from 'lucide-react';

const STATUS_INDEX: Record<OrderStatus, number> = {
  Pending: 0,
  Packed: 1,
  Dispatched: 2,
  Delivered: 3,
  Cancelled: -1,
};

export default function StatusTimeline({ status }: { status: OrderStatus }) {
  if (status === 'Cancelled') {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">        This order was cancelled.
      </div>
    );
  }
  const active = STATUS_INDEX[status];
  return (
    <div className="flex items-center w-full">
      {ORDER_STATUSES.slice(0, 4).map((s, i) => (
        <div key={s} className="flex items-center flex-1 last:flex-none">
          <div className="flex flex-col items-center">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                i <= active
                  ? 'border-brandgold bg-brandgold/15 text-brandgold'
                  : 'border-softwhite/20 text-softwhite/35'
              }`}
            >
              {i <= active ? <Check size={14} /> : i + 1}
            </div>
            <span
              className={`mt-2 text-[10px] uppercase tracking-wider whitespace-nowrap ${
                i <= active ? 'text-brandgold' : 'text-softwhite/35'
              }`}
            >
              {s}
            </span>
          </div>
          {i < 3 && (
            <div
              className={`mx-1 mb-5 h-px flex-1 ${
                i < active ? 'bg-brandgold' : 'bg-softwhite/20'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
