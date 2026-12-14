
export interface Household {
    id: string;
    user_id: string;
    name: string;
    address: string | null;
    created_at: string;
}

export interface HouseholdData {
    name: string;
    address: string | null;
}

export interface HouseholdsResponse {
    status: string;
    households: Household[];
}

export interface HouseholdResponse {
    status: string;
    household: Household;
}

export interface DeleteHouseholdResponse {
    status: string;
    message: string;
}
