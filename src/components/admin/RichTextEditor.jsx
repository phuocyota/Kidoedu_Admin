import React, { useRef, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Quill from "quill";
import "quill/dist/quill.snow.css";
import "./RichTextEditor.css";

const sizes = ["12px", "14px", "16px", "18px", "20px", "24px", "32px"];
const SizeStyle = Quill.import("attributors/style/size");
SizeStyle.whitelist = sizes;
Quill.register(SizeStyle, true);

const tableActions = [
  ["insertRowAbove", "Thêm hàng trên"],
  ["insertRowBelow", "Thêm hàng dưới"],
  ["insertColumnLeft", "Thêm cột trái"],
  ["insertColumnRight", "Thêm cột phải"],
  ["deleteRow", "Xóa hàng"],
  ["deleteColumn", "Xóa cột"],
  ["deleteTable", "Xóa bảng"],
];

const RichTextEditor = ({ value, onChange, isOpen }) => {
  const editorRef = useRef(null);
  const quillRef = useRef(null);
  const lastHtml = useRef(null);
  const cursor = useRef(0);
  const rowsRef = useRef(null);
  const columnsRef = useRef(null);
  const [toolbar, setToolbar] = useState(null);
  const [showPanel, setShowPanel] = useState(false);
  const [inTable, setInTable] = useState(false);

  useEffect(() => {
    if (!editorRef.current || quillRef.current) return;

    const quill = new Quill(editorRef.current, {
      theme: "snow",
      modules: {
        table: true,
        toolbar: [
          [{ header: [1, 2, false] }],
          [{ size: [false, ...sizes] }],
          ["bold", "italic", "underline"],
          ["link", "image"],
          ["clean"],
        ],
      },
    });

    quillRef.current = quill;
    const container = quill.getModule("toolbar").container;
    setToolbar(container);
    const sizeLabel = container.querySelector(".ql-size .ql-picker-label");
    sizeLabel.setAttribute("aria-label", "Cỡ chữ");
    container.querySelectorAll(".ql-size .ql-picker-item").forEach((item) => {
      item.setAttribute("aria-label", item.dataset.value || "Cỡ chữ");
    });

    // editor-change bao gồm cả các lần Quill di chuyển con trỏ ở chế độ silent.
    const table = quill.getModule("table");
    quill.on("editor-change", (event, range) => {
      const selection = event === "selection-change" ? range : quill.getSelection();
      if (selection) cursor.current = selection.index;
      setInTable(Boolean(table.getTable(selection)[0]));
      const size = sizeLabel.dataset.value;
      sizeLabel.setAttribute("aria-label", size ? `Cỡ chữ ${size}` : "Cỡ chữ");
    });

    quill.on("text-change", () => {
      lastHtml.current = quill.root.innerHTML;
      onChange(lastHtml.current);
    });
  }, []);

  useEffect(() => {
    const quill = quillRef.current;
    if (quill && value && value !== lastHtml.current && value !== quill.root.innerHTML) {
      cursor.current = 0;
      quill.clipboard.dangerouslyPasteHTML(value);
    }
  }, [value]);

  // ⭐ TỰ ĐỘNG RESET KHI MODAL ĐÓNG
  useEffect(() => {
    if (isOpen === false && quillRef.current) {
      setShowPanel(false);
      cursor.current = 0;
      quillRef.current.setContents([]);
      onChange("");
    }
  }, [isOpen]);

  const insertTable = () => {
    const rows = rowsRef.current;
    const columns = columnsRef.current;
    if (!rows.reportValidity() || !columns.reportValidity()) return;

    const quill = quillRef.current;
    quill.setSelection(cursor.current, 0, Quill.sources.SILENT);
    quill.getModule("table").insertTable(rows.valueAsNumber, columns.valueAsNumber);
    setShowPanel(false);
  };

  return (
    <div className="rich-text-editor">
      {toolbar && createPortal(
        <>
          <button
            type="button"
            className="ql-table"
            title="Tạo khung (bảng)"
            aria-label="Tạo khung (bảng)"
            aria-expanded={showPanel}
            onClick={() => setShowPanel((open) => !open)}
          >
            <svg viewBox="0 0 18 18" aria-hidden="true">
              <rect className="ql-stroke" x="2" y="3" width="14" height="12" />
              <path className="ql-stroke ql-thin" d="M2 7h14M2 11h14M9 3v12" />
            </svg>
          </button>
          {showPanel && (
            <div
              className="table-tools"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.stopPropagation();
                  insertTable();
                }
              }}
            >
              {/* Chỉ kiểm tra kích thước khi chèn bảng, tách khỏi form sản phẩm. */}
              <label>
                Số hàng <input ref={rowsRef} form="" type="number" min="1" max="20" defaultValue="3" required />
              </label>
              <label>
                Số cột <input ref={columnsRef} form="" type="number" min="1" max="10" defaultValue="2" required />
              </label>
              <button type="button" onClick={insertTable}>Chèn</button>
            </div>
          )}
          {inTable && (
            <div className="table-tools">
              {tableActions.map(([method, label]) => (
                <button
                  key={method}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => quillRef.current.getModule("table")[method]()}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </>,
        toolbar
      )}
      <div ref={editorRef} />
    </div>
  );
};

export default RichTextEditor;
