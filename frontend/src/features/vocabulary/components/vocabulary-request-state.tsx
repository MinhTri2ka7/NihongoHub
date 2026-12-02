import { Button } from '@/components/ui/button';
import { BrandLoadingState } from '@/components/shared/brand-loading-state';

type VocabularyRequestStateProps =
  | { status: 'loading'; variant: 'topics' | 'topic'; label: string }
  | {
      status: 'error';
      variant: 'topics' | 'topic';
      message: string;
      onRetry: () => void;
    };

export function VocabularyRequestState(props: VocabularyRequestStateProps) {
  if (props.status === 'loading') {
    return <BrandLoadingState label={props.label} variant={props.variant} />;
  }

  return (
    <div
      className={`vocabulary-request-state is-error is-${props.variant}`}
      role="alert"
      aria-live="assertive"
    >
      <p>{props.message}</p>
      <Button type="button" onClick={props.onRetry}>
        Thử lại
      </Button>
    </div>
  );
}
