
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import axios from "axios";
import { Link } from "react-router-dom";

import {
    Plug,
    Plus,
    Search,
    Pencil,
    Trash2,
    Zap,
    Activity,
    X,
    Check,
    AlertCircle,
    LoaderCircle,
    House
} from "lucide-react";

import { deviceService } from "../services/deviceService";
import { householdService } from "../services/householdService";
import { useAuthStore } from "../store/authStore";

import {
    DEVICE_CATEGORIES,
    DEVICE_PRIORITIES
} from "../types/device";

import type {
    Device,
    DeviceData
} from "../types/device";

import type { Household } from "../types/household";

import "../styles/households.css";
import "../styles/devices.css";

const initialForm: DeviceData = {
    name: "",
    category: "Побутова техніка",
    power_w: 100,
    startup_power_w: 100,
    quantity: 1,
    hours_per_day: 1,
    priority: 3,
    is_active: true
};

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
            return "Сесія завершилася. Увійдіть повторно.";
        }

        return error.response?.data?.message ||
            "Не вдалося підключитися до сервера.";
    }

    return "Не вдалося виконати операцію.";
}

function dailyEnergy(device: DeviceData) {
    return (
        device.power_w *
        device.quantity *
        device.hours_per_day
    ) / 1000;
}

export default function DevicesPage() {
    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Household[]>([]);

    const [householdId, setHouseholdId] = useState("");

    const [devices, setDevices] = useState<Device[]>([]);

    const [loadingHouseholds, setLoadingHouseholds] =
        useState(true);

    const [loadingDevices, setLoadingDevices] =
        useState(false);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [formError, setFormError] = useState("");

    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<Device | null>(null);
    const [deleting, setDeleting] = useState<Device | null>(null);

    const [form, setForm] = useState<DeviceData>({
        ...initialForm
    });

    useEffect(() => {
        let cancelled = false;

        async function load() {
            try {
                const data = await householdService.getAll();

                if (cancelled) return;

                setHouseholds(data);

                const savedId =
                    localStorage.getItem(storageKey);

                const selected = data.find(
                    item => item.id === savedId
                ) ?? data[0];

                if (selected) {
                    setHouseholdId(selected.id);
                    localStorage.setItem(
                        storageKey,
                        selected.id
                    );
                } else {
                    localStorage.removeItem(storageKey);
                }
            } catch (error) {
                if (!cancelled) setError(getError(error));
            } finally {
                if (!cancelled) setLoadingHouseholds(false);
            }
        }

        void load();

        return () => {
            cancelled = true;
        };
    }, [storageKey]);

    useEffect(() => {
        if (!householdId) return;

        let cancelled = false;

        async function load() {
            setLoadingDevices(true);
            setDevices([]);
            setError("");

            try {
                const data = await deviceService.getAll(
                    householdId
                );

                if (!cancelled) setDevices(data);

            } catch (error) {
                if (!cancelled) setError(getError(error));

            } finally {
                if (!cancelled) setLoadingDevices(false);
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

    const activeDevices = devices.filter(
        device => device.is_active
    );

    const totalPower = activeDevices.reduce(
        (sum, device) =>
            sum + device.power_w * device.quantity,
        0
    );

    const totalEnergy = activeDevices.reduce(
        (sum, device) => sum + dailyEnergy(device),
        0
    );

    const filteredDevices = devices.filter(device => {
        const query = search.trim().toLowerCase();

        return (
            (!category || device.category === category) &&
            (
                device.name.toLowerCase().includes(query) ||
                (device.category ?? "")
                    .toLowerCase()
                    .includes(query)
            )
        );
    });

    function changeHousehold(id: string) {
        setHouseholdId(id);
        setDevices([]);
        setLoadingDevices(true);
        setSuccess("");
        localStorage.setItem(storageKey, id);
    }

    function openCreate() {
        setEditing(null);
        setForm({ ...initialForm });
        setFormError("");
        setModalOpen(true);
    }

    function openEdit(device: Device) {
        setEditing(device);

        setForm({
            name: device.name,
            category: device.category || "Інше",
            power_w: device.power_w,
            startup_power_w:
                device.startup_power_w ?? device.power_w,
            quantity: device.quantity ?? 1,
            hours_per_day: device.hours_per_day,
            priority: device.priority ?? 3,
            is_active: device.is_active ?? true
        });

        setFormError("");
        setModalOpen(true);
    }

    function changeField<K extends keyof DeviceData>(
        key: K,
        value: DeviceData[K]
    ) {
        setForm(previous => ({
            ...previous,
            [key]: value
        }));
    }

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (saving || !householdId) return;

        setFormError("");

        if (form.name.trim().length < 2) {
            setFormError("Введіть назву приладу.");
            return;
        }

        if (
            !Number.isFinite(form.power_w) ||
            form.power_w < 1 ||
            form.power_w > 100000
        ) {
            setFormError("Потужність: від 1 до 100000 Вт.");
            return;
        }

        if (
            !Number.isFinite(form.startup_power_w) ||
            form.startup_power_w < form.power_w ||
            form.startup_power_w > 500000
        ) {
            setFormError(
                "Пускова потужність повинна бути не меншою за номінальну та не більшою за 500000 Вт."
            );
            return;
        }

        if (
            !Number.isInteger(form.quantity) ||
            form.quantity < 1 ||
            form.quantity > 1000
        ) {
            setFormError("Кількість: від 1 до 1000.");
            return;
        }

        if (
            !Number.isFinite(form.hours_per_day) ||
            form.hours_per_day < 0 ||
            form.hours_per_day > 24
        ) {
            setFormError("Час роботи: від 0 до 24 годин.");
            return;
        }

        setSaving(true);

        try {
            const payload = {
                ...form,
                name: form.name.trim()
            };

            if (editing) {
                const updated = await deviceService.update(
                    householdId,
                    editing.id,
                    payload
                );

                setDevices(previous =>
                    previous.map(device =>
                        device.id === updated.id
                            ? updated
                            : device
                    )
                );

                setSuccess("Прилад успішно оновлено.");
            } else {
                const created = await deviceService.create(
                    householdId,
                    payload
                );

                setDevices(previous => [
                    ...previous,
                    created
                ]);

                setSuccess("Прилад успішно додано.");
            }

            setModalOpen(false);
            setEditing(null);

        } catch (error) {
            setFormError(getError(error));

        } finally {
            setSaving(false);
        }
    }

    async function toggleDevice(device: Device) {
        if (saving) return;

        setSaving(true);
        setError("");

        try {
            const updated = await deviceService.update(
                householdId,
                device.id,
                {
                    name: device.name,
                    category: device.category || "Інше",
                    power_w: device.power_w,
                    startup_power_w:
                        device.startup_power_w ?? device.power_w,
                    quantity: device.quantity ?? 1,
                    hours_per_day: device.hours_per_day,
                    priority: device.priority ?? 3,
                    is_active: !device.is_active
                }
            );

            setDevices(previous =>
                previous.map(item =>
                    item.id === updated.id
                        ? updated
                        : item
                )
            );

            setSuccess(
                updated.is_active
                    ? "Прилад увімкнено."
                    : "Прилад вимкнено."
            );

        } catch (error) {
            setError(getError(error));

        } finally {
            setSaving(false);
        }
    }

    async function handleDelete() {
        if (!deleting || saving) return;

        setSaving(true);
        setFormError("");

        try {
            await deviceService.remove(
                householdId,
                deleting.id
            );

            setDevices(previous =>
                previous.filter(
                    device => device.id !== deleting.id
                )
            );

            setDeleting(null);
            setSuccess("Прилад успішно видалено.");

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
                    <h1>Побутові прилади</h1>
                    <p>
                        Керуйте споживачами електроенергії
                        вашого домогосподарства.
                    </p>
                </div>

                <button
                    className="es-primary-button"
                    disabled={
                        !householdId ||
                        loadingDevices ||
                        loadingHouseholds ||
                        saving
                    }
                    onClick={openCreate}
                >
                    <Plus size={19} />
                    Додати прилад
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

            {loadingHouseholds ? (
                <div className="es-panel hh-loading">
                    <LoaderCircle
                        className="hh-spinner"
                        size={32}
                    />
                    <p>Завантаження...</p>
                </div>
            ) : households.length === 0 ? (
                <article className="es-panel hh-empty">
                    <div className="es-empty-icon">
                        <House size={40} />
                    </div>

                    <h2>Оберіть домогосподарство</h2>

                    <p>
                        Спочатку створіть домогосподарство,
                        до якого будуть прив'язані прилади.
                    </p>

                    <Link
                        to="/dashboard/households"
                        className="es-primary-button"
                    >
                        Створити домогосподарство
                    </Link>
                </article>
            ) : (
                <>
                    <section className="es-panel dv-household">
                        <House size={22} />

                        <label htmlFor="dv-household">
                            Домогосподарство
                        </label>

                        <select
                            id="dv-household"
                            value={householdId}
                            disabled={saving || modalOpen || !!deleting}
                            onChange={event =>
                                changeHousehold(event.target.value)
                            }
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

                    <section className="dv-statistics">

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-green">
                                <Plug size={24} />
                            </div>
                            <div>
                                <span>Усього приладів</span>
                                <strong>
                                    {loadingDevices ? "—" : devices.length}
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-blue">
                                <Zap size={24} />
                            </div>
                            <div>
                                <span>Загальна потужність</span>
                                <strong>
                                    {loadingDevices ? "—" : totalPower.toFixed(0)}
                                    {" "}Вт
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-yellow">
                                <Activity size={24} />
                            </div>
                            <div>
                                <span>Добове споживання</span>
                                <strong>
                                    {loadingDevices ? "—" : totalEnergy.toFixed(2)}
                                    {" "}кВт·год
                                </strong>
                            </div>
                        </article>

                    </section>

                    <section className="dv-filters">

                        <div className="hh-search">
                            <Search size={20} />

                            <input
                                type="search"
                                placeholder="Пошук приладів..."
                                value={search}
                                onChange={event =>
                                    setSearch(event.target.value)
                                }
                            />
                        </div>

                        <select
                            value={category}
                            onChange={event =>
                                setCategory(event.target.value)
                            }
                        >
                            <option value="">
                                Усі категорії
                            </option>

                            {DEVICE_CATEGORIES.map(item => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>

                    </section>

                    {loadingDevices ? (
                        <div className="es-panel hh-loading">
                            <LoaderCircle
                                className="hh-spinner"
                                size={32}
                            />
                            <p>Завантаження приладів...</p>
                        </div>

                    ) : devices.length === 0 ? (

                        <article className="es-panel hh-empty">
                            <div className="es-empty-icon">
                                <Plug size={40} />
                            </div>

                            <h2>Приладів поки немає</h2>

                            <p>
                                Додайте побутові прилади,
                                щоб розрахувати споживання
                                електроенергії.
                            </p>

                            <button
                                className="es-primary-button"
                                onClick={openCreate}
                            >
                                <Plus size={18} />
                                Додати перший прилад
                            </button>
                        </article>

                    ) : (
                        <article className="es-panel dv-table-panel">

                            <div className="es-panel-header">
                                <div>
                                    <h3>Список приладів</h3>
                                    <p>
                                        Знайдено: {filteredDevices.length}
                                    </p>
                                </div>
                            </div>

                            <div className="dv-table-wrapper">

                                <table className="dv-table">
                                    <thead>
                                        <tr>
                                            <th>Прилад</th>
                                            <th>Потужність</th>
                                            <th>Пускова</th>
                                            <th>Кількість</th>
                                            <th>Год/добу</th>
                                            <th>кВт·год/добу</th>
                                            <th>Пріоритет</th>
                                            <th>Статус</th>
                                            <th>Дії</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filteredDevices.map(device => (
                                            <tr key={device.id}>

                                                <td>
                                                    <div className="dv-device-name">
                                                        <div className="es-icon-box es-color-green">
                                                            <Plug size={18} />
                                                        </div>
                                                        <div>
                                                            <strong>
                                                                {device.name}
                                                            </strong>
                                                            <span>
                                                                {device.category}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td>{device.power_w} Вт</td>

                                                <td>
                                                    {device.startup_power_w ??
                                                        device.power_w} Вт
                                                </td>

                                                <td>{device.quantity}</td>

                                                <td>{device.hours_per_day}</td>

                                                <td className="dv-energy">
                                                    {device.is_active
                                                        ? dailyEnergy(device).toFixed(2)
                                                        : "0.00"}
                                                </td>

                                                <td>
                                                    <span className={
                                                        `dv-priority dv-priority-${device.priority}`
                                                    }>
                                                        {DEVICE_PRIORITIES[device.priority]}
                                                    </span>
                                                </td>

                                                <td>
                                                    <button
                                                        className={
                                                            `dv-toggle ${
                                                                device.is_active
                                                                    ? "dv-toggle-active"
                                                                    : ""
                                                            }`
                                                        }
                                                        role="switch"
                                                        aria-checked={device.is_active}
                                                        aria-label={`Статус ${device.name}`}
                                                        disabled={saving}
                                                        onClick={() =>
                                                            void toggleDevice(device)
                                                        }
                                                    >
                                                        <span />
                                                    </button>
                                                </td>

                                                <td>
                                                    <div className="dv-actions">
                                                        <button
                                                            className="hh-icon-button"
                                                            title="Редагувати"
                                                            disabled={saving}
                                                            onClick={() => openEdit(device)}
                                                        >
                                                            <Pencil size={16} />
                                                        </button>

                                                        <button
                                                            className="hh-icon-button hh-delete-button"
                                                            title="Видалити"
                                                            disabled={saving}
                                                            onClick={() => {
                                                                setFormError("");
                                                                setDeleting(device);
                                                            }}
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </td>

                                            </tr>
                                        ))}

                                        {filteredDevices.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={9}
                                                    className="dv-no-results"
                                                >
                                                    Приладів не знайдено.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>

                            </div>

                        </article>
                    )}
                </>
            )}

            {modalOpen && (
                <div className="hh-modal-overlay">
                    <div
                        className="hh-modal dv-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="dv-modal-title"
                    >

                        <div className="hh-modal-header">
                            <div className="es-icon-box es-color-green">
                                <Plug size={24} />
                            </div>

                            <button
                                className="hh-close-button"
                                disabled={saving}
                                onClick={() => setModalOpen(false)}
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <h2 id="dv-modal-title">
                            {editing
                                ? "Редагувати прилад"
                                : "Новий побутовий прилад"}
                        </h2>

                        <p className="hh-modal-description">
                            Вкажіть характеристики споживача.
                        </p>

                        {formError && (
                            <div className="hh-message hh-error">
                                <AlertCircle size={18} />
                                {formError}
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>

                            <fieldset
                                className="dv-fieldset"
                                disabled={saving}
                            >

                                <div className="hh-form-group">
                                    <label>Назва приладу *</label>
                                    <input
                                        required
                                        autoFocus
                                        maxLength={100}
                                        placeholder="Наприклад, холодильник"
                                        value={form.name}
                                        onChange={event =>
                                            changeField(
                                                "name",
                                                event.target.value
                                            )
                                        }
                                    />
                                </div>

                                <div className="hh-form-group">
                                    <label>Категорія</label>
                                    <select
                                        value={form.category}
                                        onChange={event =>
                                            changeField(
                                                "category",
                                                event.target.value
                                            )
                                        }
                                    >
                                        {DEVICE_CATEGORIES.map(item => (
                                            <option key={item} value={item}>
                                                {item}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="dv-form-grid">

                                    <div className="hh-form-group">
                                        <label>Потужність, Вт *</label>
                                        <input
                                            type="number"
                                            min={1}
                                            max={100000}
                                            step="any"
                                            required
                                            value={form.power_w}
                                            onChange={event => {
                                                const value = Number(
                                                    event.target.value
                                                );

                                                setForm(previous => ({
                                                    ...previous,
                                                    power_w: value,
                                                    startup_power_w: Math.max(
                                                        value,
                                                        previous.startup_power_w
                                                    )
                                                }));
                                            }}
                                        />
                                    </div>

                                    <div className="hh-form-group">
                                        <label>Пускова потужність, Вт</label>
                                        <input
                                            type="number"
                                            min={form.power_w}
                                            max={500000}
                                            step="any"
                                            required
                                            value={form.startup_power_w}
                                            onChange={event =>
                                                changeField(
                                                    "startup_power_w",
                                                    Number(event.target.value)
                                                )
                                            }
                                        />
                                    </div>

                                    <div className="hh-form-group">
                                        <label>Кількість, шт. *</label>
                                        <input
                                            type="number"
                                            min={1}
                                            max={1000}
                                            required
                                            value={form.quantity}
                                            onChange={event =>
                                                changeField(
                                                    "quantity",
                                                    Number(event.target.value)
                                                )
                                            }
                                        />
                                    </div>

                                    <div className="hh-form-group">
                                        <label>Час роботи, год/добу *</label>
                                        <input
                                            type="number"
                                            min={0}
                                            max={24}
                                            step="any"
                                            required
                                            value={form.hours_per_day}
                                            onChange={event =>
                                                changeField(
                                                    "hours_per_day",
                                                    Number(event.target.value)
                                                )
                                            }
                                        />
                                    </div>

                                </div>

                                <div className="hh-form-group">
                                    <label>Пріоритет живлення</label>
                                    <select
                                        value={form.priority}
                                        onChange={event =>
                                            changeField(
                                                "priority",
                                                Number(event.target.value)
                                            )
                                        }
                                    >
                                        <option value={1}>Високий</option>
                                        <option value={2}>Середній</option>
                                        <option value={3}>Низький</option>
                                    </select>
                                </div>

                                <label className="dv-checkbox">
                                    <input
                                        type="checkbox"
                                        checked={form.is_active}
                                        onChange={event =>
                                            changeField(
                                                "is_active",
                                                event.target.checked
                                            )
                                        }
                                    />
                                    Враховувати прилад у розрахунках
                                </label>

                                <div className="dv-energy-preview">
                                    <Zap size={23} />

                                    <div>
                                        <span>Добове споживання</span>
                                        <strong>
                                            {form.is_active
                                                ? dailyEnergy(form).toFixed(3)
                                                : "0.000"}
                                            {" "}кВт·год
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
                                        : editing
                                            ? "Зберегти зміни"
                                            : "Додати прилад"}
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
                        aria-labelledby="dv-delete-title"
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

                        <h2 id="dv-delete-title">
                            Видалити прилад?
                        </h2>

                        <p className="hh-modal-description">
                            Прилад <strong>{deleting.name}</strong>
                            {" "}буде видалено з домогосподарства.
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
