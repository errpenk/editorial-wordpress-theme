const market = document.querySelector('.lux-home-page .lux-home-market-system');
const initExhibitionDeck = (section, set) => {
  const track = set.parentElement;
  const cards = [...set.querySelectorAll('.lux-home-exhibition-card')];
  const controls = section.querySelector('.lux-exhibition-controls');
  if (cards.length < 2 || !controls || !set.animate) return;
  const toggle = controls.querySelector('[data-exhibition-toggle]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const speed = 45 / 1000; // Same pixels per millisecond as the original marquee.
  const count = cards.length;
  let stride = 0, loop = null, copies = [], step = null;
  let inView = false, paused = false, reading = false, drag = null, dragged = false;

  // Express progress in cards, retaining the fractional position across breakpoints.
  const position = () => loop ? (loop.currentTime || 0) * speed / stride % count : 0;
  const seek = at => { loop.currentTime = ((at % count + count) % count) * stride / speed; };
  const sync = () => {
    toggle.hidden = motion.matches;
    if (!loop) return;
    if (!inView || document.hidden || paused || motion.matches || reading || drag || step !== null) loop.pause();
    else loop.play();
  };
  const stopStep = () => {
    if (step !== null) cancelAnimationFrame(step);
    step = null;
  };
  const measure = () => {
    const pitch = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left;
    if (pitch <= 0) return;
    const visible = Math.max(1, Math.round(track.clientWidth / pitch));
    if (Math.abs(stride - pitch) < .01 && copies.length === visible) return;
    const at = position();
    stopStep();
    loop?.cancel();
    loop = null;
    stride = pitch;
    controls.hidden = visible >= count;
    track.classList.toggle('is-looping', !controls.hidden);
    // One viewport of identical trailing cards makes the end frame match the
    // first. Only the original links participate in keyboard and screen-reader navigation.
    const needed = controls.hidden ? 0 : visible;
    while (copies.length > needed) copies.pop().remove();
    while (copies.length < needed) {
      const copy = cards[copies.length].cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.tabIndex = -1;
      copies.push(copy);
      set.append(copy);
    }
    if (!needed) return;
    const distance = stride * count;
    loop = set.animate([
      {transform: 'translate3d(0, 0, 0)'},
      {transform: `translate3d(${-distance}px, 0, 0)`},
    ], {duration: distance / speed, iterations: Infinity, easing: 'linear'});
    seek(at);
    sync();
  };
  const resize = new ResizeObserver(measure);
  resize.observe(track);
  resize.observe(cards[0]);
  new IntersectionObserver(entries => {
    inView = entries[entries.length - 1].isIntersecting;
    sync();
  }).observe(track);
  motion.addEventListener('change', () => {
    if (motion.matches && loop) { stopStep(); seek(Math.round(position())); }
    sync();
  });
  document.addEventListener('visibilitychange', () => { drag = null; sync(); });

  // Only an explicit arrow press moves to a card boundary. Autoplay always
  // runs on the same linear timeline, including after a drag or manual move.
  const move = direction => {
    if (!loop) return;
    stopStep();
    const from = position();
    const to = direction > 0 ? Math.floor(from + .05) + 1 : Math.ceil(from - .05) - 1;
    if (motion.matches) return seek(to);
    loop.pause();
    const start = performance.now();
    const advance = now => {
      const t = Math.min(1, Math.max(0, now - start) / 300);
      seek(from + (to - from) * (1 - (1 - t) ** 3));
      step = t < 1 ? requestAnimationFrame(advance) : null;
      if (step === null) sync();
    };
    step = requestAnimationFrame(advance);
  };
  controls.querySelector('[data-exhibition-prev]').addEventListener('click', () => move(-1));
  controls.querySelector('[data-exhibition-next]').addEventListener('click', () => move(1));
  toggle.addEventListener('click', () => {
    paused = !paused;
    reading = false;
    toggle.setAttribute('aria-pressed', String(paused));
    sync();
  });
  section.addEventListener('focusin', event => {
    reading = event.target.matches(':focus-visible');
    const card = cards.indexOf(event.target);
    if (loop && reading && card >= 0) { stopStep(); seek(card); }
    sync();
  });
  section.addEventListener('focusout', () => { reading = false; sync(); });
  section.addEventListener('keydown', event => {
    if (!loop || event.altKey || event.ctrlKey || event.metaKey) return;
    const card = cards.indexOf(event.target);
    let next;
    if (event.key === 'ArrowLeft') next = card - 1;
    else if (event.key === 'ArrowRight') next = card + 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = count - 1;
    else return;
    event.preventDefault();
    if (card >= 0) cards[(next + count) % count].focus({preventScroll: true});
    // WebKit can omit :focus-visible on the programmatically focused link.
    reading = true;
    if (card < 0 && event.key.startsWith('Arrow')) return move(event.key === 'ArrowLeft' ? -1 : 1);
    stopStep();
    seek(next);
    sync();
  });

  track.addEventListener('dragstart', event => event.preventDefault());
  track.addEventListener('pointerdown', event => {
    if (!loop || !event.isPrimary || event.button !== 0) return;
    stopStep();
    dragged = false;
    drag = {id: event.pointerId, x: event.clientX, at: position()};
    sync();
  });
  track.addEventListener('pointermove', event => {
    if (!loop || event.pointerId !== drag?.id) return;
    const dx = drag.x - event.clientX;
    if (!dragged) {
      if (Math.abs(dx) < 6) return;
      dragged = true;
      track.setPointerCapture(event.pointerId);
    }
    seek(drag.at + dx / stride);
  });
  const release = event => {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    sync();
  };
  document.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  // A touch first captures the link. Its loss of capture bubbles when the track takes over.
  track.addEventListener('lostpointercapture', event => {
    if (event.target === track) release(event);
  });
  track.addEventListener('click', event => {
    if (!dragged || !event.detail) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  track.addEventListener('wheel', event => {
    if (!loop || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    stopStep();
    seek(position() + event.deltaX / stride);
    sync();
  }, {passive: false});
};
const initHomeMarquee = (section) => {
  const set = section.querySelector('[data-marquee-set], .lux-home-testimonials-set');
  if (!set || section.dataset.marqueeReady) return;
  section.dataset.marqueeReady = 'true';
  if (section.matches('section.lux-home-exhibitions[data-exhibition-deck]')) return initExhibitionDeck(section, set);
  const clone = () => {
    const copy = set.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('a, button').forEach((item) => { item.tabIndex = -1; });
    return copy;
  };
  set.before(clone());
  set.after(clone());
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let expanded = false;
  let frame = null;
  let size = 0;
  const measure = () => {
    if (expanded) return;
    const next = set.getBoundingClientRect().width;
    if (!next) return;
    const offset = size ? ((section.scrollLeft - size) % size + size) % size : 0;
    size = next;
    section.scrollLeft = size + offset % size;
    if (section.matches('.lux-home-exhibitions')) {
      const card = set.querySelector('.lux-home-exhibition-card');
      if (card) document.documentElement.style.setProperty('--lux-exhibition-overlap', `${parseFloat(getComputedStyle(section).paddingTop) + card.getBoundingClientRect().height / 2}px`);
    }
  };
  // The initial resize notification arrives before paint, after layout.
  new ResizeObserver(measure).observe(set);
  const wrap = () => {
    if (size && (section.scrollLeft < size || section.scrollLeft >= size * 2)) {
      section.scrollLeft = size + ((section.scrollLeft - size) % size + size) % size;
    }
  };
  let last = 0;
  let inView = false;
  let remainder = 0;
  let pointer = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let moved = false;
  // Keep the source link still while a reader aims at it or tabs through reviews.
  let hoveringSource = false;
  let focusedSource = false;
  if (set.querySelector('.lux-home-testimonial-source')) {
    section.addEventListener('pointerover', (event) => {
      hoveringSource = event.pointerType === 'mouse' && !!event.target.closest('.lux-home-testimonial-source');
    });
    section.addEventListener('pointerout', () => { hoveringSource = false; });
    section.addEventListener('focusin', (event) => { focusedSource = event.target.matches('.lux-home-testimonial-source:focus-visible'); });
    section.addEventListener('focusout', () => { focusedSource = false; });
  }
  const tick = (now) => {
    if (last && !hoveringSource && !focusedSource && pointer === null) {
      remainder += Math.min(now - last, 50) * .045;
      const step = Math.trunc(remainder);
      if (step) { section.scrollLeft += step; wrap(); }
      remainder -= step;
    }
    last = now;
    frame = requestAnimationFrame(tick);
  };
  // Park the loop between visits. The first frame back only sets the clock.
  const syncMotion = () => {
    if (inView && !expanded && !document.hidden && !reducedMotion.matches) {
      if (frame === null) frame = requestAnimationFrame(tick);
    } else if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
      last = 0;
    }
  };
  new IntersectionObserver(entries => {
    inView = entries[entries.length - 1].isIntersecting;
    syncMotion();
  }).observe(section);
  reducedMotion.addEventListener('change', syncMotion);
  section.addEventListener('pointerdown', (event) => {
    if (expanded || event.pointerType === 'touch' || pointer !== null || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pointer = event.pointerId;
    moved = false;
    startX = lastX = event.clientX;
    startY = event.clientY;
  });
  // Own horizontal dragging so Safari inertia never races with loop recentering.
  section.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer) return;
    if (!moved && Math.abs(event.clientY - startY) > Math.abs(event.clientX - startX)) return;
    moved ||= Math.abs(event.clientX - startX) > 5;
    if (!moved) return;
    if (!section.hasPointerCapture(event.pointerId)) section.setPointerCapture(event.pointerId);
    section.scrollLeft -= event.clientX - lastX;
    lastX = event.clientX;
    wrap();
  });
  const release = (event) => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    last = 0;
    wrap();
  };
  document.addEventListener('pointerup', release);
  section.addEventListener('pointercancel', release);
  section.addEventListener('lostpointercapture', (event) => { if (event.target === section) release(event); });
  section.addEventListener('touchstart', (event) => {
    if (expanded || event.touches.length !== 1 || pointer !== null) return;
    pointer = 'touch'; moved = false;
    startX = lastX = event.touches[0].clientX; startY = event.touches[0].clientY;
  }, {passive:true});
  section.addEventListener('touchmove', (event) => {
    if (pointer !== 'touch' || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (!moved && Math.abs(touch.clientY - startY) > Math.abs(touch.clientX - startX)) return;
    moved ||= Math.abs(touch.clientX - startX) > 5;
    if (!moved) return;
    event.preventDefault();
    section.scrollLeft -= touch.clientX - lastX; lastX = touch.clientX; wrap();
  }, {passive:false});
  const endTouch = () => { if (pointer === 'touch') { pointer = null; last = 0; wrap(); } };
  section.addEventListener('touchend', endTouch, {passive:true});
  section.addEventListener('touchcancel', endTouch, {passive:true});
  document.addEventListener('visibilitychange', () => { pointer = null; syncMotion(); });
  section.addEventListener('click', (event) => {
    if (!moved || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    moved = false;
  }, true);

  if (!section.matches('.lux-home-testimonials')) return;
  const count = set.querySelectorAll('.lux-home-testimonial-card').length;
  if (!count) return;
  const zh = document.documentElement.lang.startsWith('zh');
  const showAll = zh ? `查看全部 ${count} 条评价` : `View all ${count} ${count === 1 ? 'review' : 'reviews'}`;
  const collapse = zh ? '收起评价' : 'Collapse reviews';
  const actions = document.createElement('div');
  actions.className = 'lux-home-reviews-actions';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'lux-home-reviews-toggle';
  toggle.setAttribute('aria-controls', section.id ||= 'verified-reviews');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.textContent = showAll;
  actions.append(toggle);
  section.after(actions);
  section.classList.add('has-review-toggle');

  // Keep the control outside the scrolling viewport and preserve the reader's place.
  let position = 0;
  toggle.addEventListener('click', () => {
    if (!expanded) position = size ? (section.scrollLeft % size) / size : 0;
    expanded = !expanded;
    pointer = null;
    moved = hoveringSource = focusedSource = false;
    syncMotion();
    section.classList.toggle('is-expanded', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? collapse : showAll;
    if (expanded) {
      section.scrollLeft = 0;
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
    } else {
      section.removeAttribute('tabindex');
      measure();
      section.scrollLeft = size * (1 + position);
    }
    section.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
};
const initHomeMarquees = () => {
  document.querySelectorAll('.lux-home-exhibitions').forEach(initHomeMarquee);
  // Cloning a long review track triples its DOM. Keep the original links
  // available and prepare the moving copies just before the section enters.
  const reviews = document.querySelectorAll('.lux-home-testimonials');
  if (!reviews.length) return;
  if (location.hash) return reviews.forEach(initHomeMarquee);
  const nearby = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      initHomeMarquee(entry.target);
    }
  }, {rootMargin: '1200px 0px'});
  reviews.forEach(section => nearby.observe(section));
};
if (typeof luxAfterWelcomePhoto === 'function') luxAfterWelcomePhoto(initHomeMarquees);
else initHomeMarquees();
document.addEventListener('lux:exhibitions-ready', (event) => initHomeMarquee(event.target));
if (market?.querySelector('.lux-market-slide')) {
  const slides = [...market.querySelectorAll('.lux-market-slide')];
  const controls = [...market.querySelectorAll('[data-market-slide-to]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = Math.max(0, slides.findIndex(slide => slide.classList.contains('is-active')));
  let requested = active;
  const fades = [];
  const finishFade = () => fades.splice(0).forEach(fade => fade.cancel());
  let timer;
  let inView = false;

  const render = () => {
    slides.forEach((slide, slideIndex) => slide.classList.toggle('is-active', slideIndex === active));
    controls.forEach((control) => control.setAttribute('aria-pressed', String(Number(control.dataset.marketSlideTo) === active)));
  };
  const show = async (index) => {
    const next = (index + slides.length) % slides.length;
    requested = next;
    if (active === next) return;
    // Keep the current picture until its replacement can paint. A late decode
    // must not undo a later selection, including a return to the current card.
    const photo = slides[next];
    if (!photo.complete) photo.loading = 'eager';
    try { await photo.decode(); } catch { if (!photo.naturalWidth) return; }
    if (requested !== next || active === next) return;
    // On rapid taps, restart all visible layers from the same frame. CSS
    // reversals shorten only one side of the dissolve and expose the page.
    const opacity = reducedMotion.matches ? [] : slides.map(slide => Number(getComputedStyle(slide).opacity));
    finishFade();
    active = next;
    render();
    opacity.forEach((from, i) => {
      const to = Number(i === active);
      if (from !== to) fades.push(slides[i].animate({ opacity: [from, to] },
        { duration: 760, easing: 'cubic-bezier(.22,.61,.36,1)' }));
    });
  };
  // Match both sets of controls to the visible photo before the first timer tick.
  render();
  const stop = () => { clearInterval(timer); timer = undefined; };
  const start = () => {
    stop();
    if (slides.length < 2 || !inView || document.hidden || reducedMotion.matches) return;
    timer = setInterval(() => show(requested + 1), 5500);
  };

  controls.forEach((control) => {
    const activate = () => {
      show(Number(control.dataset.marketSlideTo));
      start();
    };
    control.addEventListener('click', activate);
    if (control.tagName !== 'BUTTON') control.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      activate();
    });
  });
  document.addEventListener('visibilitychange', start);
  reducedMotion.addEventListener?.('change', () => { finishFade(); start(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      start();
    }, { threshold: .2 }).observe(market);
  } else {
    inView = true;
    start();
  }
}

// Each photograph and its caption are now visible together. The former
// two-sided control must not create an empty stop in the keyboard order.
document.querySelectorAll('.lux-home-page [data-advantage-flip]').forEach((button) => {
  button.replaceWith(...button.childNodes);
});

const projectFilm = document.querySelector('.lux-home-project-banner video');
if (projectFilm) {
  const updateAvailability = () => {
    // A deferred source is not a failed load, even with NETWORK_NO_SOURCE.
    if (projectFilm.dataset.src || projectFilm.querySelector('source[data-src]')) return;
    const unavailable = !projectFilm.readyState && (projectFilm.error || projectFilm.networkState === HTMLMediaElement.NETWORK_NO_SOURCE);
    projectFilm.toggleAttribute('data-media-error', Boolean(unavailable));
  };
  projectFilm.addEventListener('error', () => setTimeout(updateAvailability, 0), true);
  projectFilm.addEventListener('loadeddata', updateAvailability);
  updateAvailability();
}
const campaign = document.querySelector('.lux-home-hero');
const campaignFilm = campaign?.querySelector('video.lux-hero-video');
if (campaignFilm) {
  const button = document.createElement('button');
  button.className = 'lux-film-control';
  button.type = 'button';
  const zh = document.documentElement.lang.startsWith('zh');
  const update = () => {
    const paused = campaignFilm.paused;
    button.classList.toggle('is-paused', paused);
    button.setAttribute('aria-label', paused ? (zh ? '播放影片' : 'Play film') : (zh ? '暂停影片' : 'Pause film'));
  };
  campaignFilm.addEventListener('play', update);
  campaignFilm.addEventListener('pause', update);
  button.addEventListener('click', () => {
    if (campaignFilm.paused) {
      delete campaignFilm.dataset.userPaused;
      campaignFilm.play().catch(update);
    } else {
      campaignFilm.dataset.userPaused = 'true';
      campaignFilm.pause();
    }
  });
  campaign.append(button);
  update();
}

// Move the original figures so films and lightbox triggers stay intact.
const fieldGallery = document.querySelector('.lux-home-partnership-manufacturing-gallery');
if (fieldGallery && fieldGallery.children.length > 1 &&
    typeof ResizeObserver === 'function' && typeof IntersectionObserver === 'function') {
  const slides = [...fieldGallery.children];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = document.createElement('div');
  controls.className = 'lux-home-field-controls';
  fieldGallery.id ||= 'lux-production-gallery';
  const zh = document.documentElement.lang.startsWith('zh');
  const control = (label, action) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-controls', fieldGallery.id);
    button.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m9 6 6 6-6 6"/></svg>';
    button.addEventListener('click', action);
    return button;
  };
  const prev = control(zh ? '上一张' : 'Previous slide', () => step(-1));
  const next = control(zh ? '下一张' : 'Next slide', () => step(1));
  const playback = control('', () => pause(!paused));
  playback.className = 'lux-field-playback';
  const caption = document.createElement('span');
  const counter = document.createElement('small');
  controls.append(prev, counter, playback, caption, next);
  fieldGallery.after(controls);
  fieldGallery.classList.add('is-looping');
  slides.forEach(slide => { slide.tabIndex = -1; });

  // Positions are in slide units. Only the nearest frame and its two
  // neighbours move. The others stay outside the video observer's viewport.
  const wrap = n => ((n % slides.length) + slides.length) % slides.length;
  let position = 0, target = null, stride = 0, width = 0;
  let current = -1;
  const render = () => {
    const center = Math.round(position);
    const index = wrap(center);
    if (index !== current) {
      slides.forEach(slide => { slide.style.removeProperty('transform'); });
    }
    for (let i = center - 1; i <= center + 1; i++) {
      if (slides.length === 2 && Math.abs(i - position) > 1) continue;
      slides[wrap(i)].style.transform = `translate3d(${(i - position) * stride}px,0,0)`;
    }
    if (index === current) return;
    const previous = slides[current];
    previous?.classList.remove('is-current');
    if (previous) previous.tabIndex = -1;
    current = index;
    slides[index].classList.add('is-current');
    slides[index].tabIndex = 0;
    if (previous === document.activeElement && focused) slides[index].focus({preventScroll: true});
    const media = slides[index].querySelector('img,video');
    counter.textContent = (index + 1) + ' / ' + slides.length;
    caption.textContent = media?.alt || media?.getAttribute('aria-label') || '';
    if (previous && !reducedMotion.matches) {
      caption.animate([{ opacity: .15, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
        { duration: 360, easing: 'cubic-bezier(.22,.61,.36,1)' });
    }
  };

  let visible = false, paused = false, focused = false, hovering = false, enlarged = false;
  let pointer = null, dragged = false, hoverX = 0;
  let frame = 0, last = 0;
  const schedule = () => {
    if (frame || !stride || !visible || document.hidden || enlarged || pointer) return;
    if (target === null && (paused || focused || hovering)) return;
    frame = requestAnimationFrame(tick);
  };
  const tick = now => {
    frame = 0;
    if (!visible || document.hidden || enlarged || pointer) return;
    const elapsed = Math.min(now - last, 50);
    last = now;
    if (target !== null) {
      position += (target - position) * (1 - Math.exp(-elapsed / 90));
      if (Math.abs(target - position) * stride < .25) {
        position = target;
        target = null;
      }
    } else if (!paused && !hovering && !focused) {
      position += elapsed / 14500;
    }
    render();
    schedule();
  };
  const go = to => {
    if (reducedMotion.matches) {
      position = to;
      render();
    } else {
      target = to;
      schedule();
    }
  };
  const step = direction => go(Math.round(target ?? position) + direction);
  const pause = value => {
    paused = value;
    playback.setAttribute('aria-label', paused ? (zh ? '播放相册' : 'Play slideshow') : (zh ? '暂停相册' : 'Pause slideshow'));
    playback.querySelector('path').setAttribute('d', paused ? 'M7 4l12 8-12 8Z' : 'M8 5v14M16 5v14');
    if (paused) go(Math.round(position));
    else schedule();
  };
  pause(reducedMotion.matches);
  reducedMotion.addEventListener?.('change', () => { target = null; pause(reducedMotion.matches); });
  new ResizeObserver(([entry]) => {
    stride = entry.contentRect.width + parseFloat(getComputedStyle(fieldGallery).columnGap);
    width = fieldGallery.clientWidth;
    render();
    schedule();
  }).observe(slides[0]);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(fieldGallery);
  document.addEventListener('visibilitychange', schedule);

  for (const element of [fieldGallery, controls]) {
    element.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      hovering = true;
      hoverX = event.clientX;
    });
    element.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'mouse') return;
      hovering = false;
      schedule();
    });
    element.addEventListener('focusin', event => {
      focused = event.target.matches(':focus-visible');
      caption.setAttribute('aria-live', focused ? 'polite' : 'off');
    });
    element.addEventListener('focusout', () => {
      focused = false;
      caption.setAttribute('aria-live', 'off');
      schedule();
    });
    element.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      focused = true;
      caption.setAttribute('aria-live', 'polite');
      step(event.key === 'ArrowLeft' ? -1 : 1);
    });
  }
  fieldGallery.addEventListener('dragstart', event => event.preventDefault());
  fieldGallery.addEventListener('pointerdown', event => {
    if (pointer || !event.isPrimary || event.button !== 0 || !stride) return;
    target = null;
    dragged = false;
    pointer = {id: event.pointerId, x: event.clientX, position};
  });
  fieldGallery.addEventListener('pointermove', event => {
    const dx = event.clientX - hoverX;
    hoverX = event.clientX;
    if (!pointer) {
      if (hovering && dx && width && !paused && !focused && !reducedMotion.matches) {
        go((target ?? position) + dx / width);
      }
      return;
    }
    if (event.pointerId !== pointer.id) return;
    const travel = pointer.x - event.clientX;
    if (!dragged && Math.abs(travel) < 6) return;
    if (!dragged) fieldGallery.setPointerCapture(event.pointerId);
    dragged = true;
    position = pointer.position + travel / stride;
    render();
  });
  const release = event => {
    if (event.pointerId !== pointer?.id) return;
    const travel = position - pointer.position;
    pointer = null;
    if (dragged) go(Math.round(position + Math.sign(travel) * .28));
    schedule();
  };
  document.addEventListener('pointerup', release);
  fieldGallery.addEventListener('pointercancel', release);
  // Taking over an image's implicit touch capture also sends a bubbling loss.
  fieldGallery.addEventListener('lostpointercapture', event => {
    if (event.target === fieldGallery) release(event);
  });
  fieldGallery.addEventListener('wheel', event => {
    if (!stride || pointer || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stride : 1;
    go((target ?? position) + event.deltaX * unit / stride);
  }, {passive: false});
  fieldGallery.addEventListener('click', event => {
    if (dragged && event.detail) {
      event.stopPropagation();
      event.preventDefault();
    }
  }, true);
  document.addEventListener('toggle', event => {
    if (!event.target.matches('.lux-partnership-lightbox')) return;
    enlarged = event.target.open;
    schedule();
  }, true);
}

// Keep the campaign controls on the film. The brand introduces the copy below it.
const luxHomeLead = document.querySelector(".lux-home-hero-content > .lux-hero-support");
const luxHomeName = document.querySelector(".lux-home-hero-content .lux-hero-brand-name");
if (luxHomeLead && luxHomeName?.textContent.trim()) {
  const intro = document.createElement("div");
  intro.className = "lux-page-intro";
  const heading = document.createElement("h2");
  heading.textContent = luxHomeName.textContent;
  luxHomeLead.before(intro);
  intro.append(heading, luxHomeLead);
}
