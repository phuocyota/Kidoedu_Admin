import React, { useEffect, useId, useState } from "react";
import useOptionLibrary from "./useOptionLibrary";
import {
    MAX_COMBOS,
    MAX_OPTIONS,
    comboCount,
    newOption,
    removedDetails,
    visibleRows,
} from "./optionModel";

const shortDate = (v) => (v ? new Date(v).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "");

/* ============================ một nhóm option (tên + giá trị) ============================ */
function OptionEditor({ option, index, library, usedAttributeIds, onPatch, onRemove, disabled }) {
    const id = useId();
    const [name, setName] = useState(option.name);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => setName(option.name), [option.name]);

    const attr = library.selectAttributes.find((a) => a.attributeId === option.attributeId);
    const chosen = new Set(option.values.map((v) => v.optionId));
    const suggestions = (attr?.options ?? []).filter((o) => o.status !== 0 && !chosen.has(o.optionId));
    const nameSuggestions = library.selectAttributes.filter(
        (a) => a.attributeId === option.attributeId || !usedAttributeIds.has(a.attributeId),
    );

    const run = async (fn) => {
        setBusy(true);
        setError("");
        try {
            await fn();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const commitName = () => {
        if (busy || !name.trim() || name.trim() === option.name) return;
        run(async () => {
            const a = await library.ensureAttribute(name);
            if (usedAttributeIds.has(a.attributeId) && a.attributeId !== option.attributeId)
                throw new Error(`Đã có nhóm option "${a.name}"`);
            onPatch({
                attributeId: a.attributeId,
                name: a.name,
                values: a.attributeId === option.attributeId ? option.values : [],
            });
            setName(a.name);
        });
    };

    const addValues = (text) => {
        const labels = String(text).split(",").map((s) => s.trim()).filter(Boolean);
        if (busy || !labels.length || !option.attributeId) return;
        run(async () => {
            const added = [];
            for (const label of labels) {
                const o = await library.ensureOption(option.attributeId, label);
                if (!chosen.has(o.optionId) && !added.some((x) => x.optionId === o.optionId))
                    added.push({ optionId: o.optionId, label: o.label });
            }
            onPatch((cur) => {
                const have = new Set(cur.values.map((v) => v.optionId));
                return { values: [...cur.values, ...added.filter((v) => !have.has(v.optionId))], draft: "" };
            });
        });
    };

    const removeValue = (optionId) => onPatch((cur) => ({ values: cur.values.filter((v) => v.optionId !== optionId) }));

    return (
        <div className="border rounded p-3 mb-2 bg-white">
            <div className="d-flex gap-2 align-items-end">
                <div className="flex-grow-1">
                    <label className="form-label small fw-bold mb-1" htmlFor={`${id}-name`}>
                        Nhóm option {index + 1}
                    </label>
                    <input
                        id={`${id}-name`}
                        className="form-control form-control-sm"
                        list={`${id}-names`}
                        placeholder="VD: Màu sắc, Kích thước…"
                        value={name}
                        disabled={disabled || busy}
                        onChange={(e) => setName(e.target.value)}
                        onBlur={commitName}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                commitName();
                            }
                        }}
                    />
                    <datalist id={`${id}-names`}>
                        {nameSuggestions.map((a) => (
                            <option key={a.attributeId} value={a.name} />
                        ))}
                    </datalist>
                </div>
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={onRemove} disabled={disabled}>
                    Xoá nhóm
                </button>
            </div>

            {option.attributeId && (
                <div className="mt-2">
                    <div className="d-flex flex-wrap gap-1 mb-2">
                        {option.values.map((v) => (
                            <span key={v.optionId} className="badge rounded-pill text-bg-primary d-inline-flex align-items-center gap-1 fs-6 fw-normal">
                                {v.label}
                                <button
                                    type="button"
                                    className="btn-close btn-close-white"
                                    style={{ fontSize: "0.55rem" }}
                                    aria-label={`Bỏ ${v.label}`}
                                    disabled={disabled}
                                    onClick={() => removeValue(v.optionId)}
                                />
                            </span>
                        ))}
                    </div>
                    <input
                        className="form-control form-control-sm"
                        list={`${id}-values`}
                        aria-label={`Thêm giá trị cho ${option.name}`}
                        placeholder="Nhập giá trị rồi Enter (nhiều giá trị cách nhau bằng dấu phẩy)"
                        value={option.draft ?? ""}
                        disabled={disabled || busy}
                        onChange={(e) => {
                            const text = e.target.value;
                            // Chọn từ datalist không bắn Enter → thêm luôn khi khớp đúng một gợi ý.
                            const t = e.nativeEvent?.inputType;
                            const picked = (!t || t === "insertReplacementText") && suggestions.some((o) => o.label === text);
                            onPatch({ draft: text });
                            if (picked) addValues(text);
                        }}
                        onBlur={() => addValues(option.draft ?? "")}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                addValues(option.draft ?? "");
                            }
                        }}
                    />
                    <datalist id={`${id}-values`}>
                        {suggestions.map((o) => (
                            <option key={o.optionId} value={o.label} />
                        ))}
                    </datalist>
                    {suggestions.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mt-2 align-items-center">
                            <span className="small text-muted">Gợi ý:</span>
                            {suggestions.slice(0, 15).map((o) => (
                                <button
                                    key={o.optionId}
                                    type="button"
                                    className="btn btn-sm btn-outline-secondary py-0"
                                    disabled={disabled || busy}
                                    onClick={() => onPatch((cur) => ({ values: [...cur.values, { optionId: o.optionId, label: o.label }] }))}
                                >
                                    + {o.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
            {busy && <div className="small text-muted mt-1">Đang lưu vào thư viện…</div>}
            {error && <div className="small text-danger mt-1" role="alert">{error}</div>}
        </div>
    );
}

/* ============================ bảng option ============================ */
function RowInputs({ name, row, onRow, disabled, extra, promo, barcode }) {
    return (
        <tr className={row.removed ? "opacity-50" : undefined}>
            <td className="fw-semibold">
                {name}
                {promo && row.promoEndAt && row.promoPrice !== "" && (
                    <div className="small text-muted fw-normal">KM đến {shortDate(row.promoEndAt)}</div>
                )}
            </td>
            <td>
                <input type="number" min={0} className="form-control form-control-sm" aria-label={`Giá bán ${name}`}
                    value={row.price} disabled={disabled || row.removed} onChange={(e) => onRow({ price: e.target.value })} />
            </td>
            {promo && (
                <td>
                    <input type="number" min={0} className="form-control form-control-sm" aria-label={`Giá khuyến mãi ${name}`}
                        value={row.promoPrice} disabled={disabled || row.removed} onChange={(e) => onRow({ promoPrice: e.target.value })} />
                </td>
            )}
            {barcode && (
                <td>
                    <input className="form-control form-control-sm" aria-label={`Barcode ${name}`}
                        value={row.barcode} disabled={disabled || row.removed} onChange={(e) => onRow({ barcode: e.target.value })} />
                </td>
            )}
            <td className="text-center">
                <input type="checkbox" className="form-check-input" aria-label={`Đang bán ${name}`}
                    checked={row.active} disabled={disabled || row.removed} onChange={(e) => onRow({ active: e.target.checked })} />
            </td>
            {extra}
        </tr>
    );
}

/* ============================ section ============================ */
/**
 * value: state từ optionModel (emptyOptionsState / stateFromProduct); onChange: setState (nhận updater).
 * promo: hiện giá khuyến mãi + thời gian KM; barcode: hiện cột barcode (form tạo sản phẩm tắt cả hai).
 */
export default function ProductOptionsSection({ value, onChange, disabled = false, promo = true, barcode = true }) {
    const id = useId();
    const library = useOptionLibrary();
    const [bulk, setBulk] = useState({ price: "", promoPrice: "" });

    // Đơn vị mặc định: "Cái" (pcs) hoặc đơn vị đầu tiên.
    useEffect(() => {
        if (value.unitId || !library.units.length) return;
        const def = library.units.find((u) => u.code === "pcs") ?? library.units[0];
        onChange((s) => (s.unitId ? s : { ...s, unitId: def.unitId }));
    }, [value.unitId, library.units, onChange]);

    const patchOption = (key, patch) =>
        onChange((s) => ({
            ...s,
            options: s.options.map((o) => (o.key === key ? { ...o, ...(typeof patch === "function" ? patch(o) : patch) } : o)),
        }));
    const rows = visibleRows(value);
    const setRow = (sig, patch) =>
        onChange((s) => ({ ...s, rows: { ...s.rows, [sig]: { ...(s.rows[sig] ?? { price: "", promoPrice: "", barcode: "", active: true }), ...patch } } }));
    const setLegacy = (key, patch) =>
        onChange((s) => ({ ...s, legacy: s.legacy.map((r) => (r.key === key ? { ...r, ...patch } : r)) }));
    const applyBulk = () =>
        onChange((s) => {
            const patch = {};
            if (bulk.price !== "") patch.price = bulk.price;
            if (bulk.promoPrice !== "") patch.promoPrice = bulk.promoPrice;
            const next = { ...s, rows: { ...s.rows } };
            for (const r of visibleRows(s)) next.rows[r.sig] = { ...r.row, ...patch };
            next.legacy = s.legacy.map((r) => (r.removed ? r : { ...r, ...patch }));
            return next;
        });

    const used = new Set(value.options.map((o) => o.attributeId).filter(Boolean));
    const removed = removedDetails(value);
    const tooMany = comboCount(value.options) > MAX_COMBOS;
    const visibleLegacy = value.legacy;
    const rowCount = rows.length + visibleLegacy.filter((r) => !r.removed).length;

    return (
        <div className="border rounded p-3 bg-light">
            <div className="row g-3 mb-3">
                <div className="col-md-5">
                    <label className="form-label fw-bold small" htmlFor={`${id}-unit`}>Đơn vị tính *</label>
                    <select id={`${id}-unit`} className="form-select form-select-sm" disabled={disabled}
                        value={value.unitId ?? ""} onChange={(e) => onChange((s) => ({ ...s, unitId: e.target.value ? Number(e.target.value) : null }))}>
                        <option value="">— Chọn đơn vị —</option>
                        {library.units.map((u) => (
                            <option key={u.unitId} value={u.unitId}>{u.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="fw-bold small">Option sản phẩm (không bắt buộc)</span>
                {value.options.length < MAX_OPTIONS && (
                    <button type="button" className="btn btn-sm btn-outline-primary" disabled={disabled}
                        onClick={() => onChange((s) => ({ ...s, options: [...s.options, newOption()] }))}>
                        + Thêm nhóm option
                    </button>
                )}
            </div>
            {!value.options.length && (
                <p className="small text-muted mb-2">Không có option: sản phẩm chỉ có 1 loại. Thêm nhóm option (VD: Màu sắc, Kích thước) để bán theo từng màu, size…</p>
            )}
            {value.options.map((o, i) => (
                <OptionEditor key={o.key} option={o} index={i} library={library} disabled={disabled}
                    usedAttributeIds={used}
                    onPatch={(p) => patchOption(o.key, p)}
                    onRemove={() => onChange((s) => ({ ...s, options: s.options.filter((x) => x.key !== o.key) }))} />
            ))}
            {library.loadError && <div className="small text-danger" role="alert">{library.loadError}</div>}
            {!library.canManage && (
                <div className="small text-muted">Bạn chỉ chọn được option có sẵn (cần quyền quản lý thuộc tính để thêm mới).</div>
            )}

            <div className="d-flex flex-wrap gap-2 align-items-end mt-3 mb-2">
                <span className="fw-bold small me-auto">Danh sách option ({rowCount})</span>
                <input type="number" min={0} className="form-control form-control-sm" style={{ width: 130 }} placeholder="Giá bán"
                    aria-label="Giá bán cho tất cả" value={bulk.price} disabled={disabled} onChange={(e) => setBulk((b) => ({ ...b, price: e.target.value }))} />
                {promo && (
                    <input type="number" min={0} className="form-control form-control-sm" style={{ width: 130 }} placeholder="Giá KM"
                        aria-label="Giá khuyến mãi cho tất cả" value={bulk.promoPrice} disabled={disabled} onChange={(e) => setBulk((b) => ({ ...b, promoPrice: e.target.value }))} />
                )}
                <button type="button" className="btn btn-sm btn-outline-primary" disabled={disabled || (bulk.price === "" && bulk.promoPrice === "")} onClick={applyBulk}>
                    Áp dụng cho tất cả
                </button>
            </div>

            {tooMany ? (
                <div className="alert alert-warning py-2 small">
                    {comboCount(value.options)} tổ hợp — tối đa {MAX_COMBOS} option. Hãy bớt giá trị trong các nhóm.
                </div>
            ) : (
                <div className="table-responsive">
                    <table className="table table-sm align-middle bg-white mb-2">
                        <thead>
                            <tr className="small">
                                <th>Option</th>
                                <th style={{ width: 130 }}>Giá bán</th>
                                {promo && <th style={{ width: 130 }}>Giá KM</th>}
                                {barcode && <th style={{ width: 140 }}>Barcode</th>}
                                <th style={{ width: 70 }} className="text-center">Đang bán</th>
                                {visibleLegacy.length > 0 && <th style={{ width: 70 }} />}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((r) => (
                                <RowInputs key={r.sig || "default"} name={r.name} row={r.row} disabled={disabled}
                                    promo={promo} barcode={barcode} onRow={(p) => setRow(r.sig, p)} extra={visibleLegacy.length > 0 ? <td /> : null} />
                            ))}
                            {visibleLegacy.map((r) => (
                                <RowInputs key={r.key} name={`${r.name} (option cũ)`} row={r} disabled={disabled}
                                    promo={promo} barcode={barcode} onRow={(p) => setLegacy(r.key, p)}
                                    extra={
                                        <td>
                                            <button type="button" className={`btn btn-sm ${r.removed ? "btn-outline-secondary" : "btn-outline-danger"}`}
                                                disabled={disabled} onClick={() => setLegacy(r.key, { removed: !r.removed })}>
                                                {r.removed ? "Giữ" : "Xoá"}
                                            </button>
                                        </td>
                                    } />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {promo && (
            <div className="row g-2">
                <div className="col-md-6">
                    <div className="input-group input-group-sm">
                        <span className="input-group-text">KM từ</span>
                        <input type="datetime-local" className="form-control" aria-label="Khuyến mãi bắt đầu" disabled={disabled}
                            value={value.promoStartAt} onChange={(e) => onChange((s) => ({ ...s, promoStartAt: e.target.value }))} />
                    </div>
                </div>
                <div className="col-md-6">
                    <div className="input-group input-group-sm">
                        <span className="input-group-text">đến</span>
                        <input type="datetime-local" className="form-control" aria-label="Khuyến mãi kết thúc" disabled={disabled}
                            value={value.promoEndAt} onChange={(e) => onChange((s) => ({ ...s, promoEndAt: e.target.value }))} />
                    </div>
                </div>
                <div className="col-12 small text-muted">
                    Áp dụng cho các giá KM nhập/sửa lần này. Để trống: bắt đầu ngay, không hết hạn. Xoá giá KM để kết thúc khuyến mãi.
                </div>
            </div>
            )}

            {removed.length > 0 && (
                <div className="alert alert-warning py-2 small mt-2 mb-0">
                    Khi lưu sẽ xoá {removed.length} option: {removed.map((r) => r.name).join(", ")}. Option đã có đơn hàng/kho sẽ được ẩn thay vì xoá.
                </div>
            )}
        </div>
    );
}
