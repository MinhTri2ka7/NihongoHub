export function WeeklyProgress() {
  return (
    <section className="dashboard-week-card" id="progress" aria-labelledby="week-title">
      <div className="dashboard-section-heading">
        <div>
          <h2 id="week-title">Tuần học của bạn</h2>
          <p>Thời gian học mỗi ngày</p>
        </div>
      </div>
      <p className="dashboard-empty-state dashboard-week-empty">Chưa có dữ liệu học tập trong tuần.</p>
    </section>
  );
}
