import { Router } from "express";

import {
    authMiddleware,
    AuthRequest
} from "../middleware/authMiddleware";

const router = Router();

// Захист усіх маршрутів
router.use(authMiddleware);

// Отримання списку домогосподарств
router.get("/", async (req: AuthRequest, res) => {
    const { data, error } =
        await req.userSupabase!
            .from("households")
            .select("*")
            .eq("user_id", req.userId!)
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
        households: data
    });
});

// Створення домогосподарства
router.post("/", async (req: AuthRequest, res) => {
    const { name, address } = req.body ?? {};

    if (
        typeof name !== "string" ||
        !name.trim() ||
        (address != null && typeof address !== "string")
    ) {
        return res.status(400).json({
            status: "error",
            message: "Invalid household data"
        });
    }

    const { data, error } =
        await req.userSupabase!
            .from("households")
            .insert({
                user_id: req.userId!,
                name: name.trim(),
                address: address ?? null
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
        household: data
    });
});

// Редагування домогосподарства
router.put("/:id", async (req: AuthRequest, res) => {
    const { id } = req.params;
    const { name, address } = req.body ?? {};

    if (
        typeof name !== "string" ||
        !name.trim() ||
        (address != null && typeof address !== "string")
    ) {
        return res.status(400).json({
            status: "error",
            message: "Invalid household data"
        });
    }

    const { data, error } =
        await req.userSupabase!
            .from("households")
            .update({
                name: name.trim(),
                address: address ?? null
            })
            .eq("id", id)
            .eq("user_id", req.userId!)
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
            message: "Household not found"
        });
    }

    res.json({
        status: "success",
        household: data
    });
});

// Видалення домогосподарства
router.delete("/:id", async (req: AuthRequest, res) => {
    const { id } = req.params;

    const { data, error } =
        await req.userSupabase!
            .from("households")
            .delete()
            .eq("id", id)
            .eq("user_id", req.userId!)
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
            message: "Household not found"
        });
    }

    res.json({
        status: "success",
        message: "Household deleted"
    });
});

export { router as householdRoutes };