'use client';

import { Brand } from '@/components/layout/brand';
import { Button } from '@/components/ui/button';

export function BrandLoadingState({
  label,
  variant = 'route',
}: {
  label: string;
  variant?: 'route' | 'topics' | 'topic';
}) {
  return (
    <div
      className={`brand-loading-state is-${variant}`}
      aria-busy="true"
    >
      <div className="brand-loading-content">
        <Brand />
        <p role="status" aria-live="polite">{label}</p>
      </div>
      <Button type="button" className="button-secondary" onClick={() => window.location.reload()}>
        Tải lại trang
      </Button>
    </div>
  );
}
