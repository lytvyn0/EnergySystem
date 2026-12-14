
export interface SolarPanelData {
    name: string;
    power_w: number;
    quantity: number;
    efficiency: number;
}

export interface SolarPanel extends SolarPanelData {
    id: string;
    backup_system_id: string;
}

export interface SolarPanelsResponse {
    status: string;
    panels: SolarPanel[];
}

export interface SolarPanelResponse {
    status: string;
    panel: SolarPanel;
}
