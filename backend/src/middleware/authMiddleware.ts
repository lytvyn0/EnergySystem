import { Request, Response, NextFunction } from "express";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "../supabase";

export interface AuthRequest extends Request {
    userId?: string;
    userSupabase?: SupabaseClient;
}

export async function authMiddleware(
    req: AuthRequest,
    res: Response,
    next: NextFunction
) {
    try {
        const authorization = req.headers.authorization;

        if (!authorization?.startsWith("Bearer ")) {
            return res.status(401).json({
                status: "error",
                message: "Authorization token is required"
            });
        }

        const token = authorization.substring(7);

        const { data, error } =
            await supabase.auth.getUser(token);

        if (error || !data.user) {
            return res.status(401).json({
                status: "error",
                message: "Invalid or expired token"
            });
        }

        req.userId = data.user.id;

        req.userSupabase = createClient(
            process.env.SUPABASE_URL!,
            process.env.SUPABASE_ANON_KEY!,
            {
                global: {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                },
                auth: {
                    persistSession: false,
                    autoRefreshToken: false
                }
            }
        );

        next();

    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Authorization failed"
        });
    }
}