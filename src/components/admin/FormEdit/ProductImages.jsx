import React, { useRef, useState } from 'react';
import SlickSlider from 'react-slick';
import useImageDrop, { IMAGE_ACCEPT } from './useImageDrop';

import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';
import '../css/Image.css';

// react-slick là CJS; vì package "type": "module" nên default import có thể trả về cả object exports
const Slider = SlickSlider.default ?? SlickSlider;

const resolveImageUrl = (src = '') => {
    if (/^(data:|blob:|https?:\/\/)/i.test(src)) return src;
    return `${process.env.REACT_APP_API_URL || ''}${src}`;
};

const readImage = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({
        src: reader.result,
        file,
        altText: file.name.split('.').slice(0, -1).join('.'),
        isPrimary: false,
    });
    reader.onerror = reject;
    reader.onabort = reject;
    reader.readAsDataURL(file);
});

export default function ProductImages({ form, setForm, hideTitle = false }) {
    const [navMain, setNavMain] = useState(null);
    const [navThumb, setNavThumb] = useState(null);
    const fileInputRef = useRef(null);
    const pendingImages = useRef(Promise.resolve());
    const images = Array.isArray(form.images) ? form.images : [];

    const updateImages = (update) => {
        setForm((prev) => ({
            ...prev,
            images: update(Array.isArray(prev.images) ? prev.images : []).map((img, sortOrder) => ({
                src: img.src || img.imageUrl || '',
                altText: img.altText || '',
                isPrimary: img.isPrimary || false,
                file: img.file || undefined,
                publicId: img.publicId || null,
                imageId: img.imageId || null,
                sortOrder,
            })),
        }));
    };

    const handleRemove = (index) => {
        updateImages((currentImages) => {
            const removedImageWasPrimary = currentImages[index]?.isPrimary;
            return currentImages.filter((_, i) => i !== index).map((img, i) => ({
                ...img,
                isPrimary: removedImageWasPrimary ? i === 0 : img.isPrimary,
            }));
        });
    };

    const handleClickUpload = () => fileInputRef.current?.click();

    const addImages = (files) => {
        pendingImages.current = pendingImages.current.then(async () => {
            const results = await Promise.allSettled(files.map(readImage));
            const newImages = results.filter((result) => result.status === 'fulfilled')
                .map((result) => result.value);

            if (newImages.length) {
                updateImages((currentImages) => {
                    const hasPrimary = currentImages.some((img) => img.isPrimary);
                    return [...currentImages, ...newImages].map((img, i) => ({
                        ...img,
                        isPrimary: hasPrimary ? img.isPrimary : i === 0,
                    }));
                });
            }

            const unreadable = files.length - newImages.length;
            return unreadable ? `Không đọc được ${unreadable} ảnh` : '';
        });
        return pendingImages.current;
    };

    const { dropHandlers, handleFileChange, isDragging, message } = useImageDrop(addImages);

    // Đặt ảnh chính
    const setPrimary = (index) => {
        updateImages((currentImages) => currentImages.map((img, i) => ({
            ...img,
            isPrimary: i === index,
        })));

        // thumbnail click → slider chính nhảy theo
        if (navMain?.slickGoTo) {
            navMain.slickGoTo(index);
        }
    };

    /* ===================== slider settings ===================== */
    const mainSettings = {
        arrows: true,
        fade: true,
        dots: false,
        adaptiveHeight: true,
        asNavFor: navThumb,
        ref: setNavMain,
    };

    const thumbSettings = {
        slidesToShow: 5,
        swipeToSlide: true,
        focusOnSelect: true,
        arrows: true,
        infinite: false,
        asNavFor: navMain,
        ref: setNavThumb,
        responsive: [
            { breakpoint: 1200, settings: { slidesToShow: 4 } },
            { breakpoint: 768, settings: { slidesToShow: 3 } },
            { breakpoint: 576, settings: { slidesToShow: 2 } },
        ],
    };

    /* ===================== render ===================== */
    return (
        <div className="image-drop-zone" {...dropHandlers}>
            {!hideTitle && <div className="mb-2 fw-bold">Hình ảnh sản phẩm</div>}

            {/* ================= MAIN SLIDER ================= */}
            <div className="main-slider mb-4">
                {images.length > 0 ? (
                    <Slider {...mainSettings}>
                        {images.map((img, idx) => (
                            <div key={idx} className="text-center px-2">
                                <img
                                    src={resolveImageUrl(img.src || img.imageUrl)}
                                    alt={img.altText || `Ảnh ${idx + 1}`}
                                    className="img-fluid rounded shadow-sm"
                                    style={{
                                        maxHeight: 450,
                                        width: '100%',
                                        objectFit: 'contain',
                                        background: 'var(--kido-card)',
                                    }}
                                />
                            </div>
                        ))}
                    </Slider>
                ) : (
                    <button
                        type="button"
                        className="btn btn-light w-100 border rounded-3 d-flex align-items-center justify-content-center text-muted"
                        style={{ height: '300px' }}
                        onClick={handleClickUpload}
                    >
                        <span className="text-center">
                            <i className="bi bi-image fs-1" aria-hidden="true"></i>
                            <span className="d-block mt-3 fs-5">Kéo thả ảnh hoặc bấm để chọn</span>
                            <span className="d-block mt-3 fs-5">600x600 - 750x750</span>
                        </span>
                    </button>
                )}
            </div>

            {/* ================= FILE INPUT ================= */}
            <input
                type="file"
                multiple
                accept={IMAGE_ACCEPT}
                ref={fileInputRef}
                style={{ display: 'none' }}
                onChange={handleFileChange}
            />

            {images.length > 0 && (
                <div className="thumbnail-section mt-4">
                    <Slider {...thumbSettings} className="thumbnail-slider-big">
                        {images.map((img, idx) => (
                            <div key={idx}>
                                <div className="position-relative rounded-3 overflow-hidden shadow-lg">
                                    <img
                                        src={resolveImageUrl(img.src || img.imageUrl)}
                                        alt={img.altText || `Ảnh ${idx + 1}`}
                                        className="img-fluid rounded-3"
                                        style={{
                                            height: '100px',
                                            width: '100%',
                                            maxWidth: '420px',
                                            objectFit: 'cover',
                                            border: img.isPrimary
                                                ? '5px solid var(--kido-primary)'
                                                : '3px solid var(--kido-control-line)',
                                            boxShadow:
                                                '0 8px 25px rgba(var(--kido-text-rgb), .15)',
                                            transition: 'all 0.3s ease',
                                            cursor: 'pointer',
                                        }}
                                        onClick={() => setPrimary(idx)}
                                        onMouseEnter={(e) =>
                                            (e.target.style.transform =
                                                'translateY(-4px)')
                                        }
                                        onMouseLeave={(e) =>
                                            (e.target.style.transform =
                                                'translateY(0)')
                                        }
                                    />

                                    {img.isPrimary && (
                                        <div
                                            className="position-absolute bottom-0 start-0 end-0 bg-primary text-white text-center py-2 rounded-bottom"
                                            style={{
                                                fontWeight: 'bold',
                                                fontSize: '14px',
                                            }}
                                        >
                                            Ảnh chính
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleRemove(idx);
                                        }}
                                        className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0 m-2 shadow"
                                        style={{
                                            width: '36px',
                                            height: '36px',
                                            fontSize: '18px',
                                        }}
                                    >
                                        ×
                                    </button>
                                </div>
                            </div>
                        ))}
                    </Slider>

                    <div className="text-center mt-4">
                        <button
                            type="button"
                            className="btn btn-outline-primary px-2 py-1 mb-2"
                            onClick={handleClickUpload}
                        >
                            Kéo thả ảnh hoặc bấm để chọn
                        </button>
                    </div>
                </div>
            )}
            {isDragging && (
                <div className="image-drop-overlay" aria-hidden="true"><span>Thả ảnh vào đây</span></div>
            )}
            <div className="text-warning-emphasis small" role="status">{message}</div>
        </div>
    );
}
