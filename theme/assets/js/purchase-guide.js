(() => {
  const shared = window.LUXUREAT_SHARED;
  if (!shared?.purchaseGuide?.groups?.length || !window.HTMLDialogElement?.prototype.showModal || document.getElementById("purchase-tab")) return;
  const copy = key => shared.copy?.["guide-" + key] || "";
  const page = key => {
    const href = shared.pages?.[key]?.url;
    if (!href) return "";
    try {
      const url = new URL(href, location.href);
      if (url.origin === location.origin && /^https?:$/.test(url.protocol)) return url.href.split("#")[0];
    } catch { /* Leave unavailable pages out of the guide. */ }
    return "";
  };
  const guide = {
    ...shared.purchaseGuide,
    contact: copy("personal-cta") && page("contact"),
    cooperation: copy("bulk") && copy("quote-cta") && page("cooperation")
  };
  if (!copy("open") || !copy("personal")) return;

  const en = guide.lang === "en";
  const label = (zh, english) => en ? english : zh;
  const host = document.createElement("div");
  host.id = "purchase-tab";
  host.lang = guide.lang;
  if (document.querySelector("[data-product-page-reader]")) host.dataset.productPage = "";
  host.hidden = true;
  const root = host.attachShadow({mode: "open"});
  const find = selector => root.querySelector(selector);
  const close = label("关闭", "Close");
  const use = ["restaurant", "hotel", "distributor", "other"].map(key => copy("use-" + key));
  const frequencies = ["once", "weekly", "monthly", "undecided"];
  const repeat = frequencies.map(key => copy("repeat-" + key));
  const cadence = frequencies.map(key => copy("cadence-" + key));
  const bagIcon = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4.5 7.5h15l1 14h-17l1-14Z"/><path d="M8.5 10V6a3.5 3.5 0 0 1 7 0v4"/></svg>';
  const chevron = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m6 3 5 5-5 5"/></svg>';

  // The chosen product stays in place while the customer adds order details.
  // Static controls only. All editorial fields are inserted as text or URL properties.
  root.innerHTML = `
    <button class="tab" id="trigger" type="button" aria-haspopup="dialog" aria-controls="purchase" aria-expanded="false">${bagIcon}</button>
    <dialog id="purchase" autofocus aria-labelledby="personal-title">
      <div class="order-nav">
        <button type="button" data-view="personal" id="personal-title" aria-controls="personal" aria-current="step"><span>01</span> </button>
        <button type="button" data-view="bulk" id="bulk-title" aria-controls="bulk"><span>02</span> </button>
        <button type="button" class="close" aria-label="${close}"></button>
      </div>
      <div class="panel">
        <article id="suggestion" aria-labelledby="product-name">
          <div class="tin-view"><img id="tin" alt=""></div>
          <div class="match">
            <div aria-live="polite" aria-atomic="true">
              <p id="brandline" lang="en"></p>
              <h2 id="product-name"></h2>
              <p id="personal-help"></p>
            </div>
            <a id="detail">${label("查看详情", "View details")}</a>
            <button type="button" data-view="personal">${label("重新选品", "Change product")}</button>
          </div>
          <div class="pager">
            <button type="button" class="prev" aria-controls="suggestion" aria-label="${label("同风味上一款", "Previous product with this flavor")}">${chevron}</button>
            <span id="counter"></span>
            <button type="button" class="next" aria-controls="suggestion" aria-label="${label("同风味下一款", "Next product with this flavor")}">${chevron}</button>
          </div>
        </article>
        <section id="personal" aria-labelledby="personal-title">
          <fieldset id="flavors"><legend></legend><div class="choices"></div></fieldset>
          <div class="branch-actions">
            <a class="action" id="ask"></a>
            <button type="button" class="action primary" data-view="bulk"> ${chevron}</button>
          </div>
        </section>
        <section id="bulk" hidden aria-labelledby="bulk-title">
          <fieldset id="use"><legend></legend><div class="choices"></div></fieldset>
          <fieldset id="repeat"><legend></legend><div class="choices"></div></fieldset>
          <p id="bulk-help"></p>
          <a class="action primary" id="quote"> ${chevron}</a>
        </section>
        <footer>
          <details open>
            <summary id="caviar-title"></summary>
            <div class="visual"><div class="photo-pan"><picture><source media="(max-width: 720px)"><img alt=""></picture></div></div>
            <div class="emblem"><img class="lux" alt=""><img class="caviar" alt=""></div>
            <p id="intro"></p>
          </details>
          <div class="social" role="group" aria-label="${label("联系我们", "Contact us")}"></div>
        </footer>
      </div>
    </dialog>
    <div class="shade" aria-hidden="true"></div>
    <dialog id="weixin" autofocus aria-labelledby="qr-title">
      <button type="button" class="close" aria-label="${close}"></button>
      <div class="details">
        <h2 id="qr-title"></h2>
        <img alt="${label("微信二维码", "WeChat QR code")}">
        <p id="qr-help"></p>
        <button id="copy-id" type="button"><span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="1"/><path d="M5 16H3V3h13v2"/></svg></button>
        <p id="reply" role="status"></p>
      </div>
    </dialog>`;

  const trigger = find("#trigger");
  const buy = find("#purchase");
  const wx = find("#weixin");
  trigger.setAttribute("aria-label", copy("open"));
  find("#personal-title").append(copy("personal"));
  find("#bulk-title").append(copy("bulk"));
  find("#flavors legend").textContent = copy("flavor");
  find("#ask").textContent = copy("personal-cta");
  const bulkAction = find("#personal [data-view=bulk]");
  bulkAction.prepend(copy("bulk-cta"));
  bulkAction.hidden = !copy("bulk-cta");
  find("#use legend").textContent = copy("use");
  find("#repeat legend").textContent = copy("repeat");
  find("#bulk-help").textContent = copy("quote-help");
  find("#quote").prepend(copy("quote-cta"));
  find("#qr-title").textContent = copy("wechat");
  find("#qr-help").textContent = copy("wechat-help");
  find("#caviar-title").textContent = guide.title;
  find("#intro").textContent = guide.intro;
  // Both marks belong to the guide itself.
  function prepareMarks() {
    for (const [selector, image] of [[".lux", guide.logo], [".caviar", guide.partner]]) {
      root.querySelectorAll(selector).forEach(node => {
        if (node.hasAttribute("src")) return;
        node.alt = image.alt;
        node.src = image.src;
      });
    }
  }
  // The drawer media is requested on first interaction with the bag.

  function choices(id, values) {
    const container = find("#" + id + " .choices");
    values.forEach((value, i) => {
      // Keep old indices stable for in-tab selections after an option is cleared.
      if (!value) return;
      const row = document.createElement("label");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = id;
      radio.value = i;
      radio.checked = id === "flavors" && i === 0;
      const span = document.createElement("span");
      span.textContent = value;
      row.append(radio, span);
      container.append(row);
    });
    if (!container.childElementCount) container.parentElement.hidden = true;
  }
  choices("flavors", guide.groups.map(group => group.label));
  choices("use", use);
  choices("repeat", repeat);

  const positions = guide.groups.map(() => 0);
  const selectionKey = "luxureat_purchase_selection";
  const selected = id => find("#" + id + " :checked")?.value;
  function rememberSelection() {
    const index = selected("flavors");
    const state = {
      view: buy.dataset.step,
      slug: guide.groups[index].items[positions[index]].slug,
      use: selected("use"), repeat: selected("repeat")
    };
    try { sessionStorage.setItem(selectionKey, JSON.stringify(state)); }
    catch { /* The controls still retain their state on this page. */ }
  }
  function restoreSelection() {
    // Re-read on each manual open, including after a Back/Forward cache restore.
    let state;
    try { state = JSON.parse(sessionStorage.getItem(selectionKey)); }
    catch { return; }
    if (!state) return;
    // Only use products that are still published in the current language.
    const index = guide.groups.findIndex(group => group.items.some(item => item.slug === state.slug));
    if (index >= 0) {
      positions[index] = guide.groups[index].items.findIndex(item => item.slug === state.slug);
      find('#flavors input[value="' + index + '"]').checked = true;
    }
    for (const id of ["use", "repeat"]) {
      find("#" + id).querySelectorAll("input").forEach(radio => radio.checked = radio.value === state[id]);
    }
    changeView(state.view === "bulk" && index >= 0 && guide.cooperation ? "bulk" : "personal", false);
  }
  function inquiry(selector, url, anchor, fields) {
    const link = find(selector);
    link.hidden = !url;
    if (url) link.href = url + "#" + anchor + "&via=guide&product=" + encodeURIComponent(fields.filter(Boolean).join(" · "));
  }
  function updateQuote() {
    const name = find("#product-name").textContent;
    const brand = find("#tin").dataset.brand;
    inquiry("#quote", guide.cooperation, "inquiry", [name, brand, use[selected("use")], cadence[selected("repeat")]]);
  }
  function updateProduct(offset = 0) {
    const index = Number(selected("flavors"));
    const group = guide.groups[index];
    const count = group.items.length;
    positions[index] = (positions[index] + count + offset) % count;
    const product = group.items[positions[index]];
    const photo = find("#tin");
    photo.src = product.image;
    photo.dataset.slug = product.slug;
    photo.dataset.brand = product.brand;
    const [name, subtitle] = product.title.split(" · ");
    const clean = text => text.replace(/\s*[(（]([^()（）]+)[)）]$/, (match, value) => value === product.brand ? "" : match);
    const shortName = clean(name);
    find("#brandline").textContent = [product.brand, !en && subtitle && clean(subtitle).replace(/ (?:Blue )?Tin$/, "")].filter(Boolean).join(" · ");
    find("#product-name").textContent = shortName;
    find("#personal-help").textContent = product.description;
    find(".pager").hidden = count < 2;
    find("#counter").textContent = (positions[index] + 1) + " / " + count;
    find("#detail").href = product.url;
    inquiry("#ask", guide.contact, "brand-consultation", [shortName, product.brand, group.label]);
    updateQuote();
  }
  buy.addEventListener("change", event => {
    if (event.target.name === "flavors") updateProduct();
    else updateQuote();
    rememberSelection();
  });
  for (const [selector, offset] of [[".prev", -1], [".next", 1]]) {
    find(selector).addEventListener("click", () => {
      updateProduct(offset);
      rememberSelection();
    });
  }
  if (!guide.cooperation) root.querySelectorAll('[data-view="bulk"]').forEach(button => button.hidden = true);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const photoBox = find(".tin-view");
  const match = find(".match");
  const stepMotion = [];
  function stopStepMotion() {
    for (const animation of stepMotion.splice(0)) animation.cancel();
  }
  reduced.addEventListener("change", stopStepMotion);
  function changeView(name, focus = true) {
    // Measure the current visual position even when reversing mid-transition.
    // Change the real controls and keyboard target before animating their paint.
    const switching = buy.open && name !== buy.dataset.step && !reduced.matches && buy.animate;
    const anchors = switching && !buy.scrollTop ? [photoBox, match] : [];
    const before = anchors.map(node => node.getBoundingClientRect());
    stopStepMotion();
    buy.dataset.step = name;
    buy.querySelectorAll("section").forEach(section => section.hidden = section.id !== name);
    buy.setAttribute("aria-labelledby", name + "-title");
    find(".order-nav [aria-current]")?.removeAttribute("aria-current");
    const current = find("#" + name + "-title");
    current.setAttribute("aria-current", "step");
    buy.scrollTop = 0;
    if (focus) current.focus({preventScroll:true});
    if (!switching) return;
    const timing = {duration:300, easing:"cubic-bezier(.22,.61,.36,1)"};
    anchors.forEach((node, i) => {
      const start = before[i], end = node.getBoundingClientRect();
      const scale = node === photoBox && end.width ? start.width / end.width : 1;
      const transform = `translate(${start.left - end.left}px,${start.top - end.top}px) scale(${scale})`;
      stepMotion.push(node.animate([{transform}, {transform:"none"}], timing));
    });
    const controls = anchors.length ? find("#" + name) : find(".panel");
    stepMotion.push(controls.animate([{opacity:.25, transform:"translateY(8px)"}, {opacity:1, transform:"none"}], timing));
  }
  buy.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => {
      changeView(button.dataset.view);
      rememberSelection();
    });
  });

  // A fragment-only navigation won't run the form initializer a second time.
  // Apply the new selection in place without reloading the visitor's draft.
  buy.addEventListener("click", event => {
    const link = event.target.closest("#detail, #ask, #quote");
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.origin !== location.origin || link.pathname !== location.pathname) return;
    if (link.id === "detail") {
      event.preventDefault();
      buy.close();
      return;
    }
    const section = document.getElementById(link.id === "quote" ? "inquiry" : "brand-consultation");
    const field = section?.querySelector('[data-contact-form] [name="product_industry"]');
    const product = new URLSearchParams(link.hash.slice(1)).get("product");
    if (!field || !product) return;
    event.preventDefault();
    buy.close();
    history.replaceState(history.state, "", link.hash);
    field.value = product.slice(0, 120);
    field.dispatchEvent(new Event("input", {bubbles:true}));
    field.form.scrollIntoView();
  });

  // Destinations, labels and the account itself follow the published footer
  // and WeChat block for the current locale. Never retain a historical ID.
  const social = find(".social");
  function direct(app, protocol, text, icon) {
    const source = document.querySelector('.lux-footer a[href^="' + protocol + ':"]');
    if (!source) return;
    const link = document.createElement("a");
    link.className = "direct";
    link.dataset.app = app;
    link.href = source.href;
    link.title = source.textContent.trim();
    link.setAttribute("aria-label", text + " " + link.title);
    link.innerHTML = icon;
    social.append(link);
  }
  direct("phone", "tel", label("电话", "Call"), '<svg class="lux-lucide lux-inline-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.08 4.18 2 2 0 0 1 4.06 2h3a2 2 0 0 1 2 1.72c.12.91.33 1.8.62 2.65a2 2 0 0 1-.45 2.11L8 9.71a16 16 0 0 0 6.29 6.29l1.23-1.23a2 2 0 0 1 2.11-.45c.85.29 1.74.5 2.65.62A2 2 0 0 1 22 16.92z"></path></svg>');
  direct("mail", "mailto", label("邮箱", "Email"), '<svg class="lux-lucide lux-inline-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>');
  const account = document.createElement("template");
  account.innerHTML = shared.productWechatHtml || "";
  const qr = account.content.querySelector(".lux-product-wechat img[src]");
  const wechat = account.content.querySelector(".lux-wechat-copy b")?.textContent.trim();
  for (const app of ["wechat", "rednote", "douyin"]) {
    const icon = document.querySelector('.lux-footer-social img[src*="/' + app + '.svg"]');
    const source = icon?.closest("button,a");
    if (!source) continue;
    const link = document.createElement(app === "wechat" ? "button" : "a");
    if (app === "wechat") {
      if (!qr || !wechat) continue;
      link.type = "button";
      link.addEventListener("click", () => {
        find("#weixin img").src = qr.getAttribute("src");
        find("#copy-id span").textContent = wechat;
        find("#copy-id").setAttribute("aria-label", label("复制微信号", "Copy WeChat ID") + " " + wechat);
        wx.inert = false;
        wx.showModal();
      });
    } else {
      if (!source.matches('a[href^="https://"]')) continue;
      link.href = source.href;
      link.rel = "noopener noreferrer";
    }
    link.dataset.app = app;
    link.title = source.textContent.trim();
    link.setAttribute("aria-label", link.title);
    const img = document.createElement("img");
    img.alt = "";
    img.src = icon.src;
    link.append(img);
    social.append(link);
  }
  find("#copy-id").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(wechat);
      find("#reply").textContent = label("微信号已复制", "WeChat ID copied");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(find("#copy-id span"));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      find("#reply").textContent = label("请手动复制微信号", "Select and copy the WeChat ID.");
    }
  });
  wx.addEventListener("close", () => {find("#reply").textContent = "";});
  // Escape belongs to the top dialog, even above a product reader.
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && (buy.open || wx.open)) {
      if (!wx.open) returnToTrigger = true;
      event.stopPropagation();
    }
  });
  for (const dialog of [buy, wx]) {
    dialog.addEventListener("close", () => { if (!dialog.open) dialog.inert = true; });
    dialog.querySelector(".close").addEventListener("click", () => dialog.close());
    let outside = false;
    dialog.addEventListener("pointerdown", event => {outside = event.target === dialog;});
    dialog.addEventListener("click", event => {
      if (outside && event.target === dialog) dialog.close();
      outside = false;
    });
  }

  const photo = find(".visual img");
  function prepareGuide() {
    if (photo.hasAttribute("src")) return;
    prepareMarks();
    photo.alt = guide.photo.alt;
    if (guide.photo.mobile) {
      const source = find(".visual source");
      source.srcset = guide.photo.mobile;
      photo.addEventListener("error", () => source.remove(), {once:true});
    }
    photo.src = guide.photo.src;
  }
  for (const type of ["pointerenter", "pointerdown", "focus"]) {
    trigger.addEventListener(type, prepareGuide, {once:true, passive:true});
  }

  let returnToTrigger = false;
  function openGuide(fromKeyboard = false) {
    if (buy.open || document.querySelector("dialog[open]")) return;
    returnToTrigger = fromKeyboard;
    photo.fetchPriority = "high";
    prepareGuide();
    buy.inert = false;
    buy.showModal();
    (fromKeyboard ? buy.querySelector(".close") : buy).focus({preventScroll:true});
    trigger.setAttribute("aria-expanded", "true");
    trigger.style.visibility = "hidden";
    document.documentElement.classList.add("lux-purchase-open");
  }
  trigger.addEventListener("click", event => {
    if (!buy.dataset.step) changeView("personal", false);
    restoreSelection();
    updateProduct();
    openGuide(event.detail === 0);
  });
  buy.addEventListener("close", () => {
    if (buy.open) return;
    stopStepMotion();
    document.documentElement.classList.remove("lux-purchase-open");
    trigger.setAttribute("aria-expanded", "false");
    trigger.style.visibility = "";
    if (returnToTrigger) trigger.focus({preventScroll:true});
  });
  window.addEventListener("pagehide", () => {
    if (wx.open) wx.close();
    if (buy.open) buy.close();
    document.documentElement.classList.remove("lux-purchase-open");
  });
  function ready() {
    host.hidden = false;
  }
  document.body.append(host);
  if (typeof __LUXUREAT_GUIDE_CSS__ === "string") {
    const css = document.createElement("style");
    css.textContent = __LUXUREAT_GUIDE_CSS__;
    root.prepend(css);
    ready();
  } else {
    // Keep an unbundled theme usable in development.
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = guide.style;
    css.addEventListener("load", ready, {once:true});
    root.prepend(css);
  }
})();
