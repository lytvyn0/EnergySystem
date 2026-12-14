
import api from "./api";

import type {
    OutageData,
    OutageResponse,
    OutagesResponse
} from "../types/outage";

export const outageService = {

    getAll: async (householdId: string) => {
        const response = await api.get<OutagesResponse>(
            `/outages/${householdId}`
        );

        return response.data.outages;
    },

    create: async (
        householdId: string,
        data: OutageData
    ) => {
        const response = await api.post<OutageResponse>(
            `/outages/${householdId}`,
            data
        );

        return response.data.outage;
    },

    update: async (
        householdId: string,
        id: string,
        data: OutageData
    ) => {
        const response = await api.put<OutageResponse>(
            `/outages/${householdId}/${id}`,
            data
        );

        return response.data.outage;
    },

    remove: async (
        householdId: string,
        id: string
    ) => {
        await api.delete(
            `/outages/${householdId}/${id}`
        );
    }
};
