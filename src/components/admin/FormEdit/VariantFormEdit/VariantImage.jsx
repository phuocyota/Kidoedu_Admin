import React, { useRef } from "react";
import useImageDrop, { IMAGE_ACCEPT } from "../useImageDrop";
import "../../css/Image.css";

export default function VariantImage({ variant, update }) {
    const fileInputRef = useRef(null);

    const addImage = ([file]) => {
        update({
            imageFile: file,
            imageUrl: URL.createObjectURL(file)
        });
    };

    const { dropHandlers, handleFileChange, isDragging, message } = useImageDrop(addImage);

    return (
        <div className="col-12">
            <div className="form-label fw-bold small">Hình ảnh</div>
            <div className="image-drop-zone d-flex gap-3 align-items-start" {...dropHandlers}>
                <div
                    className="border rounded bg-white d-flex flex-shrink-0 justify-content-center align-items-center"
                    style={{ width: 80, height: 80, overflow: "hidden" }}
                >
                    {variant.imageUrl ? (
                        <img
                            src={variant.imageUrl.startsWith("blob:")
                                ? variant.imageUrl
                                : process.env.REACT_APP_API_URL + variant.imageUrl
                            }
                            alt=""
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                    ) : (
                        <span className="text-muted small">No Img</span>
                    )}
                </div>

                <input
                    type="file"
                    accept={IMAGE_ACCEPT}
                    ref={fileInputRef}
                    hidden
                    onChange={handleFileChange}
                />
                <div className="flex-grow-1">
                    <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        Kéo thả ảnh hoặc bấm để chọn
                    </button>
                    {variant.imageFile && <div className="small text-break">{variant.imageFile.name}</div>}
                </div>
                {isDragging && (
                    <div className="image-drop-overlay" aria-hidden="true"><span>Thả ảnh vào đây</span></div>
                )}
            </div>
            <div className="text-warning-emphasis small" role="status">{message}</div>
        </div>
    );
}
