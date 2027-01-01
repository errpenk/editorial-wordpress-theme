// Keep short Chinese words together without inserting spaces or changing text.
function luxChineseWords(text) {
  const fragment = document.createDocumentFragment();
  const words = Array.from(new Intl.Segmenter("zh", {granularity: "word"}).segment(text), part => part.segment);
  for (let i = 0; i < words.length; i++) {
    let segment = words[i];
    // Dictionaries sometimes split both halves of a two-character noun.
    if (/^[和与]$/.test(segment) && [words[i+1], words[i+2]].every(word => /^\p{Script=Han}$/u.test(word))) {
      segment += words[++i] + words[++i];
    }
    if (/^\p{Script=Han}{2,4}$/u.test(segment)) {
      const phrase = document.createElement("span");
      phrase.className = "lux-heading-word";
      phrase.textContent = segment;
      fragment.append(phrase);
    } else fragment.append(segment);
  }
  return fragment;
}
window.luxGroupHeading = heading => {
  if (!heading || heading.childElementCount || !window.Intl?.Segmenter ||
      !document.documentElement.lang.startsWith("zh") || !matchMedia("(max-width: 680px)").matches) return;
  heading.replaceChildren(luxChineseWords(heading.textContent));
};
window.luxGroupHeading(document.getElementById("lux-article-title"));

// Reuse the published links, consent actions and bound newsletter form.
// Details are expanded in the desktop grid and user-toggleable on touch layouts.
function luxArrangeFooter() {
  const footer = document.querySelector(".lux-footer");
  const grid = footer?.querySelector(".lux-footer-grid");
  const nav = grid?.querySelector("nav");
  const brand = grid?.querySelector(".lux-footer-brand");
  const legal = brand?.querySelector(".lux-footer-legal");
  const social = grid?.querySelector(".lux-footer-social");
  const contact = grid?.querySelector('a[href^="mailto:"]')?.parentElement;
  const signup = document.querySelector(".lux-newsletter:not(.lux-home-inline-newsletter)");
  if (!nav || !legal || !social || !contact || !signup || grid.classList.contains("lux-directory")) return;
  footer.id ||= "site-footer";
  const desktop = matchMedia("(min-width: 1024px)");
  const labels = window.LUXUREAT_SHARED?.footer || {};
  const titles = [labels.service, labels.explore, labels.company, labels.legal];
  // Without a complete set of headings leave the original, accessible WP links open.
  if (!titles.every(title => title?.trim())) return;
  const company = document.createElement("nav");
  for (const link of [...nav.children]) {
    const path = new URL(link.href, location.href).pathname;
    if (/\/(?:about-us|our-vision|cooperation|certification|import-export-services|china-market-insights)\/?$/.test(path)) company.append(link);
    if (/\/contact\/?$/.test(path)) contact.prepend(link);
  }
  const story = brand.querySelector(".lux-footer-brand-main");
  const bottom = footer.querySelector(".lux-footer-bottom");
  const logo = story?.querySelector(":scope > img");
  const home = document.querySelector(".lux-header a.lux-brand[href]");
  // Keep the WordPress mark, alt text and responsive sources visible even
  // while either level of the directory is closed.
  if (logo && bottom) {
    const mark = document.createElement(home && logo.alt.trim() ? "a" : "span");
    mark.className = "lux-directory-logo";
    if (mark.tagName === "A") mark.href = home.href;
    mark.append(logo);
    bottom.prepend(mark);
  }
  // Keep the full CMS description available without a long block under the links.
  if (story?.textContent.trim() && labels.profile) {
    const disclosure = document.createElement("details");
    disclosure.className = "lux-directory-profile";
    const title = document.createElement("summary");
    title.textContent = labels.profile;
    story.replaceWith(disclosure);
    disclosure.append(title, story);
    // Group only the visible copy on first expansion. Leave the editor's
    // breaks, inline markup and links in place.
    disclosure.addEventListener("toggle", () => {
      if (!disclosure.open || !window.Intl?.Segmenter || !story.matches(":lang(zh)")) return;
      for (const paragraph of story.querySelectorAll("p")) {
        for (const node of [...paragraph.childNodes]) {
          if (node.nodeType === 3 && node.data.trim()) node.replaceWith(luxChineseWords(node.data));
        }
      }
    }, { once: true });
  }
  const newsletterTitle = signup.querySelector(".lux-newsletter-copy h2");
  if (newsletterTitle && !newsletterTitle.children.length) {
    const parts = newsletterTitle.textContent.split(/[｜|]/);
    const brand = window.LUXUREAT_SHARED?.copy?.brand;
    if (brand && parts.length === 2 && parts[0].trim().toLowerCase().startsWith(brand.toLowerCase()) && parts[1].trim()) {
      newsletterTitle.textContent = parts[1].trim();
    }
  }
  // Split only the separated registry suffix. Preserve links, partner blocks
  // and controls, regardless of the order the support scripts load in.
  const notice = bottom && [...bottom.childNodes].find(n => n.nodeType === 3 && n.textContent.includes("©"));
  if (notice) {
    const [copyright, registry] = notice.textContent.trim().split(/\s+[｜|]\s+(?=[^｜|]+$)/u);
    const legalName = document.createElement("span");
    legalName.className = "lux-directory-copyright";
    const [mark, owner] = copyright.split(/｜(.+)/u);
    legalName.textContent = mark;
    if (owner) {
      const divider = document.createElement("span");
      divider.textContent = "｜";
      const companyName = document.createElement("span");
      companyName.textContent = owner;
      legalName.append(divider, companyName);
    }
    notice.replaceWith(legalName);
    if (registry) {
      const code = document.createElement("span");
      code.className = "lux-directory-registry";
      code.textContent = registry;
      bottom.append(code);
    }
  }
  brand.prepend(company);
  const intro = document.createElement("div");
  intro.className = "lux-directory-intro";
  intro.append(signup);
  const sections = [contact, nav, brand, legal].map((content, i) => {
    const section = document.createElement("details");
    const heading = document.createElement("summary");
    heading.textContent = titles[i];
    section.className = "lux-directory-column";
    heading.addEventListener("click", event => { if (desktop.matches) event.preventDefault(); });
    section.append(heading, content);
    return section;
  });
  const sync = () => {
    // Keep social links in view when the mobile navigation is folded.
    (desktop.matches ? contact : intro).append(social);
    for (const section of sections) {
      if (desktop.matches) section.removeAttribute("name");
      else section.setAttribute("name", "lux-footer-sections");
      section.open = desktop.matches;
      section.firstElementChild.tabIndex = desktop.matches ? -1 : 0;
    }
  };
  grid.classList.add("lux-directory");
  // Keep the black subscription band outside the constrained link columns.
  grid.before(intro);
  grid.replaceChildren(...sections);
  desktop.addEventListener("change", sync);
  sync();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", luxArrangeFooter, { once: true });
else luxArrangeFooter();
