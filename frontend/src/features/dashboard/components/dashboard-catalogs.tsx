'use client';

import Link from 'next/link';
import { LearningIcon } from '@/components/ui/learning-icon';
import { Button } from '@/components/ui/button';
import { useDashboardCatalogs } from '../hooks/use-dashboard-catalogs';
import styles from './dashboard-catalogs.module.css';

export function DashboardCatalogs() {
  const {
    lessons,
    quizzes,
    lessonsLoading,
    quizzesLoading,
    lessonsError,
    quizzesError,
    quizzesPartialError,
    reloadLessons,
    reloadQuizzes,
  } = useDashboardCatalogs();

  return (
    <>
      <section className="dashboard-list-section" id="lessons" aria-labelledby="lessons-title">
        <div className="dashboard-list-heading">
          <h2 id="lessons-title">Chủ đề Ngữ pháp</h2>
          <Link href="/grammar">Xem danh sách <span aria-hidden="true">→</span></Link>
        </div>
        {lessonsLoading ? (
          <p className="dashboard-empty-state" role="status">Đang tải danh sách bài học…</p>
        ) : lessonsError ? (
          <div className={styles.state} role="alert">
            <p>Chưa tải được danh sách bài học.</p>
            <Button type="button" className="button-secondary" onClick={reloadLessons}>Thử lại</Button>
          </div>
        ) : lessons.length === 0 ? (
          <p className="dashboard-empty-state" role="status">Chưa có chủ đề Ngữ pháp. Xem danh sách để bắt đầu.</p>
        ) : (
          <ul className={styles.grid} aria-label="Danh sách bài học Ngữ pháp">
            {lessons.slice(0, 3).map((lesson) => (
              <li key={lesson.id}>
                <Link className={styles.card} href={`/grammar/${encodeURIComponent(lesson.slug)}`}>
                  <span className={styles.icon} aria-hidden="true"><LearningIcon name="lessons" /></span>
                  <span className={styles.copy}>
                    <span className={styles.meta}>{lesson.level}</span>
                    <strong className={styles.title}>{lesson.title}</strong>
                    {lesson.description && <span className={styles.description}>{lesson.description}</span>}
                    <span className={styles.action}>Mở bài học <span aria-hidden="true">→</span></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="dashboard-list-section quiz-section" id="quizzes" aria-labelledby="quizzes-title">
        <div className="dashboard-list-heading">
          <h2 id="quizzes-title">Quiz luyện tập</h2>
          <Link href="/quiz">Xem tất cả <span aria-hidden="true">→</span></Link>
        </div>
        {quizzesLoading ? (
          <p className="dashboard-empty-state" role="status">Đang tải quiz luyện tập…</p>
        ) : quizzesError ? (
          <div className={styles.state} role="alert">
            <p>Chưa tải được danh sách quiz.</p>
            <Button type="button" className="button-secondary" onClick={reloadQuizzes}>Thử lại</Button>
          </div>
        ) : quizzes.length === 0 ? (
          <p className="dashboard-empty-state" role="status">
            {quizzesPartialError
              ? 'Nguồn quiz đã tải hiện chưa có bài nào.'
              : 'Chưa có quiz luyện tập. Xem tất cả quiz để chọn bài phù hợp.'}
          </p>
        ) : (
          <ul className={styles.grid} aria-label="Danh sách quiz luyện tập">
            {quizzes.slice(0, 3).map((quiz) => (
              <li key={`${quiz.quizType}-${quiz.id}`}>
                <Link className={styles.card} href={`/quiz/${encodeURIComponent(quiz.id)}`}>
                  <span className={styles.icon} aria-hidden="true">
                    <LearningIcon name={quiz.quizType === 'vocabulary' ? 'vocabulary' : 'quizzes'} />
                  </span>
                  <span className={styles.copy}>
                    <span className={styles.meta}>{quiz.quizType === 'vocabulary' ? 'Từ vựng' : 'Trắc nghiệm A–D'}</span>
                    <strong className={styles.title}>{quiz.title}</strong>
                    <span className={styles.description}>
                      {quiz.questionCount} {quiz.quizType === 'vocabulary' ? 'từ vựng' : 'câu hỏi'}
                      {quiz.levels?.length ? ` · ${quiz.levels.join(' · ')}` : quiz.category ? ` · ${quiz.category}` : ''}
                    </span>
                    <span className={styles.action}>Bắt đầu <span aria-hidden="true">→</span></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!quizzesLoading && !quizzesError && quizzesPartialError && (
          <p className={styles.partialError} role="status">
            Một nguồn quiz chưa tải được. Danh sách đang hiển thị phần dữ liệu còn lại.
            <button type="button" onClick={reloadQuizzes}>Thử tải lại</button>
          </p>
        )}
      </section>
    </>
  );
}
