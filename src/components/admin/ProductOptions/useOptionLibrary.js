import { useCallback, useEffect, useRef, useState } from "react";
import api from "../../../utils/axiosClient";
import { hasPermission } from "../../../utils/permission";

const unwrap = (res) => res?.data?.data ?? res?.data;
const same = (a, b) => String(a ?? "").trim().toLocaleLowerCase("vi") === String(b ?? "").trim().toLocaleLowerCase("vi");
const errorText = (err, fallback) => {
    const m = err?.response?.data?.message;
    return Array.isArray(m) ? m.join(". ") : m || err?.message || fallback;
};

/**
 * Thư viện gợi ý tùy chọn: thuộc tính SELECT (+ giá trị) và đơn vị tính từ BE.
 * Tên/giá trị mới nhập được lưu vào thư viện để lần sau gợi ý lại.
 */
export default function useOptionLibrary() {
    const [attributes, setAttributes] = useState([]);
    const [units, setUnits] = useState([]);
    const [loadError, setLoadError] = useState("");
    const attrsRef = useRef([]);
    const canManage = hasPermission(["product.attribute.manage"]);

    const putAttr = useCallback((attr) => {
        const next = [...attrsRef.current.filter((a) => a.attributeId !== attr.attributeId), attr];
        attrsRef.current = next;
        setAttributes(next);
        return attr;
    }, []);

    const reloadAttributes = useCallback(async () => {
        const list = unwrap(await api.get("/attributes", { params: { status: 1 } })) ?? [];
        attrsRef.current = list;
        setAttributes(list);
        return list;
    }, []);

    useEffect(() => {
        let alive = true;
        Promise.all([reloadAttributes(), api.get("/units").then(unwrap)])
            .then(([, us]) => alive && setUnits((us ?? []).filter((u) => u.status === 1)))
            .catch((err) => alive && setLoadError(errorText(err, "Không tải được thư viện option")));
        return () => {
            alive = false;
        };
    }, [reloadAttributes]);

    /** Tìm thuộc tính theo tên; chưa có thì tạo (kiểu SELECT). */
    const ensureAttribute = useCallback(
        async (rawName) => {
            const name = String(rawName ?? "").trim();
            if (!name) throw new Error("Nhập tên nhóm option");
            const found = attrsRef.current.find((a) => same(a.name, name));
            if (found?.dataType === "SELECT") return found;
            if (!canManage)
                throw new Error(found ? `"${found.name}" không dùng được làm nhóm option` : "Bạn không có quyền thêm nhóm option mới, hãy chọn từ gợi ý");
            if (found) {
                try {
                    return putAttr(unwrap(await api.patch(`/attributes/${found.attributeId}`, { dataType: "SELECT" })));
                } catch {
                    throw new Error(`"${found.name}" đang dùng cho thông số kỹ thuật, hãy đặt tên khác`);
                }
            }
            try {
                return putAttr(unwrap(await api.post("/attributes", { name, dataType: "SELECT" })));
            } catch (err) {
                if (err?.response?.status === 409) {
                    const again = (await reloadAttributes()).find((a) => same(a.name, name) && a.dataType === "SELECT");
                    if (again) return again;
                }
                throw new Error(errorText(err, "Không tạo được nhóm option"));
            }
        },
        [canManage, putAttr, reloadAttributes],
    );

    /** Tìm giá trị trong thuộc tính theo nhãn; chưa có thì thêm vào thư viện. */
    const ensureOption = useCallback(
        async (attributeId, rawLabel) => {
            const label = String(rawLabel ?? "").trim();
            if (!label) throw new Error("Nhập giá trị");
            const attr = attrsRef.current.find((a) => a.attributeId === attributeId);
            const found = attr?.options?.find((o) => same(o.label, label) || same(o.value, label));
            if (found) {
                if (found.status === 0) throw new Error(`"${found.label}" đã ngừng dùng`);
                return found;
            }
            if (!canManage) throw new Error("Bạn không có quyền thêm giá trị mới, hãy chọn từ gợi ý");
            try {
                const opt = unwrap(await api.post(`/attributes/${attributeId}/options`, { label }));
                if (attr) putAttr({ ...attr, options: [...(attr.options ?? []), opt] });
                return opt;
            } catch (err) {
                if (err?.response?.status === 409) {
                    const fresh = putAttr(unwrap(await api.get(`/attributes/${attributeId}`)));
                    const again = fresh.options?.find((o) => same(o.label, label) || same(o.value, label));
                    if (again) return again;
                    throw new Error(`Giá trị gần giống "${label}" đã có trong thư viện, hãy chọn từ gợi ý`);
                }
                throw new Error(errorText(err, "Không thêm được giá trị"));
            }
        },
        [canManage, putAttr],
    );

    return {
        selectAttributes: attributes.filter((a) => a.dataType === "SELECT" && a.status !== 0),
        units,
        loadError,
        canManage,
        ensureAttribute,
        ensureOption,
    };
}
