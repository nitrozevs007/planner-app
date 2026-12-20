const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const ease = 'cubic-bezier(.2,.78,.24,1)';
const spring = 'cubic-bezier(.22,1.18,.36,1)';
const movers = '.rail-nav, .mobile-nav, .segment, .week-days';
const tokens = root => [...root.querySelectorAll(movers)];
const idFor = track => track.getAttribute('aria-label') || track.className;
const trackKey = track => track.classList[0] + '-' + idFor(track);
const box = node => node?.getBoundingClientRect();
const rows = root => [...root.querySelectorAll('.task-row')];
const matching = (root, selector, fn) => new Map([...root.querySelectorAll(selector)].map(el => [el.dataset.counter, fn(el)]));

export function animate(el, frames, duration = 240, easing = ease) {
  if (!el || reduced.matches || !el.animate) return;
  return el.animate(frames, { duration, easing });
}

// Measure what is on screen, including the current frame of an interrupted movement.
export function takeFrame(root) {
  if (reduced.matches) return null;
  const scene = root.querySelector('.shell');
  if (!scene) return null;
  return {
    page: scene.dataset.view,
    tracks: new Map(tokens(root).map(track => [trackKey(track), box(track.querySelector('.glider'))])),
    rows: new Map(rows(root).map(row => [row.dataset.key, { rect: box(row), done: row.classList.contains('done') }])),
    counts: matching(root, '[data-counter]', el => Number(el.textContent)),
    theme: root.querySelector('.mode-button .icon:not(.icon-out)')?.style.cssText,
    timer: [...root.querySelectorAll('.play-shape i')].map(part => getComputedStyle(part).clipPath),
  };
}

function glide(root, old) {
  for (const track of tokens(root)) {
    const target = track.querySelector('[aria-current="page"], [aria-pressed="true"]');
    if (!target) continue;
    const pill = document.createElement('i');
    pill.className = 'glider';
    pill.setAttribute('aria-hidden', 'true');
    target.prepend(pill);
    const from = old?.tracks.get(trackKey(track));
    if (!from?.width) continue;
    const to = box(pill);
    if (!to.width || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
    const dx = from.x - to.x + (from.width - to.width) / 2;
    const dy = from.y - to.y + (from.height - to.height) / 2;
    animate(pill, [
      { transform: `translate(${dx}px,${dy}px) scaleX(${from.width / to.width})` },
      { transform: 'none' },
    ], 320, spring);
    animate(target.querySelector('.icon'), [{ scale: '.72' }, { scale: '1.12' }, { scale: '1' }], 270);
  }
}

function countUp(el, start) {
  const target = Number(el.textContent);
  if (start === undefined || start === target || reduced.matches) return;
  const ring = el.closest('.progress-ring');
  const begun = performance.now();
  function draw(now) {
    if (!el.isConnected) return;
    const t = reduced.matches ? 1 : Math.min(1, Math.max(0, now - begun) / 370);
    const current = target + (start - target) * (1 - t) ** 3;
    el.textContent = String(Math.round(current));
    if (ring) ring.style.setProperty('--progress', current + '%');
    if (t < 1) requestAnimationFrame(draw);
  }
  draw(begun);
}

function swapIcon(node, before) {
  if (!before || !node || before === node.style.cssText) return;
  const previous = node.cloneNode();
  previous.style.cssText = before;
  previous.classList.add('icon-out');
  node.before(previous);
  const animation = animate(previous, [{opacity:1}, {opacity:0, filter:'blur(3px)', rotate:'-45deg', scale:'.65'}], 165);
  if (animation) animation.onfinish = () => previous.remove();
  else previous.remove();
  animate(node, [{ opacity:0, filter:'blur(3px)', rotate:'45deg', scale:'.7' }, { opacity:1, filter:'blur(0)', rotate:'0deg', scale:'1' }], 230);
}

export function playFrame(root, old, slide, direction) {
  glide(root, old);
  if (reduced.matches) return;
  const page = root.querySelector('.shell')?.dataset.view;
  const changed = page !== old?.page;
  if (changed || slide) {
    const content = root.querySelector(changed ? '.page' : '.agenda, .calendar-layout, .stats-summaries');
    animate(content, [{ opacity:.28, transform:'translateX(' + direction * (changed ? 25 : 13) + 'px)' },
      { opacity:1, transform:'none' }], changed ? 295 : 190);
    if (!changed) animate(root.querySelector('.week-step strong, .month-jump'), [
      { opacity:.4, translate:direction * 8 + 'px' }, { opacity:1, translate:'0px' }], 180);
  }
  swapIcon(root.querySelector('.mode-button .icon'), old?.theme);
  if (old?.timer.length) {
    root.querySelectorAll('.play-shape i').forEach((part,i) => {
      const shape = getComputedStyle(part).clipPath;
      if (shape !== old.timer[i]) animate(part, [{clipPath:old.timer[i]}, {clipPath:shape}], 245);
    });
  }
  for (const el of root.querySelectorAll('[data-counter]')) countUp(el, old?.counts.get(el.dataset.counter) ?? 0);
  if (changed || slide) {
    for (const bar of root.querySelectorAll('.bar-set i')) animate(bar, [{scale:'1 0'}, {scale:'1 1'}], 330);
    return;
  }
  // Finish layout reads before starting row transforms.
  const positions = rows(root).map(row => [row, box(row).y]);
  for (const [row, y] of positions) {
    const prior = old.rows.get(row.dataset.key);
    if (!prior) {
      animate(row, [{opacity:0, transform:'translateY(-7px) scale(.98)'},{opacity:1, transform:'none'}], 245);
      continue;
    }
    const dy = prior.rect.y - y;
    if (Math.abs(dy) > 1 && Math.abs(dy) < innerHeight) {
      const lifted = dy > 0 || prior.done !== row.classList.contains('done');
      const animation = animate(row, [
        { transform:'translateY(' + dy + 'px)' },
        { transform:'translateY(' + dy * .5 + 'px) scale(.985)', offset:.45,
          boxShadow: lifted ? '0 6px 16px #122b2026' : 'none' },
        { transform:'none' },
      ], 300, ease);
      if (lifted && animation) {
        row.style.zIndex = '1';
        animation.onfinish = () => row.style.removeProperty('z-index');
      }
    }
    if (prior.done !== row.classList.contains('done')) {
      const check = row.querySelector('.task-check');
      animate(check, [{scale:'.7'}, {scale:'1.24'}, {scale:'1'}], 340);
      animate(check, [{boxShadow:'0 0 0 0 var(--soft)'}, {boxShadow:'0 0 0 13px transparent'}], 470);
    }
  }
}

// A sheet grows from its trigger. Keep the final geometry within viewport bounds.
export function revealDialog(dialog, trigger, nested) {
  const from = box(trigger);
  const menu = dialog.dataset.kind === 'menu';
  const search = dialog.dataset.kind === 'search';
  const mobile = innerWidth <= 710;
  dialog.style.removeProperty('left');
  dialog.style.removeProperty('top');
  if (from && menu && !mobile) {
    dialog.style.left = Math.max(12, Math.min(innerWidth - dialog.offsetWidth - 12, from.right - dialog.offsetWidth)) + 'px';
    const y = from.bottom + dialog.offsetHeight + 10 < innerHeight ? from.bottom + 6 : from.top - dialog.offsetHeight - 6;
    dialog.style.top = Math.max(10, y) + 'px';
  }
  const rect = box(dialog);
  const dx = from ? from.left + from.width / 2 - rect.x - rect.width / 2 : 0;
  const dy = from ? from.top + from.height / 2 - rect.y - rect.height / 2 : 0;
  const distance = n => Math.max(-42, Math.min(n * .22, 42));
  const start = nested ? 'translateY(8px)' : mobile && !search ? 'translateY(32px)' :
    `translate(${distance(dx)}px,${distance(dy)}px) scale(${menu || search ? .89 : .96})`;
  dialog.getAnimations().forEach(animation => animation.cancel());
  animate(dialog, [{ transform:start, opacity:.1 }, { transform:'none', opacity:1 }], nested ? 145 : 240);
  if (search) {
    const origin = from ? Math.max(0, Math.min(100, (from.x - rect.x) * 100 / rect.width)) : 50;
    animate(dialog, [{ clipPath:`circle(24px at ${origin}% 20px)` }, { clipPath:`circle(160% at ${origin}% 20px)` }], 305);
  }
}

export function installFeedback(root) {
  let highlighted;
  function clear() {
    highlighted?.classList.remove('lit');
    highlighted?.style.removeProperty('translate');
    highlighted = null;
  }
  root.addEventListener('pointermove', event => {
    if (!fine.matches || reduced.matches || event.buttons || event.pointerType !== 'mouse') return;
    const card = event.target.closest('.page-head .primary, .week-scene, .goal-card, .focus-card');
    if (card !== highlighted) clear();
    if (!card) return;
    highlighted = card;
    const rect = box(card);
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    card.style.setProperty('--spot-x', x + 'px');
    card.style.setProperty('--spot-y', y + 'px');
    card.classList.add('lit');
    if (card.matches('button')) card.style.translate = (x / rect.width - .5) * 6 + 'px ' + (y / rect.height - .5) * 5 + 'px';
  }, { passive:true });
  root.addEventListener('pointerleave', clear);
  root.addEventListener('pointerdown', clear);
}

export function dismissToast(item) {
  if (!item?.isConnected || item.inert) return;
  item.inert = true;
  const animation = animate(item, [{opacity:1}, {opacity:0, transform:'translateY(8px) scale(.95)'}], 140);
  if (animation) animation.onfinish = () => item.remove();
  else item.remove();
}

// Give horizontal swipes a little resistance without blocking vertical scrolling.
export function installSwipe(root, changeWeek) {
  let gesture;
  root.addEventListener('pointerdown', event => {
    const panel = event.target.closest('.week-days');
    if (!panel || event.pointerType !== 'touch' || !event.isPrimary) return;
    gesture = { panel, id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0 };
  });
  root.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    if (!gesture.dx && (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(event.clientY - gesture.y))) return;
    gesture.dx = dx;
    gesture.panel.setPointerCapture(event.pointerId);
    if (!reduced.matches) gesture.panel.style.translate = 42 * Math.tanh(dx / 105) + 'px';
  });
  function release(event) {
    if (gesture?.id !== event.pointerId) return;
    const { dx, panel } = gesture;
    gesture = null;
    if (Math.abs(dx) >= 48 && event.type === 'pointerup') {
      changeWeek(dx < 0 ? 1 : -1);
    } else {
      const translate = panel.style.translate;
      panel.style.translate = '';
      if (translate) animate(panel, [{ translate }, { translate: '0px' }], 285, spring);
    }
  }
  root.addEventListener('pointerup', release);
  root.addEventListener('pointercancel', release);
}

// The grip also opens Move on a tap or keyboard activation.
export function installDrag(root, trayFor, drop) {
  let drag;
  let suppressClick = false;
  root.addEventListener('pointerdown', event => {
    suppressClick = false;
    const grip = event.target.closest('.task-summary [data-action="move"]');
    if (!grip || event.button !== 0 || !event.isPrimary) return;
    const row = grip.closest('article');
    drag = { grip, row, x:event.clientX, y:event.clientY, id:event.pointerId };
    grip.setPointerCapture(event.pointerId);
  });
  root.addEventListener('dragstart', event => { if (drag) event.preventDefault(); });
  root.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const { clientX:x, clientY:y } = event;
    if (!drag.tray) {
      if (Math.hypot(x - drag.x, y - drag.y) < 7) return;
      suppressClick = true;
      drag.row.classList.add('lifting');
      drag.tray = document.createElement('div');
      drag.tray.className = 'drag-tray' + (drag.y > innerHeight / 2 ? ' above' : '');
      drag.tray.innerHTML = trayFor(drag.row.dataset.key);
      drag.tag = document.createElement('div');
      drag.tag.className = 'drag-tag';
      drag.tag.textContent = drag.row.querySelector('.task-name').textContent;
      document.body.append(drag.tray, drag.tag);
      animate(drag.tray, [{opacity:0, scale:'.95'}, {opacity:1, scale:'1'}], 160);
    }
    drag.tag.style.translate = Math.min(Math.max(8, x - 25), innerWidth - drag.tag.offsetWidth - 8) + 'px ' + Math.max(8, y - 59) + 'px';
    const target = document.elementFromPoint(x,y)?.closest('.day-tile,.month-cell,.drag-tray [data-date]');
    if (drag.target !== target) {
      drag.target?.classList.remove('drop-target');
      target?.classList.add('drop-target');
      drag.target = target;
    }
  });
  function stop(event) {
    if (!drag || (event.pointerId != null && drag.id !== event.pointerId)) return;
    const { row, tray, tag, target } = drag;
    drag = null;
    row.classList.remove('lifting');
    tray?.remove();
    tag?.remove();
    target?.classList.remove('drop-target');
    if (target && event.type === 'pointerup') drop(row.dataset.key, target.dataset.date);
  }
  root.addEventListener('click', event => {
    if (suppressClick && event.detail) {
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClick = false;
    }
  }, true);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) root.addEventListener(type, stop);
  window.addEventListener('blur', stop);
  window.addEventListener('keydown', event => { if (event.key === 'Escape') stop(event); });
  return () => stop({ type:'cancel' });
}
