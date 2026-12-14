
import { rateLimit } from "express-rate-limit";

export const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        status: "error",
        code: "TOO_MANY_REQUESTS",
        message: "Забагато спроб реєстрації. Спробуйте через 15 хвилин."
    }
});

export const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
        status: "error",
        code: "TOO_MANY_REQUESTS",
        message: "Забагато спроб входу. Спробуйте через 15 хвилин."
    }
});