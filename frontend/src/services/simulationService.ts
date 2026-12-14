
import api from "./api";

import type {
    SimulationInput,
    SaveSimulationInput,
    SimulationResponse,
    SimulationHistoryResponse,
    SimulationDetailsResponse
} from "../types/simulation";

export const simulationService = {

    simulate: async (data: SimulationInput) => {
        const response =
            await api.post<SimulationResponse>(
                "/energy/simulate",
                data
            );

        return response.data;
    },

    save: async (data: SaveSimulationInput) => {
        const response =
            await api.post<SimulationResponse>(
                "/simulations",
                data
            );

        return response.data;
    },

    getAll: async () => {
        const response =
            await api.get<SimulationHistoryResponse>(
                "/simulations"
            );

        return response.data.simulations;
    },

    getById: async (id: string) => {
        const response =
            await api.get<SimulationDetailsResponse>(
                `/simulations/${id}`
            );

        return response.data;
    },

    remove: async (id: string) => {
        await api.delete(`/simulations/${id}`);
    }

};
