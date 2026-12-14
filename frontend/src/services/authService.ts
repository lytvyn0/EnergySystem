
import api from "./api";

import type {
    LoginData,
    RegisterData,
    UpdateProfileData,
    ChangePasswordData
} from "../types/auth";

export const authService = {

    async register(data: RegisterData) {
        const response = await api.post(
            "/auth/register",
            data
        );

        return response.data;
    },

    async login(data: LoginData) {
        const response = await api.post(
            "/auth/login",
            data
        );

        return response.data;
    },

    async getProfile() {
        const response = await api.get(
            "/auth/profile"
        );

        return response.data;
    },

    async updateProfile(data: UpdateProfileData) {
        const response = await api.put(
            "/auth/profile",
            data
        );

        return response.data;
    },

    async changePassword(data: ChangePasswordData) {
        const response = await api.put(
            "/auth/password",
            data
        );

        return response.data;
    },

    logout() {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
    }
};
