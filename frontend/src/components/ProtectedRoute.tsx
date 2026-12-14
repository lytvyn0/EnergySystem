import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

interface ProtectedRouteProps {
    children: ReactNode;
}

export default function ProtectedRoute({
    children
}: ProtectedRouteProps) {

    const isAuthenticated = useAuthStore(
        state => state.isAuthenticated
    );

    const isLoading = useAuthStore(
        state => state.isLoading
    );

    if (isLoading) {
        return (
            <div className="loading-screen">
                Завантаження EnergySystem...
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    return <>{children}</>;
}