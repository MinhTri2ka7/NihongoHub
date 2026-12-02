import Link from 'next/link';
import { Brand } from './brand';

type LearningTab = 'overview' | 'lessons' | 'vocabulary' | 'quizzes' | 'progress';

const tabs: { id: LearningTab; label: string; href: string }[] = [
  { id: 'overview', label: 'Tổng quan', href: '/#overview' },
  { id: 'lessons', label: 'Bài học', href: '/#lessons' },
  { id: 'vocabulary', label: 'Từ vựng', href: '/vocabulary' },
  { id: 'quizzes', label: 'Quiz', href: '/quiz' },
  { id: 'progress', label: 'Tiến độ', href: '/#progress' },
];

export function LearningHeader({ active }: { active: LearningTab }) {
  return (
    <header className="dashboard-header">
      <Brand />
      <nav className="dashboard-nav" aria-label="Điều hướng chính">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={tab.href}
            className={active === tab.id ? 'is-active' : undefined}
            aria-current={active === tab.id ? 'page' : undefined}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <Link className="dashboard-profile" href="/login" aria-label="Tài khoản">T</Link>
    </header>
  );
}
