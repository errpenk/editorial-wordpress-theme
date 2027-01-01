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
  const backdrops = new WeakMap();
  for (const [path, rows] of Object.entries(window.LUXUREAT_COVER_SIDES || {})) {
    if (!Array.isArray(frames[path])) continue;
    // A white studio reflection may be transparent inside a metal rim.
    // Restore only the backdrop there, leaving print and outer edges alone.
    const rings = rows?.ellipses;
    if (Array.isArray(rings) && Object.keys(rows).length === 1 && rings.length >= 1 && rings.length <= 2 &&
        rings.every(ring => Array.isArray(ring) && ring.length === 4 && ring.every(Number.isFinite) &&
          ring.slice(2).every((radius, i) => radius > 0 && ring[i] >= radius && ring[i]+radius <= 100))) {
      backdrops.set(frames[path], rings.map(([x,y,rx,ry]) =>
        `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, #fffdf3 94%, #fffef9 98%, #f7efc7 99.7%, transparent 100%)`).join(","));
      continue;
    }
    if (!Array.isArray(rows) || rows.length < 2 || rows.length > 96) continue;
    if (rows.every((row, i) => Array.isArray(row) && row.length === 3 && row.every(Number.isFinite) &&
        row[0] >= 0 && row[0] <= 100 && (!i || row[0] > rows[i-1][0]) &&
        Math.max(Math.abs(row[1]), Math.abs(row[2])) <= (i && i < rows.length - 1 ? 4 : 0))) {
      profiles.set(frames[path], rows);
    }
  }

  // Paint in whole-photo coordinates once. A displacement filter can be
  // restarted at each paint tile, putting a second shoulder mid-bottle.
  // Never read or export photo pixels. This also works for CDN images.
  function project(image, frame, rows, width, height) {
    const source = document.createElement("canvas");
    const surface = document.createElement("canvas");
    source.width = surface.width = width;
    source.height = surface.height = height;
    const input = source.getContext("2d");
    const output = surface.getContext("2d");
    if (!input || !output) return;
    input.imageSmoothingQuality = "high";
    input.drawImage(image, 0, 0, width, height);

    // Keep the label centre untouched. Stretch each side towards a fixed
    // inner edge. Both strips end on integral pixels to avoid hairline gaps.
    const left = frame[2] * width / 100, right = frame[4] * width / 100;
    const inset = (right - left) * .30;
    const a = Math.round(left + inset), b = Math.round(right - inset);
    if (a <= left || b >= right || b <= a) return;
    const first = Math.max(0, Math.floor(rows[0][0] * height / 100));
    const last = Math.min(height, Math.ceil(rows[rows.length-1][0] * height / 100));
    if (first) output.drawImage(source, 0, 0, width, first, 0, 0, width, first);
    if (last < height) output.drawImage(source, 0, last, width, height-last, 0, last, width, height-last);
    output.drawImage(source, a, first, b-a, last-first, a, first, b-a, last-first);
    let next = 1;
    for (let y = first; y < last; y++) {
      const t = (y + .5) * 100 / height;
      while (next < rows.length - 1 && t > rows[next][0]) next++;
      const lo = rows[next-1], hi = rows[next];
      const u = Math.max(0, Math.min(1, (t-lo[0]) / (hi[0]-lo[0])));
      const shiftLeft = (lo[1] + (hi[1]-lo[1]) * u) * width / 100;
      const shiftRight = (lo[2] + (hi[2]-lo[2]) * u) * width / 100;
      const start = shiftLeft * a / (a-left);
      const end = width + shiftRight * (width-b) / (right-b);
      output.drawImage(source, 0, y, a, 1, start, y, a-start, 1);
      output.drawImage(source, b, y, width-b, 1, b, y, end-b, 1);
    }
    source.width = 0;
    return surface;
  }

  function discard(state) {
    if (!state.surface) return;
    state.surface.remove();
    state.surface.width = 0;
    state.surface = null;
  }

  async function paint(image) {
    const state = applied.get(image);
    if (!state?.visible || !image.isConnected) return;
    if (!image.complete || !image.naturalWidth) return discard(state);
    // WebKit can fire load before drawImage can use the decoded frame.
    // A gallery may reuse the same img while decode is pending.
    const src = image.currentSrc;
    if (state.decoded !== src) {
      if (state.pending === src) return;
      discard(state);
      state.pending = src;
      try {
        await image.decode();
      } catch {
        return;
      } finally {
        if (state.pending === src) state.pending = null;
      }
      if (state !== applied.get(image) || !state.visible || !image.isConnected || image.currentSrc !== src) return;
      state.decoded = src;
    }
    const {frame, simple, surface} = state;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const scale = Math.min(1, image.clientWidth * ratio / frame[0], 2560 / Math.max(frame[0],frame[1]));
    const width = Math.round(frame[0] * scale), height = Math.round(frame[1] * scale);
    if (!width || !height) return discard(state);
    if (surface && surface.width === width && surface.height === height && surface.previousElementSibling === image) return;
    discard(state);
    let canvas;
    try {
      canvas = project(image, frame, profiles.get(frame), width, height);
    } catch {
      // The native image remains in place if drawing is unavailable.
      return;
    }
    if (!canvas) return;
    canvas.className = "lux-cover-surface " + (simple ? "lux-leveled lux-sided" : "lux-subject");
    canvas.setAttribute("aria-hidden", "true");
    for (const key of image.style) {
      if (key.startsWith("--frame-")) canvas.style.setProperty(key, image.style.getPropertyValue(key));
    }
    canvas.addEventListener("contextlost", () => {
      if (state.surface === canvas) discard(state);
    });
    state.surface = canvas;
    image.after(canvas);
  }

  // Retain buffers only for nearby covers, never for a whole catalogue.
  const resize = new ResizeObserver(entries => {
    for (const {target} of entries) paint(target);
  });
  const visibility = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      const state = applied.get(target);
      if (!state?.sides) continue;
      state.visible = isIntersecting;
      if (isIntersecting) {
        resize.observe(target);
        paint(target);
      } else {
        resize.unobserve(target);
        discard(state);
      }
    }
  }, {rootMargin:"240px"});

  function track(image, state) {
    applied.set(image, state);
    if (state.sides) visibility.observe(image);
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
    if (old && old.frame === frame && old.box === box && old.simple === simple) {
      if (old.sides) paint(image);
      return;
    }
    if (old?.sides) {
      visibility.unobserve(image);
      resize.unobserve(image);
      discard(old);
    }
    if (old && box !== old.box) release(old.box);
    const style = image.style;
    if (old?.backdrop) style.removeProperty("--frame-backdrop");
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
    const sides = !diagonal && profiles.has(frame);
    const backdrop = !diagonal && backdrops.get(frame);
    if (backdrop) style.setProperty("--frame-backdrop", backdrop);
    if (simple) {
      if ((!angle && !sides && !backdrop) || diagonal) return;
      if (sides || backdrop) {
        image.classList.add("lux-sided");
        style.setProperty("--frame-ratio", String(w/h));
        if (white) style.setProperty("--frame-filter", "brightness(" + (255 / white) + ")");
      }
      const radians = Math.abs(angle) * Math.PI / 180;
      const fit = 1 / (Math.cos(radians) + Math.max(w/h,h/w) * Math.sin(radians));
      style.setProperty("--frame-turn", angle + "deg");
      style.setProperty("--frame-fit", String(fit));
      image.classList.add("lux-leveled");
      track(image, {box, frame, simple, sides, backdrop});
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
    const filter = white && "brightness(" + (255 / white) + ")";
    if (filter) style.setProperty("--frame-filter", filter);
    else style.removeProperty("--frame-filter");
    box.classList.add("lux-still");
    image.classList.add("lux-subject");
    track(image, {box, frame, simple, sides, backdrop});
  }
  const styles = document.createElement("style");
  styles.textContent = `
    @layer lux-reading {
      html body canvas.lux-cover-surface { display:block; pointer-events:none !important; }
      html body :is(img.lux-subject,img.lux-sided):has(+ canvas.lux-cover-surface) { opacity:0 !important; }
      html body :is(img[hidden],.is-model > img,.lux-product-stack .lux-product-thumb img) + canvas.lux-cover-surface { display:none !important; }
      html body .lux-still {
        display:block !important; position:relative !important; container-type:size;
        background:#ebebed !important; overflow:clip; isolation:isolate;
      }
      /* The stretched list row needs a definite query height in Chromium. */
      html body #product-catalogue .is-list .lux-still { display:grid !important; }
      html body .lux-pick-photo { width:min(30vw,144px); aspect-ratio:1; }
      html body .lux-still :is(img,canvas).lux-subject {
        position:absolute !important; inset:50% auto auto 50% !important;
        margin:0 !important; padding:0 !important; border:0 !important;
        width:var(--frame-width) !important; height:auto !important;
        aspect-ratio:var(--frame-aspect) !important;
        max-width:none !important; max-height:none !important;
        min-width:0 !important; min-height:0 !important;
        object-fit:fill !important; mix-blend-mode:var(--frame-blend,normal) !important;
        filter:var(--frame-filter,none);
        background:var(--frame-backdrop, transparent) !important; box-shadow:none !important;
        transform:none !important; translate:var(--frame-center) !important;
        rotate:var(--frame-turn,0deg) !important;
        transform-origin:var(--frame-origin) !important; scale:1 !important; transition:scale .35s ease !important;
      }
      html body :is(img,canvas).lux-leveled {
        background:var(--frame-backdrop, transparent) !important;
        object-fit:contain !important; transform-origin:center !important;
        rotate:var(--frame-turn) !important; scale:var(--frame-fit) !important;
        filter:var(--frame-filter,none);
      }
      /* Align the photo and its surface in the letterboxed viewport. */
      html body :is(.lux-product-image-lightbox.is-gallery,.lux-product-stage > .lux-product-image,.lux-product-thumb):has(> img.lux-sided) {
        container-type:size;
        & > :is(img,canvas).lux-sided {
          width:min(100cqw,calc(100cqh * var(--frame-ratio))) !important;
          aspect-ratio:var(--frame-ratio) !important;
          height:auto !important;
          max-height:100% !important;
          margin:auto !important;
          position:absolute !important;
          inset:0 !important;
        }
      }
      html body .lux-product-stage > .lux-product-image > canvas.lux-sided { transition:transform .7s ease; }
      html body .lux-product-stage > .lux-product-image:hover > canvas.lux-sided { transform:scale(1.04); }
      html body .lux-product-thumb:has(> img.lux-sided) { position:relative; }
      @media(hover:hover) and (prefers-reduced-motion:no-preference) {
        :is([data-caviar-item],.lux-search-result,.lux-product-recent-card):hover .lux-still :is(img,canvas).lux-subject { scale:1.04 !important; }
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
        else if (node.childElementCount) node.querySelectorAll("img.lux-subject, img.lux-leveled").forEach(image => pending.add(image));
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
