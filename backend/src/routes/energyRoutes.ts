import { simulateEnergySystem } from "../services/energySimulator";
import { Router } from "express";

import {
    calculateDailyEnergy,
    calculateTotalPower,
    calculateStartupPower,
    calculateUsableCapacity,
    calculateAutonomy,
    checkOverload,
    calculateEnergyCost
} from "../services/energyCalculator";

const router = Router();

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

// Розрахунок енергоспоживання
router.post("/calculate", (req, res) => {
    try {
        const {
            devices,
            battery,
            inverter,
            tariff
        } = req.body ?? {};

        // Перевірка вхідних даних
        if (
            !Array.isArray(devices) ||
            devices.length === 0 ||
            !battery ||
            !inverter
        ) {
            return res.status(400).json({
                status: "error",
                message: "Required parameters are missing"
            });
        }

        const validDevices = devices.every(device =>
            device &&
            typeof device.name === "string" &&
            validNumber(device.powerW, 0.01) &&
            validNumber(device.startupPowerW, 0) &&
            Number.isInteger(device.quantity) &&
            device.quantity > 0 &&
            validNumber(device.hoursPerDay, 0, 24)
        );

        if (
            !validDevices ||
            !validNumber(battery.capacityWh, 0.01) ||
            !validNumber(battery.depthOfDischarge, 0.01, 1) ||
            !validNumber(battery.stateOfHealth, 0, 1) ||
            !validNumber(battery.initialCharge, 0, 1) ||
            !validNumber(inverter.ratedPowerW, 0.01) ||
            !validNumber(
                inverter.peakPowerW,
                inverter.ratedPowerW
            ) ||
            !validNumber(inverter.efficiency, 0.01, 1)
        ) {
            return res.status(400).json({
                status: "error",
                message: "Invalid equipment parameters"
            });
        }

        const dailyEnergy =
            calculateDailyEnergy(devices);

        const totalPower =
            calculateTotalPower(devices);

        const startupPower =
            calculateStartupPower(devices);

        const usableCapacity =
            calculateUsableCapacity(battery);

        const autonomy =
            calculateAutonomy(
                battery,
                inverter,
                totalPower
            );

        const overload =
            checkOverload(devices, inverter);

        let dailyCost: number | null = null;

        if (tariff) {
            if (
                !validNumber(tariff.dayRate, 0) ||
                !validNumber(tariff.nightRate, 0) ||
                !validNumber(tariff.nightShare, 0, 1)
            ) {
                return res.status(400).json({
                    status: "error",
                    message: "Invalid tariff parameters"
                });
            }

            const nightEnergy =
                dailyEnergy * tariff.nightShare;

            const dayEnergy =
                dailyEnergy - nightEnergy;

            dailyCost = calculateEnergyCost(
                dayEnergy,
                nightEnergy,
                tariff.dayRate,
                tariff.nightRate
            );
        }

        res.json({
            status: "success",
            results: {
                dailyEnergyKwh:
                    Number(dailyEnergy.toFixed(3)),

                monthlyEnergyKwh:
                    Number((dailyEnergy * 30).toFixed(2)),

                totalPowerW: totalPower,

                startupPowerW: startupPower,

                usableCapacityWh:
                    Number(usableCapacity.toFixed(2)),

                autonomyHours:
                    autonomy === null ||
                    overload.ratedOverload ||
                    overload.startupOverload
                        ? null
                        : Number(autonomy.toFixed(2)),

                ratedOverload:
                    overload.ratedOverload,

                startupOverload:
                    overload.startupOverload,

                dailyCostUah:
                    dailyCost === null
                        ? null
                        : Number(dailyCost.toFixed(2)),

                monthlyCostUah:
                    dailyCost === null
                        ? null
                        : Number((dailyCost * 30).toFixed(2))
            }
        });

    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Calculation failed"
        });
    }
});

// Погодинна симуляція енергосистеми
router.post("/simulate", (req, res) => {
    try {
        const input = req.body ?? {};

        const {
            devices,
            battery,
            inverter,
            solarPanels,
            outages,
            tariff
        } = input;

        if (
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

        const validPeriod = (start: unknown, end: unknown) =>
            validNumber(start, 0, 23) &&
            validNumber(end, 0, 24) &&
            Number.isInteger(start) &&
            Number.isInteger(end) &&
            start !== end;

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

        const result = simulateEnergySystem(input);

        res.json({
            status: "success",
            ...result
        });

    } catch (error) {
        console.error("Simulation error:", error);

        res.status(500).json({
            status: "error",
            message: "Simulation failed"
        });
    }
});

export { router as energyRoutes };