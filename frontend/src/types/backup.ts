
export interface BackupSystemData {
    name: string;
    system_type: string;
}

export interface BatteryData {
    name: string;
    battery_type: string;
    capacity_wh: number;
    voltage_v: number;
    depth_of_discharge: number;
    state_of_health: number;
    initial_charge: number;
}

export interface InverterData {
    name: string;
    rated_power_w: number;
    peak_power_w: number;
    efficiency: number;
}

export interface Battery extends BatteryData {
    id: string;
    backup_system_id: string;
}

export interface Inverter extends InverterData {
    id: string;
    backup_system_id: string;
}

export interface BackupSystem extends BackupSystemData {
    id: string;
    household_id: string;
    created_at: string;
    batteries: Battery[];
    inverters: Inverter[];
}

export interface BackupSystemsResponse {
    status: string;
    systems: BackupSystem[];
}

export interface BackupSystemResponse {
    status: string;
    system: BackupSystem;
}

export interface EquipmentResponse<T> {
    status: string;
    item: T;
}

export const SYSTEM_TYPES: Record<string, string> = {
    ups: "Джерело безперебійного живлення",
    battery_inverter: "Акумулятор та інвертор",
    hybrid: "Гібридна система"
};

export const BATTERY_TYPES = [
    "LiFePO4",
    "Li-ion",
    "AGM",
    "GEL",
    "Other"
];
