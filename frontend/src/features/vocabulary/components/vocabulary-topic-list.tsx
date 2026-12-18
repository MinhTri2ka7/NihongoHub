import Link from "next/link";
import { Fragment } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LearningIcon } from "@/components/ui/learning-icon";
import { ScrollLoadTrigger } from "@/components/shared/scroll-load-trigger";
import { useEnrollVocabularyTopic } from "../hooks/use-enroll-vocabulary-topic";
import type {
  VocabularyTopic,
  VocabularyTopicEnrollment,
} from "../vocabulary.types";

function VocabularyTopicRow({
  topic,
  onEnrolled,
}: {
  topic: VocabularyTopic;
  onEnrolled: (slug: string, enrollment: VocabularyTopicEnrollment) => void;
}) {
  const router = useRouter();
  const { enroll, pending, error } = useEnrollVocabularyTopic(topic.slug);
  const href = `/vocabulary/${topic.slug}`;

  async function handleEnroll() {
    const result = await enroll();
    if (result?.isEnrolled) {
      onEnrolled(topic.slug, result);
      router.push(href);
    }
  }

  return (
    <article className="vocabulary-row">
      <span
        className={`vocabulary-glyph${topic.masteredWords ? " is-started" : ""}`}
        aria-hidden="true"
      >
        <LearningIcon name="vocabulary" />
      </span>
      <Link
        className="vocabulary-topic-copy"
        href={href}
        aria-label={`Mở chủ đề ${topic.name}`}
      >
        <strong>{topic.name}</strong>
        <span>
          {topic.levels.join(" · ") || "Chưa phân cấp"} <i>·</i>{" "}
          {topic.practiceStageCount} chặng <i>·</i> {topic.wordCount} từ
        </span>
        {topic.isEnrolled && (
          <span className="vocabulary-current-stage">
            {topic.currentStage
              ? `Đang học chặng ${topic.currentStage.stageNumber}`
              : "Đã hoàn thành chủ đề"}
          </span>
        )}
      </Link>
      {topic.wordCount > 0 ? (
        <span className="vocabulary-topic-progress">
          <strong>
            {topic.masteredWords}/{topic.wordCount} từ đã thuộc
          </strong>
          <span
            className="vocabulary-progress-track"
            role="progressbar"
            aria-label={`${topic.masteredWords} trên ${topic.wordCount} từ đã thuộc trong ${topic.name}`}
            aria-valuemin={0}
            aria-valuemax={topic.wordCount}
            aria-valuenow={topic.masteredWords}
            aria-valuetext={`${topic.masteredWords} trên ${topic.wordCount} từ đã thuộc`}
          >
            <span
              style={{
                width: `${Math.round((topic.masteredWords / topic.wordCount) * 100)}%`,
              }}
            />
          </span>
        </span>
      ) : (
        <span
          className="vocabulary-topic-progress is-empty"
          aria-hidden="true"
        />
      )}
      <div className="vocabulary-topic-actions">
        {topic.isEnrolled ? (
          <Button
            type="button"
            className="vocabulary-enroll-button"
            onClick={() => router.push(href)}
          >
            {topic.currentStage ? "Tiếp tục học" : "Mở chủ đề"}
          </Button>
        ) : (
          <Button
            type="button"
            className="vocabulary-enroll-button"
            pending={pending}
            onClick={handleEnroll}
            aria-label={`Đăng ký học ${topic.name}`}
          >
            Đăng ký học
          </Button>
        )}
        {error && (
          <span className="vocabulary-topic-action-error" role="alert">
            {error}
          </span>
        )}
      </div>
    </article>
  );
}

export function VocabularyTopicList({
  topics,
  onEnrolled,
  loadMoreIndex,
  canLoadMore,
  onLoadMore,
}: {
  topics: VocabularyTopic[];
  onEnrolled: (slug: string, enrollment: VocabularyTopicEnrollment) => void;
  loadMoreIndex: number;
  canLoadMore: boolean;
  onLoadMore: () => void;
}) {
  if (topics.length === 0) {
    return (
      <p className="vocabulary-empty" role="status">
        Không tìm thấy chủ đề phù hợp. Thử từ khóa hoặc bộ lọc khác nhé.
      </p>
    );
  }

  return (
    <ul className="vocabulary-list" aria-label="Danh sách chủ đề từ vựng">
      {topics.map((topic, index) => (
        <Fragment key={topic.id}>
          <li>
            <VocabularyTopicRow topic={topic} onEnrolled={onEnrolled} />
          </li>
          {index === loadMoreIndex && canLoadMore && (
            <li aria-hidden="true" style={{ height: 1, listStyle: "none" }}>
              <ScrollLoadTrigger enabled={canLoadMore} onLoad={onLoadMore} />
            </li>
          )}
        </Fragment>
      ))}
    </ul>
  );
}
