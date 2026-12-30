import type { SafetyCheck } from '@/lib/safety-check';

/** Error codes /api/chat returns, so the UI can react without parsing provider text. */
export type ChatErrorCode =
  | 'invalid_request'
  | 'too_large'
  | 'origin_not_allowed'
  | 'chat_disabled'
  | 'rate_limited'
  | 'demo_visitor_limit'
  | 'demo_used_up'
  | 'demo_unavailable'
  | 'demo_code_required'
  | 'missing_key'
  | 'invalid_key'
  | 'provider_billing'
  | 'provider_rate_limited'
  | 'model_unavailable'
  /** The model failed the safety requirements. */
  | 'model_blocked'
  | 'blocked'
  | 'empty_response'
  | 'provider_error'
  | 'timed_out'
  /** The reply was the model's notes to itself. */
  | 'private_notes'
  | 'repeated_instructions'
  | 'local_unreachable';

export interface ChatErrorBody {
  error: { code: ChatErrorCode; message: string; suggestedModel?: string };
  /** What the safety check found, when the reply itself failed. */
  safety?: SafetyCheck;
}

export class ChatError extends Error {
  constructor(
    readonly code: ChatErrorCode,
    message: string,
    readonly suggestedModel?: string,
    /** The discarded reply was about danger, so support information is shown in its place. */
    readonly offerSupport = false
  ) {
    super(message);
    this.name = 'ChatError';
  }
}
