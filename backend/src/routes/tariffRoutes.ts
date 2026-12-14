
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

function validateTariff(body: any) {
    const {
        name,
        day_rate,
        night_rate,
        night_start = "23:00",
        night_end = "07:00"
    } = body ?? {};

    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 100 ||
        typeof day_rate !== "number" ||
        !Number.isFinite(day_rate) ||
        day_rate < 0 ||
        day_rate > 1000 ||
        typeof night_rate !== "number" ||
        !Number.isFinite(night_rate) ||
        night_rate < 0 ||
        night_rate > 1000 ||
        typeof night_start !== "string" ||
        typeof night_end !== "string" ||
        !timePattern.test(night_start) ||
        !timePattern.test(night_end) ||
        night_start === night_end
    ) {
        return null;
    }

    return {
        name: name.trim(),
        day_rate,
        night_rate,
        night_start,
        night_end,
        currency: "UAH"
    };
}

// Отримання тарифів
router.get("/:householdId", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("tariffs")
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
        tariffs: data
    });
});

// Створення тарифу
router.post("/:householdId", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);
    const tariff = validateTariff(req.body);

    if (!tariff) {
        return res.status(400).json({
            status: "error",
            message: "Некоректні параметри тарифу."
        });
    }

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("tariffs")
        .insert({
            household_id: householdId,
            ...tariff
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
        tariff: data
    });
});

// Редагування тарифу
router.put("/:householdId/:id", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);
    const id = String(req.params.id);

    const tariff = validateTariff(req.body);

    if (!tariff) {
        return res.status(400).json({
            status: "error",
            message: "Некоректні параметри тарифу."
        });
    }

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("tariffs")
        .update(tariff)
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
            message: "Тариф не знайдено."
        });
    }

    res.json({
        status: "success",
        tariff: data
    });
});

// Видалення тарифу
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
        .from("tariffs")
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
            message: "Тариф не знайдено."
        });
    }

    res.json({
        status: "success",
        message: "Тариф видалено."
    });
});

export { router as tariffRoutes };
