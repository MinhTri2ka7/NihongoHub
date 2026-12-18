"use client";

import Link from "next/link";
import { Mascot } from "@/components/shared/mascot";
import { useEffect, useState } from "react";
import { useStageWords } from "../hooks/use-stage-words";
import { useStageSession } from "../hooks/use-stage-session";
import { ChoiceGame } from "../components/choice-game";
import { PairGame } from "../components/pair-game";
import { activities, type StageWords } from "../stage-games";
import { learningPolicy } from "../../learning/learning-policy";
import styles from "../stage-games.module.css";
import { useLearningSession } from "@/features/progress/hooks/use-learning-session";
import { ProgressSaveStatus } from "@/features/progress/components/progress-save-status";

export function StageGamesPage({
  slug,
  stageId,
}: {
  slug: string;
  stageId: string;
}) {
  const { data, loading, error, retry } = useStageWords(slug, stageId);
  const [sessionNumber, setSessionNumber] = useState(0);
  const back = (
    <Link
      className={styles.back}
      href={`/vocabulary/${encodeURIComponent(slug)}`}
    >
      ← Về các chặng
    </Link>
  );
  if (loading || error || !data || !data.items.length)
    return (
      <main id="main-content" className={styles.page}>
        {back}
        <div className={styles.state} role={error ? "alert" : "status"}>
          <h1>
            {loading
              ? "Đang tải từ vựng…"
              : error
                ? "Chưa mở được chặng"
                : "Chặng này chưa có từ vựng"}
          </h1>
          {error && <p>{error}</p>}
          {error && (
            <button className={styles.primary} onClick={retry}>
              Thử lại
            </button>
          )}
        </div>
      </main>
    );
  return (
    <StageSession
      key={`${slug}/${stageId}/${sessionNumber}`}
      data={data}
      slug={slug}
      onRestart={() => setSessionNumber((value) => value + 1)}
    />
  );
}

function StageSession({
  data,
  slug,
  onRestart,
}: {
  data: StageWords;
  slug: string;
  onRestart: () => void;
}) {
  const session = useStageSession(data.items);
  const sessionReport = useLearningSession("vocabulary_games");
  const { complete: completeProgressSession, saveState } = sessionReport;
  const [active, setActive] = useState(0);
  const [activityDone, setActivityDone] = useState(false);
  const [review, setReview] = useState<{
    queue: string[];
    round: number;
  } | null>(null);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (finished) {
      completeProgressSession({
        answeredCount: session.answeredCount,
        correctCount: session.correctCount,
      });
    }
  }, [finished, session.answeredCount, session.correctCount, completeProgressSession]);
  const activity = activities[active];
  function complete(skip = false) {
    session.completeActivity(activity.id, skip);
    setActivityDone(true);
  }
  function nextActivity() {
    if (active < activities.length - 1) {
      setActive((value) => value + 1);
      setActivityDone(false);
      return;
    }
    const queue = session.reviewQueue();
    if (queue.length) setReview({ queue, round: 1 });
    else setFinished(true);
  }
  function completeReview() {
    const queue = session.reviewQueue();
    if (queue.length) setReview({ queue, round: (review?.round ?? 0) + 1 });
    else setFinished(true);
  }
  return (
    <main id="main-content" className={styles.page}>
      <Link
        className={styles.back}
        href={`/vocabulary/${encodeURIComponent(slug)}`}
      >
        ← Về các chặng
      </Link>
      <header className={styles.hero}>
        <div>
          <h1>{data.title}</h1>
          <p>
            {data.wordCount} từ vựng <span aria-hidden="true">·</span>{" "}
            {activities.length} hoạt động
          </p>
        </div>
        <div className={styles.heroScore}>
          <strong>
            {session.mastered}
            <small>/{data.wordCount}</small>
          </strong>
          <span>Từ đã nhớ</span>
        </div>
      </header>
      <p className={styles.sessionNote}>
        Tiến độ chưa lưu. Rời trang hoặc tải lại sẽ mất lượt luyện.
      </p>
      <div className={styles.layout}>
        <aside className={styles.sidebar} aria-label="Lộ trình hoạt động">
          <ol className={styles.activityList}>
            {activities.map((item, index) => (
              <li
                key={item.id}
                className={`${styles.activity} ${index === active && !review && !finished ? styles.active : ""}`}
                aria-current={
                  index === active && !review && !finished ? "step" : undefined
                }
              >
                <span className={styles.activityIcon}>
                  {session.completed.includes(item.id) ? "✓" : item.icon}
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {session.skipped.includes(item.id)
                      ? "Đã bỏ qua"
                      : session.completed.includes(item.id)
                        ? "Đã luyện"
                        : index === active
                          ? "Đang luyện"
                          : "Tiếp theo"}
                  </small>
                </span>
                <span className={styles.activityNumber}>{index + 1}</span>
              </li>
            ))}
          </ol>
          <p className={styles.sidebarNote}>
            Mức nhớ: {learningPolicy.masteryThreshold}/100 điểm
          </p>
        </aside>
        <section className={styles.game} aria-labelledby="game-title">
          {finished ? (
            <div className={styles.summary}>
              <Mascot size={150} />
              <h2 id="game-title">Bạn đã luyện xong chặng!</h2>
              <p>
                {session.mastered}/{data.wordCount} từ đạt ngưỡng nhớ trong
                phiên này.
              </p>
              <p>
                Đã luyện {session.completed.length - session.skipped.length}/
                {activities.length} hoạt động.
                {session.skipped.length > 0
                  ? " Bài nghe đã bỏ qua do âm thanh không khả dụng."
                  : ""}
              </p>
              <ProgressSaveStatus state={saveState} />
              <div className={styles.actions}>
                <button className={styles.primary} onClick={onRestart}>
                  Luyện lại chặng
                </button>
                <Link
                  className={styles.secondary}
                  href={`/vocabulary/${encodeURIComponent(slug)}`}
                >
                  Về chủ đề
                </Link>
              </div>
            </div>
          ) : review ? (
            <>
              <div className={styles.gameHeader}>
                <h2 id="game-title">Ôn lại để nhớ lâu hơn</h2>
              </div>
              <ChoiceGame
                key={`review-${review.round}`}
                words={data.items}
                initialQueue={review.queue}
                mode="meaning"
                onAnswer={session.answer}
                onComplete={completeReview}
              />
            </>
          ) : activityDone ? (
            <div className={styles.summary}>
              <span className={styles.bigIcon}>✓</span>
              <h2 id="game-title">
                {session.skipped.includes(activity.id)
                  ? "Đã bỏ qua bài nghe"
                  : `Đã luyện xong ${activity.title.toLocaleLowerCase()}`}
              </h2>
              <p>
                {session.mastered}/{data.wordCount} từ đang đạt ngưỡng nhớ.
              </p>
              <button className={styles.primary} onClick={nextActivity}>
                {active < activities.length - 1
                  ? `Tiếp theo: ${activities[active + 1].title} →`
                  : "Củng cố & tổng kết →"}
              </button>
            </div>
          ) : (
            <>
              <div className={styles.gameHeader}>
                <span className={styles.eyebrow}>
                  {active + 1}/{activities.length}
                </span>
                <h2 id="game-title">{activity.title}</h2>
              </div>
              {activity.id === "matching" || activity.id === "memory" ? (
                <PairGame
                  key={activity.id}
                  words={data.items}
                  memory={activity.id === "memory"}
                  onAnswer={session.answer}
                  onComplete={() => complete()}
                />
              ) : (
                <ChoiceGame
                  key={activity.id}
                  words={data.items}
                  mode={activity.id}
                  onAnswer={session.answer}
                  onComplete={complete}
                />
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
