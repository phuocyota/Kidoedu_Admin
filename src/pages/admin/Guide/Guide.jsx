import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowRight, BarChart3, BookOpen, CreditCard, Images, LayoutDashboard, Lock, MessageSquare,
    Package, Settings, ShoppingBag, TicketPercent, Truck, UserRound, Users, Warehouse,
} from 'lucide-react';
import { PageHeader, SearchField, Toolbar } from '../../../components/admin/AdminUI';
import { hasPermission } from '../../../utils/permission';
import './Guide.css';

const ORDER_FLOW = [
    { label: 'Chờ xác nhận', note: 'Khách vừa đặt hàng' },
    { label: 'Đã xác nhận', note: 'Chọn lô hàng cho từng sản phẩm' },
    { label: 'Đang giao', note: 'Kho bị trừ ở bước này' },
    { label: 'Hoàn tất', note: 'Bấm "Đã giao" ở màn Vận chuyển' },
];

const SECTIONS = [
    {
        id: 'tong-quan', title: 'Tổng quan', icon: LayoutDashboard, path: '/dashboard',
        summary: 'Trang đầu tiên sau khi đăng nhập: doanh thu, số đơn, giá trị trung bình mỗi đơn và tỷ lệ hoàn tất.',
        steps: [
            'Xem 4 chỉ số kinh doanh ở đầu trang.',
            'Đổi khoảng thời gian (mặc định "Toàn thời gian") và trạng thái đơn để xem biểu đồ theo nhu cầu.',
        ],
    },
    {
        id: 'bao-cao', title: 'Báo cáo', icon: BarChart3, path: '/reports', permission: 'report.read',
        summary: 'Báo cáo thu chi theo khoảng ngày và báo cáo kinh doanh theo năm.',
        steps: [
            'Tab "Thu chi": chọn Từ ngày / Đến ngày (mặc định từ đầu tháng đến hôm nay) để xem Tổng thu, Tổng chi và Chênh lệch.',
            'Bảng phiếu có 3 tab Tất cả / Phiếu thu (PT) / Phiếu chi (PC); tìm theo số phiếu, mã đơn, đối tượng.',
            'Phiếu thu tự lấy từ đơn đã thu tiền (thanh toán online thành công, hoặc COD đã Hoàn tất). Phiếu chi tự lấy từ phiếu nhập kho mua hàng.',
            'Tab "Kinh doanh": chọn "Năm báo cáo" để xem doanh thu theo tháng, đơn theo trạng thái, sản phẩm bán chạy và khách chi tiêu nhiều.',
        ],
        tips: ['Đơn đã hủy, đơn COD chưa giao xong và phiếu nhập hàng khách trả không được tính vào thu chi.'],
    },
    {
        id: 'don-hang', title: 'Đơn hàng', icon: ShoppingBag, path: '/orders', permission: 'order.read',
        summary: 'Theo dõi và xử lý toàn bộ đơn hàng. Đây là màn hình dùng nhiều nhất.',
        flow: true,
        steps: [
            'Tìm đơn theo mã đơn (VD: DH0012) hoặc tên khách; lọc theo trạng thái đơn, trạng thái thanh toán, ngày đặt và tổng tiền.',
            'Bấm vào mã đơn để xem chi tiết: người nhận, số điện thoại, địa chỉ, sản phẩm.',
            'Đổi trạng thái ở cột "Trạng thái" (cần quyền cập nhật đơn). Khi chuyển sang "Đã xác nhận", hệ thống yêu cầu chọn lô hàng (giá nhập) cho từng sản phẩm.',
            'Chuyển sang "Đang giao" khi đã bàn giao cho bên vận chuyển; lúc này kho mới bị trừ.',
            'Bấm "Phiếu XK" để in phiếu xuất kho cho đơn.',
            'Bấm "Tạo đơn hàng" để tạo đơn thay khách (đặt qua điện thoại, Zalo…): nhập tên, email, địa chỉ, sản phẩm và phương thức thanh toán.',
        ],
        tips: [
            'Trạng thái chỉ đi theo một chiều: không thể quay lại bước trước. Đơn chỉ hủy được khi còn ở "Chờ xác nhận" hoặc "Đã xác nhận".',
            'Nút "Xoá" chỉ hiện với tài khoản có quyền xóa đơn — hạn chế dùng, nên hủy đơn thay vì xóa.',
        ],
    },
    {
        id: 'khach-hang', title: 'Khách hàng', icon: UserRound, path: '/customers', permission: 'user.read',
        summary: 'Danh sách khách đã mua hàng, kèm số đơn và tổng chi tiêu.',
        steps: [
            'Tìm theo tên, email hoặc số điện thoại; lọc theo loại khách (cá nhân / doanh nghiệp).',
            'Mở chi tiết để xem thông tin liên hệ, địa chỉ giao hàng đã lưu và 10 đơn gần nhất.',
            'Dùng nút sao chép để lấy nhanh thông tin khách khi cần liên hệ.',
        ],
    },
    {
        id: 'san-pham', title: 'Sản phẩm', icon: Package, path: '/products', permission: 'product.read',
        summary: 'Thêm, sửa, ẩn/hiện sản phẩm trên website.',
        steps: [
            'Tìm sản phẩm theo tên; lọc theo danh mục, trạng thái, khoảng giá hoặc người tạo.',
            'Bấm thêm sản phẩm: nhập tên, danh mục, mô tả ngắn, mô tả dài, xuất xứ, hướng dẫn sử dụng, lưu ý và ít nhất 1 biến thể (giá, thuộc tính).',
            'Đánh dấu "Hiển thị" để sản phẩm xuất hiện trên website; "Mới" và "Nổi bật" để đưa lên các khu vực tương ứng ở trang chủ.',
            'Nếu nhập kho ngay khi tạo sản phẩm, bắt buộc chọn nhà cung cấp và ngày nhập.',
        ],
        tips: ['Sản phẩm "Chưa hiển thị" vẫn được lưu nhưng khách không nhìn thấy.'],
    },
    {
        id: 'kho', title: 'Kho', icon: Warehouse, path: '/ware-house', permission: 'inventory.read',
        summary: 'Quản lý tồn kho, nhập/xuất, chuyển kho, kiểm kho và truy xuất lô.',
        steps: [
            'Tổng quan kho / Tồn kho: xem số lượng còn của từng sản phẩm, biến thể.',
            'Nhập kho: tạo phiếu khi nhận hàng từ nhà cung cấp (chọn nhà cung cấp, sản phẩm, số lượng, giá nhập, số lô, hạn dùng).',
            'Xuất kho / Chuyển kho / Điều chỉnh: tạo phiếu tương ứng; mỗi phiếu được đánh số chứng từ tự động.',
            'Chứng từ: xem lại mọi phiếu đã ghi sổ. Nếu phiếu sai, dùng "Đảo chứng từ" (hệ thống ghi một chứng từ ngược) thay vì sửa trực tiếp.',
            'Kiểm kho: tạo phiếu → "Bắt đầu" → nhập số đếm thực tế → "Gửi" → "Hoàn tất kiểm kho" để ghi sổ chênh lệch. Có thể bật "Khoá xuất nhập" trong lúc đếm.',
            'Truy xuất lô: nhập số lô, tên sản phẩm hoặc mã đơn (VD: DH0001) để biết lô nhập từ đâu, đã xuất cho đơn nào. Có thể "Thu hồi" (chặn bán) hoặc "Mở lại" một lô.',
        ],
        tips: ['Tạo phiếu cần thêm quyền tạo phiếu kho; kiểm kho cần quyền kiểm kho.'],
    },
    {
        id: 'nha-cung-cap', title: 'Nhà cung cấp', icon: Truck, path: '/inventory/suppliers', permission: 'inventory.read',
        summary: 'Danh bạ nhà cung cấp của KidoEdu và cửa hàng, dùng khi nhập kho.',
        steps: [
            'Tìm theo tên, số điện thoại hoặc email.',
            'Thêm mới, "Sửa" hoặc "Xoá" nhà cung cấp.',
        ],
    },
    {
        id: 'thanh-toan', title: 'Thanh toán', icon: CreditCard, path: '/payments', permission: 'shipping.payment.read',
        summary: 'Bật / tắt các phương thức thanh toán khách thấy khi đặt hàng: COD, MoMo, VNPay, VietQR.',
        steps: [
            'Gạt công tắc ở cột "Hiển thị cho khách" để bật hoặc tắt một phương thức. Thay đổi có hiệu lực ngay.',
            'Phương thức đã tắt sẽ biến mất khỏi trang thanh toán của khách, và hệ thống từ chối đơn dùng phương thức đó.',
            'Bấm "Xem đơn chờ thanh toán" để mở danh sách đơn chưa thanh toán.',
        ],
        tips: ['Luôn phải còn ít nhất một phương thức đang bật.'],
    },
    {
        id: 'van-chuyen', title: 'Vận chuyển', icon: Truck, path: '/shipping', permission: 'shipping.payment.read',
        summary: 'Danh sách các đơn đang giao, kèm người nhận, số điện thoại và địa chỉ.',
        steps: [
            'Tìm đơn theo mã đơn, tên hoặc email khách.',
            'Bấm vào số điện thoại để gọi người nhận; bấm mã đơn để xem chi tiết.',
            'Khi khách đã nhận hàng, bấm "Đã giao" để chuyển đơn sang Hoàn tất.',
        ],
        tips: ['Đơn COD chưa thanh toán có dòng "Thu hộ khi giao" — nhớ thu tiền khi giao.'],
    },
    {
        id: 'phieu-giam-gia', title: 'Phiếu giảm giá', icon: TicketPercent, path: '/coupons', permission: 'product.create',
        summary: 'Tạo khuyến mãi và voucher cho khách nhập ở trang thanh toán.',
        steps: [
            'Tạo voucher: đặt mã, mức giảm, thời gian áp dụng.',
            'Sửa hoặc xóa khuyến mãi đã hết hạn.',
        ],
    },
    {
        id: 'banner', title: 'Banner', icon: Images, path: '/banners', permission: 'banner.read',
        summary: 'Ảnh quảng cáo ở trang chủ và trang sản phẩm.',
        steps: ['Chọn tab "Trang chủ" hoặc "Sản phẩm", tải ảnh lên, sắp xếp thứ tự hiển thị.'],
    },
    {
        id: 'chatbot', title: 'Kịch bản chatbot', icon: MessageSquare, path: '/chatbotscripts', permission: 'chatbot.create',
        summary: 'Soạn các bước hội thoại tự động của chatbot trên website.',
        steps: [
            'Chọn một bước trong "Các bước trong kịch bản", sửa "Nội dung bot" rồi bấm "Lưu nội dung".',
            'Thêm "Lựa chọn trả lời" và chọn bước tiếp theo ở ô "Điều hướng".',
            'Bấm "Thêm bước" để tạo bước mới; xem kết quả ở "Xem trước chatbot".',
        ],
    },
    {
        id: 'nguoi-dung', title: 'Người dùng & phân quyền', icon: Users, path: '/users', permission: 'user.read',
        summary: 'Tạo tài khoản nhân viên và quyết định ai được làm gì.',
        steps: [
            'Tab tạo tài khoản: nhập họ tên, email, mật khẩu và chọn vai trò; đổi vai trò hoặc xóa tài khoản trong danh sách.',
            'Tab vai trò: tạo nhóm (VD: SUPPORT) và tick các quyền cho nhóm — mọi tài khoản thuộc nhóm nhận quyền đó.',
            'Tab quyền theo người dùng: cấp thêm quyền riêng cho một tài khoản.',
        ],
        tips: [
            'Sau khi đổi quyền, nhân viên cần đăng xuất và đăng nhập lại để quyền mới có hiệu lực.',
            'Không thể xóa vai trò ADMIN hoặc vai trò đang có người dùng.',
        ],
    },
    {
        id: 'cai-dat', title: 'Cài đặt', icon: Settings, path: '/settings', permission: 'system.read',
        summary: 'Cấu hình hệ thống: email gửi xác thực và email nhận thông báo đơn hàng.',
        steps: ['Bấm sửa ở dòng cần đổi, nhập giá trị mới rồi "Lưu". Thay đổi có hiệu lực ngay.'],
        tips: ['Mật khẩu email nên dùng App Password của Gmail, không dùng mật khẩu đăng nhập.'],
    },
];

const normalize = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export default function Guide() {
    const [q, setQ] = useState('');
    const sections = useMemo(() => {
        const term = normalize(q.trim());
        if (!term) return SECTIONS;
        return SECTIONS.filter((s) => normalize([s.title, s.summary, ...(s.steps || []), ...(s.tips || [])].join(' ')).includes(term));
    }, [q]);

    return (
        <>
            <PageHeader
                title="Hướng dẫn sử dụng"
                leading={<BookOpen size={26} aria-hidden="true" />}
                description="Cách dùng từng màn hình trong trang quản trị KidoEdu. Mục có biểu tượng ổ khóa là màn hình tài khoản của bạn chưa được cấp quyền."
            />
            <div className="card kido-guide">
                <Toolbar>
                    <SearchField label="Tìm trong hướng dẫn" placeholder="VD: hủy đơn, nhập kho, voucher…" value={q} onChange={(e) => setQ(e.target.value)} />
                </Toolbar>
                <nav className="kido-guide-toc" aria-label="Mục lục hướng dẫn">
                    {sections.map(({ id, title, icon: Icon, permission }) => (
                        <a key={id} href={`#${id}`} className="kido-guide-chip">
                            <Icon size={15} aria-hidden="true" />{title}
                            {permission && !hasPermission([permission]) && <Lock size={12} aria-label="chưa có quyền" />}
                        </a>
                    ))}
                </nav>
            </div>

            {sections.length === 0 && <div className="card p-4 text-muted">Không tìm thấy nội dung phù hợp.</div>}

            {sections.map(({ id, title, icon: Icon, path, permission, summary, steps, tips, flow }) => {
                const allowed = !permission || hasPermission([permission]);
                return (
                    <section key={id} id={id} className="card kido-guide-section" aria-labelledby={`${id}-title`}>
                        <header className="kido-guide-section-head">
                            <span className="kido-guide-icon"><Icon size={20} aria-hidden="true" /></span>
                            <div className="flex-grow-1">
                                <h2 id={`${id}-title`}>{title}</h2>
                                <p>{summary}</p>
                            </div>
                            {allowed
                                ? <Link to={path} className="btn btn-sm btn-outline-primary">Mở màn hình <ArrowRight size={14} aria-hidden="true" /></Link>
                                : <span className="kido-guide-locked"><Lock size={13} aria-hidden="true" /> Chưa có quyền</span>}
                        </header>
                        {flow && (
                            <ol className="kido-guide-flow" aria-label="Quy trình xử lý đơn hàng">
                                {ORDER_FLOW.map((step) => (
                                    <li key={step.label}><strong>{step.label}</strong><span>{step.note}</span></li>
                                ))}
                            </ol>
                        )}
                        <ol className="kido-guide-steps">
                            {steps.map((s) => <li key={s}>{s}</li>)}
                        </ol>
                        {tips?.length > 0 && (
                            <div className="kido-guide-tips">
                                <strong>Lưu ý</strong>
                                <ul>{tips.map((t) => <li key={t}>{t}</li>)}</ul>
                            </div>
                        )}
                    </section>
                );
            })}

            <div className="card kido-guide-section">
                <h2 className="h6 mb-2">Gặp lỗi hoặc không thấy menu?</h2>
                <ul className="mb-0">
                    <li>Không thấy một mục trên menu trái: tài khoản chưa được cấp quyền — liên hệ quản trị viên.</li>
                    <li>Bị đưa về trang đăng nhập: phiên đăng nhập đã hết hạn, hãy đăng nhập lại.</li>
                    <li>Báo "Thiếu quyền thao tác": bạn được xem nhưng chưa được sửa ở màn hình đó.</li>
                </ul>
            </div>
        </>
    );
}
