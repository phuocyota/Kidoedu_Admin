import React, { useEffect, useMemo, useState } from "react";
import api from "../../../utils/axiosClient";
import "bootstrap/dist/css/bootstrap.min.css";

/* ================== MAIN COMPONENT ================== */
export default function ChatbotScriptManager() {
    const [script, setScript] = useState({});
    const [activeKey, setActiveKey] = useState(null);
    const [previewKey, setPreviewKey] = useState(null);
    const [previewVersion, setPreviewVersion] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [newKey, setNewKey] = useState("");
    const [busy, setBusy] = useState(false);

    /* ---------- Load nodes from backend ---------- */
    useEffect(() => {
        loadNodes();
    }, []);

    const loadNodes = async () => {
        setLoading(true);
        setError("");
        try {
        const res = await api.get("/chatbot/nodes");

        const mapped = {};
        let startKey = null;

        res.data.forEach((n) => {
            mapped[n.key] = {
                id: n.id,
                key: n.key,
                text: n.content,
                isStart: n.isStart,
                options: (n.options || []).map((o) => ({
                    id: o.id,
                    label: o.label,
                    next: o.nextNodeKey,
                    sortOrder: o.sortOrder,
                })),
            };
            if (n.isStart) startKey = n.key;
        });

        setScript(mapped);
        setActiveKey(startKey || Object.keys(mapped)[0]);
        setPreviewKey(startKey || Object.keys(mapped)[0]);
        } catch {
            setError("Không tải được kịch bản chatbot.");
        } finally {
            setLoading(false);
        }
    };

    const nodes = useMemo(() => Object.values(script), [script]);
    const activeNode = script[activeKey];

    /* ---------- NODE CRUD ---------- */
    const updateLocalNode = (updated) => {
        setScript((prev) => ({ ...prev, [updated.key]: updated }));
    };

    const runMutation = async (mutate, fallback) => {
        if (busy) return;
        setBusy(true);
        setError("");
        setNotice("");
        try {
            await mutate();
        } catch (requestError) {
            const message = requestError.response?.data?.message;
            setError(Array.isArray(message) ? message.join(". ") : message || fallback);
        } finally {
            setBusy(false);
        }
    };

    const updateNode = (updated) => {
        return runMutation(async () => {
            await api.put(`/chatbot/nodes/${updated.id}`, { content: updated.text });
            updateLocalNode(updated);
            setNotice("Đã lưu nội dung.");
        }, "Không lưu được nội dung.");
    };

    const setStartNode = (node) => {
        return runMutation(async () => {
            await api.put(`/chatbot/nodes/${node.id}`, { isStart: true });
            setScript((prev) => Object.fromEntries(
                Object.entries(prev).map(([key, step]) => [key, { ...step, isStart: key === node.key }])
            ));
            setPreviewKey(node.key);
            setPreviewVersion((version) => version + 1);
            setNotice(`Đã đặt bước “${node.key}” làm tin nhắn đầu tiên.`);
        }, "Không đặt được tin nhắn đầu tiên.");
    };

    const addNode = (event) => {
        event.preventDefault();
        const key = newKey.trim();
        if (!key || Object.hasOwn(script, key)) {
            setError("Nhập mã bước mới chưa được sử dụng.");
            return;
        }

        return runMutation(async () => {
        const res = await api.post("/chatbot/nodes", {
            key,
            content: "",
        });

        setScript((prev) => ({
            ...prev,
            [key]: {
                id: res.data.id,
                key,
                text: "",
                isStart: false,
                options: [],
            },
        }));

        setActiveKey(key);
        setNewKey("");
        setNotice("Đã thêm bước.");
        if (!previewKey) setPreviewKey(key);
        }, "Không thêm được bước.");
    };

    const deleteNode = (key) => {
        const warning = script[key].isStart
            ? "\nChatbot sẽ trống cho đến khi bạn chọn tin nhắn đầu tiên khác."
            : "";
        if (!window.confirm(`Xóa bước “${key}”?${warning}`)) return;

        return runMutation(async () => {
        await api.delete(`/chatbot/nodes/${script[key].id}`);

        const nextKey = Object.keys(script).find((candidate) => candidate !== key) || null;
        setScript((prev) => {
            const clone = { ...prev };
            delete clone[key];
            return clone;
        });

        setActiveKey(nextKey);
        if (previewKey === key) setPreviewKey(nextKey);
        setPreviewVersion((version) => version + 1);
        setNotice("Đã xóa bước.");
        }, "Không xóa được bước.");
    };

    if (loading) return <div className="p-3" role="status">Đang tải kịch bản…</div>;
    if (error && !nodes.length && error === "Không tải được kịch bản chatbot.") return <div className="p-3 alert alert-danger" role="alert">
        {error} <button className="btn btn-link p-0" onClick={loadNodes}>Thử lại</button>
    </div>;

    return (
        <div className="container-fluid py-3">
            {notice && <p className="alert alert-success" role="status">{notice}</p>}
            {error && <p className="alert alert-danger" role="alert">{error}</p>}
            {nodes.length > 0 && !nodes.some((node) => node.isStart) && (
                <p className="alert alert-warning" role="alert">
                    Khách mở chatbot sẽ không thấy gì. Hãy chọn một bước rồi bấm “Đặt làm tin nhắn đầu tiên”.
                </p>
            )}
            <div className="row g-3">
                {/* ================= SIDEBAR ================= */}
                <div className="col-12 col-xl-3">
                    <div className="border rounded p-2 h-100">
                        <h6 className="fw-bold">Các bước trong kịch bản</h6>
                        <ul className="list-group mb-2">
                            {nodes.map((n) => (
                                <li key={n.key} className="list-group-item p-0 border-0"><button type="button"
                                    className={`list-group-item list-group-item-action ${activeKey === n.key ? "active" : ""
                                        }`}
                                    aria-pressed={activeKey === n.key}
                                    disabled={busy}
                                    onClick={() => setActiveKey(n.key)}
                                    style={{ cursor: "pointer" }}
                                >
                                    {n.key}{n.isStart ? " · Tin nhắn đầu tiên" : ""}
                                </button></li>
                            ))}
                        </ul>
                        <form onSubmit={addNode}>
                            <label className="form-label w-100">Mã bước mới
                                <input className="form-control" value={newKey} onChange={(event) => setNewKey(event.target.value)} required disabled={busy} />
                            </label>
                            <button type="submit" className="btn btn-sm btn-primary w-100" disabled={busy}>Thêm bước</button>
                        </form>
                    </div>
                </div>

                {/* ================= EDITOR ================= */}
                <div className="col-12 col-xl-5">
                    {activeNode && (
                        <NodeEditor
                            key={activeNode.key}
                            node={activeNode}
                            allKeys={Object.keys(script)}
                            onSave={updateNode}
                            onSetStart={setStartNode}
                            onChange={updateLocalNode}
                            runMutation={runMutation}
                            busy={busy}
                            onDelete={deleteNode}
                        />
                    )}
                </div>

                {/* ================= PREVIEW ================= */}
                <div className="col-12 col-xl-4">
                    <ChatbotPreview
                        key={previewVersion}
                        script={script}
                        startKey={previewKey}
                        onRestart={() => {
                            setPreviewKey(activeKey || previewKey);
                            setPreviewVersion((version) => version + 1);
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

/* ================== NODE EDITOR ================== */
function NodeEditor({ node, allKeys, onChange, onDelete, onSave, onSetStart, runMutation, busy }) {
    const [draft, setDraft] = useState(node.text);
    const updateOption = (index, field, value) => runMutation(async () => {
        const opt = node.options[index];
        if (opt[field] === value) return;

        const updatedOptions = node.options.map((o, i) =>
            i === index ? { ...o, [field]: value } : o
        );

        await api.put(`/chatbot/options/${opt.id}`, {
            label: field === "label" ? value : opt.label,
            nextNodeKey: field === "next" ? value : opt.next,
        });
        onChange({ ...node, options: updatedOptions });
    }, "Không lưu được lựa chọn.");

    const addOption = () => runMutation(async () => {
        const res = await api.post("/chatbot/options", {
            nodeId: node.id,
            label: "Option mới",
            nextNodeKey: "",
            sortOrder: node.options.length + 1,
        });

        onChange({
            ...node,
            options: [
                ...node.options,
                {
                    id: res.data.id,
                    label: res.data.label,
                    next: res.data.nextNodeKey,
                },
            ],
        });
    }, "Không thêm được lựa chọn.");

    const removeOption = (i) => runMutation(async () => {
        const opt = node.options[i];
        await api.delete(`/chatbot/options/${opt.id}`);

        onChange({
            ...node,
            options: node.options.filter((_, idx) => idx !== i),
        });
    }, "Không xóa được lựa chọn.");

    return (
        <div className="border rounded p-3 h-100">
            <div className="d-flex justify-content-between align-items-center">
                <h6 className="fw-bold">Chỉnh sửa bước</h6>
                <button
                    className="btn btn-sm btn-outline-danger"
                    disabled={busy}
                    onClick={() => onDelete(node.key)}
                >
                    Xóa bước
                </button>
            </div>

            <div className="mb-2">
                <label className="form-label">Key</label>
                <input className="form-control" value={node.key} disabled />
                {node.isStart ? (
                    <span className="badge bg-success mt-2">Tin nhắn đầu tiên</span>
                ) : (
                    <button type="button" className="btn btn-sm btn-outline-primary mt-2" disabled={busy}
                        onClick={() => onSetStart(node)}>Đặt làm tin nhắn đầu tiên</button>
                )}
            </div>

            <div className="mb-3">
                <label htmlFor="chatbot-step-content" className="form-label">Nội dung bot</label>
                <textarea
                    id="chatbot-step-content"
                    className="form-control"
                    rows={4}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm mt-2" disabled={busy || draft === node.text}
                    onClick={() => onSave({ ...node, text: draft })}>Lưu nội dung</button>
            </div>

            <h6>Lựa chọn trả lời</h6>
            {node.options.map((opt, i) => (
                <div key={opt.id} className="row g-2 align-items-center mb-2">
                    <div className="col-5">
                        <input
                            className="form-control"
                            aria-label={`Nội dung lựa chọn ${i + 1}`}
                            placeholder="Nội dung lựa chọn"
                            key={opt.label}
                            defaultValue={opt.label}
                            disabled={busy}
                            onBlur={(e) =>
                                updateOption(i, "label", e.target.value)
                            }
                        />
                    </div>
                    <div className="col-5">
                        <select
                            className="form-select"
                            aria-label={`Đi đến bước cho lựa chọn ${i + 1}`}
                            disabled={busy}
                            value={opt.next || ""}
                            onChange={(e) =>
                                updateOption(i, "next", e.target.value)
                            }
                        >
                            <option value="">-- Điều hướng --</option>
                            {allKeys.map((k) => (
                                <option key={k} value={k}>
                                    {k}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="col-2">
                        <button
                            className="btn btn-sm btn-outline-danger w-100"
                            aria-label={`Xóa lựa chọn ${i + 1}`}
                            disabled={busy}
                            onClick={() => removeOption(i)}
                        >
                            ✕
                        </button>
                    </div>
                </div>
            ))}

            <button className="btn btn-sm btn-secondary mt-2" disabled={busy} onClick={addOption}>
                Thêm lựa chọn
            </button>
        </div>
    );
}

/* ================== CHATBOT PREVIEW ================== */
function ChatbotPreview({ script, startKey, onRestart }) {
    const [current, setCurrent] = useState(startKey);
    const [history, setHistory] = useState([]);

    useEffect(() => {
        setCurrent(startKey);
        setHistory([]);
    }, [startKey]);

    const node = script[current];
    if (!node) return null;

    const goNext = (nextKey) => {
        if (!nextKey) return;
        setHistory((h) => [...h, current]);
        setCurrent(nextKey);
    };

    const goBack = () => {
        setHistory((h) => {
            if (h.length === 0) return h;
            const prev = h[h.length - 1];
            setCurrent(prev);
            return h.slice(0, -1);
        });
    };

    return (
        <div className="border rounded p-3 h-100">
            <div className="d-flex justify-content-between align-items-center">
                <h6 className="fw-bold">Xem trước chatbot</h6>
                <div className="d-flex gap-2">
                    <button
                        className="btn btn-sm btn-outline-secondary"
                        onClick={goBack}
                        disabled={history.length === 0}
                    >
                        Quay lại
                    </button>
                    <button
                        className="btn btn-sm btn-outline-secondary"
                        onClick={onRestart}
                    >
                        Bắt đầu lại
                    </button>
                </div>
            </div>

            <div className="alert alert-primary mt-3 white-space-pre-line">
                {node.text}
            </div>

            <div className="d-grid gap-2">
                {node.options.map((opt) => (
                    <button
                        key={opt.id}
                        className="btn btn-outline-primary"
                        onClick={() => goNext(opt.next)}
                        disabled={!opt.next}
                    >
                        {opt.label}
                    </button>
                ))}
            </div>

            {/* fallback nếu node cụt */}
            {node.options.length === 0 && (
                <div className="text-muted small mt-3 text-center">
                    ⚠ Node này không có option. Dùng “Trả lại” hoặc “Restart”.
                </div>
            )}
        </div>
    );
}

