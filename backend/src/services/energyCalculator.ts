// Характеристики електроприладу
export interface Device {
    name: string;
    powerW: number;
    startupPowerW: number;
    quantity: number;
    hoursPerDay: number;
}

// Характеристики акумулятора
export interface Battery {
    capacityWh: number;
    depthOfDischarge: number;
    stateOfHealth: number;
    initialCharge: number;
}

// Характеристики інвертора
export interface Inverter {
    ratedPowerW: number;
    peakPowerW: number;
    efficiency: number;
}

// Розрахунок добового енергоспоживання
export function calculateDailyEnergy(
    devices: Device[]
): number {
    return devices.reduce((total, device) => {
        return total +
            device.powerW *
            device.quantity *
            device.hoursPerDay / 1000;
    }, 0);
}

// Розрахунок сумарної потужності
export function calculateTotalPower(
    devices: Device[]
): number {
    return devices.reduce((total, device) => {
        return total +
            device.powerW * device.quantity;
    }, 0);
}

// Максимальне одночасне пускове навантаження
export function calculateStartupPower(
    devices: Device[]
): number {
    return devices.reduce((total, device) => {
        return total +
            Math.max(
                device.powerW,
                device.startupPowerW
            ) * device.quantity;
    }, 0);
}

// Розрахунок доступної енергії акумулятора
export function calculateUsableCapacity(
    battery: Battery
): number {
    const minimumCharge =
        1 - battery.depthOfDischarge;

    const availableCharge = Math.max(
        0,
        battery.initialCharge - minimumCharge
    );

    return battery.capacityWh *
        battery.stateOfHealth *
        availableCharge;
}

// Розрахунок часу автономної роботи
export function calculateAutonomy(
    battery: Battery,
    inverter: Inverter,
    loadW: number
): number | null {
    if (loadW <= 0) {
        return null;
    }

    const usableCapacity =
        calculateUsableCapacity(battery);

    return (
        usableCapacity * inverter.efficiency
    ) / loadW;
}

// Перевірка перевантаження інвертора
export function checkOverload(
    devices: Device[],
    inverter: Inverter
) {
    const totalPower =
        calculateTotalPower(devices);

    const startupPower =
        calculateStartupPower(devices);

    return {
        totalPowerW: totalPower,
        startupPowerW: startupPower,

        ratedOverload:
            totalPower > inverter.ratedPowerW,

        startupOverload:
            startupPower > inverter.peakPowerW
    };
}

// Розрахунок вартості електроенергії
export function calculateEnergyCost(
    dayEnergyKwh: number,
    nightEnergyKwh: number,
    dayRate: number,
    nightRate: number
): number {
    return (
        dayEnergyKwh * dayRate +
        nightEnergyKwh * nightRate
    );
}