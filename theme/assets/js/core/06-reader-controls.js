window.luxReaderLoadError = (trigger) => {
  if (trigger.nextElementSibling?.classList.contains('lux-reader-load-error')) return;
  const message = document.createElement('span');
  message.className = 'lux-reader-load-error';
  message.setAttribute('role', 'alert');
  message.textContent = document.documentElement.lang.startsWith('zh') ? '加载失败，请再次点击重试。' : 'Unable to load. Please click again to retry.';
  trigger.after(message);
};

document.querySelectorAll("#selected-products > .grid > .group").forEach((card) => {
  const productLink = card.querySelector("[data-product-open], [data-series-link]");
  if (!productLink) return;
  card.setAttribute("role", "link");
  card.tabIndex = 0;
  card.addEventListener("click", (event) => {
    if (event.target.closest("a, button")) return;
    productLink.click();
  });
  card.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    productLink.click();
  });
});

document.querySelectorAll("[data-content-search]").forEach((input) => {
  const items = [...document.querySelectorAll(input.dataset.contentSearch || "")];
  input.addEventListener("input", () => {
    const term = input.value.trim().toLocaleLowerCase(document.documentElement.lang || "en");
    items.forEach((item) => {
      item.hidden = Boolean(term) && !item.textContent.toLocaleLowerCase(document.documentElement.lang || "en").includes(term);
    });
  });
});
