// WordPress supplies the layout bounds, angle and optional studio white
// point. Never substitute image sources or trim the product silhouette.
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
      style.removeProperty("--frame-turn");
      style.removeProperty("--frame-fit");
    }
    if (!frame) return;
    const [w,h,l,t,r,b,mw,mh,angle,white] = frame;
    // Keep near-vertical products at their original size. The diagonal
    // compositions have a separate height cap (see luxureat_product_image_sizes).
    const diagonal = Math.abs(angle) > 3;
    if (simple) {
      if (!angle || diagonal) return;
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
    if (white) {
      style.setProperty("--frame-blend", "multiply");
      style.setProperty("--frame-filter", "brightness(" + (255 / white) + ")");
    } else {
      style.removeProperty("--frame-blend");
      style.removeProperty("--frame-filter");
    }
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
      }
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
