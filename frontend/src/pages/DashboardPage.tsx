
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import {
    Zap,
    Wallet,
    BatteryCharging,
    Activity,
    House,
    Plug,
    Calculator,
    ChartNoAxesCombined,
    ArrowRight,
    Plus,
    ChartColumn,
    Clock,
    Sun,
    RefreshCw,
    AlertCircle,
    LoaderCircle
} from "lucide-react";

import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Tooltip,
    Legend,
    Filler
} from "chart.js";

import { Line } from "react-chartjs-2";

import { useAuthStore } from "../store/authStore";
import { householdService } from "../services/householdService";
import { deviceService } from "../services/deviceService";
import { backupService } from "../services/backupService";
import { solarService } from "../services/solarService";
import { tariffService } from "../services/tariffService";
import { outageService } from "../services/outageService";
import { energyService } from "../services/energyService";
import api from "../services/api";

import type { Household } from "../types/household";

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Tooltip,
    Legend,
    Filler
);

interface DashboardData {
    dailyEnergy: number;
    monthlyCost: number | null;
    autonomy: number | null;
    totalPower: number;
    devicesCount: number;
    batteryCapacity: number | null;
    inverterPower: number | null;
    solarPower: number;
    solarCount: number;
    outageHours: number;
    systemName: string;
}

interface HourlyData {
    hour_index: number;
    load_w: number;
    solar_generation_w: number;
    battery_charge_percent: number;
    grid_available: boolean;
}

interface SavedSimulation {
    id: string;
    household_id: string;
    name: string;
    created_at: string;
}

const quickActions = [
    {
        title: "Додати домогосподарство",
        description: "Створити новий об'єкт",
        path: "/dashboard/households",
        icon: House,
        color: "green"
    },
    {
        title: "Додати прилад",
        description: "Налаштувати споживачів",
        path: "/dashboard/devices",
        icon: Plug,
        color: "blue"
    },
    {
        title: "Розрахувати споживання",
        description: "Визначити витрати енергії",
        path: "/dashboard/calculator",
        icon: Calculator,
        color: "yellow"
    },
    {
        title: "Запустити симуляцію",
        description: "Змоделювати роботу системи",
        path: "/dashboard/simulation",
        icon: ChartNoAxesCombined,
        color: "purple"
    }
];

function formatNumber(
    value: number | null | undefined,
    digits = 2
) {
    if (
        value === null ||
        value === undefined ||
        !Number.isFinite(value)
    ) {
        return "—";
    }

    return value.toLocaleString("uk-UA", {
        maximumFractionDigits: digits
    });
}

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ||
            "Не вдалося завантажити дані.";
    }

    return "Помилка завантаження даних.";
}

// Розрахунок тривалості відключень за сьогодні
// з урахуванням перетину часових інтервалів.
function calculateOutageHours(
    outages: {
        start_at: string;
        end_at: string;
    }[]
) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const intervals = outages
        .map(outage => ({
            start: Math.max(
                start.getTime(),
                new Date(outage.start_at).getTime()
            ),
            end: Math.min(
                end.getTime(),
                new Date(outage.end_at).getTime()
            )
        }))
        .filter(item => item.end > item.start)
        .sort((a, b) => a.start - b.start);

    let total = 0;
    let lastEnd = start.getTime();

    for (const interval of intervals) {
        total += Math.max(
            0,
            interval.end -
            Math.max(interval.start, lastEnd)
        );

        lastEnd = Math.max(
            lastEnd,
            interval.end
        );
    }

    return total / 3600000;
}

export default function DashboardPage() {

    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Household[]>([]);

    const [householdId, setHouseholdId] =
        useState("");

    const [data, setData] =
        useState<DashboardData | null>(null);

    const [hourlyResults, setHourlyResults] =
        useState<HourlyData[]>([]);

    const [latestSimulation, setLatestSimulation] =
        useState<SavedSimulation | null>(null);

    const [householdsLoading, setHouseholdsLoading] =
        useState(true);

    const [loading, setLoading] =
        useState(false);

    const [error, setError] =
        useState("");

    const [refresh, setRefresh] =
        useState(0);

    const firstName =
        user?.full_name?.trim().split(/\s+/)[0] ||
        "користувачу";

    const currentDate =
        new Intl.DateTimeFormat("uk-UA", {
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(new Date());

    // Завантаження домогосподарств
    useEffect(() => {
        let cancelled = false;

        async function loadHouseholds() {
            setHouseholdsLoading(true);
            setError("");

            try {
                const items =
                    await householdService.getAll();

                if (cancelled) return;

                setHouseholds(items);

                const savedId =
                    localStorage.getItem(storageKey);

                const selectedId = items.some(
                    item => item.id === savedId
                )
                    ? savedId!
                    : items[0]?.id ?? "";

                setHouseholdId(selectedId);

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
                    setError(getError(error));
                }

            } finally {
                if (!cancelled) {
                    setHouseholdsLoading(false);
                }
            }
        }

        void loadHouseholds();

        return () => {
            cancelled = true;
        };

    }, [storageKey]);

    // Завантаження показників домогосподарства
    useEffect(() => {
        let cancelled = false;

        setData(null);
        setHourlyResults([]);
        setLatestSimulation(null);

        if (!householdId) {
            setLoading(false);
            return;
        }

        async function loadDashboard() {
            setLoading(true);
            setError("");

            try {
                const [
                    devices,
                    systems,
                    tariffs,
                    outages,
                    simulationsResponse
                ] = await Promise.all([
                    deviceService.getAll(householdId),
                    backupService.getAll(householdId),
                    tariffService.getAll(householdId),
                    outageService.getAll(householdId),
                    api.get<{
                        simulations: SavedSimulation[];
                    }>("/simulations")
                ]);

                const activeDevices = devices.filter(
                    device => device.is_active !== false
                );

                const system = systems[0];

                const battery =
                    system?.batteries?.[0];

                const inverter =
                    system?.inverters?.[0];

                const tariff = tariffs[0];

                const panels = system
                    ? await solarService.getAll(system.id)
                    : [];

                const dailyEnergy =
                    activeDevices.reduce(
                        (total, device) =>
                            total +
                            Number(device.power_w) *
                            Number(device.quantity ?? 1) *
                            Number(device.hours_per_day ?? 0) /
                            1000,
                        0
                    );

                const totalPower =
                    activeDevices.reduce(
                        (total, device) =>
                            total +
                            Number(device.power_w) *
                            Number(device.quantity ?? 1),
                        0
                    );

                const solarPower = panels.reduce(
                    (total, panel) =>
                        total +
                        Number(panel.power_w) *
                        Number(panel.quantity ?? 1),
                    0
                );

                const solarCount = panels.reduce(
                    (total, panel) =>
                        total +
                        Number(panel.quantity ?? 1),
                    0
                );

                const devicesCount =
                    activeDevices.reduce(
                        (total, device) =>
                            total +
                            Number(device.quantity ?? 1),
                        0
                    );

                // Орієнтовна місячна вартість.
                // 70% денного та 30% нічного споживання.
                let monthlyCost = tariff
                    ? dailyEnergy * 30 * (
                        Number(tariff.day_rate) * 0.7 +
                        Number(tariff.night_rate) * 0.3
                    )
                    : null;

                let autonomy: number | null = null;

                // Використання серверного калькулятора
                if (
                    activeDevices.length > 0 &&
                    battery &&
                    inverter
                ) {
                    const result =
                        await energyService.calculate({
                            devices: activeDevices.map(
                                device => ({
                                    name: device.name,
                                    powerW:
                                        Number(device.power_w),
                                    startupPowerW:
                                        Number(
                                            device.startup_power_w ??
                                            device.power_w
                                        ),
                                    quantity:
                                        Number(device.quantity ?? 1),
                                    hoursPerDay:
                                        Number(
                                            device.hours_per_day ?? 0
                                        )
                                })
                            ),

                            battery: {
                                capacityWh:
                                    Number(battery.capacity_wh),

                                depthOfDischarge:
                                    Number(
                                        battery.depth_of_discharge
                                    ),

                                stateOfHealth:
                                    Number(battery.state_of_health),

                                initialCharge:
                                    Number(battery.initial_charge)
                            },

                            inverter: {
                                ratedPowerW:
                                    Number(inverter.rated_power_w),

                                peakPowerW:
                                    Number(
                                        inverter.peak_power_w ??
                                        inverter.rated_power_w
                                    ),

                                efficiency:
                                    Number(inverter.efficiency)
                            },

                            ...(tariff
                                ? {
                                    tariff: {
                                        dayRate:
                                            Number(tariff.day_rate),

                                        nightRate:
                                            Number(tariff.night_rate),

                                        nightShare: 0.3
                                    }
                                }
                                : {})
                        });

                    autonomy = result.autonomyHours;
                    monthlyCost = result.monthlyCostUah;
                }

                const simulations =
                    simulationsResponse.data.simulations
                        .filter(
                            item =>
                                item.household_id === householdId
                        )
                        .sort(
                            (a, b) =>
                                new Date(b.created_at).getTime() -
                                new Date(a.created_at).getTime()
                        );

                const latest = simulations[0];

                let hourly: HourlyData[] = [];

                if (latest) {
                    const response =
                        await api.get<{
                            hourlyResults: HourlyData[];
                        }>(`/simulations/${latest.id}`);

                    hourly = response.data.hourlyResults;
                }

                if (cancelled) return;

                setData({
                    dailyEnergy,
                    monthlyCost,
                    autonomy,
                    totalPower,
                    devicesCount,

                    batteryCapacity: battery
                        ? Number(battery.capacity_wh)
                        : null,

                    inverterPower: inverter
                        ? Number(inverter.rated_power_w)
                        : null,

                    solarPower,
                    solarCount,

                    outageHours:
                        calculateOutageHours(outages),

                    systemName:
                        system?.name ?? ""
                });

                setLatestSimulation(latest ?? null);
                setHourlyResults(hourly);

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

        void loadDashboard();

        return () => {
            cancelled = true;
        };

    }, [householdId, refresh]);

    const statistics = [
        {
            title: "Добове споживання",
            value: formatNumber(data?.dailyEnergy),
            unit: "кВт·год",
            description: "Розрахункове споживання за добу",
            icon: Zap,
            color: "green"
        },
        {
            title: "Місячна вартість",
            value: formatNumber(data?.monthlyCost),
            unit: "грн",
            description: "30 днів · 70% день / 30% ніч",
            icon: Wallet,
            color: "blue"
        },
        {
            title: "Автономність",
            value: formatNumber(data?.autonomy),
            unit: "год",
            description: "За одночасної роботи приладів",
            icon: BatteryCharging,
            color: "yellow"
        },
        {
            title: "Загальна потужність",
            value: formatNumber(data?.totalPower, 0),
            unit: "Вт",
            description: "Потужність активних приладів",
            icon: Activity,
            color: "purple"
        },
        {
            title: "Сонячні панелі",
            value: formatNumber(data?.solarPower, 0),
            unit: "Вт",
            description: "Номінальна потужність панелей",
            icon: Sun,
            color: "yellow"
        },
        {
            title: "Відключення сьогодні",
            value: formatNumber(data?.outageHours),
            unit: "год",
            description: "За збереженим графіком",
            icon: Clock,
            color: "blue"
        }
    ];

    const chartData = {
        labels: hourlyResults.map(
            item =>
                `${String(item.hour_index).padStart(2, "0")}:00`
        ),

        datasets: [
            {
                label: "Навантаження, Вт",

                data: hourlyResults.map(
                    item => Number(item.load_w)
                ),

                borderColor: "#60a5fa",
                backgroundColor: "rgba(96,165,250,0.08)",
                borderWidth: 2,
                pointRadius: 2,
                tension: 0.25,
                fill: true
            },
            {
                label: "Сонячна генерація, Вт",

                data: hourlyResults.map(
                    item => Number(item.solar_generation_w)
                ),

                borderColor: "#34d399",
                backgroundColor: "rgba(52,211,153,0.08)",
                borderWidth: 2,
                pointRadius: 2,
                tension: 0.25,
                fill: true
            }
        ]
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,

        interaction: {
            mode: "index" as const,
            intersect: false
        },

        plugins: {
            legend: {
                labels: {
                    color: "#cbd5e1",
                    usePointStyle: true,
                    boxWidth: 8,
                    padding: 20
                }
            }
        },

        scales: {
            x: {
                ticks: {
                    color: "#94a3b8",
                    maxTicksLimit: 8
                },
                grid: {
                    color: "rgba(148,163,184,0.06)"
                }
            },
            y: {
                beginAtZero: true,
                ticks: {
                    color: "#94a3b8"
                },
                grid: {
                    color: "rgba(148,163,184,0.08)"
                }
            }
        }
    };

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">

                <div>

                    <div className="es-page-date">
                        <Clock size={15} />
                        {currentDate}
                    </div>

                    <h1>Головна панель</h1>

                    <p>
                        Вітаємо, {firstName}! Керуйте
                        енергоспоживанням вашого будинку.
                    </p>

                </div>

                <Link
                    to="/dashboard/households"
                    className="es-primary-button"
                >
                    <Plus size={19} />
                    Додати домогосподарство
                </Link>

            </section>

            {/* ПРИВІТАЛЬНИЙ БАНЕР */}

            <section className="es-welcome-banner">

                <div className="es-welcome-content">

                    <div className="es-welcome-label">
                        <Zap size={15} />
                        ENERGY MANAGEMENT SYSTEM
                    </div>

                    <h2>
                        Енергія під вашим контролем
                    </h2>

                    <p>
                        Аналізуйте споживання електроенергії,
                        розраховуйте витрати та моделюйте
                        роботу систем резервного живлення.
                    </p>

                    <Link
                        to="/dashboard/simulation"
                        className="es-primary-button"
                    >
                        Нова симуляція
                        <ArrowRight size={18} />
                    </Link>

                </div>

                <div className="es-welcome-decoration">

                    <div className="es-energy-circle">
                        <Zap size={90} strokeWidth={1.2} />
                    </div>

                </div>

            </section>

            {/* ВИБІР ДОМОГОСПОДАРСТВА */}

            <section className="es-panel db-household-panel">

                <div className="db-household-info">

                    <div className="es-icon-box es-color-green">
                        <House size={23} />
                    </div>

                    <div>
                        <h3>Активне домогосподарство</h3>

                        <p>
                            Показники вибраного об'єкта
                        </p>
                    </div>

                </div>

                <div className="db-household-controls">

                    <select
                        aria-label="Активне домогосподарство"
                        value={householdId}
                        disabled={
                            householdsLoading ||
                            households.length === 0
                        }
                        onChange={event => {
                            const id = event.target.value;

                            setHouseholdId(id);

                            localStorage.setItem(
                                storageKey,
                                id
                            );
                        }}
                    >
                        {households.length === 0 && (
                            <option value="">
                                {householdsLoading
                                    ? "Завантаження..."
                                    : "Немає домогосподарств"}
                            </option>
                        )}

                        {households.map(item => (
                            <option
                                key={item.id}
                                value={item.id}
                            >
                                {item.name}
                            </option>
                        ))}

                    </select>

                    <button
                        type="button"
                        className="es-secondary-button"
                        disabled={
                            loading ||
                            householdsLoading ||
                            !householdId
                        }
                        onClick={() =>
                            setRefresh(value => value + 1)
                        }
                    >
                        <RefreshCw
                            size={17}
                            className={
                                loading ? "db-spinner" : ""
                            }
                        />

                        Оновити
                    </button>

                </div>

            </section>

            {error && (
                <div className="db-message db-error">
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}

            {(loading || householdsLoading) && (
                <div className="db-message db-loading">

                    <LoaderCircle
                        size={20}
                        className="db-spinner"
                    />

                    Завантаження показників...

                </div>
            )}

            {!householdsLoading &&
                households.length === 0 &&
                !error && (
                    <div className="db-message db-loading">

                        <House size={20} />

                        Створіть домогосподарство,
                        щоб отримати показники.

                    </div>
                )
            }

            {/* ОСНОВНІ ПОКАЗНИКИ */}

            <section className="es-statistics db-statistics">

                {statistics.map(item => {
                    const Icon = item.icon;

                    return (
                        <article
                            className="es-stat-card"
                            key={item.title}
                        >

                            <div className="es-stat-top">

                                <span>{item.title}</span>

                                <div
                                    className={`es-icon-box es-color-${item.color}`}
                                >
                                    <Icon size={22} />
                                </div>

                            </div>

                            <div className="es-stat-value">

                                {loading ? "—" : item.value}

                                <span>{item.unit}</span>

                            </div>

                            <div className="es-stat-description">
                                {item.description}
                            </div>

                        </article>
                    );
                })}

            </section>

            {/* ГРАФІК ТА ШВИДКІ ДІЇ */}

            <section className="es-dashboard-grid">

                <article className="es-panel">

                    <div className="es-panel-header">

                        <div>

                            <h3>Енергоспоживання</h3>

                            <p>
                                {latestSimulation
                                    ? `Остання симуляція: ${latestSimulation.name}`
                                    : "Аналіз споживання протягом доби"}
                            </p>

                        </div>

                        <div className="es-icon-box es-color-green">
                            <ChartColumn size={21} />
                        </div>

                    </div>

                    {hourlyResults.length > 0 ? (

                        <>

                            <div className="db-chart">

                                <Line
                                    data={chartData}
                                    options={chartOptions}
                                />

                            </div>

                            <div className="db-chart-footer">

                                <span>
                                    Результати моделювання за 24 години
                                </span>

                                <Link
                                    to="/dashboard/simulation"
                                    className="es-text-link"
                                >
                                    Нова симуляція
                                    <ArrowRight size={16} />
                                </Link>

                            </div>

                        </>

                    ) : (

                        <div className="es-chart-empty">

                            <div className="es-empty-icon">
                                <ChartColumn size={42} />
                            </div>

                            <h4>
                                {loading
                                    ? "Завантаження..."
                                    : "Поки немає даних"}
                            </h4>

                            <p>
                                Виконайте та збережіть
                                симуляцію, щоб отримати
                                погодинний графік.
                            </p>

                            <Link
                                to="/dashboard/simulation"
                                className="es-secondary-button"
                            >
                                Запустити симуляцію
                                <ArrowRight size={16} />
                            </Link>

                        </div>

                    )}

                </article>

                <article className="es-panel">

                    <div className="es-panel-header">

                        <div>

                            <h3>Швидкі дії</h3>

                            <p>Основні функції системи</p>

                        </div>

                    </div>

                    <div className="es-quick-actions">

                        {quickActions.map(item => {
                            const Icon = item.icon;

                            return (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    className="es-action"
                                >

                                    <div
                                        className={`es-icon-box es-color-${item.color}`}
                                    >
                                        <Icon size={20} />
                                    </div>

                                    <div className="es-action-info">

                                        <strong>
                                            {item.title}
                                        </strong>

                                        <span>
                                            {item.description}
                                        </span>

                                    </div>

                                    <ArrowRight
                                        size={17}
                                        className="es-action-arrow"
                                    />

                                </Link>
                            );
                        })}

                    </div>

                </article>

            </section>

            {/* ОБЛАДНАННЯ */}

            <section className="es-bottom-grid">

                <article className="es-panel">

                    <div className="es-panel-header">

                        <div>

                            <h3>Резервне живлення</h3>

                            <p>
                                {data?.systemName ||
                                    "Акумулятори та інвертори"}
                            </p>

                        </div>

                        <div className="es-icon-box es-color-yellow">
                            <BatteryCharging size={22} />
                        </div>

                    </div>

                    <div className="db-equipment-list">

                        <div className="db-equipment-row">

                            <span>
                                <BatteryCharging size={18} />
                                Ємність акумулятора
                            </span>

                            <strong>
                                {formatNumber(
                                    data?.batteryCapacity,
                                    0
                                )} Вт·год
                            </strong>

                        </div>

                        <div className="db-equipment-row">

                            <span>
                                <Zap size={18} />
                                Потужність інвертора
                            </span>

                            <strong>
                                {formatNumber(
                                    data?.inverterPower,
                                    0
                                )} Вт
                            </strong>

                        </div>

                        <div className="db-equipment-row">

                            <span>
                                <Plug size={18} />
                                Активні прилади
                            </span>

                            <strong>
                                {formatNumber(
                                    data?.devicesCount,
                                    0
                                )} шт.
                            </strong>

                        </div>

                    </div>

                    <Link
                        to="/dashboard/backup"
                        className="es-text-link db-equipment-link"
                    >
                        Налаштувати обладнання
                        <ArrowRight size={16} />
                    </Link>

                </article>

                <article className="es-panel">

                    <div className="es-panel-header">

                        <div>

                            <h3>Сонячна генерація</h3>

                            <p>
                                Виробництво електроенергії
                            </p>

                        </div>

                        <div className="es-icon-box es-color-green">
                            <Sun size={22} />
                        </div>

                    </div>

                    <div className="db-equipment-list">

                        <div className="db-equipment-row">

                            <span>
                                <Sun size={18} />
                                Кількість панелей
                            </span>

                            <strong>
                                {formatNumber(
                                    data?.solarCount,
                                    0
                                )} шт.
                            </strong>

                        </div>

                        <div className="db-equipment-row">

                            <span>
                                <Zap size={18} />
                                Загальна потужність
                            </span>

                            <strong>
                                {formatNumber(
                                    data?.solarPower,
                                    0
                                )} Вт
                            </strong>

                        </div>

                        <div className="db-equipment-row">

                            <span>
                                <Activity size={18} />
                                Стан обладнання
                            </span>

                            <strong
                                className={
                                    data && data.solarCount > 0
                                        ? "db-green"
                                        : ""
                                }
                            >
                                {!data
                                    ? "—"
                                    : data.solarCount > 0
                                        ? "Налаштовано"
                                        : "Не налаштовано"}
                            </strong>

                        </div>

                    </div>

                    <Link
                        to="/dashboard/solar"
                        className="es-text-link db-equipment-link"
                    >
                        Налаштувати панелі
                        <ArrowRight size={16} />
                    </Link>

                </article>

            </section>

        </div>
    );
}
