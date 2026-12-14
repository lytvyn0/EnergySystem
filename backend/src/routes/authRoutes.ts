import { registerLimiter, loginLimiter } from "../middleware/rateLimitMiddleware";
import { Router } from "express";
import { createClient } from "@supabase/supabase-js";

import {
    authMiddleware,
    AuthRequest
} from "../middleware/authMiddleware";

const router = Router();

function createAuthClient() {
    return createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_ANON_KEY!,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false
            }
        }
    );
}

function createAdminClient() {
    return createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false
            }
        }
    );
}

// Реєстрація користувача
router.post("/register", registerLimiter, async (req, res) => {
    try {
        const {
            email,
            password,
            fullName,
            username
        } = req.body ?? {};

        // Перевірка обов'язкових полів
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            typeof fullName !== "string" ||
            typeof username !== "string" ||
            !email.trim() ||
            !password ||
            !fullName.trim() ||
            !username.trim()
        ) {
            return res.status(400).json({
                status: "error",
                message: "Заповніть усі обов'язкові поля"
            });
        }

        const normalizedEmail =
            email.trim().toLowerCase();

        const normalizedUsername =
            username.trim().toLowerCase();

        // Перевірка електронної пошти
        const emailRegex =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                status: "error",
                message: "Введіть коректну електронну пошту"
            });
        }

        // Перевірка Username
        const usernameRegex =
            /^[a-z0-9_]{3,30}$/;

        if (!usernameRegex.test(normalizedUsername)) {
            return res.status(400).json({
                status: "error",
                message:
                    "Username повинен містити від 3 до 30 латинських літер, цифр або символів підкреслення"
            });
        }

        // Перевірка пароля
        if (password.length < 8) {
            return res.status(400).json({
                status: "error",
                message:
                    "Пароль повинен містити щонайменше 8 символів"
            });
        }

        const admin = createAdminClient();

        // Перевірка унікальності пошти та Username
        const {
            data: registrationCheck,
            error: checkError
        } = await admin.rpc("check_registration", {
            p_email: normalizedEmail,
            p_username: normalizedUsername
        });

        if (checkError || !registrationCheck) {
            console.error(
                "Registration check failed:",
                checkError?.message
            );

            return res.status(500).json({
                status: "error",
                message:
                    "Не вдалося перевірити реєстраційні дані"
            });
        }

        if (registrationCheck.email_exists) {
            return res.status(409).json({
                status: "error",
                code: "EMAIL_EXISTS",
                message:
                    "Обліковий запис із такою поштою вже існує"
            });
        }

        if (registrationCheck.username_exists) {
            return res.status(409).json({
                status: "error",
                code: "USERNAME_EXISTS",
                message:
                    "Це ім'я користувача вже зайняте"
            });
        }

        const client = createAuthClient();

        // Створення облікового запису
        const { data, error } =
            await client.auth.signUp({
                email: normalizedEmail,
                password,
                options: {
                    emailRedirectTo:
    `${process.env.FRONTEND_URL || "http://localhost:5173"}/login`,
                    data: {
                        full_name: fullName.trim(),
                        username: normalizedUsername
                    }
                }
            });

        if (error) {
            console.error(
                "Registration error:",
                error.message
            );

            // Повторна перевірка на випадок
            // одночасних запитів реєстрації
            const { data: conflict } =
                await admin.rpc("check_registration", {
                    p_email: normalizedEmail,
                    p_username: normalizedUsername
                });

            if (conflict?.email_exists) {
                return res.status(409).json({
                    status: "error",
                    code: "EMAIL_EXISTS",
                    message:
                        "Обліковий запис із такою поштою вже існує"
                });
            }

            if (conflict?.username_exists) {
                return res.status(409).json({
                    status: "error",
                    code: "USERNAME_EXISTS",
                    message:
                        "Це ім'я користувача вже зайняте"
                });
            }

            return res.status(400).json({
                status: "error",
                message:
                    "Не вдалося зареєструвати користувача"
            });
        }

        // Обробка прихованої відповіді Supabase
        // при повторній реєстрації
        if (
            data.user &&
            data.user.identities?.length === 0
        ) {
            return res.status(409).json({
                status: "error",
                code: "EMAIL_EXISTS",
                message:
                    "Обліковий запис із такою поштою вже існує"
            });
        }

        res.status(201).json({
            status: "success",
            message:
                "Реєстрація успішна. Перевірте електронну пошту",
            user: data.user,
            session: data.session
        });

    } catch (error) {
        console.error("Registration failed:", error);

        res.status(500).json({
            status: "error",
            message: "Помилка реєстрації"
        });
    }
});

// Авторизація користувача
router.post("/login", loginLimiter, async (req, res) => {
    try {
        const { email, password } = req.body ?? {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                status: "error",
                message: "Введіть електронну пошту та пароль"
            });
        }

        const client = createAuthClient();

        const { data, error } =
            await client.auth.signInWithPassword({
                email: email.trim().toLowerCase(),
                password
            });

        if (error) {
            if (error.code === "email_not_confirmed") {
                return res.status(403).json({
                    status: "error",
                    code: "EMAIL_NOT_CONFIRMED",
                    message:
                        "Підтвердіть електронну пошту"
                });
            }

            return res.status(401).json({
                status: "error",
                message:
                    "Невірна електронна пошта або пароль"
            });
        }

        res.json({
            status: "success",
            message: "Авторизація успішна",
            user: {
                id: data.user.id,
                email: data.user.email
            },
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token
        });

    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Помилка авторизації"
        });
    }
});

// Отримання профілю користувача
router.get(
    "/profile",
    authMiddleware,
    async (req: AuthRequest, res) => {
        try {
            const { data, error } =
                await req.userSupabase!
                    .from("profiles")
                    .select("*")
                    .eq("id", req.userId!)
                    .single();

            if (error) {
                return res.status(400).json({
                    status: "error",
                    message:
                        "Не вдалося отримати профіль"
                });
            }

            const admin = createAdminClient();

const { data: account, error: accountError } =
    await admin.auth.admin.getUserById(
        req.userId!
    );

if (accountError || !account.user) {
    return res.status(500).json({
        status: "error",
        message: "Не вдалося отримати обліковий запис"
    });
}

res.json({
    status: "success",
    profile: {
        ...data,
        email: account.user.email ?? ""
    }
});

        } catch (error) {
            res.status(500).json({
                status: "error",
                message: "Помилка отримання профілю"
            });
        }
    }
);

// Оновлення профілю користувача
router.put(
    "/profile",
    authMiddleware,
    async (req: AuthRequest, res) => {
        try {
            const { fullName, username } = req.body ?? {};

            if (
                typeof fullName !== "string" ||
                typeof username !== "string" ||
                !fullName.trim() ||
                fullName.trim().length > 100
            ) {
                return res.status(400).json({
                    status: "error",
                    message: "Введіть коректне повне ім'я"
                });
            }

            const normalizedUsername =
                username.trim().toLowerCase();

            if (
                !/^[a-z0-9_]{3,30}$/.test(
                    normalizedUsername
                )
            ) {
                return res.status(400).json({
                    status: "error",
                    message:
                        "Username повинен містити від 3 до 30 латинських літер, цифр або символів підкреслення"
                });
            }

            const { data, error } =
                await req.userSupabase!
                    .from("profiles")
                    .update({
                        full_name: fullName.trim(),
                        username: normalizedUsername
                    })
                    .eq("id", req.userId!)
                    .select("*")
                    .single();

            if (error) {
                if (error.code === "23505") {
                    return res.status(409).json({
                        status: "error",
                        code: "USERNAME_EXISTS",
                        message:
                            "Це ім'я користувача вже зайняте"
                    });
                }

                return res.status(400).json({
                    status: "error",
                    message:
                        "Не вдалося оновити профіль"
                });
            }

            res.json({
                status: "success",
                message: "Профіль успішно оновлено",
                profile: data
            });

        } catch (error) {
            console.error("Profile update error:", error);

            res.status(500).json({
                status: "error",
                message: "Помилка оновлення профілю"
            });
        }
    }
);

// Зміна пароля користувача
router.put(
    "/password",
    authMiddleware,
    loginLimiter,
    async (req: AuthRequest, res) => {
        try {
            const {
                currentPassword,
                newPassword
            } = req.body ?? {};

            if (
                typeof currentPassword !== "string" ||
                typeof newPassword !== "string" ||
                !currentPassword ||
                newPassword.length < 8
            ) {
                return res.status(400).json({
                    status: "error",
                    message:
                        "Новий пароль повинен містити щонайменше 8 символів"
                });
            }

            if (currentPassword === newPassword) {
                return res.status(400).json({
                    status: "error",
                    message:
                        "Новий пароль повинен відрізнятися від поточного"
                });
            }

            const admin = createAdminClient();

            const {
                data: account,
                error: accountError
            } = await admin.auth.admin.getUserById(
                req.userId!
            );

            if (
                accountError ||
                !account.user?.email
            ) {
                return res.status(400).json({
                    status: "error",
                    message:
                        "Не вдалося отримати обліковий запис"
                });
            }

            const client = createAuthClient();

            // Перевірка поточного пароля
            const {
                data: verification,
                error: verificationError
            } = await client.auth.signInWithPassword({
                email: account.user.email,
                password: currentPassword
            });

            if (
                verificationError ||
                verification.user?.id !== req.userId
            ) {
                return res.status(401).json({
                    status: "error",
                    message: "Невірний поточний пароль"
                });
            }

            // Оновлення пароля
            const { error: updateError } =
                await client.auth.updateUser({
                    password: newPassword
                });

            if (updateError) {
                return res.status(400).json({
                    status: "error",
                    message:
                        "Не вдалося змінити пароль"
                });
            }

            // Завершення активних сесій
            const { error: signOutError } =
                await client.auth.signOut({
                    scope: "global"
                });

            if (signOutError) {
                console.error(
                    "Session revocation failed:",
                    signOutError.message
                );
            }

            res.json({
                status: "success",
                message:
                    "Пароль успішно змінено. Увійдіть повторно"
            });

        } catch (error) {
            console.error("Password update error:", error);

            res.status(500).json({
                status: "error",
                message: "Помилка зміни пароля"
            });
        }
    }
);

export { router as authRoutes };
