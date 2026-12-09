# Copyright (c) 2026 Niyredra All rights reserved.
#
# @date: 12/08/2026, 02:35 PM
# @author: Niyredra <Astroline_kamu@outlook.com>
#
# https://niyredra.com
#
# 在下Niyredra，全宇宙最凶狠的龙！
# 嗷～

"""
NyxCube-50 多屏独立检测、绿点激光笔跨屏控鼠与闭环自校准引擎

核心特性（原生支持单屏与双屏/多屏夹角桌面）：
1. 每块物理显示器独立建图（MonitorCalibrationState）：
   - 桌面双屏往往呈 V 型夹角，不能共用同一平面单应矩阵；
   - 本引擎为每块显示器独立维护：摄像头 4 角框 quad、单应矩阵 H、120° 广角二次畸变残差多项式、
     实时视觉伺服偏置 servo_bias 与 5×3 空间校准锚点库；
   - 激光照到哪块显示器，系统自动识别所在屏幕并无缝切换目标显示器驱动 Windows 鼠标。
2. 三种建图方式（抗深色 IDE 主题与白色桌面反光）：
   - 一键双屏/单屏主动光标信标自校准（推荐）：使用与绿激光光谱正交的纯品红（#FF00FF）光标信标依次扫过各屏幕 5 点，
     完全不受深色主题、白桌/白键盘干扰，且自动适配任意摄像头旋转（含 180° 倒置）；
   - 按屏手动点选 4 角（分别框选屏 #1 / 屏 #2）；
   - 自动检屏（用于单屏快速冷启动）。
3. 实时「显示器光标 ↔ 绿点激光」闭环自校准：
   - 同框观测当前屏幕上的真实光标位置与绿点位置，结合 40ms 延迟补偿的 OS 光标坐标，
     实时计算偏差 Δ(dx, dy)px 并自动收敛伺服偏置与全局单应/畸变参数，持久化至 `host/recordings/laser_calibration.json`。
"""

from __future__ import annotations

import ctypes
import json
import math
import os
import sys
import threading
import time
from collections import deque
from pathlib import Path
from typing import Any

import cv2
import numpy as np

IS_WINDOWS = sys.platform == "win32"


# ==============================================================================
# Windows 原生多屏几何与光标控制（免额外依赖，支持 Per-Monitor DPI V2）
# ==============================================================================
class _POINT(ctypes.Structure):
    _fields_ = [("x", ctypes.c_long), ("y", ctypes.c_long)]


class _RECT(ctypes.Structure):
    _fields_ = [
        ("left", ctypes.c_long),
        ("top", ctypes.c_long),
        ("right", ctypes.c_long),
        ("bottom", ctypes.c_long),
    ]


class _MONITORINFO(ctypes.Structure):
    _fields_ = [
        ("cbSize", ctypes.c_uint),
        ("rcMonitor", _RECT),
        ("rcWork", _RECT),
        ("dwFlags", ctypes.c_uint),
    ]


def _init_windows_dpi_awareness() -> None:
    if not IS_WINDOWS:
        return
    try:
        ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    except Exception:
        try:
            ctypes.windll.shcore.SetProcessDpiAwareness(2)
        except Exception:
            try:
                ctypes.windll.user32.SetProcessDPIAware()
            except Exception:
                pass


class WinMouseController:
    """跨平台安全封装的宿主机多屏枚举与鼠标位置读写器（Windows 原生 User32 实现）"""

    def __init__(self) -> None:
        _init_windows_dpi_awareness()
        self.monitors: list[dict[str, Any]] = self.refresh_monitors()

    def refresh_monitors(self) -> list[dict[str, Any]]:
        if not IS_WINDOWS:
            self.monitors = [
                {"index": 0, "name": "显示器 #1（默认 · 1920×1080）", "left": 0, "top": 0, "width": 1920, "height": 1080, "primary": True}
            ]
            return list(self.monitors)

        u32 = ctypes.windll.user32
        found: list[dict[str, Any]] = []

        monitor_enum_proc = ctypes.WINFUNCTYPE(
            ctypes.c_int,
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.POINTER(_RECT),
            ctypes.c_longlong,
        )

        def _cb(hmon: int, _hdc: int, _lprect: Any, _lparam: int) -> int:
            info = _MONITORINFO()
            info.cbSize = ctypes.sizeof(_MONITORINFO)
            if u32.GetMonitorInfoW(ctypes.c_void_p(hmon), ctypes.byref(info)):
                r = info.rcMonitor
                is_primary = bool(info.dwFlags & 1)
                found.append(
                    {
                        "left": int(r.left),
                        "top": int(r.top),
                        "width": int(r.right - r.left),
                        "height": int(r.bottom - r.top),
                        "primary": is_primary,
                    }
                )
            return 1

        try:
            u32.EnumDisplayMonitors(None, None, monitor_enum_proc(_cb), 0)
        except Exception:
            pass

        if not found:
            w = int(u32.GetSystemMetrics(0)) or 1920
            h = int(u32.GetSystemMetrics(1)) or 1080
            found.append({"left": 0, "top": 0, "width": w, "height": h, "primary": True})

        found.sort(key=lambda m: (0 if m["primary"] else 1, m["left"], m["top"]))
        out: list[dict[str, Any]] = []
        for idx, m in enumerate(found):
            tag = "主屏" if m["primary"] else f"副屏 {idx}"
            out.append(
                {
                    "index": idx,
                    "name": f"显示器 #{idx + 1}（{tag} · {m['width']}×{m['height']}）",
                    **m,
                }
            )
        self.monitors = out
        return list(out)

    def get_monitor(self, index: int) -> dict[str, Any]:
        if not self.monitors:
            self.refresh_monitors()
        if 0 <= index < len(self.monitors):
            return self.monitors[index]
        return self.monitors[0]

    def find_monitor_at(self, abs_x: float, abs_y: float) -> dict[str, Any] | None:
        for m in self.monitors:
            if m["left"] <= abs_x < m["left"] + m["width"] and m["top"] <= abs_y < m["top"] + m["height"]:
                return m
        return None

    def get_cursor_pos(self) -> tuple[int, int]:
        if not IS_WINDOWS:
            return 0, 0
        pt = _POINT()
        if ctypes.windll.user32.GetCursorPos(ctypes.byref(pt)):
            return int(pt.x), int(pt.y)
        return 0, 0

    def set_cursor_pos(self, x: int, y: int) -> bool:
        if not IS_WINDOWS:
            return False
        return bool(ctypes.windll.user32.SetCursorPos(int(x), int(y)))


# ==============================================================================
# 穿透点击品红光标信标（纯 Win32 GDI 分层窗口，零焦点干扰，与绿激光光谱正交）
# ==============================================================================
class WinCursorBeacon:
    """在真实 OS 光标周围绘制高对比品红（#FF00FF）镂空圆环，点击穿透、不抢焦点"""

    def __init__(self, mouse: WinMouseController) -> None:
        self._mouse = mouse
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._visible: bool = False
        self._large: bool = False
        self._pos: tuple[int, int] = (0, 0)
        self._ready: bool = False

    def start(self) -> None:
        if not IS_WINDOWS:
            return
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run_loop, name="nyxcube-cursor-beacon", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=1.5)

    def update(self, visible: bool, pos: tuple[int, int] | None = None, large: bool = False) -> None:
        with self._lock:
            self._visible = bool(visible)
            self._large = bool(large)
            if pos is not None:
                self._pos = (int(pos[0]), int(pos[1]))

    def is_visible(self) -> bool:
        with self._lock:
            return self._visible and self._ready

    def _run_loop(self) -> None:
        if not IS_WINDOWS:
            return
        try:
            from ctypes import wintypes

            user32 = ctypes.windll.user32
            gdi32 = ctypes.windll.gdi32
            kernel32 = ctypes.windll.kernel32

            WNDPROC = ctypes.WINFUNCTYPE(
                ctypes.c_longlong,
                wintypes.HWND,
                wintypes.UINT,
                wintypes.WPARAM,
                wintypes.LPARAM,
            )

            class WNDCLASSEXW(ctypes.Structure):
                _fields_ = [
                    ("cbSize", wintypes.UINT),
                    ("style", wintypes.UINT),
                    ("lpfnWndProc", WNDPROC),
                    ("cbClsExtra", ctypes.c_int),
                    ("cbWndExtra", ctypes.c_int),
                    ("hInstance", wintypes.HINSTANCE),
                    ("hIcon", wintypes.HICON),
                    ("hCursor", wintypes.HANDLE),
                    ("hbrBackground", wintypes.HBRUSH),
                    ("lpszMenuName", wintypes.LPCWSTR),
                    ("lpszClassName", wintypes.LPCWSTR),
                    ("hIconSm", wintypes.HICON),
                ]

            class PAINTSTRUCT(ctypes.Structure):
                _fields_ = [
                    ("hdc", wintypes.HDC),
                    ("fErase", wintypes.BOOL),
                    ("rcPaint", _RECT),
                    ("fRestore", wintypes.BOOL),
                    ("fIncUpdate", wintypes.BOOL),
                    ("rgbReserved", ctypes.c_byte * 32),
                ]

            class MSG(ctypes.Structure):
                _fields_ = [
                    ("hwnd", wintypes.HWND),
                    ("message", wintypes.UINT),
                    ("wParam", wintypes.WPARAM),
                    ("lParam", wintypes.LPARAM),
                    ("time", wintypes.DWORD),
                    ("pt", _POINT),
                ]

            user32.DefWindowProcW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
            user32.DefWindowProcW.restype = ctypes.c_longlong
            user32.RegisterClassExW.argtypes = [ctypes.POINTER(WNDCLASSEXW)]
            user32.RegisterClassExW.restype = wintypes.ATOM
            user32.CreateWindowExW.argtypes = [
                wintypes.DWORD,
                wintypes.LPCWSTR,
                wintypes.LPCWSTR,
                wintypes.DWORD,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_int,
                wintypes.HWND,
                wintypes.HMENU,
                wintypes.HINSTANCE,
                wintypes.LPVOID,
            ]
            user32.CreateWindowExW.restype = wintypes.HWND
            user32.SetLayeredWindowAttributes.argtypes = [
                wintypes.HWND,
                wintypes.COLORREF,
                ctypes.c_ubyte,
                wintypes.DWORD,
            ]
            user32.SetWindowPos.argtypes = [
                wintypes.HWND,
                wintypes.HWND,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_int,
                wintypes.UINT,
            ]
            user32.BeginPaint.argtypes = [wintypes.HWND, ctypes.POINTER(PAINTSTRUCT)]
            user32.BeginPaint.restype = wintypes.HDC
            user32.EndPaint.argtypes = [wintypes.HWND, ctypes.POINTER(PAINTSTRUCT)]
            user32.FillRect.argtypes = [wintypes.HDC, ctypes.POINTER(_RECT), wintypes.HBRUSH]
            user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
            user32.InvalidateRect.argtypes = [wintypes.HWND, ctypes.POINTER(_RECT), wintypes.BOOL]
            user32.DestroyWindow.argtypes = [wintypes.HWND]
            user32.PeekMessageW.argtypes = [ctypes.POINTER(MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT, wintypes.UINT]
            user32.TranslateMessage.argtypes = [ctypes.POINTER(MSG)]
            user32.DispatchMessageW.argtypes = [ctypes.POINTER(MSG)]
            gdi32.CreateSolidBrush.argtypes = [wintypes.COLORREF]
            gdi32.CreateSolidBrush.restype = wintypes.HBRUSH
            gdi32.CreatePen.argtypes = [ctypes.c_int, ctypes.c_int, wintypes.COLORREF]
            gdi32.CreatePen.restype = wintypes.HANDLE
            gdi32.SelectObject.argtypes = [wintypes.HDC, wintypes.HANDLE]
            gdi32.SelectObject.restype = wintypes.HANDLE
            gdi32.DeleteObject.argtypes = [wintypes.HANDLE]
            gdi32.GetStockObject.argtypes = [ctypes.c_int]
            gdi32.GetStockObject.restype = wintypes.HANDLE
            gdi32.Ellipse.argtypes = [wintypes.HDC, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int]
            kernel32.GetModuleHandleW.argtypes = [wintypes.LPCWSTR]
            kernel32.GetModuleHandleW.restype = wintypes.HINSTANCE

            WM_PAINT = 0x000F
            WS_POPUP = 0x80000000
            WS_EX_LAYERED = 0x00080000
            WS_EX_TRANSPARENT = 0x00000020
            WS_EX_TOPMOST = 0x00000008
            WS_EX_TOOLWINDOW = 0x00000080
            WS_EX_NOACTIVATE = 0x08000000
            LWA_COLORKEY = 0x00000001
            SW_HIDE = 0
            SW_SHOWNOACTIVATE = 4
            HWND_TOPMOST = wintypes.HWND(-1)
            SWP_NOACTIVATE = 0x0010
            SWP_SHOWWINDOW = 0x0040
            PS_SOLID = 0
            NULL_BRUSH = 5
            PM_REMOVE = 0x0001

            COLOR_KEY = 0x00000000
            COLOR_MAGENTA = 0x00FF00FF

            bg_brush = gdi32.CreateSolidBrush(COLOR_KEY)
            mag_brush = gdi32.CreateSolidBrush(COLOR_MAGENTA)
            null_brush = gdi32.GetStockObject(NULL_BRUSH)

            win_size = 84
            state_large = [False]

            def _wnd_proc(hwnd: int, msg: int, wparam: int, lparam: int) -> int:
                if msg == WM_PAINT:
                    ps = PAINTSTRUCT()
                    hdc = user32.BeginPaint(hwnd, ctypes.byref(ps))
                    rc = _RECT(0, 0, win_size, win_size)
                    user32.FillRect(hdc, ctypes.byref(rc), bg_brush)

                    c = win_size // 2
                    if state_large[0]:
                        pen = gdi32.CreatePen(PS_SOLID, 7, COLOR_MAGENTA)
                        old_pen = gdi32.SelectObject(hdc, pen)
                        old_br = gdi32.SelectObject(hdc, null_brush)
                        gdi32.Ellipse(hdc, c - 28, c - 28, c + 28, c + 28)
                        gdi32.SelectObject(hdc, mag_brush)
                        gdi32.Ellipse(hdc, c - 10, c - 10, c + 10, c + 10)
                        gdi32.SelectObject(hdc, old_br)
                        gdi32.SelectObject(hdc, old_pen)
                        gdi32.DeleteObject(pen)
                    else:
                        pen = gdi32.CreatePen(PS_SOLID, 5, COLOR_MAGENTA)
                        old_pen = gdi32.SelectObject(hdc, pen)
                        old_br = gdi32.SelectObject(hdc, null_brush)
                        gdi32.Ellipse(hdc, c - 18, c - 18, c + 18, c + 18)
                        gdi32.SelectObject(hdc, old_br)
                        gdi32.SelectObject(hdc, old_pen)
                        gdi32.DeleteObject(pen)

                    user32.EndPaint(hwnd, ctypes.byref(ps))
                    return 0
                return user32.DefWindowProcW(hwnd, msg, wparam, lparam)

            wnd_proc_ref = WNDPROC(_wnd_proc)
            hinst = kernel32.GetModuleHandleW(None)
            cls_name = f"NyxCubeLaserBeacon_{os.getpid()}_{id(self)}"

            wc = WNDCLASSEXW()
            wc.cbSize = ctypes.sizeof(WNDCLASSEXW)
            wc.lpfnWndProc = wnd_proc_ref
            wc.hInstance = hinst
            wc.lpszClassName = cls_name
            user32.RegisterClassExW(ctypes.byref(wc))

            ex_style = WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE
            hwnd = user32.CreateWindowExW(
                ex_style,
                cls_name,
                "",
                WS_POPUP,
                -200,
                -200,
                win_size,
                win_size,
                None,
                None,
                hinst,
                None,
            )
            if not hwnd:
                return

            user32.SetLayeredWindowAttributes(hwnd, COLOR_KEY, 255, LWA_COLORKEY)
            self._ready = True
            last_vis = False
            last_pos = (-9999, -9999)
            last_large = False
            msg = MSG()

            while not self._stop.is_set():
                while user32.PeekMessageW(ctypes.byref(msg), hwnd, 0, 0, PM_REMOVE):
                    user32.TranslateMessage(ctypes.byref(msg))
                    user32.DispatchMessageW(ctypes.byref(msg))

                with self._lock:
                    vis = self._visible
                    large = self._large

                if vis:
                    cx, cy = self._mouse.get_cursor_pos()
                    tx = cx - win_size // 2
                    ty = cy - win_size // 2
                    if large != last_large:
                        state_large[0] = large
                        last_large = large
                        user32.InvalidateRect(hwnd, None, True)
                    if (not last_vis) or (tx != last_pos[0]) or (ty != last_pos[1]):
                        user32.SetWindowPos(
                            hwnd,
                            HWND_TOPMOST,
                            tx,
                            ty,
                            win_size,
                            win_size,
                            SWP_NOACTIVATE | SWP_SHOWWINDOW,
                        )
                        if not last_vis:
                            user32.ShowWindow(hwnd, SW_SHOWNOACTIVATE)
                            user32.InvalidateRect(hwnd, None, True)
                        last_vis = True
                        last_pos = (tx, ty)
                elif last_vis:
                    user32.ShowWindow(hwnd, SW_HIDE)
                    last_vis = False

                time.sleep(0.015)

            user32.DestroyWindow(hwnd)
            gdi32.DeleteObject(bg_brush)
            gdi32.DeleteObject(mag_brush)
        except Exception as exc:
            print(f"[LaserBeacon] 光标信标窗口初始化失败（将自动降级为无信标模式）: {exc}")
        finally:
            self._ready = False


# ==============================================================================
# 1 秒主动多屏 ArUco 阵标识屏覆盖窗（纯 Win32 GDI，零外部依赖，免疫窗户/斜拍/半入镜）
# ==============================================================================
ARUCO_GRID_COLS = 4
ARUCO_GRID_ROWS = 3
ARUCO_MARKERS_PER_MONITOR = ARUCO_GRID_COLS * ARUCO_GRID_ROWS  # 12 个/屏（支持最多 4 屏共 48 ID）


def build_monitor_aruco_board(
    monitor_index: int,
    width: int,
    height: int,
) -> tuple[np.ndarray, dict[int, np.ndarray]]:
    """
    为指定显示器生成一张 4×3 ArUco 4x4 (DICT_4X4_50) 满屏校准图（BGR）与每个 ID 对应的 4 角屏幕像素坐标：
    - 显示器 #0 使用 ID 0..11，显示器 #1 使用 ID 12..23，依此类推
    - 哪怕镜头大斜角只拍到半块屏幕，只要露出 ≥2 个码（8 个角点）即可 0.8s 内完成单应+广角畸变建图
    """
    aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    # 柔白亮灰底色，提供超高黑白对比度同时不刺眼
    canvas = np.full((height, width, 3), 242, dtype=np.uint8)
    cell_w = width / float(ARUCO_GRID_COLS)
    cell_h = height / float(ARUCO_GRID_ROWS)
    marker_sz = int(round(min(cell_w, cell_h) * 0.62))
    marker_sz = max(72, min(320, marker_sz))

    id_base = int(monitor_index) * ARUCO_MARKERS_PER_MONITOR
    corners_map: dict[int, np.ndarray] = {}

    for r in range(ARUCO_GRID_ROWS):
        for c in range(ARUCO_GRID_COLS):
            mid = id_base + r * ARUCO_GRID_COLS + c
            if mid >= 50:
                continue
            cx = int(round((c + 0.5) * cell_w))
            cy = int(round((r + 0.5) * cell_h))
            x0 = max(12, min(width - marker_sz - 12, cx - marker_sz // 2))
            y0 = max(12, min(height - marker_sz - 12, cy - marker_sz // 2))
            x1 = x0 + marker_sz
            y1 = y0 + marker_sz

            # 纯白静默区外框，确保复杂环境光下极速检出
            pad = max(10, marker_sz // 10)
            cv2.rectangle(
                canvas,
                (max(0, x0 - pad), max(0, y0 - pad)),
                (min(width - 1, x1 + pad), min(height - 1, y1 + pad)),
                (255, 255, 255),
                -1,
            )
            m_gray = cv2.aruco.generateImageMarker(aruco_dict, mid, marker_sz)
            canvas[y0:y1, x0:x1] = cv2.cvtColor(m_gray, cv2.COLOR_GRAY2BGR)
            # OpenCV detectMarkers 角点顺序严格为 [TL, TR, BR, BL]
            corners_map[mid] = np.array(
                [
                    [float(x0), float(y0)],
                    [float(x1 - 1), float(y0)],
                    [float(x1 - 1), float(y1 - 1)],
                    [float(x0), float(y1 - 1)],
                ],
                dtype=np.float64,
            )

    # 顶部极简文字提示
    cv2.putText(
        canvas,
        f"NYXCUBE ACTIVE CALIBRATION - MONITOR #{monitor_index + 1} (HOLD STILL ~1s)",
        (28, 34),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.75,
        (60, 70, 90),
        2,
        cv2.LINE_AA,
    )
    return canvas, corners_map


class WinArucoFlashOverlay:
    """跨多屏极速闪现 ArUco 校准图层的纯 Win32 顶层窗口（零依赖、自动关闭）"""

    def __init__(self) -> None:
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def show_async(self, monitor_boards: list[tuple[dict[str, Any], np.ndarray]], duration_sec: float = 0.95) -> None:
        self.hide()
        if not IS_WINDOWS or not monitor_boards:
            return
        self._stop.clear()
        self._thread = threading.Thread(
            target=self._run_windows,
            args=(monitor_boards, float(duration_sec)),
            name="nyxcube-aruco-flash",
            daemon=True,
        )
        self._thread.start()

    def hide(self) -> None:
        self._stop.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=1.0)
        self._thread = None

    def _run_windows(self, monitor_boards: list[tuple[dict[str, Any], np.ndarray]], duration_sec: float) -> None:
        try:
            from ctypes import wintypes

            user32 = ctypes.windll.user32
            gdi32 = ctypes.windll.gdi32
            kernel32 = ctypes.windll.kernel32

            WNDPROC = ctypes.WINFUNCTYPE(
                ctypes.c_longlong,
                wintypes.HWND,
                wintypes.UINT,
                wintypes.WPARAM,
                wintypes.LPARAM,
            )

            class WNDCLASSEXW(ctypes.Structure):
                _fields_ = [
                    ("cbSize", wintypes.UINT),
                    ("style", wintypes.UINT),
                    ("lpfnWndProc", WNDPROC),
                    ("cbClsExtra", ctypes.c_int),
                    ("cbWndExtra", ctypes.c_int),
                    ("hInstance", wintypes.HINSTANCE),
                    ("hIcon", wintypes.HICON),
                    ("hCursor", wintypes.HANDLE),
                    ("hbrBackground", wintypes.HBRUSH),
                    ("lpszMenuName", wintypes.LPCWSTR),
                    ("lpszClassName", wintypes.LPCWSTR),
                    ("hIconSm", wintypes.HICON),
                ]

            class BITMAPINFOHEADER(ctypes.Structure):
                _fields_ = [
                    ("biSize", wintypes.DWORD),
                    ("biWidth", ctypes.c_long),
                    ("biHeight", ctypes.c_long),
                    ("biPlanes", wintypes.WORD),
                    ("biBitCount", wintypes.WORD),
                    ("biCompression", wintypes.DWORD),
                    ("biSizeImage", wintypes.DWORD),
                    ("biXPelsPerMeter", ctypes.c_long),
                    ("biYPelsPerMeter", ctypes.c_long),
                    ("biClrUsed", wintypes.DWORD),
                    ("biClrImportant", wintypes.DWORD),
                ]

            class PAINTSTRUCT(ctypes.Structure):
                _fields_ = [
                    ("hdc", wintypes.HDC),
                    ("fErase", wintypes.BOOL),
                    ("rcPaint", _RECT),
                    ("fRestore", wintypes.BOOL),
                    ("fIncUpdate", wintypes.BOOL),
                    ("rgbReserved", ctypes.c_byte * 32),
                ]

            class MSG(ctypes.Structure):
                _fields_ = [
                    ("hwnd", wintypes.HWND),
                    ("message", wintypes.UINT),
                    ("wParam", wintypes.WPARAM),
                    ("lParam", wintypes.LPARAM),
                    ("time", wintypes.DWORD),
                    ("pt", _POINT),
                ]

            user32.DefWindowProcW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
            user32.DefWindowProcW.restype = ctypes.c_longlong
            user32.RegisterClassExW.argtypes = [ctypes.POINTER(WNDCLASSEXW)]
            user32.RegisterClassExW.restype = wintypes.ATOM
            user32.CreateWindowExW.argtypes = [
                wintypes.DWORD,
                wintypes.LPCWSTR,
                wintypes.LPCWSTR,
                wintypes.DWORD,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_int,
                wintypes.HWND,
                wintypes.HMENU,
                wintypes.HINSTANCE,
                wintypes.LPVOID,
            ]
            user32.CreateWindowExW.restype = wintypes.HWND
            user32.BeginPaint.argtypes = [wintypes.HWND, ctypes.POINTER(PAINTSTRUCT)]
            user32.BeginPaint.restype = wintypes.HDC
            user32.EndPaint.argtypes = [wintypes.HWND, ctypes.POINTER(PAINTSTRUCT)]
            user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
            user32.UpdateWindow.argtypes = [wintypes.HWND]
            user32.DestroyWindow.argtypes = [wintypes.HWND]
            user32.PeekMessageW.argtypes = [ctypes.POINTER(MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT, wintypes.UINT]
            user32.TranslateMessage.argtypes = [ctypes.POINTER(MSG)]
            user32.DispatchMessageW.argtypes = [ctypes.POINTER(MSG)]
            gdi32.SetDIBitsToDevice.argtypes = [
                wintypes.HDC,
                ctypes.c_int,
                ctypes.c_int,
                wintypes.DWORD,
                wintypes.DWORD,
                ctypes.c_int,
                ctypes.c_int,
                wintypes.UINT,
                wintypes.UINT,
                ctypes.c_void_p,
                ctypes.POINTER(BITMAPINFOHEADER),
                wintypes.UINT,
            ]
            kernel32.GetModuleHandleW.argtypes = [wintypes.LPCWSTR]
            kernel32.GetModuleHandleW.restype = wintypes.HINSTANCE

            WM_PAINT = 0x000F
            WS_POPUP = 0x80000000
            WS_EX_TOPMOST = 0x00000008
            WS_EX_TOOLWINDOW = 0x00000080
            WS_EX_NOACTIVATE = 0x08000000
            SW_SHOWNOACTIVATE = 4
            PM_REMOVE = 0x0001
            DIB_RGB_COLORS = 0

            # 预先将每张 BGR 图转为 32-bit BGRA（内存对齐，零行步长坑）
            hwnd_to_buf: dict[int, tuple[int, int, bytes, BITMAPINFOHEADER]] = {}

            def _wnd_proc(hwnd: int, msg: int, wparam: int, lparam: int) -> int:
                if msg == WM_PAINT and hwnd in hwnd_to_buf:
                    ps = PAINTSTRUCT()
                    hdc = user32.BeginPaint(hwnd, ctypes.byref(ps))
                    bw, bh, raw_bytes, bmi = hwnd_to_buf[hwnd]
                    gdi32.SetDIBitsToDevice(
                        hdc,
                        0,
                        0,
                        bw,
                        bh,
                        0,
                        0,
                        0,
                        bh,
                        ctypes.c_char_p(raw_bytes),
                        ctypes.byref(bmi),
                        DIB_RGB_COLORS,
                    )
                    user32.EndPaint(hwnd, ctypes.byref(ps))
                    return 0
                return user32.DefWindowProcW(hwnd, msg, wparam, lparam)

            wnd_proc_ref = WNDPROC(_wnd_proc)
            hinst = kernel32.GetModuleHandleW(None)
            cls_name = f"NyxCubeArucoFlash_{os.getpid()}_{int(time.perf_counter() * 1e6)}"

            wc = WNDCLASSEXW()
            wc.cbSize = ctypes.sizeof(WNDCLASSEXW)
            wc.lpfnWndProc = wnd_proc_ref
            wc.hInstance = hinst
            wc.lpszClassName = cls_name
            user32.RegisterClassExW(ctypes.byref(wc))

            hwnds: list[int] = []
            for mon, bgr in monitor_boards:
                bh, bw = bgr.shape[:2]
                bgra = np.ascontiguousarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2BGRA))
                bmi = BITMAPINFOHEADER()
                bmi.biSize = ctypes.sizeof(BITMAPINFOHEADER)
                bmi.biWidth = bw
                bmi.biHeight = -bh  # 负值表示 top-down 扫描行，避免上下颠倒
                bmi.biPlanes = 1
                bmi.biBitCount = 32
                bmi.biCompression = 0  # BI_RGB

                hwnd = user32.CreateWindowExW(
                    WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
                    cls_name,
                    "",
                    WS_POPUP,
                    int(mon["left"]),
                    int(mon["top"]),
                    bw,
                    bh,
                    None,
                    None,
                    hinst,
                    None,
                )
                if hwnd:
                    hwnd_to_buf[int(hwnd)] = (bw, bh, bgra.tobytes(), bmi)
                    hwnds.append(int(hwnd))
                    user32.ShowWindow(hwnd, SW_SHOWNOACTIVATE)
                    user32.UpdateWindow(hwnd)

            t_end = time.perf_counter() + duration_sec
            msg = MSG()
            while (not self._stop.is_set()) and (time.perf_counter() < t_end):
                for h in hwnds:
                    while user32.PeekMessageW(ctypes.byref(msg), h, 0, 0, PM_REMOVE):
                        user32.TranslateMessage(ctypes.byref(msg))
                        user32.DispatchMessageW(ctypes.byref(msg))
                time.sleep(0.015)

            for h in hwnds:
                user32.DestroyWindow(h)
        except Exception as exc:
            print(f"[ArucoFlash] 主动识屏覆盖窗失败: {exc}")


# ==============================================================================
# 2D 1€ 滤波器（静止高稳防抖 + 快速挥动零滞后）
# ==============================================================================
class OneEuroFilter2D:
    def __init__(self, min_cutoff: float = 1.8, beta: float = 0.09, d_cutoff: float = 1.0) -> None:
        self.min_cutoff = float(min_cutoff)
        self.beta = float(beta)
        self.d_cutoff = float(d_cutoff)
        self._last_t: float | None = None
        self._x: np.ndarray | None = None
        self._dx: np.ndarray | None = None

    def reset(self) -> None:
        self._last_t = None
        self._x = None
        self._dx = None

    @staticmethod
    def _alpha(cutoff: float, dt: float) -> float:
        tau = 1.0 / (2.0 * math.pi * max(cutoff, 1e-4))
        return 1.0 / (1.0 + tau / max(dt, 1e-4))

    def filter(self, pt: tuple[float, float], t: float) -> tuple[float, float]:
        val = np.array([float(pt[0]), float(pt[1])], dtype=np.float64)
        if self._last_t is None or self._x is None or self._dx is None:
            self._last_t = t
            self._x = val
            self._dx = np.zeros(2, dtype=np.float64)
            return float(val[0]), float(val[1])

        dt = max(1e-3, min(0.2, t - self._last_t))
        self._last_t = t

        raw_dx = (val - self._x) / dt
        a_d = self._alpha(self.d_cutoff, dt)
        self._dx = a_d * raw_dx + (1.0 - a_d) * self._dx

        speed = float(np.linalg.norm(self._dx))
        cutoff = self.min_cutoff + self.beta * speed
        a = self._alpha(cutoff, dt)
        self._x = a * val + (1.0 - a) * self._x
        return float(self._x[0]), float(self._x[1])


# ==============================================================================
# 几何工具、屏幕四边形检测、绿点检测与品红光标信标检测
# ==============================================================================
def order_quad_corners(pts: np.ndarray) -> np.ndarray:
    """将 4 个角点按 [TL, TR, BR, BL] 顺时针规范排序"""
    arr = np.asarray(pts, dtype=np.float32).reshape(4, 2)
    s = arr.sum(axis=1)
    diff = np.diff(arr, axis=1).reshape(-1)
    tl = arr[int(np.argmin(s))]
    br = arr[int(np.argmax(s))]
    tr = arr[int(np.argmin(diff))]
    bl = arr[int(np.argmax(diff))]
    return np.array([tl, tr, br, bl], dtype=np.float32)


def _quad_angles_valid(quad: np.ndarray, min_deg: float = 48.0, max_deg: float = 132.0) -> bool:
    for i in range(4):
        p0 = quad[(i - 1) % 4]
        p1 = quad[i]
        p2 = quad[(i + 1) % 4]
        v1 = p0 - p1
        v2 = p2 - p1
        n1 = float(np.linalg.norm(v1))
        n2 = float(np.linalg.norm(v2))
        if n1 < 1e-3 or n2 < 1e-3:
            return False
        cos_a = float(np.clip(np.dot(v1, v2) / (n1 * n2), -1.0, 1.0))
        deg = math.degrees(math.acos(cos_a))
        if deg < min_deg or deg > max_deg:
            return False
    return True


def _depth_plane_score(depth_map: np.ndarray, quad_px: np.ndarray) -> tuple[float, float, float]:
    """
    评估候选四边形在单目深度图上的「平面刚体」特性：
    - 真正的电脑显示器是一块平整刚体，内部深度可用平面 d(x,y) = a*x + b*y + c 高精度拟合（残差小）
    - 同时其平均深度显著高于外部远景（比背景更近）
    返回: (planarity_score 0..1, depth_residual, foreground_margin)
    """
    sh, sw = depth_map.shape[:2]
    inner_mask = np.zeros((sh, sw), dtype=np.uint8)
    cv2.fillConvexPoly(inner_mask, quad_px.astype(np.int32), 255)
    # 内缩 2px 避开屏幕黑边上的深度跳变
    inner_eroded = cv2.erode(inner_mask, cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5)))
    ys, xs = np.nonzero(inner_eroded if np.count_nonzero(inner_eroded) >= 40 else inner_mask)
    if len(xs) < 30:
        return 0.0, 1.0, 0.0

    # 均匀下采样至 ~220 个点做快速最小二乘平面拟合（耗时 < 0.2ms）
    step = max(1, len(xs) // 220)
    xs_s = xs[::step].astype(np.float64) / float(sw)
    ys_s = ys[::step].astype(np.float64) / float(sh)
    ds_s = depth_map[ys[::step], xs[::step]].astype(np.float64)

    mean_in = float(np.mean(ds_s))
    # 若候选区域整体处在极近贴镜头物体（如手指），直接低分否决；远侧副屏可能被相对深度压低至 ~0.03，允许通过并靠平面度+纹理校验
    if mean_in < 0.01 or mean_in > 0.93:
        return 0.0, 1.0, 0.0

    A = np.column_stack([xs_s, ys_s, np.ones_like(xs_s)])
    try:
        coef, _, _, _ = np.linalg.lstsq(A, ds_s, rcond=None)
        pred = A @ coef
        residual = float(np.sqrt(np.mean((ds_s - pred) ** 2)))
    except Exception:
        return 0.0, 1.0, 0.0

    outer_ring = cv2.dilate(inner_mask, cv2.getStructuringElement(cv2.MORPH_RECT, (21, 21))) - inner_mask
    bg_vals = depth_map[outer_ring > 0]
    if bg_vals.size >= 20:
        # 比较屏幕与周围远景（取周围 25 分位深度代表背景，避免邻屏拉高均值）
        bg_far = float(np.percentile(bg_vals, 25))
        fg_margin = mean_in - bg_far
    else:
        fg_margin = 0.0

    # 平面残差 <= 0.045 满分，>= 0.14 趋近于 0（跨天花板+屏幕的误框残差通常 > 0.16）
    plane_score = float(np.clip(1.0 - (residual - 0.025) / 0.115, 0.0, 1.0))
    margin_score = float(np.clip((fg_margin + 0.02) / 0.22, 0.0, 1.0))
    return 0.68 * plane_score + 0.32 * margin_score, residual, fg_margin


def _quad_iou(q1: np.ndarray, q2: np.ndarray, size: int = 128) -> float:
    m1 = np.zeros((size, size), dtype=np.uint8)
    m2 = np.zeros((size, size), dtype=np.uint8)
    cv2.fillConvexPoly(m1, (q1 * size).astype(np.int32), 255)
    cv2.fillConvexPoly(m2, (q2 * size).astype(np.int32), 255)
    inter = int(np.count_nonzero(m1 & m2))
    union = int(np.count_nonzero(m1 | m2))
    return inter / float(max(union, 1))


def _ransac_line_y_of_x(xs: list[float], ys: list[float], thresh: float = 5.5) -> tuple[float, float] | None:
    """鲁棒 RANSAC 直线拟合 y = m*x + c（屏蔽屏幕内部窗口边缘与局部遮挡干扰）"""
    x_arr = np.asarray(xs, dtype=np.float64)
    y_arr = np.asarray(ys, dtype=np.float64)
    n = len(x_arr)
    if n < 5:
        return None
    best_inl: np.ndarray | None = None
    best_cnt = -1
    idx = np.linspace(0, n - 1, min(n, 32), dtype=int)
    for i in range(len(idx)):
        for j in range(i + 1, len(idx)):
            a, b = int(idx[i]), int(idx[j])
            dx = x_arr[b] - x_arr[a]
            if abs(dx) < 18.0:
                continue
            m = (y_arr[b] - y_arr[a]) / dx
            if abs(m) > 0.68:
                continue
            c = y_arr[a] - m * x_arr[a]
            inl = np.abs(y_arr - (m * x_arr + c)) <= thresh
            cnt = int(np.count_nonzero(inl))
            if cnt > best_cnt:
                best_cnt = cnt
                best_inl = inl
    if best_inl is None or best_cnt < max(5, n // 4):
        return None
    m, c = np.polyfit(x_arr[best_inl], y_arr[best_inl], 1)
    return float(m), float(c)


def detect_dual_monitors_bezel_rgbd(
    frame_bgr: np.ndarray,
    depth_norm: np.ndarray,
) -> list[tuple[np.ndarray, float, bool]]:
    """
    面向标准正面双屏桌面的 RGB-D 深度引导黑边直线吸附检测：
    1. 用深度梯度 + RGB 竖向边缘定位左右 V 型双屏中央拼缝 seam_x；
    2. 在左右半区分别用「亮天花板→暗边框 + 深度跃升」拟合上边框直线，
       用「暗下巴→亮桌面」拟合下边框直线，并吸附外侧竖边框；
    3. 对两个候选四边形做深度平面一致性校验，杜绝误框远景天花板或近景键盘。
    """
    h, w = frame_bgr.shape[:2]
    scale = 640.0 / float(max(w, 1))
    sw = 640
    sh = max(180, int(round(h * scale)))
    small = cv2.resize(frame_bgr, (sw, sh), interpolation=cv2.INTER_AREA)
    d = cv2.resize(np.asarray(depth_norm, dtype=np.float32), (sw, sh), interpolation=cv2.INTER_LINEAR).astype(np.float32)

    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY).astype(np.float32)
    if float(np.mean(gray)) < 6.0 and float(np.percentile(gray, 98)) < 28.0:
        return []
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    gy = cv2.Sobel(blur, cv2.CV_32F, 0, 1, ksize=3)
    gx = cv2.Sobel(blur, cv2.CV_32F, 1, 0, ksize=3)
    gx_d = np.abs(cv2.Sobel(d, cv2.CV_32F, 1, 0, ksize=5))
    gy_d = cv2.Sobel(d, cv2.CV_32F, 0, 1, ksize=5)

    # 1. 定位中央 V 型双屏竖向拼缝（画面中部 26%..74% X，18%..58% Y）
    sx0, sx1 = int(sw * 0.26), int(sw * 0.74)
    ry0, ry1 = int(sh * 0.18), int(sh * 0.58)
    d_prof = gx_d[ry0:ry1, sx0:sx1].mean(axis=0)
    g_prof = np.abs(gx[ry0:ry1, sx0:sx1]).mean(axis=0)
    dark_prof = 1.0 - blur[ry0:ry1, sx0:sx1].mean(axis=0) / 255.0
    if float(d_prof.max()) < 1e-4 and float(g_prof.max()) < 1.0:
        return []
    comb = (
        (d_prof / max(float(d_prof.max()), 1e-4)) * 0.55
        + (g_prof / max(float(g_prof.max()), 1e-4)) * 0.30
        + dark_prof * 0.15
    )
    seam_x = sx0 + int(np.argmax(comb))

    # 预计算全图纵向滑动均值（向量化替代双层 Python 循环，耗时从 ~280ms 降至 ~1ms！）
    # d_above_map[y, x] = mean(d[y-14:y-1, x]), d_below_map[y, x] = mean(d[y+2:y+16, x])
    d_vmean = cv2.boxFilter(d, cv2.CV_32F, (1, 13), normalize=True)
    d_above_map = np.roll(d_vmean, 8, axis=0)
    d_below_map = np.roll(d_vmean, -8, axis=0)
    d_above_map[:10, :] = d[:10, :]
    d_below_map[-10:, :] = d[-10:, :]

    g_vmean = cv2.boxFilter(blur, cv2.CV_32F, (1, 9), normalize=True)
    g_above_map = np.roll(g_vmean, 6, axis=0)
    g_above_map[:6, :] = blur[:6, :]

    d_jump_map = d_below_map - d_above_map
    rgb_top_map = np.clip(-gy, 0.0, None)
    rgb_abs_map = np.abs(gy)
    rgb_bot_map = np.where(g_above_map < 102.0, np.clip(gy, 0.0, None), 0.0)
    gyd_pos_map = np.clip(gy_d, 0.0, None)
    d_jump_pos = np.clip(d_jump_map, 0.0, None)

    top_y0, top_y1 = 0, int(sh * 0.44)
    bot_y0, bot_y1 = int(sh * 0.40), int(sh * 0.90)

    results: list[tuple[np.ndarray, float, bool]] = []
    for (lx0, lx1), is_left in (((0, seam_x - 3), True), ((seam_x + 3, sw - 1), False)):
        if lx1 - lx0 < int(sw * 0.20):
            continue
        mid_patch_d = d[int(sh * 0.26) : int(sh * 0.52), lx0 + 12 : lx1 - 12]
        if mid_patch_d.size < 40:
            continue
        mid_d = float(np.median(mid_patch_d))
        if mid_d < 0.01 or mid_d > 0.80:
            continue

        cols = np.arange(lx0 + 10, lx1 - 10, 4, dtype=np.int32)
        if cols.size < 6:
            continue

        # 向量化上边框候选打分
        db_t = d_below_map[top_y0:top_y1, cols]
        dj_t = d_jump_map[top_y0:top_y1, cols]
        rt_t = rgb_top_map[top_y0:top_y1, cols]
        valid_t = (db_t >= mid_d - 0.18) & (db_t <= mid_d + 0.18) & ((dj_t >= 0.022) | (rt_t >= 45.0))
        sc_t_mat = (
            rt_t * 0.65
            + rgb_abs_map[top_y0:top_y1, cols] * 0.25
            + d_jump_pos[top_y0:top_y1, cols] * 780.0
            + gyd_pos_map[top_y0:top_y1, cols] * 600.0
        ) * valid_t
        best_yt_rel = np.argmax(sc_t_mat, axis=0)
        best_ts = sc_t_mat[best_yt_rel, np.arange(cols.size)]
        ok_t = best_ts > 48.0
        xs_top = cols[ok_t].astype(np.float64).tolist()
        ys_top = (best_yt_rel[ok_t] + top_y0).astype(np.float64).tolist()

        # 向量化下边框候选打分（允许左侧大透视屏底边延伸到 90% 处，仍受 mid_d 深度门控防吃笔记本）
        da_b = d_above_map[bot_y0:bot_y1, cols]
        dj_b = d_jump_map[bot_y0:bot_y1, cols]
        rb_b = rgb_bot_map[bot_y0:bot_y1, cols]
        valid_b = (da_b <= mid_d + 0.18) & (da_b >= mid_d - 0.18) & ((dj_b >= 0.045) | (rb_b >= 38.0))
        sc_b_mat = (
            rb_b * 0.85
            + d_jump_pos[bot_y0:bot_y1, cols] * 920.0
            + gyd_pos_map[bot_y0:bot_y1, cols] * 680.0
        ) * valid_b
        best_yb_rel = np.argmax(sc_b_mat, axis=0)
        best_bs = sc_b_mat[best_yb_rel, np.arange(cols.size)]
        ok_b = best_bs > 50.0
        xs_bot = cols[ok_b].astype(np.float64).tolist()
        ys_bot = (best_yb_rel[ok_b] + bot_y0).astype(np.float64).tolist()

        lt = _ransac_line_y_of_x(xs_top, ys_top, thresh=6.0)
        lb = _ransac_line_y_of_x(xs_bot, ys_bot, thresh=6.5)
        if lt is None or lb is None:
            continue

        mt, ct = lt
        mb, cb = lb
        # 允许侧拍大透视上下边框斜率到 0.65（~33°），兼容近景侧拍双屏
        if abs(mt) > 0.65 or abs(mb) > 0.65:
            continue
        # 吸附外侧竖边框（结合向内深度跃升与 RGB 边缘）
        if is_left:
            cand_xs = range(1, max(14, int((lx1 - lx0) * 0.28)))
            best_x, best_v = 0, -1.0
            for cx in cand_xs:
                yt = max(0, int(mt * cx + ct) + 12)
                yb = min(sh - 1, int(mb * cx + cb) - 12)
                if yb <= yt + 20:
                    continue
                d_in = float(np.mean(d[yt:yb, cx + 2 : min(sw, cx + 14)]))
                d_out = float(np.mean(d[yt:yb, max(0, cx - 12) : max(1, cx - 1)]))
                v = float(np.mean(np.abs(gx[yt:yb, cx]))) + max(0.0, d_in - d_out) * 450.0
                if v > best_v:
                    best_v, best_x = v, cx
            xl = float(best_x) if best_v > 18.0 else float(lx0)
            xr = float(seam_x - 2)
        else:
            cand_xs = range(min(sw - 2, lx1 - int((lx1 - lx0) * 0.28)), sw - 1)
            best_x, best_v = sw - 1, -1.0
            for cx in cand_xs:
                yt = max(0, int(mt * cx + ct) + 12)
                yb = min(sh - 1, int(mb * cx + cb) - 12)
                if yb <= yt + 20:
                    continue
                d_in = float(np.mean(d[yt:yb, max(0, cx - 14) : max(1, cx - 2)]))
                d_out = float(np.mean(d[yt:yb, cx + 1 : min(sw, cx + 13)]))
                v = float(np.mean(np.abs(gx[yt:yb, cx]))) + max(0.0, d_in - d_out) * 450.0
                if v > best_v:
                    best_v, best_x = v, cx
            xl = float(seam_x + 2)
            xr = float(best_x) if best_v > 18.0 else float(lx1)

        quad = np.array(
            [
                [xl, mt * xl + ct],
                [xr, mt * xr + ct],
                [xr, mb * xr + cb],
                [xl, mb * xl + cb],
            ],
            dtype=np.float32,
        )
        avg_w = xr - xl
        avg_h = 0.5 * ((quad[3, 1] - quad[0, 1]) + (quad[2, 1] - quad[1, 1]))
        if avg_w < sw * 0.22 or avg_h < sh * 0.22:
            continue
        aspect = avg_w / max(avg_h, 1.0)
        if aspect < 0.75 or aspect > 2.55:
            continue

        # 过滤关机黑屏笔记本（连键盘一起被框时，框内上半部 55% 是暗黑屏幕！）与平滑天花板
        in_mask = np.zeros((sh, sw), dtype=np.uint8)
        cv2.fillConvexPoly(in_mask, quad.astype(np.int32), 255)
        in_mask_er = cv2.erode(in_mask, cv2.getStructuringElement(cv2.MORPH_RECT, (9, 9)))
        m_use = in_mask_er if np.count_nonzero(in_mask_er) >= 80 else in_mask
        in_vals = gray[m_use > 0]
        in_grad = np.abs(gx[m_use > 0]) + np.abs(gy[m_use > 0])
        if in_vals.size < 100 or (float(np.percentile(in_vals, 90)) < 68.0 and float(np.std(in_vals)) < 16.0):
            continue
        if float(np.mean(in_grad)) < 14.0:
            continue
        # 检查框内上半部 55% 是否真为亮屏（关机 MacBook 屏幕上半部暗且边缘稀疏，只有下半部键盘有纹理）
        y_min_q = max(0, int(np.min(quad[:, 1])))
        y_max_q = min(sh - 1, int(np.max(quad[:, 1])))
        y_split = y_min_q + int((y_max_q - y_min_q) * 0.55)
        upper_m = m_use.copy()
        upper_m[y_split:, :] = 0
        if np.count_nonzero(upper_m) >= 60:
            up_vals = gray[upper_m > 0]
            up_grad = np.abs(gx[upper_m > 0]) + np.abs(gy[upper_m > 0])
            # 真实亮屏有 LCD 背光基底（深色主题下 gray<42 占比仅 1%~6%），关机黑屏占比 >35%
            if float(np.mean(up_grad)) < 22.0 or (
                float(np.median(up_vals)) < 56.0 and float(np.mean(up_vals < 42.0)) > 0.25
            ):
                continue

        d_score, d_res, _ = _depth_plane_score(d, quad)
        if d_res > 0.145 or d_score < 0.32:
            continue

        norm_q = np.zeros((4, 2), dtype=np.float32)
        norm_q[:, 0] = quad[:, 0] / float(sw)
        norm_q[:, 1] = quad[:, 1] / float(sh)
        results.append((norm_q, round(min(1.0, 0.55 + 0.45 * d_score), 3), True))

    return results


def detect_screens_rgbd(
    frame_bgr: np.ndarray,
    depth_norm: np.ndarray | None = None,
    max_screens: int = 2,
) -> list[tuple[np.ndarray, float, bool]]:
    """
    RGB + 单目深度联合多屏检测（返回最多 max_screens 个互不重叠的 [(quad_norm, conf, used_depth), ...]）：
    - 双屏且有深度图时：优先采用 RGB-D 深度引导黑边直线吸附（精准贴合深色 DELL/主流显示器上下边框与 V 型拼缝）；
    - 未凑齐双屏时自动回退至通用 RGB-D 平面轮廓分割。
    """
    if depth_norm is not None and max_screens >= 2:
        bezel_res = detect_dual_monitors_bezel_rgbd(frame_bgr, depth_norm)
        if bezel_res:
            return bezel_res[:max_screens]

    h, w = frame_bgr.shape[:2]
    scale = 640.0 / float(max(w, 1))
    sw = 640
    sh = max(180, int(round(h * scale)))
    small = cv2.resize(frame_bgr, (sw, sh), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    grad_mag = np.abs(cv2.Sobel(gray.astype(np.float32), cv2.CV_32F, 1, 0, ksize=3)) + np.abs(
        cv2.Sobel(gray.astype(np.float32), cv2.CV_32F, 0, 1, ksize=3)
    )
    frame_area = float(sw * sh)

    if float(np.mean(gray)) < 4.0 and float(np.percentile(gray, 98)) < 25.0:
        return []

    depth_s: np.ndarray | None = None
    if depth_norm is not None and getattr(depth_norm, "size", 0) > 0:
        depth_s = cv2.resize(np.asarray(depth_norm, dtype=np.float32), (sw, sh), interpolation=cv2.INTER_LINEAR)

    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    k_close = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11))
    k_open = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))

    sources: list[tuple[float, np.ndarray]] = []

    if depth_s is not None:
        # 1. 深度中景平面掩膜（踢掉远背景 <0.22 与贴镜头近物 >0.92）
        d_fg = ((depth_s >= 0.22) & (depth_s <= 0.92)).astype(np.uint8) * 255
        # 计算深度梯度（边界跳变）与二阶导数（V 型双屏夹角折线）
        gx = cv2.Sobel(depth_s, cv2.CV_32F, 1, 0, ksize=3)
        gy = cv2.Sobel(depth_s, cv2.CV_32F, 0, 1, ksize=3)
        d_grad = np.hypot(gx, gy)
        d_lap = np.abs(cv2.Laplacian(depth_s, cv2.CV_32F, ksize=3))
        d_cut = ((d_grad > 0.055) | (d_lap > 0.032)).astype(np.uint8) * 255

        # RGB 强边（分离并排双屏的窄黑框缝隙）
        clahe_g = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8)).apply(blur)
        rgb_edges = cv2.Canny(clahe_g, 55, 145)
        rgb_edges = cv2.dilate(rgb_edges, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)), iterations=1)

        # 用深度边缘 + RGB 边框将中景分割为独立刚体块
        split_mask = cv2.bitwise_and(d_fg, cv2.bitwise_not(cv2.dilate(d_cut, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))))
        split_mask = cv2.morphologyEx(split_mask, cv2.MORPH_OPEN, k_open)
        sources.append((1.12, split_mask))

        # 进一步叠加 RGB 边缘切分双屏拼缝
        split_mask_2 = cv2.bitwise_and(split_mask, cv2.bitwise_not(rgb_edges))
        split_mask_2 = cv2.morphologyEx(split_mask_2, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))
        sources.append((1.15, split_mask_2))

        # 深度图本身多阈值带（应对两块屏一近一远）
        for lo_d in (0.30, 0.42):
            band = ((depth_s >= lo_d) & (depth_s <= 0.90)).astype(np.uint8) * 255
            band = cv2.bitwise_and(band, cv2.bitwise_not(d_cut))
            band = cv2.morphologyEx(band, cv2.MORPH_OPEN, k_open)
            sources.append((1.05, band))

    # 补充 RGB 暗/亮/边缘候选（受深度平面一致性约束）
    p65 = float(np.percentile(blur, 65))
    _, mask_bright = cv2.threshold(blur, max(45.0, min(190.0, p65 + 12.0)), 255, cv2.THRESH_BINARY)
    mask_bright = cv2.morphologyEx(cv2.morphologyEx(mask_bright, cv2.MORPH_CLOSE, k_close), cv2.MORPH_OPEN, k_open)

    p40 = float(np.percentile(blur, 40))
    _, mask_dark = cv2.threshold(blur, max(25.0, min(120.0, p40 + 8.0)), 255, cv2.THRESH_BINARY_INV)
    mask_dark = cv2.morphologyEx(cv2.morphologyEx(mask_dark, cv2.MORPH_CLOSE, k_close), cv2.MORPH_OPEN, k_open)

    edges = cv2.Canny(cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8)).apply(blur), 40, 125)
    edges = cv2.dilate(edges, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)), iterations=2)

    sources.extend([(0.95, edges), (0.92, mask_dark), (0.88, mask_bright)])

    candidates: list[tuple[float, np.ndarray]] = []

    for src_weight, bin_img in sources:
        contours, _ = cv2.findContours(bin_img, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
        contours = sorted(contours, key=cv2.contourArea, reverse=True)[:10]
        for cnt in contours:
            area = float(cv2.contourArea(cnt))
            area_ratio = area / frame_area
            if area_ratio < 0.045 or area_ratio > 0.72:
                continue

            peri = cv2.arcLength(cnt, True)
            approx = None
            for eps in (0.02, 0.032, 0.048, 0.065):
                cand = cv2.approxPolyDP(cnt, eps * peri, True)
                if len(cand) == 4 and cv2.isContourConvex(cand):
                    approx = cand
                    break
            if approx is None:
                continue

            quad = order_quad_corners(approx)
            if not _quad_angles_valid(quad, min_deg=44.0, max_deg=136.0):
                continue

            # 过滤画面底部的近景键盘/笔记本掌托区域（垂直中心 > 70% 不可能是桌面正中显示器）
            if float(np.mean(quad[:, 1])) > sh * 0.70:
                continue

            border_touches = sum(
                1 for pt in quad if pt[0] <= 4 or pt[0] >= sw - 5 or pt[1] <= 4 or pt[1] >= sh - 5
            )
            if border_touches >= 3:
                continue

            top_w = float(np.linalg.norm(quad[1] - quad[0]))
            bot_w = float(np.linalg.norm(quad[2] - quad[3]))
            left_h = float(np.linalg.norm(quad[3] - quad[0]))
            right_h = float(np.linalg.norm(quad[2] - quad[1]))
            avg_w = 0.5 * (top_w + bot_w)
            avg_h = 0.5 * (left_h + right_h)
            if avg_h < 28.0 or avg_w < 36.0:
                continue

            aspect = avg_w / avg_h
            # 允许侧拍斜视副屏（宽高比放宽到 0.72 ~ 2.7）
            if aspect < 0.72 or aspect > 2.7:
                continue
            if max(top_w, bot_w) / max(1.0, min(top_w, bot_w)) > 1.85:
                continue
            if max(left_h, right_h) / max(1.0, min(left_h, right_h)) > 1.85:
                continue

            quad_area = float(cv2.contourArea(quad))
            fill_ratio = min(1.0, area / max(quad_area, 1.0))
            if fill_ratio < 0.70:
                continue

            # 过滤纯色平滑天花板、白墙、空玻璃窗与关机黑屏（真实亮屏内部必须有 UI/文字纹理边缘）
            in_m = np.zeros((sh, sw), dtype=np.uint8)
            cv2.fillConvexPoly(in_m, quad.astype(np.int32), 255)
            in_m_er = cv2.erode(in_m, cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11)))
            use_m = in_m_er if np.count_nonzero(in_m_er) >= 80 else in_m
            in_g_vals = gray[use_m > 0]
            in_e_vals = grad_mag[use_m > 0]
            if in_g_vals.size < 80 or float(np.mean(in_e_vals)) < 16.0 or float(np.std(in_g_vals)) < 18.0:
                continue

            aspect_score = math.exp(-((aspect - 1.65) ** 2) / 0.95)
            size_score = min(1.0, area_ratio / 0.24)
            base_score = 0.34 * size_score + 0.36 * fill_ratio + 0.30 * aspect_score

            if depth_s is not None:
                d_score, d_res, _ = _depth_plane_score(depth_s, quad)
                # 严格剔除非平面误框（例如同时跨屏幕与远景天花板的框）
                if d_res > 0.115 or d_score < 0.38:
                    continue
                total_score = src_weight * (0.45 * base_score + 0.55 * d_score)
            else:
                inner_mask = np.zeros((sh, sw), dtype=np.uint8)
                cv2.fillConvexPoly(inner_mask, quad.astype(np.int32), 255)
                outer_ring = cv2.dilate(inner_mask, cv2.getStructuringElement(cv2.MORPH_RECT, (17, 17))) - inner_mask
                inner_mean = float(cv2.mean(gray, mask=inner_mask)[0])
                outer_mean = float(cv2.mean(gray, mask=outer_ring)[0]) if np.any(outer_ring) else inner_mean
                contrast = abs(inner_mean - outer_mean) / 110.0
                total_score = src_weight * (0.82 * base_score + 0.18 * min(1.4, contrast))

            if total_score >= 0.46:
                norm_q = np.zeros((4, 2), dtype=np.float32)
                norm_q[:, 0] = np.clip(quad[:, 0] / float(sw), 0.0, 1.0)
                norm_q[:, 1] = np.clip(quad[:, 1] / float(sh), 0.0, 1.0)
                candidates.append((min(1.0, total_score), norm_q))

    if not candidates:
        return []

    # 非极大值抑制（NMS）：选出最多 max_screens 个互不重叠的高分平面显示器
    candidates.sort(key=lambda item: item[0], reverse=True)
    picked: list[tuple[np.ndarray, float, bool]] = []
    used_depth = depth_s is not None
    for sc, q in candidates:
        if any(_quad_iou(q, pq) > 0.25 for pq, _, _ in picked):
            continue
        picked.append((q, round(sc, 3), used_depth))
        if len(picked) >= max(1, int(max_screens)):
            break

    # 按画面从左到右排列（x 质心升序），便于稳定对应左右双屏
    picked.sort(key=lambda item: float(np.mean(item[0][:, 0])))
    return picked


def detect_screen_quad(frame_bgr: np.ndarray, depth_norm: np.ndarray | None = None) -> tuple[np.ndarray | None, float]:
    """向后兼容单屏检测入口（自动利用可用深度图）"""
    found = detect_screens_rgbd(frame_bgr, depth_norm=depth_norm, max_screens=1)
    if not found:
        return None, 0.0
    return found[0][0], found[0][1]


def _build_multi_screen_roi_mask(
    h: int,
    w: int,
    quads_norm: list[np.ndarray],
    pad_ratio: float = 0.09,
) -> np.ndarray | None:
    valid = [q for q in quads_norm if q is not None]
    if not valid:
        return None
    mask = np.zeros((h, w), dtype=np.uint8)
    for q in valid:
        pts = np.asarray(q, dtype=np.float32).copy()
        pts[:, 0] *= float(w)
        pts[:, 1] *= float(h)
        center = pts.mean(axis=0)
        expanded = center + (pts - center) * (1.0 + pad_ratio)
        # 仅限制到安全 int32 范围而不强钳位到 [0, w-1]，由 OpenCV 保持斜拍出画边缘直线精确裁剪！
        expanded[:, 0] = np.clip(expanded[:, 0], -8000, w + 8000)
        expanded[:, 1] = np.clip(expanded[:, 1], -8000, h + 8000)
        cv2.fillConvexPoly(mask, expanded.astype(np.int32), 255)
    return mask


def detect_green_laser(
    frame_bgr: np.ndarray,
    screen_quads_norm: list[np.ndarray] | np.ndarray | None = None,
    sensitivity: float = 1.0,
    bg_g_excess: np.ndarray | None = None,
) -> dict[str, Any]:
    """
    在单屏或多屏联合区域内检测绿点激光笔光斑，返回亚像素归一化坐标：
    - 物理强激光判据：过曝白芯+强绿光晕，或超高绿净超量（peak_g >= 245 & peak_ge >= 88/sens）
    - 静态桌面图标免疫：当传入慢速背景 bg_g_excess 时，微信/IDE 静态绿色图标（亮度有限且无突增）会被自动过滤！
    """
    h, w = frame_bgr.shape[:2]
    scale = min(1.0, 640.0 / float(max(w, h)))
    sw = max(160, int(round(w * scale)))
    sh = max(120, int(round(h * scale)))
    small = cv2.resize(frame_bgr, (sw, sh), interpolation=cv2.INTER_AREA) if scale < 0.999 else frame_bgr

    b = small[:, :, 0].astype(np.int16)
    g = small[:, :, 1].astype(np.int16)
    r = small[:, :, 2].astype(np.int16)
    max_rb = np.maximum(r, b)
    g_excess = np.clip(g - max_rb, 0, 255).astype(np.uint8)

    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    h_ch, s_ch, v_ch = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

    sens = max(0.5, min(2.0, float(sensitivity)))
    # 提高基础门槛以天然过滤低亮度屏幕 UI 绿色按钮（真激光通常 G>=230、绿净超量显著）
    g_ex_thr = int(round(max(24, min(75, 46.0 / sens))))
    v_thr = int(round(max(130, min(230, 180.0 / (0.72 + 0.28 * sens)))))
    s_thr = int(round(max(45, min(120, 72.0 / sens))))

    green_halo = (
        (h_ch >= 36)
        & (h_ch <= 94)
        & (s_ch >= s_thr)
        & (v_ch >= v_thr)
        & (g_excess >= g_ex_thr)
    )
    bright_core = (g >= 238) & (v_ch >= 238) & (g >= max_rb - 10)

    if np.any(green_halo):
        halo_u8 = green_halo.astype(np.uint8) * 255
        halo_dilated = cv2.dilate(halo_u8, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
        core_with_halo = bright_core & (halo_dilated > 0)
        cand_mask = ((green_halo & (v_ch >= v_thr + 18)) | core_with_halo).astype(np.uint8) * 255
    else:
        return {"detected": False, "pos": None, "confidence": 0.0, "area": 0, "peak_g": 0, "_g_excess": g_excess}

    quad_list: list[np.ndarray] = []
    if isinstance(screen_quads_norm, np.ndarray):
        quad_list = [screen_quads_norm]
    elif isinstance(screen_quads_norm, list):
        quad_list = screen_quads_norm

    roi_mask = _build_multi_screen_roi_mask(sh, sw, quad_list, pad_ratio=0.10)
    if roi_mask is not None:
        cand_mask = cv2.bitwise_and(cand_mask, roi_mask)

    if not np.any(cand_mask):
        return {"detected": False, "pos": None, "confidence": 0.0, "area": 0, "peak_g": 0, "_g_excess": g_excess}

    cand_mask = cv2.morphologyEx(cand_mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(cand_mask, connectivity=8)

    # 严格限制为“激光点”尺寸：拒绝块状绿色 UI 按钮、大图标、网页绿色区域
    max_spot_area = min(320, max(120, int(sw * sh * 0.0014)))
    max_side_px = max(18, int(round(sw * 0.038)))  # 640 宽下最大直径约 24px
    best_score = 0.0
    best_info: dict[str, Any] | None = None
    has_bg = bg_g_excess is not None and bg_g_excess.shape == g_excess.shape

    for lbl in range(1, num_labels):
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        if area < 2 or area > max_spot_area:
            continue
        x0 = int(stats[lbl, cv2.CC_STAT_LEFT])
        y0 = int(stats[lbl, cv2.CC_STAT_TOP])
        bw = int(stats[lbl, cv2.CC_STAT_WIDTH])
        bh = int(stats[lbl, cv2.CC_STAT_HEIGHT])
        if bw <= 0 or bh <= 0 or bw > max_side_px or bh > max_side_px:
            continue
        # 拒绝长条按钮/矩形块（激光点应接近圆形）
        elong = max(bw / float(bh), bh / float(bw))
        if elong > 2.15:
            continue

        comp_mask = labels[y0 : y0 + bh, x0 : x0 + bw] == lbl
        # 对较大光斑做轮廓圆度检验，剔除不规则绿文字/块状图标
        if area >= 18:
            comp_u8 = comp_mask.astype(np.uint8) * 255
            cnts_c, _ = cv2.findContours(comp_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            if cnts_c:
                peri = float(cv2.arcLength(cnts_c[0], True))
                circularity = (4.0 * math.pi * area) / max(peri * peri, 1e-4)
                if circularity < 0.42:
                    continue

        patch_g = g[y0 : y0 + bh, x0 : x0 + bw]
        patch_ge = g_excess[y0 : y0 + bh, x0 : x0 + bw]
        patch_v = v_ch[y0 : y0 + bh, x0 : x0 + bw]

        peak_g = int(np.max(patch_g[comp_mask]))
        peak_ge = int(np.max(patch_ge[comp_mask]))
        peak_v = int(np.max(patch_v[comp_mask]))
        mean_v = float(np.mean(patch_v[comp_mask]))
        has_core = bool(np.any(core_with_halo[y0 : y0 + bh, x0 : x0 + bw] & comp_mask))

        # 平顶块状色块检测：对于面积 >= 24px 的区域，真实激光光斑存在明显中心尖峰与径向衰减，
        # 而屏幕 UI 纯色绿块内部亮度高度均匀（peak_v - mean_v 极小且无过曝白芯）
        if area >= 24 and (not has_core) and (peak_v - mean_v) < 10.0 and peak_g < 248:
            continue

        # 物理强激光判据：过曝白芯+强绿晕，或极高强度点状绿斑（普通 LCD 像素/TURBO 伪彩带达不到此辐照度）
        is_strong_laser = (peak_g >= 248 and has_core and peak_ge >= int(64 / sens)) or (
            peak_g >= 250 and peak_ge >= int(115 / sens) and area <= 150
        )

        # 静态桌面绿色图标与渐变伪彩带抑制：非过曝强激光斑必须相对背景显著突增且高亮度
        if not is_strong_laser:
            if has_bg:
                bg_patch = bg_g_excess[y0 : y0 + bh, x0 : x0 + bw]
                delta_ge = float(np.max((patch_ge.astype(np.float32) - bg_patch)[comp_mask]))
                if delta_ge < (54.0 / sens) or peak_g < 236 or peak_ge < int(72 / sens):
                    continue
            else:
                if peak_g < 246 or peak_ge < int(88 / sens):
                    continue

        # 8px 紧邻外环锐度检验：剔除 TURBO 深度图平滑绿带与绿色物体反光（真激光点 8px 外亮度/绿量骤降）
        pad = 10
        rx0, ry0 = max(0, x0 - pad), max(0, y0 - pad)
        rx1, ry1 = min(sw, x0 + bw + pad), min(sh, y0 + bh + pad)
        bg_mask = labels[ry0:ry1, rx0:rx1] != lbl
        if np.any(bg_mask):
            bg_v = float(np.median(v_ch[ry0:ry1, rx0:rx1][bg_mask]))
            bg_g = float(np.median(g[ry0:ry1, rx0:rx1][bg_mask]))
            bg_ge = float(np.median(g_excess[ry0:ry1, rx0:rx1][bg_mask]))
        else:
            bg_v, bg_g, bg_ge = 0.0, 0.0, 0.0

        prom_v = peak_v - bg_v
        prom_g = peak_g - bg_g
        prom_ge = peak_ge - bg_ge
        # 必须同时具备明显的绿色突峰与局部亮度/绿通道锐度落差
        if prom_ge < (52.0 / sens) or (prom_g < (48.0 / sens) and prom_v < (40.0 / sens)):
            continue

        weights = (patch_g.astype(np.float32) * 0.65 + patch_ge.astype(np.float32) * 0.85) * comp_mask
        w_sum = float(np.sum(weights))
        if w_sum <= 1e-3:
            continue
        yy, xx = np.mgrid[y0 : y0 + bh, x0 : x0 + bw]
        cx = float(np.sum(xx * weights) / w_sum)
        cy = float(np.sum(yy * weights) / w_sum)

        compactness = min(1.0, area / max(1.0, float(bw * bh) * 0.78))
        core_bonus = 0.12 if is_strong_laser else 0.0
        score = (
            (peak_v / 255.0) * 0.30
            + (min(130.0, peak_ge) / 130.0) * 0.30
            + (min(120.0, max(0.0, prom_v)) / 120.0) * 0.20
            + compactness * 0.08
            + core_bonus
        )
        if score > best_score:
            best_score = score
            best_info = {
                "detected": True,
                "pos": [round((cx + 0.5) / float(sw), 5), round((cy + 0.5) / float(sh), 5)],
                "confidence": round(min(1.0, score), 3),
                "area": area,
                "peak_g": peak_g,
                "_g_excess": g_excess,
            }

    if best_info is None:
        return {"detected": False, "pos": None, "confidence": 0.0, "area": 0, "peak_g": 0, "_g_excess": g_excess}
    return best_info


def detect_cursor_beacon(
    frame_bgr: np.ndarray,
    screen_quad_norm: np.ndarray | None = None,
    expected_cam_norm: tuple[float, float] | None = None,
    search_radius_norm: float = 0.26,
) -> dict[str, Any]:
    """检测品红（#FF00FF）光标信标中心，与绿点激光光谱正交"""
    h, w = frame_bgr.shape[:2]
    scale = min(1.0, 640.0 / float(max(w, h)))
    sw = max(160, int(round(w * scale)))
    sh = max(120, int(round(h * scale)))
    small = cv2.resize(frame_bgr, (sw, sh), interpolation=cv2.INTER_AREA) if scale < 0.999 else frame_bgr

    b = small[:, :, 0].astype(np.int16)
    g = small[:, :, 1].astype(np.int16)
    r = small[:, :, 2].astype(np.int16)
    m_excess = np.clip(np.minimum(r, b) - g, 0, 255).astype(np.uint8)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    h_ch, s_ch, v_ch = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

    mag_mask = (
        (h_ch >= 132)
        & (h_ch <= 174)
        & (s_ch >= 60)
        & (v_ch >= 80)
        & (m_excess >= 26)
    ).astype(np.uint8) * 255

    if screen_quad_norm is not None:
        roi_mask = _build_multi_screen_roi_mask(sh, sw, [screen_quad_norm], pad_ratio=0.06)
        if roi_mask is not None:
            mag_mask = cv2.bitwise_and(mag_mask, roi_mask)

    if expected_cam_norm is not None:
        ex = int(round(expected_cam_norm[0] * sw))
        ey = int(round(expected_cam_norm[1] * sh))
        rad = max(24, int(round(min(sw, sh) * search_radius_norm)))
        local_mask = np.zeros((sh, sw), dtype=np.uint8)
        cv2.circle(local_mask, (ex, ey), rad, 255, -1)
        mag_mask = cv2.bitwise_and(mag_mask, local_mask)

    if not np.any(mag_mask):
        return {"detected": False, "pos": None, "confidence": 0.0, "source": "beacon"}

    closed = cv2.morphologyEx(mag_mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(closed, connectivity=8)

    max_area = max(700, int(sw * sh * 0.035))
    best_score = 0.0
    best_pt: tuple[float, float] | None = None

    for lbl in range(1, num_labels):
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        if area < 4 or area > max_area:
            continue
        x0 = int(stats[lbl, cv2.CC_STAT_LEFT])
        y0 = int(stats[lbl, cv2.CC_STAT_TOP])
        bw = int(stats[lbl, cv2.CC_STAT_WIDTH])
        bh = int(stats[lbl, cv2.CC_STAT_HEIGHT])
        elong = max(bw / float(max(bh, 1)), bh / float(max(bw, 1)))
        if elong > 2.8:
            continue

        comp_raw = (labels[y0 : y0 + bh, x0 : x0 + bw] == lbl) & (mag_mask[y0 : y0 + bh, x0 : x0 + bw] > 0)
        if not np.any(comp_raw):
            continue
        weights = m_excess[y0 : y0 + bh, x0 : x0 + bw].astype(np.float32) * comp_raw
        w_sum = float(np.sum(weights))
        if w_sum <= 1e-3:
            continue
        yy, xx = np.mgrid[y0 : y0 + bh, x0 : x0 + bw]
        cx = float(np.sum(xx * weights) / w_sum)
        cy = float(np.sum(yy * weights) / w_sum)
        nx = (cx + 0.5) / float(sw)
        ny = (cy + 0.5) / float(sh)

        peak_m = float(np.max(m_excess[y0 : y0 + bh, x0 : x0 + bw][comp_raw]))
        prox_bonus = 1.0
        if expected_cam_norm is not None:
            dist = math.hypot(nx - expected_cam_norm[0], ny - expected_cam_norm[1])
            prox_bonus = math.exp(-((dist / max(search_radius_norm, 0.05)) ** 2) * 1.4)
        score = (min(140.0, peak_m) / 140.0) * 0.6 + (1.0 / elong) * 0.25 + prox_bonus * 0.15
        if score > best_score:
            best_score = score
            best_pt = (nx, ny)

    if best_pt is None:
        return {"detected": False, "pos": None, "confidence": 0.0, "source": "beacon"}
    return {
        "detected": True,
        "pos": [round(best_pt[0], 5), round(best_pt[1], 5)],
        "confidence": round(min(1.0, best_score), 3),
        "source": "beacon",
    }


def detect_cursor_motion_fallback(
    curr_gray: np.ndarray,
    prev_gray: np.ndarray | None,
    expected_cam_norm: tuple[float, float] | None,
    search_radius_norm: float = 0.14,
) -> dict[str, Any]:
    """无信标模式兜底：在预期摄像头邻域内寻找紧凑帧差峰值作为光标观测点"""
    if prev_gray is None or expected_cam_norm is None or curr_gray.shape != prev_gray.shape:
        return {"detected": False, "pos": None, "confidence": 0.0, "source": "motion"}
    sh, sw = curr_gray.shape[:2]
    ex = int(round(expected_cam_norm[0] * sw))
    ey = int(round(expected_cam_norm[1] * sh))
    rad = max(14, int(round(min(sw, sh) * search_radius_norm)))
    x0, y0 = max(0, ex - rad), max(0, ey - rad)
    x1, y1 = min(sw, ex + rad), min(sh, ey + rad)
    if x1 - x0 < 10 or y1 - y0 < 10:
        return {"detected": False, "pos": None, "confidence": 0.0, "source": "motion"}

    diff = cv2.absdiff(curr_gray[y0:y1, x0:x1], prev_gray[y0:y1, x0:x1])
    _, mask = cv2.threshold(diff, 22, 255, cv2.THRESH_BINARY)
    nz = int(np.count_nonzero(mask))
    if nz < 4 or nz > int((x1 - x0) * (y1 - y0) * 0.12):
        return {"detected": False, "pos": None, "confidence": 0.0, "source": "motion"}

    weights = diff.astype(np.float32) * (mask > 0)
    w_sum = float(np.sum(weights))
    if w_sum <= 1e-3:
        return {"detected": False, "pos": None, "confidence": 0.0, "source": "motion"}
    yy, xx = np.mgrid[y0:y1, x0:x1]
    cx = float(np.sum(xx * weights) / w_sum)
    cy = float(np.sum(yy * weights) / w_sum)
    return {
        "detected": True,
        "pos": [round((cx + 0.5) / float(sw), 5), round((cy + 0.5) / float(sh), 5)],
        "confidence": 0.55,
        "source": "motion",
    }


# ==============================================================================
# 单显示器独立几何映射与闭环校准状态（每块物理屏独立一个实例）
# ==============================================================================
class MonitorCalibrationState:
    GRID_COLS = 5
    GRID_ROWS = 3

    def __init__(self, monitor_index: int) -> None:
        self.monitor_index = int(monitor_index)
        self.quad: np.ndarray | None = None  # 4×2 归一化角点 [TL, TR, BR, BL]
        self.source: str = "none"  # none | auto | manual | calibrated
        self.confidence: float = 0.0
        self.locked: bool = False

        self.H: np.ndarray | None = None
        self.H_inv: np.ndarray | None = None
        self.poly_x: np.ndarray | None = None
        self.poly_y: np.ndarray | None = None
        self.servo_bias = np.zeros(2, dtype=np.float64)
        self.anchors: dict[str, dict[str, Any]] = {}
        self.rmse_px: float | None = None
        self.auto_updates: int = 0
        self.last_gap_px: tuple[float, float] | None = None
        self.last_model_err_px: tuple[float, float] | None = None

    def clear_all(self) -> None:
        self.quad = None
        self.source = "none"
        self.confidence = 0.0
        self.locked = False
        self.H = None
        self.H_inv = None
        self.poly_x = None
        self.poly_y = None
        self.servo_bias[:] = 0.0
        self.anchors.clear()
        self.rmse_px = None
        self.auto_updates = 0
        self.last_gap_px = None
        self.last_model_err_px = None

    def reset_calibration_only(self, mon: dict[str, Any]) -> None:
        self.anchors.clear()
        self.poly_x = None
        self.poly_y = None
        self.servo_bias[:] = 0.0
        self.rmse_px = None
        self.auto_updates = 0
        self.last_gap_px = None
        self.last_model_err_px = None
        if self.quad is not None:
            self.rebuild_base_homography(self.quad, mon)

    @staticmethod
    def _project_h(mat: np.ndarray | None, pt: tuple[float, float]) -> tuple[float, float] | None:
        if mat is None:
            return None
        vec = mat @ np.array([float(pt[0]), float(pt[1]), 1.0], dtype=np.float64)
        if abs(vec[2]) < 1e-8:
            return None
        return float(vec[0] / vec[2]), float(vec[1] / vec[2])

    @staticmethod
    def _poly_features(nx: float, ny: float) -> np.ndarray:
        u = nx * 2.0 - 1.0
        v = ny * 2.0 - 1.0
        return np.array([1.0, u, v, u * u, u * v, v * v], dtype=np.float64)

    def rebuild_base_homography(self, quad_norm: np.ndarray, mon: dict[str, Any]) -> None:
        w, h = float(mon["width"]), float(mon["height"])
        src = np.asarray(quad_norm, dtype=np.float64).reshape(4, 2)
        dst = np.array([[0.0, 0.0], [w, 0.0], [w, h], [0.0, h]], dtype=np.float64)
        h_mat, _ = cv2.findHomography(src, dst, method=0)
        if h_mat is not None and np.isfinite(h_mat).all():
            try:
                self.H = h_mat
                self.H_inv = np.linalg.inv(h_mat)
            except np.linalg.LinAlgError:
                pass

    def map_cam_to_local(
        self,
        cam_norm: tuple[float, float],
        mon: dict[str, Any],
        include_servo: bool = True,
    ) -> tuple[float, float] | None:
        base = self._project_h(self.H, cam_norm)
        if base is None:
            return None
        sx, sy = base
        w, h = max(1.0, float(mon["width"])), max(1.0, float(mon["height"]))
        if self.poly_x is not None and self.poly_y is not None:
            feat = self._poly_features(sx / w, sy / h)
            sx += float(np.clip(np.dot(feat, self.poly_x), -220.0, 220.0))
            sy += float(np.clip(np.dot(feat, self.poly_y), -220.0, 220.0))
        if include_servo:
            sx += float(self.servo_bias[0])
            sy += float(self.servo_bias[1])
        return sx, sy

    def map_local_to_cam(self, screen_local_px: tuple[float, float]) -> tuple[float, float] | None:
        if self.H_inv is None:
            return None
        sx = float(screen_local_px[0]) - float(self.servo_bias[0])
        sy = float(screen_local_px[1]) - float(self.servo_bias[1])
        return self._project_h(self.H_inv, (sx, sy))

    def record_anchor(
        self,
        cam_norm: tuple[float, float],
        screen_local_px: tuple[float, float],
        mon: dict[str, Any],
        now: float,
    ) -> bool:
        w, h = max(1.0, float(mon["width"])), max(1.0, float(mon["height"]))
        nx = max(0.0, min(0.999, screen_local_px[0] / w))
        ny = max(0.0, min(0.999, screen_local_px[1] / h))
        col = int(nx * self.GRID_COLS)
        row = int(ny * self.GRID_ROWS)
        key = f"{col}_{row}"
        is_new = key not in self.anchors
        if is_new:
            self.anchors[key] = {
                "cam": [round(float(cam_norm[0]), 5), round(float(cam_norm[1]), 5)],
                "screen": [round(float(screen_local_px[0]), 1), round(float(screen_local_px[1]), 1)],
                "weight": 1,
                "ts": round(now, 2),
            }
        else:
            old = self.anchors[key]
            alpha = 0.28
            oc, os_pt = old["cam"], old["screen"]
            old["cam"] = [
                round(oc[0] * (1.0 - alpha) + cam_norm[0] * alpha, 5),
                round(oc[1] * (1.0 - alpha) + cam_norm[1] * alpha, 5),
            ]
            old["screen"] = [
                round(os_pt[0] * (1.0 - alpha) + screen_local_px[0] * alpha, 1),
                round(os_pt[1] * (1.0 - alpha) + screen_local_px[1] * alpha, 1),
            ]
            old["weight"] = min(50, int(old.get("weight", 1)) + 1)
            old["ts"] = round(now, 2)
        return is_new

    def fit_from_anchors(self, mon: dict[str, Any]) -> bool:
        pts = list(self.anchors.values())
        if len(pts) < 4:
            return False

        w, h = max(1.0, float(mon["width"])), max(1.0, float(mon["height"]))
        src = np.array([p["cam"] for p in pts], dtype=np.float64)
        dst = np.array([p["screen"] for p in pts], dtype=np.float64)

        # 确认样本在屏幕 X 与 Y 方向有基本跨度（适配只拍到半块屏的大斜角视角）
        span_x = (float(np.max(dst[:, 0])) - float(np.min(dst[:, 0]))) / w
        span_y = (float(np.max(dst[:, 1])) - float(np.min(dst[:, 1]))) / h
        if span_x < 0.08 or span_y < 0.08:
            return False

        method = cv2.RANSAC if len(pts) >= 5 else 0
        h_mat, _ = cv2.findHomography(src, dst, method=method, ransacReprojThreshold=18.0)
        if h_mat is None or not np.isfinite(h_mat).all():
            return False
        try:
            h_inv = np.linalg.inv(h_mat)
        except np.linalg.LinAlgError:
            return False

        # 反推屏幕 4 角到摄像头归一化坐标（允许较大幅度出画，适配近距/斜拍半入镜视角）
        corners_scr = np.array([[0.0, 0.0], [w, 0.0], [w, h], [0.0, h]], dtype=np.float64)
        corners_cam = []
        for cx, cy in corners_scr:
            p = self._project_h(h_inv, (cx, cy))
            if p is None or p[0] < -4.5 or p[0] > 5.5 or p[1] < -4.5 or p[1] > 5.5:
                return False
            corners_cam.append(p)
        quad_cam = np.array(corners_cam, dtype=np.float32)
        if not cv2.isContourConvex(quad_cam):
            return False

        self.H = h_mat
        self.H_inv = h_inv
        self.quad = quad_cam
        self.source = "calibrated"
        self.confidence = 1.0
        self.locked = True

        base_preds = []
        for cam_pt in src:
            pr = self._project_h(h_mat, (cam_pt[0], cam_pt[1]))
            base_preds.append(pr if pr is not None else (0.0, 0.0))
        base_preds_arr = np.array(base_preds, dtype=np.float64)
        residuals = dst - base_preds_arr

        # 仅在样本覆盖范围较广时才叠加二次多项式，避免半入镜外推发散
        if len(pts) >= 7 and span_x >= 0.35 and span_y >= 0.35:
            feats = np.array([self._poly_features(bp[0] / w, bp[1] / h) for bp in base_preds_arr], dtype=np.float64)
            reg = np.eye(6, dtype=np.float64) * 0.05
            reg[0, 0] = 0.005
            a_mat = feats.T @ feats + reg
            try:
                self.poly_x = np.linalg.solve(a_mat, feats.T @ residuals[:, 0])
                self.poly_y = np.linalg.solve(a_mat, feats.T @ residuals[:, 1])
            except np.linalg.LinAlgError:
                self.poly_x = None
                self.poly_y = None
        else:
            self.poly_x = None
            self.poly_y = None

        self.servo_bias[:] = 0.0
        errs = []
        for cam_pt, scr_pt in zip(src, dst):
            pred = self.map_cam_to_local((cam_pt[0], cam_pt[1]), mon, include_servo=False)
            if pred is not None:
                errs.append(math.hypot(pred[0] - scr_pt[0], pred[1] - scr_pt[1]))
        self.rmse_px = round(float(math.sqrt(np.mean(np.square(errs)))), 1) if errs else None
        self.auto_updates += 1
        return True

    def quad_to_list(self) -> list[list[float]] | None:
        if self.quad is None:
            return None
        return [[round(float(p[0]), 4), round(float(p[1]), 4)] for p in self.quad]

    def to_persist_dict(self) -> dict[str, Any]:
        return {
            "monitor_index": self.monitor_index,
            "quad": self.quad_to_list(),
            "source": self.source,
            "locked": self.locked,
            "H": self.H.tolist() if self.H is not None else None,
            "poly_x": self.poly_x.tolist() if self.poly_x is not None else None,
            "poly_y": self.poly_y.tolist() if self.poly_y is not None else None,
            "servo_bias": [float(self.servo_bias[0]), float(self.servo_bias[1])],
            "anchors": self.anchors,
            "rmse_px": self.rmse_px,
        }

    def load_persist_dict(self, data: dict[str, Any]) -> None:
        if data.get("quad") and len(data["quad"]) == 4:
            self.quad = np.array(data["quad"], dtype=np.float32)
            self.source = str(data.get("source") or "calibrated")
            self.confidence = 1.0
            self.locked = bool(data.get("locked", True))
        if data.get("H"):
            h_mat = np.array(data["H"], dtype=np.float64)
            if h_mat.shape == (3, 3):
                self.H = h_mat
                self.H_inv = np.linalg.inv(h_mat)
        if data.get("poly_x") and data.get("poly_y"):
            self.poly_x = np.array(data["poly_x"], dtype=np.float64)
            self.poly_y = np.array(data["poly_y"], dtype=np.float64)
        if data.get("servo_bias") and len(data["servo_bias"]) == 2:
            self.servo_bias = np.array(data["servo_bias"], dtype=np.float64)
        if isinstance(data.get("anchors"), dict):
            self.anchors = data["anchors"]
        if data.get("rmse_px") is not None:
            self.rmse_px = float(data["rmse_px"])

    def telemetry_dict(self, mon: dict[str, Any]) -> dict[str, Any]:
        return {
            "index": self.monitor_index,
            "name": mon.get("name", f"显示器 #{self.monitor_index + 1}"),
            "detected": self.quad is not None,
            "ready": self.H is not None,
            "locked": self.locked,
            "source": self.source,
            "confidence": self.confidence,
            "quad": self.quad_to_list(),
            "anchors_count": len(self.anchors),
            "anchors_cam": [a["cam"] for a in self.anchors.values()],
            "has_poly": self.poly_x is not None,
            "rmse_px": self.rmse_px,
            "servo_bias_px": [round(float(self.servo_bias[0]), 1), round(float(self.servo_bias[1]), 1)],
            "auto_updates": self.auto_updates,
        }


# ==============================================================================
# 核心多屏激光控鼠与闭环自校准控制器
# ==============================================================================
class LaserScreenController:
    """
    原生支持单屏 / 双屏（或多屏）独立建图与无缝跨屏控鼠：
    - `laser_monitor_index = -1`：全部双屏联动模式（绿点落到哪块屏幕就自动控制哪块屏，每屏独立单应与自校准）
    - `laser_monitor_index >= 0`：仅锁定控制指定某块显示器
    """

    def __init__(self, save_path: Path | None = None) -> None:
        self._lock = threading.Lock()
        self.save_path = save_path
        self.mouse = WinMouseController()
        self.beacon = WinCursorBeacon(self.mouse)
        self.aruco_flash = WinArucoFlashOverlay()
        self._aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
        self._aruco_params = cv2.aruco.DetectorParameters()
        self._aruco_detector = cv2.aruco.ArucoDetector(self._aruco_dict, self._aruco_params)
        self._filter = OneEuroFilter2D(min_cutoff=1.8, beta=0.09, d_cutoff=1.0)

        default_mon_idx = -1 if len(self.mouse.monitors) > 1 else 0
        self.config: dict[str, Any] = {
            "laser_enabled": True,
            "laser_mouse_enabled": True,
            "laser_auto_calibrate": True,
            "laser_passive_detect": True,  # 默认开启实时 RGB-D 检屏跟踪（黑屏/移开自动消框，移动平滑跟随）
            "laser_beacon_mode": "auto",  # auto | always | off
            "laser_monitor_index": default_mon_idx,  # -1=全部双屏联动, 0/1/...=指定单屏
            "laser_sensitivity": 1.0,
            "laser_deadzone_px": 3.0,
        }

        # 每块显示器独立映射状态表
        self.screens: dict[int, MonitorCalibrationState] = {
            m["index"]: MonitorCalibrationState(m["index"]) for m in self.mouse.monitors
        }
        self._active_laser_mon_idx: int | None = None
        self._geom_sig: str = ""

        # 实时检屏平滑与丢失消框缓存
        self._screen_cand_quads: dict[int, np.ndarray] = {}
        self._screen_cand_streaks: dict[int, int] = {}
        self._screen_miss_streaks: dict[int, int] = {}
        self._last_screen_scan_ts: float = 0.0
        self._used_depth_for_screen: bool = False

        # 激光与光标时序缓存
        self._last_laser_cam: tuple[float, float] | None = None
        self._last_laser_ts: float = 0.0
        self._laser_steady_since: float = 0.0
        self._cursor_history: deque[tuple[float, float, float]] = deque(maxlen=30)
        self._prev_small_gray: np.ndarray | None = None
        self._flow_prev_gray: np.ndarray | None = None
        self._dark_frame_streak: int = 0
        self._bg_g_excess: np.ndarray | None = None
        self._last_anchor_ts: float = 0.0
        self._oneshot_rgbd_requested: bool = False

        # 多屏/单屏主动光标信标自校准状态机
        self._sweep_active: bool = False
        self._sweep_targets: list[tuple[int, float, float]] = []  # (mon_idx, local_x, local_y)
        self._sweep_idx: int = 0
        self._sweep_step_start: float = 0.0
        self._sweep_samples: list[tuple[float, float]] = []
        self._sweep_pairs_by_mon: dict[int, list[tuple[tuple[float, float], tuple[float, float]]]] = {}
        self._sweep_mon_list: list[int] = []
        self._sweep_status: str = "idle"
        self._sweep_progress: float = 0.0
        self._sweep_saved_cursor: tuple[int, int] | None = None

        # 1 秒主动 ArUco 阵标识屏状态机（支持大斜角/倒置/半入镜，100% 免疫窗户）
        self._aruco_cal_active: bool = False
        self._aruco_cal_start: float = 0.0
        self._aruco_cal_duration: float = 1.05
        self._aruco_cal_mon_list: list[int] = []
        self._aruco_cal_corners_by_mon: dict[int, dict[int, np.ndarray]] = {}
        self._aruco_cal_obs_by_mon: dict[int, dict[int, list[np.ndarray]]] = {}

        self.latest_telemetry: dict[str, Any] = self._build_telemetry()
        # 默认实时检屏模式启动时不盲目恢复可能已过期的旧静态框，避免黑屏/挪镜头后出现幽灵框
        if not bool(self.config.get("laser_passive_detect", True)):
            self._load_calibration()

    def start(self) -> None:
        self.beacon.start()

    def stop(self) -> None:
        self.aruco_flash.hide()
        self.beacon.update(False)
        self.beacon.stop()

    def _ensure_screen_states(self) -> None:
        for m in self.mouse.monitors:
            idx = int(m["index"])
            if idx not in self.screens:
                self.screens[idx] = MonitorCalibrationState(idx)

    def _target_monitor_indices(self) -> list[int]:
        self._ensure_screen_states()
        sel = int(self.config["laser_monitor_index"])
        if sel < 0:
            return [int(m["index"]) for m in self.mouse.monitors]
        if sel in self.screens:
            return [sel]
        return [0]

    def _primary_display_state(self) -> MonitorCalibrationState:
        self._ensure_screen_states()
        if self._active_laser_mon_idx is not None and self._active_laser_mon_idx in self.screens:
            return self.screens[self._active_laser_mon_idx]
        sel = int(self.config["laser_monitor_index"])
        if sel >= 0 and sel in self.screens:
            return self.screens[sel]
        for idx in self._target_monitor_indices():
            if self.screens[idx].H is not None:
                return self.screens[idx]
        return self.screens[0]

    # 兼容单屏旧测试与外部直接调用的快捷属性
    @property
    def screen_quad(self) -> np.ndarray | None:
        return self._primary_display_state().quad

    @screen_quad.setter
    def screen_quad(self, val: np.ndarray | None) -> None:
        self._primary_display_state().quad = val

    @property
    def H(self) -> np.ndarray | None:
        return self._primary_display_state().H

    @property
    def _poly_x(self) -> np.ndarray | None:
        return self._primary_display_state().poly_x

    @property
    def servo_bias(self) -> np.ndarray:
        return self._primary_display_state().servo_bias

    def _rebuild_base_homography_from_quad(self, quad_norm: np.ndarray, monitor_index: int = 0) -> None:
        st = self.screens[monitor_index]
        st.rebuild_base_homography(quad_norm, self.mouse.get_monitor(monitor_index))

    def _record_anchor(self, cam_norm: tuple[float, float], scr_local: tuple[float, float], now: float, monitor_index: int = 0) -> bool:
        st = self.screens[monitor_index]
        return st.record_anchor(cam_norm, scr_local, self.mouse.get_monitor(monitor_index), now)

    def _fit_from_anchors(self, monitor_index: int = 0) -> bool:
        st = self.screens[monitor_index]
        return st.fit_from_anchors(self.mouse.get_monitor(monitor_index))

    def map_cam_to_screen(self, cam_norm: tuple[float, float], include_servo: bool = True, monitor_index: int = 0) -> tuple[float, float] | None:
        st = self.screens[monitor_index]
        return st.map_cam_to_local(cam_norm, self.mouse.get_monitor(monitor_index), include_servo=include_servo)

    # --------------------------------------------------------------------------
    # 配置更新、手动框选、双屏/单屏主动自校准与持久化
    # --------------------------------------------------------------------------
    def update_config(self, patch: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            if "laser_enabled" in patch:
                self.config["laser_enabled"] = bool(patch["laser_enabled"])
                if not self.config["laser_enabled"]:
                    self._sweep_active = False
                    self.beacon.update(False)
            if "laser_mouse_enabled" in patch:
                self.config["laser_mouse_enabled"] = bool(patch["laser_mouse_enabled"])
            if "laser_auto_calibrate" in patch:
                self.config["laser_auto_calibrate"] = bool(patch["laser_auto_calibrate"])
            if "laser_passive_detect" in patch:
                new_rt = bool(patch["laser_passive_detect"])
                self.config["laser_passive_detect"] = new_rt
                if new_rt:
                    # 重新开启实时检屏时解除精校硬锁定，让屏幕框实时跟随画面
                    for st in self.screens.values():
                        st.locked = False
                    self._screen_miss_streaks.clear()
                    self._last_screen_scan_ts = 0.0
            if "laser_beacon_mode" in patch:
                mode = str(patch["laser_beacon_mode"]).strip().lower()
                if mode in {"auto", "always", "off"}:
                    self.config["laser_beacon_mode"] = mode
            if "laser_monitor_index" in patch:
                self.mouse.refresh_monitors()
                self._ensure_screen_states()
                raw_idx = int(patch["laser_monitor_index"])
                if raw_idx < 0:
                    self.config["laser_monitor_index"] = -1
                else:
                    self.config["laser_monitor_index"] = max(0, min(len(self.mouse.monitors) - 1, raw_idx))
            if "laser_sensitivity" in patch:
                self.config["laser_sensitivity"] = max(0.5, min(2.0, float(patch["laser_sensitivity"])))
            if "laser_deadzone_px" in patch:
                self.config["laser_deadzone_px"] = max(0.0, min(20.0, float(patch["laser_deadzone_px"])))
            return dict(self.config)

    def get_config(self) -> dict[str, Any]:
        with self._lock:
            return dict(self.config)

    def set_manual_screen_quad(self, corners: list[list[float]], monitor_index: int | None = None) -> dict[str, Any]:
        if not isinstance(corners, list) or len(corners) != 4:
            raise ValueError("需要提供 4 个归一化角点 [[x,y], ...]")
        arr = np.array([[float(p[0]), float(p[1])] for p in corners], dtype=np.float32)
        arr = np.clip(arr, 0.0, 1.0)
        ordered = order_quad_corners(arr)
        with self._lock:
            self._ensure_screen_states()
            if monitor_index is None:
                sel = int(self.config["laser_monitor_index"])
                m_idx = sel if sel >= 0 else 0
            else:
                m_idx = max(0, min(len(self.mouse.monitors) - 1, int(monitor_index)))
            mon = self.mouse.get_monitor(m_idx)
            st = self.screens[m_idx]
            st.clear_all()
            st.quad = ordered
            st.source = "manual"
            st.confidence = 1.0
            st.locked = True
            st.rebuild_base_homography(ordered, mon)
            self.config["laser_passive_detect"] = False
            self._save_calibration()
            self.latest_telemetry = self._build_telemetry()
            return dict(self.latest_telemetry)

    def trigger_redetect_screen(self, monitor_index: int | None = None) -> dict[str, Any]:
        with self._lock:
            self._ensure_screen_states()
            targets = self._target_monitor_indices() if monitor_index is None else [int(monitor_index)]
            for idx in targets:
                if idx in self.screens:
                    self.screens[idx].clear_all()
            self._screen_cand_quads.clear()
            self._screen_cand_streaks.clear()
            self._screen_miss_streaks.clear()
            self._last_screen_scan_ts = 0.0
            self.config["laser_passive_detect"] = True
            self._oneshot_rgbd_requested = True
            self._save_calibration()
            self.latest_telemetry = self._build_telemetry()
            return dict(self.latest_telemetry)

    def reset_calibration(self, monitor_index: int | None = None) -> dict[str, Any]:
        with self._lock:
            self._ensure_screen_states()
            targets = self._target_monitor_indices() if monitor_index is None else [int(monitor_index)]
            for idx in targets:
                if idx in self.screens:
                    self.screens[idx].reset_calibration_only(self.mouse.get_monitor(idx))
            self._save_calibration()
            self.latest_telemetry = self._build_telemetry()
            return dict(self.latest_telemetry)

    def start_auto_sweep(self, monitor_index: int | None = None) -> dict[str, Any]:
        """
        一键启动主动光标信标自校准：
        - 当 monitor_index = -1（双屏联动）时：依次自动校准全部显示器（每块屏 5 点，双屏共 10 点约 5 秒）；
          若其中某块屏不在摄像头视野内会自动跳过，只锁定视野内可见屏幕！
        - 当 monitor_index >= 0 时：仅校准指定的单块显示器（5 点约 2.5 秒）。
        """
        with self._lock:
            self.config["laser_enabled"] = True
            self.mouse.refresh_monitors()
            self._ensure_screen_states()
            if monitor_index is None:
                mon_indices = self._target_monitor_indices()
            elif int(monitor_index) < 0:
                mon_indices = [int(m["index"]) for m in self.mouse.monitors]
            else:
                mon_indices = [max(0, min(len(self.mouse.monitors) - 1, int(monitor_index)))]

            fracs = [(0.14, 0.14), (0.86, 0.14), (0.86, 0.86), (0.14, 0.86), (0.50, 0.50)]
            targets: list[tuple[int, float, float]] = []
            for m_idx in mon_indices:
                mon = self.mouse.get_monitor(m_idx)
                w, h = float(mon["width"]), float(mon["height"])
                for fx, fy in fracs:
                    targets.append((m_idx, w * fx, h * fy))

            self._sweep_mon_list = list(mon_indices)
            self._sweep_targets = targets
            self._sweep_idx = 0
            self._sweep_step_start = time.perf_counter()
            self._sweep_samples = []
            self._sweep_pairs_by_mon = {m_idx: [] for m_idx in mon_indices}
            self._sweep_active = True
            self._sweep_progress = 0.0
            self._sweep_saved_cursor = self.mouse.get_cursor_pos()

            m0, sx0, sy0 = targets[0]
            mon0 = self.mouse.get_monitor(m0)
            self._sweep_status = f"校准显示器 #{m0 + 1} · 点 1/{len(targets)}"
            abs_x0, abs_y0 = int(mon0["left"] + sx0), int(mon0["top"] + sy0)
            self.mouse.set_cursor_pos(abs_x0, abs_y0)
            self.beacon.update(True, (abs_x0, abs_y0), large=True)
            self.latest_telemetry = self._build_telemetry()
            return dict(self.latest_telemetry)

    def start_aruco_active_calibration(self, monitor_index: int | None = None) -> dict[str, Any]:
        """
        启动「1 秒主动 ArUco 阵标识屏校准」：
        - 在全部目标显示器上同时闪现 4×3 ArUco 编码点阵约 1.05 秒；
        - 哪怕摄像头大斜角、180° 倒置或只拍到半块屏幕，只要画面露出 ≥1~2 个编码块即可精确建图；
        - 窗户、玻璃隔断、天花板不会显示编码，100% 杜绝误框！
        """
        with self._lock:
            self.config["laser_enabled"] = True
            self._sweep_active = False
            self.beacon.update(False)
            self.mouse.refresh_monitors()
            self._ensure_screen_states()
            if monitor_index is None:
                mon_indices = self._target_monitor_indices()
            elif int(monitor_index) < 0:
                mon_indices = [int(m["index"]) for m in self.mouse.monitors]
            else:
                mon_indices = [max(0, min(len(self.mouse.monitors) - 1, int(monitor_index)))]

            boards_to_show: list[tuple[dict[str, Any], np.ndarray]] = []
            self._aruco_cal_corners_by_mon = {}
            self._aruco_cal_obs_by_mon = {}
            for mi in mon_indices:
                mon = self.mouse.get_monitor(mi)
                img, cmap = build_monitor_aruco_board(mi, int(mon["width"]), int(mon["height"]))
                boards_to_show.append((mon, img))
                self._aruco_cal_corners_by_mon[mi] = cmap
                self._aruco_cal_obs_by_mon[mi] = {}

            self._aruco_cal_mon_list = list(mon_indices)
            self._aruco_cal_start = time.perf_counter()
            self._aruco_cal_duration = 1.05
            self._aruco_cal_active = True
            self._sweep_status = "⚡ 正在 1 秒主动 ArUco 识屏校准（请保持镜头稳定）..."
            self._sweep_progress = 0.05
            self.aruco_flash.show_async(boards_to_show, duration_sec=self._aruco_cal_duration)
            self.latest_telemetry = self._build_telemetry()
            return dict(self.latest_telemetry)

    def solve_aruco_calibration_from_frame(
        self,
        frame_bgr: np.ndarray,
        mon_indices: list[int],
        corners_by_mon: dict[int, dict[int, np.ndarray]],
    ) -> dict[int, int]:
        """从单帧画面检测 ArUco 编码并写入校准样本（同步供单元测试与主动校准状态机复用）"""
        h, w = frame_bgr.shape[:2]
        corners, ids, _ = self._aruco_detector.detectMarkers(frame_bgr)
        hit_counts: dict[int, int] = {mi: 0 for mi in mon_indices}
        if ids is None or len(ids) == 0:
            return hit_counts
        flat_ids = np.asarray(ids).reshape(-1)
        for c_arr, mid_raw in zip(corners, flat_ids):
            mid = int(mid_raw)
            pts = np.asarray(c_arr, dtype=np.float64).reshape(-1, 2)
            if pts.shape != (4, 2):
                continue
            pts_norm = np.column_stack([pts[:, 0] / float(w), pts[:, 1] / float(h)])
            for mi in mon_indices:
                if mid in corners_by_mon.get(mi, {}):
                    self._aruco_cal_obs_by_mon.setdefault(mi, {}).setdefault(mid, []).append(pts_norm)
                    hit_counts[mi] += 1
                    break
        return hit_counts

    def finalize_aruco_calibration(self, now: float) -> tuple[list[str], list[str]]:
        """汇总主动 ArUco 采样角点，按每块显示器独立 RANSAC 拟合单应矩阵与 120° 广角畸变"""
        ok_names: list[str] = []
        miss_names: list[str] = []
        for mi in self._aruco_cal_mon_list:
            obs_map = self._aruco_cal_obs_by_mon.get(mi, {})
            ref_map = self._aruco_cal_corners_by_mon.get(mi, {})
            src_pts: list[list[float]] = []
            dst_pts: list[list[float]] = []
            for mid, samples in obs_map.items():
                if not samples or mid not in ref_map:
                    continue
                med_cam = np.median(np.stack(samples, axis=0), axis=0)  # (4, 2)
                ref_scr = ref_map[mid]  # (4, 2)
                for k in range(4):
                    src_pts.append([float(med_cam[k, 0]), float(med_cam[k, 1])])
                    dst_pts.append([float(ref_scr[k, 0]), float(ref_scr[k, 1])])

            st = self.screens[mi]
            m_info = self.mouse.get_monitor(mi)
            # 哪怕只露出 1 个编码（4 角点）也能拟合单应，露出 ≥2 个编码（8+ 角点）精度极高！
            if len(src_pts) >= 4:
                st.anchors.clear()
                # 每个角点独立存入锚点库，保留全部亚像素角点信息
                for idx_pt, (cp, sp) in enumerate(zip(src_pts, dst_pts)):
                    st.anchors[f"aruco_{idx_pt}"] = {
                        "cam": [round(cp[0], 5), round(cp[1], 5)],
                        "screen": [round(sp[0], 1), round(sp[1], 1)],
                        "weight": 5,
                        "ts": round(now, 2),
                    }
                if st.fit_from_anchors(m_info):
                    st.source = "aruco_active"
                    ok_names.append(f"屏#{mi + 1}({len(obs_map)}码/{len(src_pts)}角, RMSE {st.rmse_px}px)")
                    continue
            miss_names.append(f"屏#{mi + 1}({len(obs_map)}码)")

        self._save_calibration()
        return ok_names, miss_names

    def get_status_payload(self) -> dict[str, Any]:
        return dict(self.latest_telemetry)

    def _save_calibration(self) -> None:
        if self.save_path is None:
            return
        try:
            self.save_path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "version": 2,
                "geom_sig": self._geom_sig,
                "monitor_index": int(self.config["laser_monitor_index"]),
                "screens": {str(idx): st.to_persist_dict() for idx, st in self.screens.items()},
            }
            self.save_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        except Exception as exc:
            print(f"[LaserCalib] 保存校准文件失败: {exc}")

    def _load_calibration(self) -> None:
        if self.save_path is None or not self.save_path.exists():
            return
        try:
            data = json.loads(self.save_path.read_text(encoding="utf-8"))
            self._geom_sig = str(data.get("geom_sig") or "")
            if data.get("version") == 2 and isinstance(data.get("screens"), dict):
                self._ensure_screen_states()
                loaded = 0
                for k, sdata in data["screens"].items():
                    idx = int(k)
                    if idx in self.screens and isinstance(sdata, dict):
                        self.screens[idx].load_persist_dict(sdata)
                        if self.screens[idx].H is not None:
                            loaded += 1
                print(f"[LaserCalib] 已恢复多屏历史校准（就绪屏幕={loaded}/{len(self.screens)}）")
        except Exception as exc:
            print(f"[LaserCalib] 读取校准文件跳过: {exc}")

    def _lookup_lag_compensated_cursor(self, now: float, lag_sec: float = 0.04) -> tuple[float, float]:
        target_t = now - lag_sec
        if not self._cursor_history:
            x, y = self.mouse.get_cursor_pos()
            return float(x), float(y)
        best = self._cursor_history[-1]
        best_dt = abs(best[0] - target_t)
        for item in self._cursor_history:
            dt = abs(item[0] - target_t)
            if dt < best_dt:
                best_dt = dt
                best = item
        return best[1], best[2]

    def _select_screen_for_laser(self, laser_cam: tuple[float, float]) -> tuple[int, tuple[float, float]] | None:
        """
        多屏自动路由：计算绿点在每个已标定显示器上的映射局部坐标，
        自动挑选绿点落入（或最贴近边缘 ±8% 内）的那块物理显示器！
        """
        best_idx: int | None = None
        best_local: tuple[float, float] | None = None
        best_margin_err: float = 1e9

        for idx in self._target_monitor_indices():
            st = self.screens.get(idx)
            if st is None or st.H is None:
                continue
            mon = self.mouse.get_monitor(idx)
            w, h = max(1.0, float(mon["width"])), max(1.0, float(mon["height"]))
            mapped = st.map_cam_to_local(laser_cam, mon, include_servo=True)
            if mapped is None:
                continue
            nx, ny = mapped[0] / w, mapped[1] / h
            # 超出 [0,1] 边界的越界量（在屏幕内则为 0）
            over_x = max(0.0, -nx, nx - 1.0)
            over_y = max(0.0, -ny, ny - 1.0)
            over = math.hypot(over_x, over_y)
            if over <= 0.08:
                # 若正好落入屏幕内，优先选距离中心更近或越界量为 0 的屏幕
                center_tie = math.hypot(nx - 0.5, ny - 0.5) * 0.001
                score = over + center_tie
                if score < best_margin_err:
                    best_margin_err = score
                    best_idx = idx
                    best_local = mapped

        if best_idx is None or best_local is None:
            return None
        return best_idx, best_local

    # --------------------------------------------------------------------------
    # 遥测组装与每帧主循环
    # --------------------------------------------------------------------------
    def _build_telemetry(
        self,
        laser_cam: tuple[float, float] | None = None,
        laser_screen_px: list[int] | None = None,
        laser_screen_norm: list[float] | None = None,
        laser_conf: float = 0.0,
        moved_mouse: bool = False,
        os_px: tuple[int, int] | None = None,
        cursor_obs: dict[str, Any] | None = None,
        expected_cursor_cam: tuple[float, float] | None = None,
        gap_px_out: list[float] | None = None,
        gap_dist_out: float | None = None,
        model_err_out: list[float] | None = None,
    ) -> dict[str, Any]:
        self._ensure_screen_states()
        os_pos = list(os_px) if os_px is not None else list(self.mouse.get_cursor_pos())
        prim = self._primary_display_state()
        prim_mon = self.mouse.get_monitor(prim.monitor_index)

        screens_list = [
            self.screens[int(m["index"])].telemetry_dict(m) for m in self.mouse.monitors
        ]
        ready_count = sum(1 for s in screens_list if s["ready"])
        total_anchors = sum(s["anchors_count"] for s in screens_list)
        all_anchors_cam = [pt for s in screens_list for pt in s["anchors_cam"]]
        total_updates = sum(s["auto_updates"] for s in screens_list)

        return {
            "enabled": bool(self.config["laser_enabled"]),
            "mouse_enabled": bool(self.config["laser_mouse_enabled"]),
            "auto_calibrate": bool(self.config["laser_auto_calibrate"]),
            "realtime_detect": bool(self.config.get("laser_passive_detect", True)),
            "beacon_mode": self.config["laser_beacon_mode"],
            "beacon_visible": self.beacon.is_visible(),
            "target_monitor_index": int(self.config["laser_monitor_index"]),
            "active_monitor_index": self._active_laser_mon_idx,
            "monitor": prim_mon,
            "monitors": list(self.mouse.monitors),
            "screens": screens_list,
            "ready_screens_count": ready_count,
            "depth_assisted": self._used_depth_for_screen,
            # 向后兼容单屏字段（指向当前激活屏或主屏）
            "screen": {
                "detected": ready_count > 0 or prim.quad is not None,
                "locked": prim.locked or ready_count > 0,
                "source": prim.source,
                "confidence": prim.confidence,
                "quad": prim.quad_to_list(),
            },
            "laser": {
                "detected": laser_cam is not None,
                "cam_pos": [round(laser_cam[0], 4), round(laser_cam[1], 4)] if laser_cam else None,
                "screen_px": laser_screen_px,
                "screen_norm": laser_screen_norm,
                "monitor_index": self._active_laser_mon_idx,
                "confidence": float(laser_conf),
                "moved_mouse": moved_mouse,
            },
            "cursor": {
                "os_px": os_pos,
                "observed_cam": cursor_obs["pos"] if (cursor_obs and cursor_obs.get("detected")) else None,
                "expected_cam": [round(expected_cursor_cam[0], 4), round(expected_cursor_cam[1], 4)]
                if expected_cursor_cam
                else None,
                "source": cursor_obs.get("source") if (cursor_obs and cursor_obs.get("detected")) else None,
            },
            "calibration": {
                "ready": ready_count > 0,
                "has_poly": any(s["has_poly"] for s in screens_list),
                "anchors_count": total_anchors,
                "anchors_cam": all_anchors_cam,
                "rmse_px": prim.rmse_px,
                "servo_bias_px": [round(float(prim.servo_bias[0]), 1), round(float(prim.servo_bias[1]), 1)],
                "gap_px": gap_px_out,
                "gap_dist_px": gap_dist_out,
                "model_err_px": model_err_out,
                "auto_updates": total_updates,
                "sweep_active": self._sweep_active or self._aruco_cal_active,
                "sweep_status": self._sweep_status,
                "sweep_progress": round(self._sweep_progress, 2),
            },
        }

    def process_frame(
        self,
        frame_bgr: np.ndarray,
        geom_sig: str,
        depth_norm: np.ndarray | None = None,
    ) -> dict[str, Any]:
        now = time.perf_counter()
        with self._lock:
            cfg = dict(self.config)
            if not cfg["laser_enabled"]:
                self.beacon.update(False)
                self.latest_telemetry = self._build_telemetry()
                return dict(self.latest_telemetry)

            # 摄像头分辨率/旋转/镜像改变时，旧角点与单应矩阵清空，避免错位
            if self._geom_sig and geom_sig != self._geom_sig:
                for st in self.screens.values():
                    st.clear_all()
                self._screen_cand_quads.clear()
                self._screen_cand_streaks.clear()
                self._active_laser_mon_idx = None
            self._geom_sig = geom_sig

            os_x, os_y = self.mouse.get_cursor_pos()
            self._cursor_history.append((now, float(os_x), float(os_y)))

            # 分支 A0：正在执行「1 秒主动 ArUco 阵标识屏校准」
            if self._aruco_cal_active:
                elapsed = now - self._aruco_cal_start
                if elapsed >= 0.18:
                    self.solve_aruco_calibration_from_frame(
                        frame_bgr,
                        self._aruco_cal_mon_list,
                        self._aruco_cal_corners_by_mon,
                    )
                self._sweep_progress = min(0.98, elapsed / max(self._aruco_cal_duration, 0.2))
                found_m = sum(len(v) for v in self._aruco_cal_obs_by_mon.values())
                self._sweep_status = f"⚡ 主动 ArUco 识屏中（已识别 {found_m} 个屏幕编码块）..."
                if elapsed >= self._aruco_cal_duration:
                    self._aruco_cal_active = False
                    self.aruco_flash.hide()
                    ok_names, miss_names = self.finalize_aruco_calibration(now)
                    if ok_names:
                        msg = f"主动识屏校准成功：{', '.join(ok_names)}"
                        if miss_names:
                            msg += f"；未入镜：{', '.join(miss_names)}"
                        self._sweep_status = msg
                        self._sweep_progress = 1.0
                        # 主动精校准成功后自动锁住精校映射（可随时点「实时检屏」切回动态跟踪）
                        self.config["laser_passive_detect"] = False
                    else:
                        self._sweep_status = f"未识别到屏幕 ArUco 编码（{', '.join(miss_names)}），请确认镜头能看到屏幕并切到 720P 以上重试"
                        self._sweep_progress = 0.0
                self.latest_telemetry = self._build_telemetry(os_px=(os_x, os_y))
                return dict(self.latest_telemetry)

            # 分支 A：正在执行「一键双屏/单屏主动光标信标自校准」
            if self._sweep_active:
                self._process_active_sweep(frame_bgr, now)
                return dict(self.latest_telemetry)

            # 分支 B：实时 RGB-D 双屏/单屏动态识别与平滑跟踪（约 5Hz，黑屏/移开约 0.8s 自动消框）
            target_idxs = self._target_monitor_indices()
            realtime_on = bool(cfg.get("laser_passive_detect", True)) or self._oneshot_rgbd_requested
            if realtime_on and (now - self._last_screen_scan_ts >= 0.20):
                self._last_screen_scan_ts = now
                # 画面几乎全黑/被遮挡时立刻判为未检出并递增丢失计数
                found = detect_screens_rgbd(frame_bgr, depth_norm=depth_norm, max_screens=len(target_idxs))
                ordered_targets = sorted(target_idxs, key=lambda i: (self.mouse.get_monitor(i)["left"], i))
                matched_indices: set[int] = set()

                if found:
                    self._used_depth_for_screen = any(item[2] for item in found)
                    for m_idx, (quad, conf, used_d) in zip(ordered_targets, found):
                        matched_indices.add(m_idx)
                        st = self.screens[m_idx]
                        self._screen_miss_streaks[m_idx] = 0
                        prev_q = self._screen_cand_quads.get(m_idx)
                        if prev_q is not None:
                            delta = float(np.max(np.linalg.norm(quad - prev_q, axis=1)))
                            if delta < 0.08:
                                # 摄像头静止或微动：强平滑防止边框抖动
                                smooth_alpha = 0.28 if delta < 0.03 else 0.45
                                self._screen_cand_quads[m_idx] = prev_q * (1.0 - smooth_alpha) + quad * smooth_alpha
                                self._screen_cand_streaks[m_idx] = min(10, self._screen_cand_streaks.get(m_idx, 1) + 1)
                            else:
                                # 摄像头大幅移动：2 帧确认后快速切到新位置
                                self._screen_cand_quads[m_idx] = quad
                                self._screen_cand_streaks[m_idx] = 1
                        else:
                            self._screen_cand_quads[m_idx] = quad
                            self._screen_cand_streaks[m_idx] = 1

                        if self._screen_cand_streaks[m_idx] >= 3 or st.quad is None:
                            st.quad = self._screen_cand_quads[m_idx].copy()
                            st.source = "auto_rgbd" if used_d else "auto"
                            st.confidence = conf
                            # 实时模式下保持 locked=False，允许持续平滑跟踪；仅标记 ready（H 有效）
                            st.locked = False
                            st.rebuild_base_homography(st.quad, self.mouse.get_monitor(m_idx))

                # 对本周期未检出的屏幕做丢失计数：连续 4 次（~0.8s）未见屏幕自动消框，杜绝黑屏幽灵框
                for m_idx in ordered_targets:
                    if m_idx in matched_indices:
                        continue
                    miss = self._screen_miss_streaks.get(m_idx, 0) + 1
                    self._screen_miss_streaks[m_idx] = miss
                    if miss >= 4:
                        st = self.screens[m_idx]
                        if st.quad is not None:
                            st.clear_all()
                        self._screen_cand_quads.pop(m_idx, None)
                        self._screen_cand_streaks.pop(m_idx, None)

                if self._oneshot_rgbd_requested and len(matched_indices) == len(ordered_targets):
                    self._oneshot_rgbd_requested = False

            # 精校准锁定模式下：用稀疏光流（LK Optical Flow）实时微调屏幕框跟随镜头微动，黑屏遮挡自动隐藏！
            elif not realtime_on:
                flow_w = 320
                flow_h = max(120, int(round(frame_bgr.shape[0] * flow_w / float(max(1, frame_bgr.shape[1])))))
                cur_fg = cv2.cvtColor(cv2.resize(frame_bgr, (flow_w, flow_h), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
                if float(np.mean(cur_fg)) < 5.0 and float(np.percentile(cur_fg, 98)) < 25.0:
                    self._dark_frame_streak += 1
                    self._flow_prev_gray = None
                    if self._dark_frame_streak >= 15:
                        # 镜头盖住全黑超过 ~0.5s：临时清空避免残留幽灵框并切回实时待机
                        for st in self.screens.values():
                            if st.quad is not None:
                                st.clear_all()
                        self.config["laser_passive_detect"] = True
                else:
                    self._dark_frame_streak = 0
                    if self._flow_prev_gray is not None and self._flow_prev_gray.shape == cur_fg.shape:
                        p0 = cv2.goodFeaturesToTrack(self._flow_prev_gray, maxCorners=60, qualityLevel=0.05, minDistance=18)
                        if p0 is not None and len(p0) >= 8:
                            p1, st_lk, _ = cv2.calcOpticalFlowPyrLK(self._flow_prev_gray, cur_fg, p0, None, winSize=(15, 15), maxLevel=2)
                            if p1 is not None and st_lk is not None:
                                good_old = p0[st_lk.reshape(-1) == 1].reshape(-1, 2)
                                good_new = p1[st_lk.reshape(-1) == 1].reshape(-1, 2)
                                if len(good_old) >= 8:
                                    # 估计全局刚性平移/微旋转（仅在画面确实发生镜头移动 >0.8px 时更新）
                                    shifts = good_new - good_old
                                    med_dx = float(np.median(shifts[:, 0]))
                                    med_dy = float(np.median(shifts[:, 1]))
                                    if 0.8 <= math.hypot(med_dx, med_dy) <= 45.0:
                                        m_aff, inl = cv2.estimateAffinePartial2D(good_old, good_new, method=cv2.RANSAC, ransacReprojThreshold=2.5)
                                        if m_aff is not None and inl is not None and int(np.sum(inl)) >= max(6, len(good_old) // 2):
                                            for m_idx in target_idxs:
                                                st = self.screens.get(m_idx)
                                                if st is not None and st.quad is not None:
                                                    q_px = st.quad.copy()
                                                    q_px[:, 0] *= float(flow_w)
                                                    q_px[:, 1] *= float(flow_h)
                                                    q_new = (m_aff[:, :2] @ q_px.T).T + m_aff[:, 2]
                                                    q_new[:, 0] /= float(flow_w)
                                                    q_new[:, 1] /= float(flow_h)
                                                    st.quad = q_new.astype(np.float32)
                                                    st.rebuild_base_homography(st.quad, self.mouse.get_monitor(m_idx))
                    self._flow_prev_gray = cur_fg

            # 1. 在全部已建图屏幕的联合 ROI 内检测绿点激光（带静态桌面绿色图标背景抑制）
            active_quads = [self.screens[i].quad for i in target_idxs if self.screens[i].quad is not None]
            laser_det = detect_green_laser(
                frame_bgr,
                screen_quads_norm=active_quads if active_quads else None,
                sensitivity=float(cfg["laser_sensitivity"]),
                bg_g_excess=self._bg_g_excess,
            )
            cur_ge = laser_det.pop("_g_excess", None)
            if cur_ge is not None:
                ge_f = cur_ge.astype(np.float32)
                if self._bg_g_excess is None or self._bg_g_excess.shape != ge_f.shape:
                    self._bg_g_excess = ge_f.copy()
                else:
                    # 仅在未命中强激光光斑的像素上慢速更新静态背景，自动吸收微信/IDE 绿色图标
                    update_mask = np.ones(ge_f.shape, dtype=bool)
                    if laser_det["detected"] and laser_det["pos"] is not None:
                        lh, lw = ge_f.shape[:2]
                        lx = int(round(laser_det["pos"][0] * lw))
                        ly = int(round(laser_det["pos"][1] * lh))
                        y0m, y1m = max(0, ly - 18), min(lh, ly + 19)
                        x0m, x1m = max(0, lx - 18), min(lw, lx + 19)
                        update_mask[y0m:y1m, x0m:x1m] = False
                    self._bg_g_excess[update_mask] = self._bg_g_excess[update_mask] * 0.94 + ge_f[update_mask] * 0.06
            laser_cam: tuple[float, float] | None = None
            laser_screen_px: list[int] | None = None
            laser_screen_norm: list[float] | None = None
            moved_mouse = False
            laser_steady = False

            if laser_det["detected"] and laser_det["pos"] is not None:
                laser_cam = (float(laser_det["pos"][0]), float(laser_det["pos"][1]))
                if self._last_laser_cam is not None:
                    move_norm = math.hypot(laser_cam[0] - self._last_laser_cam[0], laser_cam[1] - self._last_laser_cam[1])
                    if move_norm < 0.0085:
                        if self._laser_steady_since <= 0.0:
                            self._laser_steady_since = now
                        elif (now - self._laser_steady_since) >= 0.14:
                            laser_steady = True
                    else:
                        self._laser_steady_since = 0.0
                else:
                    self._laser_steady_since = now
                self._last_laser_cam = laser_cam
                self._last_laser_ts = now
            else:
                self._laser_steady_since = 0.0
                if (now - self._last_laser_ts) > 0.35:
                    self._filter.reset()
                    self._last_laser_cam = None

            # 2. 控制光标品红信标显示策略
            beacon_mode = str(cfg["laser_beacon_mode"])
            laser_recently_active = (now - self._last_laser_ts) < 1.8
            want_beacon = (
                (beacon_mode == "always")
                or (beacon_mode == "auto" and bool(cfg["laser_auto_calibrate"]) and laser_recently_active)
            )
            self.beacon.update(want_beacon, (os_x, os_y), large=False)

            # 3. 闭环自我校准：按真实 OS 光标当前所在的物理显示器执行独立偏差计算与自校准
            lag_os_x, lag_os_y = self._lookup_lag_compensated_cursor(now, lag_sec=0.04)
            cur_mon = self.mouse.find_monitor_at(lag_os_x, lag_os_y)
            cursor_obs: dict[str, Any] = {"detected": False, "pos": None, "confidence": 0.0, "source": None}
            expected_cursor_cam: tuple[float, float] | None = None
            gap_px_out: list[float] | None = None
            gap_dist_out: float | None = None
            model_err_out: list[float] | None = None

            if cur_mon is not None and int(cur_mon["index"]) in target_idxs:
                cm_idx = int(cur_mon["index"])
                cm_st = self.screens[cm_idx]
                if bool(cfg["laser_auto_calibrate"]) and cm_st.H is not None:
                    os_local = (lag_os_x - float(cur_mon["left"]), lag_os_y - float(cur_mon["top"]))
                    expected_cursor_cam = cm_st.map_local_to_cam(os_local)
                    if self.beacon.is_visible() and beacon_mode != "off":
                        cursor_obs = detect_cursor_beacon(
                            frame_bgr,
                            screen_quad_norm=cm_st.quad,
                            expected_cam_norm=expected_cursor_cam,
                            search_radius_norm=0.26,
                        )
                    elif beacon_mode == "off" and expected_cursor_cam is not None:
                        small_g = cv2.cvtColor(
                            cv2.resize(
                                frame_bgr,
                                (320, max(120, int(round(frame_bgr.shape[0] * 320.0 / frame_bgr.shape[1])))),
                                interpolation=cv2.INTER_AREA,
                            ),
                            cv2.COLOR_BGR2GRAY,
                        )
                        cursor_obs = detect_cursor_motion_fallback(small_g, self._prev_small_gray, expected_cursor_cam)
                        self._prev_small_gray = small_g

                    if cursor_obs["detected"] and cursor_obs["pos"] is not None:
                        obs_cam = (float(cursor_obs["pos"][0]), float(cursor_obs["pos"][1]))
                        pred_no_servo = cm_st.map_cam_to_local(obs_cam, cur_mon, include_servo=False)
                        pred_with_servo = cm_st.map_cam_to_local(obs_cam, cur_mon, include_servo=True)

                        if pred_no_servo is not None:
                            m_err_x = os_local[0] - pred_no_servo[0]
                            m_err_y = os_local[1] - pred_no_servo[1]
                            cm_st.last_model_err_px = (m_err_x, m_err_y)
                            model_err_out = [round(m_err_x, 1), round(m_err_y, 1)]

                        # 仅当绿点也在同一块显示器上时计算同屏「光标↔绿点」实测差距
                        if laser_cam is not None and pred_with_servo is not None:
                            routed = self._select_screen_for_laser(laser_cam)
                            if routed is not None and routed[0] == cm_idx:
                                pred_l = routed[1]
                                gap_x = pred_l[0] - pred_with_servo[0]
                                gap_y = pred_l[1] - pred_with_servo[1]
                                gap_dist = math.hypot(gap_x, gap_y)
                                cm_st.last_gap_px = (gap_x, gap_y)
                                gap_px_out = [round(gap_x, 1), round(gap_y, 1)]
                                gap_dist_out = round(gap_dist, 1)

                                if (
                                    bool(cfg["laser_mouse_enabled"])
                                    and laser_steady
                                    and 3.5 <= gap_dist <= 420.0
                                ):
                                    ki = 0.22
                                    cm_st.servo_bias[0] = float(np.clip(cm_st.servo_bias[0] + np.clip(gap_x * ki, -35.0, 35.0), -280.0, 280.0))
                                    cm_st.servo_bias[1] = float(np.clip(cm_st.servo_bias[1] + np.clip(gap_y * ki, -35.0, 35.0), -280.0, 280.0))

                        if laser_steady and cursor_obs["confidence"] >= 0.42 and (now - self._last_anchor_ts) >= 0.25:
                            self._last_anchor_ts = now
                            is_new = cm_st.record_anchor(obs_cam, os_local, cur_mon, now)
                            need_refit = len(cm_st.anchors) >= 4 and (
                                is_new or (cm_st.last_model_err_px is not None and math.hypot(*cm_st.last_model_err_px) > 12.0)
                            )
                            if need_refit and cm_st.fit_from_anchors(cur_mon):
                                self._save_calibration()

            # 4. 跨屏路由：将绿点坐标映射至命中的物理显示器并驱动鼠标
            if laser_cam is not None:
                routed = self._select_screen_for_laser(laser_cam)
                if routed is not None:
                    hit_idx, local_pt = routed
                    if self._active_laser_mon_idx != hit_idx:
                        self._active_laser_mon_idx = hit_idx
                        self._filter.reset()
                    hit_mon = self.mouse.get_monitor(hit_idx)
                    mw, mh = float(hit_mon["width"]), float(hit_mon["height"])
                    clamped_x = max(0.0, min(mw - 1.0, local_pt[0]))
                    clamped_y = max(0.0, min(mh - 1.0, local_pt[1]))
                    fx, fy = self._filter.filter((clamped_x, clamped_y), now)
                    tx = int(round(float(hit_mon["left"]) + max(0.0, min(mw - 1.0, fx))))
                    ty = int(round(float(hit_mon["top"]) + max(0.0, min(mh - 1.0, fy))))
                    laser_screen_px = [tx, ty]
                    laser_screen_norm = [round(fx / max(mw, 1.0), 4), round(fy / max(mh, 1.0), 4)]

                    if bool(cfg["laser_mouse_enabled"]):
                        deadzone = float(cfg["laser_deadzone_px"])
                        if math.hypot(tx - os_x, ty - os_y) >= deadzone:
                            if self.mouse.set_cursor_pos(tx, ty):
                                moved_mouse = True

            self.latest_telemetry = self._build_telemetry(
                laser_cam=laser_cam,
                laser_screen_px=laser_screen_px,
                laser_screen_norm=laser_screen_norm,
                laser_conf=float(laser_det.get("confidence", 0.0)),
                moved_mouse=moved_mouse,
                os_px=(os_x, os_y),
                cursor_obs=cursor_obs,
                expected_cursor_cam=expected_cursor_cam,
                gap_px_out=gap_px_out,
                gap_dist_out=gap_dist_out,
                model_err_out=model_err_out,
            )
            return dict(self.latest_telemetry)

    def _process_active_sweep(self, frame_bgr: np.ndarray, now: float) -> None:
        """执行多屏/单屏主动光标信标自校准状态机（每点停留 0.52s）"""
        total = len(self._sweep_targets)
        idx = self._sweep_idx
        m_idx, sx, sy = self._sweep_targets[idx]
        mon = self.mouse.get_monitor(m_idx)
        abs_x = int(round(float(mon["left"]) + sx))
        abs_y = int(round(float(mon["top"]) + sy))

        self.mouse.set_cursor_pos(abs_x, abs_y)
        self.beacon.update(True, (abs_x, abs_y), large=True)

        elapsed = now - self._sweep_step_start
        obs = detect_cursor_beacon(frame_bgr, screen_quad_norm=None, expected_cam_norm=None)
        if elapsed >= 0.17 and obs["detected"] and obs["pos"] is not None:
            self._sweep_samples.append((float(obs["pos"][0]), float(obs["pos"][1])))

        self._sweep_progress = (idx + min(1.0, elapsed / 0.52)) / float(max(total, 1))
        self._sweep_status = f"校准显示器 #{m_idx + 1} · 点 {idx + 1}/{total}（采得 {len(self._sweep_samples)} 帧）"

        if elapsed >= 0.52:
            if self._sweep_samples:
                arr = np.array(self._sweep_samples, dtype=np.float64)
                med = (float(np.median(arr[:, 0])), float(np.median(arr[:, 1])))
                self._sweep_pairs_by_mon[m_idx].append((med, (sx, sy)))
            self._sweep_idx += 1
            self._sweep_samples = []
            self._sweep_step_start = now

            if self._sweep_idx >= total:
                self._sweep_active = False
                self.beacon.update(False, large=False)
                if self._sweep_saved_cursor is not None:
                    self.mouse.set_cursor_pos(*self._sweep_saved_cursor)

                ok_names = []
                miss_names = []
                for mi in self._sweep_mon_list:
                    pairs = self._sweep_pairs_by_mon.get(mi, [])
                    st = self.screens[mi]
                    m_info = self.mouse.get_monitor(mi)
                    if len(pairs) >= 4:
                        st.anchors.clear()
                        for cam_pt, scr_pt in pairs:
                            st.record_anchor(cam_pt, scr_pt, m_info, now)
                        if st.fit_from_anchors(m_info):
                            ok_names.append(f"屏#{mi + 1}(RMSE {st.rmse_px}px)")
                            continue
                    miss_names.append(f"屏#{mi + 1}({len(pairs)}/5点)")

                self._save_calibration()
                if ok_names:
                    msg = f"自校准完成：{', '.join(ok_names)}"
                    if miss_names:
                        msg += f"；未完整入镜：{', '.join(miss_names)}"
                    self._sweep_status = msg
                    self._sweep_progress = 1.0
                else:
                    self._sweep_status = f"未检测到足够信标点（{', '.join(miss_names)}），请确认镜头对准显示器"
                    self._sweep_progress = 0.0
            else:
                nm, nx, ny = self._sweep_targets[self._sweep_idx]
                nmon = self.mouse.get_monitor(nm)
                self.mouse.set_cursor_pos(int(round(float(nmon["left"]) + nx)), int(round(float(nmon["top"]) + ny)))

        self.latest_telemetry = self._build_telemetry(
            os_px=(abs_x, abs_y),
            cursor_obs=obs,
        )
