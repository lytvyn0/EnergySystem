
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";

import {
    Wallet,
    Sun,
    Moon,
    Plus,
    Pencil,
    Trash2,
    House,
    X,
    Check,
    AlertCircle,
    LoaderCircle,
    Calculator,
    Clock
} from "lucide-react";

import { Link } from "react-router-dom";

import { householdService } from "../services/householdService";
import { tariffService } from "../services/tariffService";
import { useAuthStore } from "../store/authStore";

import type { Household } from "../types/household";
import type { Tariff, TariffData } from "../types/tariff";

import "../styles/households.css";
import "../styles/backup.css";
import "../styles/tariffs.css";

const defaults: TariffData = {
    name: "",
    day_rate: 4.32,
    night_rate: 2.16,
    night_start: "23:00",
    night_end: "07:00"
};

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ||
            "Не вдалося підключитися до сервера.";
    }

    return "Не вдалося виконати операцію.";
}

function money(value: number) {
    return value.toLocaleString("uk-UA", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function getTime(value: string | null | undefined, fallback: string) {
    return (value || fallback).slice(0, 5);
}

export default function TariffsPage() {
    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Household[]>([]);

    const [tariffs, setTariffs] =
        useState<Tariff[]>([]);

    const [householdId, setHouseholdId] = useState("");
    const [selectedId, setSelectedId] = useState("");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [formError, setFormError] = useState("");

    const [modalOpen, setModalOpen] = useState(false);

    const [editing, setEditing] =
        useState<Tariff | null>(null);

    const [deleting, setDeleting] =
        useState<Tariff | null>(null);

    const [form, setForm] =
        useState<TariffData>({ ...defaults });

    const [tariffType, setTariffType] =
        useState<"single" | "dual">("dual");

    const [dayEnergy, setDayEnergy] = useState(5);
    const [nightEnergy, setNightEnergy] = useState(2);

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

    // Завантаження тарифів
    useEffect(() => {
        if (!householdId) return;

        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");
            setTariffs([]);
            setSelectedId("");

            try {
                const data =
                    await tariffService.getAll(householdId);

                if (cancelled) return;

                setTariffs(data);

                const savedId = localStorage.getItem(
                    `activeTariffId:${user?.id}:${householdId}`
                );

                const selected =
                    data.find(item => item.id === savedId) ??
                    data[0];

                setSelectedId(selected?.id ?? "");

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
    }, [householdId, user?.id]);

    useEffect(() => {
        if (!success) return;

        const timer = window.setTimeout(
            () => setSuccess(""),
            4000
        );

        return () => window.clearTimeout(timer);
    }, [success]);

    function selectTariff(id: string) {
        setSelectedId(id);

        const key =
            `activeTariffId:${user?.id}:${householdId}`;

        if (id) {
            localStorage.setItem(key, id);
        } else {
            localStorage.removeItem(key);
        }
    }

    const selectedTariff =
        tariffs.find(item => item.id === selectedId);

    const dayCost =
        dayEnergy * (selectedTariff?.day_rate ?? 0);

    const nightCost =
        nightEnergy * (selectedTariff?.night_rate ?? 0);

    const dailyCost = dayCost + nightCost;
    const monthlyCost = dailyCost * 30;

    const singleZoneCost =
        (dayEnergy + nightEnergy) *
        (selectedTariff?.day_rate ?? 0);

    const monthlySavings =
        (singleZoneCost - dailyCost) * 30;

    function openModal(tariff?: Tariff) {
        setEditing(tariff ?? null);

        if (tariff) {
            setForm({
                name: tariff.name,
                day_rate: tariff.day_rate,
                night_rate: tariff.night_rate,
                night_start: getTime(
                    tariff.night_start,
                    "23:00"
                ),
                night_end: getTime(
                    tariff.night_end,
                    "07:00"
                )
            });

            setTariffType(
                tariff.day_rate === tariff.night_rate
                    ? "single"
                    : "dual"
            );

        } else {
            setForm({ ...defaults });
            setTariffType("dual");
        }

        setFormError("");
        setModalOpen(true);
    }

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (saving || !householdId) return;

        setFormError("");

        const payload: TariffData = {
            ...form,
            name: form.name.trim(),
            night_rate: tariffType === "single"
                ? form.day_rate
                : form.night_rate,
            night_start: tariffType === "single"
                ? "23:00"
                : form.night_start,
            night_end: tariffType === "single"
                ? "07:00"
                : form.night_end
        };

        if (
            payload.name.length < 2 ||
            !Number.isFinite(payload.day_rate) ||
            !Number.isFinite(payload.night_rate) ||
            payload.day_rate < 0 ||
            payload.night_rate < 0 ||
            payload.day_rate > 1000 ||
            payload.night_rate > 1000 ||
            !payload.night_start ||
            !payload.night_end ||
            payload.night_start === payload.night_end
        ) {
            setFormError("Перевірте параметри тарифу.");
            return;
        }

        setSaving(true);

        try {
            if (editing) {
                const updated = await tariffService.update(
                    householdId,
                    editing.id,
                    payload
                );

                setTariffs(previous =>
                    previous.map(item =>
                        item.id === updated.id
                            ? updated
                            : item
                    )
                );

                setSuccess("Тариф успішно оновлено.");

            } else {
                const created = await tariffService.create(
                    householdId,
                    payload
                );

                setTariffs(previous => [
                    ...previous,
                    created
                ]);

                if (!selectedId) {
                    selectTariff(created.id);
                }

                setSuccess("Тариф успішно створено.");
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
            await tariffService.remove(
                householdId,
                deleting.id
            );

            const remaining = tariffs.filter(
                item => item.id !== deleting.id
            );

            setTariffs(remaining);

            if (selectedId === deleting.id) {
                selectTariff(remaining[0]?.id ?? "");
            }

            setDeleting(null);
            setSuccess("Тариф успішно видалено.");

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
                    <h1>Тарифи</h1>
                    <p>
                        Керуйте вартістю електроенергії
                        та аналізуйте витрати.
                    </p>
                </div>

                <button
                    className="es-primary-button"
                    disabled={!householdId || loading || saving}
                    onClick={() => openModal()}
                >
                    <Plus size={19} />
                    Додати тариф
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
                            setTariffs([]);
                            setSelectedId("");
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
                    <section className="tf-statistics">

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-green">
                                <Wallet size={25} />
                            </div>

                            <div>
                                <span>Усього тарифів</span>
                                <strong>{tariffs.length}</strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-yellow">
                                <Sun size={25} />
                            </div>

                            <div>
                                <span>Денний тариф</span>

                                <strong>
                                    {selectedTariff
                                        ? money(selectedTariff.day_rate)
                                        : "—"}
                                    {" "}грн
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-blue">
                                <Moon size={25} />
                            </div>

                            <div>
                                <span>Нічний тариф</span>

                                <strong>
                                    {selectedTariff
                                        ? money(selectedTariff.night_rate)
                                        : "—"}
                                    {" "}грн
                                </strong>
                            </div>
                        </article>

                    </section>

                    {tariffs.length === 0 ? (
                        <article className="es-panel hh-empty">
                            <div className="es-empty-icon">
                                <Wallet size={40} />
                            </div>

                            <h2>Тарифи відсутні</h2>

                            <p>
                                Додайте тариф для розрахунку
                                вартості електроенергії.
                            </p>

                            <button
                                className="es-primary-button"
                                onClick={() => openModal()}
                            >
                                <Plus size={18} />
                                Додати тариф
                            </button>
                        </article>
                    ) : (
                        <>
                            <section className="tf-cards">

                                {tariffs.map(tariff => {
                                    const active =
                                        tariff.id === selectedId;

                                    const dual =
                                        tariff.day_rate !==
                                        tariff.night_rate;

                                    return (
                                        <article
                                            key={tariff.id}
                                            className={
                                                `es-panel tf-card ${
                                                    active
                                                        ? "tf-active"
                                                        : ""
                                                }`
                                            }
                                        >
                                            <div className="tf-card-header">
                                                <div className="es-icon-box es-color-green">
                                                    <Wallet size={24} />
                                                </div>

                                                <div>
                                                    <h3>{tariff.name}</h3>

                                                    <span>
                                                        {dual
                                                            ? "Двозонний тариф"
                                                            : "Однозонний тариф"}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="tf-rates">
                                                <div className="tf-day">
                                                    <Sun size={22} />

                                                    <span>Денний</span>

                                                    <strong>
                                                        {money(tariff.day_rate)}
                                                    </strong>

                                                    <small>грн/кВт·год</small>
                                                </div>

                                                <div className="tf-night">
                                                    <Moon size={22} />

                                                    <span>Нічний</span>

                                                    <strong>
                                                        {money(tariff.night_rate)}
                                                    </strong>

                                                    <small>грн/кВт·год</small>
                                                </div>
                                            </div>

                                            <div className="tf-period">
                                                <Clock size={16} />

                                                {dual
                                                    ? `Нічний період: ${
                                                        getTime(tariff.night_start, "23:00")
                                                    } – ${
                                                        getTime(tariff.night_end, "07:00")
                                                    }`
                                                    : "Єдина ціна протягом доби"}
                                            </div>

                                            <div className="tf-card-actions">

                                                <button
                                                    className={
                                                        active
                                                            ? "tf-selected"
                                                            : "es-primary-button"
                                                    }
                                                    disabled={active || saving}
                                                    onClick={() =>
                                                        selectTariff(tariff.id)
                                                    }
                                                >
                                                    {active && <Check size={17} />}

                                                    {active
                                                        ? "Вибрано"
                                                        : "Вибрати"}
                                                </button>

                                                <button
                                                    className="hh-icon-button"
                                                    title="Редагувати"
                                                    disabled={saving}
                                                    onClick={() =>
                                                        openModal(tariff)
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
                                                        setDeleting(tariff);
                                                    }}
                                                >
                                                    <Trash2 size={17} />
                                                </button>

                                            </div>
                                        </article>
                                    );
                                })}

                            </section>

                            {selectedTariff && (
                                <section className="es-panel tf-calculator">

                                    <div className="tf-calculator-header">
                                        <div className="es-icon-box es-color-green">
                                            <Calculator size={25} />
                                        </div>

                                        <div>
                                            <h2>Оцінка витрат</h2>

                                            <p>
                                                Вибраний тариф:{" "}
                                                {selectedTariff.name}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="tf-consumption">

                                        <div className="hh-form-group">
                                            <label>
                                                Денне споживання, кВт·год
                                            </label>

                                            <input
                                                type="number"
                                                min={0}
                                                max={100000}
                                                step={0.1}
                                                value={dayEnergy}
                                                onChange={event =>
                                                    setDayEnergy(
                                                        Math.min(
                                                            100000,
                                                            Math.max(
                                                                0,
                                                                Number(event.target.value) || 0
                                                            )
                                                        )
                                                    )
                                                }
                                            />
                                        </div>

                                        <div className="hh-form-group">
                                            <label>
                                                Нічне споживання, кВт·год
                                            </label>

                                            <input
                                                type="number"
                                                min={0}
                                                max={100000}
                                                step={0.1}
                                                value={nightEnergy}
                                                onChange={event =>
                                                    setNightEnergy(
                                                        Math.min(
                                                            100000,
                                                            Math.max(
                                                                0,
                                                                Number(event.target.value) || 0
                                                            )
                                                        )
                                                    )
                                                }
                                            />
                                        </div>

                                    </div>

                                    <div className="tf-results">

                                        <div>
                                            <span>Вартість за добу</span>

                                            <strong>
                                                {money(dailyCost)} грн
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Вартість за 30 днів</span>

                                            <strong>
                                                {money(monthlyCost)} грн
                                            </strong>
                                        </div>

                                        <div>
                                            <span>
                                                {monthlySavings >= 0
                                                    ? "Економія за місяць"
                                                    : "Додаткові витрати за місяць"}
                                            </span>

                                            <strong>
                                                {money(Math.abs(monthlySavings))}
                                                {" "}грн
                                            </strong>
                                        </div>

                                    </div>

                                    <p className="tf-note">
                                        Порівняння з оплатою всього
                                        споживання за денним тарифом.
                                        Розрахунок за 30 днів.
                                    </p>

                                </section>
                            )}
                        </>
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
                            <div className="es-icon-box es-color-green">
                                <Wallet size={25} />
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
                                ? "Редагувати тариф"
                                : "Новий тариф"}
                        </h2>

                        <p className="hh-modal-description">
                            Вкажіть вартість електроенергії.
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
                                    <label>Назва тарифу *</label>

                                    <input
                                        autoFocus
                                        required
                                        minLength={2}
                                        maxLength={100}
                                        placeholder="Домашній тариф"
                                        value={form.name}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                name: event.target.value
                                            })
                                        }
                                    />
                                </div>

                                <div className="hh-form-group">
                                    <label>Тип тарифу</label>

                                    <div className="tf-type-selector">
                                        <button
                                            type="button"
                                            className={
                                                tariffType === "single"
                                                    ? "tf-type-active"
                                                    : ""
                                            }
                                            onClick={() =>
                                                setTariffType("single")
                                            }
                                        >
                                            <Sun size={18} />
                                            Однозонний
                                        </button>

                                        <button
                                            type="button"
                                            className={
                                                tariffType === "dual"
                                                    ? "tf-type-active"
                                                    : ""
                                            }
                                            onClick={() =>
                                                setTariffType("dual")
                                            }
                                        >
                                            <Moon size={18} />
                                            Двозонний
                                        </button>
                                    </div>
                                </div>

                                <div className="hh-form-group">
                                    <label>
                                        {tariffType === "single"
                                            ? "Вартість, грн/кВт·год"
                                            : "Денний тариф, грн/кВт·год"}
                                    </label>

                                    <input
                                        type="number"
                                        required
                                        min={0}
                                        max={1000}
                                        step={0.01}
                                        value={form.day_rate}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                day_rate: Number(
                                                    event.target.value
                                                )
                                            })
                                        }
                                    />
                                </div>

                                {tariffType === "dual" && (
                                    <>
                                        <div className="hh-form-group">
                                            <label>
                                                Нічний тариф, грн/кВт·год
                                            </label>

                                            <input
                                                type="number"
                                                required
                                                min={0}
                                                max={1000}
                                                step={0.01}
                                                value={form.night_rate}
                                                onChange={event =>
                                                    setForm({
                                                        ...form,
                                                        night_rate: Number(
                                                            event.target.value
                                                        )
                                                    })
                                                }
                                            />
                                        </div>

                                        <div className="bk-form-grid">

                                            <div className="hh-form-group">
                                                <label>Початок нічного тарифу</label>

                                                <input
                                                    type="time"
                                                    required
                                                    value={form.night_start}
                                                    onChange={event =>
                                                        setForm({
                                                            ...form,
                                                            night_start: event.target.value
                                                        })
                                                    }
                                                />
                                            </div>

                                            <div className="hh-form-group">
                                                <label>Кінець нічного тарифу</label>

                                                <input
                                                    type="time"
                                                    required
                                                    value={form.night_end}
                                                    onChange={event =>
                                                        setForm({
                                                            ...form,
                                                            night_end: event.target.value
                                                        })
                                                    }
                                                />
                                            </div>

                                        </div>
                                    </>
                                )}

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
                            Видалити тариф «{deleting.name}»?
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
