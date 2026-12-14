
import type {
    EnergyBattery,
    EnergyInverter
} from "./energy";

export interface ScheduledDevice {
    name: string;
    powerW: number;
    startupPowerW: number;
    quantity: number;
    startHour: number;
    endHour: number;
}

export interface SimulationSolarPanel {
    powerW: number;
    quantity: number;
    efficiency: number;
}

export interface SimulationOutage {
    startHour: number;
    endHour: number;
}

export interface SimulationTariff {
    dayRate: number;
    nightRate: number;
    nightStart: number;
    nightEnd: number;
}

export interface SimulationInput {
    devices: ScheduledDevice[];
    battery: EnergyBattery;
    inverter: EnergyInverter;
    solarPanels: SimulationSolarPanel[];
    outages: SimulationOutage[];
    tariff: SimulationTariff;
}

export interface SaveSimulationInput
    extends SimulationInput {
    householdId: string;
    name: string;
}

export interface SimulationSummary {
    durationHours: number;
    totalEnergyKwh: number;
    totalGridEnergyKwh: number;
    totalSolarEnergyKwh: number;
    totalUnservedEnergyKwh: number;
    totalCostUah: number;
    peakLoadW: number;
    outageHours: number;
    coveredOutageHours: number;
    overloadHours: number;
    hasOverload: boolean;
    finalBatteryChargePercent: number;
}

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

export interface SimulationResponse {
    status: string;
    simulationId?: string;
    summary: SimulationSummary;
    hourlyResults: HourlyResult[];
}

export interface SavedSimulation {
    id: string;
    household_id: string;
    name: string;
    duration_hours: number;
    total_energy_kwh: number;
    total_cost: number;
    peak_load_w: number;
    has_overload: boolean;
    created_at: string;
    input_snapshot: SimulationInput;
}

export interface SavedHourlyResult {
    hour_index: number;
    load_w: number;
    energy_kwh: number;
    battery_charge_percent: number;
    solar_generation_w: number;
    grid_available: boolean;
    overload: boolean;
    cost: number;
}

export interface SimulationHistoryResponse {
    status: string;
    simulations: SavedSimulation[];
}

export interface SimulationDetailsResponse {
    status: string;
    simulation: SavedSimulation;
    hourlyResults: SavedHourlyResult[];
}
