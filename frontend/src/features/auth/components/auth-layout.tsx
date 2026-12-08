import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '@/components/layout/brand';
import { Mascot } from '@/components/shared/mascot';
import { LearningScene } from '@/components/shared/learning-scene';

export function LearningVisual() {
  return <div className="learning-visual"><LearningScene preload /></div>;
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="auth-page"><header className="site-header"><Brand /><Link className="quiet-link" href="/">Trang chủ</Link></header><main id="main-content" className="auth-main"><aside className="auth-story"><LearningVisual /><h2>Học một chút.<br />Nhớ thêm mỗi ngày.</h2><p>Luyện từ vựng, nghe và chơi cùng NihongoHub.</p></aside><section className="auth-panel"><Mascot className="auth-mobile-mascot" size={88} />{children}</section></main><footer className="site-footer"><span>© 2026 NihongoHub</span></footer></div>;
}
