export function QuizPagination({
  page,
  pageCount,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;

  return (
    <nav className="quiz-pagination" aria-label="Phân trang danh sách quiz">
      <button type="button" onClick={() => onPageChange(page - 1)} disabled={page === 1}>
        ← Trước
      </button>
      <div className="quiz-pagination-pages">
        {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
          <button
            type="button"
            key={pageNumber}
            onClick={() => onPageChange(pageNumber)}
            aria-current={pageNumber === page ? 'page' : undefined}
            aria-label={`Trang ${pageNumber}`}
          >
            {pageNumber}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => onPageChange(page + 1)} disabled={page === pageCount}>
        Sau →
      </button>
    </nav>
  );
}
