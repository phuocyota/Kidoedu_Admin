import { jwtDecode } from "jwt-decode";

const SSO_COOKIE = "kido_sso";
const SESSION_KEY = "access_token";
const ADMIN_ROLES = ["ADMIN"];

export function consumeSsoHandoff() {
    try {
        const entry = document.cookie
            .split(";")
            .map((part) => part.trim())
            .find((part) => part.startsWith(`${SSO_COOKIE}=`));
        if (!entry) return;

        document.cookie = `${SSO_COOKIE}=; Domain=kidoedu.edu.vn; Path=/; Max-Age=0; Secure; SameSite=Strict`;

        const token = decodeURIComponent(entry.slice(SSO_COOKIE.length + 1));
        if (!token) return;

        const decoded = jwtDecode(token);
        if (typeof decoded.exp !== "number" || decoded.exp * 1000 < Date.now()) return;
        if (!ADMIN_ROLES.includes(decoded.role?.name)) return;

        localStorage.setItem(SESSION_KEY, token);
    } catch {
        // Cookies/storage blocked or token malformed: keep the existing session.
    }
}
