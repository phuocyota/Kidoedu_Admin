import axios from "axios";
import React, { useCallback, useEffect, useId, useState } from "react";
import Category from "./Category";

const idOf = (c) => c.category_id ?? c.categoryId ?? c.id;
const nameOf = (c) => c.categoryName ?? c.name;

/** Chọn danh mục bằng 1 ô select (nhóm theo danh mục cha); thêm/sửa/xoá danh mục nằm sau nút "Quản lý". */
export default function CategorySelect({ value, onChange, disabled = false, required = false, error }) {
    const id = useId();
    const [roots, setRoots] = useState([]);
    const [status, setStatus] = useState("loading");
    const [manage, setManage] = useState(false);

    const load = useCallback(async () => {
        try {
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/categories`);
            const raw = res.data?.data ?? res.data ?? [];
            setRoots(
                raw
                    .filter((c) => c.parent == null)
                    .map((c) => ({
                        id: idOf(c),
                        name: nameOf(c),
                        children: (c.children ?? []).map((k) => ({ id: idOf(k), name: nameOf(k) })),
                    })),
            );
            setStatus("ready");
        } catch {
            setStatus("error");
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const known = roots.some((r) => r.id === value || r.children.some((k) => k.id === value));

    return (
        <div>
            <label className="form-label" htmlFor={`${id}-cat`}>
                Danh mục{required && <> <span className="text-danger">*</span></>}
            </label>
            <div className="d-flex gap-2">
                <select
                    id={`${id}-cat`}
                    className={`form-select${error ? " is-invalid" : ""}`}
                    aria-required={required || undefined}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-cat-error` : undefined}
                    value={value ?? ""}
                    disabled={disabled || status === "loading"}
                    onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
                >
                    <option value="">{status === "loading" ? "Đang tải…" : "— Chưa chọn —"}</option>
                    {value != null && status === "ready" && !known && <option value={value}>Danh mục #{value}</option>}
                    {roots.map((r) =>
                        r.children.length ? (
                            <optgroup key={r.id} label={r.name}>
                                {r.children.map((k) => (
                                    <option key={k.id} value={k.id}>{k.name}</option>
                                ))}
                            </optgroup>
                        ) : (
                            <option key={r.id} value={r.id}>{r.name}</option>
                        ),
                    )}
                </select>
                <button type="button" className="btn btn-outline-secondary text-nowrap" disabled={disabled}
                    onClick={() => setManage((m) => !m)} aria-expanded={manage}>
                    {manage ? "Đóng" : "Quản lý"}
                </button>
            </div>
            {error && <div id={`${id}-cat-error`} className="small text-danger mt-1">{error}</div>}
            {status === "error" && (
                <div className="small text-danger mt-1" role="alert">
                    Không tải được danh mục.{" "}
                    <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={load}>Thử lại</button>
                </div>
            )}
            {manage && (
                <div className="mt-2">
                    <Category onChange={onChange} onChanged={load} />
                </div>
            )}
        </div>
    );
}
