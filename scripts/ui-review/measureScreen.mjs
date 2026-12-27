/**
 * Measures the screen that is open now: letters, colour pairs, press targets, covered and cut-off parts, texts that lie on each other,
 * missing names.
 * It has no dependencies and changes nothing on the page. Use it in any browser that can run a script in the page:
 *   paste this file without the word "export" into the console and call measureScreen(), or let a browser tool do it:
 *   page.evaluate(`(() => { ${source.replaceAll("export ", "")}; return measureScreen(); })()`)
 * It cannot see words drawn on a canvas (the 2D map, the 3D view); judge those on a picture.
 */
export const SCREEN_RULES = {
  textMinPx: 16, textContrastMin: 10, controlContrastMin: 4.5, targetMinPx: 48, targetGapMinPx: 8,
  /** Entries in each list of the result; the counts are always complete. */
  listMax: 40,
};

const CONTROLS = "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=menuitem], [role=menuitemradio], [role=option], [role=switch], [role=checkbox], [role=radio], [role=slider], [role=link]";

/** "rgb(1, 2, 3)", "rgba(1, 2, 3, 0.5)" or "color(srgb 0.1 0.2 0.3 / 0.5)" as [r, g, b, alpha]; null when it is something else. */
export function parseColour(text) {
  const parts = /^(rgba?|color)\((?:srgb )?([^)]+)\)$/.exec(String(text).trim());
  if (!parts) return null;
  const numbers = parts[2].split(/[\s,/]+/).filter(Boolean).map(Number);
  if (numbers.length < 3 || numbers.some(Number.isNaN)) return null;
  const scale = parts[1] === "color" ? 255 : 1;
  return [numbers[0] * scale, numbers[1] * scale, numbers[2] * scale, numbers[3] ?? 1];
}

/** A colour laid over an opaque one. */
export const laidOver = ([r, g, b, a], [r2, g2, b2]) => [r * a + r2 * (1 - a), g * a + g2 * (1 - a), b * a + b2 * (1 - a), 1];

/** Contrast of two opaque colours after WCAG 2, from 1 to 21. */
export function contrastRatio(first, second) {
  const light = (colour) => {
    const [r, g, b] = colour.map((value) => { const v = value / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const a = light(first), b = light(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Free pixels between two boxes; 0 when they touch or overlap. */
export function gapBetween(a, b) {
  return Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
}

/** A scrolling list clips the hit area at its edge. The rest of a row cannot be pressed through the pager. */
export function targetGap(a, b) {
  return gapBetween(a.scrolls ? a : a.own, b.scrolls ? b : b.own);
}

/** Whether two lines of text lie on each other. The box of a line is higher than its letters, so a little overlap from above is usual. */
export function textsOverlap(a, b) {
  const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left), high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return wide > 1 && high > 0.4 * Math.min(a.bottom - a.top, b.bottom - b.top);
}

export function measureScreen(rules = SCREEN_RULES) {
  // While a window asks something, nothing behind it can be used, and a covered page (inert) cannot either.
  const window = [...document.querySelectorAll("dialog:modal")].at(-1);
  const shown = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && (!window || window.contains(element)) && !element.closest("[inert]");
  const label = (element) => (element.getAttribute("aria-label") || element.innerText || element.value || element.title || element.placeholder || "").trim().replace(/\s+/g, " ").slice(0, 60);
  const place = (element) => {
    const name = `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${[...element.classList].slice(0, 2).map((c) => `.${c}`).join("")}`;
    const owner = element.parentElement?.closest("[class], [id]");
    return owner ? `${owner.tagName.toLowerCase()}${owner.id ? `#${owner.id}` : owner.classList[0] ? `.${owner.classList[0]}` : ""} > ${name}` : name;
  };
  /** The part of an element that its scrolling and clipping parents and the window leave visible. */
  const visibleBox = (element) => {
    const own = element.getBoundingClientRect();
    let { left, top, right, bottom } = own, scrolls = false;
    for (let up = element.parentElement; up; up = up.parentElement) {
      const style = getComputedStyle(up);
      if (!/(auto|scroll|hidden|clip)/.test(style.overflow + style.overflowX + style.overflowY)) continue;
      const box = up.getBoundingClientRect();
      if (box.left > left || box.top > top || box.right < right || box.bottom < bottom) scrolls ||= /(auto|scroll)/.test(style.overflow + style.overflowX + style.overflowY);
      left = Math.max(left, box.left); top = Math.max(top, box.top); right = Math.min(right, box.right); bottom = Math.min(bottom, box.bottom);
    }
    const box = { left: Math.max(left, 0), top: Math.max(top, 0), right: Math.min(right, innerWidth), bottom: Math.min(bottom, innerHeight) };
    return { ...box, own, scrolls, share: Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top) / Math.max(1, own.width * own.height) };
  };
  /** The colour behind an element; null when a picture, a gradient or the canvas lies there. */
  const colourBehind = (from) => {
    const layers = [];
    for (let up = from; up; up = up.parentElement) {
      const style = getComputedStyle(up);
      if (style.backgroundImage !== "none") return null;
      const colour = parseColour(style.backgroundColor);
      if (!colour) return null;
      if (colour[3] > 0) layers.push(colour);
      if (colour[3] >= 1) return layers.reduceRight((below, layer) => laidOver(layer, below));
      if (style.position === "fixed" && document.querySelector("canvas")) return null;
    }
    return layers.reduceRight((below, layer) => laidOver(layer, below), [255, 255, 255, 1]);
  };
  const box = ({ width, height }) => `${Math.round(width)}x${Math.round(height)}`;

  const smallText = [], paleText = [], cutText = [], overlappingText = [], unknownBackground = [], sizes = {}, lines = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), seen = new Set();
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement, words = walker.currentNode.textContent.trim();
    if (!words || !element || seen.has(element) || !shown(element) || element.closest("script, style, noscript, svg, .sr-only, .visually-hidden")) continue;
    seen.add(element);
    const visible = visibleBox(element), style = getComputedStyle(element);
    if (visible.own.width < 2 || visible.own.height < 2 || visible.share === 0) continue;
    const px = Math.round(Number.parseFloat(style.fontSize) * 10) / 10, entry = { words: words.replace(/\s+/g, " ").slice(0, 60), at: place(element) };
    sizes[px] = (sizes[px] ?? 0) + 1;
    if (px < rules.textMinPx) smallText.push({ ...entry, px });
    const colour = parseColour(style.color), behind = colourBehind(element);
    if (!behind || !colour) unknownBackground.push(entry);
    else {
      const contrast = contrastRatio(laidOver(colour, behind), behind);
      if (contrast < rules.textContrastMin) paleText.push({ ...entry, contrast: Math.round(contrast * 10) / 10 });
    }
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    for (const whole of range.getClientRects()) {
      const line = { left: Math.max(whole.left, visible.left), top: Math.max(whole.top, visible.top), right: Math.min(whole.right, visible.right), bottom: Math.min(whole.bottom, visible.bottom) };
      // Only what one really sees: a text below a panel does not count.
      const top = document.elementFromPoint((line.left + line.right) / 2, (line.top + line.bottom) / 2);
      if (line.right - line.left > 2 && line.bottom - line.top > 2 && top && (top === element || top.contains(element) || element.contains(top))) lines.push({ element, line, words: entry.words, at: entry.at });
    }
    if (element.scrollWidth > element.clientWidth + 1 && /(hidden|clip)/.test(style.overflowX) && element.clientWidth > 0) cutText.push({ ...entry, shownPx: element.clientWidth, neededPx: element.scrollWidth });
  }

  lines.forEach((one, index) => {
    for (const other of lines.slice(index + 1)) {
      if (one.element === other.element || !textsOverlap(one.line, other.line)) continue;
      overlappingText.push({ first: one.words, second: other.words, at: one.at });
    }
  });

  const controls = [...document.querySelectorAll(CONTROLS)].filter(shown).map((element) => ({ element, visible: visibleBox(element) })).filter(({ visible }) => visible.own.width > 1 && visible.own.height > 1);
  const smallTargets = [], tooClose = [], covered = [], outside = [], noName = [], iconOnly = [], paleControls = [];
  let scrolledAway = 0;
  for (const { element, visible } of controls) {
    const entry = { name: label(element) || "(no name)", at: place(element), size: box(visible.own) };
    if (visible.share === 0) { if (visible.scrolls) scrolledAway += 1; else outside.push(entry); continue; }
    if (visible.share < 0.95 && !visible.scrolls) outside.push({ ...entry, visiblePercent: Math.round(visible.share * 100) });
    // A tick box is pressed through its words too.
    const target = element.closest("label")?.getBoundingClientRect() ?? visible.own;
    if (target.width < rules.targetMinPx || target.height < rules.targetMinPx) smallTargets.push({ ...entry, size: box(target) });
    if (!label(element) && !element.labels?.length && !element.getAttribute("aria-labelledby")) noName.push(entry);
    else if (!/^(input|select|textarea)$/i.test(element.tagName) && !element.innerText.trim()) iconOnly.push(entry);
    const points = [[0.5, 0.5], [0.2, 0.3], [0.8, 0.3], [0.2, 0.7], [0.8, 0.7]].map(([u, v]) => document.elementFromPoint(visible.left + (visible.right - visible.left) * u, visible.top + (visible.bottom - visible.top) * v));
    const blockers = points.filter((hit) => hit && !element.contains(hit) && !hit.contains(element) && !element.closest("label")?.contains(hit));
    if (blockers.length) covered.push({ ...entry, coveredPoints: `${blockers.length} of 5`, by: place(blockers[0]) });
    const style = getComputedStyle(element), panel = element.parentElement && colourBehind(element.parentElement), fill = colourBehind(element), edge = parseColour(style.borderTopColor);
    if (panel && fill && /^(button|input|select|textarea)$/i.test(element.tagName)) {
      // A field can carry its edge on the box right around it, with an icon beside the words.
      const around = /^(input|select|textarea)$/i.test(element.tagName) ? element.parentElement : null, holds = around && around.getBoundingClientRect().height - visible.own.height <= 12 && around.parentElement && colourBehind(around.parentElement), aroundStyle = holds && getComputedStyle(around), aroundEdge = holds && parseColour(aroundStyle.borderTopColor);
      const best = Math.max(aroundEdge && Number.parseFloat(aroundStyle.borderTopWidth) >= 1 ? contrastRatio(laidOver(aroundEdge, holds), holds) : 1, contrastRatio(fill, panel), edge && Number.parseFloat(style.borderTopWidth) >= 1 ? contrastRatio(laidOver(edge, panel), panel) : 1);
      if (best < rules.controlContrastMin) paleControls.push({ ...entry, contrast: Math.round(best * 10) / 10 });
    }
  }
  const pressable = controls.filter(({ visible }) => visible.share > 0);
  pressable.forEach(({ element, visible }, index) => {
    for (const other of pressable.slice(index + 1)) {
      if (element.contains(other.element) || other.element.contains(element)) continue;
      const gap = targetGap(visible, other.visible);
      if (gap < rules.targetGapMinPx) tooClose.push({ first: label(element), second: label(other.element), gapPx: Math.round(gap), at: place(element) });
    }
  });

  const lists = { smallText, paleText, cutText, overlappingText, unknownBackground, smallTargets, tooClose, covered, outside, noName, iconOnly, paleControls };
  return {
    window: `${innerWidth}x${innerHeight}`, pageScrollsSideways: document.documentElement.scrollWidth > innerWidth + 1,
    texts: Object.values(sizes).reduce((sum, count) => sum + count, 0), controls: pressable.length, controlsScrolledAway: scrolledAway, textSizesPx: sizes,
    counts: Object.fromEntries(Object.entries(lists).map(([name, list]) => [name, list.length])),
    ...Object.fromEntries(Object.entries(lists).map(([name, list]) => [name, list.slice(0, rules.listMax)])),
  };
}
