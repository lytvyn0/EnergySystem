import { outageRoutes } from "./routes/outageRoutes";
import { tariffRoutes } from "./routes/tariffRoutes";
import { solarRoutes } from "./routes/solarRoutes";
import { backupRoutes } from "./routes/backupRoutes";
import { deviceRoutes } from "./routes/deviceRoutes";
import "dotenv/config";
import express from "express";
import cors from "cors";
import { simulationRoutes } from "./routes/simulationRoutes";
import { supabase } from "./supabase";
import { energyRoutes } from "./routes/energyRoutes";
import { authRoutes } from "./routes/authRoutes";
import { householdRoutes } from "./routes/householdRoutes";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

// Підключення маршрутів API
app.use("/api/energy", energyRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/households", householdRoutes);
app.use("/api/devices", deviceRoutes);
app.use("/api/simulations", simulationRoutes);
app.use("/api/backup", backupRoutes);
app.use("/api/solar", solarRoutes);
app.use("/api/tariffs", tariffRoutes);
app.use("/api/outages", outageRoutes);

// Головна сторінка API
app.get("/", (req, res) => {
    res.json({
        project: "EnergySystem",
        status: "running",
        message: "EnergySystem API is working"
    });
});

// Перевірка підключення до бази даних
app.get("/api/health", async (req, res) => {
    const { error } = await supabase
        .from("households")
        .select("id")
        .limit(1);

    if (error) {
        return res.status(500).json({
            status: "error",
            database: "connection failed",
            message: error.message
        });
    }

    res.json({
        status: "ok",
        server: "running",
        database: "connected"
    });
});

// Запуск сервера
app.listen(PORT, () => {
    console.log("==============================");
    console.log("EnergySystem API started");
    console.log(`Server: http://localhost:${PORT}`);
    console.log("Energy calculator: enabled");
    console.log("Energy simulator: enabled");
    console.log("Authentication: enabled");
    console.log("Households API: enabled");
    console.log("Simulations API: enabled");
    console.log("==============================");
    console.log("Devices API: enabled");
    console.log("Backup systems API: enabled");
    console.log("Solar panels API: enabled");
    console.log("Tariffs API: enabled");
    console.log("Outages API: enabled");
});