'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Mascot } from '@/components/shared/mascot';
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <main id="main-content" className="status-page"><Mascot size={170} /><h1>Trang chưa thể hiển thị.</h1><Button onClick={reset}>Thử lại</Button><Link href="/">Về trang chủ</Link></main>; }
