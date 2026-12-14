import axios from "axios";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
    Zap,
    Mail,
    Lock,
    Eye,
    EyeOff,
    Activity,
    BatteryCharging,
    ChartNoAxesCombined
} from "lucide-react";

import { useAuthStore } from "../store/authStore";
import "../styles/auth.css";

export default function LoginPage() {
    const navigate = useNavigate();
    const login = useAuthStore(state => state.login);

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();

        setError("");
        setLoading(true);

        try {
            await login({ email, password });
            navigate("/dashboard", { replace: true });

        } catch (err) {
    if (axios.isAxiosError(err)) {
        setError(
            err.response?.data?.message ||
            "Не вдалося підключитися до сервера."
        );
    } else {
        setError("Виникла помилка авторизації.");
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
                        Інтелектуальна система управління
                        енергоспоживанням домогосподарства
                    </p>

                    <div className="brand-features">

                        <div>
                            <Activity size={22} />
                            Аналіз енергоспоживання
                        </div>

                        <div>
                            <BatteryCharging size={22} />
                            Моделювання відключень
                        </div>

                        <div>
                            <ChartNoAxesCombined size={22} />
                            Оптимізація витрат
                        </div>

                    </div>
                </div>
            </div>

            <div className="auth-main">

                <div className="auth-form-wrapper">

                    <h2>Вхід до системи</h2>

                    <p className="auth-subtitle">
                        Увійдіть до свого облікового запису
                    </p>

                    {error && (
                        <div className="auth-error">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>

                        <div className="form-group">

                            <label htmlFor="email">
                                Електронна пошта
                            </label>

                            <div className="input-wrapper">
                                <Mail size={19} />

                                <input
                                    id="email"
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

                            <label htmlFor="password">
                                Пароль
                            </label>

                            <div className="input-wrapper">
                                <Lock size={19} />

                                <input
                                    id="password"
                                    type={
                                        showPassword
                                            ? "text"
                                            : "password"
                                    }
                                    placeholder="Введіть пароль"
                                    value={password}
                                    onChange={e =>
                                        setPassword(e.target.value)
                                    }
                                    autoComplete="current-password"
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

                        <button
                            type="submit"
                            className="auth-button"
                            disabled={loading}
                        >
                            {loading
                                ? "Виконується вхід..."
                                : "Увійти"
                            }
                        </button>

                    </form>

                    <div className="auth-switch">
                        Ще не маєте облікового запису?

                        <Link to="/register">
                            Зареєструватися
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