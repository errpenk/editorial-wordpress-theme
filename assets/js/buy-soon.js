document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-buy-soon]")) return;
  const zh = document.documentElement.lang?.startsWith("zh");
  const shared = window.LUXUREAT_SHARED;
  const copy = shared?.copy || {};
  const message = document.createElement("p");
  if (copy["buy-message"]) message.append(copy["buy-message"]);

  // Only render the contact sentence when the published page and its label exist.
  const href = shared?.pages?.contact?.url;
  const parts = copy["buy-contact"]?.split("{link}");
  if (href && copy["buy-contact-link"] && parts?.length === 2) {
    let url;
    try { url = new URL(href, location.href); } catch { /* Invalid page link. */ }
    if (url?.origin === location.origin && /^https?:$/.test(url.protocol)) {
      url.hash = "brand-consultation";
      const contact = document.createElement("a");
      contact.href = url.href;
      contact.textContent = copy["buy-contact-link"];
      if (!zh && message.textContent) message.append(" ");
      message.append(parts[0], contact, parts[1]);
    }
  }
  if (!message.textContent) return;
  const dialog = document.createElement("dialog");
  dialog.className = "lux-buy-soon-dialog";
  dialog.tabIndex = -1;
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = zh ? "关闭" : "Close";
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.append(message, close);
  document.body.append(dialog);
  dialog.showModal();
  dialog.focus();
});
