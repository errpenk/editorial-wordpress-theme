/* Reserve slots for the first/last page and any gaps, shifting the whole
   window to the near end instead of leaving empty space at either edge. */
function luxPageWindow(page, pages, slots) {
  const count = Math.max(5, slots);
  const range = (start, length) => Array.from({ length }, (_, i) => start + i);
  if (pages <= count) return range(1, pages);
  const middle = count - 4;
  const start = page - Math.floor((middle - 1) / 2);
  if (start <= 3) return [...range(1, count - 2), null, pages];
  if (start + middle >= pages - 1) return [1, null, ...range(pages - count + 3, count - 2)];
  return [1, null, ...range(start, middle), null, pages];
}

// Each gap is a native picker for just the pages omitted at that position.
function luxPageJump(first, last, zh) {
  const label = zh ? `跳转到第 ${first} 至 ${last} 页` : `Go to page ${first}–${last}`;
  const items = Array.from({ length: last - first + 1 }, (_, i) => `<option>${first + i}</option>`);
  return `<select data-jump aria-label="${label}" title="${label}"><option value="" selected disabled>…</option>${items.join("")}</select>`;
}

// Keep room for two 44px arrows and five or seven numbered positions.
function luxPageSlots(width) {
  return width < 9 * 44 ? 5 : 7;
}

function luxCreatePagination(mount, { total, pageCount = size => Math.ceil(total() / size), onChange, pageSize = 20, adjustable = true, responsive = false, scrollTarget = mount }) {
  const zh = document.documentElement.lang?.startsWith("zh");
  let page = 1;
  let size = pageSize;
  let slots;
  let showSize;
  mount.classList.add("lux-pagination");
  mount.setAttribute("aria-label", zh ? "翻页" : "Pagination");
  const options = (values, selected) => values.map(value =>
    `<option value="${value}"${selected === value ? " selected" : ""}>${value}</option>`).join("");
  const controls = (resize = false) => {
    const width = mount.clientWidth;
    const count = luxPageSlots(width);
    const hasSize = adjustable || (responsive && width < 600) || size !== pageSize;
    if (resize && (!width || (slots === count && showSize === hasSize))) return;
    slots = count;
    showSize = hasSize;
    const pages = Math.max(1, pageCount(size));
    const sizeLabel = zh ? "每页显示" : "Items per page";
    const sizes = [...new Set([pageSize, 10, 20, 50, 100])].sort((a, b) => a - b);
    const sizeControl = showSize ? `<label>${zh ? "每页显示" : "Per page"}<select data-size aria-label="${sizeLabel}">${options(sizes, size)}</select></label>` : "";
    const arrow = (direction, label, disabled) =>
      `<button type="button" data-page="${direction}" aria-label="${label}"${disabled ? " disabled" : ""}></button>`;
    const prev = arrow("prev", zh ? "上一页" : "Previous", page === 1);
    const next = arrow("next", zh ? "下一页" : "Next", page === pages);
    const numbered = luxPageWindow(page, pages, slots).map((value, i, range) => value === null
      ? luxPageJump(range[i - 1] + 1, range[i + 1] - 1, zh)
      : `<button type="button" data-page="${value}" aria-label="${zh ? `第 ${value} 页` : `Page ${value}`}"${page === value ? ' aria-current="page"' : ""}>${value}</button>`).join("");
    const refocus = resize && mount.contains(document.activeElement);
    mount.innerHTML = `<div class="lux-pagination-pages">${prev}${numbered}${next}</div>${sizeControl}`;
    if (refocus) mount.querySelector('[aria-current="page"]').focus({ preventScroll: true });
  };
  const draw = () => {
    page = Math.max(1, Math.min(page, pageCount(size)));
    onChange(page, size);
    controls();
  };
  const change = (value, focus, scroll = true) => {
    page = value;
    draw();
    const target = mount.querySelector(focus);
    const active = !target || target.disabled ? mount.querySelector('[aria-current="page"]') : target;
    active?.focus({ preventScroll: true });
    if (scroll) (typeof scrollTarget === "function" ? scrollTarget() : scrollTarget).scrollIntoView({ block: "start" });
  };
  mount.addEventListener("change", (event) => {
    const select = event.target;
    if (select.matches("[data-jump]") && select.value) change(Number(select.value), '[aria-current="page"]');
    if (select.matches("[data-size]")) {
      size = Number(select.value);
      change(1, "[data-size]", responsive);
    }
  });
  mount.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (!button || button.disabled) return;
    const value = button.dataset.page;
    change(value === "prev" ? page - 1 : value === "next" ? page + 1 : Number(value), `[data-page="${value}"]`);
  });
  draw();
  // Reflow only the controls. Resizing must not reset results or scroll position.
  const reflow = () => controls(true);
  if ("ResizeObserver" in window) new ResizeObserver(reflow).observe(mount);
  else window.addEventListener("resize", reflow);
  return { reset: () => { page = 1; draw(); }, setPage: (value, perPage = size) => { page = value; size = perPage; draw(); } };
}

function initLuxRecipePagination() {
  const library = document.querySelector("[data-recipe-library]");
  if (!library) return;
  const sections = [...document.querySelectorAll("#italian-flavor-recipes, [data-recipe-panel], #olive-recipes, #truffle-recipes, #healthy-light-recipes, #china-family-recipes")];
  const nav = document.createElement("nav");
  const firstPageEnd = sections.at(-1);
  let panelState = new Map();
  let currentPage = 1;
  const pagination = luxCreatePagination(nav, { total: () => 2, adjustable: false, pageSize: 1, scrollTarget: () => library.hidden ? sections[0] : library, onChange: (page) => {
    if (page === 2 && currentPage !== 2) panelState = new Map(sections.filter((section) => section.hasAttribute("data-recipe-panel")).map((section) => [section, section.hidden]));
    sections.forEach((section) => { section.dataset.recipePage = "1"; section.hidden = page === 2 || (section.hasAttribute("data-recipe-panel") && (panelState.get(section) ?? section.hidden)); });
    library.hidden = page !== 2;
    if (page === 2) library.append(nav);
    else if (firstPageEnd) firstPageEnd.append(nav);
    else library.before(nav);
    currentPage = page;
  } });
  if (window.luxReadingList?.page === 2) pagination.setPage(2);
  else if (location.hash === "#recipe-library") { pagination.setPage(2); requestAnimationFrame(() => library.scrollIntoView({ block: "start" })); }
  addEventListener("hashchange", () => {
    pagination.setPage(location.hash === "#recipe-library" ? 2 : 1);
    if (location.hash === "#recipe-library") requestAnimationFrame(() => library.scrollIntoView({ block: "start" }));
  });
}

// Set the initial recipe page before journal.js fills the second page.
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initLuxRecipePagination);
else initLuxRecipePagination();

// Reuse the WordPress links, including their query parameters and aria-current.
document.querySelectorAll(".lux-academy-pagination [data-page-url]").forEach(row => {
  const page = Number(row.dataset.current);
  const pages = Number(row.dataset.total);
  const wide = luxPageWindow(page, pages, 7);
  const [prev, ...links] = row.children;
  const next = links.pop();
  if (pages <= 5 || links.length !== wide.length || !row.dataset.pageUrl.includes("999999999")) return;
  const pageUrl = value => row.dataset.pageUrl.replace("999999999", value);
  // Four pages from either end, WordPress uses a gap for one number.
  // Restore that link so the desktop range has no unselectable page.
  wide.forEach((value, i) => {
    if (value === null || !links[i].classList.contains("dots")) return;
    const link = document.createElement("a");
    link.className = "page-numbers";
    link.href = pageUrl(value);
    link.textContent = value;
    links[i] = link;
  });
  const zh = document.documentElement.lang?.startsWith("zh");
  let slots;
  const render = () => {
    const count = luxPageSlots(row.clientWidth);
    if (slots === count) return;
    slots = count;
    const focused = row.contains(document.activeElement);
    row.replaceChildren(prev);
    luxPageWindow(page, pages, slots).forEach((value, i, range) => {
      if (value === null) row.insertAdjacentHTML("beforeend", luxPageJump(range[i - 1] + 1, range[i + 1] - 1, zh));
      else row.append(links[wide.indexOf(value)]);
    });
    row.append(next);
    if (focused) row.querySelector("a")?.focus({ preventScroll: true });
  };
  row.addEventListener("change", ({ target }) => {
    if (target.matches("[data-jump]") && target.value) location.assign(pageUrl(target.value));
  });
  render();
  if ("ResizeObserver" in window) new ResizeObserver(render).observe(row);
});
