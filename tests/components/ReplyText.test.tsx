import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ReplyText from '@/components/chat/ReplyText';

const html = (text: string) => render(<ReplyText text={text} />).container.innerHTML;

describe('ReplyText', () => {
  it('shows bold, italics, bullets, and links without their marks', () => {
    expect(html('**Yes.** Read *Middlemarch*.')).toContain('<strong>Yes.</strong> Read <em>Middlemarch</em>.');
    expect(html('* one')).toContain('• one');
    expect(html('See https://findahelpline.com.')).toContain('href="https://findahelpline.com"');
  });
  it('leaves sums and lone stars alone, and never makes HTML', () => {
    expect(html('2*3*4 = 24, 5 * 6 * 7')).not.toContain('<em>');
    expect(html('<img src=x onerror=alert(1)>')).not.toContain('<img');
  });
});
