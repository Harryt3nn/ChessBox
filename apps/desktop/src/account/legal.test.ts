/*apps/desktop/src/account/legal.test.ts*/

import { describe, expect, it } from 'vitest';
import { readableMarkdown } from './legal';

describe('readableMarkdown', () => {
  it('rejoins hard-wrapped lines and keeps list items and headings apart', () => {
    const text = '# Terms\n\n1. **Fair use.** Don\'t break the\n   server or scrape\nsites.\n2. **Next.** Item';
    expect(readableMarkdown(text)).toBe("# Terms\n\n1. Fair use. Don't break the server or scrape sites.\n2. Next. Item");
  });
});
