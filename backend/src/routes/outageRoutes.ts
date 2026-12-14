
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

function validateOutage(body: any) {
    const {
        start_at,
        end_at,
        description
    } = body ?? {};

    if (
        typeof start_at !== "string" ||
        typeof end_at !== "string" ||
        (description != null &&
            typeof description !== "string")
    ) {
        return null;
    }

    const start = new Date(start_at);
    const end = new Date(end_at);

    if (
        !Number.isFinite(start.getTime()) ||
        !Number.isFinite(end.getTime()) ||
        end.getTime() <= start.getTime() ||
        (description?.length ?? 0) > 500
    ) {
        return null;
    }

    return {
        start_at: start.toISOString(),
        end_at: end.toISOString(),
        description: description?.trim() || null
    };
}

// Отримання графіків відключень
router.get("/:householdId", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("outages")
        .select("*")
        .eq("household_id", householdId)
        .order("start_at");

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.message
        });
    }

    res.json({
        status: "success",
        outages: data
    });
});

// Створення відключення
router.post("/:householdId", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);
    const outage = validateOutage(req.body);

    if (!outage) {
        return res.status(400).json({
            status: "error",
            message: "Некоректний період відключення."
        });
    }

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("outages")
        .insert({
            household_id: householdId,
            ...outage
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
        outage: data
    });
});

// Редагування відключення
router.put("/:householdId/:id", async (req: AuthRequest, res) => {
    const householdId = String(req.params.householdId);
    const id = String(req.params.id);

    const outage = validateOutage(req.body);

    if (!outage) {
        return res.status(400).json({
            status: "error",
            message: "Некоректний період відключення."
        });
    }

    if (!(await ownsHousehold(req, householdId))) {
        return res.status(404).json({
            status: "error",
            message: "Домогосподарство не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("outages")
        .update(outage)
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
            message: "Відключення не знайдено."
        });
    }

    res.json({
        status: "success",
        outage: data
    });
});

// Видалення відключення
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
        .from("outages")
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
            message: "Відключення не знайдено."
        });
    }

    res.json({
        status: "success",
        message: "Відключення видалено."
    });
});

export { router as outageRoutes };
