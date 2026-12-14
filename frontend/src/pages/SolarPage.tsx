
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";

import {
    Sun,
    Zap,
    Activity,
    Plus,
    Pencil,
    Trash2,
    House,
    BatteryCharging,
    X,
    Check,
    AlertCircle,
    LoaderCircle,
    Search
} from "lucide-react";

import { Link } from "react-router-dom";

import { householdService } from "../services/householdService";
import { backupService } from "../services/backupService";
import { solarService } from "../services/solarService";
import { useAuthStore } from "../store/authStore";

import type { Household } from "../types/household";
import type { BackupSystem } from "../types/backup";

import type {
    SolarPanel,
    SolarPanelData
} from "../types/solar";

import "../styles/households.css";
import "../styles/backup.css";
import "../styles/solar.css";

const defaults: SolarPanelData = {
    name: "",
    power_w: 450,
    quantity: 1,
    efficiency: 0.85
};

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ||
            "Не вдалося підключитися до сервера.";
    }

    return "Не вдалося виконати операцію.";
}

export default function SolarPage() {
    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Household[]>([]);

    const [systems, setSystems] =
        useState<BackupSystem[]>([]);

    const [panels, setPanels] =
        useState<SolarPanel[]>([]);

    const [householdId, setHouseholdId] = useState("");
    const [systemId, setSystemId] = useState("");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [formError, setFormError] = useState("");

    const [search, setSearch] = useState("");
    const [sunHours, setSunHours] = useState(5);

    const [modalOpen, setModalOpen] = useState(false);

    const [editing, setEditing] =
        useState<SolarPanel | null>(null);

    const [deleting, setDeleting] =
        useState<SolarPanel | null>(null);

    const [form, setForm] =
        useState<SolarPanelData>({ ...defaults });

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

    // Завантаження систем резервного живлення
    useEffect(() => {
        if (!householdId) return;

        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");
            setSystems([]);
            setPanels([]);
            setSystemId("");

            try {
                const data =
                    await backupService.getAll(householdId);

                if (cancelled) return;

                setSystems(data);
                setSystemId(data[0]?.id ?? "");

                if (data.length === 0) {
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
    }, [householdId]);

    // Завантаження сонячних панелей
    useEffect(() => {
        if (!systemId) return;

        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");

            try {
                const data =
                    await solarService.getAll(systemId);

                if (!cancelled) setPanels(data);

            } catch (error) {
                if (!cancelled) {
                    setError(getError(error));
                }

            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void load();

        return () => {
            cancelled = true;
        };
    }, [systemId]);

    useEffect(() => {
        if (!success) return;

        const timer = window.setTimeout(
            () => setSuccess(""),
            4000
        );

        return () => window.clearTimeout(timer);
    }, [success]);

    const totalQuantity = panels.reduce(
        (sum, panel) =>
            sum + (panel.quantity ?? 1),
        0
    );

    const totalPower = panels.reduce(
        (sum, panel) =>
            sum +
            panel.power_w *
            (panel.quantity ?? 1),
        0
    );

    const effectivePower = panels.reduce(
        (sum, panel) =>
            sum +
            panel.power_w *
            (panel.quantity ?? 1) *
            (panel.efficiency ?? 0.85),
        0
    );

    const dailyEnergy =
        effectivePower * sunHours / 1000;

    const filteredPanels = panels.filter(panel =>
        panel.name.toLowerCase().includes(
            search.toLowerCase().trim()
        )
    );

    function openModal(panel?: SolarPanel) {
        setEditing(panel ?? null);

        setForm(panel
            ? {
                name: panel.name,
                power_w: panel.power_w,
                quantity: panel.quantity ?? 1,
                efficiency: panel.efficiency ?? 0.85
            }
            : { ...defaults }
        );

        setFormError("");
        setModalOpen(true);
    }

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (saving || !systemId) return;

        setFormError("");

        if (
            form.name.trim().length < 2 ||
            !Number.isFinite(form.power_w) ||
            form.power_w <= 0 ||
            form.power_w > 10000 ||
            !Number.isInteger(form.quantity) ||
            form.quantity < 1 ||
            form.quantity > 10000 ||
            !Number.isFinite(form.efficiency) ||
            form.efficiency <= 0 ||
            form.efficiency > 1
        ) {
            setFormError("Перевірте введені параметри.");
            return;
        }

        setSaving(true);

        try {
            const payload = {
                ...form,
                name: form.name.trim()
            };

            if (editing) {
                const updated = await solarService.update(
                    systemId,
                    editing.id,
                    payload
                );

                setPanels(previous =>
                    previous.map(panel =>
                        panel.id === updated.id
                            ? updated
                            : panel
                    )
                );

                setSuccess("Сонячну панель оновлено.");

            } else {
                const created = await solarService.create(
                    systemId,
                    payload
                );

                setPanels(previous => [
                    ...previous,
                    created
                ]);

                setSuccess("Сонячну панель додано.");
            }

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
            await solarService.remove(
                systemId,
                deleting.id
            );

            setPanels(previous =>
                previous.filter(
                    panel => panel.id !== deleting.id
                )
            );

            setDeleting(null);
            setSuccess("Сонячну панель видалено.");

        } catch (error) {
            setFormError(getError(error));

        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">
                <div>
                    <h1>Сонячні панелі</h1>
                    <p>
                        Керуйте сонячною генерацією
                        вашого домогосподарства.
                    </p>
                </div>

                <button
                    className="es-primary-button"
                    disabled={!systemId || loading || saving}
                    onClick={() => openModal()}
                >
                    <Plus size={19} />
                    Додати панель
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
                            setSystems([]);
                            setPanels([]);
                            setSystemId("");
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

            {systems.length > 0 && (
                <section className="es-panel bk-selector">
                    <BatteryCharging size={22} />

                    <label>Система резервного живлення</label>

                    <select
                        value={systemId}
                        disabled={
                            loading || saving ||
                            modalOpen || !!deleting
                        }
                        onChange={event => {
                            setLoading(true);
                            setPanels([]);
                            setSystemId(event.target.value);
                        }}
                    >
                        {systems.map(system => (
                            <option
                                key={system.id}
                                value={system.id}
                            >
                                {system.name}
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
            ) : systems.length === 0 ? (
                <article className="es-panel hh-empty">
                    <div className="es-empty-icon">
                        <BatteryCharging size={40} />
                    </div>

                    <h2>Немає систем резервного живлення</h2>

                    <p>
                        Створіть систему, до якої будуть
                        підключені сонячні панелі.
                    </p>

                    <Link
                        to="/dashboard/backup"
                        className="es-primary-button"
                    >
                        Створити систему
                    </Link>
                </article>
            ) : (
                <>
                    <section className="sl-statistics">

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-yellow">
                                <Sun size={25} />
                            </div>

                            <div>
                                <span>Усього панелей</span>
                                <strong>{totalQuantity}</strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-blue">
                                <Zap size={25} />
                            </div>

                            <div>
                                <span>Номінальна потужність</span>
                                <strong>
                                    {totalPower.toFixed(0)} Вт
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-green">
                                <Activity size={25} />
                            </div>

                            <div>
                                <span>Добова генерація</span>
                                <strong>
                                    {dailyEnergy.toFixed(2)} кВт·год
                                </strong>
                            </div>
                        </article>

                    </section>

                    <section className="es-panel sl-generation">

                        <div className="sl-generation-header">
                            <div className="es-icon-box es-color-yellow">
                                <Sun size={25} />
                            </div>

                            <div>
                                <h2>Оцінка сонячної генерації</h2>

                                <p>
                                    Налаштуйте еквівалентні години
                                    повного сонячного освітлення.
                                </p>
                            </div>
                        </div>

                        <div className="sl-range-header">
                            <span>Сонячні години на добу</span>
                            <strong>{sunHours} год</strong>
                        </div>

                        <input
                            className="sl-range"
                            type="range"
                            min={0}
                            max={12}
                            step={0.5}
                            value={sunHours}
                            onChange={event =>
                                setSunHours(
                                    Number(event.target.value)
                                )
                            }
                        />

                        <div className="sl-range-labels">
                            <span>0 год</span>
                            <span>6 год</span>
                            <span>12 год</span>
                        </div>

                        <div className="sl-generation-results">
                            <div>
                                <span>Ефективна потужність</span>
                                <strong>
                                    {effectivePower.toFixed(0)} Вт
                                </strong>
                            </div>

                            <div>
                                <span>Генерація за добу</span>
                                <strong>
                                    {dailyEnergy.toFixed(2)} кВт·год
                                </strong>
                            </div>

                            <div>
                                <span>Генерація за 30 днів</span>
                                <strong>
                                    {(dailyEnergy * 30).toFixed(2)}
                                    {" "}кВт·год
                                </strong>
                            </div>
                        </div>

                    </section>

                    <div className="sl-search">
                        <Search size={20} />

                        <input
                            placeholder="Пошук сонячних панелей..."
                            value={search}
                            onChange={event =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    {panels.length === 0 ? (
                        <article className="es-panel hh-empty">
                            <div className="es-empty-icon">
                                <Sun size={40} />
                            </div>

                            <h2>Сонячні панелі відсутні</h2>

                            <p>
                                Додайте панелі для розрахунку
                                сонячної генерації.
                            </p>

                            <button
                                className="es-primary-button"
                                onClick={() => openModal()}
                            >
                                <Plus size={18} />
                                Додати панель
                            </button>
                        </article>
                    ) : (
                        <section className="es-panel sl-list">

                            <h2>Список сонячних панелей</h2>

                            <p className="sl-muted">
                                Знайдено: {filteredPanels.length}
                            </p>

                            <div className="sl-table-wrapper">
                                <table className="sl-table">
                                    <thead>
                                        <tr>
                                            <th>Панель</th>
                                            <th>Потужність</th>
                                            <th>Кількість</th>
                                            <th>Загальна потужність</th>
                                            <th>Коефіцієнт</th>
                                            <th>кВт·год/добу</th>
                                            <th>Дії</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filteredPanels.map(panel => (
                                            <tr key={panel.id}>
                                                <td>
                                                    <div className="sl-panel-name">
                                                        <div className="es-icon-box es-color-yellow">
                                                            <Sun size={21} />
                                                        </div>

                                                        <strong>{panel.name}</strong>
                                                    </div>
                                                </td>

                                                <td>{panel.power_w} Вт</td>

                                                <td>{panel.quantity ?? 1}</td>

                                                <td>
                                                    {panel.power_w *
                                                        (panel.quantity ?? 1)} Вт
                                                </td>

                                                <td>
                                                    {((panel.efficiency ?? 0.85) *
                                                        100).toFixed(0)}%
                                                </td>

                                                <td className="bk-green">
                                                    {(
                                                        panel.power_w *
                                                        (panel.quantity ?? 1) *
                                                        (panel.efficiency ?? 0.85) *
                                                        sunHours / 1000
                                                    ).toFixed(2)}
                                                </td>

                                                <td>
                                                    <div className="bk-actions">
                                                        <button
                                                            className="hh-icon-button"
                                                            title="Редагувати"
                                                            disabled={saving}
                                                            onClick={() =>
                                                                openModal(panel)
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
                                                                setDeleting(panel);
                                                            }}
                                                        >
                                                            <Trash2 size={17} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}

                                        {filteredPanels.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    className="sl-no-results"
                                                >
                                                    Панелей не знайдено.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}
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
                            <div className="es-icon-box es-color-yellow">
                                <Sun size={25} />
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
                                ? "Редагувати сонячну панель"
                                : "Нова сонячна панель"}
                        </h2>

                        <p className="hh-modal-description">
                            Вкажіть характеристики обладнання.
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
                                    <label>Назва панелі *</label>

                                    <input
                                        autoFocus
                                        required
                                        minLength={2}
                                        maxLength={100}
                                        placeholder="Longi Solar 450W"
                                        value={form.name}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                name: event.target.value
                                            })
                                        }
                                    />
                                </div>

                                <div className="bk-form-grid">

                                    <div className="hh-form-group">
                                        <label>Потужність панелі, Вт</label>

                                        <input
                                            type="number"
                                            required
                                            min={1}
                                            max={10000}
                                            step="any"
                                            value={form.power_w}
                                            onChange={event =>
                                                setForm({
                                                    ...form,
                                                    power_w: Number(
                                                        event.target.value
                                                    )
                                                })
                                            }
                                        />
                                    </div>

                                    <div className="hh-form-group">
                                        <label>Кількість, шт.</label>

                                        <input
                                            type="number"
                                            required
                                            min={1}
                                            max={10000}
                                            step={1}
                                            value={form.quantity}
                                            onChange={event =>
                                                setForm({
                                                    ...form,
                                                    quantity: Number(
                                                        event.target.value
                                                    )
                                                })
                                            }
                                        />
                                    </div>

                                </div>

                                <div className="hh-form-group">
                                    <label>Коефіцієнт генерації, %</label>

                                    <input
                                        type="number"
                                        required
                                        min={1}
                                        max={100}
                                        step="any"
                                        value={Number(
                                            (form.efficiency * 100).toFixed(4)
                                        )}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                efficiency: Number(
                                                    event.target.value
                                                ) / 100
                                            })
                                        }
                                    />

                                    <span className="sl-input-hint">
                                        Враховує орієнтовні втрати
                                        сонячної генерації.
                                    </span>
                                </div>

                                <div className="sl-form-preview">
                                    <Sun size={28} />

                                    <div>
                                        <span>Загальна потужність</span>

                                        <strong>
                                            {form.power_w * form.quantity}
                                            {" "}Вт
                                        </strong>

                                        <span>
                                            Орієнтовна генерація:{" "}
                                            {(
                                                form.power_w *
                                                form.quantity *
                                                form.efficiency *
                                                sunHours / 1000
                                            ).toFixed(2)}
                                            {" "}кВт·год/добу
                                        </span>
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
                            Видалити «{deleting.name}»?
                            Цю дію неможливо скасувати.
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
