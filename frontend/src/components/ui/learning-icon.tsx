export type LearningIconName = 'overview' | 'lessons' | 'vocabulary' | 'grammar' | 'quizzes' | 'progress' | 'target' | 'listening' | 'matching' | 'drag' | 'memory' | 'market' | 'cart' | 'wallet' | 'search' | 'check';

export function LearningIcon({ name }: { name: LearningIconName }) {
  const paths = {
    market: <><path d="M3 10V5h18v5M3 5l2-3h14l2 3M4 10v11h16V10M9 21v-7h6v7" /><path d="M3 10a3 3 0 0 0 4 0 3 3 0 0 0 5 0 3 3 0 0 0 5 0 3 3 0 0 0 4 0" /></>,
    cart: <><path d="M5 7h14l2 14H3L5 7Z" /><path d="M8 8V6a4 4 0 0 1 8 0v2" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18M16 15h.01M7 5V3h11" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    overview: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z" /></>,
    lessons: <><path d="M12 5v16M3 4h4a6 6 0 0 1 5 2 6 6 0 0 1 5-2h4v15h-4a7 7 0 0 0-5 2 7 7 0 0 0-5-2H3Z" /></>,
    vocabulary: <><rect x="7" y="3" width="14" height="16" rx="3" /><path d="M16 19v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2M11 8h6M11 12h4" /></>,
    grammar: <><path d="M4 5h16M4 12h16M4 19h10" /><circle cx="7" cy="5" r="2" fill="currentColor" /><circle cx="16" cy="12" r="2" fill="currentColor" /><circle cx="10" cy="19" r="2" fill="currentColor" /></>,
    quizzes: <><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3M12 17h.01" /></>,
    progress: <><rect x="3" y="14" width="4" height="7" rx="1" /><rect x="10" y="9" width="4" height="12" rx="1" /><rect x="17" y="3" width="4" height="18" rx="1" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
    listening: <><path d="M4 14v-3a8 8 0 0 1 16 0v3" /><rect x="2" y="11" width="5" height="9" rx="2" /><rect x="17" y="11" width="5" height="9" rx="2" /></>,
    matching: <><path d="m9 15 6-6M8 17l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0M16 7l1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(0 0) scale(.95)" /></>,
    drag: <><path d="m5 3 14 9-7 1-3 7Z" /><path d="m14 16 4 5M17 3h4v4" /></>,
    memory: <><rect x="3" y="5" width="12" height="16" rx="3" /><path d="M8 5V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M7 10h4M9 8v4" /></>,
  };
  return <svg className="learning-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
