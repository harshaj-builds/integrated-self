// App Review demo accounts (docs/spec.md "Reviewer sign-in"). Pure, so it can be unit tested.

/** The only emails that sign in with a password. Everyone else uses Apple, Google or the magic link. */
export const REVIEW_EMAILS = ['demo+review@integratedself.app', 'demo2+review@integratedself.app'] as const;

/** Exact match after trimming spaces; email addresses are compared without case. */
export const isReviewEmail = (email: string) => (REVIEW_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
