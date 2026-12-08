import Link from 'next/link';
import { Mascot } from '@/components/shared/mascot';
export default function NotFound() { return <main id="main-content" className="status-page"><Mascot size={170} /><p className="eyebrow">404</p><h1>Không tìm thấy trang.</h1><Link className="button" href="/">Về trang chủ</Link></main>; }
