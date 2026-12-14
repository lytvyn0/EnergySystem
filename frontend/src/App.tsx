
import { useEffect } from "react";

import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import HouseholdsPage from "./pages/HouseholdsPage";
import DevicesPage from "./pages/DevicesPage";
import BackupPage from "./pages/BackupPage";
import SolarPage from "./pages/SolarPage";
import TariffsPage from "./pages/TariffsPage";
import OutagesPage from "./pages/OutagesPage";
import CalculatorPage from "./pages/CalculatorPage";
import SimulationPage from "./pages/SimulationPage";
import HistoryPage from "./pages/HistoryPage";
import SettingsPage from "./pages/SettingsPage";

import DashboardLayout from "./layouts/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import { useAuthStore } from "./store/authStore";

export default function App() {

    const checkAuth = useAuthStore(
        state => state.checkAuth
    );

    const isAuthenticated = useAuthStore(
        state => state.isAuthenticated
    );

    const isLoading = useAuthStore(
        state => state.isLoading
    );

    useEffect(() => {
        void checkAuth();
    }, [checkAuth]);

    if (isLoading) {
        return (
            <div className="loading-screen">
                Завантаження EnergySystem...
            </div>
        );
    }

    return (
        <BrowserRouter>
            <Routes>

                <Route
                    path="/"
                    element={
                        <Navigate
                            to={
                                isAuthenticated
                                    ? "/dashboard"
                                    : "/login"
                            }
                            replace
                        />
                    }
                />

                <Route
                    path="/login"
                    element={
                        isAuthenticated
                            ? <Navigate to="/dashboard" replace />
                            : <LoginPage />
                    }
                />

                <Route
                    path="/register"
                    element={
                        isAuthenticated
                            ? <Navigate to="/dashboard" replace />
                            : <RegisterPage />
                    }
                />

                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute>
                            <DashboardLayout />
                        </ProtectedRoute>
                    }
                >

                    <Route
                        index
                        element={<DashboardPage />}
                    />

                    <Route
                        path="households"
                        element={<HouseholdsPage />}
                    />

                    <Route
                        path="devices"
                        element={<DevicesPage />}
                    />

                    <Route
                        path="backup"
                        element={<BackupPage />}
                    />

                    <Route
                        path="solar"
                        element={<SolarPage />}
                    />

                    <Route
                        path="tariffs"
                        element={<TariffsPage />}
                    />

                    <Route
                        path="outages"
                        element={<OutagesPage />}
                    />

                    <Route
                        path="calculator"
                        element={<CalculatorPage />}
                    />

                    <Route
                        path="simulation"
                        element={<SimulationPage />}
                    />

                    <Route
                        path="history"
                        element={<HistoryPage />}
                    />

                    <Route
                        path="settings"
                        element={<SettingsPage />}
                    />

                    <Route
                        path="*"
                        element={
                            <Navigate to="/dashboard" replace />
                        }
                    />

                </Route>

                <Route
                    path="*"
                    element={<Navigate to="/" replace />}
                />

            </Routes>
        </BrowserRouter>
    );
}
