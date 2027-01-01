import { useState, useEffect, useRef, useCallback, useMemo } from 'react';

/**
 * TypewriterEffect — smoothly reveals HTML content block-by-block / char-by-char
 * WITHOUT emitting empty future HTML tags or slicing HTML entities (like &amp;).
 *
 * Uses DOM tree cloning so headings, tables, bold text, borders, and placeholders
 * only appear once their content actually starts typing.
 */
export default function TypewriterEffect({ text = '', onComplete }) {
  const [displayedLength, setDisplayedLength] = useState(0);
  const [done, setDone] = useState(false);
  const rafRef = useRef(null);
  const lastTimeRef = useRef(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Parse once into an off-screen template container and count total text characters
  const parsed = useMemo(() => {
    const tmp = document.createElement('div');
    tmp.innerHTML = text || '';
    const totalLen = (tmp.textContent || '').length;
    return { root: tmp, totalLen };
  }, [text]);

  useEffect(() => {
    setDisplayedLength(0);
    setDone(false);
    lastTimeRef.current = 0;
  }, [text]);

  useEffect(() => {
    if (done || !text) return;

    const { totalLen } = parsed;
    if (totalLen === 0) {
      setDone(true);
      onCompleteRef.current?.();
      return;
    }

    const targetDurationMs = Math.min(3000, Math.max(1200, totalLen * 1.5));

    const step = (timestamp) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const elapsed = timestamp - lastTimeRef.current;
      const progress = Math.min(elapsed / targetDurationMs, 1);
      const charsToShow = Math.min(Math.floor(progress * totalLen), totalLen);

      setDisplayedLength(charsToShow);

      if (charsToShow >= totalLen) {
        setDone(true);
        onCompleteRef.current?.();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [text, parsed, done]);

  const skip = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setDisplayedLength(parsed.totalLen);
    setDone(true);
    onCompleteRef.current?.();
  }, [parsed.totalLen]);

  // Build truncated DOM HTML containing ONLY nodes reached by displayedLength
  const visibleHtml = useMemo(() => {
    if (done) return text;
    if (displayedLength <= 0) return '';

    let remaining = displayedLength;

    function cloneTruncated(node) {
      if (remaining <= 0) return null;

      if (node.nodeType === Node.TEXT_NODE) {
        const str = node.textContent || '';
        if (str.length === 0) return null;
        if (str.length <= remaining) {
          remaining -= str.length;
          return document.createTextNode(str);
        }
        const slice = str.slice(0, remaining);
        remaining = 0;
        return document.createTextNode(slice);
      }

      if (node.nodeType === Node.ELEMENT_NODE) {
        // Keep void/decorative elements only if we've reached past them
        const clone = node.cloneNode(false);
        const childNodes = node.childNodes;
        for (let i = 0; i < childNodes.length; i++) {
          if (remaining <= 0) break;
          const childClone = cloneTruncated(childNodes[i]);
          if (childClone) clone.appendChild(childClone);
        }
        return clone.childNodes.length > 0 ? clone : null;
      }

      return null;
    }

    const out = document.createElement('div');
    const children = parsed.root.childNodes;
    for (let i = 0; i < children.length; i++) {
      if (remaining <= 0) break;
      const cloned = cloneTruncated(children[i]);
      if (cloned) out.appendChild(cloned);
    }
    return out.innerHTML;
  }, [text, parsed, displayedLength, done]);

  return (
    <div className="relative">
      <div
        className="legal-doc"
        dangerouslySetInnerHTML={{ __html: visibleHtml }}
      />
      {!done && (
        <div className="no-print flex items-center gap-3 mt-4">
          <span className="typewriter-cursor" />
          <button
            type="button"
            onClick={skip}
            className="text-xs font-medium text-primary-600 hover:text-primary-800 underline underline-offset-2 transition-colors cursor-pointer"
          >
            Skip animation
          </button>
        </div>
      )}
    </div>
  );
}
