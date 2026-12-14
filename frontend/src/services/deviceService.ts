
import api from "./api";

import type {
    DeviceData,
    DevicesResponse,
    DeviceResponse
} from "../types/device";

export const deviceService = {
    getAll: async (householdId: string) => {
        const response = await api.get<DevicesResponse>(
            `/devices/${householdId}`
        );

        return response.data.devices;
    },

    create: async (
        householdId: string,
        data: DeviceData
    ) => {
        const response = await api.post<DeviceResponse>(
            `/devices/${householdId}`,
            data
        );

        return response.data.device;
    },

    update: async (
        householdId: string,
        id: string,
        data: DeviceData
    ) => {
        const response = await api.put<DeviceResponse>(
            `/devices/${householdId}/${id}`,
            data
        );

        return response.data.device;
    },

    remove: async (
        householdId: string,
        id: string
    ) => {
        await api.delete(
            `/devices/${householdId}/${id}`
        );
    }
};
