
export interface EnergyDevice {
    name: string;
    powerW: number;
    startupPowerW: number;
    quantity: number;
    hoursPerDay: number;
}

export interface EnergyBattery {
    capacityWh: number;
    depthOfDischarge: number;
    stateOfHealth: number;
    initialCharge: number;
}

export interface EnergyInverter {
    ratedPowerW: number;
    peakPowerW: number;
    efficiency: number;
}

export interface EnergyTariff {
    dayRate: number;
    nightRate: number;
    nightShare: number;
}

export interface CalculationInput {
    devices: EnergyDevice[];
    battery: EnergyBattery;
    inverter: EnergyInverter;
    tariff?: EnergyTariff;
}

export interface CalculationResults {
    dailyEnergyKwh: number;
    monthlyEnergyKwh: number;
    totalPowerW: number;
    startupPowerW: number;
    usableCapacityWh: number;
    autonomyHours: number | null;
    ratedOverload: boolean;
    startupOverload: boolean;
    dailyCostUah: number | null;
    monthlyCostUah: number | null;
}

export interface CalculationResponse {
    status: string;
    results: CalculationResults;
}
