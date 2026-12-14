
import { useEffect, useState } from "react";
import axios from "axios";

import {
    Play,
    Save,
    Zap,
    Sun,
    BatteryCharging,
    Wallet,
    Activity,
    House,
    ShieldCheck,
    AlertTriangle,
    AlertCircle,
    Clock,
    LoaderCircle,
    CheckCircle2
} from "lucide-react";

import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    Filler
} from "chart.js";

import { Line, Bar } from "react-chartjs-2";

import { householdService } from "../services/householdService";
import { deviceService } from "../services/deviceService";
import { backupService } from "../services/backupService";
import { solarService } from "../services/solarService";
import { tariffService } from "../services/tariffService";
import { outageService } from "../services/outageService";
import { simulationService } from "../services/simulationService";
import { useAuthStore } from "../store/authStore";

import type {
    ScheduledDevice,
    SimulationInput,
    SimulationOutage,
    SimulationResponse
} from "../types/simulation";

import "../styles/households.css";
import "../styles/backup.css";
import "../styles/calculator.css";
import "../styles/simulation.css";

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

type Households = Awaited<
    ReturnType<typeof householdService.getAll>
>;

type Systems = Awaited<
    ReturnType<typeof backupService.getAll>
>;

type Tariffs = Awaited<
    ReturnType<typeof tariffService.getAll>
>;

type Panels = Awaited<
    ReturnType<typeof solarService.getAll>
>;

type Outages = Awaited<
    ReturnType<typeof outageService.getAll>
>;

function today() {
    const date = new Date();

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function format(value: number, digits = 2) {
    return value.toLocaleString("uk-UA", {
        maximumFractionDigits: digits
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

    return error instanceof Error
        ? error.message
        : "Не вдалося виконати операцію.";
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
                usePointStyle: true,
                padding: 20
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

export default function SimulationPage() {

    const user = useAuthStore(state => state.user);

    const storageKey =
        `activeHouseholdId:${user?.id ?? "unknown"}`;

    const [households, setHouseholds] =
        useState<Households>([]);

    const [householdId, setHouseholdId] =
        useState("");

    const [systems, setSystems] =
        useState<Systems>([]);

    const [tariffs, setTariffs] =
        useState<Tariffs>([]);

    const [panels, setPanels] =
        useState<Panels>([]);

    const [outages, setOutages] =
        useState<Outages>([]);

    const [devices, setDevices] =
        useState<ScheduledDevice[]>([]);

    const [systemId, setSystemId] =
        useState("");

    const [batteryId, setBatteryId] =
        useState("");

    const [inverterId, setInverterId] =
        useState("");

    const [tariffId, setTariffId] =
        useState("");

    const [date, setDate] =
        useState(today);

    const [name, setName] =
        useState(`Симуляція ${today()}`);

    const [loading, setLoading] =
        useState(true);

    const [panelsLoading, setPanelsLoading] =
        useState(false);

    const [running, setRunning] =
        useState(false);

    const [saving, setSaving] =
        useState(false);

    const [saved, setSaved] =
        useState(false);

    const [error, setError] =
        useState("");

    const [result, setResult] =
        useState<SimulationResponse | null>(null);

    const [lastInput, setLastInput] =
        useState<SimulationInput | null>(null);

    function invalidate() {
        setResult(null);
        setLastInput(null);
        setSaved(false);
    }

    // Завантаження домогосподарств
    useEffect(() => {
        let cancelled = false;

        async function load() {
            try {
                const data =
                    await householdService.getAll();

                if (cancelled) return;

                setHouseholds(data);

                const selected = data.find(
                    item =>
                        item.id ===
                        localStorage.getItem(storageKey)
                ) ?? data[0];

                if (selected) {
                    setHouseholdId(selected.id);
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

    // Завантаження даних домогосподарства
    useEffect(() => {
        if (!householdId) return;

        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");
            invalidate();

            setDevices([]);
            setSystems([]);
            setTariffs([]);
            setOutages([]);
            setPanels([]);

            setSystemId("");
            setBatteryId("");
            setInverterId("");
            setTariffId("");

            try {
                const [
                    deviceData,
                    systemData,
                    tariffData,
                    outageData
                ] = await Promise.all([
                    deviceService.getAll(householdId),
                    backupService.getAll(householdId),
                    tariffService.getAll(householdId),
                    outageService.getAll(householdId)
                ]);

                if (cancelled) return;

                setDevices(
                    deviceData
                        .filter(device =>
                            device.is_active !== false &&
                            Number(device.hours_per_day ?? 0) > 0
                        )
                        .map(device => {
                            const hours = Math.max(
                                1,
                                Math.min(
                                    24,
                                    Math.round(
                                        Number(device.hours_per_day)
                                    )
                                )
                            );

                            const start = hours === 24 ? 0 : 8;

                            return {
                                name: device.name,
                                powerW: Number(device.power_w),

                                startupPowerW: Number(
                                    device.startup_power_w ??
                                    device.power_w
                                ),

                                quantity: Number(
                                    device.quantity ?? 1
                                ),

                                startHour: start,

                                endHour:
                                    start + hours <= 24
                                        ? start + hours
                                        : (start + hours) % 24
                            };
                        })
                );

                setSystems(systemData);
                setTariffs(tariffData);
                setOutages(outageData);

                const system = systemData[0];

                if (system) {
                    setSystemId(system.id);

                    setBatteryId(
                        system.batteries?.[0]?.id ?? ""
                    );

                    setInverterId(
                        system.inverters?.[0]?.id ?? ""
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

    // Завантаження сонячних панелей
    useEffect(() => {
        let cancelled = false;

        setPanels([]);

        if (!systemId) {
            setPanelsLoading(false);
            return;
        }

        setPanelsLoading(true);

        async function load() {
            try {
                const data =
                    await solarService.getAll(systemId);

                if (!cancelled) {
                    setPanels(data);
                }

            } catch (error) {
                if (!cancelled) {
                    setError(getError(error));
                }

            } finally {
                if (!cancelled) {
                    setPanelsLoading(false);
                }
            }
        }

        void load();

        return () => {
            cancelled = true;
        };

    }, [systemId]);

    const system = systems.find(
        item => item.id === systemId
    );

    const batteries = system?.batteries ?? [];
    const inverters = system?.inverters ?? [];

    const battery = batteries.find(
        item => item.id === batteryId
    );

    const inverter = inverters.find(
        item => item.id === inverterId
    );

    const tariff = tariffs.find(
        item => item.id === tariffId
    );

    // Відключення на вибрану дату
    const dayStart = new Date(`${date}T00:00:00`);

    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const dailyOutages: SimulationOutage[] = [];

    for (const outage of outages) {
        const start = new Date(outage.start_at);
        const end = new Date(outage.end_at);

        if (
            start >= dayEnd ||
            end <= dayStart ||
            end <= start
        ) {
            continue;
        }

        const startHour =
            start <= dayStart
                ? 0
                : start.getHours();

        const endHour =
            end >= dayEnd
                ? 24
                : Math.min(
                    24,
                    end.getHours() +
                    (
                        end.getMinutes() > 0 ||
                        end.getSeconds() > 0
                            ? 1
                            : 0
                    )
                );

        if (startHour < endHour) {
            dailyOutages.push({
                startHour,
                endHour
            });
        }
    }

    const outageHours = Array.from(
        { length: 24 },
        (_, hour) => hour
    ).filter(hour =>
        dailyOutages.some(outage =>
            hour >= outage.startHour &&
            hour < outage.endHour
        )
    );

    const busy =
        loading ||
        panelsLoading ||
        running ||
        saving;

    const canRun =
        !busy &&
        !!householdId &&
        !!battery &&
        !!inverter &&
        !!tariff &&
        !!date &&
        devices.length > 0;

    function updateSchedule(
        index: number,
        field: "startHour" | "endHour",
        value: number
    ) {
        setDevices(previous =>
            previous.map((device, i) =>
                i === index
                    ? { ...device, [field]: value }
                    : device
            )
        );

        invalidate();
    }

    function buildInput(): SimulationInput {

        if (!battery || !inverter || !tariff) {
            throw new Error(
                "Виберіть акумулятор, інвертор і тариф."
            );
        }

        if (
            devices.some(device =>
                device.startHour === device.endHour
            )
        ) {
            throw new Error(
                "Початок і кінець роботи приладу не можуть збігатися."
            );
        }

        const nightStart = Number(
            String(tariff.night_start ?? "23:00")
                .split(":")[0]
        );

        const nightEnd = Number(
            String(tariff.night_end ?? "07:00")
                .split(":")[0]
        );

        if (nightStart === nightEnd) {
            throw new Error(
                "Перевірте години дії нічного тарифу."
            );
        }

        return {
            devices,

            battery: {
                capacityWh: Number(battery.capacity_wh),

                depthOfDischarge: Number(
                    battery.depth_of_discharge ?? 0.8
                ),

                stateOfHealth: Number(
                    battery.state_of_health ?? 1
                ),

                initialCharge: Number(
                    battery.initial_charge ?? 1
                )
            },

            inverter: {
                ratedPowerW: Number(
                    inverter.rated_power_w
                ),

                peakPowerW: Number(
                    inverter.peak_power_w ??
                    inverter.rated_power_w
                ),

                efficiency: Number(
                    inverter.efficiency ?? 0.9
                )
            },

            solarPanels: panels.map(panel => ({
                powerW: Number(panel.power_w),

                quantity: Number(
                    panel.quantity ?? 1
                ),

                efficiency: Number(
                    panel.efficiency ?? 0.85
                )
            })),

            outages: dailyOutages,

            tariff: {
                dayRate: Number(tariff.day_rate),
                nightRate: Number(tariff.night_rate),
                nightStart,
                nightEnd
            }
        };
    }

    async function runSimulation() {
        if (!canRun) return;

        setRunning(true);
        setError("");
        invalidate();

        try {
            const input = buildInput();

            const data =
                await simulationService.simulate(input);

            setLastInput(input);
            setResult(data);

        } catch (error) {
            setError(getError(error));

        } finally {
            setRunning(false);
        }
    }

    async function saveSimulation() {
        if (
            !lastInput ||
            !result ||
            saved ||
            busy
        ) {
            return;
        }

        if (!name.trim()) {
            setError("Введіть назву симуляції.");
            return;
        }

        setSaving(true);
        setError("");

        try {
            const data = await simulationService.save({
                ...lastInput,
                householdId,
                name: name.trim()
            });

            setResult(data);
            setSaved(true);

        } catch (error) {
            setError(getError(error));

        } finally {
            setSaving(false);
        }
    }

    const summary = result?.summary;
    const hourly = result?.hourlyResults ?? [];

    const labels = hourly.map(
        item => hourLabel(item.hour)
    );

    const coverage = summary
        ? summary.outageHours > 0
            ? summary.coveredOutageHours /
              summary.outageHours * 100
            : 100
        : 0;

    const cards = summary ? [
        {
            name: "Енергоспоживання",
            value: summary.totalEnergyKwh,
            unit: "кВт·год",
            icon: Zap,
            color: "green"
        },
        {
            name: "Сонячна генерація",
            value: summary.totalSolarEnergyKwh,
            unit: "кВт·год",
            icon: Sun,
            color: "yellow"
        },
        {
            name: "Споживання з мережі",
            value: summary.totalGridEnergyKwh,
            unit: "кВт·год",
            icon: Activity,
            color: "blue"
        },
        {
            name: "Вартість електроенергії",
            value: summary.totalCostUah,
            unit: "грн",
            icon: Wallet,
            color: "green"
        },
        {
            name: "Пікове навантаження",
            value: summary.peakLoadW,
            unit: "Вт",
            icon: Activity,
            color: "purple"
        },
        {
            name: "Покриття відключень",
            value: coverage,
            unit: "%",
            icon: ShieldCheck,
            color: "green"
        },
        {
            name: "Залишок заряду",
            value: summary.finalBatteryChargePercent,
            unit: "%",
            icon: BatteryCharging,
            color: "blue"
        },
        {
            name: "Непокрите споживання",
            value: summary.totalUnservedEnergyKwh,
            unit: "кВт·год",
            icon: AlertTriangle,
            color: "yellow"
        }
    ] : [];

    return (
        <div className="es-dashboard">

            <section className="es-page-heading">
                <div>
                    <h1>Симуляція енергосистеми</h1>

                    <p>
                        Моделювання роботи енергосистеми
                        протягом 24 годин.
                    </p>
                </div>

                <button
                    className="es-primary-button"
                    disabled={!canRun}
                    onClick={() => void runSimulation()}
                >
                    {running
                        ? <LoaderCircle
                            size={19}
                            className="hh-spinner"
                        />
                        : <Play size={19} />
                    }

                    {running
                        ? "Виконується..."
                        : "Запустити симуляцію"}
                </button>
            </section>

            {error && (
                <div className="hh-message hh-error">
                    <AlertCircle size={19} />
                    {error}
                </div>
            )}

            {saved && (
                <div className="hh-message hh-success">
                    <CheckCircle2 size={19} />
                    Симуляцію успішно збережено.
                </div>
            )}

            {loading ? (
                <section className="es-panel hh-loading">
                    <LoaderCircle
                        size={32}
                        className="hh-spinner"
                    />

                    <p>Завантаження даних...</p>
                </section>

            ) : households.length === 0 ? (
                <section className="es-panel hh-empty">
                    <House size={36} />
                    <h2>Немає домогосподарств</h2>
                    <p>Спочатку створіть домогосподарство.</p>
                </section>

            ) : (
                <>

                    <section className="es-panel cl-settings">

                        <div className="cl-section-header">
                            <div>
                                <h2>Параметри симуляції</h2>
                                <p>
                                    Виберіть обладнання та дату.
                                </p>
                            </div>

                            <div className="es-icon-box es-color-green">
                                <Activity size={24} />
                            </div>
                        </div>

                        <div className="cl-settings-grid">

                            <div className="cl-field">
                                <label>Домогосподарство</label>

                                <select
                                    value={householdId}
                                    disabled={busy}
                                    onChange={event => {
                                        invalidate();

                                        setLoading(true);

                                        setHouseholdId(
                                            event.target.value
                                        );

                                        localStorage.setItem(
                                            storageKey,
                                            event.target.value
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
                            </div>

                            <div className="cl-field">
                                <label>Дата симуляції</label>

                                <input
                                    type="date"
                                    value={date}
                                    disabled={busy}
                                    onChange={event => {
                                        setDate(event.target.value);
                                        invalidate();
                                    }}
                                />
                            </div>

                            <div className="cl-field">
                                <label>Резервне живлення</label>

                                <select
                                    value={systemId}
                                    disabled={busy}
                                    onChange={event => {
                                        const id =
                                            event.target.value;

                                        const selected =
                                            systems.find(
                                                item => item.id === id
                                            );

                                        setSystemId(id);
                                        setPanels([]);
                                        setPanelsLoading(!!id);

                                        setBatteryId(
                                            selected?.batteries?.[0]?.id ?? ""
                                        );

                                        setInverterId(
                                            selected?.inverters?.[0]?.id ?? ""
                                        );

                                        invalidate();
                                    }}
                                >
                                    <option value="">
                                        Виберіть систему
                                    </option>

                                    {systems.map(item => (
                                        <option
                                            key={item.id}
                                            value={item.id}
                                        >
                                            {item.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="cl-field">
                                <label>Акумулятор</label>

                                <select
                                    value={batteryId}
                                    disabled={busy}
                                    onChange={event => {
                                        setBatteryId(
                                            event.target.value
                                        );

                                        invalidate();
                                    }}
                                >
                                    <option value="">
                                        Виберіть акумулятор
                                    </option>

                                    {batteries.map(item => (
                                        <option
                                            key={item.id}
                                            value={item.id}
                                        >
                                            {item.name} —{" "}
                                            {item.capacity_wh} Вт·год
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="cl-field">
                                <label>Інвертор</label>

                                <select
                                    value={inverterId}
                                    disabled={busy}
                                    onChange={event => {
                                        setInverterId(
                                            event.target.value
                                        );

                                        invalidate();
                                    }}
                                >
                                    <option value="">
                                        Виберіть інвертор
                                    </option>

                                    {inverters.map(item => (
                                        <option
                                            key={item.id}
                                            value={item.id}
                                        >
                                            {item.name} —{" "}
                                            {item.rated_power_w} Вт
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="cl-field">
                                <label>Тариф</label>

                                <select
                                    value={tariffId}
                                    disabled={busy}
                                    onChange={event => {
                                        setTariffId(
                                            event.target.value
                                        );

                                        invalidate();
                                    }}
                                >
                                    <option value="">
                                        Виберіть тариф
                                    </option>

                                    {tariffs.map(item => (
                                        <option
                                            key={item.id}
                                            value={item.id}
                                        >
                                            {item.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                        </div>

                        <div className="sm-equipment-summary">

                            <div>
                                <Sun size={23} />

                                <span>Сонячні панелі</span>

                                <strong>
                                    {panelsLoading
                                        ? "..."
                                        : format(
                                            panels.reduce(
                                                (sum, panel) =>
                                                    sum +
                                                    Number(panel.quantity ?? 1),
                                                0
                                            )
                                        )
                                    } шт.
                                </strong>
                            </div>

                            <div>
                                <Zap size={23} />

                                <span>Потужність панелей</span>

                                <strong>
                                    {format(
                                        panels.reduce(
                                            (sum, panel) =>
                                                sum +
                                                Number(panel.power_w) *
                                                Number(panel.quantity ?? 1),
                                            0
                                        )
                                    )} Вт
                                </strong>
                            </div>

                            <div>
                                <Clock size={23} />

                                <span>Відключення</span>

                                <strong>
                                    {outageHours.length} год
                                </strong>
                            </div>

                        </div>

                        {(!battery || !inverter || !tariff) && (
                            <div className="cl-warning">
                                <AlertTriangle size={20} />

                                Виберіть акумулятор,
                                інвертор і тариф.
                            </div>
                        )}

                    </section>

                    <section className="es-panel sm-panel">

                        <div className="cl-section-header">
                            <div>
                                <h2>Графік роботи приладів</h2>

                                <p>
                                    Налаштуйте години роботи
                                    активних приладів.
                                </p>
                            </div>

                            <Clock size={24} />
                        </div>

                        <div className="sm-table-wrapper">
                            <table className="sm-table">
                                <thead>
                                    <tr>
                                        <th>Прилад</th>
                                        <th>Потужність</th>
                                        <th>Початок</th>
                                        <th>Кінець</th>
                                        <th>Годин/добу</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {devices.map((device, index) => {
                                        const hours =
                                            device.endHour >=
                                            device.startHour
                                                ? device.endHour -
                                                  device.startHour
                                                : 24 -
                                                  device.startHour +
                                                  device.endHour;

                                        return (
                                            <tr key={index}>
                                                <td>{device.name}</td>

                                                <td>
                                                    {format(
                                                        device.powerW *
                                                        device.quantity
                                                    )} Вт
                                                </td>

                                                <td>
                                                    <select
                                                        value={device.startHour}
                                                        disabled={busy}
                                                        onChange={event =>
                                                            updateSchedule(
                                                                index,
                                                                "startHour",
                                                                Number(event.target.value)
                                                            )
                                                        }
                                                    >
                                                        {Array.from(
                                                            { length: 24 },
                                                            (_, hour) => (
                                                                <option
                                                                    key={hour}
                                                                    value={hour}
                                                                >
                                                                    {hourLabel(hour)}
                                                                </option>
                                                            )
                                                        )}
                                                    </select>
                                                </td>

                                                <td>
                                                    <select
                                                        value={device.endHour}
                                                        disabled={busy}
                                                        onChange={event =>
                                                            updateSchedule(
                                                                index,
                                                                "endHour",
                                                                Number(event.target.value)
                                                            )
                                                        }
                                                    >
                                                        {Array.from(
                                                            { length: 25 },
                                                            (_, hour) => (
                                                                <option
                                                                    key={hour}
                                                                    value={hour}
                                                                >
                                                                    {hourLabel(hour)}
                                                                </option>
                                                            )
                                                        )}
                                                    </select>
                                                </td>

                                                <td>{hours}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>

                            {devices.length === 0 && (
                                <div className="cl-empty">
                                    Немає активних приладів
                                    із заданим часом роботи.
                                </div>
                            )}
                        </div>

                    </section>

                    <section className="es-panel sm-panel">

                        <div className="cl-section-header">
                            <div>
                                <h2>Графік електропостачання</h2>

                                <p>
                                    Доступність мережі
                                    протягом вибраної доби.
                                </p>
                            </div>
                        </div>

                        <div className="sm-timeline">

                            {Array.from(
                                { length: 24 },
                                (_, hour) => (
                                    <div
                                        key={hour}
                                        className={
                                            outageHours.includes(hour)
                                                ? "sm-hour sm-hour-off"
                                                : "sm-hour sm-hour-on"
                                        }
                                        title={
                                            `${hourLabel(hour)} — ${
                                                outageHours.includes(hour)
                                                    ? "Відключення"
                                                    : "Мережа доступна"
                                            }`
                                        }
                                    >
                                        {String(hour).padStart(2, "0")}
                                    </div>
                                )
                            )}

                        </div>

                        <div className="sm-legend">
                            <span>
                                <i className="sm-dot-green" />
                                Мережа доступна
                            </span>

                            <span>
                                <i className="sm-dot-red" />
                                Відключення
                            </span>
                        </div>

                    </section>

                    {!result && (
                        <section className="es-panel sm-empty">
                            <Activity size={42} />

                            <h2>Результати симуляції</h2>

                            <p>
                                Запустіть симуляцію,
                                щоб отримати результати
                                та погодинні графіки.
                            </p>
                        </section>
                    )}

                    {result && summary && (
                        <>

                            <section className="cl-results-grid">

                                {cards.map(item => {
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
                                                    {format(item.value, 3)}
                                                </strong>

                                                <span>{item.unit}</span>
                                            </div>
                                        </article>
                                    );
                                })}

                            </section>

                            <section className={
                                summary.hasOverload ||
                                summary.totalUnservedEnergyKwh > 0
                                    ? "cl-status cl-status-danger"
                                    : "cl-status cl-status-success"
                            }>
                                {summary.hasOverload ||
                                summary.totalUnservedEnergyKwh > 0
                                    ? <AlertTriangle size={30} />
                                    : <ShieldCheck size={30} />
                                }

                                <div>
                                    <h3>
                                        {summary.hasOverload ||
                                        summary.totalUnservedEnergyKwh > 0
                                            ? "Виявлено проблеми енергопостачання"
                                            : "Енергоспоживання повністю покрито"}
                                    </h3>

                                    <p>
                                        Годин відключення:{" "}
                                        {summary.outageHours}.{" "}

                                        Повністю покрито:{" "}
                                        {summary.coveredOutageHours}.{" "}

                                        Годин перевантаження:{" "}
                                        {summary.overloadHours}.
                                    </p>
                                </div>
                            </section>

                            <section className="es-panel sm-panel">

                                <h2>Заряд акумулятора</h2>

                                <p className="sm-subtitle">
                                    Зміна рівня заряду протягом доби
                                </p>

                                <div className="sm-chart">
                                    <Line
                                        options={{
                                            ...chartOptions,

                                            scales: {
                                                ...chartOptions.scales,

                                                y: {
                                                    ...chartOptions.scales.y,
                                                    max: 100,

                                                    ticks: {
                                                        color: "#94a3b8",

                                                        callback: value =>
                                                            `${value}%`
                                                    }
                                                }
                                            }
                                        }}

                                        data={{
                                            labels,

                                            datasets: [{
                                                label: "Заряд, %",

                                                data: hourly.map(
                                                    item =>
                                                        item.batteryChargePercent
                                                ),

                                                borderColor: "#34d399",
                                                backgroundColor: "rgba(52,211,153,0.10)",
                                                fill: true,
                                                tension: 0.25,
                                                pointRadius: 3,
                                                borderWidth: 2
                                            }]
                                        }}
                                    />
                                </div>

                            </section>

                            <section className="es-panel sm-panel">

                                <h2>Навантаження та генерація</h2>

                                <p className="sm-subtitle">
                                    Порівняння споживання
                                    і сонячної генерації
                                </p>

                                <div className="sm-chart">
                                    <Line
                                        options={chartOptions}

                                        data={{
                                            labels,

                                            datasets: [
                                                {
                                                    label: "Навантаження, Вт",

                                                    data: hourly.map(
                                                        item => item.loadW
                                                    ),

                                                    borderColor: "#60a5fa",
                                                    backgroundColor: "#60a5fa",
                                                    tension: 0,
                                                    pointRadius: 2
                                                },
                                                {
                                                    label: "Сонячна генерація, Вт",

                                                    data: hourly.map(
                                                        item =>
                                                            item.solarGenerationW
                                                    ),

                                                    borderColor: "#fbbf24",
                                                    backgroundColor: "rgba(251,191,36,0.08)",
                                                    fill: true,
                                                    tension: 0.3,
                                                    pointRadius: 2
                                                }
                                            ]
                                        }}
                                    />
                                </div>

                            </section>

                            <section className="es-panel sm-panel">

                                <h2>Споживання електроенергії</h2>

                                <p className="sm-subtitle">
                                    Погодинне споживання
                                    з мережі та дефіцит енергії
                                </p>

                                <div className="sm-chart">
                                    <Bar
                                        options={chartOptions}

                                        data={{
                                            labels,

                                            datasets: [
                                                {
                                                    label: "З мережі, кВт·год",

                                                    data: hourly.map(
                                                        item =>
                                                            item.gridEnergyKwh
                                                    ),

                                                    backgroundColor: "#3b82f6",
                                                    borderRadius: 4
                                                },
                                                {
                                                    label: "Дефіцит, кВт·год",

                                                    data: hourly.map(
                                                        item =>
                                                            item.unservedEnergyKwh
                                                    ),

                                                    backgroundColor: "#ef4444",
                                                    borderRadius: 4
                                                }
                                            ]
                                        }}
                                    />
                                </div>

                            </section>

                            <section className="es-panel sm-panel">

                                <h2>Погодинні результати</h2>

                                <p className="sm-subtitle">
                                    Детальні результати за 24 години
                                </p>

                                <div className="sm-table-wrapper">
                                    <table className="sm-table">

                                        <thead>
                                            <tr>
                                                <th>Час</th>
                                                <th>Навантаження, Вт</th>
                                                <th>Генерація, Вт</th>
                                                <th>Заряд, %</th>
                                                <th>Мережа</th>
                                                <th>Дефіцит, кВт·год</th>
                                                <th>Вартість, грн</th>
                                                <th>Стан</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {hourly.map(item => (
                                                <tr
                                                    key={item.hour}
                                                    className={
                                                        !item.gridAvailable
                                                            ? "sm-outage-row"
                                                            : ""
                                                    }
                                                >
                                                    <td>
                                                        {hourLabel(item.hour)}
                                                    </td>

                                                    <td>
                                                        {format(item.loadW)}
                                                    </td>

                                                    <td>
                                                        {format(item.solarGenerationW)}
                                                    </td>

                                                    <td>
                                                        {format(item.batteryChargePercent)}
                                                    </td>

                                                    <td>
                                                        <span className={
                                                            item.gridAvailable
                                                                ? "sm-text-green"
                                                                : "sm-text-red"
                                                        }>
                                                            {item.gridAvailable
                                                                ? "Доступна"
                                                                : "Відключена"}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        {format(
                                                            item.unservedEnergyKwh,
                                                            3
                                                        )}
                                                    </td>

                                                    <td>
                                                        {format(item.cost, 3)}
                                                    </td>

                                                    <td>
                                                        <span className={
                                                            item.overload ||
                                                            item.unservedEnergyKwh > 0
                                                                ? "sm-text-red"
                                                                : "sm-text-green"
                                                        }>
                                                            {item.overload
                                                                ? "Перевантаження"
                                                                : item.unservedEnergyKwh > 0
                                                                    ? "Дефіцит"
                                                                    : "Норма"}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>

                                    </table>
                                </div>

                            </section>

                            <section className="es-panel sm-panel">

                                <h2>Збереження результатів</h2>

                                <p className="sm-subtitle">
                                    Збережіть симуляцію
                                    для подальшого перегляду.
                                </p>

                                <div className="sm-save-row">

                                    <div className="cl-field">
                                        <label>Назва симуляції</label>

                                        <input
                                            type="text"
                                            value={name}
                                            disabled={busy || saved}
                                            onChange={event =>
                                                setName(event.target.value)
                                            }
                                        />
                                    </div>

                                    <button
                                        className="es-primary-button"
                                        disabled={
                                            busy ||
                                            saved ||
                                            !name.trim()
                                        }
                                        onClick={() =>
                                            void saveSimulation()
                                        }
                                    >
                                        {saved
                                            ? <CheckCircle2 size={19} />
                                            : saving
                                                ? <LoaderCircle
                                                    size={19}
                                                    className="hh-spinner"
                                                />
                                                : <Save size={19} />
                                        }

                                        {saved
                                            ? "Збережено"
                                            : saving
                                                ? "Збереження..."
                                                : "Зберегти симуляцію"}
                                    </button>

                                </div>

                            </section>

                        </>
                    )}

                    <div className="cl-note">
                        <AlertCircle size={18} />

                        <p>
                            Симуляція використовує погодинну
                            математичну модель. Сонячна генерація
                            є орієнтовною та не враховує фактичну
                            погоду. Інтервали відключень округлюються
                            до повних годин.
                        </p>
                    </div>

                </>
            )}

        </div>
    );
}
