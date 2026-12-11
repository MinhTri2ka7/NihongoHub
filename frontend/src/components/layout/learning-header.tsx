import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from './brand';
import { LearningIcon } from '../ui/learning-icon';

type LearningTab = 'overview' | 'lessons' | 'vocabulary' | 'grammar' | 'quizzes' | 'progress';

const tabs: { id: LearningTab; label: string; href: string }[] = [
  { id: 'overview', label: 'Tổng quan', href: '/#overview' },
  { id: 'lessons', label: 'Bài học', href: '/#lessons' },
  { id: 'vocabulary', label: 'Từ vựng', href: '/vocabulary' },
  { id: 'grammar', label: 'Ngữ pháp', href: '/grammar' },
  { id: 'quizzes', label: 'Quiz', href: '/quiz' },
  { id: 'progress', label: 'Tiến độ', href: '/#progress' },
];

export function LearningHeader({ active, accountAction }: { active: LearningTab; accountAction?: ReactNode }) {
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
            <LearningIcon name={tab.id} /><span>{tab.label}</span>
          </Link>
        ))}
      </nav>
      <div className="dashboard-account">
        <Link className="dashboard-profile" href="/login" aria-label="Tài khoản">T</Link>
        {accountAction}
      </div>
    </header>
  );
}
