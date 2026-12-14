
import { useState } from "react";
import {
    NavLink,
    Outlet,
    useLocation
} from "react-router-dom";

import {
    Zap,
    LayoutDashboard,
    House,
    Plug,
    BatteryCharging,
    Sun,
    Wallet,
    CalendarClock,
    Calculator,
    ChartNoAxesCombined,
    History,
    Settings,
    LogOut,
    Menu,
    X,
    ChevronDown
} from "lucide-react";

import { useAuthStore } from "../store/authStore";
import "../styles/dashboard.css";

const navigation = [
    {
        title: "Головна",
        path: "/dashboard",
        icon: LayoutDashboard
    },
    {
        title: "Домогосподарства",
        path: "/dashboard/households",
        icon: House
    },
    {
        title: "Побутові прилади",
        path: "/dashboard/devices",
        icon: Plug
    },
    {
        title: "Резервне живлення",
        path: "/dashboard/backup",
        icon: BatteryCharging
    },
    {
        title: "Сонячні панелі",
        path: "/dashboard/solar",
        icon: Sun
    },
    {
        title: "Тарифи",
        path: "/dashboard/tariffs",
        icon: Wallet
    },
    {
        title: "Графіки відключень",
        path: "/dashboard/outages",
        icon: CalendarClock
    },
    {
        title: "Калькулятор",
        path: "/dashboard/calculator",
        icon: Calculator
    },
    {
        title: "Симуляція",
        path: "/dashboard/simulation",
        icon: ChartNoAxesCombined
    },
    {
        title: "Історія симуляцій",
        path: "/dashboard/history",
        icon: History
    }
];

export default function DashboardLayout() {
    const user = useAuthStore(state => state.user);
    const logout = useAuthStore(state => state.logout);

    const location = useLocation();

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);

    const currentPage =
        navigation.find(item => item.path === location.pathname)
            ?.title ||
        (location.pathname === "/dashboard/settings"
            ? "Налаштування"
            : "Особистий кабінет");

    const fullName = user?.full_name || "Користувач";

    const initials = fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join("");

    return (
        <div className="es-layout">

            {sidebarOpen && (
                <div
                    className="es-sidebar-overlay"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            <aside
                className={`es-sidebar ${
                    sidebarOpen ? "es-sidebar-open" : ""
                }`}
            >
                <div className="es-brand">
                    <div className="es-brand-icon">
                        <Zap size={25} />
                    </div>

                    <div>
                        <div className="es-brand-name">
                            EnergySystem
                        </div>
                        <div className="es-brand-subtitle">
                            Energy Management
                        </div>
                    </div>

                    <button
                        className="es-mobile-close"
                        aria-label="Закрити меню"
                        onClick={() => setSidebarOpen(false)}
                    >
                        <X size={22} />
                    </button>
                </div>

                <nav className="es-navigation">
                    <div className="es-nav-label">
                        УПРАВЛІННЯ
                    </div>

                    {navigation.map(item => {
                        const Icon = item.icon;

                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.path === "/dashboard"}
                                onClick={() => setSidebarOpen(false)}
                                className={({ isActive }) =>
                                    `es-nav-link ${
                                        isActive ? "es-nav-active" : ""
                                    }`
                                }
                            >
                                <Icon size={19} />
                                <span>{item.title}</span>
                            </NavLink>
                        );
                    })}
                </nav>

                <div className="es-sidebar-bottom">
                    <div className="es-nav-label">
                        ОБЛІКОВИЙ ЗАПИС
                    </div>

                    <NavLink
                        to="/dashboard/settings"
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                            `es-nav-link ${
                                isActive ? "es-nav-active" : ""
                            }`
                        }
                    >
                        <Settings size={19} />
                        <span>Налаштування</span>
                    </NavLink>

                    <button
                        className="es-nav-link es-logout"
                        onClick={logout}
                    >
                        <LogOut size={19} />
                        <span>Вийти</span>
                    </button>

                    <div className="es-version">
                        EnergySystem · v1.0
                    </div>
                </div>
            </aside>

            <div className="es-main">

                <header className="es-header">
                    <div className="es-header-left">

                        <button
                            className="es-menu-button"
                            aria-label="Відкрити меню"
                            onClick={() => setSidebarOpen(true)}
                        >
                            <Menu size={24} />
                        </button>

                        <div className="es-breadcrumb">
                            <span>Особистий кабінет</span>
                            <span>/</span>
                            <strong>{currentPage}</strong>
                        </div>
                    </div>

                    <div className="es-header-right">

                        <div className="es-session-status">
                            <span className="es-status-dot" />
                            Авторизовано
                        </div>

                        <div className="es-profile-wrapper">

                            <button
                                className="es-profile-button"
                                aria-expanded={profileOpen}
                                onClick={() =>
                                    setProfileOpen(!profileOpen)
                                }
                            >
                                <div className="es-avatar">
                                    {initials}
                                </div>

                                <div className="es-profile-info">
                                    <strong>{fullName}</strong>
                                    <span>Користувач</span>
                                </div>

                                <ChevronDown size={16} />
                            </button>

                            {profileOpen && (
                                <div className="es-profile-menu">

                                    <NavLink
                                        to="/dashboard/settings"
                                        onClick={() =>
                                            setProfileOpen(false)
                                        }
                                    >
                                        <Settings size={17} />
                                        Налаштування
                                    </NavLink>

                                    <button onClick={logout}>
                                        <LogOut size={17} />
                                        Вийти
                                    </button>

                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <main className="es-content">
                    <Outlet />
                </main>

                <footer className="es-footer">
                    © 2026 EnergySystem.
                    Система аналізу енергоспоживання.
                </footer>

            </div>
        </div>
    );
}
