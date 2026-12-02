'use client';

import { useEffect, useRef } from 'react';

type VocabularyLoadMoreProps = {
  hasMore: boolean;
  loading: boolean;
  error: string;
  onLoadMore: () => void;
  onRetry: () => void;
  label: string;
};

export function VocabularyLoadMore({
  hasMore,
  loading,
  error,
  onLoadMore,
  onRetry,
  label,
}: VocabularyLoadMoreProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = sentinelRef.current;
    if (!target || !hasMore || loading || error || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) onLoadMore();
      },
      { rootMargin: '280px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [error, hasMore, loading, onLoadMore]);

  if (!hasMore && !loading && !error) return null;

  return (
    <div className="vocabulary-load-more" ref={sentinelRef}>
      {loading ? (
        <p role="status" aria-live="polite"><span className="spinner" aria-hidden="true" /> Đang tải thêm {label}...</p>
      ) : error ? (
        <div role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Thử tải lại</button>
        </div>
      ) : (
        <button type="button" onClick={onLoadMore}>Tải thêm</button>
      )}
    </div>
  );
}
