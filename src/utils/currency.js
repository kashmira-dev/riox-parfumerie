export const DEFAULT_AED_TO_LKR_RATE = 91;

export function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Cart item / product එකක active currency එකට ගැළපෙන unit price එක ගනී.
 * Raw converted unitPrice එක cart එකේ lock වී තිබුණත් activeCurrency අනුව recalculate කරයි.
 */
export function getItemUnitPrice(
  item,
  activeCurrency = "AED",
  productsMap = {},
  aedToLkrRate = DEFAULT_AED_TO_LKR_RATE
) {
  const product = (item?.perfumeId && productsMap[item.perfumeId]) || {};
  const rate = toNumber(aedToLkrRate, DEFAULT_AED_TO_LKR_RATE) || DEFAULT_AED_TO_LKR_RATE;

  const baseAed =
    product.priceAed ??
    product.aedPrice ??
    item?.priceAed ??
    item?.basePriceAed ??
    null;

  const baseLkr =
    product.priceLkr ??
    product.lkrPrice ??
    item?.priceLkr ??
    item?.basePriceLkr ??
    null;

  const itemCurrency = String(item?.currency || "").toUpperCase();
  const rawPrice = toNumber(item?.unitPrice ?? item?.price ?? product.unitPrice, 0);

  if (String(activeCurrency).toUpperCase() === "AED") {
    if (baseAed != null && toNumber(baseAed) > 0) {
      return Number(toNumber(baseAed).toFixed(2));
    }
    if (baseLkr != null && toNumber(baseLkr) > 0) {
      return Number((toNumber(baseLkr) / rate).toFixed(2));
    }
    if (itemCurrency === "LKR" && rawPrice > 0) {
      return Number((rawPrice / rate).toFixed(2));
    }
    return Number(rawPrice.toFixed(2));
  }

  // LKR
  if (baseLkr != null && toNumber(baseLkr) > 0) {
    return Math.round(toNumber(baseLkr));
  }
  if (baseAed != null && toNumber(baseAed) > 0) {
    return Math.round(toNumber(baseAed) * rate);
  }
  if (itemCurrency === "AED" && rawPrice > 0) {
    return Math.round(rawPrice * rate);
  }
  return Math.round(rawPrice);
}

export function recalculateCartItems(
  cartItems = [],
  activeCurrency = "AED",
  productsMap = {},
  aedToLkrRate = DEFAULT_AED_TO_LKR_RATE
) {
  const normalizedCurrency = String(activeCurrency).toUpperCase() === "LKR" ? "LKR" : "AED";

  return cartItems.map((item) => {
    const qty = Math.max(1, toNumber(item?.qty ?? item?.quantity, 1));
    const unitPrice = getItemUnitPrice(item, normalizedCurrency, productsMap, aedToLkrRate);
    const lineTotal =
      normalizedCurrency === "AED"
        ? Number((unitPrice * qty).toFixed(2))
        : Math.round(unitPrice * qty);

    return {
      ...item,
      currency: normalizedCurrency,
      unitPrice,
      lineTotal,
    };
  });
}

export function calculateCartSubtotal(
  cartItems = [],
  activeCurrency = "AED",
  productsMap = {},
  aedToLkrRate = DEFAULT_AED_TO_LKR_RATE
) {
  const normalizedCurrency = String(activeCurrency).toUpperCase() === "LKR" ? "LKR" : "AED";
  const recalculated = recalculateCartItems(cartItems, normalizedCurrency, productsMap, aedToLkrRate);

  const sum = recalculated.reduce((acc, item) => acc + toNumber(item.lineTotal, 0), 0);
  return normalizedCurrency === "AED" ? Number(sum.toFixed(2)) : Math.round(sum);
}

export function formatMoney(amount, currency = "AED") {
  const normalized = String(currency).toUpperCase() === "LKR" ? "LKR" : "AED";
  const num = toNumber(amount, 0);
  if (normalized === "LKR") {
    return `LKR ${num.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  }
  return `AED ${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}