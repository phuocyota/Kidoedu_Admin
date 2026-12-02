import { useEffect, useState } from "react";
import client from "../../../utils/axiosClient";

export default function UserPermissionTab() {
    const [users, setUsers] = useState([]);
    const [permissions, setPermissions] = useState([]);
    const [userPermissions, setUserPermissions] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadingPermissions, setLoadingPermissions] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [revision, setRevision] = useState(0);
    const userId = selectedUser?.user_id;

    /* ===============================
        LOAD USERS + MASTER PERMISSIONS
    =============================== */
    useEffect(() => {
        const controller = new AbortController();
        const options = { signal: controller.signal };
        setLoading(true);
        setError("");
        Promise.all([
            client.get("/users/permissions", options),
            client.get("/permissions", options),
        ])
            .then(([usersRes, permissionsRes]) => {
                if (controller.signal.aborted) return;
                setUsers(usersRes.data);
                setPermissions(permissionsRes.data);
                setSelectedUser(usersRes.data?.[0] || null);
            })
            .catch(() => { if (!controller.signal.aborted) setError("Không tải được danh sách phân quyền."); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [revision]);

    /* ===============================
        LOAD USER EFFECTIVE PERMISSIONS
    =============================== */
    useEffect(() => {
        if (!userId) return undefined;
        const controller = new AbortController();
        setLoadingPermissions(true);
        setUserPermissions([]);
        setError("");
        client.get(`/users/${userId}/permissions`, { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) setUserPermissions(data);
        }).catch(() => { if (!controller.signal.aborted) setError("Không tải được quyền của người dùng."); })
            .finally(() => { if (!controller.signal.aborted) setLoadingPermissions(false); });
        return () => controller.abort();
    }, [userId, revision]);

    if (loading) return <p role="status">Đang tải dữ liệu…</p>;
    if (!selectedUser) return error ? <p className="alert alert-danger" role="alert">{error}{" "}
        <button className="btn btn-link p-0" onClick={() => setRevision((value) => value + 1)}>Thử lại</button></p> : <p>Không có người dùng.</p>;

    const hasPermission = (permissionId) =>
        userPermissions.some(p => p.id === permissionId);

    /* ===============================
        UPDATE USER PERMISSION (CÁ NHÂN)
    =============================== */
    const savePermissions = async (permissionIds, checked) => {
        if (saving || loadingPermissions) return;
        setSaving(true);
        setError("");
        const url = `/users/${userId}/permissions`;
        try {
            if (checked) await client.post(url, { permissionIds });
            else await client.delete(url, { data: { permissionIds } });
            const { data } = await client.get(url);
            setUserPermissions(data);
        } catch {
            setError("Không lưu được thay đổi quyền. Vui lòng thử lại.");
        } finally {
            setSaving(false);
        }
    };

    /* ===============================
        SELECT / UNSELECT ALL (USER)
    =============================== */
    const handleSelectAll = () => {
        const permissionIds = permissions.map(p => p.id);
        const allSelected = permissions.every(p => hasPermission(p.id));
        savePermissions(permissionIds, !allSelected);
    };

    /* ===============================
        RENDER
    =============================== */
    return (
        <div className="row g-3">
            {error && <div className="col-12"><p className="alert alert-danger mb-0" role="alert">{error}{" "}
                <button className="btn btn-link p-0" onClick={() => setRevision((value) => value + 1)}>Tải lại</button></p></div>}
            {/* USERS */}
            <div className="col-md-4">
                <div className="list-group">
                    {users.map(u => (
                        <button
                            key={u.user_id}
                            className={`list-group-item list-group-item-action
                                ${selectedUser.user_id === u.user_id ? "active" : ""}`}
                            onClick={() => setSelectedUser(u)}
                            disabled={saving}
                        >
                            <div className="fw-semibold">{u.username}</div>
                            <small>{u.email}</small>
                            <div className="small text-muted">
                                Vai trò: {u.role?.name}
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* PERMISSIONS */}
            <div className="col-md-8">
                <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="mb-0">
                        Quyền của <span className="text-primary">{selectedUser.username}</span>
                    </h6>
                    <button className="btn btn-sm btn-outline-primary" onClick={handleSelectAll} disabled={loadingPermissions || saving || !permissions.length}>
                        Chọn / Bỏ chọn tất cả
                    </button>
                </div>

                <div className="table-responsive"><table className="table table-bordered align-middle">
                    <thead className="table-light">
                        <tr>
                            <th>Quyền</th>
                            <th className="text-center">Cho phép</th>
                        </tr>
                    </thead>
                    <tbody>
                        {permissions.map(p => {
                            const checked = hasPermission(p.id);

                            return (
                                <tr key={p.id}>
                                    <td>
                                        {p.description || p.code}

                                    </td>
                                    <td className="text-center">
                                        <input
                                            type="checkbox"
                                            className="form-check-input"
                                            checked={checked}
                                            aria-label={p.description || p.code}
                                            disabled={loadingPermissions || saving}
                                            onChange={(e) =>
                                                savePermissions([p.id], e.target.checked)
                                            }
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table></div>
            </div>
        </div>
    );
}
