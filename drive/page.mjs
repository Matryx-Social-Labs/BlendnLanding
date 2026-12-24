// What runs inside the page. scrollThrough, markSections and bringIntoView are the ones the pictures of 22 December were taken with.
export async function scrollThrough() {
  for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.7) {
    scrollTo({ top: y, behavior: "instant" });
    await new Promise((done) => setTimeout(done, 200));
  }
  await document.fonts.ready;
  const images = [...document.images].filter((img) => img.getClientRects().length);
  await Promise.race([Promise.all(images.map((img) => img.decode().catch(() => {}))), new Promise((done) => setTimeout(done, 10_000))]);
  scrollTo({ top: 0, behavior: "instant" });
  return [
    ...images.filter((img) => !img.naturalWidth).map((img) => `blank image ${img.currentSrc || img.src}`),
    ...[...document.fonts].filter((font) => font.status === "error").map((font) => `font failed ${font.family}`),
  ];
}

// A section is an outermost section, article, header or footer. A <main> with fewer than two of them is one section.
export function markSections() {
  const parts = "section, article, header, footer";
  const main = document.querySelector("main");
  const outer = [...document.querySelectorAll(parts)].filter((el) => !el.parentElement.closest(parts));
  const isDocument = main && outer.filter((el) => main.contains(el)).length < 2;
  const picked = isDocument ? [main, ...outer.filter((el) => !main.contains(el))] : outer;
  for (const el of picked.length ? picked : [document.body]) el.dataset.shot = "";
  for (const el of document.querySelectorAll("body *")) if (getComputedStyle(el).position === "fixed") el.dataset.shotFixed = "";
  return { x: 0, y: 0, width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight };
}

export async function bringIntoView(el, settleMs) {
  el.scrollIntoView({ block: el.offsetHeight > innerHeight ? "start" : "center", behavior: "instant" });
  // A pinned section plays as its wrapper scrolls past: picture it at the end, with everything drawn.
  if (getComputedStyle(el).position === "sticky") scrollTo({ top: scrollY + el.parentElement.getBoundingClientRect().bottom - innerHeight, behavior: "instant" });
  await new Promise((done) => setTimeout(done, settleMs));
  const box = el.getBoundingClientRect();
  return {
    rect: { x: Math.floor(box.x + scrollX), y: Math.floor(box.y + scrollY), width: Math.ceil(box.width), height: Math.ceil(box.height) },
    isFixed: Boolean(el.closest("[data-shot-fixed]")),
    name: el.id || el.tagName.toLowerCase(),
  };
}

// The page's own facts: its width against the screen's, headings, landmarks, forms, links, ids, and targets under 24 by 24 px.
export function facts() {
  const html = document.documentElement;
  const words = (el) => (el.getAttribute("aria-label") || el.innerText || el.querySelector("img")?.alt || "").replace(/\s+/g, " ").trim().slice(0, 60);
  const drawn = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest("[inert], [aria-hidden=true]") && el.getClientRects().length;
  return {
    title: document.title,
    wider: html.scrollWidth - html.clientWidth,
    headings: [...document.querySelectorAll("h1, h2, h3, h4")].map((h) => `${h.tagName.toLowerCase()} ${words(h)}`),
    landmarks: ["header", "nav", "main", "footer"].filter((tag) => document.querySelector(tag)),
    forms: document.querySelectorAll("form, input:not([type=hidden]), textarea, select").length,
    links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
    ids: [...document.querySelectorAll("[id]")].map((el) => el.id),
    small: [...document.querySelectorAll("a[href], button, [role=button], [tabindex='0']")]
      .filter((el) => drawn(el) && getComputedStyle(el).display !== "inline")
      .map((el) => [el.getBoundingClientRect(), words(el)])
      .filter(([box]) => box.width > 1 && (box.width < 24 || box.height < 24))
      .map(([box, name]) => `"${name}" ${Math.round(box.width)}x${Math.round(box.height)}`),
  };
}

// Who has the focus after a Tab: its name, whether a ring is drawn, and whether it can be seen.
export function focused() {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  window.walked ??= new Set();
  const again = window.walked.has(el);
  window.walked.add(el);
  const style = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  const at = document.elementFromPoint(box.x + box.width / 2, box.y + Math.min(box.height / 2, innerHeight - box.y - 1));
  const ring = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0 && !/^(transparent|rgba\(.*, 0\))$/.test(style.outlineColor);
  return {
    again,
    tag: el.tagName.toLowerCase() + (el.getAttribute("role") ? `[${el.getAttribute("role")}]` : ""),
    name: (el.getAttribute("aria-label") || el.innerText || el.querySelector("img")?.alt || "").replace(/\s+/g, " ").trim().slice(0, 70),
    where: el.closest("#mobile-menu") ? "menu" : (el.closest("section[id], header, footer")?.id || el.closest("header, footer, main")?.tagName.toLowerCase() || "page"),
    href: el.getAttribute("href"),
    ring: ring ? `${style.outlineWidth} ${style.outlineColor}` : style.boxShadow !== "none" ? `no outline, a shadow: ${style.boxShadow.slice(0, 80)}` : "",
    inView: box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth,
    seen: Boolean(at && (el.contains(at) || at.contains(el))),
    box: { x: box.x, y: box.y, width: box.width, height: box.height },
  };
}
