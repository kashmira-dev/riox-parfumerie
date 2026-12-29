export function sanitizeWhatsAppPhone(raw: string, fallback: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length >= 8 ? digits : fallback.replace(/\D/g, '');
}

export function buildWhatsAppUrls(phoneDigits: string, text: string) {
  const cleanPhone = phoneDigits.replace(/\D/g, '');
  const encoded = encodeURIComponent(text);
  const webUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encoded}`;
  const schemeUrl = `whatsapp://send?phone=${cleanPhone}&text=${encoded}`;
  const androidIntentUrl =
    `intent://send?phone=${cleanPhone}&text=${encoded}` +
    `#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(webUrl)};end`;

  return { webUrl, schemeUrl, androidIntentUrl };
}

export function openWhatsAppMobileSafe(phoneDigits: string, text: string): void {
  const { webUrl, schemeUrl, androidIntentUrl } = buildWhatsAppUrls(phoneDigits, text);
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isMobile = isAndroid || isIOS || /Mobile/i.test(ua);

  if (!isMobile) {
    const popup = window.open(webUrl, '_blank', 'noopener,noreferrer');
    if (!popup) window.location.assign(webUrl);
    return;
  }

  // Android Dual WhatsApp / Chrome Custom Tabs: intent -> scheme -> api.whatsapp.com fallback
  const fallbackTimer = window.setTimeout(() => {
    if (!document.hidden) {
      window.location.assign(webUrl);
    }
  }, 900);

  const clearTimer = () => window.clearTimeout(fallbackTimer);
  window.addEventListener('pagehide', clearTimer, { once: true });
  window.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimer();
  }, { once: true });

  try {
    window.location.href = isAndroid ? androidIntentUrl : schemeUrl;
  } catch {
    clearTimer();
    window.location.assign(webUrl);
  }
}