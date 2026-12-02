import { BrandLoadingState } from '@/components/shared/brand-loading-state';

export default function Loading() {
  return (
    <main id="main-content" className="status-page">
      <BrandLoadingState label="Đang tải trang…" />
    </main>
  );
}
