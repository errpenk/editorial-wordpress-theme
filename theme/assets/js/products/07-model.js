// The two gallery controls share one sticky column. Do not fetch a renderer
// or allocate a canvas until the visitor switches the current slide to 3D.
const luxProductsScript = document.currentScript?.src;
let luxModelStyles;
function luxLoadModelStyles() {
  return luxModelStyles ||= new Promise((resolve, reject) => {
    const link = document.createElement("link");
    const url = new URL("../css/product-3d.css", luxProductsScript);
    url.search = new URL(luxProductsScript).search;
    link.rel = "stylesheet";
    link.href = url.href;
    link.onload = resolve;
    link.onerror = () => { link.remove(); luxModelStyles = null; reject(new Error("Viewer styles")); };
    document.head.append(link);
  });
}

function luxProductModelButton(stage, gallery, lang, lightbox, index) {
  const kind = gallery.dataset.luxModel;
  if (!luxProductsScript || !["caviar", "jar", "pasta"].includes(kind)) return;
  const page = gallery.closest("[data-product-page-reader]");
  const id = page.dataset.productSource.replace(/^(zh|en)-/, "");
  const formatSelect = kind === "caviar" ? page.querySelector("select[data-product-format]") : null;
  if (kind === "caviar" && !formatSelect) return;
  if (kind === "jar" && !page.querySelector("#lux-product-label img[src]")) return;
  const copy = (zh, en) => lang === "zh" ? zh : en;
  const frames = stage.querySelector(".lux-product-frames");
  const tools = document.createElement("div");
  tools.className = "lux-product-view-tools";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "lux-3d-trigger";
  button.innerHTML = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"><path d="M12 2 21 7 21 17 12 22 3 17 3 7ZM3 7l9 5 9-5M12 12v10"/></svg>';
  const action = copy("查看 3D 模型", "View in 3D");
  button.setAttribute("aria-label", action);
  button.setAttribute("aria-pressed", "false");
  button.title = action;
  tools.append(stage.querySelector(".lux-product-expand"), button);
  stage.append(tools);

  let session;
  const close = () => session?.controller.abort();
  button.addEventListener("click", async () => {
    if (session) return close();
    const row = index();
    const slide = frames.children[row];
    const controller = new AbortController();
    const current = {controller};
    session = current;
    const {signal} = controller;
    // An absolute grid item shares the slide's box without changing its size,
    // scroll snap, video source or the gallery's intersection measurements.
    tools.querySelector(".lux-3d-status")?.remove();
    const viewer = document.createElement("div");
    viewer.className = "lux-3d-viewer";
    viewer.style.gridRow = (row + 1) + " / span 1";
    const status = document.createElement("div");
    status.className = "lux-3d-status";
    status.setAttribute("role", "status");
    status.textContent = copy("正在加载 3D…", "Loading 3D…");
    viewer.append(status);
    frames.append(viewer);
    button.setAttribute("aria-pressed", "true");
    button.title = copy("返回产品影像", "Return to gallery");
    if (slide.tagName === "VIDEO") slide.pause();
    slide.inert = true;
    signal.addEventListener("abort", () => {
      session = null;
      if (viewer.contains(document.activeElement)) button.focus({preventScroll:true});
      viewer.remove();
      slide.inert = false;
      button.setAttribute("aria-pressed", "false");
      button.title = action;
    }, {once:true});
    window.addEventListener("pagehide", close, {signal});
    gallery.addEventListener("keydown", event => {
      if (event.key === "Escape") close();
    }, {signal});
    // A drag on the model must not trigger the gallery's swipe handler.
    for (const type of ["touchstart", "touchend"]) {
      viewer.addEventListener(type, event => event.stopPropagation(), {passive:true});
    }
    const fallback = () => {
      if (signal.aborted) return;
      close();
      status.textContent = copy("暂时无法显示 3D，已返回产品影像。", "3D is unavailable. Showing the gallery.");
      tools.append(status);
      setTimeout(() => status.remove(), 3000);
    };
    try {
      // Check support once per session, before requesting the chosen scene.
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2", {alpha:true, antialias:true, powerPreference:"low-power"});
      if (!gl) return fallback();
      canvas.addEventListener("webglcontextlost", fallback, {signal});
      signal.addEventListener("abort", () => {
        // Let the viewer release its buffers first. This also covers cancellation during imports.
        queueMicrotask(() => { if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext(); });
      }, {once:true});
      const asset = name => {
        const url = new URL(luxProductsScript);
        url.pathname = url.pathname.replace(/[^/]+$/, name + ".js");
        return import(url.href);
      };
      // Fetch only this product's renderer. Its import of the GL helper shares
      // the same versioned URL, so all five requests can start together.
      const [{openModel}, {profile}, module, {texture}] = await Promise.all([
        asset("product-3d"), asset("product-model-" + kind), asset("product-3d-" + (kind === "caviar" ? "tin" : kind)),
        asset("product-3d-gl"), luxLoadModelStyles()
      ]);
      if (signal.aborted) return;
      current.expand = await openModel({viewer, tools, lightbox, signal, kind, id, page, profile, copy, fallback, formatSelect, gl, module, texture});
      if (!signal.aborted && button.matches(":focus-visible")) viewer.querySelector("canvas")?.focus({preventScroll:true});
    } catch { fallback(); }
  });
  return {
    close,
    expand() {
      if (!session?.expand) {
        close();
        return false;
      }
      session.expand();
      return true;
    }
  };
}
