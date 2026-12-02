type VocabularySearchProps = {
  query: string;
  onQueryChange: (query: string) => void;
  onSearch: () => void;
};

export function VocabularySearch({ query, onQueryChange, onSearch }: VocabularySearchProps) {
  return (
    <form
      className="vocabulary-search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch();
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.5 4.5" />
      </svg>
      <label className="vocabulary-sr-only" htmlFor="vocabulary-query">Tìm theo chủ đề hoặc từ tiếng Nhật</label>
      <input
        id="vocabulary-query"
        type="search"
        placeholder="Tìm theo chủ đề hoặc từ tiếng Nhật"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
      <button type="submit">Tìm kiếm</button>
    </form>
  );
}
