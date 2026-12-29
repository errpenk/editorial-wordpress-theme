(() => {
  const zh = document.documentElement.lang?.startsWith("zh");
  const widgetId = window.LUXUREAT_SHARED?.copy?.["chat-widget"] || "";
  if (!/^[a-f0-9]{24}\/[a-zA-Z0-9]{6,24}$/.test(widgetId)) return;
  const trigger = document.createElement("button");
  trigger.className = "lux-corner-action lux-chat-trigger";
  trigger.type = "button";
  trigger.title = zh ? "在线客服" : "Live chat";
  trigger.setAttribute("aria-label", zh ? "打开客服对话" : "Open customer support chat");
  trigger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4.5h18v13H10L5.5 21v-3.5H3z"/><path d="M7 9h10M7 13h6"/></svg>';

  const status = document.createElement("div");
  status.className = "lux-chat-status";
  status.setAttribute("role", "status");
  status.hidden = true;
  document.body.append(trigger, status);

  // Only the embedded welcome screen uses the light canvas. The conversation,
  // help articles and direct link keep the colors set in the Tawk dashboard.
  const widgetTheme = `
    .tawk-max-container, .tawk-max-container :is(.tawk-toolbar, .tawk-overlay, .tawk-bottom-navbar) {
      border-radius: 0 !important;
    }
    .tawk-max-container .tawk-bottom-navbar {
      border-top: 1px solid #dedede !important;
      box-shadow: none !important;
    }
    .tawk-bottom-navbar .tawk-button { border-radius: 0 !important; }
    .tawk-bottom-navbar .tawk-nav-active { box-shadow: 0 2px #171717 !important; }
    @supports selector(:has(*)) {
      .tawk-max-container:has(.tawk-home-view) .tawk-toolbar,
      .tawk-home-view .tawk-home-bg {
        background: #fff !important;
        box-shadow: none !important;
      }
      .tawk-max-container:has(.tawk-home-view) .tawk-toolbar .tawk-header-text,
      .tawk-home-view .header-card .tawk-header-text { color: #171717 !important; }
      .tawk-max-container:has(.tawk-home-view) .tawk-toolbar .tawk-icon-x { filter: brightness(0); }
    }
    .tawk-home-view :is(p, input, button) {
      font-family: "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    }
    .tawk-home-view .tawk-chat-panel-inner { padding-inline: clamp(18px, 6vw, 26px) !important; }
    .tawk-home-view .card--heading .tawk-header-text {
      font-size: 24px !important; line-height: 1.35 !important; font-weight: 600 !important;
    }
    .tawk-home-view .card--heading .emojione { width: .84em !important; height: .84em !important; }
    .tawk-home-view .card--text .tawk-header-text {
      font-size: 14px !important; line-height: 1.7 !important; text-wrap: balance; opacity: .76;
    }
    .tawk-home-view :is(.tawk-home-kb-card, .tawk-home-card-chat, .tawk-search-wrapper, .tawk-search, .tawk-search-button) {
      border-radius: 0 !important; box-shadow: none !important;
    }
    .tawk-home-view .tawk-home-kb-card {
      padding: 20px 0 12px !important; border: 0 !important; border-top: 1px solid #d6d6d6 !important;
    }
    .tawk-home-view .tawk-search-wrapper { border: 1px solid #aaa !important; }
    .tawk-home-view .tawk-search-wrapper:focus-within { outline: 1px solid #171717; outline-offset: -1px; }
    .tawk-home-view .tawk-search { font-size: 14px !important; }
    .tawk-home-view .tawk-home-card-chat {
      padding: 17px 18px !important; border: 0 !important; background: #171717 !important;
    }
    .tawk-home-view .tawk-home-card-chat p { color: white !important; }
    .tawk-home-view :is(.tawk-home-card-title, .tawk-home-card-chat p:first-child) {
      font-size: 15px !important; line-height: 1.45 !important; font-weight: 600 !important;
    }
    .tawk-home-view .tawk-home-card-chat p + p { opacity: .8; font-weight: 400 !important; }
    .tawk-home-view .tawk-home-card-chat .tawk-icon-send { filter: brightness(0) invert(1); }
    @media (hover: hover) {
      .tawk-home-view .tawk-home-card-chat:hover { background: #333 !important; }
    }
    @media (pointer: coarse) {
      .tawk-home-view .tawk-search { font-size: 16px !important; }
    }
  `;
  let frameRequest = 0;
  let loadTimer;
  let errorTimer;
  let state = "idle";
  const watched = new WeakSet();
  const theme = (frame) => {
    try {
      const frameDocument = frame.contentDocument;
      if (!frameDocument?.head) return;
      let style = frameDocument.getElementById("luxureat-widget-theme");
      if (!style) {
        style = frameDocument.createElement("style");
        style.id = "luxureat-widget-theme";
        frameDocument.head.appendChild(style);
      }
      if (style.textContent !== widgetTheme) style.textContent = widgetTheme;
    } catch (_) {
      // Tawk currently uses same-origin about:blank frames; fail safely if that changes.
    }
  };
  const position = () => {
    frameRequest = 0;
    const phone = innerWidth <= 767;
    const viewport = phone && window.visualViewport?.scale === 1 ? window.visualViewport : null;
    const available = viewport ? Math.round(viewport.height) : innerHeight;
    const width = phone ? innerWidth : 374;
    const left = phone ? "0px" : "var(--lux-corner-left)";
    const bottom = phone ? Math.max(0, innerHeight - available - (viewport?.offsetTop || 0)) : 8;
    // The attribution is a separate, clickable frame. Align it with the panel.
    const brand = document.querySelector("#branding-widget > iframe");
    const creditHeight = brand?.offsetHeight || 0;
    const height = phone ? available - creditHeight : Math.min(544, available - creditHeight - 36);
    for (const frame of document.querySelectorAll("#min-widget > iframe, #max-widget > iframe, #message-preview > iframe, #branding-widget > iframe")) {
      const set = (property, value) => {
        if (frame.style.getPropertyValue(property) !== value || frame.style.getPropertyPriority(property) !== "important") {
          frame.style.setProperty(property, value, "important");
        }
      };
      if (frame !== brand && frame.parentElement.id !== "max-widget") {
        set("display", "none");
        continue;
      }
      set("left", left);
      set("right", "auto");
      set("bottom", (frame === brand ? bottom : bottom + creditHeight) + "px");
      for (const prefix of ["", "min-", "max-"]) {
        set(prefix + "width", width + "px");
        if (frame !== brand) set(prefix + "height", Math.max(1, height) + "px");
      }
      if (frame === brand) {
        set("background-color", phone ? "white" : "transparent");
        continue;
      }
      set("border-radius", "0px");
      set("box-shadow", phone ? "none" : "rgba(0, 0, 0, 0.18) 0px 0px 0px 1px, rgba(0, 0, 0, 0.09) 0px 6px 24px 0px");
      if (!watched.has(frame)) {
        watched.add(frame);
        frame.addEventListener("load", schedule);
      }
      theme(frame);
    }
  };
  const schedule = () => { if (!frameRequest) frameRequest = requestAnimationFrame(position); };
  const expanded = active => document.body.classList.toggle("lux-chat-open", active);
  const open = () => {
    window.Tawk_API.showWidget?.();
    window.Tawk_API.maximize();
    schedule();
  };
  const fail = () => {
    if (state !== "loading") return;
    clearTimeout(loadTimer);
    state = "failed";
    trigger.removeAttribute("aria-busy");
    status.textContent = zh ? "客服未连接，请再点一次在新窗口打开。" : "Chat unavailable. Select again to open in a new tab.";
    errorTimer = setTimeout(() => { status.hidden = true; }, 7000);
  };
  trigger.addEventListener("click", () => {
    if (state === "loading") return;
    if (state === "ready") return open();
    if (state === "failed") {
      status.hidden = true;
      window.open("https://tawk.to/chat/" + widgetId, "_blank", "noopener,noreferrer");
      return;
    }
    state = "loading";
    trigger.setAttribute("aria-busy", "true");
    status.hidden = false;
    status.textContent = zh ? "正在为您连接客服…" : "Connecting to support…";
    const api = window.Tawk_API ||= {};
    api.onChatMaximized = () => { expanded(true); schedule(); };
    api.onChatMinimized = () => {
      expanded(false);
      api.hideWidget?.();
      trigger.focus({ preventScroll: true });
    };
    api.onChatHidden = () => expanded(false);
    api.onLoad = () => {
      if (typeof api.maximize !== "function") return fail();
      const requested = state === "loading";
      state = "ready";
      clearTimeout(loadTimer);
      clearTimeout(errorTimer);
      trigger.removeAttribute("aria-busy");
      status.hidden = true;
      // A late response must not open over another dialog or a new tab.
      if (requested && !document.hidden && getComputedStyle(trigger).visibility === "visible") open();
      else api.hideWidget?.();
    };
    const script = document.createElement("script");
    script.id = "luxureat-tawk";
    script.async = true;
    script.src = "https://embed.tawk.to/" + widgetId;
    script.onerror = fail;
    loadTimer = setTimeout(fail, 12000);
    // Product galleries and animations also change inline styles. Only
    // remeasure when the widget inserts a frame or resets its geometry.
    const widget = "#max-widget, #min-widget, #message-preview, #branding-widget";
    new MutationObserver(records => {
      if (records.some(({ target, addedNodes }) =>
        target.closest?.(widget) || Array.from(addedNodes).some(node =>
          node.matches?.(widget) || node.querySelector?.(widget)
        )
      )) schedule();
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    addEventListener("resize", schedule, { passive: true });
    window.visualViewport?.addEventListener("resize", schedule, { passive: true });
    window.visualViewport?.addEventListener("scroll", schedule, { passive: true });
    document.head.appendChild(script);
  });
})();
