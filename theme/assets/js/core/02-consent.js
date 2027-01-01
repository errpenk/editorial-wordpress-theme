const luxCookieConsentKey = "luxureat_cookie_consent";
const luxCookieConsentLifetime = 180 * 24 * 60 * 60;
const luxValidCookieConsents = new Set(["analytics", "necessary"]);
const luxSetCookieConsent = (value) => {
  if (!luxValidCookieConsents.has(value)) return;
  const record = JSON.stringify({ value, expires: Date.now() + luxCookieConsentLifetime * 1000 });
  try { localStorage.setItem(luxCookieConsentKey, record); } catch { /* Storage may be disabled. */ }
  document.cookie = `${luxCookieConsentKey}=${encodeURIComponent(record)}; Max-Age=${luxCookieConsentLifetime}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  document.documentElement.dataset.luxCookieConsent = value;
};
const luxGetCookieConsent = () => {
  const values = [];
  try { values.push(localStorage.getItem(luxCookieConsentKey)); } catch { /* Storage may be disabled. */ }
  values.push(document.cookie.split(/;\s*/).find((item) => item.startsWith(`${luxCookieConsentKey}=`))?.slice(luxCookieConsentKey.length + 1));
  for (const raw of values) {
    if (luxValidCookieConsents.has(raw)) { luxSetCookieConsent(raw); return raw; }
    try {
      const record = JSON.parse(decodeURIComponent(raw));
      if (luxValidCookieConsents.has(record?.value) && Number.isFinite(record.expires) && record.expires > Date.now()) return record.value;
    } catch { /* Ignore malformed or unavailable storage. */ }
  }
  return null;
};
document.documentElement.dataset.luxCookieConsent = luxGetCookieConsent() || "unset";
// The homepage also runs this block before parsing the hero. Use the same
// expiry rules and WordPress markup in both paths, including cached pages.
function luxMountConsentBanner(early = false) {
  const isEn = document.documentElement.lang.toLowerCase().startsWith("en");
  const label = isEn ? "Cookie preferences" : "Cookie 设置";
  const banner = document.createElement("section");
  banner.className = "lux-cookie-banner";
  banner.setAttribute("role", "region");
  banner.setAttribute("aria-label", label);
  banner.hidden = document.documentElement.dataset.luxCookieConsent !== "unset";
  // Keep the live banner out of the tab order until its handlers are ready.
  if (early) banner.style.visibility = "hidden";
  const template = document.createElement("template");
  template.innerHTML = window.LUXUREAT_SHARED?.cookieHtml || "";
  // The logo is hidden at phone widths. Avoid downloading the full PNG.
  template.content.querySelectorAll("img").forEach(image => { image.loading = "lazy"; });
  banner.append(template.content);
  document.body.appendChild(banner);

  if (early && !banner.hidden && matchMedia("(max-width: 480px)").matches) {
    // At this point only the masthead and the banner have been parsed.
    // Seed short screens before the first frame, then track wrapping and zoom.
    document.body.style.setProperty("--lux-cookie-height", banner.offsetHeight + "px");
  }
  if (window.ResizeObserver) {
    new ResizeObserver(([entry]) => {
      const height = entry.borderBoxSize?.[0]?.blockSize ?? banner.offsetHeight;
      document.body.style.setProperty("--lux-cookie-height", Math.round(height) + "px");
    }).observe(banner, { box: "border-box" });
  }
  return banner;
}
