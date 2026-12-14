
import { useEffect, useState } from "react";
import axios from "axios";

import {
    Calculator,
    Zap,
    Activity,
    Gauge,
    BatteryCharging,
    Clock,
    Wallet,
    CalendarDays,
    House,
    ShieldCheck,
    AlertTriangle,
    AlertCircle,
    LoaderCircle,
    Plug,
    X
} from "lucide-react";

import { Link } from "react-router-dom";

import { householdService } from "../services/householdService";
import { deviceService } from "../services/deviceService";
import { backupService } from "../services/backupService";
import { tariffService } from "../services/tariffService";
import { energyService } from "../services/energyService";
import { useAuthStore } from "../store/authStore";

import type { Household } from "../types/household";

import type {
    EnergyDevice,
    CalculationInput,
    CalculationResults
} from "../types/energy";

import "../styles/households.css";
import "../styles/backup.css";
import "../styles/calculator.css";

type Devices = Awaited<
    ReturnType<typeof deviceService.getAll>
>;

type BackupSystems = Awaited<
    ReturnType<typeof backupService.getAll>
>;

type Tariffs = Awaited<
    ReturnType<typeof tariffService.getAll>
>;

function formatNumber(
    value: number | null | undefined,
    digits = 2
) {
    if (value == null || !Number.isFinite(value)) {
        return "—";
    }

    return value.toLocaleString("uk-UA", {
        maximumFractionDigits: digits
    });
}

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ||
            "Не вдалося підключитися до сервера.";
    }

    return "Не вдалося виконати розрахунок.";
}

export default function CalculatorPage() {
    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Household[]>([]);

    const [householdId, setHouseholdId] =
        useState("");

    const [devices, setDevices] =
        useState<Devices>([]);

    const [systems, setSystems] =
        useState<BackupSystems>([]);

    const [tariffs, setTariffs] =
        useState<Tariffs>([]);

    const [systemId, setSystemId] =
        useState("");

    const [batteryId, setBatteryId] =
        useState("");

    const [inverterId, setInverterId] =
        useState("");

    const [tariffId, setTariffId] =
        useState("");

    const [nightShare, setNightShare] =
        useState(30);

    const [loading, setLoading] =
        useState(true);

    const [calculating, setCalculating] =
        useState(false);

    const [error, setError] =
        useState("");

    const [results, setResults] =
        useState<CalculationResults | null>(null);

    // Завантаження домогосподарств
    useEffect(() => {
        let cancelled = false;

        async function load() {
            try {
                const data =
                    await householdService.getAll();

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

    // Завантаження обладнання та тарифів
    useEffect(() => {
        if (!householdId) return;

        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");
            setResults(null);

            setDevices([]);
            setSystems([]);
            setTariffs([]);

            setSystemId("");
            setBatteryId("");
            setInverterId("");
            setTariffId("");

            try {
                const [
                    deviceData,
                    systemData,
                    tariffData
                ] = await Promise.all([
                    deviceService.getAll(householdId),
                    backupService.getAll(householdId),
                    tariffService.getAll(householdId)
                ]);

                if (cancelled) return;

                setDevices(deviceData);
                setSystems(systemData);
                setTariffs(tariffData);

                const firstSystem = systemData[0];

                if (firstSystem) {
                    setSystemId(firstSystem.id);

                    setBatteryId(
                        firstSystem.batteries?.[0]?.id ?? ""
                    );

                    setInverterId(
                        firstSystem.inverters?.[0]?.id ?? ""
                    );
                }

                setTariffId(
                    tariffData[0]?.id ?? ""
                );

            } catch (error) {
                if (!cancelled) {
                    setError(getError(error));
                }

            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void load();

        return () => {
            cancelled = true;
        };
    }, [householdId]);

    const activeDevices = devices.filter(
        device => device.is_active !== false
    );

    const selectedSystem = systems.find(
        system => system.id === systemId
    );

    const batteries =
        selectedSystem?.batteries ?? [];

    const inverters =
        selectedSystem?.inverters ?? [];

    const selectedBattery = batteries.find(
        battery => battery.id === batteryId
    );

    const selectedInverter = inverters.find(
        inverter => inverter.id === inverterId
    );

    const selectedTariff = tariffs.find(
        tariff => tariff.id === tariffId
    );

    const energyDevices: EnergyDevice[] =
        activeDevices.map(device => ({
            name: device.name,

            powerW: Number(device.power_w),

            startupPowerW: Number(
                device.startup_power_w ??
                device.power_w
            ),

            quantity: Number(device.quantity ?? 1),

            hoursPerDay: Number(
                device.hours_per_day ?? 0
            )
        }));

    const consumption = energyDevices.map(device => ({
        name: device.name,

        power: device.powerW * device.quantity,

        energy:
            device.powerW *
            device.quantity *
            device.hoursPerDay / 1000
    }));

    const totalConsumption = consumption.reduce(
        (sum, item) => sum + item.energy,
        0
    );

    const canCalculate =
        !loading &&
        !calculating &&
        activeDevices.length > 0 &&
        !!selectedBattery &&
        !!selectedInverter;

    async function calculate() {
        if (
            !canCalculate ||
            !selectedBattery ||
            !selectedInverter
        ) {
            return;
        }

        setCalculating(true);
        setError("");
        setResults(null);

        try {
            const payload: CalculationInput = {
                devices: energyDevices,

                battery: {
                    capacityWh: Number(
                        selectedBattery.capacity_wh
                    ),

                    depthOfDischarge: Number(
                        selectedBattery.depth_of_discharge ?? 0.8
                    ),

                    stateOfHealth: Number(
                        selectedBattery.state_of_health ?? 1
                    ),

                    initialCharge: Number(
                        selectedBattery.initial_charge ?? 1
                    )
                },

                inverter: {
                    ratedPowerW: Number(
                        selectedInverter.rated_power_w
                    ),

                    peakPowerW: Number(
                        selectedInverter.peak_power_w ??
                        selectedInverter.rated_power_w
                    ),

                    efficiency: Number(
                        selectedInverter.efficiency ?? 0.9
                    )
                }
            };

            if (selectedTariff) {
                payload.tariff = {
                    dayRate: Number(
                        selectedTariff.day_rate
                    ),

                    nightRate: Number(
                        selectedTariff.night_rate
                    ),

                    nightShare: nightShare / 100
                };
            }

            const data =
                await energyService.calculate(payload);

            setResults(data);

        } catch (error) {
            setError(getError(error));

        } finally {
            setCalculating(false);
        }
    }

    const resultCards = [
        {
            name: "Добове споживання",
            value: results?.dailyEnergyKwh,
            unit: "кВт·год",
            icon: Zap,
            color: "green"
        },
        {
            name: "Місячне споживання",
            value: results?.monthlyEnergyKwh,
            unit: "кВт·год",
            icon: CalendarDays,
            color: "blue"
        },
        {
            name: "Загальна потужність",
            value: results?.totalPowerW,
            unit: "Вт",
            icon: Activity,
            color: "blue"
        },
        {
            name: "Пускова потужність",
            value: results?.startupPowerW,
            unit: "Вт",
            icon: Gauge,
            color: "purple"
        },
        {
            name: "Доступна ємність",
            value: results?.usableCapacityWh,
            unit: "Вт·год",
            icon: BatteryCharging,
            color: "green"
        },
        {
            name: "Автономність",
            value: results?.autonomyHours,
            unit: "год",
            icon: Clock,
            color: "yellow"
        },
        {
            name: "Вартість за добу",
            value: results?.dailyCostUah,
            unit: "грн",
            icon: Wallet,
            color: "green"
        },
        {
            name: "Вартість за місяць",
            value: results?.monthlyCostUah,
            unit: "грн",
            icon: Wallet,
            color: "blue"
        }
    ];

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">
                <div>
                    <h1>Калькулятор електроенергії</h1>

                    <p>
                        Розрахунок споживання, витрат
                        та автономності резервного живлення.
                    </p>
                </div>

                <button
                    className="es-primary-button"
                    disabled={!canCalculate}
                    onClick={() => void calculate()}
                >
                    {calculating
                        ? <LoaderCircle
                            size={19}
                            className="hh-spinner"
                        />
                        : <Calculator size={19} />
                    }

                    {calculating
                        ? "Розрахунок..."
                        : "Розрахувати"}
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

            {households.length > 0 && (
                <section className="es-panel bk-selector">
                    <House size={22} />

                    <label>Домогосподарство</label>

                    <select
                        value={householdId}
                        disabled={loading || calculating}
                        onChange={event => {
                            const id = event.target.value;

                            setLoading(true);
                            setResults(null);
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

                    <p>Завантаження даних...</p>
                </article>

            ) : households.length === 0 ? (
                <article className="es-panel hh-empty">
                    <div className="es-empty-icon">
                        <House size={40} />
                    </div>

                    <h2>Немає домогосподарств</h2>

                    <p>
                        Створіть домогосподарство
                        для виконання розрахунків.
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

                    <section className="es-panel cl-settings">

                        <div className="cl-section-header">
                            <div>
                                <h2>Параметри розрахунку</h2>

                                <p>
                                    Дані обладнання завантажено
                                    з вашого домогосподарства.
                                </p>
                            </div>

                            <div className="es-icon-box es-color-green">
                                <Calculator size={24} />
                            </div>
                        </div>

                        <div className="cl-settings-grid">

                            <div className="cl-field">
                                <label>
                                    Система резервного живлення
                                </label>

                                <select
                                    value={systemId}
                                    disabled={calculating}
                                    onChange={event => {
                                        const id =
                                            event.target.value;

                                        const system =
                                            systems.find(
                                                item => item.id === id
                                            );

                                        setSystemId(id);

                                        setBatteryId(
                                            system?.batteries?.[0]?.id ?? ""
                                        );

                                        setInverterId(
                                            system?.inverters?.[0]?.id ?? ""
                                        );

                                        setResults(null);
                                    }}
                                >
                                    <option value="">
                                        Виберіть систему
                                    </option>

                                    {systems.map(system => (
                                        <option
                                            key={system.id}
                                            value={system.id}
                                        >
                                            {system.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="cl-field">
                                <label>Акумулятор</label>

                                <select
                                    value={batteryId}
                                    disabled={calculating}
                                    onChange={event => {
                                        setBatteryId(
                                            event.target.value
                                        );

                                        setResults(null);
                                    }}
                                >
                                    <option value="">
                                        Виберіть акумулятор
                                    </option>

                                    {batteries.map(battery => (
                                        <option
                                            key={battery.id}
                                            value={battery.id}
                                        >
                                            {battery.name} —{" "}
                                            {battery.capacity_wh} Вт·год
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="cl-field">
                                <label>Інвертор</label>

                                <select
                                    value={inverterId}
                                    disabled={calculating}
                                    onChange={event => {
                                        setInverterId(
                                            event.target.value
                                        );

                                        setResults(null);
                                    }}
                                >
                                    <option value="">
                                        Виберіть інвертор
                                    </option>

                                    {inverters.map(inverter => (
                                        <option
                                            key={inverter.id}
                                            value={inverter.id}
                                        >
                                            {inverter.name} —{" "}
                                            {inverter.rated_power_w} Вт
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="cl-field">
                                <label>Тариф</label>

                                <select
                                    value={tariffId}
                                    disabled={calculating}
                                    onChange={event => {
                                        setTariffId(
                                            event.target.value
                                        );

                                        setResults(null);
                                    }}
                                >
                                    <option value="">
                                        Без розрахунку вартості
                                    </option>

                                    {tariffs.map(tariff => (
                                        <option
                                            key={tariff.id}
                                            value={tariff.id}
                                        >
                                            {tariff.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                        </div>

                        {selectedTariff && (
                            <div className="cl-tariff-settings">

                                <div className="cl-tariff-rates">
                                    <div>
                                        <span>Денний тариф</span>

                                        <strong>
                                            {formatNumber(
                                                Number(
                                                    selectedTariff.day_rate
                                                )
                                            )} грн/кВт·год
                                        </strong>
                                    </div>

                                    <div>
                                        <span>Нічний тариф</span>

                                        <strong>
                                            {formatNumber(
                                                Number(
                                                    selectedTariff.night_rate
                                                )
                                            )} грн/кВт·год
                                        </strong>
                                    </div>
                                </div>

                                <div className="cl-range-header">
                                    <label>
                                        Частка нічного споживання
                                    </label>

                                    <strong>{nightShare}%</strong>
                                </div>

                                <input
                                    className="cl-range"
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={nightShare}
                                    disabled={calculating}
                                    onChange={event => {
                                        setNightShare(
                                            Number(event.target.value)
                                        );

                                        setResults(null);
                                    }}
                                />

                                <div className="cl-range-labels">
                                    <span>0% — тільки день</span>
                                    <span>100% — тільки ніч</span>
                                </div>

                            </div>
                        )}

                        {activeDevices.length === 0 && (
                            <div className="cl-warning">
                                <AlertTriangle size={20} />

                                Додайте або активуйте побутові
                                прилади для розрахунку.
                            </div>
                        )}

                        {(!selectedBattery || !selectedInverter) && (
                            <div className="cl-warning">
                                <AlertTriangle size={20} />

                                Для розрахунку виберіть
                                акумулятор та інвертор.
                            </div>
                        )}

                    </section>

                    <section className="cl-results-grid">

                        {resultCards.map(item => {
                            const Icon = item.icon;

                            return (
                                <article
                                    key={item.name}
                                    className="es-panel cl-result-card"
                                >
                                    <div className="cl-result-top">
                                        <span>{item.name}</span>

                                        <div className={
                                            `es-icon-box es-color-${item.color}`
                                        }>
                                            <Icon size={23} />
                                        </div>
                                    </div>

                                    <div className="cl-result-value">
                                        <strong>
                                            {formatNumber(
                                                item.value,
                                                3
                                            )}
                                        </strong>

                                        <span>{item.unit}</span>
                                    </div>
                                </article>
                            );
                        })}

                    </section>

                    {results && (
                        <section className={
                            results.ratedOverload ||
                            results.startupOverload
                                ? "cl-status cl-status-danger"
                                : "cl-status cl-status-success"
                        }>

                            {results.ratedOverload ||
                            results.startupOverload
                                ? <AlertTriangle size={30} />
                                : <ShieldCheck size={30} />
                            }

                            <div>
                                <h3>
                                    {results.ratedOverload ||
                                    results.startupOverload
                                        ? "Виявлено перевантаження"
                                        : "Перевантаження відсутнє"}
                                </h3>

                                <p>
                                    {results.ratedOverload
                                        ? "Загальна потужність приладів перевищує номінальну потужність інвертора. "
                                        : ""}

                                    {results.startupOverload
                                        ? "Пускове навантаження перевищує пікову потужність інвертора."
                                        : ""}

                                    {!results.ratedOverload &&
                                    !results.startupOverload
                                        ? "Потужності інвертора достатньо для підключених приладів."
                                        : ""}
                                </p>
                            </div>

                        </section>
                    )}

                    <section className="es-panel cl-consumption">

                        <div className="cl-section-header">
                            <div>
                                <h2>Споживання за приладами</h2>

                                <p>
                                    Активних приладів:{" "}
                                    {activeDevices.length}
                                </p>
                            </div>

                            <div className="es-icon-box es-color-green">
                                <Plug size={24} />
                            </div>
                        </div>

                        {consumption.length === 0 ? (
                            <div className="cl-empty">
                                Немає активних приладів.
                            </div>
                        ) : (
                            <>

                                {consumption.map((item, index) => (
                                    <div
                                        className="cl-consumption-item"
                                        key={index}
                                    >
                                        <div className="cl-consumption-row">

                                            <div className="cl-device-name">
                                                <Plug size={18} />

                                                <div>
                                                    <strong>
                                                        {item.name}
                                                    </strong>

                                                    <span>
                                                        {formatNumber(
                                                            item.power
                                                        )} Вт
                                                    </span>
                                                </div>
                                            </div>

                                            <strong>
                                                {formatNumber(
                                                    item.energy,
                                                    3
                                                )} кВт·год
                                            </strong>

                                        </div>

                                        <div className="cl-progress">
                                            <div
                                                className="cl-progress-fill"
                                                style={{
                                                    width: `${
                                                        totalConsumption > 0
                                                            ? item.energy /
                                                              totalConsumption * 100
                                                            : 0
                                                    }%`
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))}

                                <div className="cl-consumption-total">
                                    <span>Загальне споживання</span>

                                    <strong>
                                        {formatNumber(
                                            totalConsumption,
                                            3
                                        )} кВт·год/добу
                                    </strong>
                                </div>

                            </>
                        )}

                    </section>

                    <div className="cl-note">
                        <AlertCircle size={18} />

                        <p>
                            Розрахунки є орієнтовними.
                            Місячні показники розраховуються
                            для 30 днів. Автономність визначається
                            за одночасної роботи всіх активних
                            приладів.
                        </p>
                    </div>

                </>
            )}

        </div>
    );
}
