
import api from "./api";

import type {
    CalculationInput,
    CalculationResponse
} from "../types/energy";

export const energyService = {

    calculate: async (data: CalculationInput) => {
        const response =
            await api.post<CalculationResponse>(
                "/energy/calculate",
                data
            );

        return response.data.results;
    }

};
