
import { Router } from "express";

import {
    authMiddleware,
    AuthRequest
} from "../middleware/authMiddleware";

const router = Router();

router.use(authMiddleware);

async function ownsSystem(
    req: AuthRequest,
    systemId: string
) {
    const { data: system, error } =
        await req.userSupabase!
            .from("backup_systems")
            .select("household_id")
            .eq("id", systemId)
            .maybeSingle();

    if (error || !system) return false;

    const { data: household } =
        await req.userSupabase!
            .from("households")
            .select("id")
            .eq("id", system.household_id)
            .eq("user_id", req.userId!)
            .maybeSingle();

    return !!household;
}

function validatePanel(body: any) {
    const {
        name,
        power_w,
        quantity,
        efficiency
    } = body ?? {};

    if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 100 ||
        typeof power_w !== "number" ||
        !Number.isFinite(power_w) ||
        power_w <= 0 ||
        power_w > 10000 ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 10000 ||
        typeof efficiency !== "number" ||
        !Number.isFinite(efficiency) ||
        efficiency <= 0 ||
        efficiency > 1
    ) {
        return null;
    }

    return {
        name: name.trim(),
        power_w,
        quantity,
        efficiency
    };
}

// Отримання сонячних панелей
router.get("/:systemId", async (req: AuthRequest, res) => {
    const systemId = String(req.params.systemId);

    if (!(await ownsSystem(req, systemId))) {
        return res.status(404).json({
            status: "error",
            message: "Систему не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("solar_panels")
        .select("*")
        .eq("backup_system_id", systemId)
        .order("name");

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.message
        });
    }

    res.json({
        status: "success",
        panels: data
    });
});

// Додавання сонячної панелі
router.post("/:systemId", async (req: AuthRequest, res) => {
    const systemId = String(req.params.systemId);
    const panel = validatePanel(req.body);

    if (!panel) {
        return res.status(400).json({
            status: "error",
            message: "Некоректні параметри сонячної панелі."
        });
    }

    if (!(await ownsSystem(req, systemId))) {
        return res.status(404).json({
            status: "error",
            message: "Систему не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("solar_panels")
        .insert({
            backup_system_id: systemId,
            ...panel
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
        panel: data
    });
});

// Редагування сонячної панелі
router.put("/:systemId/:id", async (req: AuthRequest, res) => {
    const systemId = String(req.params.systemId);
    const id = String(req.params.id);
    const panel = validatePanel(req.body);

    if (!panel) {
        return res.status(400).json({
            status: "error",
            message: "Некоректні параметри сонячної панелі."
        });
    }

    if (!(await ownsSystem(req, systemId))) {
        return res.status(404).json({
            status: "error",
            message: "Систему не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("solar_panels")
        .update(panel)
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
            message: "Панель не знайдено."
        });
    }

    res.json({
        status: "success",
        panel: data
    });
});

// Видалення сонячної панелі
router.delete("/:systemId/:id", async (req: AuthRequest, res) => {
    const systemId = String(req.params.systemId);
    const id = String(req.params.id);

    if (!(await ownsSystem(req, systemId))) {
        return res.status(404).json({
            status: "error",
            message: "Систему не знайдено."
        });
    }

    const { data, error } = await req.userSupabase!
        .from("solar_panels")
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
            message: "Панель не знайдено."
        });
    }

    res.json({
        status: "success",
        message: "Сонячну панель видалено."
    });
});

export { router as solarRoutes };
