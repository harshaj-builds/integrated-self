import { describe, expect, it } from 'vitest';
import { isReviewEmail } from '../review';

describe('isReviewEmail', () => {
  it('matches only the two demo addresses', () => {
    expect(isReviewEmail('demo+review@integratedself.app')).toBe(true);
    expect(isReviewEmail('demo2+review@integratedself.app')).toBe(true);
    expect(isReviewEmail(' Demo+Review@IntegratedSelf.app ')).toBe(true);
  });
  it('every other email keeps the magic link', () => {
    for (const e of ['demo@integratedself.app', 'demo3+review@integratedself.app', 'demo+review@integratedself.app.evil.com', 'x-demo+review@integratedself.app', '', 'someone@example.com']) {
      expect(isReviewEmail(e)).toBe(false);
    }
  });
});
