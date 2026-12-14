
import api from "./api";

import type {
    TariffData,
    TariffResponse,
    TariffsResponse
} from "../types/tariff";

export const tariffService = {

    getAll: async (householdId: string) => {
        const response = await api.get<TariffsResponse>(
            `/tariffs/${householdId}`
        );

        return response.data.tariffs;
    },

    create: async (
        householdId: string,
        data: TariffData
    ) => {
        const response = await api.post<TariffResponse>(
            `/tariffs/${householdId}`,
            data
        );

        return response.data.tariff;
    },

    update: async (
        householdId: string,
        id: string,
        data: TariffData
    ) => {
        const response = await api.put<TariffResponse>(
            `/tariffs/${householdId}/${id}`,
            data
        );

        return response.data.tariff;
    },

    remove: async (
        householdId: string,
        id: string
    ) => {
        await api.delete(
            `/tariffs/${householdId}/${id}`
        );
    }
};
