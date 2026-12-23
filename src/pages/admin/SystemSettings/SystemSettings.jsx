import { brandColor } from '../../../layouts/admin/brandColors';
import React, { useEffect, useMemo, useState } from "react";
import api from "../../../utils/axiosClient";
import {
    ThemeProvider,
    createTheme,
    ScopedCssBaseline,
    Box,
    AppBar,
    Toolbar,
    Typography,
    IconButton,
    Paper,
    Table,
    TableHead,
    TableRow,
    TableCell,
    TableBody,
    Button,
    TextField,
    Switch,
    Snackbar,
    Tooltip,
    Divider,
    CircularProgress,
} from "@mui/material";
import { Sun, Moon, Save, Edit, Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";

// ---------------------------
// System Settings Dashboard
// - MUI theme (light/dark)
// - Icons (lucide-react)
// - Inline edit with animation
// - Snackbar toasts
// ---------------------------

function Row({ k, v, onSave }) {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState(v ?? "");
    const [show, setShow] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => setValue(v ?? ""), [v]);

    return (
        <TableRow hover>
            <TableCell sx={{ width: 260, fontWeight: 700 }}>
                {k === "MAIL_USER_SENT"
                    ? "Email gửi xác thực"
                    : k === "MAIL_USER"
                        ? "Email nhận thông báo"
                        : k === "MAIL_PASS_SENT"
                            ? "Mật khẩu email gửi xác thực"
                            : k === "MAIL_PASS" ? "Mật khẩu email nhận thông báo" : k
                }
            </TableCell>

            <TableCell>
                {!editing ? (
                    <Box display="flex" alignItems="center" gap={2}>
                        <Box sx={{ maxWidth: 680, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {k.toLowerCase().includes("pass") && !show ? "••••••••••" : value}
                        </Box>

                        <Box display="flex" gap={1}>
                            {k.toLowerCase().includes("pass") && (
                                <Tooltip title={show ? "Hide" : "Show"}>
                                    <IconButton size="small" onClick={() => setShow(s => !s)}>
                                        {show ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </IconButton>
                                </Tooltip>
                            )}

                            <Button
                                variant="contained"
                                size="small"
                                aria-label={`Sửa ${k}`}
                                startIcon={<Edit size={14} />}
                                onClick={() => setEditing(true)}
                            >
                                Sửa
                            </Button>
                        </Box>
                    </Box>
                ) : (
                    <Box display="flex" gap={1} alignItems="center">
                        <TextField
                            size="small"
                            inputProps={{ "aria-label": `Giá trị ${k}` }}
                            type={k.toLowerCase().includes("pass") ? "password" : "text"}
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            disabled={saving}
                        />

                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: "spring", stiffness: 300 }}
                        >
                            <Button
                                size="small"
                                variant="contained"
                                color="success"
                                startIcon={<Save size={14} />}
                                disabled={saving}
                                onClick={async () => {
                                    setSaving(true);
                                    if (await onSave(k, value)) {
                                        setEditing(false);
                                        setShow(false);
                                    }
                                    setSaving(false);
                                }}
                            >
                                {saving ? "Đang lưu…" : "Lưu"}
                            </Button>
                        </motion.div>

                        <Button
                            size="small"
                            variant="outlined"
                            disabled={saving}
                            onClick={() => {
                                setEditing(false);
                                setValue(v ?? "");
                                setShow(false);
                            }}
                        >
                            Hủy
                        </Button>
                    </Box>
                )}
            </TableCell>
        </TableRow>
    );
}

export default function SystemSettingsDashboard() {
    const [darkMode, setDarkMode] = useState(false);
    const [settings, setSettings] = useState([]);
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState(null);

    const theme = useMemo(
        () =>
            createTheme({
                palette: {
                    mode: darkMode ? "dark" : "light",
                    ...(darkMode ? {
                        primary: { main: "#81d7c4" },
                        background: { default: "#122434" },
                    } : {
                        primary: { main: brandColor('primary'), dark: brandColor('primary-hover'), contrastText: brandColor('card') },
                        background: { default: brandColor('bg'), paper: brandColor('card') },
                        text: { primary: brandColor('text'), secondary: brandColor('muted') },
                        divider: brandColor('line'),
                        success: { main: brandColor('success') },
                        warning: { main: brandColor('warning') },
                        error: { main: brandColor('danger') },
                    }),
                },
                typography: { fontFamily: "Inter, system-ui, sans-serif" },
                shape: { borderRadius: 10 },
                components: {
                    ...(!darkMode && {
                        MuiButtonBase: { styleOverrides: { root: { '&.Mui-focusVisible': { outline: '2px solid var(--kido-primary)', outlineOffset: 2 } } } },
                        MuiOutlinedInput: { styleOverrides: { notchedOutline: { borderColor: brandColor('control-line') } } },
                        MuiTypography: { styleOverrides: { h5: { color: brandColor('sidebar') }, h6: { color: brandColor('sidebar') } } },
                    }),
                    MuiButton: { styleOverrides: { root: { textTransform: "none", fontWeight: 650 }, ...(!darkMode && { outlined: { borderColor: brandColor('primary') } }) } },
                    MuiTableCell: { styleOverrides: { head: { fontWeight: 700 } } },
                    MuiPaper: {
                        styleOverrides: {
                            root: { borderRadius: 12 },
                        },
                    },
                },
            }),
        [darkMode]
    );

    const load = async () => {
        setLoading(true);
        try {
            const res = await api.get('/settings');
            setSettings(res.data);
        } catch (err) {
            console.error(err);
            setToast({ type: "error", text: "Không thể tải settings" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const handleSave = async (key, value) => {
        setToast({ type: "info", text: `Đang lưu ${key}...` });

        try {
            await api.put(`/settings/${encodeURIComponent(key)}`, { value });
            setSettings(prev => prev.map(s => (s.key === key ? { ...s, value } : s)));
            setToast({ type: "success", text: `Đã lưu ${key}` });
            return true;
        } catch (err) {
            console.error(err);
            setToast({ type: "error", text: `Lưu thất bại ${key}` });
            return false;
        }
    };

    return (
        <ThemeProvider theme={theme}>
            <ScopedCssBaseline>

            <Box sx={{ minHeight: "100vh", bgcolor: "background.default", pb: 6 }}>
                <AppBar position="static" color="transparent" elevation={0} sx={{ mb: 3 }}>
                    <Toolbar>
                        <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 700 }}>
                            Cài đặt hệ thống
                        </Typography>

                        <Box display="flex" alignItems="center" gap={1} mr={2}>
                            <Typography variant="body2" sx={{ mr: 1 }}>
                                {darkMode ? "Tối" : "Sáng"}
                            </Typography>
                            <Switch checked={darkMode} onChange={() => setDarkMode(d => !d)} />
                        </Box>

                        <Tooltip title="Reload settings">
                            <IconButton onClick={load}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M21 12a9 9 0 10-2.8 6.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                            </IconButton>
                        </Tooltip>
                    </Toolbar>
                </AppBar>

                <Box maxWidth="1100px" mx="auto" px={2}>
                    <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
                        <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                            <Box>
                                <Typography variant="h5" sx={{ fontWeight: 800 }}>Thiết lập hệ thống</Typography>
                                <Typography variant="body2" color="text.secondary">Quản lý cấu hình: MAIL_USER, MAIL_PASS, MAIL_NOTIFY...</Typography>
                            </Box>

                            <Box display="flex" gap={2} alignItems="center">
                                <Box display="flex" alignItems="center" gap={1}>
                                    {darkMode ? <Moon size={18} /> : <Sun size={18} />}
                                    <Typography variant="caption" color="text.secondary">Theme</Typography>
                                </Box>

                            </Box>
                        </Box>

                        <Divider sx={{ mb: 2 }} />

                        {loading ? (
                            <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
                        ) : (
                            <Box sx={{ overflowX: "auto" }}><Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 700 }}>Cấu hình</TableCell>
                                        <TableCell sx={{ fontWeight: 700 }}>Giá trị</TableCell>
                                    </TableRow>
                                </TableHead>

                                <TableBody>
                                    {settings.map(s => (
                                        <Row key={s.key} k={s.key} v={s.value} onSave={handleSave} />
                                    ))}
                                </TableBody>
                            </Table></Box>
                        )}

                        <Box mt={2}>
                            <Typography variant="caption" color="text.secondary">Lưu ý: MAIL_PASS nên là App Password. Thay đổi có hiệu lực ngay.</Typography>
                        </Box>
                    </Paper>

                </Box>

                <Snackbar
                    open={Boolean(toast)}
                    autoHideDuration={3000}
                    onClose={() => setToast(null)}
                    message={toast?.text}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                />
            </Box>
            </ScopedCssBaseline>
        </ThemeProvider>
    );
}
