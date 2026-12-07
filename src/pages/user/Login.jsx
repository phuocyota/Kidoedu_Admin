import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import logo from '../../assets/admin/Logo.png';
import { getAuthInfo } from '../../utils/getAuthInfo';
import './Login.css';

const ADMIN_ROLES = ["ADMIN", "STAFF"];

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const pendingRequest = useRef(false);
    const navigate = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem("access_token");
        if (!token) return;

        try {
            const decoded = jwtDecode(token);

            if (decoded.exp * 1000 < Date.now()) {
                localStorage.removeItem("access_token");
                return;
            }

            if (ADMIN_ROLES.includes(decoded.role?.name)) navigate("/dashboard", { replace: true });
            else localStorage.removeItem("access_token");
        } catch {
            localStorage.removeItem("access_token");
        }
    }, [navigate]);

    const login = async (event) => {
        event.preventDefault();
        if (pendingRequest.current) return;

        pendingRequest.current = true;
        setIsLoading(true);
        setError('');

        try {
            const res = await fetch(`${process.env.REACT_APP_API_URL}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password }),
                credentials: "include",
            });

            const data = await res.json();

            if (!res.ok) {
                setError("Sai tài khoản hoặc mật khẩu");
                return;
            }

            localStorage.setItem("access_token", data.access_token);

            const decoded = getAuthInfo();
            if (!ADMIN_ROLES.includes(decoded?.role?.name)) {
                localStorage.removeItem("access_token");
                setError("Tài khoản này không có quyền vào trang quản trị");
                return;
            }
            navigate("/dashboard", { replace: true });

        } catch {
            setError("Không kết nối được máy chủ");
        } finally {
            pendingRequest.current = false;
            setIsLoading(false);
        }
    };

    return (
        <main className="admin-login">
            <section className="admin-login__brand" aria-label="Kidoedu Admin">
                <div className="admin-login__brand-content">
                    <div className="admin-login__brand-mark">
                        <img src={logo} alt="" width="973" height="256" />
                    </div>
                    <p className="admin-login__brand-title">Kidoedu Admin</p>
                    <p className="admin-login__tagline">Quản lý và vận hành hệ thống Kidoedu.</p>
                </div>
            </section>

            <div className="admin-login__form-area">
                <section className="admin-login__card" aria-labelledby="admin-login-title">
                    <img className="admin-login__mobile-logo" src={logo} alt="Kidoedu" width="973" height="256" />
                    <h1 id="admin-login-title">Đăng nhập quản trị</h1>

                    {error && <div className="alert alert-danger" role="alert">{error}</div>}

                    <form onSubmit={login} aria-label="Đăng nhập quản trị">
                        <div>
                            <label className="form-label" htmlFor="admin-login-email">Email</label>
                            <div className="admin-login__input">
                                <Mail className="admin-login__input-icon" size={18} aria-hidden="true" />
                                <input
                                    className="form-control"
                                    id="admin-login-email"
                                    name="email"
                                    type="email"
                                    autoComplete="username"
                                    autoFocus
                                    required
                                    value={email}
                                    onChange={(event) => {
                                        setEmail(event.target.value);
                                        setError('');
                                    }}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="form-label" htmlFor="admin-login-password">Mật khẩu</label>
                            <div className="admin-login__input admin-login__input--password">
                                <LockKeyhole className="admin-login__input-icon" size={18} aria-hidden="true" />
                                <input
                                    className="form-control"
                                    id="admin-login-password"
                                    name="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    required
                                    value={password}
                                    onChange={(event) => {
                                        setPassword(event.target.value);
                                        setError('');
                                    }}
                                />
                                <button
                                    className="admin-login__password-toggle"
                                    type="button"
                                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                    aria-controls="admin-login-password"
                                    onClick={() => setShowPassword((visible) => !visible)}
                                >
                                    {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                                </button>
                            </div>
                        </div>

                        <button className="btn btn-primary admin-login__submit" type="submit" disabled={isLoading}>
                            {isLoading && <span className="spinner-border spinner-border-sm" aria-hidden="true" />}
                            {isLoading ? 'Đang đăng nhập…' : 'Đăng nhập'}
                        </button>
                        <span className="visually-hidden" role="status">
                            {isLoading ? 'Đang đăng nhập…' : ''}
                        </span>
                    </form>
                </section>
            </div>
        </main>
    );
}
