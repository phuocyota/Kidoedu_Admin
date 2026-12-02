import { Link, useNavigate } from 'react-router-dom';

export default function Forbidden() {
  const navigate = useNavigate();
  const logout = () => {
    localStorage.removeItem('access_token');
    navigate('/login', { replace: true });
  };
  return (
    <div className="d-flex flex-column align-items-center justify-content-center text-center" style={{ minHeight: '100vh', padding: 24 }}>
      <h1 className="display-5 fw-bold">403</h1>
      <p className="text-muted">Tài khoản của bạn không có quyền vào trang này.</p>
      <div className="d-flex gap-2">
        <Link to="/dashboard" className="btn btn-outline-primary">Về tổng quan</Link>
        <button type="button" className="btn btn-primary" onClick={logout}>Đăng nhập tài khoản khác</button>
      </div>
    </div>
  );
}
