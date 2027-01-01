function luxCollectionPlayer(container, lang) {
  const film = container.querySelector("video");
  const zh = lang === "zh";
  const controls = document.createElement("div");
  controls.className = "lux-film-controls";
  const action = (label, path, handler) => {
    const button = document.createElement("button");
    button.type = "button";
    const set = (text, icon) => {
      button.setAttribute("aria-label", text);
      button.title = text;
      button.innerHTML = `<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}"/></svg>`;
    };
    set(label, path);
    button.addEventListener("click", handler);
    controls.append(button);
    return set;
  };
  let visible = false;
  let automatic = !matchMedia("(prefers-reduced-motion: reduce)").matches && !navigator.connection?.saveData;
  const play = () => film.play().catch(() => { /* Keep the play button available on low-power devices. */ });
  const toggle = () => {
    automatic = film.paused;
    if (film.paused) play();
    else film.pause();
  };
  const playIcon = "M6 4l13 8-13 8z";
  const setPlay = action(zh ? "播放" : "Play", playIcon, toggle);
  film.addEventListener("playing", () => setPlay(zh ? "暂停" : "Pause", "M8 5v14M16 5v14"));
  film.addEventListener("pause", () => setPlay(zh ? "播放" : "Play", playIcon));
  const speaker = "M3 9h4l5-4v14l-5-4H3z";
  const mute = speaker + "M16 10l5 5m0-5-5 5";
  const setSound = action(zh ? "开启声音" : "Unmute", mute, () => { film.muted = !film.muted; });
  film.addEventListener("volumechange", () => {
    if (film.muted) setSound(zh ? "开启声音" : "Unmute", mute);
    else setSound(zh ? "静音" : "Mute", speaker + "M16 8q4 4 0 8M19 5q7 7 0 14");
  });
  const expand = "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5";
  // Keep the same video node and playback position when a webview denies fullscreen.
  const exitIcon = "M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5";
  const setScreen = action(zh ? "全屏" : "Fullscreen", expand, async () => {
    if (container.hasAttribute("popover")) return container.hidePopover();
    if (document.fullscreenElement === container) return document.exitFullscreen();
    try {
      if (document.fullscreenEnabled) return await container.requestFullscreen();
      if (film.webkitEnterFullscreen) return film.webkitEnterFullscreen();
    } catch { /* Use the viewport below. */ }
    if (!container.showPopover) {
      film.controls = true;
      return;
    }
    container.setAttribute("popover", "auto");
    container.showPopover();
  });
  const syncScreen = () => {
    if (document.fullscreenElement === container || container.hasAttribute("popover")) {
      setScreen(zh ? "退出全屏" : "Exit fullscreen", exitIcon);
    } else setScreen(zh ? "全屏" : "Fullscreen", expand);
  };
  container.addEventListener("fullscreenchange", syncScreen);
  container.addEventListener("toggle", event => {
    if (event.newState === "closed") container.removeAttribute("popover");
    syncScreen();
  });
  film.controls = false;
  film.muted = true;
  film.addEventListener("click", toggle);
  container.append(controls);
  const sync = () => {
    if (!visible || document.hidden || document.querySelector("dialog.lux-welcome[open], .lux-product-detail:not([hidden])")) film.pause();
    else if (automatic && film.paused) play();
  };
  document.addEventListener("visibilitychange", sync);
  document.querySelector("dialog.lux-welcome")?.addEventListener("close", sync);
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .25;
      sync();
    }, { threshold: .25 }).observe(container);
  } else visible = true;
}
