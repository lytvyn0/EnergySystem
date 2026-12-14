
export interface TariffData {
    name: string;
    day_rate: number;
    night_rate: number;
    night_start: string;
    night_end: string;
}

export interface Tariff extends TariffData {
    id: string;
    household_id: string;
    currency: string;
}

export interface TariffsResponse {
    status: string;
    tariffs: Tariff[];
}

export interface TariffResponse {
    status: string;
    tariff: Tariff;
}
