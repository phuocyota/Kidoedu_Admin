import React, { useEffect, useId, useState } from "react";
import api from "../../../utils/axiosClient";

const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const same = (a, b) => norm(a).toLocaleLowerCase("vi") === norm(b).toLocaleLowerCase("vi");

/**
 * Highlight = tag (VD "Bán chạy"). value: mảng tên tag; onChange(mảngMới).
 * Gõ rồi Enter để thêm tag mới (được lưu vào thư viện khi lưu sản phẩm); bấm "+ tag" để gắn tag có sẵn.
 */
export default function HighlightTagsInput({ value = [], onChange, disabled = false, label = "Highlight" }) {
    const id = useId();
    const [library, setLibrary] = useState([]);
    const [text, setText] = useState("");

    useEffect(() => {
        let alive = true;
        api.get("/tags")
            .then((res) => alive && setLibrary(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
            .catch(() => alive && setLibrary([]));
        return () => {
            alive = false;
        };
    }, []);

    const add = (raw) => {
        const name = norm(raw);
        if (!name) return;
        if (!value.some((t) => same(t, name))) {
            const known = library.find((t) => same(t.name, name));
            onChange([...value, known ? known.name : name]);
        }
        setText("");
    };
    const remove = (name) => onChange(value.filter((t) => t !== name));

    const keyword = norm(text).toLocaleLowerCase("vi");
    const suggestions = library
        .filter((t) => !value.some((v) => same(v, t.name)))
        .filter((t) => !keyword || t.name.toLocaleLowerCase("vi").includes(keyword))
        .slice(0, 20);

    return (
        <div>
            <label className="form-label" htmlFor={`${id}-input`}>{label}</label>
            {value.length > 0 && (
                <div className="d-flex flex-wrap gap-1 mb-2">
                    {value.map((name) => (
                        <span key={name} className="badge rounded-pill text-bg-warning d-inline-flex align-items-center gap-1 fs-6 fw-normal">
                            {name}
                            <button type="button" className="btn-close" style={{ fontSize: "0.55rem" }}
                                aria-label={`Bỏ tag ${name}`} disabled={disabled} onClick={() => remove(name)} />
                        </span>
                    ))}
                </div>
            )}
            <input
                id={`${id}-input`}
                className="form-control"
                placeholder="Gõ tag rồi Enter, VD: Bán chạy"
                value={text}
                disabled={disabled}
                maxLength={100}
                onChange={(e) => setText(e.target.value)}
                onBlur={() => add(text)}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        add(text);
                    }
                }}
            />
            {suggestions.length > 0 && (
                <div className="d-flex flex-wrap gap-1 mt-2 align-items-center">
                    <span className="small text-muted">Tag có sẵn:</span>
                    {suggestions.map((t) => (
                        <button key={t.id} type="button" className="btn btn-sm btn-outline-secondary py-0"
                            disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={() => add(t.name)}>
                            + {t.name}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
