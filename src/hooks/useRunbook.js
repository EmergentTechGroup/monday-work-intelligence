import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * Live search over the runbook page. Each section registers its own text on mount, so the
 * filter matches what is really rendered, and body matches are highlighted with the
 * browser's highlight API rather than by rewriting the DOM.
 */
export default function useRunbookSearch() {
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);
  const texts = useRef({});
  const pageRef = useRef(null);
  const needle = query.trim().toLowerCase();

  const register = useCallback((id, text) => {
    texts.current[id] = text;
  }, []);

  useEffect(() => {
    setReady(true);
  }, []);

  const hits = useMemo(() => {
    if (!needle) return null;
    const ids = new Set();
    for (const [id, text] of Object.entries(texts.current)) {
      if (text.toLowerCase().includes(needle)) ids.add(id);
    }
    return ids;
  }, [needle, ready]);

  const sectionCount = Object.keys(texts.current).length;

  useEffect(() => {
    if (!needle || !ready || !pageRef.current) return undefined;
    if (!window.CSS || !window.CSS.highlights || !window.Highlight) return;

    const ranges = [];
    const walker = document.createTreeWalker(pageRef.current, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    let node = walker.nextNode();
    while (node && ranges.length < 400) {
      const lower = node.nodeValue.toLowerCase();
      let cursor = 0;
      while (ranges.length < 400) {
        const at = lower.indexOf(needle, cursor);
        if (at === -1) break;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + needle.length);
        ranges.push(range);
        cursor = at + needle.length;
      }
      node = walker.nextNode();
    }

    if (!ranges.length) return;
    window.CSS.highlights.set("runbook-match", new window.Highlight(...ranges));
    return () => window.CSS.highlights.delete("runbook-match");
  }, [needle, ready]);

  return { query, setQuery, needle, matched: hits, total: sectionCount, register, pageRef };
}