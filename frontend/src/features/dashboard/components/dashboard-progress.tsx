"use client";

import { useEffect, useState } from "react";
import { getProgressOverview } from "@/features/progress/services/progress.service";
import type {
  ProgressActivityType,
  ProgressOverview,
} from "@/features/progress/schemas/progress.schema";
import { LearningIcon } from "@/components/ui/learning-icon";
import styles from "./dashboard-progress.module.css";

type LoadState =
  | { key: number; status: "error"; data: null }
  | { key: number; status: "ready"; data: ProgressOverview };

const activityLabels: Record<ProgressActivityType, string> = {
  vocabulary_games: "Game từ vựng",
  vocabulary_quiz: "Quiz từ vựng",
  custom_quiz: "Quiz trắc nghiệm",
  grammar_stage: "Bài tập ngữ pháp",
};

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours) return `${hours}g ${remainingMinutes}p`;
  return `${minutes} phút`;
}

function getDayLabel(date: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

function getTimeZone() {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Ho_Chi_Minh"
    );
  } catch {
    return "Asia/Ho_Chi_Minh";
  }
}

function formatCompletedAt(value: string) {
  return `${value.slice(0, 16).replace("T", " ")} UTC`;
}

export function DashboardProgress() {
  const [retryKey, setRetryKey] = useState(0);
  const [state, setState] = useState<LoadState>({
    key: -1,
    status: "error",
    data: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    void getProgressOverview(getTimeZone(), controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ key: retryKey, status: "ready", data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setState({ key: retryKey, status: "error", data: null });
      });
    return () => controller.abort();
  }, [retryKey]);

  const status = state.key === retryKey ? state.status : "loading";
  const data =
    status === "ready" && state.status === "ready" ? state.data : null;
  const maxSeconds = data
    ? Math.max(...data.days.map((day) => day.durationSeconds), 1)
    : 1;

  return (
    <>
      <section
        className="dashboard-overview"
        id="overview"
        aria-label="Tổng quan học tập"
      >
        <div className="dashboard-goal-card">
          <div className="goal-copy">
            <h2>Thời gian học hôm nay</h2>
            <LearningIcon name="target" />
            {status === "loading" ? (
              <p className={styles.status} role="status">
                Đang tải thống kê…
              </p>
            ) : status === "error" ? (
              <div className={styles.status} role="alert">
                <p>Chưa tải được thống kê.</p>
                <button
                  className={`button button-secondary ${styles.retry}`}
                  onClick={() => setRetryKey((key) => key + 1)}
                >
                  Thử lại
                </button>
              </div>
            ) : (
              <>
                <p className={styles.metricValue}>
                  {formatDuration(data!.today.durationSeconds)}
                </p>
                <p className={styles.metricNote}>
                  {data!.today.sessionCount} phiên học
                </p>
              </>
            )}
          </div>
        </div>

        <section
          className="dashboard-week-card"
          id="progress"
          aria-labelledby="week-title"
        >
          <div className={styles.weekHeader}>
            <h2 id="week-title">Tuần học của bạn</h2>
            {data && (
              <span className={styles.weekTotal}>
                {formatDuration(data.weekDurationSeconds)}
              </span>
            )}
          </div>
          {status === "loading" ? (
            <p className={styles.status} role="status">
              Đang tải thống kê…
            </p>
          ) : status === "error" ? (
            <p className={styles.status}>Thống kê tuần chưa tải được.</p>
          ) : (
            <>
              <div
                className={styles.barChart}
                aria-label="Thời gian học theo ngày trong tuần"
              >
                {data!.days.map((day) => (
                  <div className={styles.barColumn} key={day.date}>
                    <span
                      className={`${styles.bar} ${day.date === data!.today.date ? styles.barToday : ""}`}
                      style={{
                        height: `${Math.max(4, Math.round((day.durationSeconds / maxSeconds) * 82))}px`,
                      }}
                      aria-label={`${getDayLabel(day.date)}: ${formatDuration(day.durationSeconds)}`}
                      title={`${getDayLabel(day.date)}: ${formatDuration(day.durationSeconds)}`}
                    />
                    <span aria-hidden="true">{getDayLabel(day.date)}</span>
                  </div>
                ))}
              </div>
              <p className={styles.weekNotes}>
                <strong>{data!.activeDaysThisWeek} ngày học</strong>
                <span>Liên tiếp {data!.currentStreakDays} ngày</span>
                <span>
                  {data!.weekCorrectCount}/{data!.weekAnsweredCount} câu đúng
                </span>
              </p>
            </>
          )}
        </section>
      </section>

      <section className="dashboard-continue" aria-labelledby="continue-title">
        <h2 id="continue-title">Hoạt động gần đây</h2>
        <article className="continue-card">
          {status === "loading" ? (
            <p className={styles.status} role="status">
              Đang tải hoạt động…
            </p>
          ) : status === "error" ? (
            <p className={styles.status}>Chưa tải được hoạt động gần đây.</p>
          ) : data!.recentActivities.length ? (
            <ul className={styles.recentList}>
              {data!.recentActivities.map((activity) => (
                <li className={styles.recentItem} key={activity.id}>
                  <span>
                    <strong>{activityLabels[activity.activityType]}</strong>
                    <small>
                      {activity.answeredCount} lượt trả lời ·{" "}
                      {activity.correctCount} đúng ·{" "}
                      {formatCompletedAt(activity.completedAt)}
                    </small>
                  </span>
                  <span className={styles.recentMeta}>
                    {formatDuration(activity.durationSeconds)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="continue-copy">
              <h3>Chưa có phiên học hoàn tất</h3>
            </div>
          )}
        </article>
      </section>
    </>
  );
}
