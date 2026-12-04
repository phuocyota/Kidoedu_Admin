// Mô hình "tùy chọn → biến thể" cho form sản phẩm admin (thuần JS, không phụ thuộc React).
// Mỗi tùy chọn = một thuộc tính SELECT trong thư viện BE (attributes), mỗi giá trị = attribute_options.
// Biến thể (product detail) = một tổ hợp giá trị; khoá tổ hợp (sig) không phụ thuộc thứ tự tùy chọn.

export const MAX_OPTIONS = 3;
export const MAX_COMBOS = 200;
export const DEFAULT_ROW_NAME = "Mặc định";

let seq = 0;
export const newKey = () => `k${Date.now().toString(36)}${(++seq).toString(36)}`;

// draft: chữ đang gõ trong ô giá trị nhưng chưa thêm (để validate không báo sai "chưa có giá trị").
export const newOption = () => ({ key: newKey(), attributeId: null, name: "", values: [], draft: "" });

const emptyRow = () => ({ price: "", promoPrice: "", barcode: "", active: true });

export const emptyOptionsState = (unitId = null) => ({
    unitId,
    origUnitId: null,
    options: [],
    rows: {},
    legacy: [],
    promoStartAt: "",
    promoEndAt: "",
});

export const sigOf = (pairs) =>
    pairs.map((p) => `${p.attributeId}:${p.optionId}`).sort().join("|");

export function cartesian(lists) {
    return lists.reduce((acc, list) => acc.flatMap((prefix) => list.map((x) => [...prefix, x])), [[]]);
}

const activeOptions = (options) => options.filter((o) => o.attributeId && o.values.length);

/** Số tổ hợp sẽ sinh (để chặn trước khi render bảng quá lớn). */
export const comboCount = (options) =>
    activeOptions(options).reduce((n, o) => n * o.values.length, 1);

/** Các dòng biến thể đang hiển thị: tổ hợp của tùy chọn; không có tùy chọn → 1 dòng mặc định. */
export function visibleRows(state) {
    const opts = activeOptions(state.options);
    if (!opts.length && state.legacy.length) return [];
    if (comboCount(state.options) > MAX_COMBOS) return [];
    const lists = opts.map((o) =>
        o.values.map((v) => ({ attributeId: o.attributeId, optionId: v.optionId, label: v.label })),
    );
    return cartesian(lists).map((pairs) => {
        const sig = sigOf(pairs);
        const row = state.rows[sig] ?? emptyRow();
        return {
            sig,
            pairs,
            name: pairs.length ? pairs.map((p) => p.label).join(" / ") : row.name || DEFAULT_ROW_NAME,
            row,
        };
    });
}

/** Biến thể đã lưu sẽ bị xoá khi lưu (tổ hợp không còn, hoặc biến thể cũ bị bỏ). */
export function removedDetails(state) {
    const shown = new Set(visibleRows(state).map((r) => r.sig));
    const fromRows = Object.entries(state.rows)
        .filter(([sig, r]) => r.productDetailId && !shown.has(sig))
        .map(([, r]) => ({ productDetailId: r.productDetailId, name: r.name }));
    const fromLegacy = state.legacy
        .filter((r) => r.removed)
        .map((r) => ({ productDetailId: r.productDetailId, name: r.name }));
    return [...fromRows, ...fromLegacy];
}

// ---------------------------------------------------------------- giá
const time = (v) => (v ? new Date(v).getTime() : null);

/** Giá đang áp dụng theo loại: base = giá đã bắt đầu, chưa kết thúc, mới nhất; promo = chưa kết thúc (kể cả hẹn trước). */
export function currentPrice(prices = [], type, now = Date.now()) {
    const ofType = prices.filter((p) => p.priceType === type);
    const open = ofType.filter((p) => time(p.endAt) == null || time(p.endAt) > now);
    const pool =
        type === "base"
            ? open.filter((p) => (time(p.startAt) ?? 0) <= now)
            : open;
    const pick = (list) =>
        list.reduce((best, p) => (!best || (time(p.startAt) ?? 0) >= (time(best.startAt) ?? 0) ? p : best), null);
    return pick(pool) ?? (type === "base" ? pick(ofType) : null);
}

const priceStr = (p) => (p == null || p.price == null ? "" : String(Number(p.price)));

function rowFromDetail(d) {
    const base = currentPrice(d.prices, "base");
    const promo = currentPrice(d.prices, "promo");
    const row = {
        productDetailId: d.productDetailId ?? d.variantId,
        name: d.name ?? d.variantName ?? "",
        price: priceStr(base),
        promoPrice: priceStr(promo),
        promoStartAt: promo?.startAt ?? null,
        promoEndAt: promo?.endAt ?? null,
        barcode: d.barcode ?? "",
        active: Number(d.status ?? 1) === 1,
    };
    return { ...row, orig: { price: row.price, promoPrice: row.promoPrice, barcode: row.barcode, active: row.active } };
}

const selectAttrs = (d) =>
    (Array.isArray(d.attributes) ? d.attributes : []).filter(
        (a) => a.dataType === "SELECT" && a.optionId != null,
    );

/** Dựng state từ sản phẩm đã có (GET /products/:id). */
export function stateFromProduct(product, fallbackUnitId = null) {
    const details = (product?.variants ?? []).filter((d) => !d.deletedAt);
    const union = new Map(); // attributeId → { name, set of attr ids }
    for (const d of details)
        for (const a of selectAttrs(d))
            if (!union.has(a.attributeId)) union.set(a.attributeId, { name: a.name, values: new Map() });
    const ids = [...union.keys()].sort((x, y) => x - y).join(",");
    const isOptionDetail = (d) => {
        const own = selectAttrs(d).map((a) => a.attributeId).sort((x, y) => x - y).join(",");
        return own !== "" && own === ids;
    };

    const state = emptyOptionsState(null);
    const optionDetails = details.filter(isOptionDetail);
    for (const d of optionDetails) {
        const pairs = selectAttrs(d);
        for (const a of pairs) union.get(a.attributeId).values.set(a.optionId, a.label ?? String(a.value));
        state.rows[sigOf(pairs)] = rowFromDetail(d);
    }
    if (optionDetails.length) {
        state.options = [...union.entries()].map(([attributeId, o]) => ({
            key: newKey(),
            attributeId,
            name: o.name,
            values: [...o.values.entries()].map(([optionId, label]) => ({ optionId, label })),
        }));
    }
    const rest = details.filter((d) => !isOptionDetail(d));
    if (!optionDetails.length && rest.length === 1) state.rows[""] = rowFromDetail(rest[0]);
    else state.legacy = rest.map((d) => ({ ...rowFromDetail(d), key: newKey(), removed: false }));

    const unitId = details.map((d) => d.unitId ?? d.unit?.unitId).find((u) => u != null) ?? fallbackUnitId;
    state.unitId = unitId == null ? null : Number(unitId);
    state.origUnitId = details.length ? state.unitId : null;
    return state;
}

// ---------------------------------------------------------------- kiểm tra & payload
const isMoney = (v) => v !== "" && v != null && Number.isFinite(Number(v)) && Number(v) >= 0;

export function validateOptionsState(state) {
    if (!state.unitId) return "Chọn đơn vị tính";
    for (const o of state.options) {
        if (!o.attributeId) return "Có nhóm option chưa đặt tên — đặt tên hoặc xoá nhóm đó";
        const draft = String(o.draft ?? "").trim();
        if (draft) return `Nhóm option "${o.name}": giá trị "${draft}" chưa được thêm — bấm Enter để thêm hoặc xoá chữ đó`;
        if (!o.values.length)
            return `Nhóm option "${o.name}" chưa có giá trị nào — nhập giá trị rồi bấm Enter (hoặc chọn gợi ý), hoặc xoá nhóm`;
    }
    if (comboCount(state.options) > MAX_COMBOS) return `Tối đa ${MAX_COMBOS} option — bớt giá trị trong các nhóm`;
    const rows = [
        ...visibleRows(state).map((r) => ({ name: r.name, ...r.row })),
        ...state.legacy.filter((r) => !r.removed),
    ];
    if (!rows.length) return "Sản phẩm phải có ít nhất 1 option";
    for (const r of rows) {
        // Giá không bắt buộc khi tạo; giá đã lưu thì không xoá được (chỉ đổi).
        if (r.price === "" && r.orig?.price) return `${r.name}: không để trống giá bán đã có`;
        if (r.price !== "" && !isMoney(r.price)) return `${r.name}: giá bán phải từ 0 trở lên`;
        if (r.promoPrice !== "" && r.price === "") return `${r.name}: nhập giá bán trước khi nhập giá khuyến mãi`;
        if (r.promoPrice !== "" && !isMoney(r.promoPrice)) return `${r.name}: giá khuyến mãi không hợp lệ`;
        if (r.promoPrice !== "" && Number(r.promoPrice) >= Number(r.price))
            return `${r.name}: giá khuyến mãi phải thấp hơn giá bán`;
    }
    if (state.promoStartAt && state.promoEndAt && new Date(state.promoEndAt) <= new Date(state.promoStartAt))
        return "Thời gian kết thúc khuyến mãi phải sau thời gian bắt đầu";
    return null;
}

const iso = (local) => (local ? new Date(local).toISOString() : undefined);

function detailPayload(state, row, { name, pairs }) {
    const isNew = !row.productDetailId;
    const orig = row.orig ?? {};
    const d = isNew ? { name, attributes: pairs.map(({ attributeId, optionId }) => ({ attributeId, optionId })) } : { productDetailId: row.productDetailId };

    if (isNew || state.unitId !== state.origUnitId) d.unitId = state.unitId;
    const barcode = String(row.barcode ?? "").trim();
    if (isNew ? barcode : barcode !== String(orig.barcode ?? "").trim()) d.barcode = barcode || null;
    if (isNew || row.active !== orig.active) d.status = row.active ? 1 : 0;

    const prices = [];
    if (row.price !== "" && (isNew || Number(row.price) !== Number(orig.price)))
        prices.push({ priceType: "base", price: Number(row.price) });
    const promoTimes = Boolean(state.promoStartAt || state.promoEndAt);
    if (row.promoPrice !== "") {
        if (isNew || Number(row.promoPrice) !== Number(orig.promoPrice) || orig.promoPrice === "" || promoTimes)
            prices.push({
                priceType: "promo",
                price: Number(row.promoPrice),
                ...(state.promoStartAt ? { startAt: iso(state.promoStartAt) } : {}),
                ...(state.promoEndAt ? { endAt: iso(state.promoEndAt) } : {}),
            });
    }
    if (!isNew && orig.promoPrice !== "" && (row.promoPrice === "" || prices.some((p) => p.priceType === "promo")))
        d.endPromo = true;
    if (prices.length) d.prices = prices;
    return d;
}

/** → { details: DetailInput[] cho BE (variants), removeIds: productDetailId cần xoá } */
export function buildDetailsPayload(state) {
    const details = [];
    for (const r of visibleRows(state)) details.push(detailPayload(state, r.row, r));
    for (const r of state.legacy.filter((x) => !x.removed))
        details.push(detailPayload(state, r, { name: r.name, pairs: [] }));
    return {
        details: details.filter((d) => !d.productDetailId || Object.keys(d).length > 1),
        removeIds: removedDetails(state).map((r) => r.productDetailId),
    };
}
