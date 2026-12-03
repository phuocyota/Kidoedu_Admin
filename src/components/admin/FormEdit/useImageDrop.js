import { useRef, useState } from 'react';

export const IMAGE_ACCEPT = 'image/*';

export default function useImageDrop(addImages) {
    const dragDepth = useRef(0);
    const [isDragging, setIsDragging] = useState(false);
    const [message, setMessage] = useState('');

    const selectFiles = async (fileList) => {
        const files = Array.from(fileList);
        if (!files.length) return;

        const images = files.filter((file) => file.type.startsWith('image/'));
        const ignored = files.length - images.length;
        const notice = ignored ? `Đã bỏ qua ${ignored} file không phải ảnh` : '';
        setMessage(notice);

        if (images.length) {
            const error = await addImages(images);
            if (error) setMessage([notice, error].filter(Boolean).join('. '));
        }
    };

    const dropHandlers = {
        onDragEnter(event) {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            dragDepth.current += 1;
            if (dragDepth.current === 1) setIsDragging(true);
        },
        onDragOver(event) {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
        },
        onDragLeave() {
            if (dragDepth.current === 0) return;
            dragDepth.current -= 1;
            if (dragDepth.current === 0) setIsDragging(false);
        },
        onDrop(event) {
            event.preventDefault();
            dragDepth.current = 0;
            setIsDragging(false);
            selectFiles(event.dataTransfer.files);
        },
    };

    const handleFileChange = (event) => {
        selectFiles(event.currentTarget.files);
        event.currentTarget.value = '';
    };

    return { dropHandlers, handleFileChange, isDragging, message };
}
