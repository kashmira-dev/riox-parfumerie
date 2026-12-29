
import { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  Loader2,
  Save,
  X,
  RefreshCw,
  ImagePlus,
  AlertCircle,
} from 'lucide-react';
import {
  getPerfumes,
  savePerfume,
  addPerfume,
  deletePerfume,
  seedCatalog,
  uploadImage,
} from '@/services/dataService';
import type { Perfume, ScentFamily, Concentration, SizeKey } from '@/types';
import type { ScentFamily as SF, Concentration as C } from '@/config/storeConfig';

export type ShopCategory = 'Men' | 'Women' | 'Unisex' | 'Oud';

const CATEGORIES: ShopCategory[] = ['Men', 'Women', 'Unisex', 'Oud'];
const FAMILIES: SF[] = ['Oud & Amber', 'Floral Reserve', 'Fresh & Citrus', 'Velvet Gourmand', 'Discovery Sets'];
const CONCS: C[] = ['Extrait de Parfum', 'Eau de Parfum'];
const ML_SUGGESTIONS = ['10ml', '15ml', '30ml', '50ml', '75ml', '100ml', '120ml', '150ml', '200ml'];

interface SizeRow {
  rowId: string;
  ml: string;
  aed: string;
  lkr: string;
}

type PerfumeWithCategory = Perfume & { category?: ShopCategory };
type Draft = Omit<PerfumeWithCategory, 'id'> & { id?: string };

export const isPerfumeSoldOut = (p: Pick<Perfume, 'inStock' | 'stockQty'>): boolean =>
  p.inStock === false || (typeof p.stockQty === 'number' && p.stockQty <= 0);

const inferCategory = (p: PerfumeWithCategory): ShopCategory => {
  if (p.category && CATEGORIES.includes(p.category)) return p.category;
  const hay = `${p.name} ${p.subtitle} ${p.family}`.toLowerCase();
  if (hay.includes('oud')) return 'Oud';
  if (/\b(men|man|homme|noir)\b/.test(hay)) return 'Men';
  if (/\b(women|woman|rose|jasmin|jasmine|velvet|femme)\b/.test(hay)) return 'Women';
  return 'Unisex';
};

const normalizeMl = (raw: string): string => {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!cleaned || cleaned === 'discovery' || cleaned === 'set') return '';
  if (/^\d+(\.\d+)?$/.test(cleaned)) return `${cleaned}ml`;
  const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*ml$/i);
  return match ? `${match[1]}ml` : raw.trim();
};

const getPriceEntry = (
  prices: Perfume['prices'] | undefined,
  key: string,
): { AED: number; LKR: number } | undefined => {
  if (!prices) return undefined;
  return (prices as Record<string, { AED: number; LKR: number } | undefined>)[key];
};

const hasValidPrice = (entry?: { AED?: number; LKR?: number }): boolean =>
  Boolean(entry && ((entry.AED ?? 0) > 0 || (entry.LKR ?? 0) > 0));

const getConfiguredSizes = (prices: Perfume['prices'] | undefined): SizeKey[] => {
  if (!prices) return [];
  return Object.keys(prices).filter(
    (k) => k !== 'discovery' && hasValidPrice(getPriceEntry(prices, k)),
  ) as SizeKey[];
};

const makeRowId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const defaultRows = (): SizeRow[] => [
  { rowId: makeRowId(), ml: '50ml', aed: '', lkr: '' },
];

const emptyDraft = (): Draft => ({
  name: '',
  subtitle: '',
  category: 'Unisex',
  family: 'Oud & Amber',
  concentration: 'Extrait de Parfum',
  description: '',
  topNotes: [],
  heartNotes: [],
  baseNotes: [],
  longevity: '10+ Hours',
  sillage: 3,
  image: '',
  inStock: true,
  stockQty: 10,
  prices: {} as Perfume['prices'],
});

const inputCls =
  'w-full rounded-lg border border-[#D4AF37]/25 bg-obsidian/60 px-3 py-2 text-sm text-ivory placeholder:text-ivory/30 focus:border-gold transition-colors';
const labelCls = 'block text-[10px] uppercase tracking-wider text-ivory/45 mb-1';

export default function CatalogTab() {
  const [perfumes, setPerfumes] = useState<PerfumeWithCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sizeRows, setSizeRows] = useState<SizeRow[]>(defaultRows);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [notesText, setNotesText] = useState({ top: '', heart: '', base: '' });
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setPerfumes(await getPerfumes());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const startNew = () => {
    setUploadError('');
    setSaveError('');
    setDraft(emptyDraft());
    setSizeRows(defaultRows());
    setNotesText({ top: '', heart: '', base: '' });
  };

  const startEdit = (p: PerfumeWithCategory) => {
    setUploadError('');
    setSaveError('');

    const keys = getConfiguredSizes(p.prices);
    const rows: SizeRow[] =
      keys.length > 0
        ? keys.map((k) => {
            const entry = getPriceEntry(p.prices, k);
            return {
              rowId: makeRowId(),
              ml: k,
              aed: entry && entry.AED > 0 ? String(entry.AED) : '',
              lkr: entry && entry.LKR > 0 ? String(entry.LKR) : '',
            };
          })
        : defaultRows();

    setSizeRows(rows);
    setDraft({
      ...p,
      category: inferCategory(p),
      inStock: !isPerfumeSoldOut(p),
      stockQty: typeof p.stockQty === 'number' ? p.stockQty : p.inStock ? 10 : 0,
      prices: { ...p.prices },
    });
    setNotesText({
      top: p.topNotes.join(', '),
      heart: p.heartNotes.join(', '),
      base: p.baseNotes.join(', '),
    });
  };

  const addSizeRow = () => {
    setSaveError('');
    const used = new Set(sizeRows.map((r) => normalizeMl(r.ml)));
    const nextSuggestion = ML_SUGGESTIONS.find((m) => !used.has(m)) ?? '';
    setSizeRows((prev) => [
      ...prev,
      { rowId: makeRowId(), ml: nextSuggestion, aed: '', lkr: '' },
    ]);
  };

  const removeSizeRow = (rowId: string) => {
    setSaveError('');
    setSizeRows((prev) => {
      if (prev.length <= 1) {
        return [{ rowId: makeRowId(), ml: '', aed: '', lkr: '' }];
      }
      return prev.filter((r) => r.rowId !== rowId);
    });
  };

  const updateSizeRow = (rowId: string, field: keyof Omit<SizeRow, 'rowId'>, value: string) => {
    setSaveError('');
    setSizeRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, [field]: value } : r)),
    );
  };

  const uploadImageFile = async (file: File) => {
    setUploading(true);
    setUploadError('');
    try {
      const url = await uploadImage(file, 'products');
      setDraft((d) => (d ? { ...d, image: url } : d));
    } catch (e) {
      console.error(e);
      setUploadError('Image upload failed. Check Cloudinary/Firebase Storage config or paste a direct image URL.');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!draft || saving || uploading) return;
    setSaveError('');

    const builtPrices: Record<string, { AED: number; LKR: number }> = {};

    for (const row of sizeRows) {
      const mlKey = normalizeMl(row.ml);
      const aedNum = row.aed.trim() === '' ? 0 : Number(row.aed);
      const lkrNum = row.lkr.trim() === '' ? 0 : Number(row.lkr);
      const hasAnyPrice =
        (Number.isFinite(aedNum) && aedNum > 0) || (Number.isFinite(lkrNum) && lkrNum > 0);

      if (!mlKey && !hasAnyPrice) continue;

      if (!mlKey) {
        setSaveError('Please select or type an ml size (e.g. 50ml, 100ml) for every priced row.');
        return;
      }

      if (!hasAnyPrice) {
        setSaveError(`Please enter an AED or LKR price greater than 0 for ${mlKey}.`);
        return;
      }

      builtPrices[mlKey] = {
        AED: Number.isFinite(aedNum) && aedNum > 0 ? aedNum : 0,
        LKR: Number.isFinite(lkrNum) && lkrNum > 0 ? lkrNum : 0,
      };
    }

    if (Object.keys(builtPrices).length === 0) {
      setSaveError('Please add at least one ml size with an AED or LKR price.');
      return;
    }

    setSaving(true);
    try {
      const normalizedQty =
        typeof draft.stockQty === 'number' && !Number.isNaN(draft.stockQty)
          ? Math.max(0, Math.floor(draft.stockQty))
          : draft.inStock
            ? 10
            : 0;
      const normalizedInStock = draft.inStock && normalizedQty > 0;

      const payload: Draft = {
        ...draft,
        name: draft.name.trim() || 'Untitled Extrait',
        category: draft.category ?? 'Unisex',
        inStock: normalizedInStock,
        stockQty: normalizedQty,
        topNotes: notesText.top.split(',').map((s) => s.trim()).filter(Boolean),
        heartNotes: notesText.heart.split(',').map((s) => s.trim()).filter(Boolean),
        baseNotes: notesText.base.split(',').map((s) => s.trim()).filter(Boolean),
        prices: builtPrices as Perfume['prices'],
      };

      if (payload.id) {
        await savePerfume(payload as Perfume);
      } else {
        const { id: _omit, ...newPerfumeData } = payload;
        await addPerfume(newPerfumeData as Omit<Perfume, 'id'>);
      }
      setDraft(null);
      await load();
    } catch (err) {
      console.error('Failed to save perfume:', err);
      setSaveError(err instanceof Error ? err.message : 'Could not save perfume.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStock = async (p: PerfumeWithCategory) => {
    setSaveError('');
    const soldOut = isPerfumeSoldOut(p);
    const nextInStock = soldOut;
    const nextQty = nextInStock
      ? typeof p.stockQty === 'number' && p.stockQty > 0
        ? p.stockQty
        : 10
      : 0;
    const updated: PerfumeWithCategory = { ...p, inStock: nextInStock, stockQty: nextQty };
    try {
      await savePerfume(updated as Perfume);
      setPerfumes((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
    } catch (err) {
      console.error('Failed to update stock status:', err);
      setSaveError(err instanceof Error ? err.message : 'Could not update stock status.');
    }
  };

  const remove = async (p: PerfumeWithCategory) => {
    if (!window.confirm(`Delete "${p.name}" from the catalog?`)) return;
    setSaveError('');
    try {
      await deletePerfume(p.id);
      setPerfumes((prev) => prev.filter((x) => x.id !== p.id));
    } catch (err) {
      console.error('Failed to delete perfume:', err);
      setSaveError(err instanceof Error ? err.message : 'Could not delete perfume.');
    }
  };

  const seed = async () => {
    setLoading(true);
    try {
      await seedCatalog();
      await load();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl sm:text-2xl text-champagne">Perfumes Catalog</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/25 px-3.5 sm:px-4 py-2 text-xs text-ivory/70 hover:text-champagne transition-colors"
          >
            <RefreshCw size={13} /> Refresh
          </button>
          {perfumes.length === 0 && (
            <button
              type="button"
              onClick={seed}
              className="rounded-full border border-gold/40 px-3.5 sm:px-4 py-2 text-xs text-champagne hover:bg-gold/10 transition-colors"
            >
              Seed Initial Catalog
            </button>
          )}
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3.5 sm:px-4 py-2 text-xs font-semibold text-obsidian hover:bg-champagne transition-colors"
          >
            <Plus size={14} /> New Perfume
          </button>
        </div>
      </div>

      {saveError && !draft && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-200">
          <div className="flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-400" />
            <span>{saveError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveError('')}
            aria-label="Dismiss error"
            className="text-red-300 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-gold" size={28} />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {perfumes.map((p) => {
            const soldOut = isPerfumeSoldOut(p);
            const cat = inferCategory(p);
            const qtyLabel = typeof p.stockQty === 'number' ? `${p.stockQty} left` : soldOut ? '0 left' : 'Active';
            const activeSizes = getConfiguredSizes(p.prices);

            return (
              <div
                key={p.id}
                className="rounded-xl bg-charcoal border border-[#D4AF37]/15 overflow-hidden flex flex-col justify-between"
              >
                <div className="flex gap-3 p-3">
                  <img src={p.image} alt="" className="h-24 w-20 shrink-0 rounded-lg object-cover" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-serif text-lg text-champagne truncate">{p.name}</p>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          soldOut
                            ? 'border-red-500/40 bg-red-500/15 text-red-300'
                            : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {soldOut ? 'Sold Out' : qtyLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-ivory/55 truncate">
                      <span className="text-gold font-medium">{cat}</span> • {p.family} • {p.concentration}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {activeSizes.map((s) => {
                        const entry = getPriceEntry(p.prices, s)!;
                        return (
                          <span key={s} className="rounded bg-obsidian/70 px-1.5 py-0.5 text-[9px] text-ivory/60">
                            {s}: AED {entry.AED} / Rs.{entry.LKR}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <div className="flex border-t border-[#D4AF37]/10 divide-x divide-[#D4AF37]/10 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleStock(p)}
                    className={`flex-1 py-2.5 transition-colors ${!soldOut ? 'text-green-400 hover:bg-green-400/10' : 'text-red-400 hover:bg-red-400/10'}`}
                  >
                    {!soldOut ? 'In Stock' : 'Out of Stock'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(p)}
                    className="flex-1 py-2.5 text-ivory/70 hover:text-gold hover:bg-[#D4AF37]/5 transition-colors"
                  >
                    <span className="inline-flex items-center justify-center gap-1">
                      <Edit3 size={12} /> Edit
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(p)}
                    className="flex-1 py-2.5 text-ivory/50 hover:text-red-400 hover:bg-red-400/5 transition-colors"
                  >
                    <span className="inline-flex items-center justify-center gap-1">
                      <Trash2 size={12} /> Delete
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
          {perfumes.length === 0 && (
            <p className="col-span-full text-center py-12 text-sm text-ivory/40">
              Catalog is empty — use "Seed Initial Catalog" or create your first perfume.
            </p>
          )}
        </div>
      )}

      {/* Editor modal */}
      {draft && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setDraft(null)} />
          <div className="relative w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-charcoal border border-[#D4AF37]/20 p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 animate-fade-in-up">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg sm:text-xl text-champagne">
                {draft.id ? 'Edit Perfume' : 'New Perfume'}
              </h3>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="p-1 text-ivory/50 hover:text-gold"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {saveError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
                <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-400" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Name</label>
                <input
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className={inputCls}
                  placeholder="Noir Oud Royale"
                />
              </div>
              <div>
                <label className={labelCls}>Subtitle</label>
                <input
                  value={draft.subtitle}
                  onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                  className={inputCls}
                  placeholder="Short editorial line"
                />
              </div>
              <div>
                <label className={labelCls}>Category (Men / Women / Unisex / Oud)</label>
                <select
                  value={draft.category ?? 'Unisex'}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value as ShopCategory })}
                  className={inputCls}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Scent Family</label>
                <select
                  value={draft.family}
                  onChange={(e) => setDraft({ ...draft, family: e.target.value as ScentFamily })}
                  className={inputCls}
                >
                  {FAMILIES.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Concentration</label>
                <select
                  value={draft.concentration}
                  onChange={(e) => setDraft({ ...draft, concentration: e.target.value as Concentration })}
                  className={inputCls}
                >
                  {CONCS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Description / Heritage</label>
              <textarea
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                rows={3}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['top', 'heart', 'base'] as const).map((k) => (
                <div key={k}>
                  <label className={labelCls}>
                    {k === 'top' ? 'Top' : k === 'heart' ? 'Heart' : 'Base'} Notes (comma-separated)
                  </label>
                  <input
                    value={notesText[k]}
                    onChange={(e) => setNotesText({ ...notesText, [k]: e.target.value })}
                    className={inputCls}
                    placeholder="Saffron, Rose…"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Longevity</label>
                <input
                  value={draft.longevity}
                  onChange={(e) => setDraft({ ...draft, longevity: e.target.value })}
                  className={inputCls}
                  placeholder="12+ Hours"
                />
              </div>
              <div>
                <label className={labelCls}>Sillage (1–5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={draft.sillage}
                  onChange={(e) =>
                    setDraft({ ...draft, sillage: Math.max(1, Math.min(5, Number(e.target.value) || 3)) })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Stock Quantity</label>
                <input
                  type="number"
                  min={0}
                  value={draft.stockQty ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                      setDraft({ ...draft, stockQty: undefined });
                      return;
                    }
                    const parsed = Math.max(0, Math.floor(Number(raw) || 0));
                    setDraft({
                      ...draft,
                      stockQty: parsed,
                      inStock: parsed > 0 ? draft.inStock : false,
                    });
                  }}
                  className={inputCls}
                  placeholder="10"
                />
              </div>
            </div>

            {/* Select/Type ML Sizes + AED & LKR + Add Size (+) */}
            <div className="rounded-xl border border-[#D4AF37]/20 bg-obsidian/35 p-3 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className={`${labelCls} mb-0`}>ML Sizes &amp; Pricing (AED &amp; LKR)</label>
                  <p className="text-[11px] text-ivory/45">
                    Pick or type an ml size (e.g. 50ml, 100ml, 75) and set AED / LKR price.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addSizeRow}
                  className="inline-flex items-center gap-1 rounded-full border border-gold/50 bg-gold/15 hover:bg-gold hover:text-obsidian px-3 py-1.5 text-xs font-semibold text-champagne transition-colors"
                >
                  <Plus size={13} /> Add Size
                </button>
              </div>

              <datalist id="riox-ml-options">
                {ML_SUGGESTIONS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>

              <div className="space-y-2.5">
                {sizeRows.map((row) => (
                  <div
                    key={row.rowId}
                    className="grid grid-cols-1 sm:grid-cols-[135px_1fr_1fr_auto] items-center gap-2 rounded-lg border border-[#D4AF37]/20 bg-charcoal/70 p-2"
                  >
                    <input
                      type="text"
                      list="riox-ml-options"
                      value={row.ml}
                      onChange={(e) => updateSizeRow(row.rowId, 'ml', e.target.value)}
                      placeholder="e.g. 50ml or 100"
                      className={inputCls}
                    />

                    <div className="relative">
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-ivory/40">
                        AED
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        placeholder="AED price"
                        value={row.aed}
                        onChange={(e) => updateSizeRow(row.rowId, 'aed', e.target.value)}
                        className={`${inputCls} pl-11`}
                      />
                    </div>

                    <div className="relative">
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-ivory/40">
                        LKR
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        placeholder="LKR price"
                        value={row.lkr}
                        onChange={(e) => updateSizeRow(row.rowId, 'lkr', e.target.value)}
                        className={`${inputCls} pl-11`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeSizeRow(row.rowId)}
                      aria-label="Remove size"
                      className="self-end sm:self-center rounded-lg border border-white/10 p-2 text-ivory/50 hover:border-red-400/50 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className={labelCls}>Image</label>
              <div className="flex flex-wrap items-center gap-3">
                {draft.image && (
                  <img
                    src={draft.image}
                    alt=""
                    className="h-16 w-14 rounded-lg object-cover border border-[#D4AF37]/20"
                  />
                )}
                <label className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/25 px-3 py-2 text-xs text-ivory/70 hover:border-gold cursor-pointer transition-colors">
                  {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                  {uploading ? 'Uploading…' : 'Upload from device'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && uploadImageFile(e.target.files[0])}
                  />
                </label>
                <input
                  value={draft.image.startsWith('data:') ? '' : draft.image}
                  onChange={(e) => setDraft({ ...draft, image: e.target.value })}
                  placeholder="…or paste an image URL"
                  className={`${inputCls} flex-1 min-w-48`}
                />
              </div>
              {uploadError && <p className="mt-1.5 text-xs text-red-400">{uploadError}</p>}
            </div>

            <label className="flex items-center gap-2 text-xs text-ivory/70">
              <input
                type="checkbox"
                checked={draft.inStock && (draft.stockQty ?? 1) > 0}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setDraft({
                    ...draft,
                    inStock: checked,
                    stockQty: checked
                      ? typeof draft.stockQty === 'number' && draft.stockQty > 0
                        ? draft.stockQty
                        : 10
                      : 0,
                  });
                }}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              In stock
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-2">
              <button
                type="button"
                onClick={save}
                disabled={saving || uploading}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-gold py-3 text-sm font-semibold text-obsidian hover:bg-champagne transition-colors disabled:opacity-50"
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save Perfume
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="min-h-[44px] rounded-full border border-[#D4AF37]/30 px-6 py-2.5 text-sm text-ivory/70 hover:text-champagne transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}



