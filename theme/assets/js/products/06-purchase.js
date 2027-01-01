// The site header owns its surface and menu state. Only desktop product
// pages withdraw it on downward scroll, leaving the full photograph visible.
function luxProductHeader() {
  const header = document.querySelector(".lux-header");
  if (!header) return;
  const desktop = matchMedia("(min-width: 1024px)");
  let last = window.scrollY;
  const show = () => document.body.classList.remove("lux-product-reading");
  const scroll = () => {
    const top = window.scrollY;
    if (top > 72 && Math.abs(top - last) < 4) return;
    if (top <= 72 || top < last) show();
    else document.body.classList.add("lux-product-reading");
    last = top;
  };
  const sync = () => {
    show();
    last = window.scrollY;
    if (desktop.matches) window.addEventListener("scroll", scroll, { passive: true });
    else window.removeEventListener("scroll", scroll);
  };
  desktop.addEventListener("change", sync);
  header.addEventListener("focusin", show);
  sync();
}

// Move a shared heading out of WP notes only when every opening sentence
// ends with the exact option label. Other instructions remain verbatim.
function luxFormatHeading(select, note) {
  const caption = select?.closest("label")?.firstChild;
  if (caption?.nodeType !== Node.TEXT_NODE || !note || !select.options.length) return;
  const rows = [];
  for (const option of select.options) {
    const label = option.textContent.trim();
    const text = option.dataset.details || "";
    const start = text.indexOf(label);
    const end = start + label.length;
    if (start < 1 || !/\s/u.test(text[start - 1]) || !/^[。.]/u.test(text.slice(end))) return;
    const heading = text.slice(0, start).trim().replace(/\s+is$/iu, "");
    if (!heading || /[。.!?！？\n]/u.test(heading) || (rows.length && rows[0].heading !== heading)) return;
    rows.push({option, heading, rest: text.slice(end + 1).trim()});
  }
  caption.textContent = rows[0].heading;
  for (const {option, rest} of rows) option.dataset.details = rest;
  note.textContent = select.selectedOptions[0]?.dataset.details || "";
}

function luxProductPurchasePanel(panel, lang) {
  const summary = panel.querySelector(".lux-product-summary");
  const after = panel.querySelector(".lux-product-after-purchase");
  if (!summary || !after) return;
  const title = summary.querySelector("h1");
  const price = summary.querySelector(".lux-product-price");
  if (price) title?.after(price);
  const description = summary.querySelector(":scope > p");
  if (description) summary.querySelector(".lux-product-purchase")?.after(description);
  // Cached pages may also print the title's pack size in the category line.
  const meta = summary.querySelector(":scope > span:first-child");
  const size = title?.querySelector(".lux-quantity")?.textContent.replace(/\s+/g, " ");
  if (meta && size) {
    const parts = meta.textContent.split(" · ").filter(part => part.replace(/\s+/g, " ") !== size);
    if (parts.length) meta.textContent = parts.join(" · ");
    else meta.remove();
  }
  luxFormatHeading(summary.querySelector("[data-product-format]"), summary.querySelector("[data-format-details]"));
  const tools = document.createElement("div");
  tools.className = "lux-product-tools";
  const compare = after.querySelector(".lux-product-compare-action");
  if (compare) tools.append(compare);
  after.prepend(tools);
  window.luxMountTextShare?.(summary);
  // Keep the original download links, anchors, QR and their event handlers.
  for (const [selector, label] of [
    [".lux-product-downloads", luxProductCopy("product-documents")],
    [".lux-product-wechat", luxProductCopy("product-wechat")]
  ]) {
    const content = panel.querySelector(selector);
    if (!content || !label) continue;
    const group = document.createElement("details");
    group.className = "lux-product-support";
    group.setAttribute("name", "lux-product-support");
    group.open = selector === ".lux-product-wechat";
    const heading = document.createElement("summary");
    heading.textContent = label;
    group.append(heading, content);
    after.append(group);
  }
}
