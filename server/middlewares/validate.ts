import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z, ZodType } from 'zod';

/** Reject the request with 400 and a readable message if the body doesn't match the schema. */
export const validateBody = (schema: ZodType) => (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
        const issue = result.error.issues[0];
        const field = issue.path.join('.') || 'body';
        return res.status(400).json({ message: `Invalid ${field}: ${issue.message}` });
    }
    req.body = result.data;
    next();
};

/** Reject malformed MongoDB ids with 400 instead of letting them crash as a 500. */
export const validateIdParam = (req: Request, res: Response, next: NextFunction) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: 'Invalid thumbnail id' });
    }
    next();
};

export const STYLES = ['Bold & Graphic', 'Tech/Futuristic', 'Minimalist', 'Photorealistic', 'Illustrated'] as const;
export const ASPECT_RATIOS = ['16:9', '1:1', '9:16'] as const;
export const COLOR_SCHEMES = ['vibrant', 'sunset', 'forest', 'neon', 'purple', 'monochrome', 'ocean', 'pastel'] as const;

export const registerSchema = z.object({
    name: z.string().trim().min(1, 'is required').max(50, 'must be at most 50 characters'),
    email: z.string().trim().toLowerCase().email('must be a valid email'),
    password: z.string().min(6, 'must be at least 6 characters').max(128, 'must be at most 128 characters'),
});

export const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email('must be a valid email'),
    password: z.string().min(1, 'is required').max(128, 'must be at most 128 characters'),
});

export const generateSchema = z.object({
    title: z.string().trim().min(1, 'is required').max(100, 'must be at most 100 characters'),
    prompt: z.string().trim().max(1000, 'must be at most 1000 characters').optional(),
    style: z.enum(STYLES),
    aspect_ratio: z.enum(ASPECT_RATIOS).optional(),
    color_scheme: z.enum(COLOR_SCHEMES).optional(),
    text_overlay: z.boolean().optional(),
});
