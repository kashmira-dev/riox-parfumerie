import { useState } from 'react';
import TabbyPromo from '@/components/TabbyPromo';
import { useStore } from '@/context/StoreContext';

interface TabbyCheckoutSnippetProps {
  amountAed: number;
  className?: string;
}

function getTabbyLogoUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}assets/tabby-logo.svg`;
}

export function TabbyLogoBadge({ className = '' }: { className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return null;
  }

  return (
    <img
      src={getTabbyLogoUrl()}
      alt="Tabby"
      className={`h-5 w-auto object-contain ${className}`}
      onError={() => setFailed(true)}
    />
  );
}

export default function TabbyCheckoutSnippet({
  amountAed,
  className = '',
}: TabbyCheckoutSnippetProps) {
  const { region } = useStore();
  const validAmount = Number.isFinite(amountAed) && amountAed > 0 ? amountAed : 0;

  if (region !== 'UAE' || validAmount <= 0) return null;

  return (
    <div className={`box-border w-full min-w-0 max-w-full overflow-hidden ${className}`}>
      <TabbyPromo
        amountAed={Number(validAmount.toFixed(2))}
        compact
        className="w-full [&>div]:!w-full [&_iframe]:!w-full"
      />
    </div>
  );
}