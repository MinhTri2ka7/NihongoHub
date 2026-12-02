'use client';

import Link from 'next/link';
import { VocabularyPracticePath } from '../components/vocabulary-practice-path';
import { VocabularyRequestState } from '../components/vocabulary-request-state';
import { VocabularyLoadMore } from '../components/vocabulary-load-more';
import { useVocabularyTopic } from '../hooks/use-vocabulary-topic';

export function VocabularyTopicPage({ slug }: { slug: string }) {
  const {
    topic,
    loading,
    error,
    notFound,
    retry,
    loadingMore,
    loadMoreError,
    loadMoreStages,
    retryLoadMore,
  } = useVocabularyTopic(slug);

  if (loading) return <main className="vocabulary-content vocabulary-topic-content" id="main-content"><VocabularyRequestState status="loading" variant="topic" label="Đang tải thông tin chủ đề và các chặng luyện tập" /></main>;
  if (notFound) return <main className="vocabulary-content vocabulary-topic-content" id="main-content"><Link className="vocabulary-back-link" href="/vocabulary">←  Từ vựng</Link><p className="vocabulary-empty" role="status">Không tìm thấy chủ đề này.</p></main>;
  if (error || !topic) return <main className="vocabulary-content vocabulary-topic-content" id="main-content"><Link className="vocabulary-back-link" href="/vocabulary">←  Từ vựng</Link><VocabularyRequestState status="error" variant="topic" message={error || 'Chưa tải được chủ đề.'} onRetry={retry} /></main>;

  const learnedPercent = topic.wordCount > 0 ? Math.min(100, Math.round((topic.masteredWords / topic.wordCount) * 100)) : 0;
  const hasWords = topic.wordCount > 0;
  const levelLabel = topic.levels.join(' · ') || 'Chưa phân cấp';

  return (
    <main className="vocabulary-content vocabulary-topic-content" id="main-content">
      <Link className="vocabulary-back-link" href="/vocabulary">←  Từ vựng</Link>
      <section className="vocabulary-topic-hero" aria-labelledby="vocabulary-topic-title">
        <div className="vocabulary-topic-hero-copy">
          <div className="vocabulary-topic-kicker">
            <span className="vocabulary-level-badge">{levelLabel}</span>
            <span>CHỦ ĐỀ TỪ VỰNG</span>
          </div>
          <h1 id="vocabulary-topic-title">{topic.name}</h1>
          <p className="vocabulary-topic-description">{topic.description || 'Ôn từng chặng ngắn để nhớ từ lâu hơn.'}</p>
          <div className="vocabulary-topic-meta" aria-label={`${topic.wordCount} từ, ${topic.practiceStageCount} chặng luyện tập`}>
            <span><strong>{topic.wordCount}</strong> từ vựng</span>
            <span aria-hidden="true">·</span>
            <span><strong>{topic.practiceStageCount}</strong> chặng luyện tập</span>
          </div>
          <div className="vocabulary-hero-progress">
            <div className="vocabulary-hero-progress-copy">
              <div>
                <strong>{topic.masteredWords}<small>/{topic.wordCount}</small></strong>
                <span>TỪ ĐÃ THUỘC</span>
              </div>
              <p>{!hasWords ? 'Chủ đề chưa có từ vựng' : topic.wordCount - topic.masteredWords > 0 ? `Còn ${topic.wordCount - topic.masteredWords} từ để thuộc hết chủ đề` : 'Bạn đã thuộc hết từ trong chủ đề'}</p>
            </div>
            {hasWords && <div
              className="vocabulary-hero-progress-track"
              role="progressbar"
              aria-label={`${topic.masteredWords} trên ${topic.wordCount} từ đã thuộc`}
              aria-valuemin={0}
              aria-valuemax={topic.wordCount}
              aria-valuenow={topic.masteredWords}
              aria-valuetext={`${topic.masteredWords} trên ${topic.wordCount} từ đã thuộc`}
            >
              <span style={{ width: `${learnedPercent}%` }} />
            </div>}
          </div>
        </div>
        <div className="vocabulary-topic-art" aria-hidden="true">
          <span className="vocabulary-topic-art-orbit vocabulary-topic-art-orbit-one" />
          <span className="vocabulary-topic-art-orbit vocabulary-topic-art-orbit-two" />
          <div className="vocabulary-topic-art-card">
            <span className="vocabulary-topic-art-label">TỪ VỰNG NHẬT BẢN</span>
            <strong>{topic.name.trim().charAt(0).toLocaleUpperCase()}</strong>
            <div className="vocabulary-topic-art-footer">
              <span>{topic.name.charAt(0).toLocaleUpperCase()}</span>
              <span>{levelLabel} · {topic.wordCount} TỪ</span>
            </div>
          </div>
        </div>
      </section>
      <VocabularyPracticePath topicName={topic.name} stages={topic.stages.items} totalCount={topic.practiceStageCount} />
      <VocabularyLoadMore
        hasMore={topic.stages.hasMore}
        loading={loadingMore}
        error={loadMoreError}
        onLoadMore={loadMoreStages}
        onRetry={retryLoadMore}
        label="chặng luyện tập"
      />
    </main>
  );
}
