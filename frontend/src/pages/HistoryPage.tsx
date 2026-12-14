
import { useEffect, useState } from "react";
import axios from "axios";

import {
    History,
    Eye,
    Trash2,
    Zap,
    Wallet,
    Activity,
    CalendarDays,
    AlertCircle,
    LoaderCircle,
    X,
    ShieldCheck,
    AlertTriangle,
    BatteryCharging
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

import { simulationService } from "../services/simulationService";

import type {
    SavedSimulation,
    SimulationDetailsResponse
} from "../types/simulation";

import "../styles/households.css";
import "../styles/simulation.css";
import "../styles/history.css";

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Tooltip,
    Legend,
    Filler
);

function format(value: number, digits = 2) {
    return Number(value).toLocaleString("uk-UA", {
        maximumFractionDigits: digits
    });
}

function formatDate(value: string) {
    return new Date(value).toLocaleString("uk-UA", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function hourLabel(hour: number) {
    return `${String(hour).padStart(2, "0")}:00`;
}

function getError(error: unknown) {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ||
            "Помилка підключення до сервера.";
    }

    return "Не вдалося виконати операцію.";
}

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
                usePointStyle: true
            }
        }
    },

    scales: {
        x: {
            ticks: {
                color: "#94a3b8",
                maxTicksLimit: 12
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
                color: "rgba(148,163,184,0.10)"
            }
        }
    }
};

export default function HistoryPage() {

    const [simulations, setSimulations] =
        useState<SavedSimulation[]>([]);

    const [details, setDetails] =
        useState<SimulationDetailsResponse | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [detailsLoading, setDetailsLoading] =
        useState<string | null>(null);

    const [deleting, setDeleting] =
        useState<string | null>(null);

    const [error, setError] =
        useState("");

    const [search, setSearch] =
        useState("");

    const [sort, setSort] =
        useState("newest");

    const [deleteTarget, setDeleteTarget] =
        useState<SavedSimulation | null>(null);

    // Завантаження історії
    useEffect(() => {
        let cancelled = false;

        async function load() {
            try {
                const data =
                    await simulationService.getAll();

                if (!cancelled) {
                    setSimulations(data);
                }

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

    }, []);

    // Перегляд детальних результатів
    async function openDetails(id: string) {
        setDetailsLoading(id);
        setError("");

        try {
            const data =
                await simulationService.getById(id);

            setDetails(data);

        } catch (error) {
            setError(getError(error));

        } finally {
            setDetailsLoading(null);
        }
    }

    // Видалення симуляції
    async function removeSimulation() {
        if (!deleteTarget || deleting) return;

        const id = deleteTarget.id;

        setDeleting(id);
        setError("");

        try {
            await simulationService.remove(id);

            setSimulations(previous =>
                previous.filter(item => item.id !== id)
            );

            if (details?.simulation.id === id) {
                setDetails(null);
            }

            setDeleteTarget(null);

        } catch (error) {
            setError(getError(error));
            setDeleteTarget(null);

        } finally {
            setDeleting(null);
        }
    }

    // Пошук та сортування
    const filtered = simulations
        .filter(item =>
            item.name.toLowerCase().includes(
                search.trim().toLowerCase()
            )
        )
        .sort((a, b) => {
            switch (sort) {
                case "oldest":
                    return new Date(a.created_at).getTime() -
                        new Date(b.created_at).getTime();

                case "energy":
                    return Number(b.total_energy_kwh) -
                        Number(a.total_energy_kwh);

                case "cost":
                    return Number(b.total_cost) -
                        Number(a.total_cost);

                default:
                    return new Date(b.created_at).getTime() -
                        new Date(a.created_at).getTime();
            }
        });

    const totalEnergy = simulations.reduce(
        (sum, item) =>
            sum + Number(item.total_energy_kwh),
        0
    );

    const totalCost = simulations.reduce(
        (sum, item) =>
            sum + Number(item.total_cost),
        0
    );

    const overloadCount = simulations.filter(
        item => item.has_overload
    ).length;

    const hourly = details?.hourlyResults ?? [];

    const labels = hourly.map(
        item => hourLabel(item.hour_index)
    );

    const finalCharge = hourly.length > 0
        ? hourly[hourly.length - 1].battery_charge_percent
        : 0;

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">
                <div>
                    <h1>Історія симуляцій</h1>

                    <p>
                        Перегляд та аналіз збережених
                        результатів моделювання.
                    </p>
                </div>
            </section>

            {error && (
                <div className="hh-message hh-error">
                    <AlertCircle size={19} />
                    {error}
                </div>
            )}

            <section className="hs-stats-grid">

                <article className="es-panel hs-stat">
                    <div className="hs-stat-top">
                        <span>Усього симуляцій</span>
                        <History size={23} />
                    </div>

                    <strong>{simulations.length}</strong>
                    <small>Збережених результатів</small>
                </article>

                <article className="es-panel hs-stat">
                    <div className="hs-stat-top">
                        <span>Сумарне споживання</span>
                        <Zap size={23} />
                    </div>

                    <strong>
                        {format(totalEnergy)} кВт·год
                    </strong>

                    <small>За всіма симуляціями</small>
                </article>

                <article className="es-panel hs-stat">
                    <div className="hs-stat-top">
                        <span>Сумарна вартість</span>
                        <Wallet size={23} />
                    </div>

                    <strong>
                        {format(totalCost)} грн
                    </strong>

                    <small>За всіма симуляціями</small>
                </article>

                <article className="es-panel hs-stat">
                    <div className="hs-stat-top">
                        <span>Перевантаження</span>
                        <AlertTriangle size={23} />
                    </div>

                    <strong>{overloadCount}</strong>
                    <small>Симуляцій із перевантаженням</small>
                </article>

            </section>

            <section className="es-panel hs-list">

                <div className="hs-list-heading">
                    <div>
                        <h2>Збережені симуляції</h2>

                        <p>
                            Знайдено записів: {filtered.length}
                        </p>
                    </div>

                    <div className="hs-filters">
                        <input
                            type="search"
                            placeholder="Пошук симуляції..."
                            value={search}
                            onChange={event =>
                                setSearch(event.target.value)
                            }
                        />

                        <select
                            value={sort}
                            onChange={event =>
                                setSort(event.target.value)
                            }
                        >
                            <option value="newest">
                                Спочатку нові
                            </option>

                            <option value="oldest">
                                Спочатку старі
                            </option>

                            <option value="energy">
                                За споживанням
                            </option>

                            <option value="cost">
                                За вартістю
                            </option>
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="hs-empty">
                        <LoaderCircle
                            size={35}
                            className="hh-spinner"
                        />

                        <p>Завантаження історії...</p>
                    </div>

                ) : filtered.length === 0 ? (
                    <div className="hs-empty">
                        <History size={45} />

                        <h3>
                            {search
                                ? "Нічого не знайдено"
                                : "Історія симуляцій порожня"}
                        </h3>

                        <p>
                            {search
                                ? "Спробуйте змінити пошуковий запит."
                                : "Виконайте та збережіть першу симуляцію."}
                        </p>
                    </div>

                ) : (
                    <div className="sm-table-wrapper">

                        <table className="sm-table">

                            <thead>
                                <tr>
                                    <th>Назва</th>
                                    <th>Дата створення</th>
                                    <th>Споживання</th>
                                    <th>Вартість</th>
                                    <th>Пікова потужність</th>
                                    <th>Стан інвертора</th>
                                    <th>Дії</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filtered.map(item => (
                                    <tr key={item.id}>

                                        <td>
                                            <div className="hs-name">
                                                <Activity size={18} />
                                                {item.name}
                                            </div>
                                        </td>

                                        <td>
                                            {formatDate(item.created_at)}
                                        </td>

                                        <td>
                                            {format(item.total_energy_kwh)}
                                            {" "}кВт·год
                                        </td>

                                        <td>
                                            {format(item.total_cost)}
                                            {" "}грн
                                        </td>

                                        <td>
                                            {format(item.peak_load_w)}
                                            {" "}Вт
                                        </td>

                                        <td>
                                            <span className={
                                                item.has_overload
                                                    ? "hs-badge hs-badge-red"
                                                    : "hs-badge hs-badge-green"
                                            }>
                                                {item.has_overload
                                                    ? "Перевантаження"
                                                    : "Норма"}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="hs-actions">

                                                <button
                                                    className="hs-action"
                                                    title="Переглянути"
                                                    aria-label="Переглянути симуляцію"
                                                    disabled={
                                                        detailsLoading !== null ||
                                                        deleting !== null
                                                    }
                                                    onClick={() =>
                                                        void openDetails(item.id)
                                                    }
                                                >
                                                    {detailsLoading === item.id
                                                        ? <LoaderCircle
                                                            size={18}
                                                            className="hh-spinner"
                                                        />
                                                        : <Eye size={18} />
                                                    }
                                                </button>

                                                <button
                                                    className="hs-action hs-action-danger"
                                                    title="Видалити"
                                                    aria-label="Видалити симуляцію"
                                                    disabled={
                                                        deleting !== null ||
                                                        detailsLoading !== null
                                                    }
                                                    onClick={() =>
                                                        setDeleteTarget(item)
                                                    }
                                                >
                                                    <Trash2 size={18} />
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

            {/* Детальні результати */}

            {details && (
                <div className="hs-overlay">

                    <div
                        className="hs-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Результати симуляції"
                    >

                        <div className="hs-modal-heading">

                            <div>
                                <h2>
                                    {details.simulation.name}
                                </h2>

                                <p>
                                    <CalendarDays size={15} />

                                    {formatDate(
                                        details.simulation.created_at
                                    )}
                                </p>
                            </div>

                            <button
                                className="hs-action"
                                aria-label="Закрити"
                                onClick={() => setDetails(null)}
                            >
                                <X size={22} />
                            </button>

                        </div>

                        <div className="hs-modal-content">

                            <div className="hs-details-grid">

                                <div>
                                    <Zap size={22} />
                                    <span>Енергоспоживання</span>

                                    <strong>
                                        {format(
                                            details.simulation.total_energy_kwh
                                        )} кВт·год
                                    </strong>
                                </div>

                                <div>
                                    <Wallet size={22} />
                                    <span>Вартість</span>

                                    <strong>
                                        {format(
                                            details.simulation.total_cost
                                        )} грн
                                    </strong>
                                </div>

                                <div>
                                    <Activity size={22} />
                                    <span>Пікова потужність</span>

                                    <strong>
                                        {format(
                                            details.simulation.peak_load_w
                                        )} Вт
                                    </strong>
                                </div>

                                <div>
                                    <BatteryCharging size={22} />
                                    <span>Кінцевий заряд</span>

                                    <strong>
                                        {format(finalCharge)}%
                                    </strong>
                                </div>

                            </div>

                            <div className={
                                details.simulation.has_overload
                                    ? "hs-result-status hs-status-danger"
                                    : "hs-result-status hs-status-success"
                            }>
                                {details.simulation.has_overload
                                    ? <AlertTriangle size={24} />
                                    : <ShieldCheck size={24} />
                                }

                                {details.simulation.has_overload
                                    ? "Зафіксовано перевантаження інвертора."
                                    : "Перевантажень інвертора не виявлено."}
                            </div>

                            <section className="hs-chart-panel">

                                <h3>Заряд акумулятора</h3>

                                <div className="sm-chart">

                                    <Line
                                        options={{
                                            ...chartOptions,

                                            scales: {
                                                ...chartOptions.scales,

                                                y: {
                                                    ...chartOptions.scales.y,
                                                    max: 100
                                                }
                                            }
                                        }}

                                        data={{
                                            labels,

                                            datasets: [{
                                                label: "Заряд, %",

                                                data: hourly.map(
                                                    item => Number(
                                                        item.battery_charge_percent
                                                    )
                                                ),

                                                borderColor: "#34d399",
                                                backgroundColor: "rgba(52,211,153,0.10)",
                                                fill: true,
                                                tension: 0.25,
                                                pointRadius: 3
                                            }]
                                        }}
                                    />

                                </div>

                            </section>

                            <section className="hs-chart-panel">

                                <h3>
                                    Навантаження та сонячна генерація
                                </h3>

                                <div className="sm-chart">

                                    <Line
                                        options={chartOptions}

                                        data={{
                                            labels,

                                            datasets: [
                                                {
                                                    label: "Навантаження, Вт",

                                                    data: hourly.map(
                                                        item => Number(item.load_w)
                                                    ),

                                                    borderColor: "#60a5fa",
                                                    tension: 0,
                                                    pointRadius: 2
                                                },
                                                {
                                                    label: "Сонячна генерація, Вт",

                                                    data: hourly.map(
                                                        item => Number(
                                                            item.solar_generation_w
                                                        )
                                                    ),

                                                    borderColor: "#fbbf24",
                                                    backgroundColor: "rgba(251,191,36,0.08)",
                                                    fill: true,
                                                    tension: 0.25,
                                                    pointRadius: 2
                                                }
                                            ]
                                        }}
                                    />

                                </div>

                            </section>

                            <section className="hs-chart-panel">

                                <h3>Погодинні результати</h3>

                                <div className="sm-table-wrapper">

                                    <table className="sm-table">

                                        <thead>
                                            <tr>
                                                <th>Час</th>
                                                <th>Навантаження, Вт</th>
                                                <th>Енергія, кВт·год</th>
                                                <th>Генерація, Вт</th>
                                                <th>Заряд, %</th>
                                                <th>Мережа</th>
                                                <th>Вартість, грн</th>
                                                <th>Інвертор</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {hourly.map(item => (
                                                <tr
                                                    key={item.hour_index}
                                                    className={
                                                        !item.grid_available
                                                            ? "sm-outage-row"
                                                            : ""
                                                    }
                                                >
                                                    <td>
                                                        {hourLabel(item.hour_index)}
                                                    </td>

                                                    <td>
                                                        {format(item.load_w)}
                                                    </td>

                                                    <td>
                                                        {format(item.energy_kwh, 3)}
                                                    </td>

                                                    <td>
                                                        {format(item.solar_generation_w)}
                                                    </td>

                                                    <td>
                                                        {format(item.battery_charge_percent)}
                                                    </td>

                                                    <td className={
                                                        item.grid_available
                                                            ? "sm-text-green"
                                                            : "sm-text-red"
                                                    }>
                                                        {item.grid_available
                                                            ? "Доступна"
                                                            : "Відключена"}
                                                    </td>

                                                    <td>
                                                        {format(item.cost, 3)}
                                                    </td>

                                                    <td className={
                                                        item.overload
                                                            ? "sm-text-red"
                                                            : "sm-text-green"
                                                    }>
                                                        {item.overload
                                                            ? "Перевантаження"
                                                            : "Норма"}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>

                                    </table>

                                </div>

                            </section>

                        </div>

                    </div>

                </div>
            )}

            {/* Підтвердження видалення */}

            {deleteTarget && (
                <div className="hs-overlay hs-delete-overlay">

                    <div
                        className="hs-delete-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Видалення симуляції"
                    >

                        <div className="hs-delete-icon">
                            <Trash2 size={30} />
                        </div>

                        <h2>Видалити симуляцію?</h2>

                        <p>
                            Симуляцію «{deleteTarget.name}»
                            та її результати буде видалено.
                            Цю дію неможливо скасувати.
                        </p>

                        <div className="hs-delete-buttons">

                            <button
                                className="hs-cancel-button"
                                disabled={!!deleting}
                                onClick={() =>
                                    setDeleteTarget(null)
                                }
                            >
                                Скасувати
                            </button>

                            <button
                                className="hs-delete-button"
                                disabled={!!deleting}
                                onClick={() =>
                                    void removeSimulation()
                                }
                            >
                                {deleting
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
