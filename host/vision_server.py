# Copyright (c) 2026 Niyredra All rights reserved.
#
# @date: 12/04/2026, 06:08 PM
# @author: Niyredra <Astroline_kamu@outlook.com>
#
# https://niyredra.com
#
# 在下Niyredra，全宇宙最凶狠的龙！
# 嗷～

"""
NyxCube-50 实时视觉视图与遥测数据推送服务（端口 8768）

职责说明：
1. 自动识别并锁定舜鑫 SHUNCCM 1080P 2.8mm 120° 宽动态 USB 摄像头（避免误唤起 iPhone 连续互通摄像头）
2. 独立采集线程持续以 30fps 拉取画面，单生产者多消费者零积压，同步输出低延迟 MJPEG 视频流（/stream/mjpeg）
3. 每帧实时解算曝光/WDR 分布、32 桶亮度直方图、5 区对焦锐度（含调焦峰值记录）、帧间噪点、运动质心与 ArUco 4x4 标记位姿
4. 通过 WebSocket（/ws/vision）以 20~30Hz 实时推送结构化 JSON 数据，支持任意第三方客户端接入及一键转发至 NyxCube 主中枢（8765）
"""

from __future__ import annotations

import asyncio
import ctypes
import json
import math
import os
import socket
import subprocess
import sys
import threading
import time
import traceback
import urllib.error
import urllib.request
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, Response, StreamingResponse

os.environ.setdefault("MPLCONFIGDIR", "/tmp/nyxcube_mpl")

try:
    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision as mp_vision
    HAS_MEDIAPIPE = True
except Exception:
    mp = None  # type: ignore[assignment]
    mp_python = None  # type: ignore[assignment]
    mp_vision = None  # type: ignore[assignment]
    HAS_MEDIAPIPE = False

try:
    import onnxruntime as ort
    HAS_ORT = True
except Exception:
    ort = None  # type: ignore[assignment]
    HAS_ORT = False

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from laser_screen_control import LaserScreenController  # noqa: E402
from thermal_monitor import ThermalMonitor  # noqa: E402

WEB_DIR = BASE_DIR / "web"
MODELS_DIR = BASE_DIR / "models"
SNAPSHOTS_DIR = BASE_DIR / "snapshots"
SNAPSHOTS_DIR.mkdir(parents=True, exist_ok=True)

VISION_PORT = int(os.environ.get("NYXCUBE_VISION_PORT", "8768"))
HUB_EVENT_URL = os.environ.get("NYXCUBE_HUB_EVENT_URL", "http://127.0.0.1:8765/api/event")

ALLOWED_RESOLUTIONS = {
    "1920x1080": (1920, 1080),
    "1280x720": (1280, 720),
    "640x480": (640, 480),
}
ALLOWED_ROTATIONS = {0, 90, 180, 270}
ALLOWED_DEPTH_MODELS = {"midas", "dav2", "lingbot"}
DEPTH_COLORMAPS = {
    "turbo": cv2.COLORMAP_TURBO,
    "inferno": cv2.COLORMAP_INFERNO,
    "magma": cv2.COLORMAP_MAGMA,
    "gray": None,
}
LINGBOT_REPO_DIR = MODELS_DIR / "lingbot-depth"
LINGBOT_WEIGHT_PATH = MODELS_DIR / "lingbot_depth_vitl14_v0.5.pt"


# ==============================================================================
# 网络探测与本机摄像头枚举
# ==============================================================================
def _is_usable_lan_ip(ip: str) -> bool:
    if not ip:
        return False
    return not ip.startswith(("127.", "169.254.", "198.18.", "198.19.", "0."))


def detect_lan_ip() -> str:
    """探测宿主机真实局域网 IPv4 地址（避开代理虚拟网卡）"""
    if sys.platform == "darwin":
        for iface in ("en0", "en1", "en2", "en3", "en4", "en5"):
            try:
                res = subprocess.run(
                    ["ipconfig", "getifaddr", iface],
                    capture_output=True,
                    text=True,
                    timeout=0.5,
                )
                ip = res.stdout.strip()
                if res.returncode == 0 and _is_usable_lan_ip(ip):
                    return ip
            except (OSError, subprocess.SubprocessError):
                continue
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("223.5.5.5", 80))
            ip = s.getsockname()[0]
            if _is_usable_lan_ip(ip):
                return ip
    except OSError:
        pass
    return "127.0.0.1"


def _enumerate_avfoundation_raw() -> list[dict[str, str]]:
    """
    通过 macOS Objective-C Runtime 直接调用 AVFoundation 的
    [AVCaptureDevice devicesWithMediaType:@"vide"]，与 OpenCV 底层来源保持 100% 一致。
    """
    try:
        from ctypes import c_char_p, c_ulong, c_void_p

        objc = ctypes.cdll.LoadLibrary("/usr/lib/libobjc.A.dylib")
        ctypes.cdll.LoadLibrary("/System/Library/Frameworks/AVFoundation.framework/AVFoundation")

        objc.objc_getClass.argtypes = [c_char_p]
        objc.objc_getClass.restype = c_void_p
        objc.sel_registerName.argtypes = [c_char_p]
        objc.sel_registerName.restype = c_void_p

        msg_id_0 = ctypes.CFUNCTYPE(c_void_p, c_void_p, c_void_p)(("objc_msgSend", objc))
        msg_id_1_ptr = ctypes.CFUNCTYPE(c_void_p, c_void_p, c_void_p, c_void_p)(("objc_msgSend", objc))
        msg_id_1_str = ctypes.CFUNCTYPE(c_void_p, c_void_p, c_void_p, c_char_p)(("objc_msgSend", objc))
        msg_ulong_0 = ctypes.CFUNCTYPE(c_ulong, c_void_p, c_void_p)(("objc_msgSend", objc))
        msg_id_1_ulong = ctypes.CFUNCTYPE(c_void_p, c_void_p, c_void_p, c_ulong)(("objc_msgSend", objc))
        msg_cstr_0 = ctypes.CFUNCTYPE(c_char_p, c_void_p, c_void_p)(("objc_msgSend", objc))

        def sel(name: bytes) -> c_void_p:
            return objc.sel_registerName(name)

        def nsstr(s: str) -> c_void_p:
            cls_ns = objc.objc_getClass(b"NSString")
            return msg_id_1_str(cls_ns, sel(b"stringWithUTF8String:"), s.encode("utf-8"))

        def py_str(ns: c_void_p) -> str:
            if not ns:
                return ""
            c = msg_cstr_0(ns, sel(b"UTF8String"))
            return c.decode("utf-8", errors="replace") if c else ""

        cls_dev = objc.objc_getClass(b"AVCaptureDevice")
        arr = msg_id_1_ptr(cls_dev, sel(b"devicesWithMediaType:"), nsstr("vide"))
        count = int(msg_ulong_0(arr, sel(b"count")))
        raw_list: list[dict[str, str]] = []
        for i in range(count):
            d = msg_id_1_ulong(arr, sel(b"objectAtIndex:"), i)
            raw_list.append(
                {
                    "name": py_str(msg_id_0(d, sel(b"localizedName"))),
                    "model_id": py_str(msg_id_0(d, sel(b"modelID"))),
                    "unique_id": py_str(msg_id_0(d, sel(b"uniqueID"))),
                }
            )
        return raw_list
    except Exception:
        return []


def discover_cameras_macos() -> list[dict[str, Any]]:
    """
    枚举 macOS 视频设备并严格按 uniqueID 字典序排列，
    与 OpenCV cap_avfoundation_mac.mm 的 [d1.uniqueID compare:d2.uniqueID] 索引 1:1 对齐！
    """
    if sys.platform != "darwin":
        return []

    raw_items = _enumerate_avfoundation_raw()
    if not raw_items:
        # 回退到 system_profiler JSON
        try:
            res = subprocess.run(
                ["system_profiler", "SPCameraDataType", "-json"],
                capture_output=True,
                text=True,
                timeout=3.0,
            )
            if res.returncode == 0 and res.stdout.strip():
                sp = json.loads(res.stdout).get("SPCameraDataType") or []
                for idx, item in enumerate(sp):
                    raw_items.append(
                        {
                            "name": str(item.get("_name") or f"Camera {idx}"),
                            "model_id": str(item.get("spcamera_model-id") or ""),
                            "unique_id": str(item.get("spcamera_unique-id") or ""),
                        }
                    )
        except (OSError, subprocess.SubprocessError, json.JSONDecodeError):
            return []

    # 关键：OpenCV AVFoundation 后端按 uniqueID 升序排列设备作为 VideoCapture(index) 映射表
    raw_items.sort(key=lambda item: item.get("unique_id", ""))

    devices: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_items):
        name = item["name"] or f"Camera {idx}"
        model = item["model_id"]
        uid = item["unique_id"]
        upper_name = name.upper()
        upper_model = model.upper()
        is_shunccm = ("SHUNCCM" in upper_name) or ("VENDORID_3141" in upper_model)
        is_continuity = ("IPHONE" in upper_model) or ("IPAD" in upper_model)
        is_usb = ("UVC CAMERA" in upper_model) or uid.startswith("0x")
        is_builtin = ("MACBOOK" in upper_name) or ("FACETIME" in upper_name)
        role = "USB 摄像头" if is_usb else ("手机连续互通" if is_continuity else ("本机内置" if is_builtin else "外接设备"))
        devices.append(
            {
                "index": idx,
                "name": name,
                "model_id": model,
                "unique_id": uid,
                "role": role,
                "is_shunccm": is_shunccm,
                "is_usb": is_usb,
                "is_continuity": is_continuity,
            }
        )
    return devices


def discover_cameras_windows() -> list[dict[str, Any]]:
    """Windows 下通过 PowerShell Get-PnpDevice 枚举视频采集设备（避免下拉框空白）"""
    if sys.platform != "win32":
        return []
    try:
        res = subprocess.run(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                "Get-PnpDevice -Class Camera,Image -Status OK | Select-Object FriendlyName,InstanceId | ConvertTo-Json -Compress",
            ],
            capture_output=True,
            text=True,
            timeout=3.0,
        )
        if res.returncode != 0 or not res.stdout.strip():
            return []
        raw = json.loads(res.stdout)
        items = raw if isinstance(raw, list) else [raw]
        devices: list[dict[str, Any]] = []
        for idx, item in enumerate(items):
            name = str(item.get("FriendlyName") or f"Camera #{idx}")
            inst = str(item.get("InstanceId") or "")
            upper_name = name.upper()
            is_shunccm = ("SHUNCCM" in upper_name) or ("VID_0C45" in inst.upper())
            is_usb = inst.upper().startswith("USB\\")
            devices.append(
                {
                    "index": idx,
                    "name": name,
                    "model_id": inst,
                    "unique_id": inst,
                    "role": "USB 摄像头" if is_usb else "视频设备",
                    "is_shunccm": is_shunccm,
                    "is_usb": is_usb,
                    "is_continuity": False,
                }
            )
        return devices
    except Exception:
        return []


def discover_cameras() -> list[dict[str, Any]]:
    if sys.platform == "darwin":
        return discover_cameras_macos()
    if sys.platform == "win32":
        return discover_cameras_windows()
    return []


def resolve_default_camera() -> tuple[int, str, list[dict[str, Any]]]:
    """优先锁定 SHUNCCM / USB 摄像头，绝不默认连手机连续互通摄像头"""
    devices = discover_cameras()
    env_idx = os.environ.get("NYXCUBE_CAM_INDEX")
    if env_idx is not None and env_idx.strip().isdigit():
        idx = int(env_idx.strip())
        name = next((d["name"] for d in devices if d["index"] == idx), f"Camera #{idx}")
        return idx, name, devices

    for d in devices:
        if d["is_shunccm"]:
            return int(d["index"]), str(d["name"]), devices

    for d in devices:
        if d.get("is_usb") and not d["is_continuity"]:
            return int(d["index"]), str(d["name"]), devices

    for d in devices:
        if not d["is_continuity"]:
            return int(d["index"]), str(d["name"]), devices

    if devices:
        return int(devices[0]["index"]), str(devices[0]["name"]), devices
    return 0, "USB Camera #0", []


# ==============================================================================
# 实时视觉采集、分析与数据广播器
# ==============================================================================
class VisionHub:
    """管理所有订阅 /ws/vision 的实时 WebSocket 客户端"""

    def __init__(self) -> None:
        self._loop: asyncio.AbstractEventLoop | None = None
        self._clients: set[WebSocket] = set()
        self._lock = threading.Lock()

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    async def register(self, ws: WebSocket) -> None:
        await ws.accept()
        with self._lock:
            self._clients.add(ws)

    def unregister(self, ws: WebSocket) -> None:
        with self._lock:
            self._clients.discard(ws)

    @property
    def client_count(self) -> int:
        with self._lock:
            return len(self._clients)

    def publish_threadsafe(self, payload: dict[str, Any]) -> None:
        if self._loop is None or self._loop.is_closed():
            return
        with self._lock:
            if not self._clients:
                return
        text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        asyncio.run_coroutine_threadsafe(self._broadcast_text(text), self._loop)

    async def _broadcast_text(self, text: str) -> None:
        with self._lock:
            targets = list(self._clients)
        if not targets:
            return
        dead: list[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_text(text)
            except Exception:
                dead.append(ws)
        if dead:
            with self._lock:
                for ws in dead:
                    self._clients.discard(ws)


# ==============================================================================
# 异步 MediaPipe AI 视觉引擎（面部 478 点/表情/头姿 + 肢体 33 点骨骼 + 双手 21 点手势）
# ==============================================================================
def _build_face_contour_topology() -> tuple[list[int], dict[str, list[list[int]]]]:
    """
    提取 MediaPipe 面部轮廓拓扑（轮廓、双目、虹膜、眉毛、鼻梁、双唇）：
    返回 (压缩顶点索引表, 各部位在压缩表中的边索引)，单帧仅传输 ~140 顶点即可绘制完整面部网格轮廓。
    """
    if not HAS_MEDIAPIPE or mp_vision is None or not hasattr(mp_vision, "FaceLandmarksConnections"):
        return [], {}
    fc = mp_vision.FaceLandmarksConnections
    groups = {
        "oval": getattr(fc, "FACE_LANDMARKS_FACE_OVAL", []),
        "left_eye": getattr(fc, "FACE_LANDMARKS_LEFT_EYE", []),
        "right_eye": getattr(fc, "FACE_LANDMARKS_RIGHT_EYE", []),
        "left_eyebrow": getattr(fc, "FACE_LANDMARKS_LEFT_EYEBROW", []),
        "right_eyebrow": getattr(fc, "FACE_LANDMARKS_RIGHT_EYEBROW", []),
        "lips": getattr(fc, "FACE_LANDMARKS_LIPS", []),
        "nose": getattr(fc, "FACE_LANDMARKS_NOSE", []),
        "left_iris": getattr(fc, "FACE_LANDMARKS_LEFT_IRIS", []),
        "right_iris": getattr(fc, "FACE_LANDMARKS_RIGHT_IRIS", []),
    }
    used_indices: set[int] = set()
    for conns in groups.values():
        for c in conns:
            used_indices.add(int(c.start))
            used_indices.add(int(c.end))
    idx_list = sorted(used_indices)
    remap = {orig: compact for compact, orig in enumerate(idx_list)}
    edges_map: dict[str, list[list[int]]] = {}
    for gname, conns in groups.items():
        edges_map[gname] = [[remap[int(c.start)], remap[int(c.end)]] for c in conns]
    return idx_list, edges_map


def _build_pose_and_hand_edges() -> tuple[list[list[int]], list[list[int]]]:
    pose_edges: list[list[int]] = []
    hand_edges: list[list[int]] = []
    if HAS_MEDIAPIPE and mp_vision is not None:
        if hasattr(mp_vision, "PoseLandmarksConnections"):
            pose_edges = [[int(c.start), int(c.end)] for c in mp_vision.PoseLandmarksConnections.POSE_LANDMARKS]
        if hasattr(mp_vision, "HandLandmarksConnections"):
            hand_edges = [[int(c.start), int(c.end)] for c in mp_vision.HandLandmarksConnections.HAND_CONNECTIONS]
    return pose_edges, hand_edges


def _classify_hand_gesture(pts: list[list[float]]) -> tuple[str, float]:
    """基于旋转与尺度不变几何比值的实时手势分类（捏合 / 张掌 / 握拳 / 指引 / 剪刀手 / 点赞）"""
    if len(pts) < 21:
        return "HAND", 1.0

    def dist2d(a: int, b: int) -> float:
        return math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1])

    palm_scale = max(dist2d(0, 9), 1e-4)
    pinch_ratio = dist2d(4, 8) / palm_scale

    idx_ext = dist2d(8, 0) > dist2d(6, 0) * 1.12
    mid_ext = dist2d(12, 0) > dist2d(10, 0) * 1.12
    rng_ext = dist2d(16, 0) > dist2d(14, 0) * 1.12
    pnk_ext = dist2d(20, 0) > dist2d(18, 0) * 1.12
    thumb_ext = dist2d(4, 17) > dist2d(3, 17) * 1.15

    ext_four = sum([idx_ext, mid_ext, rng_ext, pnk_ext])
    if pinch_ratio < 0.33 and (mid_ext or rng_ext or not idx_ext):
        return "PINCH", round(pinch_ratio, 3)
    if ext_four == 4:
        return "OPEN_PALM", round(pinch_ratio, 3)
    if ext_four == 0:
        if thumb_ext and pts[4][1] < pts[2][1] - 0.03:
            return "THUMB_UP", round(pinch_ratio, 3)
        return "FIST", round(pinch_ratio, 3)
    if idx_ext and not mid_ext and not rng_ext and not pnk_ext:
        return "POINT", round(pinch_ratio, 3)
    if idx_ext and mid_ext and not rng_ext and not pnk_ext:
        return "PEACE", round(pinch_ratio, 3)
    return "HAND", round(pinch_ratio, 3)


def _extract_head_pose_deg(mat: np.ndarray) -> dict[str, float] | None:
    """从 MediaPipe 4x4 面部变换矩阵解算头姿欧拉角（yaw / pitch / roll，单位度）"""
    try:
        arr = np.asarray(mat, dtype=np.float64)
        if arr.shape != (4, 4):
            return None
        r = arr[:3, :3]
        sy = math.sqrt(r[0, 0] * r[0, 0] + r[1, 0] * r[1, 0])
        pitch = math.degrees(math.atan2(r[2, 1], r[2, 2]))
        yaw = math.degrees(math.atan2(-r[2, 0], max(sy, 1e-6)))
        roll = math.degrees(math.atan2(r[1, 0], r[0, 0]))
        return {"yaw": round(yaw, 1), "pitch": round(pitch, 1), "roll": round(roll, 1)}
    except Exception:
        return None


class MediaPipeVisionEngine:
    """
    独立后台 AI 推理线程（与 30fps 视频采集完全解耦）：
    - 单槽覆盖最新帧，绝不积压延迟，不影响 MJPEG 满帧流畅度
    - 同步支持 FaceLandmarker（面部轮廓+表情+头姿）、PoseLandmarker（33点肢体骨骼）、HandLandmarker（双手21点+手势）
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._cond = threading.Condition(self._lock)
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

        self._pending_rgb: np.ndarray | None = None
        self._pending_flags: tuple[bool, bool, bool] = (True, True, True)
        self._pending_sig: tuple[int, int, int, int, bool, bool] | None = None
        self._active_sig: tuple[int, int, int, int, bool, bool] | None = None
        self._last_ts_ms: int = 0

        self.face_idx_list, self.face_edges = _build_face_contour_topology()
        self.pose_edges, self.hand_edges = _build_pose_and_hand_edges()

        self._face_lm: Any = None
        self._pose_lm: Any = None
        self._hand_lm: Any = None
        self.available: dict[str, bool] = {"face": False, "pose": False, "hands": False}

        self._load_models()

        self.latest_result: dict[str, Any] = {
            "ai_fps": 0.0,
            "total_ms": 0.0,
            "face": {"enabled": True, "available": self.available["face"], "detect_ms": 0.0, "count": 0, "faces": []},
            "pose": {"enabled": True, "available": self.available["pose"], "detect_ms": 0.0, "count": 0, "poses": []},
            "hands": {"enabled": True, "available": self.available["hands"], "detect_ms": 0.0, "count": 0, "hands": []},
        }

    def _load_models(self) -> None:
        if not HAS_MEDIAPIPE or mp_python is None or mp_vision is None:
            print("[VisionAI] 未安装 MediaPipe Tasks，面部/肢体识别已跳过")
            return

        # 重建前释放旧实例，避免切分辨率/旋转后 VIDEO 模式残留旧 ROI 追踪状态
        for attr in ("_face_lm", "_pose_lm", "_hand_lm"):
            old = getattr(self, attr, None)
            if old is not None:
                try:
                    old.close()
                except Exception:
                    pass
                setattr(self, attr, None)

        cpu_delegate = mp_python.BaseOptions.Delegate.CPU
        face_path = MODELS_DIR / "face_landmarker.task"
        if face_path.exists():
            try:
                self._face_lm = mp_vision.FaceLandmarker.create_from_options(
                    mp_vision.FaceLandmarkerOptions(
                        base_options=mp_python.BaseOptions(model_asset_path=str(face_path), delegate=cpu_delegate),
                        running_mode=mp_vision.RunningMode.VIDEO,
                        num_faces=2,
                        min_face_detection_confidence=0.60,
                        min_face_presence_confidence=0.60,
                        min_tracking_confidence=0.60,
                        output_face_blendshapes=True,
                        output_facial_transformation_matrixes=True,
                    )
                )
                self.available["face"] = True
            except Exception as exc:
                print(f"[VisionAI] FaceLandmarker 加载失败: {exc}")

        pose_path = MODELS_DIR / "pose_landmarker_lite.task"
        if pose_path.exists():
            try:
                self._pose_lm = mp_vision.PoseLandmarker.create_from_options(
                    mp_vision.PoseLandmarkerOptions(
                        base_options=mp_python.BaseOptions(model_asset_path=str(pose_path), delegate=cpu_delegate),
                        running_mode=mp_vision.RunningMode.VIDEO,
                        num_poses=2,
                        min_pose_detection_confidence=0.55,
                        min_pose_presence_confidence=0.55,
                        min_tracking_confidence=0.55,
                    )
                )
                self.available["pose"] = True
            except Exception as exc:
                print(f"[VisionAI] PoseLandmarker 加载失败: {exc}")

        hand_path = MODELS_DIR / "hand_landmarker.task"
        if hand_path.exists():
            try:
                self._hand_lm = mp_vision.HandLandmarker.create_from_options(
                    mp_vision.HandLandmarkerOptions(
                        base_options=mp_python.BaseOptions(model_asset_path=str(hand_path), delegate=cpu_delegate),
                        running_mode=mp_vision.RunningMode.VIDEO,
                        num_hands=2,
                        min_hand_detection_confidence=0.55,
                        min_hand_presence_confidence=0.55,
                        min_tracking_confidence=0.55,
                    )
                )
                self.available["hands"] = True
            except Exception as exc:
                print(f"[VisionAI] HandLandmarker 加载失败: {exc}")

        print(f"[VisionAI] 模型加载状态: {self.available}")

    def topology_payload(self) -> dict[str, Any]:
        return {
            "available": dict(self.available),
            "face_edges": self.face_edges,
            "pose_edges": self.pose_edges,
            "hand_edges": self.hand_edges,
        }

    def start(self) -> None:
        if not any(self.available.values()):
            return
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run_loop, name="nyxcube-mp-ai", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        with self._cond:
            self._cond.notify_all()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=2.0)

    def submit_frame(
        self,
        frame_bgr: np.ndarray,
        face_on: bool,
        pose_on: bool,
        hand_on: bool,
        geom_sig: tuple[int, int, int, int, bool, bool] | None = None,
    ) -> None:
        """非阻塞提交最新帧给 AI 线程（降采样至最长边 480px 降低延迟，画面几何变化时自动重置追踪器）"""
        if not any(self.available.values()):
            return
        if not (face_on or pose_on or hand_on):
            with self._lock:
                self.latest_result["face"] = {"enabled": False, "available": self.available["face"], "detect_ms": 0.0, "count": 0, "faces": []}
                self.latest_result["pose"] = {"enabled": False, "available": self.available["pose"], "detect_ms": 0.0, "count": 0, "poses": []}
                self.latest_result["hands"] = {"enabled": False, "available": self.available["hands"], "detect_ms": 0.0, "count": 0, "hands": []}
                self.latest_result["total_ms"] = 0.0
            return

        h, w = frame_bgr.shape[:2]
        max_side = max(w, h)
        if max_side > 480:
            s = 480.0 / float(max_side)
            small = cv2.resize(frame_bgr, (int(round(w * s)), int(round(h * s))), interpolation=cv2.INTER_AREA)
        else:
            small = frame_bgr
        rgb = np.ascontiguousarray(cv2.cvtColor(small, cv2.COLOR_BGR2RGB))

        with self._cond:
            self._pending_rgb = rgb
            self._pending_flags = (face_on, pose_on, hand_on)
            self._pending_sig = geom_sig
            self._cond.notify()

    def get_latest(self) -> dict[str, Any]:
        with self._lock:
            return dict(self.latest_result)

    def _run_loop(self) -> None:
        ai_times: deque[float] = deque(maxlen=30)
        while not self._stop.is_set():
            with self._cond:
                while self._pending_rgb is None and not self._stop.is_set():
                    self._cond.wait(timeout=0.5)
                if self._stop.is_set():
                    break
                rgb = self._pending_rgb
                face_on, pose_on, hand_on = self._pending_flags
                geom_sig = self._pending_sig
                self._pending_rgb = None

            if rgb is None:
                continue

            try:
                # 画面分辨率 / 旋转 / 镜像 / 摄像头变化时重置 VIDEO 追踪状态，杜绝旧 ROI 错位畸变
                if geom_sig is not None and self._active_sig is not None and geom_sig != self._active_sig:
                    self._load_models()
                self._active_sig = geom_sig

                now_ms = int(time.monotonic() * 1000.0)
                if now_ms <= self._last_ts_ms:
                    now_ms = self._last_ts_ms + 1
                self._last_ts_ms = now_ms

                img_h, img_w = rgb.shape[:2]
                mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                t_all0 = time.perf_counter()

                # 1. 面部 478 点 + 头姿 + 关键表情系数
                face_out: dict[str, Any] = {
                    "enabled": face_on,
                    "available": self.available["face"],
                    "detect_ms": 0.0,
                    "count": 0,
                    "faces": [],
                }
                if face_on and self._face_lm is not None:
                    tf0 = time.perf_counter()
                    fres = self._face_lm.detect_for_video(mp_img, now_ms)
                    face_out["detect_ms"] = round((time.perf_counter() - tf0) * 1000.0, 2)
                    faces_list = []
                    for i, lms in enumerate(fres.face_landmarks or []):
                        xs = [float(p.x) for p in lms]
                        ys = [float(p.y) for p in lms]
                        raw_x0, raw_x1 = min(xs), max(xs)
                        raw_y0, raw_y1 = min(ys), max(ys)
                        raw_w = raw_x1 - raw_x0
                        raw_h = raw_y1 - raw_y0

                        # 过滤极端畸变或明显越界的误检鬼影框
                        if raw_w < 0.03 or raw_h < 0.04 or raw_w > 0.92 or raw_h > 0.95:
                            continue
                        px_aspect = (raw_w * img_w) / max(raw_h * img_h, 1.0)
                        if px_aspect < 0.35 or px_aspect > 2.2:
                            continue

                        # 478 点顶边止于眉骨，向外补自然人脸留白（上方额头 +16%、左右 +8%、下巴 +6%）
                        x0 = max(0.0, raw_x0 - raw_w * 0.08)
                        x1 = min(1.0, raw_x1 + raw_w * 0.08)
                        y0 = max(0.0, raw_y0 - raw_h * 0.16)
                        y1 = min(1.0, raw_y1 + raw_h * 0.06)

                        pts_compact = [[round(float(lms[idx].x), 4), round(float(lms[idx].y), 4)] for idx in self.face_idx_list]

                        head_pose = None
                        if fres.facial_transformation_matrixes and i < len(fres.facial_transformation_matrixes):
                            head_pose = _extract_head_pose_deg(fres.facial_transformation_matrixes[i])

                        expr: dict[str, float] = {}
                        if fres.face_blendshapes and i < len(fres.face_blendshapes):
                            bmap = {b.category_name: float(b.score) for b in fres.face_blendshapes[i]}
                            expr = {
                                "smile": round(0.5 * (bmap.get("mouthSmileLeft", 0.0) + bmap.get("mouthSmileRight", 0.0)), 2),
                                "jaw_open": round(bmap.get("jawOpen", 0.0), 2),
                                "blink_l": round(bmap.get("eyeBlinkLeft", 0.0), 2),
                                "blink_r": round(bmap.get("eyeBlinkRight", 0.0), 2),
                                "brow_up": round(bmap.get("browInnerUp", 0.0), 2),
                                "pucker": round(bmap.get("mouthPucker", 0.0), 2),
                            }

                        faces_list.append(
                            {
                                "id": i,
                                "bbox": [round(x0, 4), round(y0, 4), round(x1 - x0, 4), round(y1 - y0, 4)],
                                "head_pose": head_pose,
                                "expressions": expr,
                                "pts": pts_compact,
                            }
                        )
                    face_out["count"] = len(faces_list)
                    face_out["faces"] = faces_list

                # 2. 全身 / 上半身 33 点肢体骨骼
                pose_out: dict[str, Any] = {
                    "enabled": pose_on,
                    "available": self.available["pose"],
                    "detect_ms": 0.0,
                    "count": 0,
                    "poses": [],
                }
                if pose_on and self._pose_lm is not None:
                    tp0 = time.perf_counter()
                    pres = self._pose_lm.detect_for_video(mp_img, now_ms)
                    pose_out["detect_ms"] = round((time.perf_counter() - tp0) * 1000.0, 2)
                    poses_list = []
                    for i, lms in enumerate(pres.pose_landmarks or []):
                        pts33 = [
                            [
                                round(float(p.x), 4),
                                round(float(p.y), 4),
                                round(float(p.z), 4),
                                round(float(getattr(p, "visibility", 1.0) or 0.0), 2),
                            ]
                            for p in lms
                        ]
                        vis_pts = [p for p in pts33 if p[3] >= 0.35]
                        if vis_pts:
                            xs = [p[0] for p in vis_pts]
                            ys = [p[1] for p in vis_pts]
                            bbox = [
                                round(max(0.0, min(xs)), 4),
                                round(max(0.0, min(ys)), 4),
                                round(min(1.0, max(xs)) - max(0.0, min(xs)), 4),
                                round(min(1.0, max(ys)) - max(0.0, min(ys)), 4),
                            ]
                        else:
                            bbox = None

                        metrics: dict[str, Any] = {"visible_joints": sum(1 for p in pts33 if p[3] >= 0.5)}
                        if len(pts33) >= 17:
                            ls, rs = pts33[11], pts33[12]
                            lw, rw = pts33[15], pts33[16]
                            if ls[3] >= 0.4 and rs[3] >= 0.4:
                                tilt = math.degrees(math.atan2(ls[1] - rs[1], ls[0] - rs[0]))
                                metrics["shoulder_tilt_deg"] = round(tilt, 1)
                            metrics["left_arm_raised"] = bool(lw[3] >= 0.45 and ls[3] >= 0.45 and lw[1] < ls[1] - 0.05)
                            metrics["right_arm_raised"] = bool(rw[3] >= 0.45 and rs[3] >= 0.45 and rw[1] < rs[1] - 0.05)

                        poses_list.append({"id": i, "bbox": bbox, "metrics": metrics, "landmarks": pts33})
                    pose_out["count"] = len(poses_list)
                    pose_out["poses"] = poses_list

                # 3. 双手 21 点骨骼 + 实时手势分类
                hand_out: dict[str, Any] = {
                    "enabled": hand_on,
                    "available": self.available["hands"],
                    "detect_ms": 0.0,
                    "count": 0,
                    "hands": [],
                }
                if hand_on and self._hand_lm is not None:
                    th0 = time.perf_counter()
                    hres = self._hand_lm.detect_for_video(mp_img, now_ms)
                    hand_out["detect_ms"] = round((time.perf_counter() - th0) * 1000.0, 2)
                    hands_list = []
                    for i, lms in enumerate(hres.hand_landmarks or []):
                        pts21 = [[round(float(p.x), 4), round(float(p.y), 4), round(float(p.z), 4)] for p in lms]
                        xs = [p[0] for p in pts21]
                        ys = [p[1] for p in pts21]
                        bbox = [
                            round(max(0.0, min(xs)), 4),
                            round(max(0.0, min(ys)), 4),
                            round(min(1.0, max(xs)) - max(0.0, min(xs)), 4),
                            round(min(1.0, max(ys)) - max(0.0, min(ys)), 4),
                        ]
                        side = "Hand"
                        score = 0.0
                        if hres.handedness and i < len(hres.handedness) and hres.handedness[i]:
                            side = str(hres.handedness[i][0].category_name or "Hand")
                            score = round(float(hres.handedness[i][0].score or 0.0), 2)
                        gesture, pinch_ratio = _classify_hand_gesture(pts21)
                        hands_list.append(
                            {
                                "id": i,
                                "handedness": side,
                                "score": score,
                                "gesture": gesture,
                                "pinch_ratio": pinch_ratio,
                                "index_tip": pts21[8][:2],
                                "palm_center": pts21[9][:2],
                                "bbox": bbox,
                                "landmarks": pts21,
                            }
                        )
                    hand_out["count"] = len(hands_list)
                    hand_out["hands"] = hands_list

                t_all1 = time.perf_counter()
                ai_times.append(t_all1)
                if len(ai_times) >= 2:
                    span = ai_times[-1] - ai_times[0]
                    ai_fps = (len(ai_times) - 1) / span if span > 0 else 0.0
                else:
                    ai_fps = 0.0

                with self._lock:
                    self.latest_result = {
                        "ai_fps": round(ai_fps, 1),
                        "total_ms": round((t_all1 - t_all0) * 1000.0, 2),
                        "face": face_out,
                        "pose": pose_out,
                        "hands": hand_out,
                    }
            except Exception as exc:
                print(f"[VisionAI] AI 单帧推理异常: {exc}")
                traceback.print_exc()
                time.sleep(0.05)


# ==============================================================================
# 异步单目实时深度估计引擎（MiDaS v2.1 CoreML 35fps + Depth Anything V2 FP16）
# ==============================================================================
class MonocularDepthEngine:
    """
    独立后台单目深度推理线程：
    - 默认加载 MiDaS v2.1 Small（Apple CoreML NeuralNetwork 加速 ~28ms / 35fps），支持热切 Depth Anything V2 Small
    - 使用时间域 EMA 平滑分位数归一化（p2..p98），消除伪彩色闪烁
    - 同步输出 640px 伪彩色深度图 JPEG 流（/stream/depth）与结构化深度遥测（中心深度、最近目标点、8x5 深度矩阵）
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._cond = threading.Condition(self._lock)
        self._jpeg_cond = threading.Condition(self._lock)
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

        self._pending_bgr: np.ndarray | None = None
        self._pending_cfg: tuple[bool, str, str, int] = (True, "midas", "turbo", 80)

        self._sessions: dict[str, Any] = {}
        self._lingbot_model: Any = None
        self._lingbot_device: Any = None
        self._lingbot_use_bf16: bool = True
        self._lingbot_num_tokens: int = 512
        self._model_paths: dict[str, Path] = {
            "midas": MODELS_DIR / "midas_v21_small_256.onnx",
            "dav2": MODELS_DIR / "depth_anything_v2_vits_fp16.onnx",
            "lingbot": LINGBOT_WEIGHT_PATH,
        }
        self.models_available: dict[str, bool] = {
            "midas": bool(HAS_ORT and self._model_paths["midas"].exists()),
            "dav2": bool(HAS_ORT and self._model_paths["dav2"].exists()),
            "lingbot": bool(LINGBOT_REPO_DIR.exists() and LINGBOT_WEIGHT_PATH.exists()),
        }
        self.available: bool = any(self.models_available.values())

        self._ema_lo: float | None = None
        self._ema_hi: float | None = None
        self._ema_model: str = ""

        self.depth_seq: int = 0
        self.latest_depth_jpeg: bytes | None = None
        self.latest_depth_norm: np.ndarray | None = None
        self.latest_depth_metric: np.ndarray | None = None
        self.latest_telemetry: dict[str, Any] = {
            "enabled": True,
            "available": self.available,
            "models_available": dict(self.models_available),
            "model": "midas" if self.models_available["midas"] else "dav2",
            "colormap": "turbo",
            "is_metric": False,
            "fps": 0.0,
            "infer_ms": 0.0,
            "center_rel": 0.0,
            "center_m": None,
            "near_m": None,
            "far_m": None,
            "mean_rel": 0.0,
            "near_rel": 0.0,
            "far_rel": 0.0,
            "closest_point": None,
            "grid_8x5": [],
        }

        # 启动时预热默认 MiDaS 模型（极速 CoreML 35fps），dav2 / lingbot 按需懒加载节省内存
        default_m = self.latest_telemetry["model"]
        if self.models_available.get(default_m):
            self._ensure_session(default_m)

    def _ensure_lingbot(self) -> tuple[Any, Any]:
        """按需懒加载蚂蚁 LingBot-Depth v0.5 (ViT-L/14) 至 Apple Silicon MPS GPU"""
        if self._lingbot_model is not None:
            return self._lingbot_model, self._lingbot_device
        if not (LINGBOT_REPO_DIR.exists() and LINGBOT_WEIGHT_PATH.exists()):
            return None, None
        try:
            import warnings
            import torch

            warnings.filterwarnings("ignore", message=".*MPS autocast.*")

            repo_str = str(LINGBOT_REPO_DIR)
            if repo_str not in sys.path:
                sys.path.insert(0, repo_str)
            from mdm.model.v2 import MDMModel

            dev = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
            print(f"[DepthAI] 正在加载蚂蚁 LingBot-Depth v0.5 (ViT-L/14) -> {dev} ...")
            model = MDMModel.from_pretrained(str(LINGBOT_WEIGHT_PATH))
            model.enable_pytorch_native_sdpa()
            model.eval()
            model = model.to(dev)
            self._lingbot_model = model
            self._lingbot_device = dev
            self.models_available["lingbot"] = True
            print(f"[DepthAI] 蚂蚁 LingBot-Depth v0.5 加载完成 ({dev}, tokens={self._lingbot_num_tokens})")
            return self._lingbot_model, self._lingbot_device
        except Exception as exc:
            print(f"[DepthAI] LingBot-Depth 加载失败: {exc}")
            traceback.print_exc()
            return None, None

    def _ensure_session(self, model_key: str) -> Any:
        if model_key in self._sessions:
            return self._sessions[model_key]
        if not HAS_ORT or ort is None or not self.models_available.get(model_key):
            return None
        path = str(self._model_paths[model_key])
        try:
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = 3
            if model_key == "midas" and sys.platform == "darwin":
                providers: list[Any] = [
                    ("CoreMLExecutionProvider", {"ModelFormat": "NeuralNetwork", "MLComputeUnits": "ALL"}),
                    "CPUExecutionProvider",
                ]
            else:
                providers = ["CPUExecutionProvider"]
            sess = ort.InferenceSession(path, sess_options=opts, providers=providers)
            self._sessions[model_key] = sess
            print(f"[DepthAI] 已加载单目深度模型: {model_key} ({sess.get_providers()[0]})")
            return sess
        except Exception as exc:
            print(f"[DepthAI] 模型 {model_key} 加载失败: {exc}")
            return None

    def start(self) -> None:
        if not self.available:
            return
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run_loop, name="nyxcube-depth", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        with self._cond:
            self._cond.notify_all()
        with self._jpeg_cond:
            self._jpeg_cond.notify_all()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=2.0)

    def submit_frame(self, frame_bgr: np.ndarray, enabled: bool, model_key: str, colormap: str, jpeg_q: int) -> None:
        if not self.available:
            return
        if not enabled:
            with self._lock:
                self.latest_telemetry["enabled"] = False
                self.latest_telemetry["fps"] = 0.0
                self.latest_telemetry["infer_ms"] = 0.0
            return
        # 降采样输入，减少主线程拷贝成本
        h, w = frame_bgr.shape[:2]
        if w > 640:
            s = 640.0 / float(w)
            small = cv2.resize(frame_bgr, (640, max(160, int(round(h * s)))), interpolation=cv2.INTER_AREA)
        else:
            small = frame_bgr.copy()
        with self._cond:
            self._pending_bgr = small
            self._pending_cfg = (enabled, model_key, colormap, jpeg_q)
            self._cond.notify()

    def wait_for_jpeg(self, last_seq: int, timeout: float = 1.0) -> tuple[int, bytes | None]:
        with self._jpeg_cond:
            if self.depth_seq == last_seq:
                self._jpeg_cond.wait(timeout=timeout)
            return self.depth_seq, self.latest_depth_jpeg

    def get_snapshot_jpeg(self) -> bytes:
        with self._lock:
            jpg = self.latest_depth_jpeg
        if jpg is None:
            raise HTTPException(status_code=503, detail="深度视图尚未生成画面（请确认已开启深度识别）")
        return jpg

    def sample_rel_depth(self, nx: float, ny: float) -> float | None:
        """在最新相对深度图（0=最远, 1=最近）中按归一化坐标采样局部 3x3 中值"""
        with self._lock:
            dmap = self.latest_depth_norm
        if dmap is None or dmap.size == 0:
            return None
        dh, dw = dmap.shape[:2]
        cx = max(0, min(dw - 1, int(round(nx * (dw - 1)))))
        cy = max(0, min(dh - 1, int(round(ny * (dh - 1)))))
        patch = dmap[max(0, cy - 1) : min(dh, cy + 2), max(0, cx - 1) : min(dw, cx + 2)]
        return round(float(np.median(patch)), 3)

    def get_latest_telemetry(self) -> dict[str, Any]:
        with self._lock:
            return dict(self.latest_telemetry)

    def get_latest_depth_norm(self) -> np.ndarray | None:
        with self._lock:
            if self.latest_depth_norm is None:
                return None
            return self.latest_depth_norm.copy()

    def _run_loop(self) -> None:
        mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
        std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
        times: deque[float] = deque(maxlen=30)

        while not self._stop.is_set():
            with self._cond:
                while self._pending_bgr is None and not self._stop.is_set():
                    self._cond.wait(timeout=0.5)
                if self._stop.is_set():
                    break
                bgr = self._pending_bgr
                enabled, model_key, colormap, jpeg_q = self._pending_cfg
                self._pending_bgr = None

            if bgr is None or not enabled:
                continue

            if model_key == "lingbot":
                self.models_available["lingbot"] = bool(LINGBOT_REPO_DIR.exists() and LINGBOT_WEIGHT_PATH.exists())
            if not self.models_available.get(model_key):
                model_key = "midas" if self.models_available.get("midas") else "dav2"

            sess = None
            lb_model, lb_dev = None, None
            if model_key == "lingbot":
                lb_model, lb_dev = self._ensure_lingbot()
                if lb_model is None:
                    time.sleep(0.3)
                    continue
            else:
                sess = self._ensure_session(model_key)
                if sess is None:
                    time.sleep(0.2)
                    continue

            try:
                t0 = time.perf_counter()
                h, w = bgr.shape[:2]
                metric_depth_m: np.ndarray | None = None

                if model_key == "lingbot":
                    import torch

                    # 14 的倍数缩放输入，兼顾 M5 MPS 实时性与锐度
                    in_w, in_h = (392, 224) if w >= h else (224, 392)
                    rgb = cv2.cvtColor(cv2.resize(bgr, (in_w, in_h), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
                    img_t = torch.from_numpy(rgb).to(device=lb_dev, dtype=torch.float32).permute(2, 0, 1).unsqueeze(0) / 255.0
                    depth_zero = torch.zeros((1, in_h, in_w), dtype=torch.float32, device=lb_dev)

                    # 按 SHUNCCM 2.8mm ~100° 水平视角构造归一化内参矩阵
                    fx_n = 1.0 / (2.0 * math.tan(math.radians(50.0)))
                    fy_n = fx_n * (float(in_w) / float(in_h))
                    intr_t = torch.tensor(
                        [[[fx_n, 0.0, 0.5], [0.0, fy_n, 0.5], [0.0, 0.0, 1.0]]],
                        dtype=torch.float32,
                        device=lb_dev,
                    )

                    out_dict = lb_model.infer(
                        img_t,
                        depth_in=depth_zero,
                        num_tokens=self._lingbot_num_tokens,
                        apply_mask=False,
                        use_fp16=self._lingbot_use_bf16,
                        intrinsics=intr_t,
                    )
                    if lb_dev.type == "mps":
                        torch.mps.synchronize()
                    d_m = out_dict["depth"].squeeze(0).detach().float().cpu().numpy()
                    d_m = np.nan_to_num(d_m, nan=5.0, posinf=12.0, neginf=0.08)
                    metric_depth_m = np.clip(d_m, 0.08, 12.0).astype(np.float32)
                    # LingBot 输出公制深度（米，越小越近），取倒数对齐 MiDaS/DAv2 的逆深度色表（红=近、蓝=远）
                    depth_raw = 1.0 / metric_depth_m
                else:
                    if model_key == "midas":
                        in_w, in_h = 256, 256
                    else:
                        # Depth Anything V2 Small (14 的倍数，保持宽高比)
                        if w >= h:
                            in_w, in_h = 280, 168
                        else:
                            in_w, in_h = 168, 280

                    rgb = cv2.cvtColor(cv2.resize(bgr, (in_w, in_h), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
                    inp_tensor = np.transpose((rgb.astype(np.float32) / 255.0 - mean) / std, (2, 0, 1))[None, ...]
                    inp_name = sess.get_inputs()[0].name
                    raw_out = sess.run(None, {inp_name: inp_tensor})[0]
                    depth_raw = np.squeeze(raw_out).astype(np.float32)

                # 切换模型时重置 EMA 区间
                if self._ema_model != model_key:
                    self._ema_lo = None
                    self._ema_hi = None
                    self._ema_model = model_key

                # 稳态分位数归一化（MiDaS 与 Depth Anything V2 均输出逆深度：值越大表示离镜头越近）
                p2 = float(np.percentile(depth_raw, 2))
                p98 = float(np.percentile(depth_raw, 98))
                if self._ema_lo is None or self._ema_hi is None:
                    self._ema_lo, self._ema_hi = p2, p98
                else:
                    alpha = 0.18
                    self._ema_lo = self._ema_lo * (1.0 - alpha) + p2 * alpha
                    self._ema_hi = self._ema_hi * (1.0 - alpha) + p98 * alpha

                span = max(self._ema_hi - self._ema_lo, 1e-4)
                norm = np.clip((depth_raw - self._ema_lo) / span, 0.0, 1.0)

                # 轻度高斯平滑压制网格伪影，并按原画比例上采样输出
                norm_smooth = cv2.GaussianBlur(norm, (3, 3), 0)
                out_w = w
                out_h = h
                norm_vis = cv2.resize(norm_smooth, (out_w, out_h), interpolation=cv2.INTER_LINEAR)
                u8 = np.clip(norm_vis * 255.0, 0, 255).astype(np.uint8)

                cmap_code = DEPTH_COLORMAPS.get(colormap, cv2.COLORMAP_TURBO)
                if cmap_code is None:
                    vis_bgr = cv2.cvtColor(u8, cv2.COLOR_GRAY2BGR)
                else:
                    vis_bgr = cv2.applyColorMap(u8, cmap_code)

                ok_jpg, jpg_buf = cv2.imencode(".jpg", vis_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), max(60, min(92, jpeg_q))])
                jpg_bytes = jpg_buf.tobytes() if ok_jpg else None

                # 计算结构化深度统计（中心、近景、远景、最近目标点与 8x5 空间网格）
                dh, dw = norm_smooth.shape[:2]
                c_patch = norm_smooth[int(dh * 0.44) : int(dh * 0.56), int(dw * 0.44) : int(dw * 0.56)]
                center_rel = float(np.median(c_patch)) if c_patch.size else float(norm_smooth[dh // 2, dw // 2])
                mean_rel = float(np.mean(norm_smooth))
                near_rel = float(np.percentile(norm_smooth, 95))
                far_rel = float(np.percentile(norm_smooth, 5))

                # 在内部 90% 区域找最近点（避免边缘畸变噪点）
                pad_y, pad_x = max(1, int(dh * 0.05)), max(1, int(dw * 0.05))
                inner = norm_smooth[pad_y : dh - pad_y, pad_x : dw - pad_x]
                if inner.size:
                    iy, ix = np.unravel_index(int(np.argmax(inner)), inner.shape)
                    cx_norm = (ix + pad_x) / float(max(dw - 1, 1))
                    cy_norm = (iy + pad_y) / float(max(dh - 1, 1))
                    c_val = float(inner[iy, ix])
                    closest_pt = [round(cx_norm, 4), round(cy_norm, 4), round(c_val, 3)]
                else:
                    closest_pt = None

                grid_small = cv2.resize(norm_smooth, (8, 5), interpolation=cv2.INTER_AREA)
                grid_list = [[round(float(v), 2) for v in row] for row in grid_small]

                t1 = time.perf_counter()
                infer_ms = (t1 - t0) * 1000.0
                times.append(t1)
                if len(times) >= 2:
                    t_span = times[-1] - times[0]
                    dfps = (len(times) - 1) / t_span if t_span > 0 else 0.0
                else:
                    dfps = 0.0

                center_m: float | None = None
                near_m: float | None = None
                far_m: float | None = None
                if metric_depth_m is not None:
                    mh, mw = metric_depth_m.shape[:2]
                    mc_patch = metric_depth_m[int(mh * 0.44) : int(mh * 0.56), int(mw * 0.44) : int(mw * 0.56)]
                    center_m = round(float(np.median(mc_patch)) if mc_patch.size else float(metric_depth_m[mh // 2, mw // 2]), 2)
                    near_m = round(float(np.percentile(metric_depth_m, 5)), 2)
                    far_m = round(float(np.percentile(metric_depth_m, 95)), 2)

                with self._lock:
                    self.depth_seq += 1
                    if jpg_bytes is not None:
                        self.latest_depth_jpeg = jpg_bytes
                    self.latest_depth_norm = norm_smooth
                    self.latest_depth_metric = metric_depth_m
                    self.latest_telemetry = {
                        "enabled": True,
                        "available": True,
                        "models_available": dict(self.models_available),
                        "model": model_key,
                        "colormap": colormap,
                        "is_metric": metric_depth_m is not None,
                        "fps": round(dfps, 1),
                        "infer_ms": round(infer_ms, 1),
                        "center_rel": round(center_rel, 3),
                        "center_m": center_m,
                        "near_m": near_m,
                        "far_m": far_m,
                        "mean_rel": round(mean_rel, 3),
                        "near_rel": round(near_rel, 3),
                        "far_rel": round(far_rel, 3),
                        "closest_point": closest_pt,
                        "grid_8x5": grid_list,
                    }
                    self._jpeg_cond.notify_all()
            except Exception as exc:
                print(f"[DepthAI] 单目深度推理异常: {exc}")
                traceback.print_exc()
                time.sleep(0.1)


class CameraVisionWorker:
    """
    单生产者实时采集与计算机视觉分析管线：
    - 始终保持零队列积压（仅保留最新帧与最新编码 JPEG）
    - 支持运行期热切换分辨率、旋转、镜像、JPEG 质量与 ArUco/运动检测参数
    """

    def __init__(self, hub: VisionHub) -> None:
        self.hub = hub
        cam_index, cam_name, devices = resolve_default_camera()

        self._lock = threading.Lock()
        self._frame_cond = threading.Condition(self._lock)
        self._stop_event = threading.Event()
        self._reopen_event = threading.Event()
        self._thread: threading.Thread | None = None

        self.devices: list[dict[str, Any]] = devices
        self.config: dict[str, Any] = {
            "cam_index": cam_index,
            "cam_name": cam_name,
            "resolution": "1280x720",
            "width": 1280,
            "height": 720,
            "target_fps": 30,
            "camera_paused": False,
            "rotate": 0,
            "flip_h": False,
            "flip_v": False,
            "jpeg_quality": 82,
            "aruco_enabled": True,
            "aruco_marker_mm": 40.0,
            "motion_enabled": True,
            "face_enabled": True,
            "pose_enabled": False,
            "hand_enabled": True,
            "depth_enabled": True,
            "depth_model": "midas",
            "depth_colormap": "turbo",
            "telemetry_hz": 20,
            "relay_to_hub": False,
        }

        self.connected: bool = False
        self.last_error: str | None = None
        self.seq: int = 0
        self.latest_jpeg: bytes | None = None
        self.latest_frame: np.ndarray | None = None
        self.latest_telemetry: dict[str, Any] = {}
        self.focus_peaks: dict[str, float] = {
            "overall": 0.0,
            "center": 0.0,
            "tl": 0.0,
            "tr": 0.0,
            "bl": 0.0,
            "br": 0.0,
        }

        # ArUco 4x4 检测器（提高最小边长门槛，防止显示器密集代码/UI 误认成假 ArUco ID）
        self._aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
        self._aruco_params = cv2.aruco.DetectorParameters()
        self._aruco_params.minMarkerPerimeterRate = 0.048
        self._aruco_params.minCornerDistanceRate = 0.08
        self._aruco_params.errorCorrectionRate = 0.35
        self._aruco_detector = cv2.aruco.ArucoDetector(self._aruco_dict, self._aruco_params)
        self.ai = MediaPipeVisionEngine()
        self.depth = MonocularDepthEngine()
        self.laser = LaserScreenController(save_path=BASE_DIR / "recordings" / "laser_calibration.json")
        self.thermal = ThermalMonitor()
        self.config.update(self.laser.get_config())
        self.config.update(self.thermal.get_config())

    def start(self) -> None:
        self.ai.start()
        self.depth.start()
        self.laser.start()
        self.thermal.start()
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._run_loop, name="nyxcube-vision", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self.ai.stop()
        self.depth.stop()
        self.laser.stop()
        self.thermal.stop()
        self._stop_event.set()
        with self._frame_cond:
            self._frame_cond.notify_all()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=2.5)

    def refresh_devices(self) -> list[dict[str, Any]]:
        devs = discover_cameras()
        with self._lock:
            self.devices = devs
            return list(devs)

    def get_config(self) -> dict[str, Any]:
        with self._lock:
            return dict(self.config)

    def reset_focus_peaks(self) -> dict[str, float]:
        with self._lock:
            for k in self.focus_peaks:
                self.focus_peaks[k] = 0.0
            return dict(self.focus_peaks)

    def update_config(self, patch: dict[str, Any]) -> dict[str, Any]:
        need_reopen = False
        with self._lock:
            if "resolution" in patch:
                res_key = str(patch["resolution"]).strip()
                if res_key not in ALLOWED_RESOLUTIONS:
                    raise HTTPException(status_code=400, detail=f"不支持的分辨率: {res_key}")
                w, h = ALLOWED_RESOLUTIONS[res_key]
                if w != self.config["width"] or h != self.config["height"]:
                    self.config["resolution"] = res_key
                    self.config["width"] = w
                    self.config["height"] = h
                    need_reopen = True

            if "cam_index" in patch:
                new_idx = int(patch["cam_index"])
                if new_idx != self.config["cam_index"]:
                    self.config["cam_index"] = new_idx
                    name = next((d["name"] for d in self.devices if d["index"] == new_idx), f"Camera #{new_idx}")
                    self.config["cam_name"] = name
                    for k in self.focus_peaks:
                        self.focus_peaks[k] = 0.0
                    need_reopen = True

            if "rotate" in patch:
                rot = int(patch["rotate"]) % 360
                if rot not in ALLOWED_ROTATIONS:
                    raise HTTPException(status_code=400, detail="旋转角度仅支持 0 / 90 / 180 / 270")
                self.config["rotate"] = rot

            if "flip_h" in patch:
                self.config["flip_h"] = bool(patch["flip_h"])
            if "flip_v" in patch:
                self.config["flip_v"] = bool(patch["flip_v"])
            if "jpeg_quality" in patch:
                self.config["jpeg_quality"] = max(40, min(95, int(patch["jpeg_quality"])))
            if "target_fps" in patch:
                tfps = max(5, min(30, int(patch["target_fps"])))
                if tfps != self.config["target_fps"]:
                    self.config["target_fps"] = tfps
                    need_reopen = True
            if "camera_paused" in patch:
                self.config["camera_paused"] = bool(patch["camera_paused"])
            if "aruco_enabled" in patch:
                self.config["aruco_enabled"] = bool(patch["aruco_enabled"])
            if "aruco_marker_mm" in patch:
                self.config["aruco_marker_mm"] = max(5.0, min(500.0, float(patch["aruco_marker_mm"])))
            if "motion_enabled" in patch:
                self.config["motion_enabled"] = bool(patch["motion_enabled"])
            if "face_enabled" in patch:
                self.config["face_enabled"] = bool(patch["face_enabled"])
            if "pose_enabled" in patch:
                self.config["pose_enabled"] = bool(patch["pose_enabled"])
            if "hand_enabled" in patch:
                self.config["hand_enabled"] = bool(patch["hand_enabled"])
            if "depth_enabled" in patch:
                self.config["depth_enabled"] = bool(patch["depth_enabled"])
            if "depth_model" in patch:
                dm = str(patch["depth_model"]).strip().lower()
                if dm not in ALLOWED_DEPTH_MODELS:
                    raise HTTPException(status_code=400, detail=f"不支持的深度模型: {dm}")
                self.config["depth_model"] = dm
            if "depth_colormap" in patch:
                dc = str(patch["depth_colormap"]).strip().lower()
                if dc not in DEPTH_COLORMAPS:
                    raise HTTPException(status_code=400, detail=f"不支持的深度色表: {dc}")
                self.config["depth_colormap"] = dc
            if "telemetry_hz" in patch:
                self.config["telemetry_hz"] = max(2, min(30, int(patch["telemetry_hz"])))
            if "relay_to_hub" in patch:
                self.config["relay_to_hub"] = bool(patch["relay_to_hub"])

            laser_keys = {
                "laser_enabled",
                "laser_mouse_enabled",
                "laser_auto_calibrate",
                "laser_passive_detect",
                "laser_beacon_mode",
                "laser_monitor_index",
                "laser_sensitivity",
                "laser_deadzone_px",
            }
            laser_patch = {k: v for k, v in patch.items() if k in laser_keys}
            if laser_patch:
                self.config.update(self.laser.update_config(laser_patch))

            thermal_keys = {
                "ambient_temp_c",
                "cam_warn_c",
                "cam_crit_c",
                "gpu_warn_c",
                "gpu_crit_c",
                "thermal_sound_enabled",
                "idle_sleep_enabled",
                "idle_sleep_sec",
            }
            thermal_patch = {k: v for k, v in patch.items() if k in thermal_keys}
            if thermal_patch:
                self.config.update(self.thermal.update_config(thermal_patch))

            updated = dict(self.config)

        if need_reopen:
            self._reopen_event.set()
        return updated

    def get_snapshot_jpeg(self, save_to_disk: bool = False) -> tuple[bytes, str | None]:
        with self._lock:
            frm = None if self.latest_frame is None else self.latest_frame.copy()
        if frm is None:
            raise HTTPException(status_code=503, detail="摄像头尚未输出画面")
        ok, buf = cv2.imencode(".jpg", frm, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
        if not ok:
            raise HTTPException(status_code=500, detail="JPEG 编码失败")
        jpg_bytes = buf.tobytes()
        saved_name: str | None = None
        if save_to_disk:
            ts = datetime.now().strftime("%Y%m%d_%H%M%S")
            h, w = frm.shape[:2]
            saved_name = f"shunccm_{w}x{h}_{ts}.jpg"
            (SNAPSHOTS_DIR / saved_name).write_bytes(jpg_bytes)
        return jpg_bytes, saved_name

    def wait_for_jpeg(self, last_seq: int, timeout: float = 1.0) -> tuple[int, bytes | None]:
        with self._frame_cond:
            if self.seq == last_seq:
                self._frame_cond.wait(timeout=timeout)
            return self.seq, self.latest_jpeg

    def status_payload(self) -> dict[str, Any]:
        with self._lock:
            return {
                "connected": self.connected,
                "worker_alive": bool(self._thread and self._thread.is_alive()),
                "last_error": self.last_error,
                "seq": self.seq,
                "ws_clients": self.hub.client_count,
                "config": dict(self.config),
                "focus_peaks": dict(self.focus_peaks),
                "thermal": self.thermal.status_payload(),
                "telemetry": dict(self.latest_telemetry),
            }

    @staticmethod
    def _make_paused_jpeg(width: int = 640, height: int = 360) -> bytes | None:
        img = np.full((height, width, 3), (18, 13, 9), dtype=np.uint8)
        cv2.putText(img, "CAMERA SLEEPING / COOLING DOWN", (82, height // 2 - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (140, 240, 120), 2, cv2.LINE_AA)
        cv2.putText(img, "USB capture released to reduce heat - click Resume to wake", (78, height // 2 + 26), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (165, 190, 215), 1, cv2.LINE_AA)
        ok, buf = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
        return buf.tobytes() if ok else None

    # --------------------------------------------------------------------------
    # 内部采集与视觉解算主循环
    # --------------------------------------------------------------------------
    def _open_capture(self, cam_index: int, width: int, height: int, fps: int) -> cv2.VideoCapture | None:
        backend = cv2.CAP_AVFOUNDATION if sys.platform == "darwin" else cv2.CAP_ANY
        cap = cv2.VideoCapture(cam_index, backend)
        if not cap.isOpened():
            cap.release()
            return None
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, width)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
        cap.set(cv2.CAP_PROP_FPS, fps)
        return cap

    def _transform_frame(self, frame: np.ndarray, rotate: int, flip_h: bool, flip_v: bool) -> np.ndarray:
        out = frame
        if rotate == 90:
            out = cv2.rotate(out, cv2.ROTATE_90_CLOCKWISE)
        elif rotate == 180:
            out = cv2.rotate(out, cv2.ROTATE_180)
        elif rotate == 270:
            out = cv2.rotate(out, cv2.ROTATE_90_COUNTERCLOCKWISE)
        if flip_h and flip_v:
            out = cv2.flip(out, -1)
        elif flip_h:
            out = cv2.flip(out, 1)
        elif flip_v:
            out = cv2.flip(out, 0)
        return out

    def _relay_event_async(self, payload: dict[str, Any]) -> None:
        """非阻塞转发精简视觉事件至 NyxCube 主中枢（8765）"""
        def _send() -> None:
            try:
                data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
                req = urllib.request.Request(
                    HUB_EVENT_URL,
                    data=data,
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=0.25):
                    pass
            except (urllib.error.URLError, OSError):
                pass

        threading.Thread(target=_send, daemon=True).start()

    def _run_loop(self) -> None:
        cap: cv2.VideoCapture | None = None
        frame_times: deque[float] = deque(maxlen=45)
        prev_small_gray: np.ndarray | None = None
        last_telemetry_push = 0.0
        last_relay_push = 0.0
        last_frame_proc_ts = 0.0
        idle_since: float | None = None
        paused_jpg_cache: bytes | None = None
        last_paused_push = 0.0

        while not self._stop_event.is_set():
            cfg = self.get_config()
            now_chk = time.perf_counter()

            # 空闲自动休眠判断（无网页客户端且开启了空闲休眠时，自动释放摄像头降温）
            auto_idle_paused = False
            if bool(cfg.get("idle_sleep_enabled", False)) and not bool(cfg.get("camera_paused", False)):
                if self.hub.client_count == 0:
                    if idle_since is None:
                        idle_since = now_chk
                    elif (now_chk - idle_since) >= float(cfg.get("idle_sleep_sec", 90)):
                        auto_idle_paused = True
                else:
                    idle_since = None
            else:
                idle_since = None

            if bool(cfg.get("camera_paused", False)) or auto_idle_paused:
                if cap is not None:
                    cap.release()
                    cap = None
                    print("[Vision] 摄像头已释放进入降温休眠模式")
                frame_times.clear()
                prev_small_gray = None
                self.thermal.update_camera_workload(
                    streaming=False,
                    paused=True,
                    width=cfg["width"],
                    height=cfg["height"],
                    fps=0.0,
                    ai_active=False,
                    depth_active=False,
                )
                if paused_jpg_cache is None:
                    paused_jpg_cache = self._make_paused_jpeg()
                if now_chk - last_paused_push >= 0.5:
                    last_paused_push = now_chk
                    thermal_now = self.thermal.status_payload()
                    with self._lock:
                        self.connected = False
                        self.last_error = None
                        self.seq += 1
                        if paused_jpg_cache is not None:
                            self.latest_jpeg = paused_jpg_cache
                        paused_tel = dict(self.latest_telemetry) if self.latest_telemetry else {
                            "type": "vision_frame",
                            "camera": {
                                "index": cfg["cam_index"],
                                "name": cfg["cam_name"],
                                "width": cfg["width"],
                                "height": cfg["height"],
                                "rotate": cfg["rotate"],
                                "flip_h": cfg["flip_h"],
                                "flip_v": cfg["flip_v"],
                            },
                            "exposure": {"luma_mean": 0.0, "luma_std": 0.0, "p5": 0, "p50": 0, "p95": 0, "clipped_hi_pct": 0.0, "crushed_lo_pct": 0.0, "rgb": [0, 0, 0], "temporal_noise": 0.0},
                            "focus": {"overall": 0.0, "center": 0.0, "tl": 0.0, "tr": 0.0, "bl": 0.0, "br": 0.0},
                            "focus_peaks": dict(self.focus_peaks),
                            "motion": {"enabled": False, "score": 0.0, "active": False, "centroid": None, "bbox": None},
                            "aruco": {"enabled": False, "detect_ms": 0.0, "count": 0, "markers": []},
                            "hist_32": [0.0] * 32,
                        }
                        paused_tel["ts"] = round(time.time(), 3)
                        paused_tel["seq"] = self.seq
                        paused_tel["perf"] = {
                            "fps": 0.0,
                            "process_ms": 0.0,
                            "ai_fps": 0.0,
                            "ai_ms": 0.0,
                            "depth_fps": 0.0,
                            "depth_ms": 0.0,
                            "jpeg_kb": round(len(paused_jpg_cache) / 1024.0, 1) if paused_jpg_cache else 0.0,
                            "ws_clients": self.hub.client_count,
                        }
                        paused_tel["thermal"] = thermal_now
                        paused_tel["paused"] = True
                        self.latest_telemetry = paused_tel
                        self._frame_cond.notify_all()
                    self.hub.publish_threadsafe(paused_tel)
                time.sleep(0.15)
                continue

            if cap is None or self._reopen_event.is_set():
                self._reopen_event.clear()
                if cap is not None:
                    cap.release()
                    cap = None
                prev_small_gray = None
                cap = self._open_capture(cfg["cam_index"], cfg["width"], cfg["height"], cfg["target_fps"])
                if cap is None:
                    self.thermal.update_camera_workload(False, False, cfg["width"], cfg["height"], 0.0)
                    with self._lock:
                        self.connected = False
                        self.last_error = f"无法打开摄像头索引 {cfg['cam_index']}（{cfg['cam_name']}）"
                    time.sleep(1.0)
                    continue
                with self._lock:
                    self.connected = True
                    self.last_error = None
                print(
                    f"[Vision] 已连接摄像头 #{cfg['cam_index']} ({cfg['cam_name']}) -> "
                    f"{int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))}x{int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))}"
                )

            ret, raw_frame = cap.read()
            now = time.perf_counter()
            if not ret or raw_frame is None:
                self.thermal.record_reconnect()
                with self._lock:
                    self.connected = False
                    self.last_error = "摄像头读帧中断，正在重连..."
                cap.release()
                cap = None
                time.sleep(0.5)
                continue

            # 软件帧率限速：当手动降帧率（如 15/10fps）而硬件仍以 30fps 输出时，主动节流跳过多余帧的后处理与推理
            target_fps = max(5, min(30, int(cfg.get("target_fps", 30))))
            if target_fps < 28:
                min_frame_interval = 1.0 / float(target_fps)
                if (now - last_frame_proc_ts) < min_frame_interval * 0.92:
                    continue
            last_frame_proc_ts = now

            try:
                cfg = self.get_config()
                t_proc_start = time.perf_counter()

                # 1. 方向与镜像变换
                frame = self._transform_frame(raw_frame, cfg["rotate"], cfg["flip_h"], cfg["flip_v"])
                h, w = frame.shape[:2]

                # 非阻塞投喂给后台 MediaPipe AI 线程（面部/肢体/双手）与单目深度线程
                geom_sig = (cfg["cam_index"], w, h, cfg["rotate"], cfg["flip_h"], cfg["flip_v"])
                self.ai.submit_frame(frame, cfg["face_enabled"], cfg["pose_enabled"], cfg["hand_enabled"], geom_sig)
                self.depth.submit_frame(
                    frame,
                    cfg["depth_enabled"],
                    cfg["depth_model"],
                    cfg["depth_colormap"],
                    cfg["jpeg_quality"],
                )
                ai_res = self.ai.get_latest()
                depth_res = self.depth.get_latest_telemetry()

                # 若深度开启，顺手把中心相对深度融合到检出的人脸与手掌数据中
                if cfg["depth_enabled"] and depth_res.get("available"):
                    for f_item in ai_res.get("face", {}).get("faces", []):
                        bx, by, bw, bh = f_item["bbox"]
                        f_item["rel_depth"] = self.depth.sample_rel_depth(bx + bw * 0.5, by + bh * 0.5)
                    for h_item in ai_res.get("hands", {}).get("hands", []):
                        pc = h_item.get("palm_center")
                        if pc:
                            h_item["rel_depth"] = self.depth.sample_rel_depth(pc[0], pc[1])

                # 2. 降采样灰度图用于高速统计、运动检测与直方图（降低 CPU 占用，稳住 30fps）
                scale = 320.0 / float(w)
                sw = 320
                sh = max(120, int(round(h * scale)))
                small_bgr = cv2.resize(frame, (sw, sh), interpolation=cv2.INTER_AREA)
                small_gray = cv2.cvtColor(small_bgr, cv2.COLOR_BGR2GRAY)

                b_mean, g_mean, r_mean = [float(v) for v in cv2.mean(small_bgr)[:3]]
                luma_mean = float(np.mean(small_gray))
                luma_std = float(np.std(small_gray))
                p5, p50, p95 = [float(v) for v in np.percentile(small_gray, [5, 50, 95])]
                clipped_hi = float(np.mean(small_gray >= 250) * 100.0)
                crushed_lo = float(np.mean(small_gray <= 5) * 100.0)

                hist = cv2.calcHist([small_gray], [0], None, [32], [0, 256]).flatten()
                hist_max = float(hist.max()) if hist.size else 1.0
                hist_norm = [round(float(v / (hist_max + 1e-6)), 3) for v in hist]

                # 3. 5 区对焦锐度（用中尺度灰度图平衡锐度敏感度与速度）
                focus_w = 640 if w >= 640 else w
                focus_h = int(round(h * (focus_w / float(w))))
                focus_gray = cv2.cvtColor(
                    cv2.resize(frame, (focus_w, focus_h), interpolation=cv2.INTER_AREA),
                    cv2.COLOR_BGR2GRAY,
                )
                ch, cw = focus_h // 3, focus_w // 3
                zones = {
                    "overall": float(cv2.Laplacian(focus_gray, cv2.CV_64F).var()),
                    "center": float(cv2.Laplacian(focus_gray[ch : 2 * ch, cw : 2 * cw], cv2.CV_64F).var()),
                    "tl": float(cv2.Laplacian(focus_gray[0:ch, 0:cw], cv2.CV_64F).var()),
                    "tr": float(cv2.Laplacian(focus_gray[0:ch, 2 * cw : focus_w], cv2.CV_64F).var()),
                    "bl": float(cv2.Laplacian(focus_gray[2 * ch : focus_h, 0:cw], cv2.CV_64F).var()),
                    "br": float(cv2.Laplacian(focus_gray[2 * ch : focus_h, 2 * cw : focus_w], cv2.CV_64F).var()),
                }

                # 4. 帧间噪点与运动质心追踪
                temporal_diff = 0.0
                motion_info: dict[str, Any] = {
                    "enabled": cfg["motion_enabled"],
                    "score": 0.0,
                    "active": False,
                    "centroid": None,
                    "bbox": None,
                }
                if prev_small_gray is not None and prev_small_gray.shape == small_gray.shape:
                    diff = cv2.absdiff(small_gray, prev_small_gray)
                    temporal_diff = float(np.mean(diff))
                    if cfg["motion_enabled"]:
                        _, mask = cv2.threshold(diff, 18, 255, cv2.THRESH_BINARY)
                        mask = cv2.dilate(mask, None, iterations=2)
                        nz = int(np.count_nonzero(mask))
                        ratio = nz / float(sw * sh)
                        motion_info["score"] = round(ratio * 100.0, 2)
                        if ratio >= 0.008:
                            ys, xs = np.nonzero(mask)
                            cx = float(np.mean(xs)) / float(sw)
                            cy = float(np.mean(ys)) / float(sh)
                            x0, x1 = float(np.min(xs)) / float(sw), float(np.max(xs)) / float(sw)
                            y0, y1 = float(np.min(ys)) / float(sh), float(np.max(ys)) / float(sh)
                            motion_info["active"] = True
                            motion_info["centroid"] = [round(cx, 4), round(cy, 4)]
                            motion_info["bbox"] = [round(x0, 4), round(y0, 4), round(x1 - x0, 4), round(y1 - y0, 4)]
                prev_small_gray = small_gray

                # 5. ArUco 4x4 实时检测与粗略测距（兼容 OpenCV 4.x (N,1) 与 5.x (N,) 维度）
                aruco_info: dict[str, Any] = {
                    "enabled": cfg["aruco_enabled"],
                    "detect_ms": 0.0,
                    "count": 0,
                    "markers": [],
                }
                if cfg["aruco_enabled"]:
                    ta0 = time.perf_counter()
                    corners, ids, _ = self._aruco_detector.detectMarkers(frame)
                    aruco_info["detect_ms"] = round((time.perf_counter() - ta0) * 1000.0, 2)
                    if ids is not None and len(ids) > 0:
                        flat_ids = np.asarray(ids).reshape(-1)
                        # 120° 对角/约 100° 水平视角下的近似等效焦距（像素）
                        fx_approx = w / (2.0 * math.tan(math.radians(52.0)))
                        marker_mm = float(cfg["aruco_marker_mm"])
                        markers_out = []
                        for c_arr, mid in zip(corners, flat_ids):
                            pts = np.asarray(c_arr, dtype=np.float32).reshape(-1, 2)
                            if pts.shape[0] != 4:
                                continue
                            cx = float(np.mean(pts[:, 0]))
                            cy = float(np.mean(pts[:, 1]))
                            e0 = float(np.linalg.norm(pts[1] - pts[0]))
                            e1 = float(np.linalg.norm(pts[2] - pts[1]))
                            size_px = 0.5 * (e0 + e1)
                            angle_deg = math.degrees(
                                math.atan2(float(pts[1][1] - pts[0][1]), float(pts[1][0] - pts[0][0]))
                            )
                            est_dist_cm = (fx_approx * marker_mm / max(size_px, 1.0)) / 10.0
                            markers_out.append(
                                {
                                    "id": int(mid),
                                    "center": [round(cx / w, 4), round(cy / h, 4)],
                                    "corners": [[round(float(p[0]) / w, 4), round(float(p[1]) / h, 4)] for p in pts],
                                    "size_px": round(size_px, 1),
                                    "angle_deg": round(angle_deg, 1),
                                    "est_dist_cm": round(est_dist_cm, 1),
                                }
                            )
                        aruco_info["count"] = len(markers_out)
                        aruco_info["markers"] = markers_out

                # 5.5 多屏 RGB-D 深度平面检测 + 绿点激光笔跨屏控鼠 + 光标↔绿点闭环自校准
                laser_sig = f"{cfg['cam_index']}_{w}x{h}_r{cfg['rotate']}_fh{int(cfg['flip_h'])}_fv{int(cfg['flip_v'])}"
                depth_map_for_laser = self.depth.get_latest_depth_norm() if cfg["depth_enabled"] else None
                laser_res = self.laser.process_frame(frame, laser_sig, depth_norm=depth_map_for_laser)

                # 6. 编码 MJPEG 帧
                ok_jpg, jpg_buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), cfg["jpeg_quality"]])
                jpg_bytes = jpg_buf.tobytes() if ok_jpg else None
                proc_ms = (time.perf_counter() - t_proc_start) * 1000.0

                frame_times.append(now)
                if len(frame_times) >= 2:
                    span = frame_times[-1] - frame_times[0]
                    cap_fps = (len(frame_times) - 1) / span if span > 0 else 0.0
                else:
                    cap_fps = 0.0

                self.thermal.update_camera_workload(
                    streaming=True,
                    paused=False,
                    width=w,
                    height=h,
                    fps=cap_fps if cap_fps > 0 else float(cfg.get("target_fps", 30)),
                    temporal_noise=temporal_diff,
                    ai_active=bool(cfg["face_enabled"] or cfg["pose_enabled"] or cfg["hand_enabled"]),
                    depth_active=bool(cfg["depth_enabled"]),
                )
                thermal_res = self.thermal.status_payload()

                with self._lock:
                    self.seq += 1
                    seq_now = self.seq
                    self.last_error = None
                    for k, v in zones.items():
                        if v > self.focus_peaks[k]:
                            self.focus_peaks[k] = v
                    peaks_copy = {k: round(v, 1) for k, v in self.focus_peaks.items()}

                    telemetry = {
                        "type": "vision_frame",
                        "ts": round(time.time(), 3),
                        "seq": seq_now,
                        "camera": {
                            "index": cfg["cam_index"],
                            "name": cfg["cam_name"],
                            "width": w,
                            "height": h,
                            "rotate": cfg["rotate"],
                            "flip_h": cfg["flip_h"],
                            "flip_v": cfg["flip_v"],
                        },
                        "perf": {
                            "fps": round(cap_fps, 1),
                            "process_ms": round(proc_ms, 2),
                            "ai_fps": ai_res.get("ai_fps", 0.0),
                            "ai_ms": ai_res.get("total_ms", 0.0),
                            "depth_fps": depth_res.get("fps", 0.0),
                            "depth_ms": depth_res.get("infer_ms", 0.0),
                            "jpeg_kb": round(len(jpg_bytes) / 1024.0, 1) if jpg_bytes else 0.0,
                            "ws_clients": self.hub.client_count,
                        },
                        "exposure": {
                            "luma_mean": round(luma_mean, 1),
                            "luma_std": round(luma_std, 1),
                            "p5": round(p5, 0),
                            "p50": round(p50, 0),
                            "p95": round(p95, 0),
                            "clipped_hi_pct": round(clipped_hi, 2),
                            "crushed_lo_pct": round(crushed_lo, 2),
                            "rgb": [round(r_mean, 1), round(g_mean, 1), round(b_mean, 1)],
                            "temporal_noise": round(temporal_diff, 2),
                        },
                        "focus": {k: round(v, 1) for k, v in zones.items()},
                        "focus_peaks": peaks_copy,
                        "motion": motion_info,
                        "aruco": aruco_info,
                        "face": ai_res.get("face"),
                        "pose": ai_res.get("pose"),
                        "hands": ai_res.get("hands"),
                        "depth": depth_res,
                        "laser": laser_res,
                        "thermal": thermal_res,
                        "paused": False,
                        "hist_32": hist_norm,
                    }

                    self.latest_frame = frame
                    if jpg_bytes is not None:
                        self.latest_jpeg = jpg_bytes
                    self.latest_telemetry = telemetry
                    self._frame_cond.notify_all()

                # 7. 按设定频率实时推送 WebSocket 结构化遥测数据
                min_push_interval = 1.0 / float(cfg["telemetry_hz"])
                if now - last_telemetry_push >= min_push_interval:
                    last_telemetry_push = now
                    self.hub.publish_threadsafe(telemetry)

                # 8. 可选：将视觉追踪事件（ArUco / 面部 / 肢体 / 手势 / 运动质心）实时桥接至 NyxCube 主中枢 (8765)
                has_ai_target = (
                    (ai_res.get("face", {}).get("count", 0) > 0)
                    or (ai_res.get("pose", {}).get("count", 0) > 0)
                    or (ai_res.get("hands", {}).get("count", 0) > 0)
                )
                if cfg["relay_to_hub"] and (aruco_info["count"] > 0 or motion_info["active"] or has_ai_target):
                    if now - last_relay_push >= 0.066:  # 15Hz 节流转发
                        last_relay_push = now
                        self._relay_event_async(
                            {
                                "src": "vision_shunccm",
                                "event": "vision_track",
                                "ts": telemetry["ts"],
                                "aruco": aruco_info["markers"],
                                "motion": motion_info,
                                "faces": [
                                    {
                                        "bbox": f["bbox"],
                                        "head_pose": f["head_pose"],
                                        "expressions": f["expressions"],
                                    }
                                    for f in ai_res.get("face", {}).get("faces", [])
                                ],
                                "poses": [
                                    {"bbox": p["bbox"], "metrics": p["metrics"]}
                                    for p in ai_res.get("pose", {}).get("poses", [])
                                ],
                                "hands": [
                                    {
                                        "handedness": h_item["handedness"],
                                        "gesture": h_item["gesture"],
                                        "index_tip": h_item["index_tip"],
                                        "palm_center": h_item["palm_center"],
                                    }
                                    for h_item in ai_res.get("hands", {}).get("hands", [])
                                ],
                            }
                        )
            except Exception as exc:
                with self._lock:
                    self.last_error = f"单帧处理异常（已自动跳过并继续采集）: {exc}"
                print(f"[Vision] 单帧处理异常: {exc}")
                traceback.print_exc()
                time.sleep(0.05)

        if cap is not None:
            cap.release()


vision_hub = VisionHub()
worker = CameraVisionWorker(vision_hub)


# ==============================================================================
# FastAPI 生命周期与路由
# ==============================================================================
@asynccontextmanager
async def lifespan(_: FastAPI):
    vision_hub.bind_loop(asyncio.get_running_loop())
    worker.start()
    lan_ip = detect_lan_ip()
    print(f"[Vision] 本地视图服务: http://127.0.0.1:{VISION_PORT}")
    print(f"[Vision] 局域网访问:   http://{lan_ip}:{VISION_PORT}")
    print(f"[Vision] 实时数据 WS:  ws://127.0.0.1:{VISION_PORT}/ws/vision")
    print(f"[Vision] 实时视频流:   http://127.0.0.1:{VISION_PORT}/stream/mjpeg")
    print(f"[Vision] 实时深度流:   http://127.0.0.1:{VISION_PORT}/stream/depth")
    yield
    worker.stop()


app = FastAPI(title="NyxCube-50 Live Vision & Telemetry Service", lifespan=lifespan)


@app.get("/")
async def camera_page() -> FileResponse:
    return FileResponse(WEB_DIR / "camera.html", headers={"Cache-Control": "no-store"})


@app.get("/favicon.ico")
async def favicon() -> Response:
    return Response(status_code=204)


@app.get("/stream/mjpeg")
async def mjpeg_stream() -> StreamingResponse:
    """低延迟多客户端共享 MJPEG 实时视频流"""
    async def frame_generator():
        last_seq = -1
        while True:
            seq, jpg = await asyncio.to_thread(worker.wait_for_jpeg, last_seq, 1.0)
            if jpg is not None and seq != last_seq:
                last_seq = seq
                header = (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    + f"Content-Length: {len(jpg)}\r\n\r\n".encode("ascii")
                )
                yield header + jpg + b"\r\n"
            else:
                await asyncio.sleep(0.02)

    return StreamingResponse(
        frame_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
            "Pragma": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/stream/depth")
async def depth_mjpeg_stream() -> StreamingResponse:
    """低延迟单目伪彩色深度实时视频流（MiDaS / Depth Anything V2）"""
    async def depth_generator():
        last_seq = -1
        while True:
            seq, jpg = await asyncio.to_thread(worker.depth.wait_for_jpeg, last_seq, 1.0)
            if jpg is not None and seq != last_seq:
                last_seq = seq
                header = (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    + f"Content-Length: {len(jpg)}\r\n\r\n".encode("ascii")
                )
                yield header + jpg + b"\r\n"
            else:
                await asyncio.sleep(0.03)

    return StreamingResponse(
        depth_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
            "Pragma": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/depth/snapshot")
async def depth_snapshot() -> Response:
    jpg = worker.depth.get_snapshot_jpeg()
    return Response(content=jpg, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@app.get("/api/snapshot")
async def snapshot(save: bool = Query(default=False)) -> Response:
    jpg, saved_name = worker.get_snapshot_jpeg(save_to_disk=save)
    headers = {"Cache-Control": "no-store"}
    if saved_name:
        headers["X-Saved-Filename"] = saved_name
        headers["Content-Disposition"] = f'inline; filename="{saved_name}"'
    return Response(content=jpg, media_type="image/jpeg", headers=headers)


@app.get("/api/vision/status")
async def vision_status() -> dict[str, Any]:
    lan_ip = detect_lan_ip()
    return {
        "ok": True,
        "port": VISION_PORT,
        "lan_ip": lan_ip,
        "lan_url": f"http://{lan_ip}:{VISION_PORT}",
        "ws_url": f"ws://127.0.0.1:{VISION_PORT}/ws/vision",
        "lan_ws_url": f"ws://{lan_ip}:{VISION_PORT}/ws/vision",
        "mjpeg_url": f"http://127.0.0.1:{VISION_PORT}/stream/mjpeg",
        "depth_url": f"http://127.0.0.1:{VISION_PORT}/stream/depth",
        "topology": worker.ai.topology_payload(),
        **worker.status_payload(),
    }


@app.get("/api/vision/devices")
async def vision_devices() -> dict[str, Any]:
    return {"ok": True, "devices": worker.refresh_devices(), "active_index": worker.get_config()["cam_index"]}


@app.get("/api/vision/config")
async def get_vision_config() -> dict[str, Any]:
    return {"ok": True, "config": worker.get_config()}


@app.post("/api/vision/config")
async def update_vision_config(payload: dict[str, Any]) -> dict[str, Any]:
    updated = worker.update_config(payload or {})
    vision_hub.publish_threadsafe({"type": "config_updated", "config": updated})
    return {"ok": True, "config": updated}


@app.post("/api/vision/peak/reset")
async def reset_focus_peaks() -> dict[str, Any]:
    peaks = worker.reset_focus_peaks()
    return {"ok": True, "focus_peaks": peaks}


@app.get("/api/vision/laser/status")
async def laser_status() -> dict[str, Any]:
    return {"ok": True, "laser": worker.laser.get_status_payload()}


@app.post("/api/vision/laser/aruco_calibrate")
async def laser_aruco_calibrate(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    """一键启动 1 秒主动多屏 ArUco 阵标识屏校准（支持大斜角/倒置/半入镜，100% 免疫窗户）"""
    mon_idx = (payload or {}).get("monitor_index")
    state = worker.laser.start_aruco_active_calibration(monitor_index=mon_idx)
    return {"ok": True, "laser": state}


@app.post("/api/vision/laser/sweep")
async def laser_start_sweep(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    """一键启动双屏或指定单屏的主动光标信标自校准"""
    mon_idx = (payload or {}).get("monitor_index")
    state = worker.laser.start_auto_sweep(monitor_index=mon_idx)
    return {"ok": True, "laser": state}


@app.post("/api/vision/laser/redetect")
async def laser_redetect_screen(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    """清空锁定并重新通过 RGB-D 深度平面自动检测显示器区域"""
    mon_idx = (payload or {}).get("monitor_index")
    state = worker.laser.trigger_redetect_screen(monitor_index=mon_idx)
    return {"ok": True, "laser": state}


@app.post("/api/vision/laser/manual_quad")
async def laser_set_manual_quad(payload: dict[str, Any]) -> dict[str, Any]:
    """手动指定某块显示器的 4 角归一化坐标 [[x,y], ...]"""
    corners = (payload or {}).get("corners")
    mon_idx = (payload or {}).get("monitor_index")
    try:
        state = worker.laser.set_manual_screen_quad(corners, monitor_index=mon_idx)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"ok": True, "laser": state}


@app.post("/api/vision/laser/reset")
async def laser_reset_calibration(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    """重置闭环自校准锚点、畸变残差与伺服偏置"""
    mon_idx = (payload or {}).get("monitor_index")
    state = worker.laser.reset_calibration(monitor_index=mon_idx)
    return {"ok": True, "laser": state}


@app.get("/api/vision/thermal/status")
async def thermal_status() -> dict[str, Any]:
    return {"ok": True, "thermal": worker.thermal.status_payload(), "config": worker.get_config()}


@app.post("/api/vision/thermal/cool_preset")
async def thermal_cool_preset() -> dict[str, Any]:
    """一键降温减负：降到 480P @ 15fps，关闭重负载 AI 与单目深度，保留基础视图与激光控鼠"""
    worker.thermal.clear_test_alert()
    updated = worker.update_config(
        {
            "camera_paused": False,
            "resolution": "640x480",
            "target_fps": 15,
            "jpeg_quality": 72,
            "face_enabled": False,
            "pose_enabled": False,
            "hand_enabled": False,
            "depth_enabled": False,
            "aruco_enabled": False,
        }
    )
    vision_hub.publish_threadsafe({"type": "config_updated", "config": updated})
    return {"ok": True, "config": updated, "thermal": worker.thermal.status_payload()}


@app.post("/api/vision/thermal/ai_off")
async def thermal_ai_off() -> dict[str, Any]:
    """一键关闭重负载 AI 与单目深度（保留当前分辨率、帧率与激光控鼠）"""
    updated = worker.update_config(
        {
            "face_enabled": False,
            "pose_enabled": False,
            "hand_enabled": False,
            "depth_enabled": False,
        }
    )
    vision_hub.publish_threadsafe({"type": "config_updated", "config": updated})
    return {"ok": True, "config": updated, "thermal": worker.thermal.status_payload()}


@app.post("/api/vision/thermal/full_preset")
async def thermal_full_preset() -> dict[str, Any]:
    """恢复全性能模式：720P @ 30fps + MediaPipe AI + 单目深度全开"""
    worker.thermal.clear_test_alert()
    updated = worker.update_config(
        {
            "camera_paused": False,
            "resolution": "1280x720",
            "target_fps": 30,
            "jpeg_quality": 82,
            "face_enabled": True,
            "pose_enabled": False,
            "hand_enabled": True,
            "depth_enabled": True,
            "aruco_enabled": True,
        }
    )
    vision_hub.publish_threadsafe({"type": "config_updated", "config": updated})
    return {"ok": True, "config": updated, "thermal": worker.thermal.status_payload()}


@app.post("/api/vision/thermal/pause")
async def thermal_pause_camera(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    """暂停/恢复 USB 摄像头硬件采集（暂停立即 release 摄像头彻底物理降温）"""
    paused = bool((payload or {}).get("paused", not worker.get_config().get("camera_paused", False)))
    if paused:
        worker.thermal.clear_test_alert()
    updated = worker.update_config({"camera_paused": paused})
    vision_hub.publish_threadsafe({"type": "config_updated", "config": updated})
    return {"ok": True, "config": updated, "thermal": worker.thermal.status_payload()}


@app.post("/api/vision/thermal/test_alert")
async def thermal_test_alert() -> dict[str, Any]:
    """模拟一次 12 秒高温告警，用于验证告警条、提示音与减负流程"""
    state = worker.thermal.trigger_test_alert(12.0)
    return {"ok": True, "thermal": state}


@app.websocket("/ws/vision")
async def ws_vision(ws: WebSocket) -> None:
    """实时推送 20~30Hz 视觉遥测数据（曝光/WDR、5 区锐度、运动质心、ArUco 位姿与直方图）"""
    await vision_hub.register(ws)
    try:
        # 首次连接立即推送当前配置与最新一帧快照
        await ws.send_text(
            json.dumps(
                {
                    "type": "hello",
                    "config": worker.get_config(),
                    "topology": worker.ai.topology_payload(),
                    "status": worker.status_payload(),
                },
                ensure_ascii=False,
            )
        )
        while True:
            msg_text = await ws.receive_text()
            try:
                msg = json.loads(msg_text)
                if isinstance(msg, dict) and msg.get("cmd") == "update_config":
                    updated = worker.update_config(msg.get("patch") or {})
                    vision_hub.publish_threadsafe({"type": "config_updated", "config": updated})
                elif isinstance(msg, dict) and msg.get("cmd") == "reset_peaks":
                    worker.reset_focus_peaks()
            except Exception:
                pass
    except WebSocketDisconnect:
        vision_hub.unregister(ws)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=VISION_PORT, log_level="info")
