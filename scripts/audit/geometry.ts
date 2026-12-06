import type { Page } from 'playwright-core';
export type Finding = { kind: string; target: string; detail: string };
/** Runs in the page. Uses individual text-line ranges, not overlapping ancestor boxes. */
export function inspectLayout(): {
  findings: Finding[];
  acceptedTruncations: number;
  controls: number;
} {
  const findings: Finding[] = [];
  let acceptedTruncations = 0,
    controls = 0;
  const vw = document.documentElement.clientWidth,
    vh = innerHeight;
  const name = (el: Element) =>
    (el.getAttribute('aria-label') || el.textContent?.trim() || el.tagName)
      .replace(/\s+/g, ' ')
      .slice(0, 100);
  const visible = (el: Element) => {
    const s = getComputedStyle(el),
      r = el.getBoundingClientRect();
    return (
      s.display !== 'none' &&
      s.visibility === 'visible' &&
      Number(s.opacity) > 0.02 &&
      r.width > 0 &&
      r.height > 0
    );
  };
  const overlays = [
    ...document.querySelectorAll(
      '[role=dialog],.dropdown,.toast,.sidebar-menu,.more-pages,.pinned-popover,.agent-menu,.server-menu,.rail-tooltip',
    ),
  ].filter(visible);
  const foreground = overlays.filter((el) => el.getAttribute('role') === 'dialog').at(-1);
  const inScope = (el: Element) =>
    !foreground || foreground.contains(el) || el.contains(foreground);
  const clippedRect = (el: Element, rect: DOMRect) => {
    let left = Math.max(0, rect.left),
      right = Math.min(vw, rect.right),
      top = Math.max(0, rect.top),
      bottom = Math.min(vh, rect.bottom);
    for (let p: Element | null = el; p; p = p.parentElement) {
      const s = getComputedStyle(p),
        r = p.getBoundingClientRect();
      if (/hidden|clip|auto|scroll/.test(s.overflowX)) {
        left = Math.max(left, r.left);
        right = Math.min(right, r.right);
      }
      if (/hidden|clip|auto|scroll/.test(s.overflowY)) {
        top = Math.max(top, r.top);
        bottom = Math.min(bottom, r.bottom);
      }
    }
    return { left, right, top, bottom };
  };
  const covered = (el: Element, x: number, y: number) => {
    const hit = document.elementFromPoint(x, y);
    return (
      !!hit &&
      hit !== el &&
      !el.contains(hit) &&
      !hit.contains(el) &&
      overlays.some((o) => o.contains(hit) && !o.contains(el))
    );
  };
  const seen = new Set<string>();
  const add = (kind: string, el: Element, detail: string) => {
    const key = kind + name(el) + detail;
    if (!seen.has(key)) {
      seen.add(key);
      findings.push({ kind, target: name(el), detail });
    }
  };
  if (document.documentElement.scrollWidth > vw + 1)
    add('page-scroll', document.documentElement, `${document.documentElement.scrollWidth} > ${vw}`);
  const texts: {
    el: Element;
    r: { left: number; right: number; top: number; bottom: number };
    text: string;
  }[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (!node.textContent?.trim()) continue;
    const el = node.parentElement!;
    if (
      !inScope(el) ||
      !visible(el) ||
      el.closest('svg,style,script,option,select,[aria-hidden=true]')
    )
      continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const raw of range.getClientRects()) {
      const r = clippedRect(el, raw);
      if (r.right - r.left < 2 || r.bottom - r.top < 2) continue;
      if (covered(el, (r.left + r.right) / 2, (r.top + r.bottom) / 2)) continue;
      texts.push({ el, r, text: node.textContent.trim().slice(0, 55) });
    }
  }
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i],
        b = texts[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left),
        y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 2 && y > 3) {
        // A long line can have an uncovered midpoint yet intersect an opaque popover at
        // its edge. Test the actual intersection; unrelated overlapping content still fails.
        const cx = (Math.max(a.r.left, b.r.left) + Math.min(a.r.right, b.r.right)) / 2,
          cy = (Math.max(a.r.top, b.r.top) + Math.min(a.r.bottom, b.r.bottom)) / 2;
        if (covered(a.el, cx, cy) || covered(b.el, cx, cy)) continue;
        add('text-overlap', a.el, `${a.text} / ${b.text}`);
      }
    }
  for (const el of document.querySelectorAll<HTMLElement>('body *')) {
    if (!visible(el) || !inScope(el) || el.closest('svg,[aria-hidden=true]')) continue;
    const s = getComputedStyle(el),
      r = el.getBoundingClientRect(),
      clip = clippedRect(el, r);
    const direct = [...el.childNodes].some(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
    );
    if (direct && !el.closest('.workflow-viewport'))
      for (const axis of ['x', 'y'] as const) {
        const outside =
          axis === 'x' ? r.left < -2 || r.right > vw + 2 : r.top < -2 || r.bottom > vh + 2;
        if (!outside) continue;
        let scrollable = false,
          truncated = false;
        for (let p: Element | null = el; p; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (
            /auto|scroll/.test(axis === 'x' ? ps.overflowX : ps.overflowY) &&
            (axis === 'x' ? p.scrollWidth > p.clientWidth + 2 : p.scrollHeight > p.clientHeight + 2)
          )
            scrollable = true;
          if (axis === 'x' && ps.textOverflow === 'ellipsis' && /hidden|clip/.test(ps.overflowX))
            truncated = true;
        }
        if (!scrollable && !truncated && !covered(el, Math.max(0, r.left), Math.max(0, r.top)))
          add(
            'outside-viewport',
            el,
            axis === 'x'
              ? `${Math.round(r.left)}..${Math.round(r.right)} / ${vw}`
              : `${Math.round(r.top)}..${Math.round(r.bottom)} / ${vh}`,
          );
      }
    if (clip.right - clip.left < 1 || clip.bottom - clip.top < 1) continue;
    if (
      direct &&
      el.scrollWidth > el.clientWidth + 2 &&
      /hidden|clip/.test(s.overflowX) &&
      !el.matches('input,textarea')
    ) {
      if (
        s.textOverflow === 'ellipsis' ||
        (!!s.webkitLineClamp && s.webkitLineClamp !== 'none' && s.webkitLineClamp !== '0')
      )
        acceptedTruncations++;
      else add('clipped-text', el, `content ${el.scrollWidth}px / box ${el.clientWidth}px`);
    }
    if (el.matches('button,[role=button],summary,input[type=checkbox],input[type=radio]')) {
      controls++;
      if (r.width < 23.5 || r.height < 23.5)
        add('small-target', el, `${Math.round(r.width)}×${Math.round(r.height)}`);
      const x = Math.max(0, Math.min(vw - 1, r.left + r.width / 2)),
        y = Math.max(0, Math.min(vh - 1, r.top + r.height / 2));
      const hit = document.elementFromPoint(x, y);
      if (
        x >= clip.left + 1 &&
        x < clip.right - 1 &&
        y >= clip.top + 1 &&
        y < clip.bottom - 1 &&
        hit &&
        hit !== el &&
        !el.contains(hit) &&
        !hit.contains(el) &&
        !covered(el, x, y)
      )
        add('covered-control', el, `covered by ${name(hit)}`);
    }
  }
  return { findings, acceptedTruncations, controls };
}
export async function auditPage(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate<ReturnType<typeof inspectLayout>>(
    `(()=>{const __name=(fn)=>fn;return (${inspectLayout.toString()})();})()`,
  );
}
