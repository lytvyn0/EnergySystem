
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

function validateDevice(body: any) {
    const {
        name,
        category,
        power_w,
        startup_power_w,
        quantity,
        hours_per_day,
        priority,
        is_active
    } = body ?? {};

    if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 100 ||
        typeof category !== "string" ||
        category.length > 100 ||
        !validNumber(power_w, 1, 100000) ||
        !validNumber(startup_power_w, power_w, 500000) ||
        !validNumber(quantity, 1, 1000) ||
        !Number.isInteger(quantity) ||
        !validNumber(hours_per_day, 0, 24) ||
        !validNumber(priority, 1, 3) ||
        !Number.isInteger(priority) ||
        typeof is_active !== "boolean"
    ) {
        return null;
    }

    return {
        name: name.trim(),
        category: category.trim(),
        power_w,
        startup_power_w,
        quantity,
        hours_per_day,
        priority,
        is_active
    };
}

// Отримання приладів домогосподарства
router.get("/:householdId", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("devices")
        .select("*")
        .eq("household_id", householdId)
        .order("name");

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.message
        });
    }

    res.json({
        status: "success",
        devices: data
    });
});

// Створення приладу
router.post("/:householdId", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);
    const device = validateDevice(req.body);

    if (!device) {
        return res.status(400).json({
            status: "error",
            message: "Некоректні параметри приладу."
        });
    }

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("devices")
        .insert({
            household_id: householdId,
            ...device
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
        device: data
    });
});

// Редагування приладу
router.put("/:householdId/:id", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);
    const id = String(req.params.id);

    const device = validateDevice(req.body);

    if (!device) {
        return res.status(400).json({
            status: "error",
            message: "Некоректні параметри приладу."
        });
    }

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("devices")
        .update(device)
        .eq("id", id)
        .eq("household_id", householdId)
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
            message: "Прилад не знайдено."
        });
    }

    res.json({
        status: "success",
        device: data
    });
});

// Видалення приладу
router.delete("/:householdId/:id", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);
    const id = String(req.params.id);

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("devices")
        .delete()
        .eq("id", id)
        .eq("household_id", householdId)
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
            message: "Прилад не знайдено."
        });
    }

    res.json({
        status: "success",
        message: "Прилад успішно видалено."
    });
});

export { router as deviceRoutes };
