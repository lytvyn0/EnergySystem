import {
    Battery,
    Inverter
} from "./energyCalculator";

// Електроприлад із графіком роботи
export interface ScheduledDevice {
    name: string;
    powerW: number;
    startupPowerW: number;
    quantity: number;
    startHour: number;
    endHour: number;
}

// Графік відключення електроенергії
export interface Outage {
    startHour: number;
    endHour: number;
}

// Характеристики сонячних панелей
export interface SolarPanel {
    powerW: number;
    quantity: number;
    efficiency: number;
}

// Тарифи електроенергії
export interface Tariff {
    dayRate: number;
    nightRate: number;
    nightStart: number;
    nightEnd: number;
}

// Вхідні параметри симуляції
export interface SimulationInput {
    devices: ScheduledDevice[];
    battery: Battery;
    inverter: Inverter;
    solarPanels: SolarPanel[];
    outages: Outage[];
    tariff: Tariff;
}

// Погодинний результат
export interface HourlyResult {
    hour: number;
    loadW: number;
    energyKwh: number;
    solarGenerationW: number;
    batteryChargePercent: number;
    gridAvailable: boolean;
    gridEnergyKwh: number;
    unservedEnergyKwh: number;
    overload: boolean;
    cost: number;
}

// Перевірка часового інтервалу
function isInPeriod(
    hour: number,
    start: number,
    end: number
): boolean {
    if (start < end) {
        return hour >= start && hour < end;
    }

    if (start > end) {
        return hour >= start || hour < end;
    }

    return false;
}

// Модель генерації сонячної енергії
function calculateSolarGeneration(
    hour: number,
    panels: SolarPanel[]
): number {
    if (hour < 6 || hour >= 18) {
        return 0;
    }

    const sunlight = Math.sin(
        Math.PI * (hour + 0.5 - 6) / 12
    );

    return panels.reduce((total, panel) => {
        return total +
            panel.powerW *
            panel.quantity *
            panel.efficiency *
            sunlight;
    }, 0);
}

// Округлення результатів
function round(value: number): number {
    return Number(value.toFixed(3));
}

// Основний алгоритм симуляції
export function simulateEnergySystem(
    input: SimulationInput
) {
    const {
        devices,
        battery,
        inverter,
        solarPanels,
        outages,
        tariff
    } = input;

    const results: HourlyResult[] = [];

    // Ємність з урахуванням деградації
    const actualCapacity =
        battery.capacityWh *
        battery.stateOfHealth;

    // Мінімально допустимий заряд
    const minimumCharge =
        actualCapacity *
        (1 - battery.depthOfDischarge);

    let batteryEnergy =
        actualCapacity *
        battery.initialCharge;

    let totalEnergyKwh = 0;
    let totalGridEnergyKwh = 0;
    let totalSolarEnergyKwh = 0;
    let totalUnservedEnergyKwh = 0;
    let totalCost = 0;
    let peakLoadW = 0;
    let outageHours = 0;
    let coveredOutageHours = 0;
    let overloadHours = 0;

    // Симуляція протягом 24 годин
    for (let hour = 0; hour < 24; hour++) {

        // Визначення активних приладів
        const activeDevices = devices.filter(device =>
            isInPeriod(
                hour,
                device.startHour,
                device.endHour
            )
        );

        // Поточне навантаження
        const loadW = activeDevices.reduce(
            (total, device) =>
                total + device.powerW * device.quantity,
            0
        );

        // Пускове навантаження
        const startupPowerW = activeDevices.reduce(
            (total, device) => {
                const previousHour = (hour + 23) % 24;

                const wasActive = isInPeriod(
                    previousHour,
                    device.startHour,
                    device.endHour
                );

                const power = wasActive
                    ? device.powerW
                    : Math.max(
                        device.powerW,
                        device.startupPowerW
                    );

                return total + power * device.quantity;
            },
            0
        );

        // Перевірка доступності електромережі
        const gridAvailable = !outages.some(outage =>
            isInPeriod(
                hour,
                outage.startHour,
                outage.endHour
            )
        );

        // Перевірка перевантаження інвертора
        const overload = !gridAvailable && (
            loadW > inverter.ratedPowerW ||
            startupPowerW > inverter.peakPowerW
        );

        // Генерація сонячних панелей
        const solarGenerationW =
            calculateSolarGeneration(hour, solarPanels);

        const solarEnergyWh = solarGenerationW;

        let gridEnergyWh = 0;
        let unservedEnergyWh = 0;

        if (gridAvailable) {

            // Сонячна енергія покриває споживання
            gridEnergyWh = Math.max(
                0,
                loadW - solarEnergyWh
            );

            // Надлишок заряджає акумулятор
            const surplus = Math.max(
                0,
                solarEnergyWh - loadW
            );

            batteryEnergy = Math.min(
                actualCapacity,
                batteryEnergy +
                surplus * inverter.efficiency
            );

        } else {

            outageHours++;

            if (overload) {

                // Захисне відключення інвертора
                overloadHours++;
                unservedEnergyWh = loadW;

            } else {

                // Використання сонячної енергії
                const remainingLoad = Math.max(
                    0,
                    loadW - solarEnergyWh
                );

                // Необхідна енергія акумулятора
                const requiredBatteryEnergy =
                    remainingLoad / inverter.efficiency;

                const availableBatteryEnergy =
                    Math.max(
                        0,
                        batteryEnergy - minimumCharge
                    );

                const usedBatteryEnergy = Math.min(
                    requiredBatteryEnergy,
                    availableBatteryEnergy
                );

                batteryEnergy -= usedBatteryEnergy;

                // Непокрите споживання
                unservedEnergyWh = Math.max(
                    0,
                    remainingLoad -
                    usedBatteryEnergy * inverter.efficiency
                );

                // Заряджання від надлишку генерації
                const surplus = Math.max(
                    0,
                    solarEnergyWh - loadW
                );

                batteryEnergy = Math.min(
                    actualCapacity,
                    batteryEnergy +
                    surplus * inverter.efficiency
                );

                if (unservedEnergyWh < 0.000001) {
                    coveredOutageHours++;
                }
            }
        }

        // Визначення тарифної зони
        const isNight = isInPeriod(
            hour,
            tariff.nightStart,
            tariff.nightEnd
        );

        const rate = isNight
            ? tariff.nightRate
            : tariff.dayRate;

        const cost = gridEnergyWh / 1000 * rate;

        const batteryChargePercent =
            actualCapacity > 0
                ? batteryEnergy / actualCapacity * 100
                : 0;

        // Накопичення підсумкових результатів
        totalEnergyKwh += loadW / 1000;
        totalGridEnergyKwh += gridEnergyWh / 1000;
        totalSolarEnergyKwh += solarEnergyWh / 1000;
        totalUnservedEnergyKwh += unservedEnergyWh / 1000;
        totalCost += cost;

        peakLoadW = Math.max(
            peakLoadW,
            loadW
        );

        // Збереження погодинного результату
        results.push({
            hour,
            loadW: round(loadW),
            energyKwh: round(loadW / 1000),
            solarGenerationW: round(solarGenerationW),
            batteryChargePercent: round(batteryChargePercent),
            gridAvailable,
            gridEnergyKwh: round(gridEnergyWh / 1000),
            unservedEnergyKwh: round(unservedEnergyWh / 1000),
            overload,
            cost: round(cost)
        });
    }

    // Формування підсумкового результату
    return {
        summary: {
            durationHours: 24,
            totalEnergyKwh: round(totalEnergyKwh),
            totalGridEnergyKwh: round(totalGridEnergyKwh),
            totalSolarEnergyKwh: round(totalSolarEnergyKwh),
            totalUnservedEnergyKwh: round(totalUnservedEnergyKwh),
            totalCostUah: round(totalCost),
            peakLoadW: round(peakLoadW),
            outageHours,
            coveredOutageHours,
            overloadHours,
            hasOverload: overloadHours > 0,
            finalBatteryChargePercent: actualCapacity > 0
                ? round(batteryEnergy / actualCapacity * 100)
                : 0
        },
        hourlyResults: results
    };
}