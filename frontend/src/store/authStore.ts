
import { create } from "zustand";
import { authService } from "../services/authService";

import type {
    LoginData,
    UserProfile,
    UpdateProfileData
} from "../types/auth";

interface AuthState {
    user: UserProfile | null;
    isAuthenticated: boolean;
    isLoading: boolean;

    login: (data: LoginData) => Promise<void>;
    logout: () => void;
    checkAuth: () => Promise<void>;

    updateProfile: (
        data: UpdateProfileData
    ) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({

    user: null,
    isAuthenticated: false,
    isLoading: true,

    login: async (data) => {
        try {
            const response =
                await authService.login(data);

            localStorage.setItem(
                "accessToken",
                response.accessToken
            );

            localStorage.setItem(
                "refreshToken",
                response.refreshToken
            );

            const profileResponse =
                await authService.getProfile();

            set({
                user: profileResponse.profile,
                isAuthenticated: true,
                isLoading: false
            });

        } catch (error) {
            authService.logout();

            set({
                user: null,
                isAuthenticated: false,
                isLoading: false
            });

            throw error;
        }
    },

    logout: () => {
        authService.logout();

        set({
            user: null,
            isAuthenticated: false,
            isLoading: false
        });
    },

    checkAuth: async () => {
        const token =
            localStorage.getItem("accessToken");

        if (!token) {
            set({
                user: null,
                isAuthenticated: false,
                isLoading: false
            });

            return;
        }

        try {
            const response =
                await authService.getProfile();

            set({
                user: response.profile,
                isAuthenticated: true,
                isLoading: false
            });

        } catch {
            authService.logout();

            set({
                user: null,
                isAuthenticated: false,
                isLoading: false
            });
        }
    },

    updateProfile: async (data) => {
        const response =
            await authService.updateProfile(data);

        set(state => ({
            user: {
                ...state.user,
                ...response.profile
            }
        }));
    }
}));
