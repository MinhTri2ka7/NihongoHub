"use client";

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
  if (!hasMore && !loading && !error) return null;

  return (
    <div className="vocabulary-load-more">
      {loading ? (
        <p role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" /> Đang tải thêm {label}
          ...
        </p>
      ) : error ? (
        <div role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>
            Thử tải lại
          </button>
        </div>
      ) : (
        <button type="button" onClick={onLoadMore}>
          Tải thêm
        </button>
      )}
    </div>
  );
}
