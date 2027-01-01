const luxCloseIcon = '<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg>';
const luxCopyIcon = `<svg class="lux-lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>`;
const luxCopyTimers = new WeakMap();
async function luxCopyText(button, status, value, failure) {
  if (!value || button.disabled) return false;
  clearTimeout(luxCopyTimers.get(status));
  status.textContent = "";
  button.disabled = true;
  try {
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      if (!document.execCommand) throw error;
      const field = document.createElement("textarea");
      field.value = value;
      field.style.cssText = "position:fixed;top:0;opacity:0";
      // A modal makes the rest of the document inert, including off-screen copy fields.
      (button.closest?.("dialog[open]") || document.body).appendChild(field);
      try {
        field.select();
        if (!document.execCommand("copy")) throw error;
      } finally {
        field.remove();
        button.focus({ preventScroll: true });
      }
    }
    status.textContent = document.documentElement.lang.startsWith("zh") ? "已复制" : "Copied";
    luxCopyTimers.set(status, setTimeout(() => { status.textContent = ""; }, 2000));
    return true;
  } catch {
    status.textContent = failure;
    return false;
  } finally {
    button.disabled = false;
  }
}

// Enhance only WeChat contact blocks published by WordPress, never reader-share QR codes.
const luxWeChat = (() => {
  const zh = document.documentElement.lang.startsWith("zh");
  const button = (label, className) => {
    const node = document.createElement("button");
    node.type = "button";
    node.className = className;
    node.textContent = label;
    return node;
  };
  const measure = (event, placement, block) => {
    const product = block.closest("[data-inquiry-product]")?.dataset.inquiryProduct;
    window.luxTrack(event, luxInquiryAttribution.wechat(product, placement));
  };
  const enhance = (block, placement) => {
    const id = block.querySelector(".lux-wechat-copy b, .lux-footer-wechat-id-value");
    const qr = block.querySelector("img");
    if (block.querySelector(".lux-wx-copy, .lux-wx-zoom")) return;
    if (id?.textContent.trim()) {
      const row = document.createElement("span");
      row.className = "lux-wx-id";
      const copy = button("", "lux-wx-copy");
      copy.title = zh ? "复制微信号" : "Copy WeChat ID";
      copy.setAttribute("aria-label", copy.title);
      copy.innerHTML = luxCopyIcon;
      const status = document.createElement("small");
      status.className = "lux-wx-status";
      status.setAttribute("role", "status");
      copy.addEventListener("click", async () => {
        const failure = zh ? "请长按微信号或选中文字复制" : "Select or press and hold the ID to copy it.";
        if (await luxCopyText(copy, status, id.textContent.trim(), failure)) measure("wechat_id_copy", placement, block);
      });
      id.before(row);
      row.append(id, copy, status);
    }
    if (qr && !qr.closest("button, a") && !qr.classList.contains("lux-footer-qr")) {
      const zoom = button("", "lux-wx-zoom");
      const update = (large) => {
        block.classList.toggle("lux-wx-large", large);
        zoom.setAttribute("aria-expanded", String(large));
        zoom.setAttribute("aria-label", large ? (zh ? "收起二维码" : "Reduce QR code") : (zh ? "放大二维码" : "Enlarge QR code"));
      };
      update(false);
      qr.before(zoom);
      zoom.append(qr);
      zoom.addEventListener("click", () => {
        const large = zoom.getAttribute("aria-expanded") !== "true";
        update(large);
        if (large) measure("wechat_qr_expand", placement, block);
      });
    }
  };
  const init = () => {
    document.querySelectorAll(".lux-product-wechat").forEach(block =>
      enhance(block, block.closest("[data-inquiry-product]") ? "product_dialog" : "product_page"));
    document.querySelectorAll(".lux-quote-wechat").forEach(block => enhance(block, "quote_page"));
  };
  init();
  window.addEventListener("lux:product-rendered", init);
  const contact = document.querySelector("#brand-consultation [data-contact-form]:not(.lux-quote-form)");
  const contactLabel = window.LUXUREAT_SHARED?.copy?.["guide-wechat"];
  if (contact && contactLabel && document.querySelector('[data-footer-modal="wechat"]')) {
    const show = button(contactLabel, "lux-wx-action lux-wx-contact");
    // Keep the arrow in the same line style as the phone and email icons on mobile.
    show.insertAdjacentHTML("beforeend", '<svg class="lux-lucide shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>');
    show.dataset.footerModal = "wechat";
    show.setAttribute("aria-haspopup", "dialog");
    contact.before(show);
  }
  return { opened(body, trigger) {
    const placement = trigger?.classList.contains("lux-wx-contact") ? "contact_page" : "footer";
    if (!body.querySelector(".lux-footer-wechat-id-value, .lux-footer-qr")) return;
    enhance(body, placement);
    measure("wechat_contact_open", placement, body);
  }};
})();

const luxEngagementUrl = new URL("engagement.js", luxCoreUrl);
luxEngagementUrl.search = luxCoreUrl.search;
let luxEngagementLoading;
const loadLuxEngagement = () => luxEngagementLoading ||= new Promise((resolve) => {
  const script = document.createElement("script");
  script.src = luxEngagementUrl;
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});
const luxEngagementSelector = "[data-footer-modal],[data-newsletter-form]";
["pointerover", "focusin"].forEach((type) => document.addEventListener(type, (event) => {
  if (event.target.closest?.(luxEngagementSelector)) loadLuxEngagement();
}, { passive: true }));
document.addEventListener("click", (event) => {
  const trigger = event.target.closest?.("[data-footer-modal]");
  if (!trigger || window.LuxEngagementReady) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  loadLuxEngagement().then((ready) => { if (ready) trigger.click(); });
}, true);
document.addEventListener("submit", (event) => {
  if (!event.target.matches("[data-newsletter-form]") || window.LuxEngagementReady) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const form = event.target;
  loadLuxEngagement().then((ready) => { if (ready) form.requestSubmit(); });
}, true);
// The welcome may already be visible. Only enable actions that need the
// delegated listeners above once they can be handled without a native submit.
document.querySelectorAll(".lux-welcome [data-welcome-pending]").forEach(control => {
  control.disabled = false;
  control.removeAttribute("data-welcome-pending");
});
(() => {
  const banner = document.querySelector("body > .lux-cookie-banner") || luxMountConsentBanner();
  document.addEventListener("click", (event) => {
    const choice = event.target.closest("[data-cookie-choice]")?.dataset.cookieChoice;
    if (!choice) return;
    luxSetCookieConsent(choice);
    banner.hidden = true;
    if (choice === "analytics") {
      luxInquiryAttribution.current();
      loadAnalytics();
    } else {
      luxInquiryAttribution.clear();
      if (luxAnalyticsLoaded) location.reload();
    }
  });
  banner.hidden = Boolean(luxGetCookieConsent());
  banner.style.removeProperty("visibility");
})();

// Do not measure, clone or prefetch sections while they are offscreen and
// inert behind the phone dialog. Resume on close or a switch to wide layout.
