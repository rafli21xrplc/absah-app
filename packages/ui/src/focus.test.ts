import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// UIX-02 L16. The browser check is apps/web/e2e/fokus.spec.ts; this one is the quick guard that runs with `pnpm turbo test`.
const css = readFileSync(join(__dirname, 'base.css'), 'utf8');

describe('focus ring', () => {
  it('is a visible outline, which no shadow utility or card shadow can take away', () => {
    const rule = /^:focus-visible \{([^}]*)\}/m.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/outline:\s*2px solid var\(--focus\)/);
    expect(rule).toMatch(/outline-offset:\s*2px/);
  });

  it('is not switched off again further down base.css', () => {
    expect(css).not.toMatch(/outline(-style)?:\s*(none|0|2px solid transparent)/);
  });
});
