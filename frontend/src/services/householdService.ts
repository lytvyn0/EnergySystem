
import api from "./api";

import type {
    HouseholdData,
    HouseholdsResponse,
    HouseholdResponse,
    DeleteHouseholdResponse
} from "../types/household";

export const householdService = {
    getAll: async () => {
        const response =
            await api.get<HouseholdsResponse>(
                "/households"
            );

        return response.data.households;
    },

    create: async (data: HouseholdData) => {
        const response =
            await api.post<HouseholdResponse>(
                "/households",
                data
            );

        return response.data.household;
    },

    update: async (
        id: string,
        data: HouseholdData
    ) => {
        const response =
            await api.put<HouseholdResponse>(
                `/households/${id}`,
                data
            );

        return response.data.household;
    },

    remove: async (id: string) => {
        const response =
            await api.delete<DeleteHouseholdResponse>(
                `/households/${id}`
            );

        return response.data;
    }
};
