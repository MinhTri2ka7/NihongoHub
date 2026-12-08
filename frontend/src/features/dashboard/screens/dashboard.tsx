import { LogoutButton } from '@/features/auth/components/logout-controls';
import Link from 'next/link';
import { LearningHeader } from '@/components/layout/learning-header';
import { WeeklyProgress } from '../components/weekly-progress';
import { LearningScene } from '@/components/shared/learning-scene';
import { LearningIcon } from '@/components/ui/learning-icon';

export function Dashboard() {
  return (
    <div className="dashboard-shell">
      <LearningHeader active="overview" accountAction={<LogoutButton />} />

      <main className="dashboard-content" id="main-content">
        <h1 className="dashboard-title">Tổng quan</h1>
        <section className="learning-welcome" aria-labelledby="learning-welcome-title">
          <div><h2 id="learning-welcome-title">Hôm nay mình học gì?</h2><div className="learning-welcome-actions"><Link className="button" href="/vocabulary">Học từ vựng <span aria-hidden="true">→</span></Link><Link className="button button-secondary" href="/quiz">Làm quiz</Link></div></div>
          <LearningScene preload />
        </section>
        <section className="dashboard-overview" id="overview" aria-label="Tổng quan học tập">
          <div className="dashboard-goal-card">
            <div className="goal-copy">
              <h2>Mục tiêu hôm nay</h2>
              <LearningIcon name="target" />
              <p className="goal-note">Chưa có dữ liệu.</p>
            </div>
          </div>
          <WeeklyProgress />
        </section>

        <section className="dashboard-continue" aria-labelledby="continue-title">
          <h2 id="continue-title">Tiếp tục học</h2>
          <article className="continue-card">
            <div className="continue-copy">
              <h3>Chưa có dữ liệu học gần đây</h3>
            </div>
            <Link className="button dashboard-button" href="/vocabulary">Chọn chủ đề <span aria-hidden="true">→</span></Link>
          </article>
        </section>

        <section className="dashboard-list-section" id="lessons" aria-labelledby="lessons-title">
          <div className="dashboard-list-heading">
            <h2 id="lessons-title">Bài học của bạn</h2>
            <Link href="/vocabulary">Xem chủ đề <span aria-hidden="true">→</span></Link>
          </div>
          <p className="dashboard-empty-state">Chưa có dữ liệu bài học.</p>
        </section>

        <section className="dashboard-list-section quiz-section" id="quizzes" aria-labelledby="quizzes-title">
          <div className="dashboard-list-heading">
            <h2 id="quizzes-title">Quiz luyện tập</h2>
            <Link href="/quiz">Xem tất cả <span aria-hidden="true">→</span></Link>
          </div>
          <p className="dashboard-empty-state">Chưa có dữ liệu tổng quan quiz.</p>
        </section>
      </main>
      <footer className="dashboard-footer"><span>© 2026 NihongoHub</span></footer>
    </div>
  );
}
