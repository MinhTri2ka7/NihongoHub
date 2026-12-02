import Link from 'next/link';
import { LearningHeader } from '@/components/layout/learning-header';
import { WeeklyProgress } from '../components/weekly-progress';

export function Dashboard() {
  return (
    <div className="dashboard-shell">
      <LearningHeader active="overview" />

      <main className="dashboard-content" id="main-content">
        <section className="dashboard-overview" id="overview" aria-label="Tổng quan học tập">
          <div className="dashboard-goal-card">
            <div className="goal-copy">
              <p className="goal-eyebrow">MỤC TIÊU HÔM NAY</p>
              <h2>Chưa có dữ liệu</h2>
              <p className="goal-note">Tiến độ sẽ hiển thị khi hệ thống có dữ liệu học tập của bạn.</p>
            </div>
          </div>
          <WeeklyProgress />
        </section>

        <section className="dashboard-continue" aria-labelledby="continue-title">
          <h2 id="continue-title">Tiếp tục học</h2>
          <article className="continue-card">
            <div className="continue-copy">
              <p>TIẾP TỤC HỌC</p>
              <h3>Chưa có dữ liệu học gần đây</h3>
              <span>Chọn một chủ đề để bắt đầu học từ vựng.</span>
            </div>
            <Link className="button dashboard-button" href="/vocabulary">Chọn chủ đề <span aria-hidden="true">→</span></Link>
          </article>
        </section>

        <section className="dashboard-list-section" id="lessons" aria-labelledby="lessons-title">
          <div className="dashboard-list-heading">
            <h2 id="lessons-title">Bài học của bạn</h2>
            <Link href="/vocabulary">Xem chủ đề <span aria-hidden="true">→</span></Link>
          </div>
          <p className="dashboard-empty-state">Chưa có dữ liệu bài học để hiển thị.</p>
        </section>

        <section className="dashboard-list-section quiz-section" id="quizzes" aria-labelledby="quizzes-title">
          <div className="dashboard-list-heading">
            <h2 id="quizzes-title">Quiz luyện tập</h2>
            <Link href="/quiz">Xem tất cả <span aria-hidden="true">→</span></Link>
          </div>
          <p className="dashboard-empty-state">Dữ liệu quiz sẽ hiện ở đây khi có API tổng quan.</p>
        </section>
      </main>
      <footer className="dashboard-footer"><span>© 2026 NihongoHub</span><span>Học đều mỗi ngày, tiến bộ từng bước.</span></footer>
    </div>
  );
}
