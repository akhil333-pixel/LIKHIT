import { useState, useEffect, useRef, useCallback } from 'react';
import TypewriterEffect from './TypewriterEffect';

/**
 * DocumentPreview — renders generated agreement HTML in a realistic A4 legal-document sheet.
 *
 * Props:
 *  - content        (string) HTML content of the document
 *  - animate        (boolean) whether to use typewriter animation on first load
 *  - onFieldClick   (key) => void — called when an inline unfilled [field_key] badge is clicked
 */
export default function DocumentPreview({ content = '', animate = true, onFieldClick }) {
  const [animationDone, setAnimationDone] = useState(!animate);
  const containerRef = useRef(null);

  useEffect(() => {
    setAnimationDone(!animate);
  }, [content, animate]);

  const handleAnimationComplete = useCallback(() => {
    setAnimationDone(true);
  }, []);

  const handleClick = useCallback(
    (e) => {
      const target = e.target.closest('[data-field]');
      if (target && onFieldClick) {
        onFieldClick(target.dataset.field);
      }
    },
    [onFieldClick]
  );

  if (!content) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
        <p className="text-sm">No document preview available.</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      className="print-area bg-white shadow-xl rounded-lg border border-gray-200 mx-auto p-6 sm:p-10 md:p-[20mm]"
      style={{
        maxWidth: '210mm',
        minHeight: '297mm',
      }}
    >
      {animate && !animationDone ? (
        <TypewriterEffect
          text={content}
          onComplete={handleAnimationComplete}
        />
      ) : (
        <div
          className="legal-doc"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      )}
    </div>
  );
}
