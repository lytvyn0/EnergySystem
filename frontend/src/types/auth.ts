export interface LoginData {
    email: string;
    password: string;
}

export interface RegisterData {
    fullName: string;
    username: string;
    email: string;
    password: string;
}

export interface UserProfile {
    id: string;
    full_name: string;
    username: string | null;
    created_at: string;
    email?: string;
}

export interface UpdateProfileData {
    fullName: string;
    username: string;
}

export interface ChangePasswordData {
    currentPassword: string;
    newPassword: string;
}