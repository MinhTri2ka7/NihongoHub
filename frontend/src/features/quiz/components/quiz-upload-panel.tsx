'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '../../../components/ui/button';
import { useQuizUpload } from '../hooks/use-quiz-upload';
import { QUIZ_CSV_SAMPLE } from '../schemas/quiz-upload.schema';
import styles from './quiz-upload.module.css';

export function QuizUploadPanel({ onUploaded }: { onUploaded: () => void }) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const upload = useQuizUpload(onUploaded);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void upload.submit(title, file);
  }

  return (
    <details className={styles.panel}>
      <summary className={styles.summary}>
        <span><span className={styles.plus} aria-hidden="true">＋</span> Tạo quiz từ CSV</span>
      </summary>
      <div className={styles.body}>
        <section className={styles.formSide} aria-labelledby="quiz-upload-title">
          <h2 id="quiz-upload-title">Tạo quiz</h2>
          <p>Quiz riêng tư, chỉ bạn có thể truy cập.</p>
          {upload.result ? (
            <div className={styles.success}>
              <p role="status"><strong>Đã thêm {upload.result.importedCount} từ vào “{title.trim()}”.</strong></p>
              <Link className="button" href={`/quiz/${upload.result.quizId}`}>Bắt đầu học</Link>
              <button className={styles.textButton} type="button" onClick={() => { upload.reset(); setTitle(''); setFile(null); }}>Tạo quiz khác</button>
            </div>
          ) : (
            <form onSubmit={submit} className={styles.form} aria-busy={upload.busy}>
              <div>
                <label htmlFor="upload-quiz-name">Tên quiz <span aria-hidden="true">*</span></label>
                <input id="upload-quiz-name" type="text" required maxLength={200} value={title}
                  readOnly={Boolean(upload.quizId)} disabled={upload.busy} aria-describedby={upload.error ? "upload-error" : undefined}
                  onChange={(event) => { setTitle(event.target.value); upload.clearError(); }}
                  placeholder="Ví dụ: Từ vựng giao tiếp hằng ngày" autoComplete="off" />
              </div>
              <div className={styles.fileBox}>
                <label htmlFor="upload-quiz-file">File từ vựng CSV <span aria-hidden="true">*</span></label>
                <input id="upload-quiz-file" type="file" accept=".csv,text/csv" required disabled={upload.busy}
                  aria-describedby={`upload-file-hint upload-format-hint${upload.error ? " upload-error" : ""}`}
                  onChange={(event) => { setFile(event.target.files?.[0] ?? null); upload.clearError(); }} />
                <p id="upload-file-hint">CSV UTF-8 · tối đa 1 MB · 500 từ mỗi file</p>
              </div>
              {upload.quizId && <p className={styles.retryNote}>Quiz đã được tạo. Bạn có thể <Link href={`/quiz/${upload.quizId}`}>mở quiz để kiểm tra</Link> trước khi thử lại. Tên quiz được giữ nguyên; chọn lại file đã sửa nếu cần.</p>}
              {upload.error && <p id="upload-error" className={styles.error} role="alert">{upload.error}</p>}
              <Button type="submit" pending={upload.busy}>{upload.quizId ? 'Tải lại file vào quiz này' : 'Tạo quiz & tải từ vựng'}</Button>
              {upload.busy && <p className={styles.progress} role="status">{upload.phase === 'creating' ? 'Đang tạo quiz riêng…' : 'Đang tải và kiểm tra từ vựng…'}</p>}
            </form>
          )}
        </section>
        <aside className={styles.format} aria-labelledby="upload-format-title">
          <div className={styles.formatHeading}>
            <h3 id="upload-format-title">Mẫu định dạng CSV</h3>
            <a className={styles.download} href="/templates/vocabulary.csv" download="mau-tu-vung.csv">↓ Tải file mẫu</a>
          </div>
          <p id="upload-format-hint">Giữ đúng 5 cột và thứ tự dưới đây. Các cột tùy chọn vẫn cần có trong file.</p>
          <table aria-labelledby="upload-format-title">
            <thead><tr><th scope="col">Tên cột</th><th scope="col">Nội dung</th></tr></thead>
            <tbody>
              <tr><th scope="row"><code>word</code> *</th><td>Từ tiếng Nhật · 猫</td></tr>
              <tr><th scope="row"><code>reading</code> *</th><td>Cách đọc · ねこ</td></tr>
              <tr><th scope="row"><code>meaning</code> *</th><td>Nghĩa tiếng Việt · Con mèo</td></tr>
              <tr><th scope="row"><code>example</code></th><td>Câu ví dụ, có thể để trống</td></tr>
              <tr><th scope="row"><code>level</code></th><td>N1–N5, có thể để trống</td></tr>
            </tbody>
          </table>
          <p className={styles.required}>* Bắt buộc. Mỗi dòng là một từ vựng.</p>
          <pre tabIndex={0} aria-label="Ví dụ nội dung file CSV">{QUIZ_CSV_SAMPLE}</pre>
          <p className={styles.formatTip}>Xuất <strong>CSV UTF-8</strong>. Bọc ô có dấu phẩy hoặc xuống dòng trong dấu ngoặc kép.</p>
        </aside>
      </div>
    </details>
  );
}
