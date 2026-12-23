import React, { useCallback, useEffect, useId, useState } from "react";
import api from "../../../utils/axiosClient";
import { hasPermission } from "../../../utils/permission";

export default function BrandSelect({ value, onChange, disabled = false, currentName }) {
    const id = useId();
    const [brands, setBrands] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const canAdd = hasPermission(["product.attribute.manage"]);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const res = await api.get("/brands");
            setBrands(res.data);
        } catch (err) {
            setLoadError(err.response?.data?.message || "Không tải được thương hiệu.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const create = async () => {
        if (!name.trim() || saving || disabled) return;
        setSaving(true);
        setError("");
        try {
            const res = await api.post("/brands", { name: name.trim() });
            onChange(res.data.id);
            setName("");
            setAdding(false);
            await load();
        } catch (err) {
            const message = err.response?.data?.message;
            setError(Array.isArray(message) ? message.join(". ") : message || "Không tạo được thương hiệu.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <label className="form-label" htmlFor={id}>Thương hiệu</label>
            <div className="d-flex gap-2">
                <select
                    id={id}
                    className="form-select"
                    value={value ?? ""}
                    disabled={disabled || loading || saving || !!loadError}
                    onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
                >
                    <option value="">— Không có —</option>
                    {value != null && !brands.some((b) => b.id === value) && (
                        <option value={value}>{currentName || `Thương hiệu #${value}`}</option>
                    )}
                    {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                {canAdd && (
                    <button type="button" className="btn btn-outline-secondary text-nowrap"
                        disabled={disabled || loading || saving} aria-expanded={adding}
                        onClick={() => { setAdding(!adding); setError(""); }}>
                        {adding ? "Đóng" : "Thêm"}
                    </button>
                )}
            </div>
            {loadError && (
                <div className="small text-danger mt-1" role="alert">
                    {loadError}{" "}
                    <button type="button" className="btn btn-link btn-sm p-0 align-baseline"
                        disabled={disabled || saving} onClick={load}>Thử lại</button>
                </div>
            )}
            {canAdd && adding && (
                <div className="mt-2">
                    <div className="d-flex gap-2">
                        <input
                            className="form-control form-control-sm"
                            aria-label="Tên thương hiệu"
                            placeholder="Tên thương hiệu"
                            value={name}
                            disabled={disabled || saving}
                            onChange={(e) => setName(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key !== "Enter") return;
                                e.preventDefault();
                                if (!e.nativeEvent.isComposing) create();
                            }}
                        />
                        <button type="button" className="btn btn-sm btn-primary"
                            disabled={disabled || saving || !name.trim()} onClick={create}>
                            Tạo
                        </button>
                    </div>
                    {error && <div className="small text-danger mt-1" role="alert">{error}</div>}
                </div>
            )}
        </div>
    );
}
