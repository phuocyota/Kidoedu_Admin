import { Routes, Route } from 'react-router-dom';
import AdminAppRoutes from './routes/AdminAppRoutes';
import PrivateRoute from './routes/PrivateRoute';
import Login from './pages/user/Login';
import Forbidden from './pages/Forbidden';

/** Trang quản trị admin.kidoedu.edu.vn — chỉ ADMIN/STAFF. */
export const ADMIN_ROLES = ['ADMIN', 'STAFF'];

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/403" element={<Forbidden />} />
      <Route
        path="/*"
        element={
          <PrivateRoute allowedRoles={ADMIN_ROLES}>
            <AdminAppRoutes />
          </PrivateRoute>
        }
      />
    </Routes>
  );
}
