import type { Page } from "@playwright/test";

/** Finds texts that lie on top of each other, leave their box, or leave the screen.
    It runs in the page and returns one line for each problem. */
export const layoutProblems = (page: Page) =>
  page.evaluate(() => {
    type Piece = { text: string; el: Element; r: DOMRect; layer: Element | null };
    /** Bars that stay in place lie above the page on purpose. Only texts of the same layer are compared. */
    const layerOf = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(e).position) || e.tagName === "DIALOG") return e;
      return null;
    };
    /** The part of a box that can be seen: areas that scroll or cut off hide the rest. */
    const hidden = (el: Element, r: DOMRect) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const style = getComputedStyle(e);
        if (style.overflowX === "visible" && style.overflowY === "visible") continue;
        const box = e.getBoundingClientRect();
        if (r.right <= box.left + 1 || r.left >= box.right - 1 || r.bottom <= box.top + 1 || r.top >= box.bottom - 1) return true;
      }
      return false;
    };
    const pieces: Piece[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const el = node.parentElement!;
      const text = node.textContent!.trim();
      if (!text || ["SCRIPT", "STYLE", "OPTION", "NOSCRIPT"].includes(el.tagName) || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const layer = layerOf(el);
      // Fonts keep free space above and below the letters. The visible part is about the middle 56%.
      for (const r of range.getClientRects()) if (r.width > 2 && r.height > 4 && !hidden(el, r)) pieces.push({ text: text.slice(0, 40), el, r: new DOMRect(r.x, r.y + r.height * 0.22, r.width, r.height * 0.56), layer });
    }
    const out = new Set<string>();
    const wide = document.documentElement.clientWidth;
    for (const p of pieces) {
      const scrolls = p.el.closest(".overflow-x-auto"); // tables may be wider than a phone
      if (!scrolls && (p.r.left < -1 || p.r.right > wide + 1)) out.add(`outside the screen: "${p.text}"`);
      const box = p.el.closest("button, a.press, .box, .bar, dialog, td, th")?.getBoundingClientRect();
      if (!scrolls && box && (p.r.left < box.left - 2 || p.r.right > box.right + 2)) out.add(`outside its box: "${p.text}"`);
    }
    // menus and buttons are no text, but they can push a page out of the screen, too
    for (const el of document.querySelectorAll("select, input, textarea, button, video")) {
      const r = el.getBoundingClientRect();
      if (r.width > 2 && r.right > wide + 1 && !el.closest(".overflow-x-auto") && el.checkVisibility()) out.add(`outside the screen: <${el.tagName.toLowerCase()}> ${el.textContent!.trim().slice(0, 30)}`);
    }
    pieces.sort((a, b) => a.r.top - b.r.top);
    for (let i = 0; i < pieces.length; i++)
      for (let k = i + 1; k < pieces.length && pieces[k].r.top < pieces[i].r.bottom; k++) {
        const [a, b] = [pieces[i], pieces[k]];
        if (a.layer !== b.layer) continue;
        const across = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const down = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (across > 3 && down > 2) out.add(`on top of each other: "${a.text}" and "${b.text}"`);
      }
    return [...out];
  });
