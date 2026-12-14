
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";

import {
    CalendarClock,
    CalendarDays,
    Clock,
    Zap,
    ZapOff,
    Plus,
    Pencil,
    Trash2,
    House,
    X,
    Check,
    AlertCircle,
    LoaderCircle,
    ChevronLeft,
    ChevronRight
} from "lucide-react";

import { Link } from "react-router-dom";

import { householdService } from "../services/householdService";
import { outageService } from "../services/outageService";
import { useAuthStore } from "../store/authStore";

import type { Household } from "../types/household";
import type { Outage, OutageData } from "../types/outage";

import "../styles/households.css";
import "../styles/backup.css";
import "../styles/outages.css";

function localDate(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function localDateTime(value: string) {
    const date = new Date(value);

    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${localDate(date)}T${hours}:${minutes}`;
}

function formatDateTime(value: string) {
    return new Date(value).toLocaleString("uk-UA", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function formatHours(hours: number) {
    return hours.toLocaleString("uk-UA", {
        maximumFractionDigits: 2
    });
}

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ||
            "Не вдалося підключитися до сервера.";
    }

    return "Не вдалося виконати операцію.";
}

interface Interval {
    start: number;
    end: number;
}

// Об'єднання періодів, що перетинаються
function mergeIntervals(intervals: Interval[]) {
    const sorted = [...intervals].sort(
        (a, b) => a.start - b.start
    );

    const result: Interval[] = [];

    for (const interval of sorted) {
        const last = result[result.length - 1];

        if (last && interval.start <= last.end) {
            last.end = Math.max(last.end, interval.end);
        } else {
            result.push({ ...interval });
        }
    }

    return result;
}

export default function OutagesPage() {
    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Household[]>([]);

    const [outages, setOutages] =
        useState<Outage[]>([]);

    const [householdId, setHouseholdId] = useState("");

    const [selectedDate, setSelectedDate] =
        useState(localDate(new Date()));

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [formError, setFormError] = useState("");

    const [modalOpen, setModalOpen] = useState(false);

    const [editing, setEditing] =
        useState<Outage | null>(null);

    const [deleting, setDeleting] =
        useState<Outage | null>(null);

    const [form, setForm] = useState<OutageData>({
        start_at: "",
        end_at: "",
        description: ""
    });

    // Завантаження домогосподарств
    useEffect(() => {
        let cancelled = false;

        async function load() {
            try {
                const data = await householdService.getAll();

                if (cancelled) return;

                setHouseholds(data);

                const savedId =
                    localStorage.getItem(storageKey);

                const selected =
                    data.find(item => item.id === savedId) ??
                    data[0];

                if (selected) {
                    setHouseholdId(selected.id);

                    localStorage.setItem(
                        storageKey,
                        selected.id
                    );
                } else {
                    setLoading(false);
                }

            } catch (error) {
                if (!cancelled) {
                    setError(getError(error));
                    setLoading(false);
                }
            }
        }

        void load();

        return () => {
            cancelled = true;
        };
    }, [storageKey]);

    // Завантаження відключень
    useEffect(() => {
        if (!householdId) return;

        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");
            setOutages([]);

            try {
                const data =
                    await outageService.getAll(householdId);

                if (!cancelled) setOutages(data);

            } catch (error) {
                if (!cancelled) setError(getError(error));

            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void load();

        return () => {
            cancelled = true;
        };
    }, [householdId]);

    useEffect(() => {
        if (!success) return;

        const timer = window.setTimeout(
            () => setSuccess(""),
            4000
        );

        return () => window.clearTimeout(timer);
    }, [success]);

    // Межі вибраної доби
    const dayStart = new Date(
        `${selectedDate}T00:00:00`
    ).getTime();

    const nextDay = new Date(dayStart);
    nextDay.setDate(nextDay.getDate() + 1);

    const dayEnd = nextDay.getTime();
    const dayDuration = dayEnd - dayStart;

    // Відключення, що потрапляють у вибрану добу
    const dailyOutages = outages
        .filter(outage =>
            new Date(outage.start_at).getTime() < dayEnd &&
            new Date(outage.end_at).getTime() > dayStart
        )
        .sort((a, b) =>
            new Date(a.start_at).getTime() -
            new Date(b.start_at).getTime()
        );

    const intervals = mergeIntervals(
        dailyOutages.map(outage => ({
            start: Math.max(
                dayStart,
                new Date(outage.start_at).getTime()
            ),
            end: Math.min(
                dayEnd,
                new Date(outage.end_at).getTime()
            )
        }))
    );

    const outageHours = intervals.reduce(
        (sum, interval) =>
            sum + (interval.end - interval.start) / 3600000,
        0
    );

    const availableHours =
        dayDuration / 3600000 - outageHours;

    const availability =
        availableHours / (dayDuration / 3600000) * 100;

    function changeDate(offset: number) {
        const date = new Date(`${selectedDate}T12:00:00`);

        date.setDate(date.getDate() + offset);

        setSelectedDate(localDate(date));
    }

    function openModal(outage?: Outage) {
        setEditing(outage ?? null);

        setForm(outage
            ? {
                start_at: localDateTime(outage.start_at),
                end_at: localDateTime(outage.end_at),
                description: outage.description ?? ""
            }
            : {
                start_at: `${selectedDate}T08:00`,
                end_at: `${selectedDate}T12:00`,
                description: ""
            }
        );

        setFormError("");
        setModalOpen(true);
    }

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (saving || !householdId) return;

        setFormError("");

        const start = new Date(form.start_at);
        const end = new Date(form.end_at);

        if (
            !Number.isFinite(start.getTime()) ||
            !Number.isFinite(end.getTime()) ||
            end.getTime() <= start.getTime()
        ) {
            setFormError(
                "Кінець відключення має бути пізніше початку."
            );
            return;
        }

        setSaving(true);

        try {
            const payload: OutageData = {
                start_at: start.toISOString(),
                end_at: end.toISOString(),
                description: form.description?.trim() || null
            };

            if (editing) {
                const updated = await outageService.update(
                    householdId,
                    editing.id,
                    payload
                );

                setOutages(previous =>
                    previous.map(item =>
                        item.id === updated.id
                            ? updated
                            : item
                    )
                );

                setSuccess("Відключення успішно оновлено.");

            } else {
                const created = await outageService.create(
                    householdId,
                    payload
                );

                setOutages(previous => [
                    ...previous,
                    created
                ]);

                setSuccess("Відключення успішно додано.");
            }

            setSelectedDate(localDate(start));
            setModalOpen(false);

        } catch (error) {
            setFormError(getError(error));

        } finally {
            setSaving(false);
        }
    }

    async function handleDelete() {
        if (!deleting || saving) return;

        setSaving(true);
        setFormError("");

        try {
            await outageService.remove(
                householdId,
                deleting.id
            );

            setOutages(previous =>
                previous.filter(
                    item => item.id !== deleting.id
                )
            );

            setDeleting(null);
            setSuccess("Відключення успішно видалено.");

        } catch (error) {
            setFormError(getError(error));

        } finally {
            setSaving(false);
        }
    }

    const formDuration = (
        new Date(form.end_at).getTime() -
        new Date(form.start_at).getTime()
    ) / 3600000;

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">
                <div>
                    <h1>Графіки відключень</h1>

                    <p>
                        Плануйте періоди відсутності
                        електропостачання.
                    </p>
                </div>

                <button
                    className="es-primary-button"
                    disabled={!householdId || loading || saving}
                    onClick={() => openModal()}
                >
                    <Plus size={19} />
                    Додати відключення
                </button>
            </section>

            {error && (
                <div className="hh-message hh-error">
                    <AlertCircle size={19} />
                    {error}

                    <button
                        className="hh-message-close"
                        onClick={() => setError("")}
                    >
                        <X size={18} />
                    </button>
                </div>
            )}

            {success && (
                <div className="hh-message hh-success">
                    <Check size={19} />
                    {success}

                    <button
                        className="hh-message-close"
                        onClick={() => setSuccess("")}
                    >
                        <X size={18} />
                    </button>
                </div>
            )}

            {households.length > 0 && (
                <section className="es-panel bk-selector">
                    <House size={22} />

                    <label>Домогосподарство</label>

                    <select
                        value={householdId}
                        disabled={
                            loading || saving ||
                            modalOpen || !!deleting
                        }
                        onChange={event => {
                            const id = event.target.value;

                            setLoading(true);
                            setOutages([]);
                            setHouseholdId(id);

                            localStorage.setItem(
                                storageKey,
                                id
                            );
                        }}
                    >
                        {households.map(item => (
                            <option
                                key={item.id}
                                value={item.id}
                            >
                                {item.name}
                            </option>
                        ))}
                    </select>
                </section>
            )}

            {loading ? (
                <article className="es-panel hh-loading">
                    <LoaderCircle
                        className="hh-spinner"
                        size={32}
                    />

                    <p>Завантаження...</p>
                </article>
            ) : households.length === 0 ? (
                <article className="es-panel hh-empty">
                    <div className="es-empty-icon">
                        <House size={40} />
                    </div>

                    <h2>Немає домогосподарств</h2>

                    <p>Спочатку створіть домогосподарство.</p>

                    <Link
                        to="/dashboard/households"
                        className="es-primary-button"
                    >
                        Створити домогосподарство
                    </Link>
                </article>
            ) : (
                <>
                    <section className="es-panel ot-date-panel">
                        <div className="ot-date-title">
                            <CalendarDays size={23} />

                            <div>
                                <strong>Дата графіка</strong>
                                <span>
                                    Виберіть день для перегляду
                                </span>
                            </div>
                        </div>

                        <div className="ot-date-controls">
                            <button
                                className="hh-icon-button"
                                title="Попередній день"
                                onClick={() => changeDate(-1)}
                            >
                                <ChevronLeft size={20} />
                            </button>

                            <input
                                type="date"
                                value={selectedDate}
                                onChange={event => {
                                    if (event.target.value) {
                                        setSelectedDate(
                                            event.target.value
                                        );
                                    }
                                }}
                            />

                            <button
                                className="hh-icon-button"
                                title="Наступний день"
                                onClick={() => changeDate(1)}
                            >
                                <ChevronRight size={20} />
                            </button>

                            <button
                                className="hh-cancel-button"
                                onClick={() =>
                                    setSelectedDate(
                                        localDate(new Date())
                                    )
                                }
                            >
                                Сьогодні
                            </button>
                        </div>
                    </section>

                    <section className="ot-statistics">

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-green">
                                <Zap size={25} />
                            </div>

                            <div>
                                <span>Зі світлом</span>

                                <strong>
                                    {formatHours(availableHours)} год
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="ot-red-icon">
                                <ZapOff size={25} />
                            </div>

                            <div>
                                <span>Без світла</span>

                                <strong>
                                    {formatHours(outageHours)} год
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-blue">
                                <CalendarClock size={25} />
                            </div>

                            <div>
                                <span>Періодів відключення</span>
                                <strong>{intervals.length}</strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-yellow">
                                <Clock size={25} />
                            </div>

                            <div>
                                <span>Доступність мережі</span>

                                <strong>
                                    {availability.toFixed(1)}%
                                </strong>
                            </div>
                        </article>

                    </section>

                    <section className="es-panel ot-timeline-panel">

                        <div className="ot-section-header">
                            <div>
                                <h2>Графік електропостачання</h2>

                                <p>
                                    Заплановані відключення
                                    протягом вибраної доби.
                                </p>
                            </div>

                            <div className="es-icon-box es-color-green">
                                <CalendarClock size={24} />
                            </div>
                        </div>

                        <div className="ot-timeline">

                            {intervals.map((interval, index) => (
                                <div
                                    key={index}
                                    className="ot-timeline-outage"
                                    style={{
                                        left: `${
                                            (interval.start - dayStart) /
                                            dayDuration * 100
                                        }%`,
                                        width: `${
                                            (interval.end - interval.start) /
                                            dayDuration * 100
                                        }%`
                                    }}
                                    title={
                                        `${formatDateTime(
                                            new Date(interval.start).toISOString()
                                        )} — ${formatDateTime(
                                            new Date(interval.end).toISOString()
                                        )}`
                                    }
                                />
                            ))}

                            {Array.from(
                                { length: 23 },
                                (_, index) => index + 1
                            ).map(hour => {
                                const tick = new Date(dayStart);
                                tick.setHours(hour, 0, 0, 0);

                                return (
                                    <div
                                        key={hour}
                                        className="ot-timeline-divider"
                                        style={{
                                            left: `${
                                                (tick.getTime() - dayStart) /
                                                dayDuration * 100
                                            }%`
                                        }}
                                    />
                                );
                            })}

                        </div>

                        <div className="ot-timeline-labels">
                            {[0, 4, 8, 12, 16, 20, 24].map(hour => {
                                const tick = new Date(dayStart);
                                tick.setHours(hour, 0, 0, 0);

                                return (
                                    <span
                                        key={hour}
                                        style={{
                                            left: `${
                                                (tick.getTime() - dayStart) /
                                                dayDuration * 100
                                            }%`,
                                            transform: hour === 0
                                                ? "none"
                                                : hour === 24
                                                    ? "translateX(-100%)"
                                                    : "translateX(-50%)"
                                        }}
                                    >
                                        {String(hour).padStart(2, "0")}:00
                                    </span>
                                );
                            })}
                        </div>

                        <div className="ot-legend">
                            <span>
                                <i className="ot-legend-green" />
                                Електропостачання
                            </span>

                            <span>
                                <i className="ot-legend-red" />
                                Відключення
                            </span>
                        </div>

                    </section>

                    <section className="es-panel ot-list">

                        <div className="ot-section-header">
                            <div>
                                <h2>Заплановані відключення</h2>

                                <p>
                                    Записів: {dailyOutages.length}
                                </p>
                            </div>
                        </div>

                        {dailyOutages.length === 0 ? (
                            <div className="ot-empty">
                                <div className="es-empty-icon">
                                    <Zap size={38} />
                                </div>

                                <h3>Відключення не заплановані</h3>

                                <p>
                                    На вибрану дату немає
                                    запланованих відключень.
                                </p>

                                <button
                                    className="es-primary-button"
                                    onClick={() => openModal()}
                                >
                                    <Plus size={18} />
                                    Додати відключення
                                </button>
                            </div>
                        ) : (
                            <div className="ot-table-wrapper">
                                <table className="ot-table">
                                    <thead>
                                        <tr>
                                            <th>Початок</th>
                                            <th>Кінець</th>
                                            <th>Тривалість</th>
                                            <th>Опис</th>
                                            <th>Дії</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {dailyOutages.map(outage => (
                                            <tr key={outage.id}>
                                                <td>
                                                    <div className="ot-outage-name">
                                                        <div className="ot-red-icon">
                                                            <ZapOff size={20} />
                                                        </div>

                                                        {formatDateTime(
                                                            outage.start_at
                                                        )}
                                                    </div>
                                                </td>

                                                <td>
                                                    {formatDateTime(
                                                        outage.end_at
                                                    )}
                                                </td>

                                                <td>
                                                    <span className="ot-duration">
                                                        {formatHours(
                                                            (
                                                                new Date(outage.end_at).getTime() -
                                                                new Date(outage.start_at).getTime()
                                                            ) / 3600000
                                                        )} год
                                                    </span>
                                                </td>

                                                <td>
                                                    {outage.description || "—"}
                                                </td>

                                                <td>
                                                    <div className="bk-actions">
                                                        <button
                                                            className="hh-icon-button"
                                                            title="Редагувати"
                                                            disabled={saving}
                                                            onClick={() =>
                                                                openModal(outage)
                                                            }
                                                        >
                                                            <Pencil size={17} />
                                                        </button>

                                                        <button
                                                            className="hh-icon-button hh-delete-button"
                                                            title="Видалити"
                                                            disabled={saving}
                                                            onClick={() => {
                                                                setFormError("");
                                                                setDeleting(outage);
                                                            }}
                                                        >
                                                            <Trash2 size={17} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                    </section>
                </>
            )}

            {modalOpen && (
                <div className="hh-modal-overlay">
                    <div
                        className="hh-modal bk-modal"
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className="hh-modal-header">
                            <div className="ot-red-icon">
                                <CalendarClock size={25} />
                            </div>

                            <button
                                className="hh-close-button"
                                disabled={saving}
                                onClick={() => setModalOpen(false)}
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <h2>
                            {editing
                                ? "Редагувати відключення"
                                : "Нове відключення"}
                        </h2>

                        <p className="hh-modal-description">
                            Вкажіть період відсутності
                            електропостачання.
                        </p>

                        {formError && (
                            <div className="hh-message hh-error">
                                <AlertCircle size={18} />
                                {formError}
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>
                            <fieldset
                                className="bk-fieldset"
                                disabled={saving}
                            >
                                <div className="hh-form-group">
                                    <label>Початок відключення *</label>

                                    <input
                                        type="datetime-local"
                                        required
                                        value={form.start_at}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                start_at: event.target.value
                                            })
                                        }
                                    />
                                </div>

                                <div className="hh-form-group">
                                    <label>Кінець відключення *</label>

                                    <input
                                        type="datetime-local"
                                        required
                                        value={form.end_at}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                end_at: event.target.value
                                            })
                                        }
                                    />
                                </div>

                                <div className="hh-form-group">
                                    <label>Опис</label>

                                    <textarea
                                        className="ot-textarea"
                                        rows={3}
                                        maxLength={500}
                                        placeholder="Планове відключення..."
                                        value={form.description ?? ""}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                description: event.target.value
                                            })
                                        }
                                    />
                                </div>

                                <div className="ot-form-preview">
                                    <Clock size={25} />

                                    <div>
                                        <span>Тривалість відключення</span>

                                        <strong>
                                            {Number.isFinite(formDuration) &&
                                                formDuration > 0
                                                ? formatHours(formDuration)
                                                : "0"} год
                                        </strong>
                                    </div>
                                </div>

                            </fieldset>

                            <div className="hh-modal-actions">
                                <button
                                    type="button"
                                    className="hh-cancel-button"
                                    disabled={saving}
                                    onClick={() => setModalOpen(false)}
                                >
                                    Скасувати
                                </button>

                                <button
                                    type="submit"
                                    className="es-primary-button"
                                    disabled={saving}
                                >
                                    {saving
                                        ? <LoaderCircle
                                            size={17}
                                            className="hh-spinner"
                                        />
                                        : <Check size={17} />}

                                    {saving
                                        ? "Збереження..."
                                        : "Зберегти"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleting && (
                <div className="hh-modal-overlay">
                    <div
                        className="hh-modal"
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className="hh-modal-header">
                            <div className="hh-danger-icon">
                                <Trash2 size={25} />
                            </div>

                            <button
                                className="hh-close-button"
                                disabled={saving}
                                onClick={() => setDeleting(null)}
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <h2>Підтвердження видалення</h2>

                        <p className="hh-modal-description">
                            Видалити відключення від{" "}
                            {formatDateTime(deleting.start_at)}?
                        </p>

                        {formError && (
                            <div className="hh-message hh-error">
                                <AlertCircle size={18} />
                                {formError}
                            </div>
                        )}

                        <div className="hh-modal-actions">
                            <button
                                className="hh-cancel-button"
                                disabled={saving}
                                onClick={() => setDeleting(null)}
                            >
                                Скасувати
                            </button>

                            <button
                                className="hh-danger-button"
                                disabled={saving}
                                onClick={() => void handleDelete()}
                            >
                                <Trash2 size={17} />

                                {saving
                                    ? "Видалення..."
                                    : "Видалити"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}
