import type { VocabularyPracticeStage } from '../vocabulary.types';

function StageSymbol({ stage }: { stage: VocabularyPracticeStage }) {
  if (stage.status === 'completed') {
    return <span className="vocabulary-stage-symbol" aria-hidden="true">✓</span>;
  }
  if (stage.status === 'locked') {
    return (
      <span className="vocabulary-stage-symbol is-locked" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <rect x="5" y="10" width="14" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      </span>
    );
  }
  return <span className="vocabulary-stage-number" aria-hidden="true">{stage.stageNumber}</span>;
}

export function VocabularyPracticePath({ topicName, stages: sourceStages, totalCount }: { topicName: string; stages: VocabularyPracticeStage[]; totalCount: number }) {
  const stages = [...sourceStages].sort((left, right) => left.stageNumber - right.stageNumber);

  return (
    <section className="vocabulary-practice-section" aria-labelledby="vocabulary-practice-title">
      <div className="vocabulary-practice-heading">
        <div>
          <span className="vocabulary-section-kicker">LUYỆN TẬP THEO CHẶNG</span>
          <h2 id="vocabulary-practice-title">Chọn chặng luyện tập</h2>
          <p>Các chặng luyện tập được sắp xếp theo lộ trình của chủ đề.</p>
        </div>
        <span className="vocabulary-practice-count">
          <strong>{totalCount}</strong> chặng
        </span>
      </div>
      {stages.length === 0 ? <p className="vocabulary-empty" role="status">Chủ đề này chưa có chặng luyện tập.</p> : (
      <ol className="vocabulary-practice-path" aria-label={`Các chặng luyện tập ${topictopicNttame}`}>
        {stages.map((stage, index) => (
          <li
            className={`vocabulary-practice-row is-${stage.status} ${index % 2 === 0 ? 'is-left' : 'is-right'}`}
            key={stage.id}
          >
            <span
              className="vocabulary-stage-node"
              aria-label={`Chặng ${stage.stageNumber}: ${stage.status === 'completed' ? 'đã hoàn thành' : stage.status === 'active' ? 'đang mở' : 'đang khóa'}`}
            >
              <StageSymbol stage={stage} />
            </span>
            <article className="vocabulary-stage-card">
              <div className="vocabulary-stage-topline">
                <span className="vocabulary-stage-eyebrow">CHẶNG {stage.stageNumber} · {stage.level}</span>
                <span className={`vocabulary-stage-badge is-${stage.status}`}>
                  {stage.status === 'completed' ? 'ĐÃ HOÀN THÀNH' : stage.status === 'active' ? 'ĐANG MỞ' : 'ĐANG KHÓA'}
                </span>
              </div>
              <h3>{stage.title}</h3>
              {stage.description && <p className="vocabulary-stage-description">{stage.description}</p>}
              <div className="vocabulary-stage-details">
                <span>{stage.wordCount} từ vựng</span>
              </div>
              {stage.wordCount === 0 ? (
                <p className="vocabulary-stage-message">Chặng này chưa có từ vựng</p>
              ) : stage.status === 'locked' ? (
                <p className="vocabulary-stage-message">Hoàn thành chặng trước để mở khóa</p>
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
                    <span style={{ width: `${(stage.masteredWords / stage.wordCount) * 100}%` }} />
                  </div>
                  <span>{stage.masteredWords}/{stage.wordCount} từ đã thuộc</span>
                </div>
              )}
            </article>
          </li>
        ))}
      </ol>
      )}
    </section>
  );
}
