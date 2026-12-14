
export interface OutageData {
    start_at: string;
    end_at: string;
    description: string | null;
}

export interface Outage extends OutageData {
    id: string;
    household_id: string;
}

export interface OutagesResponse {
    status: string;
    outages: Outage[];
}

export interface OutageResponse {
    status: string;
    outage: Outage;
}
