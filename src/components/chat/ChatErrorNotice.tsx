import { X } from 'lucide-react';
import type { ChatErrorCode } from '@/lib/chat-errors';

export interface ChatProblem {
  message: string;
  code?: ChatErrorCode;
  suggestedModel?: { id: string; label: string };
  offerSupport?: boolean;
}

const OPEN_SETUP: ChatErrorCode[] = ['missing_key', 'invalid_key', 'demo_code_required', 'demo_used_up', 'demo_visitor_limit', 'demo_unavailable', 'provider_billing', 'model_unavailable', 'local_unreachable', 'timed_out', 'private_notes'];
const NO_RETRY: ChatErrorCode[] = ['missing_key', 'demo_code_required', 'demo_used_up', 'demo_visitor_limit', 'too_large', 'chat_disabled'];

interface ChatErrorNoticeProps {
  problem: ChatProblem;
  canRetry: boolean;
  onRetry: () => void;
  onUseModel: (id: string) => void;
  onOpenSetup: () => void;
  onDismiss: () => void;
}

export default function ChatErrorNotice({ problem, canRetry, onRetry, onUseModel, onOpenSetup, onDismiss }: ChatErrorNoticeProps) {
  const { code, message, suggestedModel } = problem;
  const action = 'rounded-lg border border-destructive/40 px-2.5 py-1 text-xs font-medium text-destructive hover:bg-destructive/10';

  return (
    <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-destructive/20 bg-card px-3 py-2">
      <div className="min-w-0">
        <p className="text-sm text-destructive">{message}</p>
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
          {suggestedModel ? (
            <button type="button" className={action} onClick={() => onUseModel(suggestedModel.id)}>
              Switch to {suggestedModel.label}
            </button>
          ) : null}
          {canRetry && !suggestedModel && !(code && NO_RETRY.includes(code)) ? (
            <button type="button" className={action} onClick={onRetry}>Try again</button>
          ) : null}
          {code && OPEN_SETUP.includes(code) ? (
            <button type="button" className={action} onClick={onOpenSetup}>Open Chat Setup</button>
          ) : null}
        </div>
      </div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss error" className="shrink-0 rounded p-1 text-destructive hover:bg-destructive/10">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
