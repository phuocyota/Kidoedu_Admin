import React from "react";
import { Navigate, Routes, Route } from "react-router-dom";

// Layouts
// Pages - User
import Dashboard from "../pages/admin/Dashboard/Dashboard";
import AdminLayout from "../layouts/admin/Layout";
import ProductManagement from "../pages/admin/Product/ProductManagement";
import OrderManagement from "../pages/admin/Order/OrderManagement";
import Payment from "../pages/admin/Payment";
import ReportsAnalytics from "../pages/admin/ReportsAnalytics";
import UserManagementPage from "../pages/admin/RolePermission/UserManagement";
import SystemSettings from "../pages/admin/SystemSettings/SystemSettings";
import Shipping from "../pages/admin/Shipping";
import CouponManagement from "../pages/admin/Coupon/CouponManagement";
import PrivateRoute from "./PrivateRoute";
import InventoryManager from "../pages/admin/Inventory/InventoryManager";
import WareHouse from "../pages/admin/Inventory/WareHouse";
import BannerManagement from "../pages/admin/Banner/BannerManagement";
import ChatbotScriptManager from "../pages/admin/Chatbot";
import InventoryReceipts from "../pages/admin/Inventory/InventoryReceipts";
export default function AppRoutes() {

    return (
        <Routes>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="/dashboard" element={
                <PrivateRoute allowedRoles={['ADMIN', 'STAFF']}>
                    <AdminLayout title="Tổng quan" />
                </PrivateRoute>
            }>
                <Route index element={<Dashboard />} />
            </Route>
            <Route path="/products" element={<AdminLayout title="Sản phẩm" />}>
                <Route index element={<ProductManagement />} />
            </Route>
            <Route path="/orders" element={
                <PrivateRoute
                    allowedRoles={['ADMIN', 'STAFF']}
                    requiredPermissions={["order.read"]}
                >
                    <AdminLayout title="Đơn hàng" />
                </PrivateRoute>


            }>
                <Route index element={<OrderManagement />} />
            </Route>
            <Route path="/users" element={<AdminLayout title="Người dùng" />}>
                <Route index element={<UserManagementPage />} />
            </Route>
            <Route path="/coupons" element={<AdminLayout title="Phiếu giảm giá" />}>
                <Route index element={<CouponManagement />} />
            </Route>
            <Route path="/reports" element={<AdminLayout title="Báo cáo" />}>
                <Route index element={<ReportsAnalytics />} />
            </Route>
            <Route path="/payments" element={<AdminLayout title="Thanh toán" />}>
                <Route index element={<Payment />} />
            </Route>
            <Route path="/shipping" element={<AdminLayout title="Vận chuyển" />}>
                <Route index element={<Shipping />} />
            </Route>
            <Route path="/settings" element={<AdminLayout title="Cài đặt" />}>
                <Route index element={<SystemSettings />} />
            </Route>
            <Route path="/ware-house" element={
                <PrivateRoute allowedRoles={['ADMIN', 'STAFF']} requiredPermissions={["inventory.read"]}>
                    <AdminLayout title="Kho hàng" />
                </PrivateRoute>
            }>
                <Route index element={<WareHouse />} />
            </Route>
            <Route path="/inventory" element={
                <PrivateRoute allowedRoles={['ADMIN', 'STAFF']} requiredPermissions={["inventory.read"]}>
                    <AdminLayout title="Tồn kho" />
                </PrivateRoute>
            }>
                <Route index element={<InventoryManager />} />
            </Route>
            <Route path="/inventory-receipts" element={
                <PrivateRoute allowedRoles={['ADMIN', 'STAFF']} requiredPermissions={["inventory.read"]}>
                    <AdminLayout title="Phiếu nhập xuất kho" />
                </PrivateRoute>
            }>
                <Route index element={<InventoryReceipts />} />
            </Route>
            <Route path="/banners" element={<AdminLayout title="Banner" />}>
                <Route index element={<BannerManagement />} />
            </Route>
            <Route path="/chatbotscripts" element={<AdminLayout title="Kịch bản chatbot" />}>
                <Route index element={<ChatbotScriptManager />} />
            </Route>
        </Routes>
    );
}
