(() => {
  // Both languages share one welcome per tab. Parse in an inert template so a
  // skipped campaign never downloads its image, even on a cached page.
  function luxFirstVisit() {
    const key = "luxureat_welcome_visit";
    const navigation = performance.getEntriesByType("navigation")[0];
    const entry = !navigation || navigation.type === "navigate";
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, "1");
    } catch {
      // When storage is blocked, still suppress internal navigation.
    }
    return entry && !document.referrer.startsWith(location.origin + "/");
  }

  function luxWelcomeActive({ start, end }, now) {
    return Date.parse(start) <= now && now < Date.parse(end);
  }

  // Keep labels, validation messages, destinations and artwork in the native
  // shared blocks. The delegated newsletter handler also serves this form.
  function luxWelcomeContact(card, dismiss) {
    const copy = card.querySelector(".lux-welcome-copy");
    if (!copy) return;
    const form = document.querySelector(".lux-newsletter [data-newsletter-form]")?.cloneNode(true);
    const email = form?.querySelector('input[name="email"]');
    if (email && form.querySelector("[data-newsletter-feedback]") && form.querySelector('button[type="submit"]')) {
      form.className = "lux-welcome-form";
      email.id = "lux-welcome-email";
      const label = form.querySelector("label");
      if (label) label.htmlFor = email.id;
      form.reset();
      copy.append(form);
    }
    const social = document.createElement("div");
    social.className = "lux-welcome-social";
    for (const icon of ["wechat", "rednote", "douyin"]) {
      const source = document.querySelector(`.lux-footer-social img[src*="/${icon}.svg"]`)?.closest("a, button");
      if (!source) continue;
      const link = source.cloneNode(true);
      link.setAttribute("aria-label", source.textContent.trim());
      link.title = source.textContent.trim();
      link.replaceChildren(link.querySelector("img"));
      // The existing contact overlay lives outside the native dialog.
      if (link.dataset.footerModal === "wechat") link.addEventListener("click", dismiss);
      social.append(link);
    }
    if (social.childElementCount) copy.append(social);
  }

  // Check eligibility in the head, before the parser discovers covered
  // sections. Parse in an inert template so skipped offers cost no images.
  const html = window.LUXUREAT_SHARED?.welcomeHtml;
  if (!html || !window.HTMLDialogElement?.prototype.showModal || !luxFirstVisit() || location.hash ||
      /[?&](?:article|recipe|product|event|news|reader)=/.test(location.search)) return;
  const template = document.createElement("template");
  template.innerHTML = html;
  const card = template.content.querySelector(".lux-welcome-card");
  const title = card?.querySelector("#lux-welcome-title")?.textContent.trim();
  if (!title || !luxWelcomeActive(card.dataset, Date.now()) ||
      card.querySelectorAll("a[href]").length !== 2) return;

  const fromHead = !document.body && document.readyState === "loading";
  let scrolled = false;
  const markScrolled = () => { scrolled = true; };
  function showWelcome(early = false) {
    if (!document.body || location.hash || document.querySelector("dialog[open]") ||
        (fromHead ? scrolled : window.scrollY > 0) || !luxWelcomeActive(card.dataset, Date.now())) return;

    // Only the active first-visit dialog needs the campaign artwork.
    const image = card.querySelector("img[src]");
    let releasePhoto;
    if (image) {
      image.loading = "eager";
      image.fetchPriority = window.luxAfterProductHero ? "auto" : "high";
      image.sizes = "(max-width: 720px) min(92vw, 420px), min(41vw, 414px)";
      const mobile = image.dataset.welcomeMobile;
      if (mobile) {
        const portrait = image.srcset;
        const slot = matchMedia("(max-width: 720px) and (orientation: portrait), (max-width: 560px)");
        const update = () => { image.srcset = slot.matches ? mobile : portrait; };
        update();
        slot.addEventListener("change", update);
        releasePhoto = () => slot.removeEventListener("change", update);
        image.addEventListener("error", () => {
          releasePhoto();
          if (image.srcset === mobile) image.srcset = portrait;
        }, {once: true});
      }
    }

    const dialog = document.createElement("dialog");
    dialog.className = "lux-welcome";
    dialog.autofocus = true;
    dialog.dataset.luxUiTone = "light";
    dialog.dataset.atTop = "";
    dialog.setAttribute("aria-labelledby", "lux-welcome-title");
    dialog.setAttribute("aria-describedby", "lux-welcome-text");
    const close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", document.documentElement.lang.startsWith("en") ? "Close" : "关闭");
    const dismiss = () => dialog.close();
    close.addEventListener("click", dismiss);
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dismiss();
    });
    luxWelcomeContact(card, dismiss);
    // core.js enables these after its delegated form and social actions are ready.
    if (early) card.querySelectorAll('button[type="submit"], button[data-footer-modal]').forEach(control => {
      if (control.disabled) return;
      control.disabled = true;
      control.dataset.welcomePending = "";
    });
    dialog.append(close, card);
    document.body.append(dialog);
    dialog.showModal();
    // Some browsers still choose the first button despite dialog.autofocus.
    dialog.focus({preventScroll: true});

    let timer;
    const expire = () => {
      const remaining = Date.parse(card.dataset.end) - Date.now();
      if (remaining > 0) timer = setTimeout(expire, Math.min(remaining, 2147483647));
      else dismiss();
    };
    dialog.addEventListener("close", () => {
      clearTimeout(timer);
      releasePhoto?.();
      window.removeEventListener("pagehide", dismiss);
      dialog.remove();
    }, {once: true});
    window.addEventListener("pagehide", dismiss, {once: true});
    expire();
  }

  // At interactive, WordPress has finished parsing the shared footer. Show
  // the dialog before deferred scripts start the background hero video.
  if (document.readyState === "loading") {
    if (fromHead) {
      window.addEventListener("scroll", markScrolled, {once: true, passive: true});
      document.documentElement.classList.add("lux-welcome-pending");
    }
    document.addEventListener("readystatechange", () => {
      try { showWelcome(true); }
      finally {
        if (fromHead) {
          window.removeEventListener("scroll", markScrolled);
          document.documentElement.classList.remove("lux-welcome-pending");
        }
      }
    }, {once: true});
  } else showWelcome();
})();
