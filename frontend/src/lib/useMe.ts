// Signed-in user hook — the /auth/me probe. 401 means "not signed in", not an error.
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import type { User } from "@/types";

export function useMe() {
    return useQuery<User | null>({
        queryKey: ["me"],
        queryFn: () => apiGet<User | null>("/auth/me"),
        retry: false,
        staleTime: 60_000,
    });
}

export function dashboardPath(role: string): string {
    if (role === "farmer") return "/farmer";
    if (role === "buyer") return "/buyer";
    if (role === "admin") return "/admin";
    return "/login";
}
