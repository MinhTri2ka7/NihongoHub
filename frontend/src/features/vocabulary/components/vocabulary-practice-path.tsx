import Link from "next/link";
import { Fragment } from "react";
import {
  LearningIcon,
  type LearningIconName,
} from "@/components/ui/learning-icon";
import { ScrollLoadTrigger } from "@/components/shared/scroll-load-trigger";
import type { VocabularyPracticeStage } from "../vocabulary.types";

const gamePreviews: { name: LearningIconName; label: string }[] = [
  { name: "quizzes", label: "Chọn nghĩa" },
  { name: "listening", label: "Nghe chọn" },
  { name: "matching", label: "Ghép nối" },
  { name: "drag", label: "Kéo vào nghĩa" },
  { name: "memory", label: "Tìm cặp trí nhớ" },
];

function StageSymbol({ stage }: { stage: VocabularyPracticeStage }) {
  if (stage.status === "completed") {
    return (
      <span className="vocabulary-stage-symbol" aria-hidden="true">
        ✓
      </span>
    );
  }
  if (stage.status === "locked") {
    return (
      <span className="vocabulary-stage-symbol is-locked" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <rect x="5" y="10" width="14" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      </span>
    );
  }
  return (
    <span className="vocabulary-stage-number" aria-hidden="true">
      {stage.stageNumber}
    </span>
  );
}

export function VocabularyPracticePath({
  topicName,
  slug,
  isEnrolled,
  stages: sourceStages,
  totalCount,
  loadMoreIndex,
  canLoadMore,
  onLoadMore,
}: {
  topicName: string;
  slug: string;
  isEnrolled: boolean;
  stages: VocabularyPracticeStage[];
  totalCount: number;
  loadMoreIndex: number;
  canLoadMore: boolean;
  onLoadMore: () => void;
}) {
  const stages = [...sourceStages]
    .sort((left, right) => left.stageNumber - right.stageNumber)
    .map((stage) => ({
      ...stage,
      status:
        isEnrolled && stage.status === "locked"
          ? ("active" as const)
          : stage.status,
    }));

  return (
    <section
      className="vocabulary-practice-section"
      aria-labelledby="vocabulary-practice-title"
    >
      <div className="vocabulary-practice-heading">
        <div>
          <h2 id="vocabulary-practice-title">Chọn chặng luyện tập</h2>
        </div>
        <span className="vocabulary-practice-count">
          <strong>{totalCount}</strong> chặng
        </span>
      </div>
      {stages.length === 0 ? (
        <p className="vocabulary-empty" role="status">
          Chủ đề này chưa có chặng luyện tập.
        </p>
      ) : (
        <ol
          className="vocabulary-practice-path"
          aria-label={`Các chặng luyện tập ${topicName}`}
        >
          {stages.map((stage, index) => (
            <Fragment key={stage.id}>
              <li
                className={`vocabulary-practice-row is-${stage.status} ${index % 2 === 0 ? "is-left" : "is-right"}`}
              >
                <span
                  className="vocabulary-stage-node"
                  aria-label={`Chặng ${stage.stageNumber}: ${stage.status === "completed" ? "đã hoàn thành" : stage.status === "active" ? "đang mở" : "đang khóa"}`}
                >
                  <StageSymbol stage={stage} />
                </span>
                <article className="vocabulary-stage-card">
                  <div className="vocabulary-stage-topline">
                    <span className="vocabulary-stage-eyebrow">
                      CHẶNG {stage.stageNumber} · {stage.level}
                    </span>
                    <span
                      className={`vocabulary-stage-badge is-${stage.status}`}
                    >
                      {stage.status === "completed"
                        ? "ĐÃ HOÀN THÀNH"
                        : isEnrolled
                          ? "LUYỆN TỰ DO"
                          : "CHƯA ĐĂNG KÝ"}
                    </span>
                  </div>
                  <h3>{stage.title}</h3>
                  {stage.description && (
                    <p className="vocabulary-stage-description">
                      {stage.description}
                    </p>
                  )}
                  <div className="vocabulary-stage-details">
                    <span>{stage.wordCount} từ vựng</span>
                  </div>
                  <ul
                    className="stage-game-preview"
                    aria-label="5 hoạt động trong chặng"
                  >
                    {gamePreviews.map((game) => (
                      <li key={game.name} title={game.label}>
                        <LearningIcon name={game.name} />
                        <span className="vocabulary-sr-only">{game.label}</span>
                      </li>
                    ))}
                  </ul>
                  {stage.wordCount === 0 ? (
                    <p className="vocabulary-stage-message">
                      Chặng này chưa có từ vựng
                    </p>
                  ) : !isEnrolled ? (
                    <p className="vocabulary-stage-message">
                      <Link href="/vocabulary">
                        Đăng ký chủ đề để luyện tập →
                      </Link>
                    </p>
                  ) : (
                    <div className="vocabulary-stage-progress">
                      <div
                        className="vocabulary-stage-progress-track"
                        role="progressbar"
                        aria-label={`Chặng ${stage.stageNumber}: ${stage.masteredWords} trên ${stage.wordCount} từ đã thuộc`}
                        aria-valuemin={0}
                        aria-valuemax={stage.wordCount}
                        aria-valuenow={stage.masteredWords}
                        aria-valuetext={`${stage.masteredWords} trên ${stage.wordCount} từ đã thuộc`}
                      >
                        <span
                          style={{
                            width: `${(stage.masteredWords / stage.wordCount) * 100}%`,
                          }}
                        />
                      </div>
                      <span>
                        {stage.masteredWords}/{stage.wordCount} từ đã thuộc
                      </span>
                    </div>
                  )}
                  {isEnrolled && stage.wordCount > 0 && (
                    <Link
                      className="vocabulary-back-link"
                      href={`/vocabulary/${encodeURIComponent(slug)}/stages/${stage.id}`}
                    >
                      Luyện 5 hoạt động →
                    </Link>
                  )}
                </article>
              </li>
              {index === loadMoreIndex && canLoadMore && (
                <li aria-hidden="true" style={{ height: 1, listStyle: "none" }}>
                  <ScrollLoadTrigger
                    enabled={canLoadMore}
                    onLoad={onLoadMore}
                  />
                </li>
              )}
            </Fragment>
          ))}
        </ol>
      )}
    </section>
  );
}
