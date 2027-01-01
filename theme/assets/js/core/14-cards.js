function initLuxRecipePanels() {
  const buttons = [...document.querySelectorAll("[data-recipe-panel-open]")];
  const panels = [...document.querySelectorAll("[data-recipe-panel]")];
  if (!buttons.length || !panels.length) return;
  buttons.forEach((button) => button.addEventListener("click", () => {
    const id = button.dataset.recipePanelOpen;
    const opening = button.getAttribute("aria-expanded") !== "true";
    panels.forEach((panel) => { panel.hidden = !opening || panel.id !== id; });
    buttons.forEach((item) => {
      const active = opening && item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-expanded", String(active));
    });
    if (opening) document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  const initial = buttons.find((button) => button.dataset.recipePanelOpen === (window.luxReadingList?.panel || "breakfast")) || buttons[0];
  panels.forEach((panel) => { panel.hidden = panel.id !== initial.dataset.recipePanelOpen; });
  initial.classList.add("is-active");
  initial.setAttribute("aria-expanded", "true");
}

function initLuxRecipeCtas() {
  const label = document.documentElement.lang?.startsWith("zh") ? "阅读详情" : "Read More";
  document.querySelectorAll(".lux-recipe-anchor .lux-reader-card[data-reader-open]").forEach((card) => {
    const cta = card.querySelector(".lux-reader-cta") || card.querySelector("button[data-reader-open],a[data-reader-open]") || document.createElement("button");
    const media = card.closest(".lux-olive-recipe-stories, .lux-recipe-theme-grid") ? card.querySelector(":scope > div") || card : card;
    if (cta.parentElement !== media) media.appendChild(cta);
    if (cta.tagName === "BUTTON") cta.type = "button";
    cta.classList.add("lux-reader-cta");
    cta.dataset.readerOpen = card.dataset.readerOpen;
    cta.textContent = label;
  });
}

function initLuxAwardLightbox() {
  const triggers = [...document.querySelectorAll("[data-cert-award-open]")];
  if (!triggers.length || typeof HTMLDialogElement === "undefined") return;
  const dialog = document.createElement("dialog");
  dialog.className = "lux-cert-award-dialog";
  dialog.innerHTML = '<button type="button" aria-label="Close">\u00d7</button><img alt="">';
  document.body.appendChild(dialog);
  const image = dialog.querySelector("img");
  const close = dialog.querySelector("button");
  triggers.forEach((trigger) => trigger.addEventListener("click", () => {
    image.src = trigger.dataset.certAwardOpen;
    image.alt = trigger.querySelector("img")?.alt || "";
    luxShowMediaDialog(dialog);
  }));
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
}

function initLuxSectionFlips() {
  document.querySelectorAll("[data-section-flips] .lux-section-flip").forEach(button => {
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      const flipped = button.classList.toggle("is-flipped");
      button.setAttribute("aria-pressed", String(flipped));
    });
  });
}

function initLuxVisionCards(principles = new Map()) {
  const cards = document.querySelectorAll('.lux-vision-page .direction-card-media');
  if (!cards.length && !principles.size) return;
  const tiles = [...principles.keys()];
  const centered = (items, center) => {
    let active = null, distance = Infinity;
    items.forEach(card => {
      const rect = card.getBoundingClientRect();
      const next = Math.abs((rect.top + rect.bottom) / 2 - center);
      if (rect.top <= center && rect.bottom >= center && next < distance) {
        active = card;
        distance = next;
      }
    });
    return active;
  };
  let scheduled = false, tracking = false;
  const update = () => {
    scheduled = false;
    const mobile = matchMedia('(max-width: 600px), (hover: none)').matches;
    const stacked = tiles.length && matchMedia('(max-width: 767px)').matches;
    const viewport = window.visualViewport;
    const center = (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight) / 2;
    const active = mobile ? centered(cards, center) : null;
    const reading = stacked ? centered(tiles, center) : null;
    cards.forEach(card => card.classList.toggle('is-active', card === active));
    // Clear the last mobile selection once on returning to the desktop hover layout.
    if (stacked || tracking) principles.forEach((show, card) => show(card === reading));
    tracking = stacked;
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('scroll', schedule, {passive:true});
  window.visualViewport?.addEventListener('resize', schedule);
  update();
  cards.forEach(card => {
    card.addEventListener('click', event => {
      if (!matchMedia('(max-width: 600px), (hover: none)').matches || event.detail === 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (card.classList.contains('is-active') && event.target.closest('.direction-card-action')) return;
      event.preventDefault();
    });
  });
}

function initLuxHomeServiceCards() {
  const cards = document.querySelectorAll('.lux-home-service-card');
  cards.forEach(card => {
    const figure = card.querySelector('figure');
    const action = card.querySelector('div > b');
    if (!figure || !action) return;
    figure.append(action);
    bindImageAction(cards, card, 'figure', 'b');
  });
}

// Touch previews the photo action first. Captions and keyboard links navigate directly.
function bindImageAction(cards, card, media, action) {
  card.addEventListener('click', event => {
    if (!matchMedia('(hover: none)').matches || event.detail === 0 || !event.target.closest(media)) return;
    if (card.classList.contains('is-active') && event.target.closest(action)) return;
    event.preventDefault();
    cards.forEach(other => other.classList.toggle('is-active', other === card));
  });
  card.addEventListener('focusout', () => card.classList.remove('is-active'));
}

function initVisionInteractions() {
  const links = document.querySelectorAll('.lux-vision-page .tc-item, .lux-vision-page .tc-contact');
  links.forEach(link => bindImageAction(links, link, '.tc-media, .direction-card-action, .tc-contact', '.direction-card-action'));

  const principles = new Map();
  document.querySelectorAll('.lux-vision-page .principle-grid > div').forEach((card, index) => {
    const title = card.querySelector('h2');
    const copy = card.querySelector('p');
    if (!title || !copy || card.querySelector('button')) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'principle-toggle';
    toggle.setAttribute('aria-label', title.textContent.trim());
    if (!copy.id) copy.id = 'vision-principle-' + index;
    toggle.setAttribute('aria-controls', copy.id);
    const show = expanded => {
      if (toggle.getAttribute('aria-expanded') === String(expanded)) return;
      card.classList.toggle('is-showing-copy', expanded);
      toggle.setAttribute('aria-expanded', String(expanded));
      title.setAttribute('aria-hidden', String(expanded));
      copy.setAttribute('aria-hidden', String(!expanded));
    };
    card.append(toggle);
    card.classList.add('has-toggle');
    show(false);
    principles.set(card, show);
    toggle.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && !matchMedia('(max-width: 767px)').matches) show(true);
    });
    toggle.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !matchMedia('(max-width: 767px)').matches) show(false);
    });
    toggle.addEventListener('click', event => {
      if (event.pointerType !== 'mouse') show(toggle.getAttribute('aria-expanded') !== 'true');
    });
    toggle.addEventListener('keydown', event => { if (event.key === 'Escape') show(false); });
    toggle.addEventListener('blur', () => show(false));
  });
  return principles;
}
