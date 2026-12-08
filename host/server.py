# Copyright (c) 2026 Niyredra All rights reserved.
#
# @date: 12/04/2026, 12:02 AM
# @author: Niyredra <Astroline_kamu@outlook.com>
#
# https://niyredra.com
#
# 在下Niyredra，全宇宙最凶狠的龙！
# 嗷～

"""
NyxCube-50 宿主机多模态事件中枢、模拟鱼缸、3D 粒子云录制与 Wi-Fi UDP 无线接入服务

职责说明：
1. USB 串口线程：自动发现并重连 Mac 上的 StickS3 / ESP32 串口（/dev/cu.usbmodem*）
2. Wi-Fi UDP 线程（端口 8766）：自动响应 StickS3 局域网广播握手（HUB_ACK），实现拔线零延迟无缝切无线 100Hz 推流
3. 双通道智能仲裁：插着 USB 时串口为主通道、UDP 仅保活与同步 Wi-Fi/电量状态不重复发帧；拔线瞬间 UDP 自动接管
4. 提供轨迹落盘（host/recordings/*.json）、标准 PLY 导出，以及网页一键配网下发到 StickS3 NVS（服务端不存 Wi-Fi 密码）
"""

from __future__ import annotations

import asyncio
import glob
import json
import math
import re
import socket
import subprocess
import sys
import threading
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Any

import serial
from serial.tools import list_ports
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent
WEB_DIR = BASE_DIR / "web"
FLIGHT_DIR = WEB_DIR / "flight"
RECORDINGS_DIR = BASE_DIR / "recordings"
RECORDINGS_DIR.mkdir(parents=True, exist_ok=True)

BAUD_RATE = 115200
UDP_LISTEN_PORT = 8766
UDP_DEFAULT_DEVICE_PORT = 8767
UDP_TIMEOUT_SEC = 4.5

VALID_REC_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,80}$")
ALLOWED_DEVICE_CMDS = {
    "CALIBRATE",
    "TOGGLE",
    "ACTIVE:1",
    "ACTIVE:0",
    "MODE:wand",
    "MODE:food",
    "MODE:cloud",
    "WIFI_STATUS",
    "WIFI_SCAN",
}


# ==============================================================================
# 网络工具与密度发光色温映射
# ==============================================================================
def _is_usable_lan_ip(ip: str) -> bool:
    """排除回环、链路本地以及 Clash/Surge TUN 虚拟代理网段（198.18.0.0/15）"""
    if not ip:
        return False
    bad_prefixes = ("127.", "169.254.", "198.18.", "198.19.", "0.")
    return not ip.startswith(bad_prefixes)


def _is_rfc1918_lan(ip: str) -> bool:
    return (
        ip.startswith("192.168.")
        or ip.startswith("10.")
        or any(ip.startswith(f"172.{n}.") for n in range(16, 32))
    )


def detect_lan_ip() -> str:
    """
    跨平台探测本机真实局域网 IPv4 地址（兼容 macOS / Windows / Linux）：
    - macOS 优先查物理网卡 en0~en5，避开代理软件 utun（198.18.0.1）
    - Windows / Linux 综合路由表与主机网卡列表，优先选 RFC1918 私有局域网段
    """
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

    # 通用 UDP 路由探测（不发送外网数据包）
    for probe_target in (("223.5.5.5", 80), ("10.255.255.255", 1)):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect(probe_target)
                ip = s.getsockname()[0]
                if _is_usable_lan_ip(ip) and _is_rfc1918_lan(ip):
                    return ip
        except OSError:
            continue

    # 枚举本机全部 IPv4 地址（Windows 多网卡兜底）
    try:
        candidates: list[str] = []
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if _is_usable_lan_ip(ip):
                candidates.append(ip)
        for ip in candidates:
            if _is_rfc1918_lan(ip):
                return ip
        if candidates:
            return candidates[0]
    except OSError:
        pass
    return "127.0.0.1"


def density_to_rgb(density: float) -> tuple[int, int, int]:
    """
    将空间重叠密度映射为 RGB（0~255）：
    低密度 -> 深海蓝，中密度 -> 霓虹青，高重叠密度 -> 炽热白金发光核
    """
    t = max(0.0, min(1.0, (density - 1.0) / 14.0))
    if t < 0.45:
        u = t / 0.45
        r = int(28 + (44 - 28) * u)
        g = int(96 + (242 - 96) * u)
        b = int(235 + (255 - 235) * u)
    elif t < 0.8:
        u = (t - 0.45) / 0.35
        r = int(44 + (195 - 44) * u)
        g = int(242 + (250 - 242) * u)
        b = 255
    else:
        u = (t - 0.8) / 0.2
        r = int(195 + (255 - 195) * u)
        g = int(250 + (246 - 250) * u)
        b = int(255 + (214 - 255) * u)
    return (r, g, b)


# ==============================================================================
# 宿主机单源权威 6DoF 解算器（精确指数 Mahony + 滑窗原始 ZUPT + 零回弹积分 + 1€ 滤波）
# ==============================================================================
DEG2RAD = math.pi / 180.0
Q_Z2Y = (math.cos(-math.pi / 4.0), math.sin(-math.pi / 4.0), 0.0, 0.0)


def _quat_mul(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    aw, ax, ay, az = a
    bw, bx, by, bz = b
    return (
        aw * bw - ax * bx - ay * by - az * bz,
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
    )


def _quat_norm(q: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    n = math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3])
    if n < 1e-12:
        return (1.0, 0.0, 0.0, 0.0)
    inv = 1.0 / n
    return (q[0] * inv, q[1] * inv, q[2] * inv, q[3] * inv)


def _quat_rotate_vec(q: tuple[float, float, float, float], v: tuple[float, float, float]) -> tuple[float, float, float]:
    w, x, y, z = q
    vx, vy, vz = v
    tx = 2.0 * (y * vz - z * vy)
    ty = 2.0 * (z * vx - x * vz)
    tz = 2.0 * (x * vy - y * vx)
    return (
        vx + w * tx + (y * tz - z * ty),
        vy + w * ty + (z * tx - x * tz),
        vz + w * tz + (x * ty - y * tx),
    )


def _quat_from_axis_angle(ax: float, ay: float, az: float, rad: float) -> tuple[float, float, float, float]:
    h = 0.5 * rad
    s = math.sin(h)
    return (math.cos(h), ax * s, ay * s, az * s)


def _quat_exp(wx: float, wy: float, wz: float, dt: float) -> tuple[float, float, float, float]:
    """精确 SO(3) 四元数指数映射，避免高速旋转下一阶欧拉步进引入的误差"""
    nw = math.sqrt(wx * wx + wy * wy + wz * wz)
    ang = nw * dt
    if ang < 1e-8:
        return (1.0, 0.5 * wx * dt, 0.5 * wy * dt, 0.5 * wz * dt)
    s = math.sin(0.5 * ang) / nw
    return (math.cos(0.5 * ang), wx * s, wy * s, wz * s)


def _quat_slerp(a: tuple[float, float, float, float], b: tuple[float, float, float, float], t: float) -> tuple[float, float, float, float]:
    aw, ax, ay, az = a
    bw, bx, by, bz = b
    dot = aw * bw + ax * bx + ay * by + az * bz
    if dot < 0.0:
        dot = -dot
        bw, bx, by, bz = -bw, -bx, -by, -bz
    if dot > 0.9995:
        return _quat_norm((
            aw + (bw - aw) * t,
            ax + (bx - ax) * t,
            ay + (by - ay) * t,
            az + (bz - az) * t,
        ))
    theta0 = math.acos(max(-1.0, min(1.0, dot)))
    theta = theta0 * t
    sin0 = math.sin(theta0)
    s0 = math.cos(theta) - dot * math.sin(theta) / sin0
    s1 = math.sin(theta) / sin0
    return (
        s0 * aw + s1 * bw,
        s0 * ax + s1 * bx,
        s0 * ay + s1 * by,
        s0 * az + s1 * bz,
    )


def _one_euro_alpha(cutoff_hz: float, dt: float) -> float:
    tau = 1.0 / (2.0 * math.pi * max(0.01, cutoff_hz))
    return 1.0 / (1.0 + tau / max(1e-4, dt))


class OneEuroFilter3D:
    """有符号向量版 3D 1€ 自适应低通滤波器：先对有符号速度向量低通，再取模决定动态截止频率"""

    def __init__(self, min_cutoff: float = 0.45, beta: float = 0.0, d_cutoff: float = 1.0) -> None:
        self.min_cutoff = min_cutoff
        self.beta = beta
        self.d_cutoff = d_cutoff
        self.x: list[float] | None = None
        self.dx: list[float] = [0.0, 0.0, 0.0]
        self.last_cutoff = min_cutoff

    def reset(self, val: tuple[float, float, float] | list[float] | None = None) -> None:
        self.x = [float(val[0]), float(val[1]), float(val[2])] if val is not None else None
        self.dx = [0.0, 0.0, 0.0]
        self.last_cutoff = self.min_cutoff

    def filter(self, val: tuple[float, float, float] | list[float], dt: float) -> tuple[float, float, float]:
        safe_dt = max(0.002, min(0.12, dt))
        if self.x is None:
            self.x = [float(val[0]), float(val[1]), float(val[2])]
            self.dx = [0.0, 0.0, 0.0]
            self.last_cutoff = self.min_cutoff
            return (self.x[0], self.x[1], self.x[2])

        inv_dt = 1.0 / safe_dt
        ad = _one_euro_alpha(self.d_cutoff, safe_dt)
        for k in range(3):
            raw_d = (val[k] - self.x[k]) * inv_dt
            self.dx[k] = ad * raw_d + (1.0 - ad) * self.dx[k]

        speed = math.sqrt(self.dx[0] * self.dx[0] + self.dx[1] * self.dx[1] + self.dx[2] * self.dx[2])
        cutoff = self.min_cutoff + self.beta * speed
        self.last_cutoff = cutoff
        ax_f = _one_euro_alpha(cutoff, safe_dt)
        for k in range(3):
            self.x[k] = ax_f * val[k] + (1.0 - ax_f) * self.x[k]
        return (self.x[0], self.x[1], self.x[2])


class OneEuroFilterQuat:
    """有符号角速度向量版四元数 1€ 自适应滤波器"""

    def __init__(self, min_cutoff: float = 0.70, beta: float = 0.0, d_cutoff: float = 1.0) -> None:
        self.min_cutoff = min_cutoff
        self.beta = beta
        self.d_cutoff = d_cutoff
        self.q: tuple[float, float, float, float] | None = None
        self.dw: list[float] = [0.0, 0.0, 0.0]

    def reset(self, q: tuple[float, float, float, float] | None = None) -> None:
        self.q = _quat_norm(q) if q is not None else None
        self.dw = [0.0, 0.0, 0.0]

    def filter(self, q_in: tuple[float, float, float, float], dt: float) -> tuple[float, float, float, float]:
        safe_dt = max(0.002, min(0.12, dt))
        q = _quat_norm(q_in)
        if self.q is None:
            self.q = q
            self.dw = [0.0, 0.0, 0.0]
            return q

        pq = self.q
        # 最短弧对齐并求相对旋转增量 q_rel = conj(pq) * q
        dot = pq[0] * q[0] + pq[1] * q[1] + pq[2] * q[2] + pq[3] * q[3]
        if dot < 0.0:
            q = (-q[0], -q[1], -q[2], -q[3])
        q_rel = _quat_mul((pq[0], -pq[1], -pq[2], -pq[3]), q)
        sin_h = math.sqrt(q_rel[1] * q_rel[1] + q_rel[2] * q_rel[2] + q_rel[3] * q_rel[3])
        if sin_h > 1e-6:
            angle = 2.0 * math.atan2(sin_h, max(-1.0, min(1.0, q_rel[0])))
            scale = (angle / sin_h) / safe_dt
            raw_w = (q_rel[1] * scale, q_rel[2] * scale, q_rel[3] * scale)
        else:
            raw_w = (0.0, 0.0, 0.0)

        ad = _one_euro_alpha(self.d_cutoff, safe_dt)
        for k in range(3):
            self.dw[k] = ad * raw_w[k] + (1.0 - ad) * self.dw[k]

        ang_speed = math.sqrt(self.dw[0] * self.dw[0] + self.dw[1] * self.dw[1] + self.dw[2] * self.dw[2])
        cutoff = self.min_cutoff + self.beta * ang_speed
        a_q = _one_euro_alpha(cutoff, safe_dt)
        self.q = _quat_slerp(pq, q, a_q)
        return self.q


class ImuSpatialSolver:
    """
    宿主机唯一权威 6DoF 空间姿态与位置解算引擎：
    - 精确 SO(3) 指数映射 + 自适应 Mahony 姿态融合（平动期低 Kp 防重力追逐回弹，静止期高 Kp 瞬时回正）
    - 5 帧原始 IMU 滑动窗口静止检测（ZUPT 与 linMag 彻底解耦，消除放桌后死锁漂移）
    - 零回弹对称速度积分 + 高转速软门控（115°/s 以下加减速 100% 对称，高速狂甩抑制离心/重力泄漏）
    - 串联有符号向量 1€ 自适应滤波，所有浏览器端直接消费权威解算快照
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.filter_enabled: bool = True
        self.use_accel_pos: bool = True
        self.use_gyro_arm: bool = False
        self.min_cutoff: float = 0.45
        self.beta: float = 0.0

        self.pos_filter = OneEuroFilter3D(self.min_cutoff, self.beta, 1.0)
        self.quat_filter = OneEuroFilterQuat(max(0.25, self.min_cutoff * 1.55), self.beta * 0.6, 1.0)

        self._hz_times: deque[float] = deque(maxlen=256)
        self.measured_hz: int = 0
        self.last_raw: dict[str, Any] = {
            "ax": 0.0, "ay": 0.0, "az": 1.0,
            "gx": 0.0, "gy": 0.0, "gz": 0.0,
            "active": 0, "mode": "wand",
        }
        self._reset_state_unlocked()

    def _reset_state_unlocked(self) -> None:
        self.q: tuple[float, float, float, float] = (1.0, 0.0, 0.0, 0.0)
        self.yaw_offset: float = 0.0
        self.g_ref: float = 1.0
        self.lin_bias: list[float] = [0.0, 0.0, 0.0]
        self.vel: list[float] = [0.0, 0.0, 0.0]
        self.p_imu: list[float] = [0.0, 0.0, 0.0]
        self.pos: tuple[float, float, float] = (0.0, 0.0, 0.0)
        self.vis_quat: tuple[float, float, float, float] = Q_Z2Y
        self.arm_zero: tuple[float, float, float] = (0.0, 0.0, -1.0)
        self.acc_win: deque[tuple[float, float, float]] = deque(maxlen=5)
        self.gyro_win: deque[float] = deque(maxlen=5)
        self.gyro_vec_win: deque[tuple[float, float, float]] = deque(maxlen=6)
        self.gyro_bias: list[float] = [0.0, 0.0, 0.0]
        self.quiet_cnt: int = 0
        self.rest_cnt: int = 0
        self.last_ts_ms: float | None = None
        self.last_speed: float = 0.0
        self.is_deep_still: bool = True
        self.pos_filter.reset(self.pos)
        self.quat_filter.reset(self.vis_quat)

    def _solver_mode_unlocked(self) -> str:
        if self.use_accel_pos and self.use_gyro_arm:
            return "hybrid"
        if self.use_accel_pos and not self.use_gyro_arm:
            return "inertial"
        if not self.use_accel_pos and self.use_gyro_arm:
            return "attitude"
        return "pose_only"

    def _compute_vis_quat_unlocked(self) -> tuple[float, float, float, float]:
        q_yaw_fix = _quat_from_axis_angle(0.0, 0.0, 1.0, -self.yaw_offset)
        q_aligned = _quat_mul(q_yaw_fix, self.q)
        return _quat_norm(_quat_mul(Q_Z2Y, q_aligned))

    def config_payload(self) -> dict[str, Any]:
        with self._lock:
            return {
                "use_accel_pos": self.use_accel_pos,
                "use_gyro_arm": self.use_gyro_arm,
                "filter_enabled": self.filter_enabled,
                "min_cutoff": round(self.min_cutoff, 2),
                "beta": round(self.beta, 2),
                "solver_mode": self._solver_mode_unlocked(),
            }

    def update_config(self, cfg: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            if "use_accel_pos" in cfg:
                self.use_accel_pos = bool(cfg["use_accel_pos"])
                if not self.use_accel_pos:
                    self.vel = [0.0, 0.0, 0.0]
            if "use_gyro_arm" in cfg:
                arm_just_on = (not self.use_gyro_arm) and bool(cfg["use_gyro_arm"])
                self.use_gyro_arm = bool(cfg["use_gyro_arm"])
                if arm_just_on:
                    self.arm_zero = _quat_rotate_vec(self._compute_vis_quat_unlocked(), (0.0, 1.0, 0.0))
            if "filter_enabled" in cfg:
                self.filter_enabled = bool(cfg["filter_enabled"])
            if "min_cutoff" in cfg:
                self.min_cutoff = max(0.15, min(6.0, float(cfg["min_cutoff"])))
                self.pos_filter.min_cutoff = self.min_cutoff
                self.quat_filter.min_cutoff = max(0.25, self.min_cutoff * 1.55)
            if "beta" in cfg:
                self.beta = max(0.0, min(20.0, float(cfg["beta"])))
                self.pos_filter.beta = self.beta
                self.quat_filter.beta = max(0.0, self.beta * 0.6)
            return {
                "use_accel_pos": self.use_accel_pos,
                "use_gyro_arm": self.use_gyro_arm,
                "filter_enabled": self.filter_enabled,
                "min_cutoff": round(self.min_cutoff, 2),
                "beta": round(self.beta, 2),
                "solver_mode": self._solver_mode_unlocked(),
            }

    def recenter(self, g_ref: float | None = None, reset_gyro_bias: bool = False) -> dict[str, Any]:
        with self._lock:
            if g_ref is not None and 0.85 < g_ref < 1.15:
                self.g_ref = float(g_ref)
            if reset_gyro_bias:
                # 硬件已完成本地零偏校准时清零宿主机补偿，避免双重扣除
                self.gyro_bias = [0.0, 0.0, 0.0]
                self.quiet_cnt = 0
            elif len(self.gyro_vec_win) >= 3:
                # 校平时若机身基本静止，瞬时锁死当前残余陀螺仪零偏，彻底杜绝校平后回漂
                g_spread = math.sqrt(
                    (max(c[0] for c in self.gyro_vec_win) - min(c[0] for c in self.gyro_vec_win)) ** 2
                    + (max(c[1] for c in self.gyro_vec_win) - min(c[1] for c in self.gyro_vec_win)) ** 2
                    + (max(c[2] for c in self.gyro_vec_win) - min(c[2] for c in self.gyro_vec_win)) ** 2
                )
                if g_spread < 6.0:
                    inv_n = 1.0 / len(self.gyro_vec_win)
                    for k in range(3):
                        mean_g = sum(c[k] for c in self.gyro_vec_win) * inv_n
                        self.gyro_bias[k] = max(-45.0, min(45.0, mean_g))

            # 若有有效加速度计读数，先顺带把当前重力倾角拉正，消除未收敛滞后
            ax = float(self.last_raw["ax"])
            ay = float(self.last_raw["ay"])
            az = float(self.last_raw["az"])
            a_mag = math.sqrt(ax * ax + ay * ay + az * az)
            if 0.6 < a_mag < 1.5:
                nax, nay, naz = ax / a_mag, ay / a_mag, az / a_mag
                # 最小旋转把机体系重力向量对齐到世界 +Z
                dot_z = max(-1.0, min(1.0, naz))
                if dot_z > -0.999:
                    s = math.sqrt((1.0 + dot_z) * 2.0)
                    self.q = _quat_norm((s * 0.5, nay / s, -nax / s, 0.0))

            w, x, y, z = self.q
            self.yaw_offset = math.atan2(2.0 * (w * z + x * y), 1.0 - 2.0 * (y * y + z * z))
            self.vel = [0.0, 0.0, 0.0]
            self.p_imu = [0.0, 0.0, 0.0]
            self.pos = (0.0, 0.0, 0.0)
            self.lin_bias = [0.0, 0.0, 0.0]
            self.rest_cnt = 0
            self.vis_quat = self._compute_vis_quat_unlocked()
            self.arm_zero = _quat_rotate_vec(self.vis_quat, (0.0, 1.0, 0.0))
            self.pos_filter.reset(self.pos)
            self.quat_filter.reset(self.vis_quat)
            return self._build_frame_payload_unlocked()

    def _build_frame_payload_unlocked(self) -> dict[str, Any]:
        return {
            "src": "hub",
            "event": "cloud_frame",
            "mode": self.last_raw["mode"],
            "active": self.last_raw["active"],
            "x": round(self.pos[0], 5),
            "y": round(self.pos[1], 5),
            "z": round(self.pos[2], 5),
            "qw": round(self.vis_quat[0], 5),
            "qx": round(self.vis_quat[1], 5),
            "qy": round(self.vis_quat[2], 5),
            "qz": round(self.vis_quat[3], 5),
            "speed": round(self.last_speed, 3),
            "still": 1 if self.is_deep_still else 0,
            "cutoff": round(self.pos_filter.last_cutoff, 2),
            "hz": self.measured_hz,
            "ax": round(self.last_raw["ax"], 3),
            "ay": round(self.last_raw["ay"], 3),
            "az": round(self.last_raw["az"], 3),
            "gx": round(self.last_raw["gx"], 1),
            "gy": round(self.last_raw["gy"], 1),
            "gz": round(self.last_raw["gz"], 1),
        }

    def latest_frame_payload(self) -> dict[str, Any]:
        with self._lock:
            return self._build_frame_payload_unlocked()

    def update(self, sample: dict[str, Any]) -> dict[str, Any]:
        """按硬件时间戳顺序解算单帧 6DoF 位姿（线程安全，供串口/UDP 队列直接消费）"""
        with self._lock:
            now_mono = time.monotonic()
            self._hz_times.append(now_mono)
            cutoff_t = now_mono - 1.0
            while self._hz_times and self._hz_times[0] < cutoff_t:
                self._hz_times.popleft()
            self.measured_hz = len(self._hz_times)

            ax = float(sample.get("ax", 0.0))
            ay = float(sample.get("ay", 0.0))
            az = float(sample.get("az", 1.0))
            gx_raw = float(sample.get("gx", 0.0))
            gy_raw = float(sample.get("gy", 0.0))
            gz_raw = float(sample.get("gz", 0.0))
            g_ref_in = sample.get("g_ref")
            if isinstance(g_ref_in, (int, float)) and 0.85 < float(g_ref_in) < 1.15:
                self.g_ref = float(g_ref_in)

            # 使用 StickS3 硬件毫秒时间戳计算真实积分步长 dt
            dt = 0.01
            ts_in = sample.get("ts")
            if isinstance(ts_in, (int, float)):
                ts_val = float(ts_in)
                if self.last_ts_ms is not None:
                    diff = (ts_val - self.last_ts_ms) / 1000.0
                    if 0.002 < diff < 0.12:
                        dt = diff
                self.last_ts_ms = ts_val
            else:
                dt = 0.02

            a_mag = math.sqrt(ax * ax + ay * ay + az * az)

            # 1) 原始 IMU 滑动窗口静止检测 + 自动在线陀螺仪零偏追踪
            # 即使 StickS3 本机未校准存在 10~20°/s 固定陀螺零偏，只要 acc 与 gyro 波动极小即可识别静止并自动扣偏！
            self.acc_win.append((ax, ay, az))
            self.gyro_vec_win.append((gx_raw, gy_raw, gz_raw))
            acc_spread = math.sqrt(
                (max(c[0] for c in self.acc_win) - min(c[0] for c in self.acc_win)) ** 2
                + (max(c[1] for c in self.acc_win) - min(c[1] for c in self.acc_win)) ** 2
                + (max(c[2] for c in self.acc_win) - min(c[2] for c in self.acc_win)) ** 2
            )
            gyro_spread = math.sqrt(
                (max(c[0] for c in self.gyro_vec_win) - min(c[0] for c in self.gyro_vec_win)) ** 2
                + (max(c[1] for c in self.gyro_vec_win) - min(c[1] for c in self.gyro_vec_win)) ** 2
                + (max(c[2] for c in self.gyro_vec_win) - min(c[2] for c in self.gyro_vec_win)) ** 2
            )
            is_quiet_imu = (
                len(self.gyro_vec_win) >= 5
                and abs(a_mag - self.g_ref) < 0.065
                and acc_spread < 0.045
                and gyro_spread < 2.2
            )
            self.quiet_cnt = self.quiet_cnt + 1 if is_quiet_imu else 0
            if self.quiet_cnt >= 6:
                raw_g_vec = (gx_raw, gy_raw, gz_raw)
                err_mag = math.sqrt(
                    (gx_raw - self.gyro_bias[0]) ** 2
                    + (gy_raw - self.gyro_bias[1]) ** 2
                    + (gz_raw - self.gyro_bias[2]) ** 2
                )
                # 大零偏(>2.5°/s)快速收敛，小残差缓慢微调，防止真实缓慢转动被误吸
                alpha = 0.22 if err_mag > 2.5 else 0.05
                for k in range(3):
                    self.gyro_bias[k] = max(
                        -45.0,
                        min(45.0, self.gyro_bias[k] * (1.0 - alpha) + raw_g_vec[k] * alpha),
                    )

            gx_d = gx_raw - self.gyro_bias[0]
            gy_d = gy_raw - self.gyro_bias[1]
            gz_d = gz_raw - self.gyro_bias[2]
            g_mag = math.sqrt(gx_d * gx_d + gy_d * gy_d + gz_d * gz_d)

            self.last_raw = {
                "ax": ax, "ay": ay, "az": az,
                "gx": gx_d, "gy": gy_d, "gz": gz_d,
                "active": int(sample.get("active", 1)),
                "mode": str(sample.get("mode") or self.last_raw["mode"]),
            }

            self.gyro_win.append(g_mag)
            max_g_win = max(self.gyro_win)
            is_raw_rest = (
                (max_g_win < 7.0 or self.quiet_cnt >= 6)
                and (abs(a_mag - self.g_ref) < 0.055)
                and (acc_spread < 0.045)
            )
            self.rest_cnt = self.rest_cnt + 1 if is_raw_rest else 0

            # 2) 物理感知自适应 Mahony 姿态解算 + 精确 SO(3) 指数映射
            wx = 0.0 if abs(gx_d) < 0.6 else gx_d * DEG2RAD
            wy = 0.0 if abs(gy_d) < 0.6 else gy_d * DEG2RAD
            wz = 0.0 if abs(gz_d) < 0.6 else gz_d * DEG2RAD

            if a_mag > 0.25:
                q0, q1, q2, q3 = self.q
                gx_est = 2.0 * (q1 * q3 - q0 * q2)
                gy_est = 2.0 * (q0 * q1 + q2 * q3)
                gz_est = q0 * q0 - q1 * q1 - q2 * q2 + q3 * q3
                inv_a = 1.0 / a_mag
                nax, nay, naz = ax * inv_a, ay * inv_a, az * inv_a
                ex = nay * gz_est - naz * gy_est
                ey = naz * gx_est - nax * gz_est
                ez = nax * gy_est - nay * gx_est

                a_dev = abs(a_mag - self.g_ref)
                if self.rest_cnt >= 2:
                    # 确认静止时高增益瞬时拉正重力倾角（<100ms 收敛到 <0.5°）
                    kp = 10.0
                elif g_mag > 140.0:
                    # 高速翻滚时用适度增益压制 BMI270 ~2% 陀螺仪标度漂移
                    kp = 0.75 if a_dev < 0.25 else 0.25
                else:
                    # 平动期保持极低增益，防止把水平线性加速度误当重力追逐而产生回弹
                    kp = 0.14 if a_dev < 0.25 else 0.05

                wx += kp * ex
                wy += kp * ey
                wz += kp * ez

            self.q = _quat_norm(_quat_mul(self.q, _quat_exp(wx, wy, wz, dt)))

            # 3) 世界系线性加速度（WebGL Y-up，m/s^2）
            a_world_z = _quat_rotate_vec(self.q, (ax, ay, az))
            q_yaw_fix = _quat_from_axis_angle(0.0, 0.0, 1.0, -self.yaw_offset)
            a_aligned_z = _quat_rotate_vec(q_yaw_fix, (a_world_z[0], a_world_z[1], a_world_z[2] - self.g_ref))
            lin_raw = (a_aligned_z[0] * 9.81, a_aligned_z[2] * 9.81, -a_aligned_z[1] * 9.81)
            lin = (
                lin_raw[0] - self.lin_bias[0],
                lin_raw[1] - self.lin_bias[1],
                lin_raw[2] - self.lin_bias[2],
            )
            lin_mag = math.sqrt(lin[0] * lin[0] + lin[1] * lin[1] + lin[2] * lin[2])
            tilt_deg = math.degrees(math.acos(max(-1.0, min(1.0, a_world_z[2] / (a_mag + 1e-9)))))

            # 4) 零回弹对称速度积分 + 原始窗口 ZUPT + 高转速门控
            if self.rest_cnt >= 2:
                self.vel = [0.0, 0.0, 0.0]
                if self.rest_cnt >= 6:
                    self.g_ref = self.g_ref * 0.985 + a_mag * 0.015
                    if tilt_deg < 2.0:
                        for k in range(3):
                            self.lin_bias[k] = max(-0.35, min(0.35, self.lin_bias[k] * 0.97 + lin_raw[k] * 0.03))
            else:
                # 115°/s 以下保持 1.0 对称增益（推与刹完全等价，消除回弹），超高速翻滚平滑衰减不可靠加速度
                excess_g = max(0.0, g_mag - 115.0)
                spin_att = 1.0 / (1.0 + (excess_g / 65.0) ** 3)
                floor = 0.24 + min(0.35, g_mag * 0.0014)
                if lin_mag > floor:
                    gain = min(1.0, (lin_mag - floor) / 0.30) * spin_att
                    eff_damp = 0.25 + 4.5 * (1.0 - spin_att)
                    damp = math.exp(-eff_damp * dt)
                    for k in range(3):
                        self.vel[k] = (self.vel[k] + lin[k] * gain * dt) * damp
                else:
                    # 低于平移噪声门槛（如纯原地旋转或匀速滑行）：轻阻尼收敛，不在动作半途强杀速度
                    decay = math.exp(-1.2 * dt)
                    for k in range(3):
                        self.vel[k] *= decay
                    if math.sqrt(self.vel[0] ** 2 + self.vel[1] ** 2 + self.vel[2] ** 2) < 0.012:
                        self.vel = [0.0, 0.0, 0.0]

            if self.use_accel_pos:
                pos_scale = 0.85 if self.use_gyro_arm else 1.20
                for k in range(3):
                    self.p_imu[k] += self.vel[k] * dt * pos_scale
                max_r = 3.2 if self.use_gyro_arm else 12.0
                r_imu = math.sqrt(self.p_imu[0] ** 2 + self.p_imu[1] ** 2 + self.p_imu[2] ** 2)
                if r_imu > max_r:
                    pull = max_r / r_imu
                    for k in range(3):
                        self.p_imu[k] *= pull
                if self.use_gyro_arm:
                    relax = math.exp(-0.55 * dt)
                    for k in range(3):
                        self.p_imu[k] *= relax

            # 5) 合成原始位姿并串联有符号向量 1€ 自适应去抖滤波
            raw_vis_q = self._compute_vis_quat_unlocked()
            head_dir = _quat_rotate_vec(raw_vis_q, (0.0, 1.0, 0.0))
            if self.use_accel_pos and not self.use_gyro_arm:
                raw_pos = (self.p_imu[0], self.p_imu[1], self.p_imu[2])
            elif self.use_accel_pos and self.use_gyro_arm:
                arm_len = 0.72
                raw_pos = (
                    self.p_imu[0] + (head_dir[0] - self.arm_zero[0]) * arm_len,
                    self.p_imu[1] + (head_dir[1] - self.arm_zero[1]) * arm_len,
                    self.p_imu[2] + (head_dir[2] - self.arm_zero[2]) * arm_len,
                )
            elif not self.use_accel_pos and self.use_gyro_arm:
                radial = 0.88 + max(-0.28, min(0.28, (a_mag - self.g_ref) * 0.25))
                raw_pos = (head_dir[0] * radial, head_dir[1] * radial, head_dir[2] * radial)
            else:
                raw_pos = (self.p_imu[0], self.p_imu[1], self.p_imu[2])

            prev_pos = self.pos
            if self.filter_enabled:
                self.pos = self.pos_filter.filter(raw_pos, dt)
                self.vis_quat = self.quat_filter.filter(raw_vis_q, dt)
            else:
                self.pos = raw_pos
                self.vis_quat = raw_vis_q

            step_dist = math.sqrt(
                (self.pos[0] - prev_pos[0]) ** 2
                + (self.pos[1] - prev_pos[1]) ** 2
                + (self.pos[2] - prev_pos[2]) ** 2
            )
            self.last_speed = step_dist / max(0.005, dt)
            self.is_deep_still = (self.rest_cnt >= 6) and (self.last_speed < 0.015)
            return self._build_frame_payload_unlocked()


# ==============================================================================
# 电脑端轨迹录制与落盘管理器
# ==============================================================================
class RecordingManager:
    """
    负责在宿主机侧持久化记录 StickS3 原始高频 IMU 数据与解算后的 3D 轨迹/粒子云。
    串口或 UDP 读取线程直接写入原始帧，避免浏览器切后台导致的传感器帧丢失。
    """

    def __init__(self, storage_dir: Path) -> None:
        self._dir = storage_dir
        self._dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._active: dict[str, Any] | None = None

    def status(self) -> dict[str, Any]:
        with self._lock:
            if self._active is None:
                return {"recording": False, "id": None, "raw_imu_count": 0, "started_at": None}
            return {
                "recording": True,
                "id": self._active["id"],
                "name": self._active["name"],
                "solver_mode": self._active["solver_mode"],
                "raw_imu_count": len(self._active["raw_imu"]),
                "started_at": self._active["started_at"],
                "elapsed_s": round(time.time() - self._active["started_epoch"], 2),
            }

    def start(self, name: str | None = None, solver_mode: str = "inertial") -> dict[str, Any]:
        now = datetime.now()
        rec_id = f"{now.strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
        clean_name = (name or f"轨迹 {now.strftime('%H:%M:%S')}").strip()[:64]
        with self._lock:
            self._active = {
                "id": rec_id,
                "name": clean_name,
                "solver_mode": solver_mode,
                "created_at": now.isoformat(timespec="seconds"),
                "started_at": now.isoformat(timespec="seconds"),
                "started_epoch": time.time(),
                "raw_imu": [],
                "solved_traj": [],
                "last_traj_pos": (999.0, 999.0, 999.0),
            }
        return self.status()

    def append_raw_imu(self, frame: dict[str, Any]) -> None:
        """供串口 / UDP 读取线程调用：以紧凑列表形式追加原始 IMU 帧"""
        with self._lock:
            if self._active is None:
                return
            self._active["raw_imu"].append([
                round(time.time() - self._active["started_epoch"], 4),
                frame.get("ts", 0),
                frame.get("ax", 0.0),
                frame.get("ay", 0.0),
                frame.get("az", 0.0),
                frame.get("gx", 0.0),
                frame.get("gy", 0.0),
                frame.get("gz", 0.0),
                frame.get("active", 1),
            ])

    def append_solved_pose(self, cf: dict[str, Any]) -> None:
        """在后端直接同步记录权威解算轨迹，避免浏览器切后台时丢失 trajectory"""
        if cf.get("mode") != "cloud" or not cf.get("active") or cf.get("still"):
            return
        with self._lock:
            if self._active is None:
                return
            x, y, z = float(cf["x"]), float(cf["y"]), float(cf["z"])
            lx, ly, lz = self._active["last_traj_pos"]
            dist = math.sqrt((x - lx) ** 2 + (y - ly) ** 2 + (z - lz) ** 2)
            if dist > 0.012 or not self._active["solved_traj"]:
                self._active["solved_traj"].append([
                    round(time.time() - self._active["started_epoch"], 3),
                    round(x, 4), round(y, 4), round(z, 4),
                    round(float(cf["qw"]), 4), round(float(cf["qx"]), 4),
                    round(float(cf["qy"]), 4), round(float(cf["qz"]), 4),
                    1,
                ])
                self._active["last_traj_pos"] = (x, y, z)

    def stop_and_save(self, payload: dict[str, Any]) -> dict[str, Any]:
        """结束录制并将完整轨迹落盘为 JSON"""
        with self._lock:
            active = self._active
            self._active = None

        now = datetime.now()
        backend_traj: list[Any] = []
        if active is not None:
            rec_id = active["id"]
            name = (payload.get("name") or active["name"]).strip()[:64]
            created_at = active["created_at"]
            duration_s = round(max(0.0, time.time() - active["started_epoch"]), 2)
            raw_imu = active["raw_imu"]
            backend_traj = active.get("solved_traj") or []
            solver_mode = payload.get("solver_mode") or active["solver_mode"]
        else:
            rec_id = f"{now.strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
            name = (payload.get("name") or f"快照 {now.strftime('%H:%M:%S')}").strip()[:64]
            created_at = now.isoformat(timespec="seconds")
            duration_s = round(float(payload.get("duration_s") or 0.0), 2)
            raw_imu = payload.get("raw_imu") or []
            solver_mode = payload.get("solver_mode") or "inertial"

        if not raw_imu and isinstance(payload.get("raw_imu"), list):
            raw_imu = payload["raw_imu"]

        trajectory = payload.get("trajectory") or backend_traj
        points = payload.get("points") or [[t[1], t[2], t[3], 1] for t in backend_traj]
        max_density = 1
        for pt in points:
            if isinstance(pt, list) and len(pt) >= 4:
                max_density = max(max_density, int(pt[3]))

        record = {
            "version": 1,
            "id": rec_id,
            "name": name,
            "created_at": created_at,
            "duration_s": duration_s,
            "solver_mode": solver_mode,
            "schema": {
                "raw_imu": ["host_t_s", "dev_ts_ms", "ax", "ay", "az", "gx", "gy", "gz", "active"],
                "trajectory": ["t_s", "x", "y", "z", "qw", "qx", "qy", "qz", "density"],
                "points": ["x", "y", "z", "density"],
            },
            "stats": {
                "raw_imu_count": len(raw_imu),
                "trajectory_count": len(trajectory),
                "point_count": len(points),
                "max_density": max_density,
            },
            "raw_imu": raw_imu,
            "trajectory": trajectory,
            "points": points,
        }

        out_path = self._dir / f"{rec_id}.json"
        out_path.write_text(json.dumps(record, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        return self._summarize(record, out_path)

    def _resolve_path(self, rec_id: str) -> Path:
        if not VALID_REC_ID_RE.match(rec_id):
            raise HTTPException(status_code=400, detail="非法的轨迹 ID")
        path = self._dir / f"{rec_id}.json"
        if not path.exists():
            raise HTTPException(status_code=404, detail="找不到指定的轨迹记录")
        return path

    def _summarize(self, data: dict[str, Any], path: Path) -> dict[str, Any]:
        stats = data.get("stats") or {}
        return {
            "id": data.get("id", path.stem),
            "name": data.get("name", path.stem),
            "created_at": data.get("created_at", ""),
            "duration_s": data.get("duration_s", 0.0),
            "solver_mode": data.get("solver_mode", "hybrid"),
            "raw_imu_count": stats.get("raw_imu_count", len(data.get("raw_imu", []))),
            "trajectory_count": stats.get("trajectory_count", len(data.get("trajectory", []))),
            "point_count": stats.get("point_count", len(data.get("points", []))),
            "max_density": stats.get("max_density", 1),
            "file_size_kb": round(path.stat().st_size / 1024.0, 1),
        }

    def list_all(self) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for path in sorted(self._dir.glob("*.json"), reverse=True):
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
                items.append(self._summarize(data, path))
            except Exception:
                continue
        return items

    def load(self, rec_id: str) -> dict[str, Any]:
        path = self._resolve_path(rec_id)
        return json.loads(path.read_text(encoding="utf-8"))

    def delete(self, rec_id: str) -> None:
        path = self._resolve_path(rec_id)
        path.unlink()

    def build_ply(self, rec_id: str) -> str:
        """导出带重叠发光着色的标准 ASCII PLY 点云"""
        data = self.load(rec_id)
        points = data.get("points") or []
        lines = [
            "ply",
            "format ascii 1.0",
            f"comment NyxCube-50 3D Particle Cloud ({rec_id})",
            f"element vertex {len(points)}",
            "property float x",
            "property float y",
            "property float z",
            "property uchar red",
            "property uchar green",
            "property uchar blue",
            "end_header",
        ]
        for pt in points:
            if not isinstance(pt, list) or len(pt) < 3:
                continue
            x, y, z = float(pt[0]), float(pt[1]), float(pt[2])
            dens = float(pt[3]) if len(pt) >= 4 else 1.0
            r, g, b = density_to_rgb(dens)
            lines.append(f"{x:.5f} {y:.5f} {z:.5f} {r} {g} {b}")
        return "\n".join(lines) + "\n"


# ==============================================================================
# WebSocket 广播与 USB + Wi-Fi UDP 双通道连接中枢
# ==============================================================================
class EventHub:
    """
    统一管理 USB 串口与 Wi-Fi UDP 两条硬件链路：
    - 插线时以 USB 为主、UDP 保活不断链；拔线后自动由 UDP 接管高频推流与下行指令
    - 跨线程安全推送到 FastAPI WebSocket 客户端
    """

    def __init__(self) -> None:
        self._clients: set[WebSocket] = set()
        self._loop: asyncio.AbstractEventLoop | None = None

        self._io_lock = threading.Lock()
        self._serial_handle: serial.Serial | None = None
        self._udp_sock: socket.socket | None = None

        self.serial_port: str | None = None
        self.udp_peer: tuple[str, int] | None = None
        self.udp_last_seen: float = 0.0
        self.udp_connected: bool = False

        self.device_mode: str = "wand"
        self.last_pose: dict[str, Any] = {}
        self._last_cloud_emit_mono: float = 0.0
        self.wifi_info: dict[str, Any] = {
            "configured": False,
            "connected": False,
            "hub_linked": False,
            "reason": "UNCONFIGURED",
            "ssid": "",
            "ip": "",
            "hub_ip": "",
            "rssi": 0,
            "bat": -1,
            "chg": False,
        }

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def set_serial(self, ser: serial.Serial | None, port: str | None) -> None:
        with self._io_lock:
            self._serial_handle = ser
            self.serial_port = port

    def set_udp_socket(self, sock: socket.socket | None) -> None:
        with self._io_lock:
            self._udp_sock = sock

    def mark_udp_alive(self, ip: str, port: int) -> bool:
        """记录 StickS3 无线端点；若刚上线返回 True"""
        with self._io_lock:
            was_connected = self.udp_connected
            self.udp_peer = (ip, port)
            self.udp_last_seen = time.time()
            self.udp_connected = True
            self.wifi_info["connected"] = True
            self.wifi_info["hub_linked"] = True
            self.wifi_info["ip"] = ip
            return not was_connected

    def check_udp_timeout(self) -> bool:
        """检查 UDP 无线端点是否超时离线；若刚离线返回 True"""
        with self._io_lock:
            if self.udp_connected and (time.time() - self.udp_last_seen > UDP_TIMEOUT_SEC):
                self.udp_connected = False
                self.wifi_info["hub_linked"] = False
                return True
            return False

    def update_wifi_telemetry(self, data: dict[str, Any]) -> None:
        """从 hello / wifi_status / event 包中同步电量、信号和 Wi-Fi 状态"""
        with self._io_lock:
            for key in ("ssid", "ip", "hub_ip", "reason"):
                if isinstance(data.get(key), str):
                    self.wifi_info[key] = data[key]
            for bkey in ("configured", "connected", "hub_linked", "chg"):
                if bkey in data:
                    self.wifi_info[bkey] = bool(data[bkey])
            if isinstance(data.get("rssi"), (int, float)):
                self.wifi_info["rssi"] = int(data["rssi"])
            if isinstance(data.get("bat"), (int, float)) and int(data["bat"]) >= 0:
                self.wifi_info["bat"] = int(data["bat"])

    def reset_stale_wifi_if_offline(self) -> None:
        """USB 重连且 UDP 未在线时清理过期 Wi-Fi 缓存，等待板子回报最新状态"""
        with self._io_lock:
            if not self.udp_connected:
                self.wifi_info["connected"] = False
                self.wifi_info["hub_linked"] = False
                self.wifi_info["ip"] = ""

    def status_payload(self) -> dict[str, Any]:
        with self._io_lock:
            usb_on = self.serial_port is not None
            wifi_on = self.udp_connected
            if usb_on and wifi_on:
                transport = "both"
            elif usb_on:
                transport = "usb"
            elif wifi_on:
                transport = "wifi"
            else:
                transport = "none"
            return {
                "src": "hub",
                "event": "status",
                "serial_connected": usb_on,
                "port": self.serial_port,
                "udp_connected": wifi_on,
                "udp_ip": self.udp_peer[0] if (wifi_on and self.udp_peer) else None,
                "transport": transport,
                "connected": usb_on or wifi_on,
                "device_mode": self.device_mode,
                "wifi": dict(self.wifi_info),
                "recording": recorder.status(),
                "solver": solver.config_payload(),
            }

    def broadcast_status_threadsafe(self) -> None:
        self.publish_threadsafe(self.status_payload())

    def send_raw_line(self, line: str, prefer_serial: bool = True) -> tuple[bool, str]:
        """向 StickS3 下发单行指令（支持 USB 串口与 Wi-Fi UDP 自动选择通道）"""
        raw_bytes = (line.strip() + "\n").encode("utf-8")
        with self._io_lock:
            if prefer_serial and self._serial_handle is not None and self._serial_handle.is_open:
                try:
                    self._serial_handle.write(raw_bytes)
                    self._serial_handle.flush()
                    return (True, "usb")
                except (serial.SerialException, OSError):
                    pass
            if self._udp_sock is not None and self.udp_connected and self.udp_peer is not None:
                try:
                    self._udp_sock.sendto(raw_bytes, self.udp_peer)
                    return (True, "wifi")
                except OSError:
                    pass
            # 若 prefer_serial=False 且 UDP 不可用，回退串口
            if not prefer_serial and self._serial_handle is not None and self._serial_handle.is_open:
                try:
                    self._serial_handle.write(raw_bytes)
                    self._serial_handle.flush()
                    return (True, "usb")
                except (serial.SerialException, OSError):
                    pass
        return (False, "none")

    def send_udp_ack(self, ip: str, port: int) -> None:
        with self._io_lock:
            if self._udp_sock is None:
                return
            try:
                self._udp_sock.sendto(b"HUB_ACK\n", (ip, port))
            except OSError:
                pass

    async def register(self, ws: WebSocket) -> None:
        await ws.accept()
        self._clients.add(ws)
        await ws.send_json(self.status_payload())
        await ws.send_json(solver.latest_frame_payload())

    def unregister(self, ws: WebSocket) -> None:
        self._clients.discard(ws)

    async def broadcast(self, payload: dict[str, Any]) -> None:
        dead: list[WebSocket] = []
        for ws in list(self._clients):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self._clients.discard(ws)

    def _emit_ws_threadsafe(self, payload: dict[str, Any]) -> None:
        if self._loop is None or self._loop.is_closed():
            return
        asyncio.run_coroutine_threadsafe(self.broadcast(payload), self._loop)

    def publish_threadsafe(self, payload: dict[str, Any]) -> None:
        """
        供串口 / UDP 线程调用的统一消费入口：
        - imu_batch（V5.0 批量帧）：顺序喂入录制器与唯一权威解算器，每批仅广播 1 条极简 cloud_frame（40Hz）
        - imu（V4.2 单帧兼容）：全量顺序解算，节流至 50Hz 广播 cloud_frame，前端计算量降为 0
        - pose：保留原始广播给鱼缸页，同时驱动 /cloud 姿态预览
        """
        if "mode" in payload and isinstance(payload["mode"], str):
            self.device_mode = payload["mode"]
        evt = payload.get("event")

        if evt in ("hello", "wifi_status"):
            self.update_wifi_telemetry(payload)
        elif "bat" in payload:
            self.update_wifi_telemetry(payload)

        if evt == "imu_batch":
            frames = payload.get("frames") or []
            mode_str = str(payload.get("mode") or "cloud")
            active_val = int(payload.get("active", 1))
            g_ref_val = payload.get("g_ref")
            last_cf: dict[str, Any] | None = None
            for fr in frames:
                if not isinstance(fr, list) or len(fr) < 7:
                    continue
                sample = {
                    "mode": mode_str,
                    "active": active_val,
                    "g_ref": g_ref_val,
                    "ts": fr[0],
                    "ax": fr[1],
                    "ay": fr[2],
                    "az": fr[3],
                    "gx": fr[4],
                    "gy": fr[5],
                    "gz": fr[6],
                }
                self.last_pose = sample
                recorder.append_raw_imu(sample)
                last_cf = solver.update(sample)
                recorder.append_solved_pose(last_cf)
            if last_cf is not None:
                self._last_cloud_emit_mono = time.monotonic()
                self._emit_ws_threadsafe(last_cf)
            return

        if evt == "imu":
            self.last_pose = payload
            recorder.append_raw_imu(payload)
            cf = solver.update(payload)
            recorder.append_solved_pose(cf)
            now_mono = time.monotonic()
            # 兼容 V4.2 100Hz 单帧：后端全量逐帧积分，但对外节流至 50Hz 推送，直接砍半浏览器与 WS 负载
            if now_mono - self._last_cloud_emit_mono >= 0.019:
                self._last_cloud_emit_mono = now_mono
                self._emit_ws_threadsafe(cf)
            return

        if evt == "pose":
            self.last_pose = payload
            self._emit_ws_threadsafe(payload)
            cf = solver.update({**payload, "active": 0})
            self._emit_ws_threadsafe(cf)
            return

        if evt == "cloud_calibrated":
            cf = solver.recenter(g_ref=payload.get("g_ref"), reset_gyro_bias=True)
            self._emit_ws_threadsafe(payload)
            self._emit_ws_threadsafe(cf)
            return

        if evt == "mode_switch" and payload.get("mode") == "cloud":
            cf = solver.recenter()
            self._emit_ws_threadsafe(payload)
            self._emit_ws_threadsafe(cf)
            return

        self._emit_ws_threadsafe(payload)


solver = ImuSpatialSolver()
recorder = RecordingManager(RECORDINGS_DIR)
hub = EventHub()


# ==============================================================================
# 后台线程 1：USB 串口自动扫描与重连
# ==============================================================================
def find_esp_serial_port() -> str | None:
    """
    跨平台扫描 ESP32 原生 USB 或常见 USB-TTL 串口（兼容 macOS / Windows COMx / Linux）：
    1. 优先匹配 Espressif 原生 USB（VID 0x303A：StickS3 / ESP32-S3 / ESP32-C3）
    2. 其次兼容 CP210x (0x10C4)、CH340/CH9102 (0x1A86)、FTDI (0x0403)
    3. macOS 兜底按 /dev/cu.usbmodem* 等路径匹配，避开蓝牙与调试口
    """
    ports = sorted(list_ports.comports(), key=lambda p: p.device)
    preferred_vids = (0x303A, 0x10C4, 0x1A86, 0x0403)

    # 先按 USB VID 精确匹配（Windows/macOS/Linux 全平台通用）
    for target_vid in preferred_vids:
        for p in ports:
            dev = p.device
            if sys.platform == "darwin" and dev.startswith("/dev/tty."):
                continue
            if p.vid == target_vid:
                return dev

    # 再按设备描述关键字匹配（兼容部分 Windows 通用 USB 串行驱动）
    keywords = ("esp32", "espressif", "usbmodem", "usb serial", "ch340", "ch9102", "cp210", "jtag", "m5stack")
    for p in ports:
        dev = p.device
        if sys.platform == "darwin" and (dev.startswith("/dev/tty.") or "Bluetooth" in dev or "debug-console" in dev):
            continue
        desc = f"{p.description or ''} {p.manufacturer or ''} {p.hwid or ''}".lower()
        if any(k in desc for k in keywords):
            return dev

    # 最后兜底 macOS / Linux 常见设备路径
    if sys.platform != "win32":
        for pattern in ("/dev/cu.usbmodem*", "/dev/cu.wchusbserial*", "/dev/cu.usbserial*", "/dev/ttyACM*", "/dev/ttyUSB*"):
            matches = sorted(glob.glob(pattern))
            if matches:
                return matches[0]
    return None


def serial_reader_loop() -> None:
    """串口守护线程：自动检测拔插与断线重连，将板子发来的每行 JSON 推入 EventHub"""
    while True:
        port = find_esp_serial_port()
        if not port:
            if hub.serial_port is not None:
                hub.set_serial(None, None)
                hub.broadcast_status_threadsafe()
            time.sleep(0.8)
            continue

        try:
            with serial.Serial(port, BAUD_RATE, timeout=0.25) as ser:
                hub.set_serial(ser, port)
                hub.reset_stale_wifi_if_offline()
                print(f"[NyxCube Hub] 已连接 USB 串口: {port}")
                hub.broadcast_status_threadsafe()
                # 连上串口后主动问一次 StickS3 的 Wi-Fi 与电量状态
                hub.send_raw_line("WIFI_STATUS", prefer_serial=True)

                while True:
                    raw = ser.readline()
                    if not raw:
                        continue
                    line = raw.decode("utf-8", errors="ignore").strip()
                    if not line.startswith("{"):
                        if any(k in line for k in ("Guru", "Brownout", "Backtrace", "rst:0x", "assert")):
                            print(f"[StickS3 LOG] {line}")
                        continue
                    try:
                        data = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    if data.get("event") == "wifi_status":
                        hub.update_wifi_telemetry(data)
                        hub.broadcast_status_threadsafe()
                    hub.publish_threadsafe(data)
        except (serial.SerialException, OSError) as exc:
            if hub.serial_port is not None:
                print(f"[NyxCube Hub] USB 串口断开 ({port}): {exc}")
                hub.set_serial(None, None)
                hub.broadcast_status_threadsafe()
            time.sleep(0.8)


# ==============================================================================
# 后台线程 2：Wi-Fi UDP 无线接收与自动发现（端口 8766）
# ==============================================================================
def udp_reader_loop() -> None:
    """
    Wi-Fi UDP 守护线程：
    - 监听 0.0.0.0:8766，收到 StickS3 广播/单播的 hello 后立即回复 HUB_ACK 完成自动发现
    - 插着 USB 线时仅同步 Wi-Fi/电量状态与保活，避免重复推送业务帧
    - 拔掉 USB 线后零延迟无缝接管全部 100Hz IMU 与手势事件
    """
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    except OSError:
        pass
    sock.bind(("0.0.0.0", UDP_LISTEN_PORT))
    sock.settimeout(0.5)
    hub.set_udp_socket(sock)
    lan_ip = detect_lan_ip()
    print(f"[NyxCube Hub] 本机访问: http://127.0.0.1:8765/flight  |  3D点云: http://127.0.0.1:8765/cloud  |  鱼缸: http://127.0.0.1:8765/")
    print(f"[NyxCube Hub] 内网访问: http://{lan_ip}:8765/flight  |  3D点云: http://{lan_ip}:8765/cloud  |  鱼缸: http://{lan_ip}:8765/")
    print(f"[NyxCube Hub] Wi-Fi UDP 无线监听就绪: 0.0.0.0:{UDP_LISTEN_PORT} (LAN IP: {lan_ip})")

    try:
        while True:
            try:
                raw, addr = sock.recvfrom(2048)
            except socket.timeout:
                if hub.check_udp_timeout():
                    print("[NyxCube Hub] Wi-Fi UDP 无线链路超时离线")
                    hub.broadcast_status_threadsafe()
                continue
            except OSError:
                time.sleep(0.3)
                continue

            line = raw.decode("utf-8", errors="ignore").strip()
            if not line.startswith("{"):
                continue
            try:
                data = json.loads(line)
            except json.JSONDecodeError:
                continue

            remote_ip = addr[0]
            dev_port = int(data.get("udp_port") or UDP_DEFAULT_DEVICE_PORT)
            just_connected = hub.mark_udp_alive(remote_ip, dev_port)

            evt = data.get("event")
            if evt == "hello":
                hub.send_udp_ack(remote_ip, dev_port)
                hub.update_wifi_telemetry(data)
                if just_connected:
                    print(f"[NyxCube Hub] 已发现无线 StickS3: {remote_ip}:{dev_port}")
                hub.broadcast_status_threadsafe()
                continue

            if just_connected:
                print(f"[NyxCube Hub] 已发现无线 StickS3: {remote_ip}:{dev_port}")
                hub.send_udp_ack(remote_ip, dev_port)
                hub.broadcast_status_threadsafe()

            if evt == "wifi_status":
                hub.update_wifi_telemetry(data)
                hub.broadcast_status_threadsafe()
                hub.publish_threadsafe(data)
                continue

            # 插着 USB 线时以串口为主通道，忽略 UDP 重复的传感器/事件帧
            if hub.serial_port is not None:
                continue

            hub.publish_threadsafe(data)
    finally:
        hub.set_udp_socket(None)
        sock.close()


# ==============================================================================
# FastAPI 应用生命周期与路由
# ==============================================================================
@asynccontextmanager
async def lifespan(_: FastAPI):
    hub.bind_loop(asyncio.get_running_loop())
    threading.Thread(target=serial_reader_loop, name="sticks3-serial", daemon=True).start()
    threading.Thread(target=udp_reader_loop, name="sticks3-udp", daemon=True).start()
    yield


app = FastAPI(title="NyxCube-50 Multimodal Hub", lifespan=lifespan)


@app.get("/")
async def index() -> FileResponse:
    return FileResponse(WEB_DIR / "index.html")


@app.get("/cloud")
async def cloud_page() -> FileResponse:
    return FileResponse(WEB_DIR / "cloud.html")


@app.get("/flight")
@app.get("/flight/")
async def flight_page() -> FileResponse:
    index_path = FLIGHT_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="战机座舱前端资源未构建（缺少 host/web/flight/index.html）")
    return FileResponse(index_path)


@app.get("/api/network/info")
async def network_info() -> dict[str, Any]:
    """返回宿主机局域网 IP、内网访问地址、UDP 端口及当前 StickS3 有线/无线状态"""
    lan_ip = detect_lan_ip()
    return {
        "lan_ip": lan_ip,
        "http_port": 8765,
        "udp_port": UDP_LISTEN_PORT,
        "lan_url": f"http://{lan_ip}:8765",
        "lan_cloud_url": f"http://{lan_ip}:8765/cloud",
        "lan_flight_url": f"http://{lan_ip}:8765/flight",
        "status": hub.status_payload(),
    }


@app.get("/api/solver/config")
async def get_solver_config() -> dict[str, Any]:
    """返回宿主机权威 6DoF 解算器的实时配置与最新位姿快照"""
    return {
        "ok": True,
        "solver": solver.config_payload(),
        "frame": solver.latest_frame_payload(),
    }


@app.post("/api/solver/config")
async def update_solver_config(payload: dict[str, Any]) -> dict[str, Any]:
    """更新宿主机权威解算器的运动开关与 1€ 参数，并广播同步所有已连接网页"""
    cfg = solver.update_config(payload or {})
    await hub.broadcast({"src": "hub", "event": "solver_config", "solver": cfg})
    return {"ok": True, "solver": cfg}


@app.post("/api/solver/recenter")
async def recenter_solver() -> dict[str, Any]:
    """将宿主机权威解算器归原点并重置航向零点，同步广播给所有网页端"""
    cf = solver.recenter()
    await hub.broadcast({"src": "hub", "event": "solver_recentered", "frame": cf})
    await hub.broadcast(cf)
    return {"ok": True, "frame": cf}


@app.post("/api/event")
async def inject_event(payload: dict[str, Any]) -> dict[str, Any]:
    """通用外部事件注入入口"""
    event_data = {"src": payload.get("src", "api"), **payload}
    evt = event_data.get("event")
    if evt in ("imu", "imu_batch"):
        hub.publish_threadsafe(event_data)
        return {"ok": True, "broadcast": solver.latest_frame_payload()}
    await hub.broadcast(event_data)
    return {"ok": True, "broadcast": event_data}


@app.post("/api/device/cmd")
async def device_command(payload: dict[str, Any]) -> dict[str, Any]:
    """向当前已连接的 StickS3 下发远程校准、启停或切页指令（自动选 USB 或 Wi-Fi）"""
    cmd = str(payload.get("cmd", "")).strip()
    if cmd not in ALLOWED_DEVICE_CMDS:
        raise HTTPException(status_code=400, detail=f"不支持的设备指令: {cmd}")
    sent, via = hub.send_raw_line(cmd, prefer_serial=True)
    return {
        "ok": sent,
        "cmd": cmd,
        "via": via,
        "serial_connected": hub.serial_port is not None,
        "udp_connected": hub.udp_connected,
    }


@app.post("/api/device/wifi")
async def configure_device_wifi(payload: dict[str, Any]) -> dict[str, Any]:
    """
    将 Wi-Fi 凭据与 Mac 局域网 IP 下发到 StickS3 存入芯片 NVS（掉电不丢）。
    服务端仅透传一次，绝不在电脑磁盘或日志中保存明文密码。
    """
    ssid = str(payload.get("ssid") or "").strip()
    password = str(payload.get("pass") or "")
    host_ip = str(payload.get("host_ip") or "").strip() or detect_lan_ip()

    if not ssid or len(ssid.encode("utf-8")) > 32:
        raise HTTPException(status_code=400, detail="Wi-Fi 名称（SSID）不能为空且 UTF-8 字节数不超过 32")
    if len(password) > 64:
        raise HTTPException(status_code=400, detail="Wi-Fi 密码长度不能超过 64 字符")

    cmd_line = json.dumps(
        {"cmd": "wifi_set", "ssid": ssid, "pass": password, "host_ip": host_ip},
        ensure_ascii=False,
        separators=(",", ":"),
    )
    sent, via = hub.send_raw_line(cmd_line, prefer_serial=True)
    if not sent:
        raise HTTPException(status_code=503, detail="未检测到已连接的 StickS3，请先用 Type-C 连接后再配网")
    return {"ok": True, "via": via, "ssid": ssid, "host_ip": host_ip}


@app.post("/api/device/wifi/clear")
async def clear_device_wifi() -> dict[str, Any]:
    """清空 StickS3 NVS 中的 Wi-Fi 配置"""
    cmd_line = json.dumps({"cmd": "wifi_clear"}, separators=(",", ":"))
    sent, via = hub.send_raw_line(cmd_line, prefer_serial=True)
    if not sent:
        raise HTTPException(status_code=503, detail="未检测到已连接的 StickS3")
    return {"ok": True, "via": via}


@app.get("/api/recordings/status")
async def recording_status() -> dict[str, Any]:
    return recorder.status()


@app.post("/api/recordings/start")
async def start_recording(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    body = payload or {}
    state = recorder.start(
        name=body.get("name"),
        solver_mode=str(body.get("solver_mode") or solver.config_payload()["solver_mode"]),
    )
    await hub.broadcast({"src": "hub", "event": "recording_status", "recording": state})
    return {"ok": True, "recording": state}


@app.post("/api/recordings/stop")
async def stop_recording(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    summary = recorder.stop_and_save(payload or {})
    state = recorder.status()
    await hub.broadcast({"src": "hub", "event": "recording_status", "recording": state})
    return {"ok": True, "saved": summary, "recording": state}


@app.get("/api/recordings")
async def list_recordings() -> dict[str, Any]:
    return {"items": recorder.list_all()}


@app.get("/api/recordings/{rec_id}")
async def get_recording(rec_id: str) -> dict[str, Any]:
    return recorder.load(rec_id)


@app.get("/api/recordings/{rec_id}/ply")
async def export_recording_ply(rec_id: str) -> PlainTextResponse:
    ply_text = recorder.build_ply(rec_id)
    return PlainTextResponse(
        content=ply_text,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="nyxcube_{rec_id}.ply"'},
    )


@app.delete("/api/recordings/{rec_id}")
async def delete_recording(rec_id: str) -> dict[str, Any]:
    recorder.delete(rec_id)
    return {"ok": True, "deleted": rec_id}


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket) -> None:
    await hub.register(ws)
    try:
        while True:
            text = await ws.receive_text()
            try:
                msg = json.loads(text)
                if isinstance(msg, dict) and "event" in msg:
                    await hub.broadcast({"src": "web_ui", **msg})
            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        hub.unregister(ws)


if (FLIGHT_DIR / "assets").exists():
    app.mount("/flight/assets", StaticFiles(directory=str(FLIGHT_DIR / "assets")), name="flight_assets")

if WEB_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(WEB_DIR)), name="static")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8765)
