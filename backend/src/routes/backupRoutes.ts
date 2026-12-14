
import { Router } from "express";

import {
    authMiddleware,
    AuthRequest
} from "../middleware/authMiddleware";

const router = Router();

router.use(authMiddleware);

async function ownsHousehold(
    req: AuthRequest,
    householdId: string
) {
    const { data, error } = await req.userSupabase!
        .from("households")
        .select("id")
        .eq("id", householdId)
        .eq("user_id", req.userId!)
        .maybeSingle();

    return !error && !!data;
}

async function ownsSystem(
    req: AuthRequest,
    systemId: string
) {
    const { data, error } = await req.userSupabase!
        .from("backup_systems")
        .select("household_id")
        .eq("id", systemId)
        .maybeSingle();

    if (error || !data) return false;

    return ownsHousehold(req, data.household_id);
}

function validNumber(
    value: unknown,
    min: number,
    max: number
): value is number {
    return (
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= min &&
        value <= max
    );
}

function validName(value: unknown): value is string {
    return (
        typeof value === "string" &&
        value.trim().length >= 2 &&
        value.trim().length <= 100
    );
}

function validateSystem(body: any) {
    const { name, system_type } = body ?? {};

    if (
        !validName(name) ||
        !["ups", "battery_inverter", "hybrid"]
            .includes(system_type)
    ) {
        return null;
    }

    return {
        name: name.trim(),
        system_type
    };
}

function validateBattery(body: any) {
    const {
        name,
        battery_type,
        capacity_wh,
        voltage_v,
        depth_of_discharge,
        state_of_health,
        initial_charge
    } = body ?? {};

    if (
        !validName(name) ||
        !["LiFePO4", "Li-ion", "AGM", "GEL", "Other"]
            .includes(battery_type) ||
        !validNumber(capacity_wh, 1, 10000000) ||
        !validNumber(voltage_v, 1, 1000) ||
        !validNumber(depth_of_discharge, 0.01, 1) ||
        !validNumber(state_of_health, 0, 1) ||
        !validNumber(initial_charge, 0, 1)
    ) {
        return null;
    }

    return {
        name: name.trim(),
        battery_type,
        capacity_wh,
        voltage_v,
        depth_of_discharge,
        state_of_health,
        initial_charge
    };
}

function validateInverter(body: any) {
    const {
        name,
        rated_power_w,
        peak_power_w,
        efficiency
    } = body ?? {};

    if (
        !validName(name) ||
        !validNumber(rated_power_w, 1, 1000000) ||
        !validNumber(peak_power_w, rated_power_w, 5000000) ||
        !validNumber(efficiency, 0.01, 1)
    ) {
        return null;
    }

    return {
        name: name.trim(),
        rated_power_w,
        peak_power_w,
        efficiency
    };
}

// Отримання систем резервного живлення
router.get("/:householdId", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("backup_systems")
        .select("*, batteries(*), inverters(*)")
        .eq("household_id", householdId)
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
        systems: data
    });
});

// Створення системи
router.post("/:householdId", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);
    const system = validateSystem(req.body);

    if (!system) {
        return res.status(400).json({
            status: "error",
            message: "Некоректні параметри системи."
        });
    }

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("backup_systems")
        .insert({
            household_id: householdId,
            ...system
        })
        .select("*, batteries(*), inverters(*)")
        .single();

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.message
        });
    }

    res.status(201).json({
        status: "success",
        system: data
    });
});

// Редагування системи
router.put("/systems/:systemId", async (req: AuthRequest, res) => {
    const systemId = String(req.params.systemId);
    const system = validateSystem(req.body);

    if (!system) {
        return res.status(400).json({
            status: "error",
            message: "Некоректні параметри системи."
        });
    }

    if (!(await ownsSystem(req, systemId))) {
        return res.status(404).json({
            status: "error",
            message: "Систему не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("backup_systems")
        .update(system)
        .eq("id", systemId)
        .select("*, batteries(*), inverters(*)")
        .single();

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.message
        });
    }

    res.json({
        status: "success",
        system: data
    });
});

// Видалення системи
router.delete("/systems/:systemId", async (req: AuthRequest, res) => {
    const systemId = String(req.params.systemId);

    if (!(await ownsSystem(req, systemId))) {
        return res.status(404).json({
            status: "error",
            message: "Систему не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("backup_systems")
        .delete()
        .eq("id", systemId)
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
            message: "Систему не знайдено."
        });
    }

    res.json({
        status: "success",
        message: "Систему видалено."
    });
});

// Маршрути акумуляторів та інверторів
for (const equipment of [
    {
        table: "batteries",
        validate: validateBattery
    },
    {
        table: "inverters",
        validate: validateInverter
    }
] as const) {

    // Додавання обладнання
    router.post(
        `/systems/:systemId/${equipment.table}`,
        async (req: AuthRequest, res) => {
            const systemId = String(req.params.systemId);
            const payload = equipment.validate(req.body);

            if (!payload) {
                return res.status(400).json({
                    status: "error",
                    message: "Некоректні параметри обладнання."
                });
            }

            if (!(await ownsSystem(req, systemId))) {
                return res.status(404).json({
                    status: "error",
                    message: "Систему не знайдено."
                });
            }

            const { data, error } = await req.userSupabase!
                .from(equipment.table)
                .insert({
                    backup_system_id: systemId,
                    ...payload
                })
                .select()
                .single();

            if (error) {
                return res.status(400).json({
                    status: "error",
                    message: error.message
                });
            }

            res.status(201).json({
                status: "success",
                item: data
            });
        }
    );

    // Редагування обладнання
    router.put(
        `/systems/:systemId/${equipment.table}/:id`,
        async (req: AuthRequest, res) => {
            const systemId = String(req.params.systemId);
            const id = String(req.params.id);
            const payload = equipment.validate(req.body);

            if (!payload) {
                return res.status(400).json({
                    status: "error",
                    message: "Некоректні параметри обладнання."
                });
            }

            if (!(await ownsSystem(req, systemId))) {
                return res.status(404).json({
                    status: "error",
                    message: "Систему не знайдено."
                });
            }

            const { data, error } = await req.userSupabase!
                .from(equipment.table)
                .update(payload)
                .eq("id", id)
                .eq("backup_system_id", systemId)
                .select()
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
                    message: "Обладнання не знайдено."
                });
            }

            res.json({
                status: "success",
                item: data
            });
        }
    );

    // Видалення обладнання
    router.delete(
        `/systems/:systemId/${equipment.table}/:id`,
        async (req: AuthRequest, res) => {
            const systemId = String(req.params.systemId);
            const id = String(req.params.id);

            if (!(await ownsSystem(req, systemId))) {
                return res.status(404).json({
                    status: "error",
                    message: "Систему не знайдено."
                });
            }

            const { data, error } = await req.userSupabase!
                .from(equipment.table)
                .delete()
                .eq("id", id)
                .eq("backup_system_id", systemId)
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
                    message: "Обладнання не знайдено."
                });
            }

            res.json({
                status: "success",
                message: "Обладнання видалено."
            });
        }
    );
}

export { router as backupRoutes };
