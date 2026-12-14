
import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import {
    Zap,
    User,
    AtSign,
    Mail,
    Lock,
    Eye,
    EyeOff
} from "lucide-react";

import { authService } from "../services/authService";
import "../styles/auth.css";

export default function RegisterPage() {
    const [fullName, setFullName] = useState("");
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();

        setError("");
        setSuccess("");

        const normalizedUsername =
            username.trim().toLowerCase();

        const normalizedEmail =
            email.trim().toLowerCase();

        if (!fullName.trim()) {
            setError("Введіть ім'я та прізвище.");
            return;
        }

        if (!/^[a-z0-9_]{3,30}$/.test(normalizedUsername)) {
            setError(
                "Ім'я користувача повинно містити від 3 до 30 латинських літер, цифр або символів підкреслення."
            );
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            setError("Введіть коректну електронну пошту.");
            return;
        }

        if (password.length < 8) {
            setError(
                "Пароль повинен містити щонайменше 8 символів."
            );
            return;
        }

        if (password !== confirmPassword) {
            setError("Паролі не збігаються.");
            return;
        }

        setLoading(true);

        try {
            const response = await authService.register({
                fullName: fullName.trim(),
                username: normalizedUsername,
                email: normalizedEmail,
                password
            });

            setSuccess(
                response.session
                    ? "Реєстрація успішна. Тепер ви можете увійти."
                    : "Реєстрація успішна! Перевірте електронну пошту та підтвердьте обліковий запис."
            );

            setFullName("");
            setUsername("");
            setEmail("");
            setPassword("");
            setConfirmPassword("");

        } catch (err) {
            if (axios.isAxiosError(err)) {
                const code = err.response?.data?.code;

                if (code === "EMAIL_EXISTS") {
                    setError(
                        "Обліковий запис із такою електронною поштою вже існує."
                    );
                } else if (code === "USERNAME_EXISTS") {
                    setError(
                        "Це ім'я користувача вже зайняте. Оберіть інше."
                    );
                } else {
                    setError(
                        err.response?.data?.message ||
                        "Не вдалося підключитися до сервера."
                    );
                }
            } else {
                setError(
                    "Виникла помилка під час реєстрації."
                );
            }

        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="auth-container">

            <div className="auth-brand">
                <div className="brand-content">

                    <div className="brand-logo">
                        <Zap size={64} />
                    </div>

                    <h1>EnergySystem</h1>

                    <p>
                        Контролюйте споживання електроенергії,
                        плануйте резервне живлення
                        та оптимізуйте витрати.
                    </p>

                </div>
            </div>

            <div className="auth-main">
                <div className="auth-form-wrapper">

                    <h2>Створення облікового запису</h2>

                    <p className="auth-subtitle">
                        Зареєструйтеся для роботи із системою
                    </p>

                    {error && (
                        <div className="auth-error" role="alert">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="auth-success" role="status">
                            {success}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>

                        <div className="form-group">
                            <label htmlFor="fullName">
                                Ім'я та прізвище
                            </label>

                            <div className="input-wrapper">
                                <User size={19} />

                                <input
                                    id="fullName"
                                    type="text"
                                    placeholder="Ім'я та прізвище"
                                    value={fullName}
                                    onChange={e =>
                                        setFullName(e.target.value)
                                    }
                                    autoComplete="name"
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="username">
                                Ім'я користувача (Username)
                            </label>

                            <div className="input-wrapper">
                                <AtSign size={19} />

                                <input
                                    id="username"
                                    type="text"
                                    placeholder="Наприклад: energy_user"
                                    value={username}
                                    onChange={e =>
                                        setUsername(
                                            e.target.value.toLowerCase()
                                        )
                                    }
                                    autoComplete="username"
                                    minLength={3}
                                    maxLength={30}
                                    required
                                />
                            </div>

                            <small className="input-hint">
                                Латинські літери, цифри та _
                            </small>
                        </div>

                        <div className="form-group">
                            <label htmlFor="registerEmail">
                                Електронна пошта
                            </label>

                            <div className="input-wrapper">
                                <Mail size={19} />

                                <input
                                    id="registerEmail"
                                    type="email"
                                    placeholder="name@example.com"
                                    value={email}
                                    onChange={e =>
                                        setEmail(e.target.value)
                                    }
                                    autoComplete="email"
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="registerPassword">
                                Пароль
                            </label>

                            <div className="input-wrapper">
                                <Lock size={19} />

                                <input
                                    id="registerPassword"
                                    type={
                                        showPassword
                                            ? "text"
                                            : "password"
                                    }
                                    placeholder="Мінімум 8 символів"
                                    value={password}
                                    onChange={e =>
                                        setPassword(e.target.value)
                                    }
                                    autoComplete="new-password"
                                    minLength={8}
                                    required
                                />

                                <button
                                    type="button"
                                    className="password-toggle"
                                    aria-label={
                                        showPassword
                                            ? "Приховати пароль"
                                            : "Показати пароль"
                                    }
                                    onClick={() =>
                                        setShowPassword(!showPassword)
                                    }
                                >
                                    {showPassword
                                        ? <EyeOff size={19} />
                                        : <Eye size={19} />
                                    }
                                </button>
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="confirmPassword">
                                Підтвердження пароля
                            </label>

                            <div className="input-wrapper">
                                <Lock size={19} />

                                <input
                                    id="confirmPassword"
                                    type={
                                        showPassword
                                            ? "text"
                                            : "password"
                                    }
                                    placeholder="Повторіть пароль"
                                    value={confirmPassword}
                                    onChange={e =>
                                        setConfirmPassword(
                                            e.target.value
                                        )
                                    }
                                    autoComplete="new-password"
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="auth-button"
                            disabled={loading || !!success}
                        >
                            {loading
                                ? "Реєстрація..."
                                : "Зареєструватися"
                            }
                        </button>

                    </form>

                    <div className="auth-switch">
                        Вже маєте обліковий запис?

                        <Link to="/login">
                            Увійти
                        </Link>
                    </div>

                    <div className="auth-footer">
                        © 2026 EnergySystem
                    </div>

                </div>
            </div>
        </div>
    );
}
