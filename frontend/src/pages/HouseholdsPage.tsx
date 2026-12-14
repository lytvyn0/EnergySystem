
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import axios from "axios";

import {
    House,
    Plus,
    Search,
    MapPin,
    Pencil,
    Trash2,
    Check,
    X,
    CalendarDays,
    LoaderCircle,
    AlertCircle,
    Building2
} from "lucide-react";

import { householdService } from "../services/householdService";
import { useAuthStore } from "../store/authStore";

import type {
    Household,
    HouseholdData
} from "../types/household";

import "../styles/households.css";

function getErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;

        if (message === "Household not found") {
            return "Домогосподарство не знайдено.";
        }

        if (message === "Invalid household data") {
            return "Перевірте правильність введених даних.";
        }

        if (error.response?.status === 401) {
            return "Сесія завершилася. Увійдіть повторно.";
        }

        if (!error.response) {
            return "Не вдалося підключитися до сервера.";
        }
    }

    return "Не вдалося виконати операцію. Спробуйте ще раз.";
}

export default function HouseholdsPage() {
    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Household[]>([]);

    const [activeId, setActiveId] =
        useState<string | null>(null);

    const [search, setSearch] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [modalOpen, setModalOpen] = useState(false);

    const [editing, setEditing] =
        useState<Household | null>(null);

    const [deleting, setDeleting] =
        useState<Household | null>(null);

    const [name, setName] = useState("");
    const [address, setAddress] = useState("");

    const [formError, setFormError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadHouseholds() {
            setIsLoading(true);
            setError("");

            try {
                const data =
                    await householdService.getAll();

                if (cancelled) return;

                setHouseholds(data);

                const savedId =
                    localStorage.getItem(storageKey);

                const selectedId =
                    data.some(item => item.id === savedId)
                        ? savedId
                        : data[0]?.id ?? null;

                setActiveId(selectedId);

                if (selectedId) {
                    localStorage.setItem(
                        storageKey,
                        selectedId
                    );
                } else {
                    localStorage.removeItem(storageKey);
                }

            } catch (error) {
                if (!cancelled) {
                    setError(getErrorMessage(error));
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        }

        void loadHouseholds();

        return () => {
            cancelled = true;
        };
    }, [storageKey]);

    useEffect(() => {
        if (!success) return;

        const timer = window.setTimeout(() => {
            setSuccess("");
        }, 4000);

        return () => window.clearTimeout(timer);
    }, [success]);

    const activeHousehold = households.find(
        item => item.id === activeId
    );

    const filteredHouseholds = households.filter(item => {
        const query = search.trim().toLowerCase();

        return (
            item.name.toLowerCase().includes(query) ||
            (item.address ?? "")
                .toLowerCase()
                .includes(query)
        );
    });

    function selectHousehold(id: string) {
        setActiveId(id);

        localStorage.setItem(storageKey, id);

        setSuccess("Активне домогосподарство змінено.");
    }

    function openCreateModal() {
        setEditing(null);
        setName("");
        setAddress("");
        setFormError("");
        setModalOpen(true);
    }

    function openEditModal(household: Household) {
        setEditing(household);
        setName(household.name);
        setAddress(household.address ?? "");
        setFormError("");
        setModalOpen(true);
    }

    function closeModal() {
        if (isSaving) return;

        setModalOpen(false);
        setEditing(null);
        setFormError("");
    }

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (isSaving) return;

        setFormError("");

        const cleanName = name.trim();
        const cleanAddress = address.trim();

        if (cleanName.length < 2) {
            setFormError(
                "Назва повинна містити щонайменше 2 символи."
            );
            return;
        }

        if (cleanName.length > 100) {
            setFormError(
                "Назва не може перевищувати 100 символів."
            );
            return;
        }

        if (cleanAddress.length > 250) {
            setFormError(
                "Адреса не може перевищувати 250 символів."
            );
            return;
        }

        const payload: HouseholdData = {
            name: cleanName,
            address: cleanAddress || null
        };

        setIsSaving(true);

        try {
            if (editing) {
                const updated =
                    await householdService.update(
                        editing.id,
                        payload
                    );

                setHouseholds(previous =>
                    previous.map(item =>
                        item.id === updated.id
                            ? updated
                            : item
                    )
                );

                setSuccess(
                    "Домогосподарство успішно оновлено."
                );

            } else {
                const created =
                    await householdService.create(payload);

                setHouseholds(previous => [
                    created,
                    ...previous
                ]);

                if (!activeId) {
                    setActiveId(created.id);

                    localStorage.setItem(
                        storageKey,
                        created.id
                    );
                }

                setSuccess(
                    "Домогосподарство успішно створено."
                );
            }

            setModalOpen(false);
            setEditing(null);
            setError("");

        } catch (error) {
            setFormError(getErrorMessage(error));

        } finally {
            setIsSaving(false);
        }
    }

    async function handleDelete() {
        if (!deleting || isSaving) return;

        setIsSaving(true);
        setFormError("");

        try {
            await householdService.remove(deleting.id);

            const remaining = households.filter(
                item => item.id !== deleting.id
            );

            setHouseholds(remaining);

            if (activeId === deleting.id) {
                const nextId =
                    remaining[0]?.id ?? null;

                setActiveId(nextId);

                if (nextId) {
                    localStorage.setItem(
                        storageKey,
                        nextId
                    );
                } else {
                    localStorage.removeItem(storageKey);
                }
            }

            setDeleting(null);

            setSuccess(
                "Домогосподарство успішно видалено."
            );

        } catch (error) {
            setFormError(getErrorMessage(error));

        } finally {
            setIsSaving(false);
        }
    }

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">
                <div>
                    <h1>Домогосподарства</h1>
                    <p>
                        Створюйте та керуйте об'єктами
                        енергоспоживання.
                    </p>
                </div>

                <button
                    className="es-primary-button"
                    onClick={openCreateModal}
                    disabled={isLoading || !!error}
                >
                    <Plus size={19} />
                    Додати домогосподарство
                </button>
            </section>

            {error && (
                <div className="hh-message hh-error">
                    <AlertCircle size={19} />
                    {error}

                    <button
                        className="hh-retry"
                        onClick={() => window.location.reload()}
                    >
                        Повторити
                    </button>
                </div>
            )}

            {success && (
                <div
                    className="hh-message hh-success"
                    role="status"
                >
                    <Check size={19} />
                    {success}

                    <button
                        className="hh-message-close"
                        aria-label="Закрити повідомлення"
                        onClick={() => setSuccess("")}
                    >
                        <X size={18} />
                    </button>
                </div>
            )}

            <section className="hh-summary">

                <article className="es-panel hh-summary-card">
                    <div className="es-icon-box es-color-green">
                        <Building2 size={24} />
                    </div>

                    <div>
                        <span>Усього домогосподарств</span>
                        <strong>
                            {isLoading || error
                                ? "—"
                                : households.length}
                        </strong>
                    </div>
                </article>

                <article className="es-panel hh-summary-card">
                    <div className="es-icon-box es-color-blue">
                        <House size={24} />
                    </div>

                    <div>
                        <span>Активне домогосподарство</span>
                        <strong>
                            {activeHousehold?.name ??
                                "Не вибрано"}
                        </strong>
                    </div>
                </article>

            </section>

            <div className="hh-search">
                <Search size={20} />

                <input
                    type="search"
                    placeholder="Пошук за назвою або адресою..."
                    aria-label="Пошук домогосподарств"
                    value={search}
                    onChange={event =>
                        setSearch(event.target.value)
                    }
                />
            </div>

            {isLoading ? (
                <div className="es-panel hh-loading">
                    <LoaderCircle
                        size={32}
                        className="hh-spinner"
                    />
                    <p>Завантаження домогосподарств...</p>
                </div>

            ) : error ? null

            : households.length === 0 ? (

                <article className="es-panel hh-empty">
                    <div className="es-empty-icon">
                        <House size={40} />
                    </div>

                    <h2>Домогосподарств поки немає</h2>

                    <p>
                        Створіть перше домогосподарство,
                        щоб додавати побутові прилади,
                        обладнання та виконувати розрахунки.
                    </p>

                    <button
                        className="es-primary-button"
                        onClick={openCreateModal}
                    >
                        <Plus size={18} />
                        Створити домогосподарство
                    </button>
                </article>

            ) : filteredHouseholds.length === 0 ? (

                <article className="es-panel hh-empty">
                    <div className="es-empty-icon">
                        <Search size={36} />
                    </div>

                    <h2>Нічого не знайдено</h2>

                    <p>
                        Спробуйте змінити пошуковий запит.
                    </p>

                    <button
                        className="es-secondary-button"
                        onClick={() => setSearch("")}
                    >
                        Очистити пошук
                    </button>
                </article>

            ) : (

                <section className="hh-grid">

                    {filteredHouseholds.map(household => {
                        const isActive =
                            household.id === activeId;

                        return (
                            <article
                                key={household.id}
                                className={`es-panel hh-card ${
                                    isActive
                                        ? "hh-card-active"
                                        : ""
                                }`}
                            >
                                <div className="hh-card-top">

                                    <div className="es-icon-box es-color-green">
                                        <House size={24} />
                                    </div>

                                    <div className="hh-card-title">
                                        <h3>{household.name}</h3>

                                        {isActive && (
                                            <span className="hh-active-label">
                                                <span />
                                                Активне
                                            </span>
                                        )}
                                    </div>

                                </div>

                                <div className="hh-card-details">

                                    <div>
                                        <MapPin size={17} />

                                        <span>
                                            {household.address ||
                                                "Адресу не вказано"}
                                        </span>
                                    </div>

                                    <div>
                                        <CalendarDays size={17} />

                                        <span>
                                            Створено:{" "}
                                            {new Date(
                                                household.created_at
                                            ).toLocaleDateString(
                                                "uk-UA"
                                            )}
                                        </span>
                                    </div>

                                </div>

                                <div className="hh-card-actions">

                                    <button
                                        className={
                                            isActive
                                                ? "hh-select-active"
                                                : "es-secondary-button"
                                        }
                                        disabled={isActive}
                                        onClick={() =>
                                            selectHousehold(
                                                household.id
                                            )
                                        }
                                    >
                                        {isActive ? (
                                            <>
                                                <Check size={17} />
                                                Вибрано
                                            </>
                                        ) : (
                                            "Вибрати"
                                        )}
                                    </button>

                                    <button
                                        className="hh-icon-button"
                                        title="Редагувати"
                                        aria-label="Редагувати"
                                        onClick={() =>
                                            openEditModal(household)
                                        }
                                    >
                                        <Pencil size={18} />
                                    </button>

                                    <button
                                        className="hh-icon-button hh-delete-button"
                                        title="Видалити"
                                        aria-label="Видалити"
                                        onClick={() => {
                                            setFormError("");
                                            setDeleting(household);
                                        }}
                                    >
                                        <Trash2 size={18} />
                                    </button>

                                </div>
                            </article>
                        );
                    })}

                </section>
            )}

            {modalOpen && (
                <div
                    className="hh-modal-overlay"
                    onClick={closeModal}
                >
                    <div
                        className="hh-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="hh-modal-title"
                        onClick={event =>
                            event.stopPropagation()
                        }
                    >
                        <div className="hh-modal-header">

                            <div className="es-icon-box es-color-green">
                                {editing
                                    ? <Pencil size={23} />
                                    : <House size={23} />}
                            </div>

                            <button
                                className="hh-close-button"
                                aria-label="Закрити"
                                disabled={isSaving}
                                onClick={closeModal}
                            >
                                <X size={22} />
                            </button>

                        </div>

                        <h2 id="hh-modal-title">
                            {editing
                                ? "Редагувати домогосподарство"
                                : "Нове домогосподарство"}
                        </h2>

                        <p className="hh-modal-description">
                            Вкажіть основну інформацію
                            про об'єкт енергоспоживання.
                        </p>

                        {formError && (
                            <div
                                className="hh-message hh-error"
                                role="alert"
                            >
                                <AlertCircle size={18} />
                                {formError}
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>

                            <div className="hh-form-group">
                                <label htmlFor="hh-name">
                                    Назва домогосподарства *
                                </label>

                                <input
                                    id="hh-name"
                                    type="text"
                                    placeholder="Наприклад, Мій будинок"
                                    value={name}
                                    maxLength={100}
                                    required
                                    autoFocus
                                    disabled={isSaving}
                                    onChange={event =>
                                        setName(event.target.value)
                                    }
                                />
                            </div>

                            <div className="hh-form-group">
                                <label htmlFor="hh-address">
                                    Адреса
                                </label>

                                <input
                                    id="hh-address"
                                    type="text"
                                    placeholder="Місто, вулиця, будинок"
                                    value={address}
                                    maxLength={250}
                                    disabled={isSaving}
                                    onChange={event =>
                                        setAddress(event.target.value)
                                    }
                                />

                                <span className="hh-input-hint">
                                    Необов'язкове поле
                                </span>
                            </div>

                            <div className="hh-modal-actions">

                                <button
                                    type="button"
                                    className="hh-cancel-button"
                                    disabled={isSaving}
                                    onClick={closeModal}
                                >
                                    Скасувати
                                </button>

                                <button
                                    type="submit"
                                    className="es-primary-button"
                                    disabled={isSaving}
                                >
                                    {isSaving ? (
                                        <>
                                            <LoaderCircle
                                                size={17}
                                                className="hh-spinner"
                                            />
                                            Збереження...
                                        </>
                                    ) : (
                                        <>
                                            <Check size={17} />
                                            {editing
                                                ? "Зберегти зміни"
                                                : "Створити"}
                                        </>
                                    )}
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
                        aria-labelledby="hh-delete-title"
                    >
                        <div className="hh-modal-header">

                            <div className="hh-danger-icon">
                                <Trash2 size={25} />
                            </div>

                            <button
                                className="hh-close-button"
                                aria-label="Закрити"
                                disabled={isSaving}
                                onClick={() => setDeleting(null)}
                            >
                                <X size={22} />
                            </button>

                        </div>

                        <h2 id="hh-delete-title">
                            Видалити домогосподарство?
                        </h2>

                        <p className="hh-modal-description">
                            Ви дійсно бажаєте видалити
                            домогосподарство{" "}
                            <strong>{deleting.name}</strong>?
                        </p>

                        <div className="hh-delete-warning">
                            <AlertCircle size={20} />

                            <span>
                                Пов'язані дані та обладнання
                                також можуть бути видалені.
                                Цю дію неможливо скасувати.
                            </span>
                        </div>

                        {formError && (
                            <div
                                className="hh-message hh-error"
                                role="alert"
                            >
                                <AlertCircle size={18} />
                                {formError}
                            </div>
                        )}

                        <div className="hh-modal-actions">

                            <button
                                className="hh-cancel-button"
                                disabled={isSaving}
                                onClick={() => setDeleting(null)}
                            >
                                Скасувати
                            </button>

                            <button
                                className="hh-danger-button"
                                disabled={isSaving}
                                onClick={() => void handleDelete()}
                            >
                                {isSaving ? (
                                    <LoaderCircle
                                        size={17}
                                        className="hh-spinner"
                                    />
                                ) : (
                                    <Trash2 size={17} />
                                )}

                                {isSaving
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
