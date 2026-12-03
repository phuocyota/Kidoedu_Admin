import api from "../utils/axiosClient";

// =======================
// WAREHOUSE SERVICE
// =======================

// GET ALL
export const requestWarehouses = (signal) => api.get("/warehouses", { signal });

export const getWarehouses = async (signal) => {
    const res = await requestWarehouses(signal);
    return res.data;
};

// OVERVIEW: số dư, biến động, cảnh báo (BE /warehouses/overview)
export const getWarehouseOverview = async (params, signal) => {
    const res = await api.get("/warehouses/overview", { params, signal });
    return res.data;
};

// GET ONE
export const getWarehouseById = async (id) => {
    const res = await api.get(`/warehouses/${id}`);
    return res.data;
};

// CREATE
export const createWarehouse = async (data) => {
    const res = await api.post("/warehouses", data);
    return res.data;
};

// UPDATE
export const updateWarehouse = async (id, data) => {
    const res = await api.patch(`/warehouses/${id}`, data);
    return res.data;
};

// DELETE
export const deleteWarehouse = async (id) => {
    const res = await api.delete(`/warehouses/${id}`);
    return res.data;
};
