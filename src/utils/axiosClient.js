import axios from "axios";

const api = axios.create({
    baseURL: process.env.REACT_APP_API_URL,
});

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("access_token");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Handle admin authentication centrally; public storefront requests keep their behavior.
api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Toàn bộ app là trang quản trị (trừ /login).
        if (window.location.pathname !== '/login') {
            if (error.response?.status === 401) {
                localStorage.removeItem('access_token');
                window.location.assign('/login');
            } else if (error.response?.status === 403) {
                window.dispatchEvent(new Event('admin-api-forbidden'));
            }
        }
        return Promise.reject(error);
    }
);

export default api;
