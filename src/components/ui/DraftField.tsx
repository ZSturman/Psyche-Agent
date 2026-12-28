'use client';

import { useState } from 'react';

function toList(text: string): string[] {
  return text.split(',').map((item) => item.trim()).filter(Boolean);
}

interface DraftFieldProps {
  label: string;
  value: string | string[] | null;
  onChange: (text: string) => void;
  placeholder?: string;
  className?: string;
  /** Show a text area with this many rows instead of a single line. */
  rows?: number;
}

/**
 * Text field for values the app tidies as they are saved (trimmed text, comma
 * lists). It shows exactly what was typed while that still means the same as the
 * saved value, so spaces and commas are not removed mid-word.
 */
export default function DraftField({
  label,
  value,
  onChange,
  placeholder,
  className,
  rows,
}: DraftFieldProps) {
  const saved = Array.isArray(value) ? value.join(', ') : (value ?? '');
  const [draft, setDraft] = useState(saved);
  const isCurrent = (Array.isArray(value) ? toList(draft).join(', ') : draft.trim()) === saved.trim();

  const props = {
    'aria-label': label,
    value: isCurrent ? draft : saved,
    placeholder,
    className,
    onChange: (event: { target: { value: string } }) => {
      setDraft(event.target.value);
      onChange(event.target.value);
    },
  };
  return rows ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />;
}
