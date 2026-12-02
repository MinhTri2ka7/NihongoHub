import type { VocabularyFilter } from '../vocabulary.types';

const filters: { id: VocabularyFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'N5', label: 'N5' },
  { id: 'N4', label: 'N4' },
  { id: 'studying', label: 'Đang học' },
];

export function VocabularyFilters({ value, onChange }: {
  value: VocabularyFilter;
  onChange: (filter: VocabularyFilter) => void;
}) {
  return (
    <div className="vocabulary-filters" role="group" aria-label="Lọc chủ đề từ vựng">
      {filters.map((filter) => (
        <button
          key={filter.id}
          type="button"
          className={value === filter.id ? 'is-active' : ''}
          aria-pressed={value === filter.id}
          onClick={() => onChange(filter.id)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
