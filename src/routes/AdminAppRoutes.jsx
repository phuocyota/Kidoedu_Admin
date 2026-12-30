import React from "react";
import { Navigate, Routes, Route } from "react-router-dom";

// Layouts
// Pages - User
import Dashboard from "../pages/admin/Dashboard/Dashboard";
import AdminLayout from "../layouts/admin/Layout";
import ProductManagement from "../pages/admin/Product/ProductManagement";
import AttributesPage from "../pages/admin/Attributes/AttributesPage";
import OrderManagement from "../pages/admin/Order/OrderManagement";
import CustomerList from "../pages/admin/Customer/CustomerList";
import CustomerDetail from "../pages/admin/Customer/CustomerDetail";
import Payment from "../pages/admin/Payment";
import CashFlowReport from "../pages/admin/Finance/CashFlowReport";
import BehaviorReport from "../pages/admin/BehaviorReport";
import ReportsAnalytics from "../pages/admin/ReportsAnalytics";
import UserManagementPage from "../pages/admin/RolePermission/UserManagement";
import SystemSettings from "../pages/admin/SystemSettings/SystemSettings";
import Shipping from "../pages/admin/Shipping";
import Guide from "../pages/admin/Guide/Guide";
import CouponManagement from "../pages/admin/Coupon/CouponManagement";
import PrivateRoute from "./PrivateRoute";
import InventoryManager from "../pages/admin/Inventory/InventoryManager";
import WareHouse from "../pages/admin/Inventory/WareHouse";
import WarehouseList from "../pages/admin/Inventory/WarehouseList";
import BannerManagement from "../pages/admin/Banner/BannerManagement";
import ChatbotScriptManager from "../pages/admin/Chatbot";
import InventoryReceipts from "../pages/admin/Inventory/InventoryReceipts";
import InventoryEntry from "../pages/admin/Inventory/InventoryEntry";
import { InventoryDocumentDetail } from "../pages/admin/Inventory/InventoryDocuments";
import { InventoryStocktakes, InventoryStocktakeDetail, CreateInventoryStocktake } from "../pages/admin/Inventory/InventoryStocktakes";
import InventoryTrace from "../pages/admin/Inventory/InventoryTrace";
import InventoryShortages from "../pages/admin/Inventory/InventoryShortages";
import SupplierManagement from "../pages/admin/Inventory/SupplierManagement";
import { useLegacyInventory } from "../pages/admin/Inventory/InventoryPlatform";
import { inventoryEntries, inventoryPermissions } from "../constants/inventoryNavigation";

function InventoryLayout({ title, permissions = inventoryPermissions.read, platform }) {
    const legacy = useLegacyInventory();
    if (platform && legacy) return <Navigate to="/inventory" replace />;
    return <PrivateRoute allowedRoles={['ADMIN']} requiredPermissions={permissions}>
        <AdminLayout title={title} />
    </PrivateRoute>;
}

export default function AppRoutes() {

    return (
        <Routes>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="/dashboard" element={
                <PrivateRoute allowedRoles={['ADMIN']}>
                    <AdminLayout title="Tổng quan" />
                </PrivateRoute>
            }>
                <Route index element={<Dashboard />} />
            </Route>
            <Route path="/products" element={<AdminLayout title="Sản phẩm" />}>
                <Route index element={<ProductManagement />} />
            </Route>
            <Route path="/attributes" element={
                <PrivateRoute allowedRoles={['ADMIN']}>
                    <AdminLayout title="Thuộc tính, Tag & Thương hiệu" />
                </PrivateRoute>
            }>
                <Route index element={<AttributesPage />} />
            </Route>
            <Route path="/orders" element={
                <PrivateRoute
                    allowedRoles={['ADMIN']}
                    requiredPermissions={["order.read"]}
                >
                    <AdminLayout title="Đơn hàng" />
                </PrivateRoute>


            }>
                <Route index element={<OrderManagement />} />
            </Route>
            <Route path="/customers" element={
                <PrivateRoute allowedRoles={['ADMIN']} requiredPermissions={['user.read']}>
                    <AdminLayout title="Khách hàng" />
                </PrivateRoute>
            }>
                <Route index element={<CustomerList />} />
                <Route path=":id" element={<CustomerDetail />} />
            </Route>
            <Route path="/users" element={<AdminLayout title="Người dùng" />}>
                <Route index element={<UserManagementPage />} />
            </Route>
            <Route path="/coupons" element={<AdminLayout title="Phiếu giảm giá" />}>
                <Route index element={<CouponManagement />} />
            </Route>
            <Route path="/reports" element={<AdminLayout title="Báo cáo" />}>
                <Route element={<ReportsAnalytics />}>
                    <Route index element={<CashFlowReport />} />
                    <Route path="behavior" element={
                        <PrivateRoute requiredPermissions={['report.read']}>
                            <BehaviorReport />
                        </PrivateRoute>
                    } />
                </Route>
            </Route>
            <Route path="/payments" element={<AdminLayout title="Thanh toán" />}>
                <Route index element={<Payment />} />
            </Route>
            <Route path="/shipping" element={<AdminLayout title="Vận chuyển" />}>
                <Route index element={<Shipping />} />
            </Route>
            <Route path="/huong-dan" element={
                <PrivateRoute allowedRoles={['ADMIN']}>
                    <AdminLayout title="Hướng dẫn" />
                </PrivateRoute>
            }>
                <Route index element={<Guide />} />
            </Route>
            <Route path="/settings" element={<AdminLayout title="Cài đặt" />}>
                <Route index element={<SystemSettings />} />
            </Route>
            <Route path="/ware-house" element={
                <PrivateRoute allowedRoles={['ADMIN']} requiredPermissions={["inventory.read"]}>
                    <AdminLayout title="Kho hàng" />
                </PrivateRoute>
            }>
                <Route index element={<WareHouse />} />
            </Route>
            <Route path="/inventory/warehouses" element={
                <PrivateRoute allowedRoles={['ADMIN']} requiredPermissions={["inventory.read"]}>
                    <AdminLayout title="Danh sách kho" />
                </PrivateRoute>
            }>
                <Route index element={<WarehouseList />} />
            </Route>
            <Route path="/inventory" element={
                <PrivateRoute allowedRoles={['ADMIN']} requiredPermissions={["inventory.read"]}>
                    <AdminLayout title="Tồn kho" />
                </PrivateRoute>
            }>
                <Route index element={<InventoryManager />} />
            </Route>
            <Route path="/inventory/documents" element={<InventoryLayout title="Chứng từ kho" platform />}>
                <Route index element={<Navigate to="/inventory/receipts" replace />} />
                <Route path=":id" element={<InventoryDocumentDetail />} />
            </Route>
            {inventoryEntries.map(({ path, label, kind, platform, list }) => list ? (
                <Route key={path} path={path} element={<InventoryLayout title={label} platform={platform} />}>
                    <Route index element={<InventoryReceipts key={kind} kind={kind} />} />
                    <Route path="new" element={<PrivateRoute requiredPermissions={inventoryPermissions.create}>
                        <InventoryEntry key={kind} kind={kind} />
                    </PrivateRoute>} />
                </Route>
            ) : (
                <Route key={path} path={path} element={<InventoryLayout title={label} platform={platform} permissions={inventoryPermissions.create} />}>
                    <Route index element={<InventoryEntry key={kind} kind={kind} />} />
                </Route>
            ))}
            <Route path="/inventory/stocktakes" element={<InventoryLayout title="Kiểm kho" platform />}>
                <Route index element={<InventoryStocktakes />} />
                <Route path="new" element={<PrivateRoute requiredPermissions={inventoryPermissions.stocktake}>
                    <CreateInventoryStocktake />
                </PrivateRoute>} />
                <Route path=":id" element={<InventoryStocktakeDetail />} />
            </Route>
            <Route path="/inventory/shortages" element={<InventoryLayout title="Hàng cần nhập" />}>
                <Route index element={<InventoryShortages />} />
            </Route>
            <Route path="/inventory/suppliers" element={<InventoryLayout title="Nhà cung cấp" />}>
                <Route index element={<SupplierManagement />} />
            </Route>
            <Route path="/inventory/trace" element={<InventoryLayout title="Truy xuất lô" platform />}>
                <Route index element={<InventoryTrace />} />
            </Route>
            <Route path="/inventory-receipts" element={<Navigate to="/inventory/receipts" replace />} />
            <Route path="/banners" element={<AdminLayout title="Banner" />}>
                <Route index element={<BannerManagement />} />
            </Route>
            <Route path="/chatbotscripts" element={<AdminLayout title="Kịch bản chatbot" />}>
                <Route index element={<ChatbotScriptManager />} />
            </Route>
        </Routes>
    );
}
