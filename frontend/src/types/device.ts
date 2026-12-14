
export interface DeviceData {
    name: string;
    category: string;
    power_w: number;
    startup_power_w: number;
    quantity: number;
    hours_per_day: number;
    priority: number;
    is_active: boolean;
}

export interface Device extends DeviceData {
    id: string;
    household_id: string;
}

export interface DevicesResponse {
    status: string;
    devices: Device[];
}

export interface DeviceResponse {
    status: string;
    device: Device;
}

export const DEVICE_CATEGORIES = [
    "Кухонна техніка",
    "Комп'ютерна техніка",
    "Освітлення",
    "Кліматична техніка",
    "Побутова техніка",
    "Телевізори та аудіо",
    "Опалення",
    "Водопостачання",
    "Інше"
];

export const DEVICE_PRIORITIES: Record<number, string> = {
    1: "Високий",
    2: "Середній",
    3: "Низький"
};
