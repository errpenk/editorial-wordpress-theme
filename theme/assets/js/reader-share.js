const luxShareScript = new URL(document.currentScript.src);
const luxShareAsset = (path) => {
  const url = new URL(`../${path}`, luxShareScript);
  url.search = luxShareScript.search;
  return url.href;
};
window.luxInitReaderShare = (reader, body, lang, options = {}) => {
  if (reader.dataset.shareReady) return;
  reader.dataset.shareReady = "true";
  if (!document.querySelector('link[href*="reader-share.css"], style[data-lux-sheet="reader-share"], style[data-lux-blog="reader"]')) {
    const styles = document.createElement("link");
    styles.rel = "stylesheet";
    styles.href = luxShareAsset("css/reader-share.css");
    styles.dataset.luxShareStyles = "true";
    document.head.appendChild(styles);
  }
  if (!reader.querySelector('[data-share-qr]')) {
    const qr = document.createElement("div");
    qr.className = "lux-share-qr";
    qr.hidden = true;
    qr.setAttribute("data-share-qr", "");
    qr.setAttribute("role", "dialog");
    qr.setAttribute("aria-modal", "true");
    qr.setAttribute("aria-label", lang === "zh" ? "微信分享" : "Share with WeChat");
    qr.innerHTML = `<div><button type="button" data-share-qr-close aria-label="${lang === "zh" ? "关闭" : "Close"}">×</button><strong data-share-qr-title></strong><div data-share-qr-image></div><p data-share-qr-help></p></div>`;
    reader.appendChild(qr);
  }
  const shareBrandPaths = {
    qq: "M21.395 15.035a40 40 0 0 0-.803-2.264l-1.079-2.695c.001-.032.014-.562.014-.836C19.526 4.632 17.351 0 12 0S4.474 4.632 4.474 9.241c0 .274.013.804.014.836l-1.08 2.695a39 39 0 0 0-.802 2.264c-1.021 3.283-.69 4.643-.438 4.673.54.065 2.103-2.472 2.103-2.472 0 1.469.756 3.387 2.394 4.771-.612.188-1.363.479-1.845.835-.434.32-.379.646-.301.778.343.578 5.883.369 7.482.189 1.6.18 7.14.389 7.483-.189.078-.132.132-.458-.301-.778-.483-.356-1.233-.646-1.846-.836 1.637-1.384 2.393-3.302 2.393-4.771 0 0 1.563 2.537 2.103 2.472.251-.03.581-1.39-.438-4.673",
    weibo: "M10.098 20.323c-3.977.391-7.414-1.406-7.672-4.02-.259-2.609 2.759-5.047 6.74-5.441 3.979-.394 7.413 1.404 7.671 4.018.259 2.6-2.759 5.049-6.737 5.439l-.002.004zM9.05 17.219c-.384.616-1.208.884-1.829.602-.612-.279-.793-.991-.406-1.593.379-.595 1.176-.861 1.793-.601.622.263.82.972.442 1.592zm1.27-1.627c-.141.237-.449.353-.689.253-.236-.09-.313-.361-.177-.586.138-.227.436-.346.672-.24.239.09.315.36.18.601l.014-.028zm.176-2.719c-1.893-.493-4.033.45-4.857 2.118-.836 1.704-.026 3.591 1.886 4.21 1.983.64 4.318-.341 5.132-2.179.8-1.793-.201-3.642-2.161-4.149zm7.563-1.224c-.346-.105-.57-.18-.405-.615.375-.977.42-1.804 0-2.404-.781-1.112-2.915-1.053-5.364-.03 0 0-.766.331-.571-.271.376-1.217.315-2.224-.27-2.809-1.338-1.337-4.869.045-7.888 3.08C1.309 10.87 0 13.273 0 15.348c0 3.981 5.099 6.395 10.086 6.395 6.536 0 10.888-3.801 10.888-6.82 0-1.822-1.547-2.854-2.915-3.284v.01zm1.908-5.092c-.766-.856-1.908-1.187-2.96-.962-.436.09-.706.511-.616.932.09.42.511.691.932.602.511-.105 1.067.044 1.442.465.376.421.466.977.316 1.473-.136.406.089.856.51.992.405.119.857-.105.992-.512.33-1.021.12-2.178-.646-3.035l.03.045zm2.418-2.195c-1.576-1.757-3.905-2.419-6.054-1.968-.496.104-.812.587-.706 1.081.104.496.586.813 1.082.707 1.532-.331 3.185.15 4.296 1.383 1.112 1.246 1.429 2.943.947 4.416-.165.48.106 1.007.586 1.157.479.165.991-.104 1.157-.586.675-2.088.241-4.478-1.338-6.235l.03.045z",
    wechat: "M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 0 0 .167-.054l1.903-1.114a.864.864 0 0 1 .717-.098 10.16 10.16 0 0 0 2.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178A1.17 1.17 0 0 1 4.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178 1.17 1.17 0 0 1-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 0 1 .598.082l1.584.926a.272.272 0 0 0 .14.047c.134 0 .24-.111.24-.247 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 0 1-.023-.156.49.49 0 0 1 .201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-2.931-5.837-6.656-6.088V8.89c-.135-.01-.27-.027-.407-.03zm-2.53 3.274c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.969-.982z",
  };
  const shareBrandIcon = (name) => `<svg class="lux-share-brand" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${shareBrandPaths[name]}"/></svg>`;
  const shareUi = () => `<nav class="lux-reader-share" aria-label="${lang === "zh" ? "分享" : "Share this page"}">
    <button type="button" data-share="copy" aria-label="${lang === "zh" ? "复制链接" : "Copy link"}" title="${lang === "zh" ? "复制链接" : "Copy link"}">${luxCopyIcon}</button>
    <a data-share="qq" href="https://connect.qq.com/widget/shareqq/index.html" target="_blank" rel="noopener noreferrer" aria-label="QQ" title="QQ">${shareBrandIcon("qq")}</a>
    <button type="button" data-share="weibo" aria-label="微博" title="微博">${shareBrandIcon("weibo")}</button>
    <button type="button" data-share="wechat" aria-label="${lang === "zh" ? "微信" : "WeChat"}" title="${lang === "zh" ? "微信" : "WeChat"}">${shareBrandIcon("wechat")}</button>
    <span class="lux-share-status" role="status" aria-live="polite"></span>
  </nav>`;
  reader.querySelector("[data-share-ui]").innerHTML = shareUi();
  const shareUrl = () => options.getUrl?.() || location.href;
  const shareTitle = () => options.getTitle?.() || body.querySelector("#lux-reader-title, #lux-product-title")?.textContent.trim() || document.title;
  const showShareQr = async () => {
    const qr = reader.querySelector("[data-share-qr]");
    qr.hidden = false;
    qr.querySelector("[data-share-qr-title]").textContent = lang === "zh" ? "分享到微信" : "Share to WeChat";
    qr.querySelector("[data-share-qr-help]").textContent = lang === "zh" ? "用微信扫描二维码，打开后分享给好友或朋友圈。" : "Scan with WeChat, then share to a chat or Moments.";
    const image = qr.querySelector("[data-share-qr-image]");
    image.textContent = lang === "zh" ? "正在生成二维码…" : "Generating QR code…";
    try {
      if (!window.qrcode) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = luxShareAsset("js/vendor/qrcode.js");
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      }
      const code = window.qrcode(0, "M");
      code.addData(shareUrl());
      code.make();
      image.innerHTML = code.createSvgTag({ cellSize: 5, margin: 4 });
    } catch {
      image.textContent = lang === "zh" ? "二维码暂不可用，请复制链接。" : "QR code unavailable. Please copy the link.";
    }
  };
  reader.addEventListener("click", async (event) => {
    if (event.target.closest("[data-share-qr-close]") || event.target.matches("[data-share-qr]")) { reader.querySelector("[data-share-qr]").hidden = true; return; }
    const button = event.target.closest("[data-share]");
    if (!button) return;
    const type = button.dataset.share;
    const url = shareUrl();
    const title = shareTitle();
    if (type === "copy") {
      const status = button.closest(".lux-reader-share").querySelector(".lux-share-status");
      if (!await luxCopyText(button, status, url, lang === "zh" ? "复制失败" : "Copy failed")) options.onCopyFailure?.();
    } else if (type === "qq") {
      button.href = `https://connect.qq.com/widget/shareqq/index.html?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`;
    } else if (type === "weibo") {
      const target = `https://service.weibo.com/share/share.php?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`;
      window.open(target, "_blank", "noopener,noreferrer,width=700,height=600");
    } else if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      try { await navigator.share({ title, url }); } catch (error) { if (error.name !== "AbortError") showShareQr(); }
    } else showShareQr();
  });
};

// The published site uses ordinary pages, including stories inserted by the journal.
(() => {
  const zh = document.documentElement.lang.startsWith("zh");
  const label = (cn, en) => zh ? cn : en;
  const shareIcon = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2"/></svg>';
  const copyLabel = label("复制文字", "Copy text");
  const linkLabel = label("复制链接", "Copy link");
  const textLabel = label("分享选文", "Share selection");
  const pageLabel = label("分享", "Share");
  const manual = label("请长按或选中上方内容复制。", "Select the text above to copy it.");
  const makeActions = (className, html) => {
    const group = document.createElement("div");
    group.className = className;
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", pageLabel);
    group.innerHTML = html + '<span role="status" aria-live="polite"></span>';
    return group;
  };

  // In-app browsers and local HTTP previews may not expose either sharing API.
  // Keep the text selectable even when the browser also blocks clipboard writes.
  function openSheet(title, text, url, linkOnly = false) {
    const sheet = document.createElement("dialog");
    if (!sheet.showModal) return window.prompt(label("手动复制", "Copy manually"), linkOnly ? url : text);
    sheet.className = "lux-share-sheet";
    sheet.setAttribute("aria-label", pageLabel);
    sheet.innerHTML = `<button type="button" class="lux-share-close" aria-label="${label("关闭", "Close")}">×</button>
      <strong></strong><textarea readonly aria-label="${linkOnly ? linkLabel : copyLabel}"></textarea>
      <button type="button" class="lux-share-copy">${linkOnly ? linkLabel : copyLabel}</button>
      <span role="status" aria-live="polite"></span>${linkOnly ? "" : '<div data-share-ui></div>'}`;
    sheet.querySelector("strong").textContent = title;
    const field = sheet.querySelector("textarea");
    field.value = linkOnly ? url : text;
    const status = sheet.querySelector('[role="status"]');
    sheet.querySelector(".lux-share-copy").onclick = async () => {
      field.focus();
      field.select();
      field.setSelectionRange(0, field.value.length);
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(field.value);
        else if (!document.execCommand("copy")) throw new Error();
        status.textContent = label("已复制", "Copied");
      } catch {
        status.textContent = manual;
      }
    };
    sheet.querySelector(".lux-share-close").onclick = () => sheet.close();
    sheet.onclose = () => sheet.remove();
    document.body.append(sheet);
    if (!linkOnly) window.luxInitReaderShare(sheet, sheet, zh ? "zh" : "en", {
      getTitle: () => title,
      getUrl: () => url,
      onCopyFailure: () => { sheet.close(); openSheet(linkLabel, "", url, true); }
    });
    sheet.showModal();
    if (linkOnly) { field.focus(); field.select(); status.textContent = manual; }
    else if (matchMedia("(pointer: coarse), (max-width: 767px)").matches) sheet.focus({preventScroll: true});
  }

  async function share(title, text) {
    const url = location.href;
    if (navigator.share) {
      try { return await navigator.share({title, text, url}); }
      catch (error) { if (error.name === "AbortError") return; }
    }
    openSheet(title, text, url);
  }

  // The title can move together with its lead when catalogue controls initialise.
  const bars = new WeakMap();
  window.luxMountTextShare = (root = document) => {
    const title = root.querySelector("h1#lux-reader-title, h1#lux-article-title, h1#lux-product-title") ||
      root.querySelector(".lux-page-hero-content h1, .lux-gallery-hero-copy h1, .lux-page-intro h1");
    if (!title || title.closest(".lux-reader-loading")) return;
    const intro = title.parentElement;
    const lead = intro.querySelector(":scope > .lux-hero-support, :scope > p.lux-reader-summary, :scope > p.lux-brand-news-intro, :scope > p:not(.lux-hero-kicker,.lux-brand-news-meta,.lux-reader-meta-grid)");
    let bar = bars.get(title);
    if (!bar) {
      const product = title.id === "lux-product-title";
      bar = makeActions("lux-text-share", `<button type="button" data-share-page>${shareIcon}${pageLabel}</button>
        <button type="button" data-copy-link>${luxCopyIcon}${product ? `<span>${linkLabel}</span>` : linkLabel}</button>`);
      const copy = bar.querySelector("[data-copy-link]");
      const status = bar.querySelector('[role="status"]');
      if (product) copy.append(status);
      bar.querySelector("[data-share-page]").onclick = () => share(title.innerText.trim(), lead?.innerText.trim() || title.innerText.trim());
      copy.onclick = async () => {
        const url = location.href;
        if (!await luxCopyText(copy, status, url, "")) openSheet(linkLabel, "", url, true);
      };
      bars.set(title, bar);
    }
    const tools = title.closest(".lux-product-info")?.querySelector(".lux-product-tools");
    if (tools) tools.append(bar);
    else (lead || title).after(bar);
  };

  let selectionTools;
  let quote;
  document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();
    const range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
    const node = range?.commonAncestorContainer;
    const container = node?.nodeType === 1 ? node : node?.parentElement;
    if (!container?.closest("main,article,.lux-page-hero-content,.lux-gallery-hero-copy,.lux-about-story") ||
        container.closest("button,nav,form,dialog,input,textarea,[contenteditable],.lux-text-share") ||
        !(quote = selection.toString().trim())) {
      if (selectionTools) selectionTools.hidden = true;
      return;
    }
    if (!selectionTools) {
      selectionTools = makeActions("lux-selection-tools", `<button type="button" data-share-selection>${shareIcon}${textLabel}</button>
        <button type="button" data-copy-selection>${copyLabel}</button>`);
      // Keep the range until the action runs, including on iOS.
      selectionTools.onpointerdown = event => event.preventDefault();
      selectionTools.querySelector("[data-share-selection]").onclick = () => share(document.title, quote);
      selectionTools.querySelector("[data-copy-selection]").onclick = async (event) => {
        const text = quote;
        const status = selectionTools.querySelector('[role="status"]');
        if (!await luxCopyText(event.currentTarget, status, text, "")) openSheet(textLabel, text, location.href);
      };
      document.body.append(selectionTools);
    }
    selectionTools.hidden = false;
    selectionTools.classList.toggle("is-above", range.getBoundingClientRect().bottom > innerHeight - 100);
  });
  const mount = () => window.luxMountTextShare();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();

// Match only the three-part facts line. Leave formatted or unrelated prose alone.
function luxRecipeFacts(paragraph) {
  if (paragraph.children.length) return;
  const parts = paragraph.textContent.trim().split(/\s*·\s*/);
  if (parts.length !== 3) return;
  const facts = [
    parts[0].match(/^(时间|Time)(?:\s*[:：]\s*|\s+)(.+)$/i),
    parts[1].match(/^(难度|Difficulty)(?:\s*[:：]\s*|\s+)(.+)$/i),
    parts[2].match(/^(份量|Serves|Makes)(?:\s*[:：]\s*|\s+)(.+)$/i)
  ];
  if (facts.every(Boolean)) return facts.map(match => match.slice(1));
}

// WP recipe pages contain a facts paragraph and an alternating list of nutrients.
// Move the original child nodes into cells so formatting and links survive.
function luxPrepareRecipeTables(root, zh) {
  const replace = (source, label, rows) => {
    const table = document.createElement("table");
    table.className = "lux-recipe-data";
    table.setAttribute("aria-label", label);
    if (source.id) table.id = source.id;
    const body = table.createTBody();
    for (const [name, value] of rows) {
      const row = body.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.append(...name);
      row.append(heading);
      row.insertCell().append(...value);
    }
    source.replaceWith(table);
  };
  root.querySelectorAll(".lux-cms-recipe-nutrition > dl").forEach(list => {
    const items = [...list.children];
    if (!items.length || items.length % 2 || items.some((item, i) => item.tagName !== (i % 2 ? "DD" : "DT"))) return;
    if ([...list.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())) return;
    const rows = [];
    for (let i = 0; i < items.length; i += 2) rows.push([items[i].childNodes, items[i + 1].childNodes]);
    const title = list.parentElement.querySelector("h2, h3, h4")?.textContent.trim();
    replace(list, title || (zh ? "营养成分" : "Nutrition"), rows);
  });
  root.querySelectorAll(".lux-cms-prose > p").forEach(paragraph => {
    const facts = luxRecipeFacts(paragraph);
    if (facts) replace(paragraph, zh ? "食谱信息" : "Recipe facts", facts.map(([key, value]) => [[key], [value]]));
  });
}

// The silent illustrated clips include the instructions in the bottom of the
// frame. Keep the controls in a separate row, including when paused or enlarged.
function luxPrepareStepPlayer(video, zh) {
  const label = (cn, en) => zh ? cn : en;
  const player = document.createElement("div");
  player.className = "lux-step-player";
  player.innerHTML = `<div class="lux-step-controls" role="group" aria-label="${label("步骤图解播放控制", "Step video controls")}">
    <button type="button" data-step-toggle><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path/></svg></button>
    <input type="range" min="0" max="0" step="0.1" value="0" disabled aria-label="${label("播放进度", "Seek")}">
    <span aria-hidden="true"></span>
    <button type="button" data-step-expand><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path/></svg></button>
  </div>`;
  const toggle = player.querySelector("[data-step-toggle]");
  const seek = player.querySelector("input");
  const clock = player.querySelector("span");
  const expand = player.querySelector("[data-step-expand]");
  const icon = (button, text, path) => {
    button.setAttribute("aria-label", text);
    button.title = text;
    button.querySelector("path").setAttribute("d", path);
  };
  const time = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
  const updateTime = () => {
    const {currentTime, duration} = video;
    const ready = Number.isFinite(duration) && duration > 0;
    seek.disabled = !ready;
    seek.max = ready ? duration : 0;
    seek.value = currentTime;
    seek.style.setProperty("--played", (ready ? currentTime / duration * 100 : 0) + "%");
    const text = time(currentTime) + (ready ? " / " + time(duration) : "");
    clock.textContent = text;
    seek.setAttribute("aria-valuetext", text);
  };
  const updateState = () => {
    if (video.ended) icon(toggle, label("重播", "Replay"), "M5 6V2L1 7l4 5V8a7 7 0 1 1-1 7H2A9 9 0 1 0 5 6Z");
    else if (video.paused) icon(toggle, label("播放", "Play"), "M6 3v18l15-9Z");
    else icon(toggle, label("暂停", "Pause"), "M5 4h5v16H5zM14 4h5v16h-5z");
    updateTime();
  };
  const playPause = () => {
    if (video.paused || video.ended) video.play().catch(updateState);
    else video.pause();
  };
  toggle.addEventListener("click", playPause);
  video.addEventListener("click", () => {
    toggle.focus({preventScroll: true});
    playPause();
  });
  seek.addEventListener("input", () => { video.currentTime = Number(seek.value); });
  for (const event of ["play", "pause", "ended", "seeked"]) video.addEventListener(event, updateState);
  for (const event of ["durationchange", "timeupdate"]) video.addEventListener(event, updateTime);

  // Fullscreen the group, never the video alone. On phones without element
  // fullscreen, the popover keeps the same playing video in the top layer.
  const updateSize = () => {
    if (document.fullscreenElement === player || player.hasAttribute("popover")) {
      icon(expand, label("退出全屏", "Exit fullscreen"), "M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6");
    } else {
      icon(expand, label("全屏", "Fullscreen"), "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6");
    }
  };
  const enlarge = () => {
    if (!player.showPopover || !player.isConnected) return;
    player.popover = "manual";
    player.showPopover();
    expand.focus({preventScroll: true});
    updateSize();
  };
  expand.hidden = !document.fullscreenEnabled && !player.showPopover;
  expand.addEventListener("click", () => {
    if (document.fullscreenElement === player) document.exitFullscreen();
    else if (player.hasAttribute("popover")) {
      player.removeAttribute("popover");
      updateSize();
    } else if (document.fullscreenEnabled) player.requestFullscreen().catch(enlarge);
    else enlarge();
  });
  player.addEventListener("fullscreenchange", updateSize);
  player.addEventListener("keydown", event => {
    if (event.key === " " && event.target === seek) {
      event.preventDefault();
      if (!event.repeat) playPause();
    }
    if (event.key === "Escape" && (player.hasAttribute("popover") || document.fullscreenElement === player)) {
      event.stopPropagation();
      if (player.hasAttribute("popover")) expand.click();
    }
  });
  updateState();
  updateSize();
  video.before(player);
  player.prepend(video);
  video.controls = false;
}

window.luxPrepareArticle = root => {
  const zh = document.documentElement.lang.startsWith("zh");
  if (root.matches('[data-text-kind="recipe"]') || root.querySelector(".lux-recipe-reader")) {
    luxPrepareRecipeTables(root, zh);
    root.querySelectorAll("figure.lux-recipe-steps-media").forEach(figure => {
      const video = figure.querySelector("video[controls]");
      // Some steps also have live footage. Leave its native player alone.
      if (video && /^AI\b/i.test(figure.querySelector("figcaption")?.textContent.trim())) {
        luxPrepareStepPlayer(video, zh);
      }
    });
  }
  // Keep each WordPress table intact. Only its container scrolls on narrow screens.
  root.querySelectorAll("table").forEach(table => {
    if (!table.rows.length || table.parentElement.closest("table")) return;
    let wrap = table.closest(".lux-reader-table-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "lux-reader-table-wrap";
      table.before(wrap);
      wrap.append(table);
    }
    const columns = Math.max(...Array.from(table.rows, row =>
      Array.from(row.cells).reduce((sum, cell) => sum + cell.colSpan, 0)));
    wrap.style.setProperty("--lux-table-columns", columns);
    wrap.tabIndex = 0;
    wrap.setAttribute("role", "region");
    if (!wrap.hasAttribute("aria-label") && !wrap.hasAttribute("aria-labelledby")) {
      wrap.setAttribute("aria-label", table.getAttribute("aria-label") || table.caption?.textContent || (zh ? "数据表格" : "Data table"));
    }
  });
};
const luxPreparePublishedArticles = () => document.querySelectorAll(".lux-article-page").forEach(window.luxPrepareArticle);
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", luxPreparePublishedArticles);
else luxPreparePublishedArticles();
