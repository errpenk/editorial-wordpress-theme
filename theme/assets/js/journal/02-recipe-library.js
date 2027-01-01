function renderLuxRecipeLibrary({recipeLibraryMount, articles, lang, nativeHref, escapeHtml}) {
  if (!recipeLibraryMount) return;
  const copy = lang === "zh"
    ? { region: "参考地区", ingredient: "核心原料", allRegions: "全部地区", allIngredients: "全部原料", clear: "清空筛选", count: "份食谱", read: "阅读详情", empty: "没有符合当前条件的食谱" }
    : { region: "Reference region", ingredient: "Core ingredient", allRegions: "All regions", allIngredients: "All ingredients", clear: "Clear filters", count: "recipes", read: "View Details", empty: "No recipes match these filters" };
  const {ingredients: ingredientNames = {}, regions: regionNames = {}} = window.LUXUREAT_SHARED?.recipeFilters || {};
  const available = (ids, names) => Array.isArray(ids)
    ? ids.filter(key => Object.hasOwn(names, key) && names[key])
    : [];
  const recipes = Object.entries(articles)
    .filter(([, article]) => article.type === "recipe" && article.lang === lang && article.recipe && nativeHref(article.url))
    .map(([id, article]) => ({
      id, article,
      regions: available(article.recipe.regionIds, regionNames),
      ingredients: available(article.recipe.ingredientIds, ingredientNames),
    }));
  const options = (names, field) => Object.keys(names)
    .filter(key => recipes.some(recipe => recipe[field].includes(key)))
    .map(key => `<option value="${escapeHtml(key)}">${escapeHtml(names[key])}</option>`).join("");
  recipeLibraryMount.innerHTML = `
    <div class="lux-recipe-library-controls">
      <label><span>${copy.region}</span><select data-recipe-region><option value="">${copy.allRegions}</option>${options(regionNames, "regions")}</select></label>
      <label><span>${copy.ingredient}</span><select data-recipe-ingredient><option value="">${copy.allIngredients}</option>${options(ingredientNames, "ingredients")}</select></label>
      <button type="button" data-recipe-clear>${copy.clear}</button>
      <p aria-live="polite" data-recipe-count></p>
    </div>
    <div class="lux-recipe-library-grid" data-recipe-grid></div>
    <p class="lux-recipe-library-empty" data-recipe-empty hidden>${copy.empty}</p>`;
  const regionSelect = recipeLibraryMount.querySelector("[data-recipe-region]");
  const ingredientSelect = recipeLibraryMount.querySelector("[data-recipe-ingredient]");
  const grid = recipeLibraryMount.querySelector("[data-recipe-grid]");
  const count = recipeLibraryMount.querySelector("[data-recipe-count]");
  const empty = recipeLibraryMount.querySelector("[data-recipe-empty]");
  const update = () => {
    const filtered = recipes.filter(({ regions, ingredients }) => (!regionSelect.value || regions.includes(regionSelect.value)) && (!ingredientSelect.value || ingredients.includes(ingredientSelect.value)));
    grid.innerHTML = filtered.map(({ id, article, ingredients }) => {
      const href = nativeHref(article.url);
      if (!href) return "";
      return `
      <a href="${escapeHtml(href)}" class="lux-recipe-library-card" data-reader-open="${escapeHtml(id)}">
        <span class="lux-recipe-library-media"><img loading="lazy" decoding="async" src="${escapeHtml(article.image)}" alt="${escapeHtml(article.imageAlt ?? article.title)}"><span class="lux-reader-cta">${copy.read}</span></span>
        <span class="lux-recipe-library-copy"><small>${escapeHtml(article.recipe.region || article.eyebrow)}</small><strong>${escapeHtml(article.title)}</strong><span>${escapeHtml(article.recipe.time)} · ${escapeHtml(article.recipe.difficulty)}</span><span class="lux-recipe-library-tags">${ingredients.map((key) => `<i>${escapeHtml(ingredientNames[key])}</i>`).join("")}</span></span>
      </a>`;
    }).join("");
    count.textContent = `${filtered.length} ${copy.count}`;
    empty.hidden = filtered.length > 0;
  };
  if (window.luxReadingList) {
    regionSelect.value = window.luxReadingList.region || "";
    ingredientSelect.value = window.luxReadingList.ingredient || "";
  }
  regionSelect.addEventListener("change", update);
  ingredientSelect.addEventListener("change", update);
  recipeLibraryMount.querySelector("[data-recipe-clear]").addEventListener("click", () => { regionSelect.value = ""; ingredientSelect.value = ""; update(); regionSelect.focus(); });
  update();
}
