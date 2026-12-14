
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import axios from "axios";
import { useNavigate } from "react-router-dom";

import {
    UserRound,
    Mail,
    AtSign,
    Save,
    Lock,
    ShieldCheck,
    Eye,
    EyeOff,
    AlertCircle,
    CheckCircle2,
    LoaderCircle,
    Info,
    Database,
    Code2,
    Zap
} from "lucide-react";

import { useAuthStore } from "../store/authStore";
import { authService } from "../services/authService";

import "../styles/households.css";
import "../styles/settings.css";

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ||
            "Не вдалося підключитися до сервера.";
    }

    return "Не вдалося виконати операцію.";
}

export default function SettingsPage() {

    const navigate = useNavigate();

    const user = useAuthStore(state => state.user);

    const updateProfile = useAuthStore(
        state => state.updateProfile
    );

    const logout = useAuthStore(
        state => state.logout
    );

    const [fullName, setFullName] =
        useState("");

    const [username, setUsername] =
        useState("");

    const [currentPassword, setCurrentPassword] =
        useState("");

    const [newPassword, setNewPassword] =
        useState("");

    const [confirmPassword, setConfirmPassword] =
        useState("");

    const [showCurrent, setShowCurrent] =
        useState(false);

    const [showNew, setShowNew] =
        useState(false);

    const [showConfirm, setShowConfirm] =
        useState(false);

    const [profileSaving, setProfileSaving] =
        useState(false);

    const [passwordSaving, setPasswordSaving] =
        useState(false);

    const [profileError, setProfileError] =
        useState("");

    const [profileSuccess, setProfileSuccess] =
        useState("");

    const [passwordError, setPasswordError] =
        useState("");

    useEffect(() => {
        setFullName(user?.full_name ?? "");
        setUsername(user?.username ?? "");
    }, [user]);

    const profileChanged =
        fullName.trim() !== (user?.full_name ?? "") ||
        username.trim().toLowerCase() !==
            (user?.username ?? "");

    const initials = (user?.full_name || "User")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(item => item[0]?.toUpperCase())
        .join("");

    async function saveProfile(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        setProfileError("");
        setProfileSuccess("");

        if (!fullName.trim()) {
            setProfileError(
                "Введіть повне ім'я."
            );
            return;
        }

        if (
            !/^[a-z0-9_]{3,30}$/.test(
                username.trim().toLowerCase()
            )
        ) {
            setProfileError(
                "Username: від 3 до 30 латинських літер, цифр або символів підкреслення."
            );
            return;
        }

        setProfileSaving(true);

        try {
            await updateProfile({
                fullName: fullName.trim(),
                username: username.trim().toLowerCase()
            });

            setProfileSuccess(
                "Профіль успішно оновлено."
            );

        } catch (error) {
            setProfileError(getError(error));

        } finally {
            setProfileSaving(false);
        }
    }

    async function changePassword(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        setPasswordError("");

        if (!currentPassword) {
            setPasswordError(
                "Введіть поточний пароль."
            );
            return;
        }

        if (newPassword.length < 8) {
            setPasswordError(
                "Новий пароль повинен містити щонайменше 8 символів."
            );
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordError(
                "Нові паролі не збігаються."
            );
            return;
        }

        if (newPassword === currentPassword) {
            setPasswordError(
                "Новий пароль повинен відрізнятися від поточного."
            );
            return;
        }

        setPasswordSaving(true);

        try {
            await authService.changePassword({
                currentPassword,
                newPassword
            });

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");

            window.alert(
                "Пароль успішно змінено. Увійдіть повторно."
            );

            logout();

            navigate("/login", {
                replace: true
            });

        } catch (error) {
            setPasswordError(getError(error));

        } finally {
            setPasswordSaving(false);
        }
    }

    const passwordChecks = [
        {
            label: "Щонайменше 8 символів",
            valid: newPassword.length >= 8
        },
        {
            label: "Відрізняється від поточного пароля",
            valid:
                newPassword.length > 0 &&
                newPassword !== currentPassword
        },
        {
            label: "Паролі збігаються",
            valid:
                confirmPassword.length > 0 &&
                newPassword === confirmPassword
        }
    ];

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">
                <div>
                    <h1>Налаштування</h1>

                    <p>
                        Керування особистим профілем
                        та безпекою облікового запису.
                    </p>
                </div>
            </section>

            {/* ПРОФІЛЬ */}

            <section className="es-panel st-panel">

                <div className="st-profile-header">

                    <div className="st-avatar">
                        {initials}
                    </div>

                    <div className="st-profile-info">

                        <h2>
                            {user?.full_name || "Користувач"}
                        </h2>

                        <p>
                            @{user?.username || "user"}
                        </p>

                        <span className="st-account-status">
                            <span />
                            Активний обліковий запис
                        </span>

                    </div>

                </div>

                <div className="st-divider" />

                <div className="st-section-heading">

                    <div className="st-icon-box">
                        <UserRound size={23} />
                    </div>

                    <div>
                        <h2>Особиста інформація</h2>

                        <p>
                            Переглядайте та редагуйте
                            дані свого профілю.
                        </p>
                    </div>

                </div>

                {profileError && (
                    <div className="st-message st-error">
                        <AlertCircle size={19} />
                        {profileError}
                    </div>
                )}

                {profileSuccess && (
                    <div className="st-message st-success">
                        <CheckCircle2 size={19} />
                        {profileSuccess}
                    </div>
                )}

                <form onSubmit={saveProfile}>

                    <div className="st-form-grid">

                        <div className="st-field">

                            <label htmlFor="fullName">
                                Повне ім'я
                            </label>

                            <div className="st-input-wrapper">

                                <UserRound size={18} />

                                <input
                                    id="fullName"
                                    type="text"
                                    value={fullName}
                                    maxLength={100}
                                    disabled={profileSaving}
                                    onChange={event => {
                                        setFullName(
                                            event.target.value
                                        );
                                        setProfileSuccess("");
                                    }}
                                    placeholder="Введіть повне ім'я"
                                    required
                                />

                            </div>

                        </div>

                        <div className="st-field">

                            <label htmlFor="username">
                                Ім'я користувача
                            </label>

                            <div className="st-input-wrapper">

                                <AtSign size={18} />

                                <input
                                    id="username"
                                    type="text"
                                    value={username}
                                    maxLength={30}
                                    disabled={profileSaving}
                                    onChange={event => {
                                        setUsername(
                                            event.target.value
                                        );
                                        setProfileSuccess("");
                                    }}
                                    placeholder="Username"
                                    required
                                />

                            </div>

                            <small>
                                Латинські літери, цифри
                                та символ підкреслення.
                            </small>

                        </div>

                        <div className="st-field st-full-width">

                            <label htmlFor="email">
                                Електронна пошта
                            </label>

                            <div className="st-input-wrapper st-readonly">

                                <Mail size={18} />

                                <input
                                    id="email"
                                    type="email"
                                    value={user?.email ?? ""}
                                    readOnly
                                />

                                <Lock size={16} />

                            </div>

                            <small>
                                Електронна пошта використовується
                                для входу в обліковий запис.
                            </small>

                        </div>

                    </div>

                    <div className="st-form-actions">

                        <button
                            type="button"
                            className="st-secondary-button"
                            disabled={
                                !profileChanged ||
                                profileSaving
                            }
                            onClick={() => {
                                setFullName(
                                    user?.full_name ?? ""
                                );

                                setUsername(
                                    user?.username ?? ""
                                );

                                setProfileError("");
                                setProfileSuccess("");
                            }}
                        >
                            Скасувати
                        </button>

                        <button
                            type="submit"
                            className="es-primary-button"
                            disabled={
                                profileSaving ||
                                !profileChanged
                            }
                        >
                            {profileSaving
                                ? <LoaderCircle
                                    size={19}
                                    className="hh-spinner"
                                />
                                : <Save size={19} />
                            }

                            {profileSaving
                                ? "Збереження..."
                                : "Зберегти зміни"}
                        </button>

                    </div>

                </form>

            </section>

            {/* БЕЗПЕКА */}

            <section className="es-panel st-panel">

                <div className="st-section-heading">

                    <div className="st-icon-box">
                        <ShieldCheck size={24} />
                    </div>

                    <div>
                        <h2>Безпека облікового запису</h2>

                        <p>
                            Змініть пароль для захисту
                            особистих даних.
                        </p>
                    </div>

                </div>

                {passwordError && (
                    <div className="st-message st-error">
                        <AlertCircle size={19} />
                        {passwordError}
                    </div>
                )}

                <form onSubmit={changePassword}>

                    <div className="st-password-grid">

                        <div className="st-field">

                            <label htmlFor="currentPassword">
                                Поточний пароль
                            </label>

                            <div className="st-input-wrapper">

                                <Lock size={18} />

                                <input
                                    id="currentPassword"
                                    type={
                                        showCurrent
                                            ? "text"
                                            : "password"
                                    }
                                    autoComplete="current-password"
                                    value={currentPassword}
                                    disabled={passwordSaving}
                                    onChange={event =>
                                        setCurrentPassword(
                                            event.target.value
                                        )
                                    }
                                    placeholder="Введіть поточний пароль"
                                    required
                                />

                                <button
                                    type="button"
                                    className="st-eye-button"
                                    aria-label={
                                        showCurrent
                                            ? "Приховати пароль"
                                            : "Показати пароль"
                                    }
                                    onClick={() =>
                                        setShowCurrent(!showCurrent)
                                    }
                                >
                                    {showCurrent
                                        ? <EyeOff size={19} />
                                        : <Eye size={19} />}
                                </button>

                            </div>

                        </div>

                        <div className="st-field">

                            <label htmlFor="newPassword">
                                Новий пароль
                            </label>

                            <div className="st-input-wrapper">

                                <Lock size={18} />

                                <input
                                    id="newPassword"
                                    type={
                                        showNew
                                            ? "text"
                                            : "password"
                                    }
                                    autoComplete="new-password"
                                    value={newPassword}
                                    disabled={passwordSaving}
                                    onChange={event =>
                                        setNewPassword(
                                            event.target.value
                                        )
                                    }
                                    placeholder="Введіть новий пароль"
                                    required
                                />

                                <button
                                    type="button"
                                    className="st-eye-button"
                                    aria-label={
                                        showNew
                                            ? "Приховати пароль"
                                            : "Показати пароль"
                                    }
                                    onClick={() =>
                                        setShowNew(!showNew)
                                    }
                                >
                                    {showNew
                                        ? <EyeOff size={19} />
                                        : <Eye size={19} />}
                                </button>

                            </div>

                        </div>

                        <div className="st-field">

                            <label htmlFor="confirmPassword">
                                Підтвердження нового пароля
                            </label>

                            <div className="st-input-wrapper">

                                <Lock size={18} />

                                <input
                                    id="confirmPassword"
                                    type={
                                        showConfirm
                                            ? "text"
                                            : "password"
                                    }
                                    autoComplete="new-password"
                                    value={confirmPassword}
                                    disabled={passwordSaving}
                                    onChange={event =>
                                        setConfirmPassword(
                                            event.target.value
                                        )
                                    }
                                    placeholder="Повторіть новий пароль"
                                    required
                                />

                                <button
                                    type="button"
                                    className="st-eye-button"
                                    aria-label={
                                        showConfirm
                                            ? "Приховати пароль"
                                            : "Показати пароль"
                                    }
                                    onClick={() =>
                                        setShowConfirm(!showConfirm)
                                    }
                                >
                                    {showConfirm
                                        ? <EyeOff size={19} />
                                        : <Eye size={19} />}
                                </button>

                            </div>

                        </div>

                    </div>

                    <div className="st-password-checks">

                        <h3>Вимоги до нового пароля</h3>

                        {passwordChecks.map(item => (
                            <div
                                key={item.label}
                                className={
                                    item.valid
                                        ? "st-check st-check-valid"
                                        : "st-check"
                                }
                            >
                                <CheckCircle2 size={17} />
                                {item.label}
                            </div>
                        ))}

                    </div>

                    <div className="st-security-note">

                        <Info size={19} />

                        <p>
                            Після зміни пароля необхідно
                            повторно увійти в обліковий запис.
                        </p>

                    </div>

                    <div className="st-form-actions">

                        <button
                            type="submit"
                            className="es-primary-button"
                            disabled={
                                passwordSaving ||
                                !currentPassword ||
                                !passwordChecks.every(
                                    item => item.valid
                                )
                            }
                        >
                            {passwordSaving
                                ? <LoaderCircle
                                    size={19}
                                    className="hh-spinner"
                                />
                                : <Lock size={19} />
                            }

                            {passwordSaving
                                ? "Оновлення..."
                                : "Змінити пароль"}
                        </button>

                    </div>

                </form>

            </section>

            {/* ПРО ПРОГРАМУ */}

            <section className="es-panel st-panel">

                <div className="st-section-heading">

                    <div className="st-icon-box">
                        <Info size={24} />
                    </div>

                    <div>
                        <h2>Інформація про програму</h2>

                        <p>
                            Система моделювання енергоспоживання
                            та резервного живлення.
                        </p>
                    </div>

                </div>

                <div className="st-about-grid">

                    <div className="st-about-item">
                        <Zap size={22} />
                        <span>Назва програми</span>
                        <strong>EnergySystem</strong>
                    </div>

                    <div className="st-about-item">
                        <Code2 size={22} />
                        <span>Версія</span>
                        <strong>1.0.0</strong>
                    </div>

                    <div className="st-about-item">
                        <Database size={22} />
                        <span>База даних</span>
                        <strong>PostgreSQL / Supabase</strong>
                    </div>

                    <div className="st-about-item">
                        <Code2 size={22} />
                        <span>Технології</span>
                        <strong>React / Node.js</strong>
                    </div>

                </div>

                <div className="st-footer">
                    © 2026 EnergySystem
                </div>

            </section>

        </div>
    );
}
