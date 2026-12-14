import { Router } from "express";

import {
    authMiddleware,
    AuthRequest
} from "../middleware/authMiddleware";

import {
    simulateEnergySystem
} from "../services/energySimulator";

const router = Router();

// Захист усіх маршрутів
router.use(authMiddleware);

function validNumber(
    value: unknown,
    min: number,
    max = Infinity
): value is number {
    return typeof value === "number" &&
        Number.isFinite(value) &&
        value >= min &&
        value <= max;
}

function validPeriod(start: unknown, end: unknown) {
    return validNumber(start, 0, 23) &&
        validNumber(end, 0, 24) &&
        Number.isInteger(start) &&
        Number.isInteger(end) &&
        start !== end;
}

// Виконання та збереження симуляції
router.post("/", async (req: AuthRequest, res) => {
    try {
        const {
            householdId,
            name,
            devices,
            battery,
            inverter,
            solarPanels,
            outages,
            tariff
        } = req.body ?? {};

        if (
            typeof householdId !== "string" ||
            typeof name !== "string" ||
            !name.trim() ||
            !Array.isArray(devices) ||
            !battery ||
            !inverter ||
            !Array.isArray(solarPanels) ||
            !Array.isArray(outages) ||
            !tariff
        ) {
            return res.status(400).json({
                status: "error",
                message: "Missing simulation parameters"
            });
        }

        const validDevices = devices.every(device =>
            device &&
            typeof device.name === "string" &&
            validNumber(device.powerW, 0.01) &&
            validNumber(device.startupPowerW, 0) &&
            Number.isInteger(device.quantity) &&
            device.quantity > 0 &&
            validPeriod(device.startHour, device.endHour)
        );

        const validPanels = solarPanels.every(panel =>
            panel &&
            validNumber(panel.powerW, 0.01) &&
            Number.isInteger(panel.quantity) &&
            panel.quantity > 0 &&
            validNumber(panel.efficiency, 0.01, 1)
        );

        const validOutages = outages.every(outage =>
            outage &&
            validPeriod(outage.startHour, outage.endHour)
        );

        if (
            !validDevices ||
            !validPanels ||
            !validOutages ||
            !validNumber(battery.capacityWh, 0.01) ||
            !validNumber(battery.depthOfDischarge, 0.01, 1) ||
            !validNumber(battery.stateOfHealth, 0, 1) ||
            !validNumber(battery.initialCharge, 0, 1) ||
            !validNumber(inverter.ratedPowerW, 0.01) ||
            !validNumber(
                inverter.peakPowerW,
                inverter.ratedPowerW
            ) ||
            !validNumber(inverter.efficiency, 0.01, 1) ||
            !validNumber(tariff.dayRate, 0) ||
            !validNumber(tariff.nightRate, 0) ||
            !validPeriod(tariff.nightStart, tariff.nightEnd)
        ) {
            return res.status(400).json({
                status: "error",
                message: "Invalid simulation parameters"
            });
        }

        const db = req.userSupabase!;

        // Перевірка власника домогосподарства
        const { data: household, error: householdError } =
            await db
                .from("households")
                .select("id")
                .eq("id", householdId)
                .eq("user_id", req.userId!)
                .maybeSingle();

        if (householdError) {
            return res.status(400).json({
                status: "error",
                message: householdError.message
            });
        }

        if (!household) {
            return res.status(404).json({
                status: "error",
                message: "Household not found"
            });
        }

        // Вхідні параметри симуляції
        const input = {
            devices,
            battery,
            inverter,
            solarPanels,
            outages,
            tariff
        };

        // Виконання математичного моделювання
        const result = simulateEnergySystem(input);
        const summary = result.summary;

        // Формування загального запису
        const simulationData = {
            household_id: householdId,
            name: name.trim(),
            duration_hours: summary.durationHours,
            total_energy_kwh: summary.totalEnergyKwh,
            total_cost: summary.totalCostUah,
            peak_load_w: summary.peakLoadW,
            has_overload: summary.hasOverload,
            input_snapshot: input
        };

        // Формування погодинних записів
        const hourlyData = result.hourlyResults.map(hour => ({
            hour_index: hour.hour,
            load_w: hour.loadW,
            energy_kwh: hour.energyKwh,
            battery_charge_percent:
                hour.batteryChargePercent,
            solar_generation_w:
                hour.solarGenerationW,
            grid_available: hour.gridAvailable,
            overload: hour.overload,
            cost: hour.cost
        }));

        // Атомарне збереження у дві таблиці
        const { data: simulationId, error: saveError } =
            await db.rpc("save_energy_simulation", {
                p_simulation: simulationData,
                p_results: hourlyData
            });

        if (saveError) {
            return res.status(400).json({
                status: "error",
                message: saveError.message
            });
        }

        res.status(201).json({
            status: "success",
            message: "Simulation saved successfully",
            simulationId,
            summary: result.summary,
            hourlyResults: result.hourlyResults
        });

    } catch (error) {
        console.error("Simulation save error:", error);

        res.status(500).json({
            status: "error",
            message: "Failed to save simulation"
        });
    }
});

// Отримання історії симуляцій
router.get("/", async (req: AuthRequest, res) => {
    try {
        const { data, error } =
            await req.userSupabase!
                .from("simulations")
                .select("*")
                .order("created_at", {
                    ascending: false
                });

        if (error) {
            return res.status(400).json({
                status: "error",
                message: error.message
            });
        }

        res.json({
            status: "success",
            simulations: data
        });

    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to get simulations"
        });
    }
});

// Отримання детальних результатів
router.get("/:id", async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const db = req.userSupabase!;

        const { data: simulation, error } =
            await db
                .from("simulations")
                .select("*")
                .eq("id", id)
                .maybeSingle();

        if (error) {
            return res.status(400).json({
                status: "error",
                message: error.message
            });
        }

        if (!simulation) {
            return res.status(404).json({
                status: "error",
                message: "Simulation not found"
            });
        }

        const { data: results, error: resultsError } =
            await db
                .from("simulation_results")
                .select("*")
                .eq("simulation_id", id)
                .order("hour_index", {
                    ascending: true
                });

        if (resultsError) {
            return res.status(400).json({
                status: "error",
                message: resultsError.message
            });
        }

        res.json({
            status: "success",
            simulation,
            hourlyResults: results
        });

    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to get simulation"
        });
    }
});

// Видалення симуляції
router.delete("/:id", async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        const { data, error } =
            await req.userSupabase!
                .from("simulations")
                .delete()
                .eq("id", id)
                .select("id")
                .maybeSingle();

        if (error) {
            return res.status(400).json({
                status: "error",
                message: error.message
            });
        }

        if (!data) {
            return res.status(404).json({
                status: "error",
                message: "Simulation not found"
            });
        }

        res.json({
            status: "success",
            message: "Simulation deleted"
        });

    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to delete simulation"
        });
    }
});

export { router as simulationRoutes };