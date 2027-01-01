function initLuxCaviarControls() {
  const controls = document.querySelector("[data-lux-caviar-controls]");
  const grid = document.querySelector("[data-caviar-grid]");
  let items = grid ? Array.from(grid.querySelectorAll("[data-caviar-item]")) : [];

  if (!controls || !grid || !items.length) {
    return;
  }
  if (items.every((item) => item.classList.contains("is-catalog-only"))) controls.querySelector(".lux-sort-wrap")?.remove();

  const filterButtons = Array.from(document.querySelectorAll("[data-caviar-filter]"));
  const viewButtons = Array.from(controls.querySelectorAll("[data-caviar-view]"));
  const sortButton = controls.querySelector("[data-caviar-sort]");
  const sortLabel = controls.querySelector("[data-caviar-sort-label]");
  const sortMenu = controls.querySelector("[data-caviar-sort-menu]");
  const sortItems = Array.from(controls.querySelectorAll("[data-caviar-sort-option]"));
  const search = controls.querySelector("[data-caviar-search]");
  const searchClear = controls.querySelector("[data-caviar-search-clear]");
  const clearAll = document.querySelector("[data-caviar-clear]");
  const filterPanel = document.querySelector(".lux-product-filter-panel");
  const filterToggle = document.querySelector("[data-caviar-filter-toggle]");
  const count = document.querySelector("[data-caviar-count]");
  const lang = document.documentElement.lang?.startsWith("zh") ? "zh" : "en";
  const empty = document.createElement("p");
  empty.className = "lux-caviar-empty";
  const copy = window.LUXUREAT_SHARED?.copy || {};
  const inquiry = luxQuoteHref();
  if (copy["product-empty"]) {
    const message = document.createElement("strong");
    message.textContent = copy["product-empty"];
    empty.append(message);
  }
  if (inquiry && copy["product-empty-cta"]) {
    const link = document.createElement("a");
    link.href = inquiry;
    link.textContent = copy["product-empty-cta"];
    empty.append(link);
  }
  empty.hidden = true;
  grid.insertAdjacentElement("afterend", empty);
  const pageNav = document.createElement("nav");
  grid.closest(".lux-product-browser").insertAdjacentElement("afterend", pageNav);

  const activeButtonClasses = ["border-primary", "text-primary", "bg-primary/10"];
  const inactiveButtonClasses = ["border-outline-variant", "text-on-surface-variant"];
  const activeIconClasses = ["text-primary"];
  const inactiveIconClasses = ["text-on-surface-variant"];
  // Unpriced items follow actual prices in either direction. A zero is a price.
  const comparePrice = direction => (a, b) => {
    const x = a.dataset.price, y = b.dataset.price;
    if (x === "" || y === "") return Number(x === "") - Number(y === "");
    return direction * (Number(x) - Number(y));
  };
  const sortOptions = [
    {
      key: "recommended",
      label: lang === "zh" ? "推荐排列" : "Recommended",
      compare: (a, b) => Number(a.dataset.recommendation) - Number(b.dataset.recommendation),
    },
    {
      key: "price-asc",
      label: lang === "zh" ? "价格低到高" : "Price: Low to High",
      compare: comparePrice(1),
    },
    {
      key: "price-desc",
      label: lang === "zh" ? "价格高到低" : "Price: High to Low",
      compare: comparePrice(-1),
    },
  ];

  const activeFilters = { category: new Set(), type: new Set() };
  let activeView = "grid";
  const categoryLinks = Array.from(document.querySelectorAll("a[data-product-category]"));
  if (categoryLinks.length) {
    try {
      if (sessionStorage.getItem("luxCatalogueView") === "list") activeView = "list";
    } catch { /* Optional preference. */ }
  }
  let activeSortKey = "recommended";
  let searchTerm = "";
  let matchingItems = items;
  let pagination;
  const showPage = (page, size) => {
    const start = (page - 1) * size;
    const visible = new Set(matchingItems.slice(start, start + size));
    for (const item of items) {
      const hidden = !visible.has(item);
      if (item.hidden !== hidden) item.hidden = hidden;
    }
  };
  // Keep the server-rendered category links. A native dialog
  // handles focus, the Escape key and inert content behind the drawer.
  const drawer = document.createElement("dialog");
  const filterTitle = filterPanel?.querySelector("header strong");
  const mobileFilters = matchMedia("(max-width: 1023px)");
  const setFiltersOpen = open => {
    if (!filterPanel || !filterToggle) return;
    if (!drawer.showModal) filterPanel.hidden = !open;
    else if (open) {
      drawer.inert = false;
      drawer.showModal();
      filterPanel.scrollTop = 0;
      (filterTitle || drawer).focus({ preventScroll: true });
      const current = drawer.querySelector("a[data-product-category][aria-current]");
      const options = current?.closest(".lux-filter-options");
      if (options && options.scrollHeight > options.clientHeight) {
        options.scrollTop = current.offsetTop - (options.clientHeight - current.offsetHeight) / 2;
      }
    } else if (drawer.open) drawer.close();
    filterToggle.setAttribute("aria-expanded", String(open));
  };
  filterToggle?.addEventListener("click", () => setFiltersOpen(drawer.showModal ? !drawer.open : filterPanel?.hidden));
  if (filterPanel && filterToggle && drawer.showModal) {
    drawer.id = "lux-catalogue-filters";
    const title = categoryLinks.length ? (lang === "zh" ? "按产品分类筛选" : "Filter by category")
      : filterPanel.getAttribute("aria-label") || filterToggle.textContent.trim();
    drawer.setAttribute("aria-label", title);
    filterToggle.setAttribute("aria-controls", drawer.id);
    filterToggle.setAttribute("aria-haspopup", "dialog");
    filterToggle.setAttribute("aria-expanded", "false");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "lux-filter-close";
    close.setAttribute("aria-label", lang === "zh" ? "关闭筛选" : "Close filters");
    close.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 4l16 16M20 4 4 20"/></svg>';
    filterPanel.before(drawer);
    drawer.append(filterPanel);
    filterPanel.hidden = false;
    if (filterTitle) {
      filterTitle.textContent = title;
      filterTitle.tabIndex = -1;
      filterTitle.autofocus = true;
    }
    filterPanel.querySelector("header")?.append(close);
    const counter = count?.closest(".lux-product-count");
    if (counter) controls.firstElementChild.prepend(counter);
    const sections = filterPanel.querySelectorAll(":scope > section");
    // Keep all filter groups in one scroll area between the fixed controls.
    const options = document.createElement("div");
    options.className = "lux-filter-options";
    filterPanel.append(options);
    for (const section of sections) {
      options.append(section);
      const heading = section.querySelector("h3");
      if (!heading) continue;
      if (sections.length === 1) {
        section.setAttribute("aria-label", heading.textContent.trim());
        heading.hidden = true;
        continue;
      }
      const group = document.createElement("details");
      const summary = document.createElement("summary");
      summary.append(heading);
      group.append(summary, ...section.children);
      section.append(group);
      group.open = !mobileFilters.matches;
      mobileFilters.addEventListener("change", () => { group.open = !mobileFilters.matches; });
    }
    const apply = document.createElement("button");
    apply.type = "button";
    apply.className = "lux-filter-apply";
    apply.textContent = lang === "zh" ? "完成" : "Done";
    apply.addEventListener("click", () => setFiltersOpen(false));
    const actions = document.createElement("div");
    actions.className = "lux-filter-actions";
    if (clearAll) {
      if (categoryLinks.length) clearAll.textContent = lang === "zh" ? "显示全部" : "Show all";
      actions.append(clearAll);
    }
    actions.append(apply);
    filterPanel.append(actions);
    close.addEventListener("click", () => setFiltersOpen(false));
    drawer.addEventListener("click", event => {
      if (event.target === drawer) setFiltersOpen(false);
    });
    drawer.addEventListener("close", () => {
      if (drawer.open) return;
      // The closing transition must never keep focusable controls alive.
      drawer.inert = true;
      filterToggle.setAttribute("aria-expanded", "false");
      filterToggle.focus({preventScroll: true});
    });
  }

  const setPressed = (buttons, activeButton, activeClasses, inactiveClasses) => {
    buttons.forEach((button) => {
      const isActive = button === activeButton;
      button.setAttribute("aria-pressed", String(isActive));
      button.classList.toggle("hover:text-primary", !isActive);
      activeClasses.forEach((className) => button.classList.toggle(className, isActive));
      inactiveClasses.forEach((className) => button.classList.toggle(className, !isActive));
    });
  };

  const applyFilter = () => {
    matchingItems = Array.from(grid.children).filter((item) => {
      const matchesSpecies = !activeFilters.category.size || item.dataset.species.split(" ").some((category) => activeFilters.category.has(category));
      const matchesType = !activeFilters.type.size || activeFilters.type.has(item.dataset.productType);
      const matchesSearch = !searchTerm || `${item.dataset.brand} ${item.textContent}`.toLocaleLowerCase(lang === "zh" ? "zh-CN" : "en").includes(searchTerm);
      const matchesFilter = matchesSpecies && matchesType && matchesSearch;
      return matchesFilter;
    });
    const visibleCount = matchingItems.length;
    pagination?.reset();

    if (count) {
      count.textContent = String(visibleCount);
      const suffix = count.nextSibling;
      if (suffix?.nodeType === 3 && /^ products?$/.test(suffix.textContent)) {
        suffix.textContent = visibleCount === 1 ? " product" : " products";
      }
    }
    grid.dataset.visibleCount = String(visibleCount);
    empty.hidden = visibleCount !== 0;
  };

  // Commit the new layout immediately. Only animate visible content, keeping
  // the toolbar, live product hit targets and scroll anchors in their final positions.
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const revealProducts = page => {
    if (reducedMotion.matches || !grid.animate) return;
    const enter = (node, frames, duration) => {
      if (!node) return;
      const box = node.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= innerHeight) return;
      const id = "lux-catalogue-change";
      // Reusing the same card on rapid list/grid switches should not flash it again.
      if (node.getAnimations().some(effect => effect.id === id)) return;
      node.animate(frames, { id, duration, easing: "cubic-bezier(.22,.61,.36,1)" });
    };
    if (page) {
      enter(page.cover, { opacity: [.52, 1] }, 380);
      enter(page.lead, { opacity: [.4, 1], translate: ["0 5px", "0 0"] }, 320);
      enter(count?.closest(".lux-product-count"), { opacity: [.48, 1] }, 280);
    }
    for (const card of grid.querySelectorAll("[data-caviar-item]:not([hidden])")) {
      enter(card, { opacity: [.44, 1] }, 320);
      enter(card.querySelector("img"), { scale: [.976, 1] }, 380);
    }
  };

  const applyView = () => {
    grid.classList.toggle("is-list", activeView === "list");
    const activeButton = viewButtons.find((button) => button.dataset.caviarView === activeView);
    setPressed(viewButtons, activeButton, activeIconClasses, inactiveIconClasses);
  };

  const applySort = () => {
    const option = sortOptions.find((item) => item.key === activeSortKey) || sortOptions[0];
    if (sortButton) {
      sortButton.dataset.caviarSort = option.key;
      sortButton.setAttribute("aria-expanded", "false");
      sortButton.setAttribute("aria-label", `${lang === "zh" ? "排序方式" : "Sort by"}: ${option.label}`);
    }
    if (sortLabel) {
      sortLabel.textContent = option.label;
    }
    sortItems.forEach((item) => {
      const selected = item.dataset.caviarSortOption === option.key;
      item.setAttribute("aria-selected", String(selected));
      item.classList.toggle("is-selected", selected);
      item.querySelector(".lux-sort-selected-icon")?.remove();
      if (selected) item.insertAdjacentHTML("beforeend", '<svg class="lux-lucide lux-sort-selected-icon" viewBox="0 0 24 24" aria-hidden="true" translate="no"><path d="M20 6 9 17l-5-5"/></svg>');
    });

    // The grid starts in recommendation order. Keep cards already in place
    // attached so their images and observers do not have to initialise again.
    let next = grid.firstElementChild;
    for (const item of items.slice().sort(option.compare)) {
      if (item === next) next = next.nextElementSibling;
      else grid.insertBefore(item, next);
    }
    applyFilter();
  };

  const setSortOpen = (open) => {
    if (!sortButton || !sortMenu) return;
    sortButton.setAttribute("aria-expanded", String(open));
    sortMenu.hidden = !open;
  };

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.dataset.caviarFilter || "all";
      const group = button.dataset.caviarFilterGroup === "type" ? "type" : "category";
      const selected = activeFilters[group];
      if (filter === "all") selected.clear();
      else if (group === "category") { selected.clear(); selected.add(filter); }
      else if (selected.has(filter)) selected.delete(filter);
      else selected.add(filter);
      filterButtons.forEach((item) => {
        const itemGroup = item.dataset.caviarFilterGroup === "type" ? "type" : "category";
        if (itemGroup !== group) return;
        const itemFilter = item.dataset.caviarFilter || "all";
        const isActive = itemFilter === "all" ? !selected.size : selected.has(itemFilter);
        item.setAttribute("aria-pressed", String(isActive));
        activeButtonClasses.forEach((className) => item.classList.toggle(className, isActive));
        inactiveButtonClasses.forEach((className) => item.classList.toggle(className, !isActive));
      });
      applyFilter();
      if (mobileFilters.matches) setFiltersOpen(false);
    });
  });

  search?.addEventListener("input", () => {
    searchTerm = search.value.trim().toLocaleLowerCase(lang === "zh" ? "zh-CN" : "en");
    searchClear?.classList.toggle("is-visible", Boolean(search.value));
    applyFilter();
  });
  searchClear?.addEventListener("click", () => {
    if (!search) return;
    search.value = "";
    searchTerm = "";
    searchClear.classList.remove("is-visible");
    search.focus({ preventScroll: true });
    applyFilter();
  });
  clearAll?.addEventListener("click", () => {
    const all = document.querySelector('a[data-product-category="all"]');
    if (all && (all.pathname !== location.pathname || location.search)) {
      all.click();
      return;
    }
    activeFilters.category.clear();
    activeFilters.type.clear();
    searchTerm = "";
    if (search) search.value = "";
    searchClear?.classList.remove("is-visible");
    filterButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.caviarFilter === "all")));
    applyFilter();
    if (all) setFiltersOpen(false);
  });

  viewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const next = button.dataset.caviarView || "grid";
      if (next === activeView) return;
      activeView = next;
      try { sessionStorage.setItem("luxCatalogueView", activeView); } catch { /* Optional. */ }
      applyView();
      revealProducts();
    });
  });

  if (sortButton) {
    sortButton.addEventListener("click", () => {
      setSortOpen(sortMenu?.hidden ?? true);
    });
  }

  sortItems.forEach((item) => {
    item.addEventListener("click", () => {
      activeSortKey = item.dataset.caviarSortOption || "recommended";
      applySort();
      setSortOpen(false);
    });
  });

  document.addEventListener("click", (event) => {
    if (!controls.contains(event.target)) setSortOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setSortOpen(false);
  });

  const params = new URLSearchParams(location.search);
  const brand = params.get("brand")?.trim();
  if (brand && search) {
    search.value = brand;
    search.dispatchEvent(new Event("input"));
  }
  const legacyCategory = params.get("category");
  if (legacyCategory && legacyCategory !== "all" && categoryLinks.some(link => link.dataset.productCategory === legacyCategory)) {
    activeFilters.category.add(legacyCategory);
    categoryLinks.forEach(link => {
      if (link.dataset.productCategory === legacyCategory) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }
  const requestedCategories = params.getAll("category")
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
  const requestedCategory = requestedCategories.map((category) => filterButtons.find((button) => button.dataset.caviarFilterGroup === "category" && button.dataset.caviarFilter === category)).find(Boolean);
  requestedCategory?.click();
  // Resolve URL filters and ordering before the pager draws its first page.
  applyView();
  applySort();
  pagination = luxCreatePagination(pageNav, { total: () => matchingItems.length, scrollTarget: grid, onChange: showPage });
  categoryLinks.forEach(link => link.addEventListener("click", () => {
    if (drawer.open) setFiltersOpen(false);
  }));
  luxCatalogueNavigation(controls, pageNav, categoryLinks, lang, page => {
    activeFilters.category.clear();
    renderLuxProductCatalog();
    items = Array.from(grid.children);
    searchTerm = new URLSearchParams(location.search).get("brand")?.trim().toLowerCase() || "";
    if (search) search.value = searchTerm;
    searchClear?.classList.toggle("is-visible", Boolean(searchTerm));
    applySort();
    revealProducts(page);
  });
}

renderLuxProductCatalog();
syncLuxProductBindings();
initLuxCaviarControls();
