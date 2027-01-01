// The viewer owns a single context. Geometry and artwork are specific to the
// selected product, and load only after the visitor requests a 3D view.
function modelUrl(relative) {
  const url = new URL(relative, import.meta.url);
  url.search = new URL(import.meta.url).search;
  return url.href;
}

let styles;
function loadStyles() {
  return styles ||= new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = modelUrl('../css/product-3d.css');
    link.onload = resolve;
    link.onerror = () => { link.remove(); styles = null; reject(new Error('Viewer styles')); };
    document.head.append(link);
  });
}

async function artwork(path, signal) {
  if (!path) return null;
  const image = new Image();
  // Match same-origin gallery requests so the browser can reuse their images.
  if (new URL(path, document.baseURI).origin !== location.origin) image.crossOrigin = 'anonymous';
  const cancel = () => image.removeAttribute('src');
  signal.addEventListener('abort', cancel, {once:true});
  try {
    image.src = path;
    await image.decode();
    return image;
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}

// Level small sideways drift only when tipping a printed lid towards the
// viewer. A new horizontal drag from above still turns the model freely.
function alignLid(yaw,pitch,startPitch,front) {
  const from = Math.max(startPitch,1.25);
  if (pitch <= from) return yaw;
  const offset = Math.atan2(Math.sin(yaw-front),Math.cos(yaw-front));
  const tilt = (pitch-from)/Math.max(.12,Math.PI/2-from);
  const near = Math.max(0,Math.min(1,(1.48-Math.abs(offset))/.9));
  const smooth = x => x*x*(3-2*x);
  return yaw-offset*smooth(tilt)*smooth(near);
}

function stage(host, context, build) {
  const {canvas, gl} = context;
  const printedLid = !!context.lidMark || context.kind === 'caviar';
  const scene = build(context);
  const clamp = value => Math.max(0, Math.min(Math.PI/2, value));
  const [initialYaw, initialPitch] = scene.angles[0];
  let yaw = initialYaw, pitch = initialPitch;
  let dead = false, frame = 0, drag, w = 0, h = 0;
  const draw = () => {
    if (dead || !w || !h) return;
    // Both MSAA and the jar's refraction pass scale with area. Reduce the
    // backing buffer only during motion, then restore detail on release.
    const budget = drag?.moving ? 560000 : 1800000;
    const ratio = Math.min(Math.max(devicePixelRatio || 1, scene.minPixelRatio || 1),
      2, 2200/Math.max(w,h), Math.sqrt(budget/(w*h)));
    const width = Math.round(w*ratio), height = Math.round(h*ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    scene.draw(yaw, pitch, canvas.width / canvas.height);
  };
  function schedule() {
    if (!frame && !dead) frame = requestAnimationFrame(() => { frame = 0; draw(); });
  }
  function resize() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height || (width === w && height === h)) return;
    w = width;
    h = height;
    draw();
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.classList.remove('key-active');
    canvas.setPointerCapture(e.pointerId);
    drag = {x:e.clientX,y:e.clientY,yaw,pitch};
  };
  canvas.onpointermove = e => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    drag.moving = true;
    const speed = Math.PI / Math.min(w*.7, h*.76, 450);
    yaw = drag.yaw + (e.clientX-drag.x)*speed;
    pitch = clamp(drag.pitch + (e.clientY-drag.y)*speed*.55);
    if (printedLid) yaw = alignLid(yaw, pitch, drag.pitch, initialYaw);
    schedule();
  };
  canvas.onlostpointercapture = () => {
    if (drag?.moving) schedule();
    drag = null;
  };
  canvas.onkeydown = e => {
    if (!e.key.startsWith('Arrow')) return;
    canvas.classList.add('key-active');
    e.preventDefault();
    e.stopPropagation();
    yaw += (e.key==='ArrowRight' ? 1 : e.key==='ArrowLeft' ? -1 : 0)*.24;
    pitch = clamp(pitch + (e.key==='ArrowUp' ? 1 : e.key==='ArrowDown' ? -1 : 0)*.12);
    schedule();
  };
  const observer = new ResizeObserver(resize);
  host.append(canvas);
  resize();
  observer.observe(host);
  return {
    reset() {
      drag = null;
      yaw = initialYaw;
      pitch = initialPitch;
      draw();
    },
    setFormat(item) { scene.setFormat(item); draw(); },
    dispose() {
      if (dead) return;
      dead=true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      scene.dispose();
    }
  };
}

// The lid and bag UVs are normalized. Reuse an adequate gallery rendition,
// otherwise choose one proportional WP candidate for the display budget.
// Keep the full label proof for trim marks, print and ingredient coordinates.
function coverSource(photo) {
  if (!photo?.src || !photo.srcset) return photo?.src;
  const aspect = Number(photo.getAttribute('width')) / Number(photo.getAttribute('height'));
  if (!Number.isFinite(aspect) || aspect <= 0) return photo.src;
  const pixels = Math.min(1800,Math.max(1200,Math.max(innerWidth,innerHeight)*Math.min(devicePixelRatio,2)));
  const target = pixels * Math.min(aspect,1);
  let best = Infinity, source = photo.src;
  for (const candidate of photo.srcset.split(',')) {
    const match = candidate.trim().match(/^(\S+)\s+(\d+)w$/);
    if (!match) continue;
    const width = Number(match[2]);
    if (width < target) continue;
    const url = new URL(match[1],document.baseURI);
    if (url.origin !== location.origin) continue;
    if (url.href === photo.currentSrc && width <= 1.25*target) return url.href;
    if (width < best) { source = url.href; best = width; }
  }
  return source;
}

function currentModel(kind, id, page, profile, formatSelect) {
  const available = formatSelect && Array.from(formatSelect.options)
    .filter(option => !option.disabled && option.value)
    .map(option => ({id:option.value, name:option.label}));
  const options = profile(id, available);
  if (!options) return null;
  const model = {kind, options};
  if (kind === 'jar') {
    options.label = page.querySelector('#lux-product-label img[src]')?.src;
    if (!options.label) return null;
    if (options.shape === 'jar') {
      options.lidMark = document.querySelector('.lux-footer-brand-main > img, .lux-directory-logo > img')?.src;
    }
    if (options.textureSlot != null) {
      const photo = page.querySelector('.lux-product-storage-gallery picture[data-storage-image="' + options.textureSlot + '"] img');
      if (photo?.getAttribute('width') === '1200' && photo.getAttribute('height') === '675') options.texture = photo.src;
    }
  } else {
    options.cover = coverSource(page.querySelector('[data-product-main-image]'));
    if (!options.cover) return null;
  }
  if (kind === 'caviar') {
    model.formats = available.filter(item => Object.hasOwn(options.sizes,item.id)).map(item => {
      const [d,h] = options.sizes[item.id];
      return {...item,d,h};
    });
    if (!model.formats.some(item => item.id === formatSelect.value)) return null;
  }
  return model;
}

export async function openModel({viewer, tools, lightbox, signal, kind, id, page, profile, copy, fallback, formatSelect}) {
  if (signal.aborted) return;
  const model = currentModel(kind, id, page, profile, formatSelect);
  if (!model) return fallback();
  const {formats,options} = model;
  const moduleName = kind==='jar' ? 'jar' : kind==='pasta' ? 'pasta' : 'tin';
  // Avoid fetching any textures or scene modules on unsupported devices.
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if (!gl) return fallback();
  const status = viewer.querySelector('.lux-3d-status');
  const panel = document.createElement('div');
  panel.className = 'lux-3d-panel';
  panel.dataset.model = kind;
  panel.innerHTML = '<div class="lux-3d-display"><div class="lux-3d-shade" aria-hidden="true"></div></div>';
  const host = panel.querySelector('.lux-3d-display');
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'lux-3d-reset';
  reset.setAttribute('data-lux-reset', '');
  reset.setAttribute('aria-label', copy('重置视角','Reset view'));
  reset.innerHTML = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 11a9 9 0 1 1 2.6 7.4M3 4v7h7"/></svg>';
  const description = copy('拖动旋转，或用方向键调整角度','Drag to rotate or use the arrow keys');
  let renderer;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label',description);
  const frames = viewer.parentElement;
  function restore() {
    lightbox.classList.remove('is-model', 'is-gallery');
    if (!signal.aborted) {
      frames.append(viewer);
      tools.append(reset);
    }
  }
  signal.addEventListener('abort', () => {
    if (lightbox.classList.contains('is-model')) {
      lightbox.close();
      restore();
    }
    reset.remove();
    renderer?.dispose();
    if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
  }, {once:true});
  canvas.addEventListener('webglcontextlost', fallback, {signal});
  try {
    const optional = path => artwork(path,signal).catch(()=>null);
    // Load the versioned shared helper in parallel with the selected scene.
    // Both imports use the same URL and share a single module request.
    const [module,cover,label,lidMark] = await Promise.all([
      import(modelUrl('./product-3d-'+moduleName+'.js')),
      kind==='jar' ? optional(options.texture) : artwork(options.cover,signal),
      artwork(options.label,signal),optional(options.lidMark),loadStyles(),
      import(modelUrl('./product-3d-gl.js'))
    ]);
    if (signal.aborted) return;
    if (kind==='jar' ? !label : !cover) return fallback();
    // A replacement photo with another crop needs new UV measurements.
    if (options.coverAspect && Math.abs(cover.naturalWidth/cover.naturalHeight/options.coverAspect-1)>.035) return fallback();
    // Use the product page's existing size control, including any selection
    // made while the artwork was loading. There is only one purchase state.
    const selectedFormat = () => formats?.find(item => item.id === formatSelect.value);
    const selected = selectedFormat();
    if (formats && !selected) return fallback();
    if (formats) formatSelect.addEventListener('change', () => {
      const item = selectedFormat();
      if (item) renderer.setFormat(item);
      else fallback();
    }, {signal});
    status.remove();
    viewer.append(panel);
    renderer = stage(host, {gl,canvas,host,kind,options,cover,label,lidMark,formats,selected},
      module.makeTin || module.makeJar || module.makePasta);
    if (gl.getError() !== gl.NO_ERROR) return fallback();
    reset.onclick = () => renderer.reset();
    tools.append(reset);
    // Only the explicit fullscreen control reuses the gallery lightbox.
    // Moving the live canvas keeps the rotation and the same GPU resources.
    return () => {
      lightbox.classList.add('is-model', 'is-gallery');
      // Only the lightbox is interactive in fullscreen. Take the same button along.
      viewer.append(reset);
      lightbox.append(viewer);
      lightbox.addEventListener('close', restore, {once:true,signal});
      luxShowMediaDialog(lightbox);
    };
  } catch (error) {
    if (signal.aborted) return;
    console.warn('Product viewer:',error);
    fallback();
  }
}
