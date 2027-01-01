// WordPress supplies the layout bounds, angle, optional studio white point
// and side measurements. Keep the original media and full silhouette.
(() => {
  const frames = window.LUXUREAT_COVER_FRAMES;
  if (!frames || !Object.keys(frames).length || !CSS.supports("width: 1cqw")) return;
  // Fullscreen and the quick view keep their own layout and controls.
  const preview = ".lux-product-image-lightbox > img, .lux-product-stage > .lux-product-image > img[data-product-main-image], .lux-product-thumb > img";
  const selector = [
    preview,
    "[data-caviar-item] > [data-product-open] > img:first-child",
    ".lux-catalogue-picks [data-catalogue-pick] > img",
    ".lux-catalogue-picks [data-catalogue-pick] > .lux-pick-photo > img",
    ".lux-product-frames > .lux-product-image:first-child img[data-product-main-image]",
    ".lux-product-recent-media img", ".lux-compare-product-image img",
    ".lux-search-result.has-image figure img"
  ].join(",");

  // Each row gives the height and the two horizontal offsets in percent
  // of the photo. Never interpolate markup or URLs from product records.
  const profiles = new WeakMap();
  for (const [path, rows] of Object.entries(window.LUXUREAT_COVER_SIDES || {})) {
    if (!Array.isArray(frames[path]) || !Array.isArray(rows) || rows.length < 2 || rows.length > 96) continue;
    if (rows.every((row, i) => Array.isArray(row) && row.length === 3 && row.every(Number.isFinite) &&
        row[0] >= 0 && row[0] <= 100 && (!i || row[0] > rows[i-1][0]) &&
        Math.max(Math.abs(row[1]), Math.abs(row[2])) <= (i && i < rows.length - 1 ? 4 : 0))) {
      profiles.set(frames[path], rows);
    }
  }

  // Use one resolution-independent filter per displayed attachment. Only
  // the sides move. The neutral middle keeps print and logos in place.
  const filters = new Map();
  function sideFilter(frame) {
    const rows = profiles.get(frame);
    if (!rows) return "";
    if (filters.has(frame)) return filters.get(frame);
    const [, , l, , r] = frame;
    const span = r - l;
    // Displacement is integer-sampled on some engines. Average two
    // nearby samples on the edges, leaving the vertical channel neutral.
    const sample = .065 / (window.devicePixelRatio || 1);
    const amplitude = Math.max(...rows.map(([,a,b]) => Math.max(Math.abs(a), Math.abs(b))));
    if (!amplitude) return "";
    const range = 2 * (amplitude + sample);
    const stops = index => rows.map(row => {
      const delta = row[index];
      const color = bias => delta === 0 ? 128 : Math.round(255 * (.5 - (delta+bias) / range));
      return '<stop offset="'+row[0]+'%" stop-color="rgb('+color(-sample)+',128,'+color(sample)+')"/>';
    }).join("");
    const middle = (l+r)/2;
    const map = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="1024" viewBox="0 0 100 100" preserveAspectRatio="none">
      <linearGradient id="l" x2="0%" y2="100%">${stops(1)}</linearGradient>
      <linearGradient id="r" x2="0%" y2="100%">${stops(2)}</linearGradient>
      <linearGradient id="fade">
        <stop offset="${l+span*.07}%" stop-color="#808080" stop-opacity="0"/>
        <stop offset="${l+span*.30}%" stop-color="#808080"/>
        <stop offset="${r-span*.30}%" stop-color="#808080"/>
        <stop offset="${r-span*.07}%" stop-color="#808080" stop-opacity="0"/>
      </linearGradient>
      <rect width="100" height="100" fill="url(#l)"/>
      <rect x="${middle}" width="100" height="100" fill="url(#r)"/>
      <rect width="100" height="100" fill="url(#fade)"/>
    </svg>`;
    const id = "lux-side-" + filters.size;
    const url = "url(#"+id+")";
    // Keep the studio white point inside the same filter. WebKit can
    // drop the displacement when a second CSS brightness filter follows it.
    const white = frame[9];
    const light = white && white < 255 ? '<feComponentTransfer>' +
      ["R","G","B"].map(ch => '<feFunc'+ch+' type="linear" slope="'+(255/white)+'"/>').join("") +
      '</feComponentTransfer>' : "";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;pointer-events:none";
    svg.innerHTML = `<defs><filter id="${id}" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"
      x="0" y="0" width="100%" height="100%">
      <feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" href="data:image/svg+xml;base64,${btoa(map)}" result="sides"/>
      <feDisplacementMap in="SourceGraphic" in2="sides" scale="${range/100}" xChannelSelector="R" yChannelSelector="G" result="lo"/>
      <feDisplacementMap in="SourceGraphic" in2="sides" scale="${range/100}" xChannelSelector="B" yChannelSelector="G"/>
      <feComposite in2="lo" operator="arithmetic" k2=".5" k3=".5"/>
      ${light}
    </filter></defs>`;
    svg.querySelector("feImage").addEventListener("error", () => svg.remove(), {once:true});
    document.body.append(svg);
    filters.set(frame, url);
    return url;
  }

  function frameFor(image) {
    // Use the selected rendition after decode. While a new request is pending,
    // currentSrc may still point to the previous photo on a reused element.
    const loaded = image.complete && image.currentSrc;
    const url = loaded || image.getAttribute("src");
    const source = url && !url.startsWith("data:") ? url : image.dataset.src;
    if (!source) return;
    let path;
    try {
      path = decodeURIComponent(new URL(source, document.baseURI).pathname).split(/[?#]/)[0];
    } catch { return; }
    // A CDN fetch URL may contain a second, escaped URL. Keep the date folders
    // so unrelated attachments with the same basename never share a frame.
    const start = path.lastIndexOf("/wp-content/uploads/");
    if (start < 0) return;
    path = path.slice(start);
    const frame = frames[path] ?? frames[path.replace(/-\d+x\d+(?=\.[a-z]+$)/i, "")];
    if (!Array.isArray(frame) || ![9,10].includes(frame.length) || !frame.every(Number.isFinite)) return;
    if (frame.length === 10 && (!Number.isInteger(frame[9]) || frame[9] < 240 || frame[9] > 255)) return;
    const [w,h,l,t,r,b,mw,mh,angle] = frame;
    if (w <= 0 || h <= 0 || l < 0 || t < 0 || r > 100 || b > 100 || l >= r || t >= b ||
        mw <= 0 || mh <= 0 || Math.abs(angle) > 360) return;
    if (loaded === source && image.naturalHeight && Math.abs(image.naturalWidth / image.naturalHeight / (w/h) - 1) > .035) return;
    return frame;
  }

  const applied = new WeakMap();
  function release(box) {
    if (box.querySelector(":scope > img.lux-subject")) return;
    box.classList.remove("lux-still");
    if (box.matches(".lux-pick-photo")) box.replaceWith(...box.childNodes);
  }

  function place(image) {
    const old = applied.get(image);
    const frame = image.isConnected && image.matches(selector) && frameFor(image);
    let box = image.parentElement;
    const simple = frame && image.matches(preview);
    if (old && old.frame === frame && old.box === box && old.simple === simple) return;
    if (old && box !== old.box) release(old.box);
    const style = image.style;
    if (!frame || simple) {
      if (!old && !simple && !image.classList.contains("lux-subject")) return;
      applied.delete(image);
      if (image.classList.contains("lux-subject")) {
        image.classList.remove("lux-subject");
        for (const key of ["width", "aspect", "center", "origin", "turn", "blend", "filter"]) style.removeProperty("--frame-" + key);
        if (box === old?.box || box?.matches(".lux-still")) release(box);
      }
    }
    if (old?.simple) {
      image.classList.remove("lux-leveled");
      image.classList.remove("lux-sided");
      style.removeProperty("--frame-turn");
      style.removeProperty("--frame-fit");
      style.removeProperty("--frame-filter");
      style.removeProperty("--frame-ratio");
    }
    if (!frame) return;
    const [w,h,l,t,r,b,mw,mh,angle,white] = frame;
    // Keep near-vertical products at their original size. The diagonal
    // compositions have a separate height cap (see luxureat_product_image_sizes).
    const diagonal = Math.abs(angle) > 3;
    const sides = diagonal ? "" : sideFilter(frame);
    if (simple) {
      if ((!angle && !sides) || diagonal) return;
      if (sides) {
        image.classList.add("lux-sided");
        style.setProperty("--frame-ratio", String(w/h));
        style.setProperty("--frame-filter", sides);
      }
      const radians = Math.abs(angle) * Math.PI / 180;
      const fit = 1 / (Math.cos(radians) + Math.max(w/h,h/w) * Math.sin(radians));
      style.setProperty("--frame-turn", angle + "deg");
      style.setProperty("--frame-fit", String(fit));
      image.classList.add("lux-leveled");
      applied.set(image, {box, frame, simple});
      return;
    }
    // Category links also contain a label and sometimes several photographs.
    if (box.matches("[data-catalogue-pick]")) {
      box = document.createElement("span");
      box.className = "lux-pick-photo";
      image.before(box);
      box.append(image);
    }
    const width = (mw * 100 / (r-l)).toFixed(3);
    const height = diagonal ? 96 : (mh * (w/h) * 100 / (b-t)).toFixed(3);
    style.setProperty("--frame-width","min("+width+"cqw,"+height+"cqh)");
    style.setProperty("--frame-aspect", w + "/" + h);
    style.setProperty("--frame-center", -(l+r)/2+"% "+-(t+b)/2+"%");
    style.setProperty("--frame-origin", (l+r)/2+"% "+(t+b)/2+"%");
    style.setProperty("--frame-turn", angle + "deg");
    if (white) style.setProperty("--frame-blend", "multiply");
    else style.removeProperty("--frame-blend");
    const filter = sides || (white && "brightness(" + (255 / white) + ")");
    if (filter) style.setProperty("--frame-filter", filter);
    else style.removeProperty("--frame-filter");
    box.classList.add("lux-still");
    image.classList.add("lux-subject");
    applied.set(image, {box, frame, simple});
  }
  const styles = document.createElement("style");
  styles.textContent = `
    @layer lux-reading {
      html body .lux-still {
        display:block !important; position:relative !important; container-type:size;
        background:#ebebed !important; overflow:clip; isolation:isolate;
      }
      /* The stretched list row needs a definite query height in Chromium. */
      html body #product-catalogue .is-list .lux-still { display:grid !important; }
      html body .lux-pick-photo { width:min(30vw,144px); aspect-ratio:1; }
      html body .lux-still img.lux-subject {
        position:absolute !important; inset:50% auto auto 50% !important;
        margin:0 !important; padding:0 !important; border:0 !important;
        width:var(--frame-width) !important; height:auto !important;
        aspect-ratio:var(--frame-aspect) !important;
        max-width:none !important; max-height:none !important;
        min-width:0 !important; min-height:0 !important;
        object-fit:fill !important; mix-blend-mode:var(--frame-blend,normal) !important;
        filter:var(--frame-filter,none);
        background:transparent !important; box-shadow:none !important;
        transform:none !important; translate:var(--frame-center) !important;
        rotate:var(--frame-turn,0deg) !important;
        transform-origin:var(--frame-origin) !important; scale:1 !important; transition:scale .35s ease !important;
      }
      html body img.lux-leveled {
        object-fit:contain !important; transform-origin:center !important;
        rotate:var(--frame-turn) !important; scale:var(--frame-fit) !important;
        filter:var(--frame-filter,none);
      }
      /* Align the filter to the photo instead of its letterboxed viewport. */
      html body :is(.lux-product-image-lightbox.is-gallery,.lux-product-stage > .lux-product-image,.lux-product-thumb):has(> img.lux-sided) {
        container-type:size;
        & > img.lux-sided {
          width:min(100cqw,calc(100cqh * var(--frame-ratio))) !important;
          height:auto !important;
          max-height:100% !important;
          margin:auto !important;
          position:absolute !important;
          inset:0 !important;
        }
      }
      html body .lux-product-thumb:has(> img.lux-sided) { position:relative; }
      @media(hover:hover) and (prefers-reduced-motion:no-preference) {
        :is([data-caviar-item],.lux-search-result,.lux-product-recent-card):hover .lux-still img.lux-subject { scale:1.04 !important; }
      }
    }`;
  document.head.append(styles);
  document.querySelectorAll(selector).forEach(place);
  document.addEventListener("load", ({target}) => {
    if (target instanceof HTMLImageElement) place(target);
  }, true);

  // Cached images may be inserted after load. Scan only affected nodes and
  // source attributes, never the full page on a search or category change.
  new MutationObserver(records => {
    const pending = new Set();
    for (const {target, type, addedNodes, removedNodes} of records) {
      if (type === "attributes") {
        if (target instanceof HTMLImageElement) pending.add(target);
        continue;
      }
      for (const node of removedNodes) {
        if (applied.has(node)) pending.add(node);
      }
      for (const node of addedNodes) {
        if (node instanceof HTMLImageElement) pending.add(node);
        else if (node.childElementCount) node.querySelectorAll("img").forEach(image => pending.add(image));
      }
      if (target.matches(".lux-product-frames,[data-caviar-item] > [data-product-open]")) {
        target.querySelectorAll("img").forEach(image => pending.add(image));
      }
    }
    pending.forEach(place);
  }).observe(document.body, {subtree:true, childList:true, attributeFilter:["src","srcset","data-src"]});
})();
