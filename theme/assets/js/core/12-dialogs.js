function initLuxInfoPopovers() {
  const buttons = [...document.querySelectorAll("[data-info-popover]")];
  document.querySelectorAll("[data-gift-grid] > .group").forEach((card) => {
    const details = card.querySelector("[data-info-popover]");
    const media = card.querySelector(":scope > div:first-child");
    if (!details || !media) return;
    media.dataset.infoTitle = details.dataset.infoTitle || "";
    media.dataset.infoText = details.dataset.infoText || "";
    media.classList.add("lux-gift-media-trigger");
    media.setAttribute("role", "button");
    media.setAttribute("tabindex", "0");
    media.setAttribute("aria-label", details.getAttribute("aria-label") || "");
    buttons.push(media);
  });
  if (!buttons.length) return;

  const popover = document.createElement("div");
  popover.className = "lux-info-popover";
  popover.hidden = true;
  document.body.appendChild(popover);

  let activeButton = null;
  let closeTimer = 0;

  const clearCloseTimer = () => {
    clearTimeout(closeTimer);
    closeTimer = 0;
  };
  const close = () => {
    clearCloseTimer();
    popover.hidden = true;
    if (activeButton) activeButton.setAttribute("aria-expanded", "false");
    activeButton = null;
  };
  const scheduleClose = () => {
    clearCloseTimer();
    closeTimer = setTimeout(() => {
      if (activeButton?.matches(":hover, :focus") || popover.matches(":hover, :focus-within")) return;
      close();
    }, 90);
  };
  const place = (button) => {
    const rect = button.getBoundingClientRect();
    const top = Math.min(window.innerHeight - 150, rect.bottom + 12);
    const left = Math.min(window.innerWidth - 280, Math.max(16, rect.right - 260));
    popover.style.top = `${Math.max(16, top)}px`;
    popover.style.left = `${left}px`;
  };
  const open = (button) => {
    clearCloseTimer();
    if (activeButton === button && !popover.hidden) {
      place(button);
      return;
    }
    if (activeButton) activeButton.setAttribute("aria-expanded", "false");
    activeButton = button;
    button.setAttribute("aria-expanded", "true");
    popover.innerHTML = `<strong>${luxEscapeCoreHtml(button.dataset.infoTitle || "")}</strong><p>${luxEscapeCoreHtml(button.dataset.infoText || "")}</p>`;
    place(button);
    popover.hidden = false;
  };

  buttons.forEach((button) => {
    if (button instanceof HTMLButtonElement) button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("mouseenter", () => open(button));
    button.addEventListener("focus", () => open(button));
    button.addEventListener("click", () => open(button));
    button.addEventListener("mouseleave", scheduleClose);
    button.addEventListener("blur", scheduleClose);
  });
  popover.addEventListener("mouseenter", clearCloseTimer);
  popover.addEventListener("mouseleave", scheduleClose);
  document.addEventListener("click", (event) => {
    if (!popover.contains(event.target) && !activeButton?.contains(event.target)) close();
  });
  window.addEventListener("resize", close);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
}

function initLuxGiftScroller() {
  document.querySelectorAll("[data-gift-grid]").forEach((grid) => {
    const section = grid.closest(".lux-gift-catalogue-section");
    const buttons = section?.querySelectorAll("[data-gift-scroll]") || [];
    let timer, hintTimer, resumeTimer, visible = false;
    const max = () => grid.scrollWidth - grid.clientWidth;
    const sync = () => buttons.forEach((button) => {
      const limit = max();
      const disabled = limit <= 1 || (Number(button.dataset.giftScroll) < 0 ? grid.scrollLeft <= 1 : grid.scrollLeft >= limit - 1);
      button.disabled = disabled;
      button.setAttribute("aria-disabled", String(disabled));
    });
    const advance = () => {
      const limit = max();
      if (limit <= 1) return;
      grid.scrollTo({ left: grid.scrollLeft >= limit - 1 ? 0 : Math.min(grid.scrollLeft + grid.clientWidth, limit), behavior: "smooth" });
    };
    const stop = () => window.clearInterval(timer);
    const cancelHint = () => {
      window.clearTimeout(hintTimer);
      window.clearTimeout(resumeTimer);
    };
    const start = () => {
      stop();
      if (visible && !matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches && max() > 1) timer = window.setInterval(advance, 4000);
    };
    const hint = () => {
      const limit = max();
      if (limit <= 1) return;
      cancelHint();
      stop();
      grid.scrollTo({ left: 0, behavior: "auto" });
      hintTimer = window.setTimeout(() => {
        if (!visible) return;
        grid.scrollTo({ left: limit, behavior: "smooth" });
        hintTimer = window.setTimeout(() => {
          grid.scrollTo({ left: 0, behavior: "smooth" });
          resumeTimer = window.setTimeout(start, 850);
        }, 850);
      }, 40);
    };
    buttons.forEach((button) => button.addEventListener("click", () => {
      cancelHint();
      if (!button.disabled) grid.scrollBy({ left: Number(button.dataset.giftScroll) * grid.clientWidth, behavior: "smooth" });
      start();
    }));
    grid.addEventListener("scroll", sync, { passive: true });
    grid.addEventListener("pointerdown", cancelHint, { passive: true });
    grid.addEventListener("wheel", cancelHint, { passive: true });
    grid.addEventListener("mouseenter", stop);
    grid.addEventListener("mouseleave", start);
    grid.addEventListener("focusin", stop);
    grid.addEventListener("focusout", (event) => { if (!grid.contains(event.relatedTarget)) start(); });
    window.addEventListener("resize", () => { sync(); start(); });
    document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
    if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) {
      const observer = new IntersectionObserver(([entry]) => {
        const wasVisible = visible;
        visible = entry.intersectionRatio >= .25;
        if (visible && !wasVisible) hint();
        else if (!visible) {
          cancelHint();
          stop();
        }
      }, { threshold: [.25] });
      observer.observe(section || grid);
    } else {
      visible = true;
    }
    requestAnimationFrame(() => { sync(); start(); });
  });
}

// On touch screens, focus the preview itself and leave its controls idle.
function luxShowMediaDialog(dialog) {
  const touch = matchMedia("(pointer: coarse), (max-width: 767px)").matches;
  dialog.autofocus = touch;
  dialog.showModal();
  if (touch) dialog.focus({preventScroll: true});
}

function initLuxPartnershipLightbox() {
  const triggers = [...document.querySelectorAll("[data-partnership-image], .lux-brand-promise-card > img")];
  if (!triggers.length || typeof HTMLDialogElement === "undefined") return;

  const isChinese = document.documentElement.lang?.toLowerCase().startsWith("zh");
  const viewLabel = isChinese ? "查看大图" : "View large image";
  const closeLabel = isChinese ? "关闭大图" : "Close image";
  const dialog = document.createElement("dialog");
  dialog.className = "lux-partnership-lightbox";
  dialog.setAttribute("aria-label", viewLabel);
  dialog.innerHTML = `<div class="lux-image-lightbox-frame"><button type="button" data-partnership-lightbox-close aria-label="${closeLabel}"><svg class="lux-lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 6-12 12"/><path d="m6 6 12 12"/></svg></button><img alt=""></div>`;
  document.body.appendChild(dialog);

  const lightboxImage = dialog.querySelector("img");
  const close = () => dialog.open && dialog.close();

  triggers.forEach((trigger) => {
    if (!trigger.hasAttribute("role")) trigger.setAttribute("role", "button");
    if (!trigger.hasAttribute("tabindex")) trigger.tabIndex = 0;
    const sourceImage = trigger.matches("img") ? trigger : trigger.querySelector("img");
    if (!sourceImage) return;
    trigger.setAttribute("aria-label", `${viewLabel}：${sourceImage.alt}`);
    const open = () => {
      const currentImage = trigger.matches("img")
        ? trigger
        : trigger.querySelector("[data-cert-media-slide].is-active") || trigger.querySelector("img");
      if (!currentImage || currentImage instanceof HTMLVideoElement) return;
      lightboxImage.src = currentImage.currentSrc || currentImage.src;
      lightboxImage.alt = currentImage.alt;
      luxShowMediaDialog(dialog);
    };
    trigger.addEventListener("click", open);
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      open();
    });
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest("[data-partnership-lightbox-close]")) close();
  });
}
