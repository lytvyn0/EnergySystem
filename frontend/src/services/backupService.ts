
import api from "./api";

import type {
    BackupSystemData,
    BackupSystemResponse,
    BackupSystemsResponse,
    Battery,
    BatteryData,
    Inverter,
    InverterData,
    EquipmentResponse
} from "../types/backup";

export const backupService = {

    getAll: async (householdId: string) => {
        const response = await api.get<BackupSystemsResponse>(
            `/backup/${householdId}`
        );

        return response.data.systems;
    },

    create: async (
        householdId: string,
        data: BackupSystemData
    ) => {
        const response = await api.post<BackupSystemResponse>(
            `/backup/${householdId}`,
            data
        );

        return response.data.system;
    },

    update: async (
        systemId: string,
        data: BackupSystemData
    ) => {
        const response = await api.put<BackupSystemResponse>(
            `/backup/systems/${systemId}`,
            data
        );

        return response.data.system;
    },

    remove: async (systemId: string) => {
        await api.delete(
            `/backup/systems/${systemId}`
        );
    },

    createBattery: async (
        systemId: string,
        data: BatteryData
    ) => {
        const response = await api.post<EquipmentResponse<Battery>>(
            `/backup/systems/${systemId}/batteries`,
            data
        );

        return response.data.item;
    },

    updateBattery: async (
        systemId: string,
        batteryId: string,
        data: BatteryData
    ) => {
        const response = await api.put<EquipmentResponse<Battery>>(
            `/backup/systems/${systemId}/batteries/${batteryId}`,
            data
        );

        return response.data.item;
    },

    removeBattery: async (
        systemId: string,
        batteryId: string
    ) => {
        await api.delete(
            `/backup/systems/${systemId}/batteries/${batteryId}`
        );
    },

    createInverter: async (
        systemId: string,
        data: InverterData
    ) => {
        const response = await api.post<EquipmentResponse<Inverter>>(
            `/backup/systems/${systemId}/inverters`,
            data
        );

        return response.data.item;
    },

    updateInverter: async (
        systemId: string,
        inverterId: string,
        data: InverterData
    ) => {
        const response = await api.put<EquipmentResponse<Inverter>>(
            `/backup/systems/${systemId}/inverters/${inverterId}`,
            data
        );

        return response.data.item;
    },

    removeInverter: async (
        systemId: string,
        inverterId: string
    ) => {
        await api.delete(
            `/backup/systems/${systemId}/inverters/${inverterId}`
        );
    }
};
