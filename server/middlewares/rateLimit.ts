import { Request } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const ipKey = (req: Request) => ipKeyGenerator(req.ip || 'unknown');
const disabled = () => process.env.NODE_ENV === 'test' && !process.env.RATE_LIMIT_IN_TESTS;

/**
 * Login: 10 attempts per 15 minutes per email address. Keyed on the account
 * being targeted (not the IP), so it still works behind a proxy where many
 * users share one IP, and it stops password guessing against one account.
 */
export const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: disabled,
    keyGenerator: (req) => `login:${String(req.body?.email || '').trim().toLowerCase() || ipKey(req)}`,
    message: { message: 'Too many login attempts. Please try again in 15 minutes.' },
});

/** Sign-up: 20 new accounts per hour per IP. */
export const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: disabled,
    keyGenerator: ipKey,
    message: { message: 'Too many sign-ups from this network. Please try again later.' },
});

/** Generation calls a paid AI API: 10 thumbnails per hour per user. */
export const generateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: disabled,
    keyGenerator: (req) => `gen:${req.session?.userId || ipKey(req)}`,
    message: { message: 'Generation limit reached (10 per hour). Please try again later.' },
});
