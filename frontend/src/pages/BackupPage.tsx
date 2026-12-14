
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";

import {
    BatteryCharging,
    BatteryFull,
    Zap,
    Clock,
    Plus,
    Pencil,
    Trash2,
    House,
    X,
    Check,
    AlertCircle,
    LoaderCircle
} from "lucide-react";

import { Link } from "react-router-dom";
import { backupService } from "../services/backupService";
import { householdService } from "../services/householdService";
import { deviceService } from "../services/deviceService";
import { useAuthStore } from "../store/authStore";

import {
    SYSTEM_TYPES,
    BATTERY_TYPES
} from "../types/backup";

import type {
    BackupSystem,
    BackupSystemData,
    Battery,
    BatteryData,
    Inverter,
    InverterData
} from "../types/backup";

import type { Household } from "../types/household";

import "../styles/households.css";
import "../styles/backup.css";

type Modal =
    | {
        kind: "system";
        item?: BackupSystem;
    }
    | {
        kind: "battery";
        systemId: string;
        item?: Battery;
    }
    | {
        kind: "inverter";
        systemId: string;
        item?: Inverter;
    };

const systemDefaults: BackupSystemData = {
    name: "",
    system_type: "battery_inverter"
};

const batteryDefaults: BatteryData = {
    name: "",
    battery_type: "LiFePO4",
    capacity_wh: 5120,
    voltage_v: 51.2,
    depth_of_discharge: 0.8,
    state_of_health: 1,
    initial_charge: 1
};

const inverterDefaults: InverterData = {
    name: "",
    rated_power_w: 3000,
    peak_power_w: 6000,
    efficiency: 0.9
};

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ||
            "Не вдалося підключитися до сервера.";
    }

    return "Не вдалося виконати операцію.";
}

function getStatistics(system: BackupSystem) {
    const capacity = system.batteries.reduce(
        (sum, battery) =>
            sum + Number(battery.capacity_wh),
        0
    );

    const usable = system.batteries.reduce(
        (sum, battery) =>
            sum +
            Number(battery.capacity_wh) *
            (battery.state_of_health ?? 1) *
            Math.max(
                0,
                (battery.initial_charge ?? 1) -
                (1 - (battery.depth_of_discharge ?? 0.8))
            ),
        0
    );

    const power = system.inverters.reduce(
        (sum, inverter) =>
            sum + Number(inverter.rated_power_w),
        0
    );

    const peakPower = system.inverters.reduce(
        (sum, inverter) =>
            sum + Number(
                inverter.peak_power_w ??
                inverter.rated_power_w
            ),
        0
    );

    const efficiency = power > 0
        ? system.inverters.reduce(
            (sum, inverter) =>
                sum +
                inverter.rated_power_w *
                (inverter.efficiency ?? 0.9),
            0
        ) / power
        : 0;

    return {
        capacity,
        usable,
        power,
        peakPower,
        efficiency
    };
}

export default function BackupPage() {
    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Household[]>([]);

    const [householdId, setHouseholdId] =
        useState("");

    const [systems, setSystems] =
        useState<BackupSystem[]>([]);

    const [selectedId, setSelectedId] =
        useState("");

    const [loadPower, setLoadPower] = useState(0);
    const [startupPower, setStartupPower] = useState(0);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [formError, setFormError] = useState("");

    const [modal, setModal] = useState<Modal | null>(null);

    const [systemForm, setSystemForm] =
        useState<BackupSystemData>({ ...systemDefaults });

    const [batteryForm, setBatteryForm] =
        useState<BatteryData>({ ...batteryDefaults });

    const [inverterForm, setInverterForm] =
        useState<InverterData>({ ...inverterDefaults });

    const [deleting, setDeleting] = useState<{
        name: string;
        action: () => Promise<void>;
    } | null>(null);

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

    useEffect(() => {
        if (!householdId) return;

        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");

            try {
                const [data, devices] = await Promise.all([
                    backupService.getAll(householdId),
                    deviceService.getAll(householdId)
                ]);

                if (cancelled) return;

                setSystems(data);
                setSelectedId(data[0]?.id ?? "");

                const active = devices.filter(
                    device => device.is_active
                );

                setLoadPower(
                    active.reduce(
                        (sum, device) =>
                            sum +
                            device.power_w *
                            (device.quantity ?? 1),
                        0
                    )
                );

                setStartupPower(
                    active.reduce(
                        (sum, device) =>
                            sum +
                            (device.startup_power_w ??
                                device.power_w) *
                            (device.quantity ?? 1),
                        0
                    )
                );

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
    }, [householdId]);

    useEffect(() => {
        if (!success) return;

        const timer = window.setTimeout(
            () => setSuccess(""),
            4000
        );

        return () => window.clearTimeout(timer);
    }, [success]);

    const selectedSystem = systems.find(
        system => system.id === selectedId
    ) ?? systems[0];

    const stats = selectedSystem
        ? getStatistics(selectedSystem)
        : {
            capacity: 0,
            usable: 0,
            power: 0,
            peakPower: 0,
            efficiency: 0
        };

    const overload =
        loadPower > stats.power ||
        startupPower > stats.peakPower;

    const autonomy =
        loadPower > 0 &&
        stats.power > 0 &&
        !overload
            ? stats.usable * stats.efficiency / loadPower
            : 0;

    async function refresh(preferredId?: string) {
        const data = await backupService.getAll(householdId);

        setSystems(data);

        setSelectedId(previous =>
            data.find(
                system =>
                    system.id === (preferredId ?? previous)
            )?.id ?? data[0]?.id ?? ""
        );
    }

    function openSystem(item?: BackupSystem) {
        setSystemForm(item
            ? {
                name: item.name,
                system_type: item.system_type
            }
            : { ...systemDefaults }
        );

        setFormError("");
        setModal({ kind: "system", item });
    }

    function openBattery(
        systemId: string,
        item?: Battery
    ) {
        setBatteryForm(item
            ? {
                name: item.name,
                battery_type:
                    item.battery_type ?? "Other",
                capacity_wh: item.capacity_wh,
                voltage_v: item.voltage_v ?? 12,
                depth_of_discharge:
                    item.depth_of_discharge ?? 0.8,
                state_of_health:
                    item.state_of_health ?? 1,
                initial_charge:
                    item.initial_charge ?? 1
            }
            : { ...batteryDefaults }
        );

        setFormError("");
        setModal({
            kind: "battery",
            systemId,
            item
        });
    }

    function openInverter(
        systemId: string,
        item?: Inverter
    ) {
        setInverterForm(item
            ? {
                name: item.name,
                rated_power_w: item.rated_power_w,
                peak_power_w:
                    item.peak_power_w ??
                    item.rated_power_w,
                efficiency: item.efficiency ?? 0.9
            }
            : { ...inverterDefaults }
        );

        setFormError("");
        setModal({
            kind: "inverter",
            systemId,
            item
        });
    }

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (!modal || saving) return;

        setSaving(true);
        setFormError("");

        try {
            let preferredId = selectedId;

            if (modal.kind === "system") {
                const data = {
                    ...systemForm,
                    name: systemForm.name.trim()
                };

                const result = modal.item
                    ? await backupService.update(
                        modal.item.id,
                        data
                    )
                    : await backupService.create(
                        householdId,
                        data
                    );

                preferredId = result.id;
            }

            if (modal.kind === "battery") {
                const data = {
                    ...batteryForm,
                    name: batteryForm.name.trim()
                };

                if (modal.item) {
                    await backupService.updateBattery(
                        modal.systemId,
                        modal.item.id,
                        data
                    );
                } else {
                    await backupService.createBattery(
                        modal.systemId,
                        data
                    );
                }

                preferredId = modal.systemId;
            }

            if (modal.kind === "inverter") {
                const data = {
                    ...inverterForm,
                    name: inverterForm.name.trim()
                };

                if (modal.item) {
                    await backupService.updateInverter(
                        modal.systemId,
                        modal.item.id,
                        data
                    );
                } else {
                    await backupService.createInverter(
                        modal.systemId,
                        data
                    );
                }

                preferredId = modal.systemId;
            }

            setModal(null);
            setSuccess("Дані успішно збережено.");

            try {
                await refresh(preferredId);
            } catch (error) {
                setError(getError(error));
            }

        } catch (error) {
            setFormError(getError(error));

        } finally {
            setSaving(false);
        }
    }

    function confirmDelete(
        name: string,
        action: () => Promise<void>
    ) {
        setFormError("");
        setDeleting({ name, action });
    }

    async function handleDelete() {
        if (!deleting || saving) return;

        setSaving(true);
        setFormError("");

        try {
            await deleting.action();

            setDeleting(null);
            setSuccess("Успішно видалено.");

            try {
                await refresh();
            } catch (error) {
                setError(getError(error));
            }

        } catch (error) {
            setFormError(getError(error));

        } finally {
            setSaving(false);
        }
    }

    function numberField(
        label: string,
        value: number,
        onChange: (value: number) => void,
        min: number,
        max: number,
        step: number | string = "any"
    ) {
        return (
            <div className="hh-form-group">
                <label>{label}</label>

                <input
                    type="number"
                    required
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={event =>
                        onChange(Number(event.target.value))
                    }
                />
            </div>
        );
    }

    const modalTitle = modal
        ? modal.kind === "system"
            ? modal.item
                ? "Редагувати систему"
                : "Нова система"
            : modal.kind === "battery"
                ? modal.item
                    ? "Редагувати акумулятор"
                    : "Новий акумулятор"
                : modal.item
                    ? "Редагувати інвертор"
                    : "Новий інвертор"
        : "";

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">
                <div>
                    <h1>Резервне живлення</h1>
                    <p>
                        Керуйте системами автономного
                        електропостачання.
                    </p>
                </div>

                <button
                    className="es-primary-button"
                    disabled={!householdId || loading || saving}
                    onClick={() => openSystem()}
                >
                    <Plus size={19} />
                    Додати систему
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
                        disabled={saving || !!modal || !!deleting}
                        onChange={event => {
                            const id = event.target.value;

                            setLoading(true);
                            setSystems([]);
                            setSelectedId("");
                            setHouseholdId(id);

                            localStorage.setItem(
                                storageKey,
                                id
                            );
                        }}
                    >
                        {households.map(item => (
                            <option key={item.id} value={item.id}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </section>
            )}

            {loading ? (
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

                    <h2>Немає домогосподарств</h2>

                    <p>
                        Спочатку створіть домогосподарство.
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
                    {systems.length > 0 && (
                        <section className="es-panel bk-selector">
                            <BatteryCharging size={22} />

                            <label>Система для розрахунку</label>

                            <select
                                value={selectedSystem?.id ?? ""}
                                onChange={event =>
                                    setSelectedId(event.target.value)
                                }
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

                    <section className="bk-statistics">

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-green">
                                <BatteryFull size={24} />
                            </div>
                            <div>
                                <span>Загальна ємність</span>
                                <strong>
                                    {(stats.capacity / 1000).toFixed(2)}
                                    {" "}кВт·год
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-blue">
                                <BatteryCharging size={24} />
                            </div>
                            <div>
                                <span>Доступна ємність</span>
                                <strong>
                                    {(stats.usable / 1000).toFixed(2)}
                                    {" "}кВт·год
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-yellow">
                                <Zap size={24} />
                            </div>
                            <div>
                                <span>Потужність інверторів</span>
                                <strong>
                                    {stats.power.toFixed(0)} Вт
                                </strong>
                            </div>
                        </article>

                        <article className="es-panel hh-summary-card">
                            <div className="es-icon-box es-color-purple">
                                <Clock size={24} />
                            </div>
                            <div>
                                <span>Автономність</span>
                                <strong>
                                    {loadPower > 0 && stats.power > 0
                                        ? autonomy.toFixed(2)
                                        : "—"}
                                    {" "}год
                                </strong>
                            </div>
                        </article>

                    </section>

                    {selectedSystem && (
                        <section className="es-panel bk-load">
                            <div>
                                <span>Поточне розрахункове навантаження</span>
                                <strong>{loadPower} Вт</strong>
                            </div>

                            <div>
                                <span>Сумарна пускова потужність</span>
                                <strong>{startupPower} Вт</strong>
                            </div>

                            <div>
                                <span>Стан системи</span>

                                <strong className={
                                    stats.power === 0
                                        ? ""
                                        : overload
                                            ? "bk-danger"
                                            : "bk-green"
                                }>
                                    {stats.power === 0
                                        ? "Немає інвертора"
                                        : overload
                                            ? "Можливе перевантаження"
                                            : "Навантаження допустиме"}
                                </strong>
                            </div>
                        </section>
                    )}

                    {systems.length === 0 ? (
                        <article className="es-panel hh-empty">
                            <div className="es-empty-icon">
                                <BatteryCharging size={40} />
                            </div>

                            <h2>Систем резервного живлення поки немає</h2>

                            <p>
                                Створіть систему та додайте
                                акумулятори й інвертори.
                            </p>

                            <button
                                className="es-primary-button"
                                onClick={() => openSystem()}
                            >
                                <Plus size={18} />
                                Створити систему
                            </button>
                        </article>
                    ) : systems.map(system => (
                        <article
                            key={system.id}
                            className={
                                `es-panel bk-system ${
                                    selectedSystem?.id === system.id
                                        ? "bk-system-selected"
                                        : ""
                                }`
                            }
                        >
                            <div className="bk-system-header">
                                <div className="es-icon-box es-color-green">
                                    <BatteryCharging size={25} />
                                </div>

                                <div className="bk-system-title">
                                    <h2>{system.name}</h2>

                                    <p>
                                        {SYSTEM_TYPES[system.system_type] ??
                                            system.system_type}
                                    </p>
                                </div>

                                <div className="bk-actions">
                                    <button
                                        className="hh-icon-button"
                                        title="Редагувати систему"
                                        disabled={saving}
                                        onClick={() => openSystem(system)}
                                    >
                                        <Pencil size={17} />
                                    </button>

                                    <button
                                        className="hh-icon-button hh-delete-button"
                                        title="Видалити систему"
                                        disabled={saving}
                                        onClick={() =>
                                            confirmDelete(
                                                system.name,
                                                () => backupService.remove(system.id)
                                            )
                                        }
                                    >
                                        <Trash2 size={17} />
                                    </button>
                                </div>
                            </div>

                            <div className="bk-equipment-grid">

                                <section className="bk-equipment-section">
                                    <div className="bk-section-header">
                                        <h3>
                                            <BatteryFull size={19} />
                                            Акумулятори
                                            ({system.batteries.length})
                                        </h3>

                                        <button
                                            className="bk-add-button"
                                            disabled={saving}
                                            onClick={() =>
                                                openBattery(system.id)
                                            }
                                        >
                                            <Plus size={16} />
                                            Додати
                                        </button>
                                    </div>

                                    {system.batteries.length === 0 && (
                                        <div className="bk-empty">
                                            Акумулятори не додані
                                        </div>
                                    )}

                                    {system.batteries.map(battery => (
                                        <div
                                            className="bk-equipment"
                                            key={battery.id}
                                        >
                                            <div className="bk-equipment-header">
                                                <div className="es-icon-box es-color-green">
                                                    <BatteryFull size={21} />
                                                </div>

                                                <div className="bk-equipment-name">
                                                    <strong>{battery.name}</strong>
                                                    <span>{battery.battery_type}</span>
                                                </div>

                                                <div className="bk-actions">
                                                    <button
                                                        className="hh-icon-button"
                                                        title="Редагувати"
                                                        disabled={saving}
                                                        onClick={() =>
                                                            openBattery(
                                                                system.id,
                                                                battery
                                                            )
                                                        }
                                                    >
                                                        <Pencil size={15} />
                                                    </button>

                                                    <button
                                                        className="hh-icon-button hh-delete-button"
                                                        title="Видалити"
                                                        disabled={saving}
                                                        onClick={() =>
                                                            confirmDelete(
                                                                battery.name,
                                                                () => backupService.removeBattery(
                                                                    system.id,
                                                                    battery.id
                                                                )
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="bk-property">
                                                <span>Ємність</span>
                                                <strong>{battery.capacity_wh} Вт·год</strong>
                                            </div>

                                            <div className="bk-property">
                                                <span>Напруга</span>
                                                <strong>{battery.voltage_v ?? "—"} В</strong>
                                            </div>

                                            <div className="bk-property">
                                                <span>Глибина розряду</span>
                                                <strong>
                                                    {((battery.depth_of_discharge ?? 0.8) * 100).toFixed(0)}%
                                                </strong>
                                            </div>

                                            <div className="bk-property">
                                                <span>Стан акумулятора</span>
                                                <strong>
                                                    {((battery.state_of_health ?? 1) * 100).toFixed(0)}%
                                                </strong>
                                            </div>

                                            <div className="bk-property">
                                                <span>Початковий заряд</span>
                                                <strong className="bk-green">
                                                    {((battery.initial_charge ?? 1) * 100).toFixed(0)}%
                                                </strong>
                                            </div>

                                            <div className="bk-charge-track">
                                                <div
                                                    style={{
                                                        width: `${Math.max(
                                                            0,
                                                            Math.min(
                                                                100,
                                                                (battery.initial_charge ?? 1) * 100
                                                            )
                                                        )}%`
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </section>

                                <section className="bk-equipment-section">
                                    <div className="bk-section-header">
                                        <h3>
                                            <Zap size={19} />
                                            Інвертори
                                            ({system.inverters.length})
                                        </h3>

                                        <button
                                            className="bk-add-button"
                                            disabled={saving}
                                            onClick={() =>
                                                openInverter(system.id)
                                            }
                                        >
                                            <Plus size={16} />
                                            Додати
                                        </button>
                                    </div>

                                    {system.inverters.length === 0 && (
                                        <div className="bk-empty">
                                            Інвертори не додані
                                        </div>
                                    )}

                                    {system.inverters.map(inverter => (
                                        <div
                                            className="bk-equipment"
                                            key={inverter.id}
                                        >
                                            <div className="bk-equipment-header">
                                                <div className="es-icon-box es-color-yellow">
                                                    <Zap size={21} />
                                                </div>

                                                <div className="bk-equipment-name">
                                                    <strong>{inverter.name}</strong>
                                                    <span>Інвертор</span>
                                                </div>

                                                <div className="bk-actions">
                                                    <button
                                                        className="hh-icon-button"
                                                        title="Редагувати"
                                                        disabled={saving}
                                                        onClick={() =>
                                                            openInverter(
                                                                system.id,
                                                                inverter
                                                            )
                                                        }
                                                    >
                                                        <Pencil size={15} />
                                                    </button>

                                                    <button
                                                        className="hh-icon-button hh-delete-button"
                                                        title="Видалити"
                                                        disabled={saving}
                                                        onClick={() =>
                                                            confirmDelete(
                                                                inverter.name,
                                                                () => backupService.removeInverter(
                                                                    system.id,
                                                                    inverter.id
                                                                )
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="bk-property">
                                                <span>Номінальна потужність</span>
                                                <strong>{inverter.rated_power_w} Вт</strong>
                                            </div>

                                            <div className="bk-property">
                                                <span>Пікова потужність</span>
                                                <strong>
                                                    {inverter.peak_power_w ??
                                                        inverter.rated_power_w} Вт
                                                </strong>
                                            </div>

                                            <div className="bk-property">
                                                <span>ККД</span>
                                                <strong className="bk-green">
                                                    {((inverter.efficiency ?? 0.9) * 100).toFixed(0)}%
                                                </strong>
                                            </div>
                                        </div>
                                    ))}
                                </section>

                            </div>
                        </article>
                    ))}
                </>
            )}

            {modal && (
                <div className="hh-modal-overlay">
                    <div
                        className="hh-modal bk-modal"
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className="hh-modal-header">
                            <div className="es-icon-box es-color-green">
                                <BatteryCharging size={24} />
                            </div>

                            <button
                                className="hh-close-button"
                                disabled={saving}
                                onClick={() => setModal(null)}
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <h2>{modalTitle}</h2>

                        <p className="hh-modal-description">
                            Вкажіть необхідні характеристики.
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

                                {modal.kind === "system" && (
                                    <>
                                        <div className="hh-form-group">
                                            <label>Назва системи *</label>

                                            <input
                                                autoFocus
                                                required
                                                minLength={2}
                                                maxLength={100}
                                                placeholder="Домашня система"
                                                value={systemForm.name}
                                                onChange={event =>
                                                    setSystemForm({
                                                        ...systemForm,
                                                        name: event.target.value
                                                    })
                                                }
                                            />
                                        </div>

                                        <div className="hh-form-group">
                                            <label>Тип системи</label>

                                            <select
                                                value={systemForm.system_type}
                                                onChange={event =>
                                                    setSystemForm({
                                                        ...systemForm,
                                                        system_type: event.target.value
                                                    })
                                                }
                                            >
                                                {Object.entries(SYSTEM_TYPES).map(
                                                    ([value, label]) => (
                                                        <option
                                                            key={value}
                                                            value={value}
                                                        >
                                                            {label}
                                                        </option>
                                                    )
                                                )}
                                            </select>
                                        </div>
                                    </>
                                )}

                                {modal.kind === "battery" && (
                                    <>
                                        <div className="hh-form-group">
                                            <label>Назва акумулятора *</label>

                                            <input
                                                autoFocus
                                                required
                                                minLength={2}
                                                maxLength={100}
                                                placeholder="LiFePO4 51.2V 100Ah"
                                                value={batteryForm.name}
                                                onChange={event =>
                                                    setBatteryForm({
                                                        ...batteryForm,
                                                        name: event.target.value
                                                    })
                                                }
                                            />
                                        </div>

                                        <div className="hh-form-group">
                                            <label>Тип акумулятора</label>

                                            <select
                                                value={batteryForm.battery_type}
                                                onChange={event =>
                                                    setBatteryForm({
                                                        ...batteryForm,
                                                        battery_type: event.target.value
                                                    })
                                                }
                                            >
                                                {BATTERY_TYPES.map(type => (
                                                    <option
                                                        key={type}
                                                        value={type}
                                                    >
                                                        {type === "Other"
                                                            ? "Інший"
                                                            : type}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="bk-form-grid">

                                            {numberField(
                                                "Ємність, Вт·год",
                                                batteryForm.capacity_wh,
                                                value => setBatteryForm(previous => ({
                                                    ...previous,
                                                    capacity_wh: value
                                                })),
                                                1,
                                                10000000
                                            )}

                                            {numberField(
                                                "Напруга, В",
                                                batteryForm.voltage_v,
                                                value => setBatteryForm(previous => ({
                                                    ...previous,
                                                    voltage_v: value
                                                })),
                                                1,
                                                1000
                                            )}

                                            {numberField(
                                                "Глибина розряду, %",
                                                Number((batteryForm.depth_of_discharge * 100).toFixed(4)),
                                                value => setBatteryForm(previous => ({
                                                    ...previous,
                                                    depth_of_discharge: value / 100
                                                })),
                                                1,
                                                100
                                            )}

                                            {numberField(
                                                "Стан акумулятора, %",
                                                Number((batteryForm.state_of_health * 100).toFixed(4)),
                                                value => setBatteryForm(previous => ({
                                                    ...previous,
                                                    state_of_health: value / 100
                                                })),
                                                0,
                                                100
                                            )}

                                            {numberField(
                                                "Початковий заряд, %",
                                                Number((batteryForm.initial_charge * 100).toFixed(4)),
                                                value => setBatteryForm(previous => ({
                                                    ...previous,
                                                    initial_charge: value / 100
                                                })),
                                                0,
                                                100
                                            )}

                                        </div>

                                        <div className="bk-preview">
                                            <BatteryCharging size={24} />

                                            <div>
                                                <span>Номінальна ємність</span>
                                                <strong>
                                                    {(batteryForm.capacity_wh / 1000).toFixed(2)}
                                                    {" "}кВт·год
                                                </strong>

                                                <span>
                                                    {batteryForm.voltage_v > 0
                                                        ? (batteryForm.capacity_wh /
                                                            batteryForm.voltage_v).toFixed(1)
                                                        : "—"}
                                                    {" "}А·год
                                                </span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {modal.kind === "inverter" && (
                                    <>
                                        <div className="hh-form-group">
                                            <label>Назва інвертора *</label>

                                            <input
                                                autoFocus
                                                required
                                                minLength={2}
                                                maxLength={100}
                                                placeholder="Інвертор 3 кВт"
                                                value={inverterForm.name}
                                                onChange={event =>
                                                    setInverterForm({
                                                        ...inverterForm,
                                                        name: event.target.value
                                                    })
                                                }
                                            />
                                        </div>

                                        {numberField(
                                            "Номінальна потужність, Вт",
                                            inverterForm.rated_power_w,
                                            value => setInverterForm(previous => ({
                                                ...previous,
                                                rated_power_w: value,
                                                peak_power_w: Math.max(
                                                    value,
                                                    previous.peak_power_w
                                                )
                                            })),
                                            1,
                                            1000000
                                        )}

                                        {numberField(
                                            "Пікова потужність, Вт",
                                            inverterForm.peak_power_w,
                                            value => setInverterForm(previous => ({
                                                ...previous,
                                                peak_power_w: value
                                            })),
                                            inverterForm.rated_power_w,
                                            5000000
                                        )}

                                        {numberField(
                                            "ККД, %",
                                            Number((inverterForm.efficiency * 100).toFixed(4)),
                                            value => setInverterForm(previous => ({
                                                ...previous,
                                                efficiency: value / 100
                                            })),
                                            1,
                                            100
                                        )}
                                    </>
                                )}

                            </fieldset>

                            <div className="hh-modal-actions">
                                <button
                                    type="button"
                                    className="hh-cancel-button"
                                    disabled={saving}
                                    onClick={() => setModal(null)}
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
                            При видаленні системи її обладнання
                            також може бути видалено.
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
