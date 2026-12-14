
import api from "./api";

import type {
    SolarPanelData,
    SolarPanelResponse,
    SolarPanelsResponse
} from "../types/solar";

export const solarService = {

    getAll: async (systemId: string) => {
        const response = await api.get<SolarPanelsResponse>(
            `/solar/${systemId}`
        );

        return response.data.panels;
    },

    create: async (
        systemId: string,
        data: SolarPanelData
    ) => {
        const response = await api.post<SolarPanelResponse>(
            `/solar/${systemId}`,
            data
        );

        return response.data.panel;
    },

    update: async (
        systemId: string,
        id: string,
        data: SolarPanelData
    ) => {
        const response = await api.put<SolarPanelResponse>(
            `/solar/${systemId}/${id}`,
            data
        );

        return response.data.panel;
    },

    remove: async (
        systemId: string,
        id: string
    ) => {
        await api.delete(`/solar/${systemId}/${id}`);
    }
};
