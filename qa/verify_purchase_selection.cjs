const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("theme/assets/js/purchase-guide.js", "utf8");
assert.doesNotMatch(source, /_blank|window\.open\(/);
assert.match(source, /<details open>\s*<summary id="caviar-title"/, "The team introduction starts expanded.");
const logic = source.slice(source.indexOf("  const positions ="), source.indexOf("  function inquiry("));

// Model two pages that share a tab but have different product ordering.
const storage = new Map();
function page(groups, cooperation = true) {
  const radios = {use: [], repeat: [], flavors: []};
  for (const id of Object.keys(radios)) {
    radios[id] = Array.from({length: 4}, (_, i) => ({value: String(i), checked: false}));
  }
  const buy = {dataset: {}};
  const context = {
    buy,
    guide: {groups: groups.map(items => ({items: items.map(slug => ({slug}))})), cooperation},
    sessionStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    },
    find(selector) {
      const options = radios[selector.match(/^#(\w+)/)[1]];
      if (selector.endsWith(":checked")) return options.find(item => item.checked);
      if (selector.includes("input")) return options[Number(selector.match(/value="(\d+)"/)[1])];
      return {querySelectorAll: () => options};
    },
    changeView(view) { buy.dataset.step = view; }
  };
  vm.runInNewContext(logic + "\nthis.api = {rememberSelection, restoreSelection, selected, positions};", context);
  return {...context.api, radios, buy, context};
}

const first = page([["one"], ["two", "three"]]);
first.buy.dataset.step = "personal";
first.radios.flavors[1].checked = first.radios.use[2].checked = first.radios.repeat[0].checked = true;
first.positions[1] = 1;
first.rememberSelection();
const second = page([["three", "two"], ["one"]]);
second.restoreSelection();
assert.equal(second.buy.dataset.step, "personal");
assert.equal(second.selected("flavors"), "0");
assert.equal(second.positions[0], 0);
assert.equal(second.selected("use"), "2");
assert.equal(second.selected("repeat"), "0");
const removed = page([["one"]]);
removed.restoreSelection();
assert.equal(removed.buy.dataset.step, "personal");
second.buy.dataset.step = "bulk";
second.radios.repeat[0].checked = false;
second.radios.repeat[3].checked = true;
second.rememberSelection();
first.restoreSelection();
assert.equal(first.buy.dataset.step, "bulk");
assert.equal(first.selected("repeat"), "3");
const noQuote = page([["one"]], false);
noQuote.restoreSelection();
assert.equal(noQuote.buy.dataset.step, "personal");
delete first.context.sessionStorage;
first.rememberSelection();
first.restoreSelection();
assert.equal(first.buy.dataset.step, "bulk");
assert.equal(first.selected("repeat"), "3");
console.log("PASS same-tab purchase choices, reordered products, unavailable destinations and disabled storage.");

// Exercise the actual guide controls through the receiving form without
// sending anything or depending on any published product or account.
const controls = source.slice(source.indexOf("  function inquiry("), source.indexOf('  buy.addEventListener("change"'));
const brand = fs.readFileSync("theme/assets/js/brand.js", "utf8");
const prefill = brand.slice(brand.indexOf('  if (field("product_industry")) {'), brand.indexOf("  const shake ="));
for (const en of [true, false]) {
  const elements = {};
  const find = id => elements[id] ||= {dataset: {}};
  const choice = {flavors: 0};
  const items = ["Alpha", "Beta & Co"].map(title => ({title, brand: "Sample", slug: title, url: "/item/" + title}));
  const guide = {contact: "/contact/", cooperation: "/trade/", groups: [{label:"Soft", items}]};
  const ctx = {guide, en, find, positions: [0], selected: key => choice[key], use: ["Store"], cadence: ["Monthly"]};
  vm.runInNewContext(controls, ctx);
  ctx.updateProduct();
  assert.equal(find("#product-name").textContent, "Alpha");
  ctx.updateProduct(-1);
  assert.equal(find("#product-name").textContent, "Beta & Co");
  choice.use = choice.repeat = 0;
  ctx.updateQuote();
  for (const [selector, expected] of [["#quote", "Beta & Co · Sample · Store · Monthly"], ["#ask", "Beta & Co · Sample · Soft"]]) {
    const location = new URL(find(selector).href, "https://example.test/");
    const input = {};
    let scrolled = false;
    vm.runInNewContext(prefill, {location, URLSearchParams, isQuoteForm: selector === "#quote", field: () => input,
      form: {scrollIntoView: () => {scrolled = true;}}});
    assert.equal(input.value, expected);
    assert.equal(scrolled, true);
  }
  ctx.updateProduct(1);
  assert.equal(find("#product-name").textContent, "Alpha");
  delete guide.cooperation;
  delete guide.contact;
  ctx.updateProduct();
  assert(find("#ask").hidden && find("#quote").hidden);
}
console.log("PASS selected product, purchasing details and direct form handoff.");

const warming = source.slice(source.indexOf("  function prepareMarks()"), source.indexOf("  function choices("))
  + source.slice(source.indexOf('  const photo = find(".visual img")'), source.indexOf("  let returnToTrigger"));
for (const mode of ["phone", "early tap", "desktop", "dismissed", "save data", "deep link"]) {
  const logo = {}, partner = {}, photo = {}, listeners = {}, waiting = [];
  const requests = [];
  for (const node of [logo, partner, photo]) {
    node.hasAttribute = key => Object.hasOwn(node, "_" + key);
    Object.defineProperty(node,"src",{set(value) {this._src=value; requests.push(value);}});
  }
  let welcome = true;
  vm.runInNewContext(warming, {
    guide:{logo:{src:"a"}, partner:{src:"b"}, photo:{src:"c"}}, en:true,
    document:{querySelector: () => welcome},
    navigator:{connection:{saveData:mode==="save data"}}, location:{hash:mode==="deep link" ? "#reader" : ""},
    window:mode==="desktop" ? {} : {luxAfterProductHero: fn => waiting.push(fn)},
    root:{querySelectorAll: selector => [selector===".lux" ? logo : partner]},
    find: () => photo,
    trigger:{addEventListener: (key, fn) => {listeners[key]=fn;}}
  });
  assert.deepEqual(requests, [], "A closed order drawer must not compete with page images.");
  if (mode==="early tap") {
    listeners.pointerdown();
    assert.deepEqual(requests, ["a","b","c"]);
  }
  if (mode==="dismissed") welcome=false;
  waiting.forEach(fn => fn());
  assert.deepEqual(requests, mode==="early tap" ? ["a","b","c"] : []);
  listeners.focus();
  assert.deepEqual(requests, ["a","b","c"]);
}
console.log("PASS hidden guide photo, logos, early input, desktop, deep links, and data saver.");
