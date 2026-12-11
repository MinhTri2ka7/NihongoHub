"use client";

import Link from "next/link";
import { LearningScene } from "@/components/shared/learning-scene";
import { VocabularyPracticePath } from "../components/vocabulary-practice-path";
import { VocabularyRequestState } from "../components/vocabulary-request-state";
import { VocabularyLoadMore } from "../components/vocabulary-load-more";
import { useVocabularyTopic } from "../hooks/use-vocabulary-topic";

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

  if (loading)
    return (
      <main
        className="vocabulary-content vocabulary-topic-content"
        id="main-content"
      >
        <VocabularyRequestState
          status="loading"
          variant="topic"
          label="Đang tải thông tin chủ đề và các chặng luyện tập"
        />
      </main>
    );
  if (notFound)
    return (
      <main
        className="vocabulary-content vocabulary-topic-content"
        id="main-content"
      >
        <Link className="vocabulary-back-link" href="/vocabulary">
          ← Từ vựng
        </Link>
        <p className="vocabulary-empty" role="status">
          Không tìm thấy chủ đề này.
        </p>
      </main>
    );
  if (error || !topic)
    return (
      <main
        className="vocabulary-content vocabulary-topic-content"
        id="main-content"
      >
        <Link className="vocabulary-back-link" href="/vocabulary">
          ← Từ vựng
        </Link>
        <VocabularyRequestState
          status="error"
          variant="topic"
          message={error || "Chưa tải được chủ đề."}
          onRetry={retry}
        />
      </main>
    );

  const learnedPercent =
    topic.wordCount > 0
      ? Math.min(100, Math.round((topic.masteredWords / topic.wordCount) * 100))
      : 0;
  const hasWords = topic.wordCount > 0;
  const levelLabel = topic.levels.join(" · ") || "Chưa phân cấp";

  return (
    <main
      className="vocabulary-content vocabulary-topic-content"
      id="main-content"
    >
      <Link className="vocabulary-back-link" href="/vocabulary">
        ← Từ vựng
      </Link>
      <section
        className="vocabulary-topic-hero"
        aria-labelledby="vocabulary-topic-title"
      >
        <div className="vocabulary-topic-hero-copy">
          <div className="vocabulary-topic-kicker">
            <span className="vocabulary-level-badge">{levelLabel}</span>
          </div>
          <h1 id="vocabulary-topic-title">{topic.name}</h1>
          {topic.description && (
            <p className="vocabulary-topic-description">{topic.description}</p>
          )}
          <div
            className="vocabulary-topic-meta"
            aria-label={`${topic.wordCount} từ, ${topic.practiceStageCount} chặng luyện tập`}
          >
            <span>
              <strong>{topic.wordCount}</strong> từ vựng
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong>{topic.practiceStageCount}</strong> chặng luyện tập
            </span>
          </div>
          <div className="vocabulary-hero-progress">
            <div className="vocabulary-hero-progress-copy">
              <div>
                <strong>
                  {topic.masteredWords}
                  <small>/{topic.wordCount}</small>
                </strong>
                <span>TỪ ĐÃ THUỘC</span>
              </div>
              {!hasWords && <p>Chủ đề chưa có từ vựng</p>}
            </div>
            {hasWords && (
              <div
                className="vocabulary-hero-progress-track"
                role="progressbar"
                aria-label={`${topic.masteredWords} trên ${topic.wordCount} từ đã thuộc`}
                aria-valuemin={0}
                aria-valuemax={topic.wordCount}
                aria-valuenow={topic.masteredWords}
                aria-valuetext={`${topic.masteredWords} trên ${topic.wordCount} từ đã thuộc`}
              >
                <span style={{ width: `${learnedPercent}%` }} />
              </div>
            )}
          </div>
        </div>
        <div className="vocabulary-topic-art" aria-hidden="true">
          <LearningScene />
        </div>
      </section>
      <VocabularyPracticePath
        topicName={topic.name}
        slug={slug}
        isEnrolled={topic.isEnrolled}
        stages={topic.stages.items}
        totalCount={topic.practiceStageCount}
        loadMoreIndex={Math.min(
          topic.stages.items.length - 1,
          Math.max(0, topic.stages.items.length - topic.stages.limit) + 19,
        )}
        canLoadMore={topic.stages.hasMore && !loadingMore && !loadMoreError}
        onLoadMore={loadMoreStages}
      />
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
