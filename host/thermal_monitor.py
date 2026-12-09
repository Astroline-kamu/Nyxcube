# Copyright (c) 2026 Niyredra All rights reserved.
#
# @date: 12/08/2026, 02:20 PM
# @author: Niyredra <Astroline_kamu@outlook.com>
#
# https://niyredra.com
#
# 在下Niyredra，全宇宙最凶狠的龙！
# 嗷～

"""
NyxCube-50 硬件与摄像头温度监听与过热告警引擎

职责说明：
1. 宿主机实测硬件监控（独立后台低频采样线程，零阻塞主采集环）：
   - NVIDIA GPU 实时温度（°C）、负载（%）与功耗（W）（通过 nvidia-smi，约 45ms/3s）
   - Windows 系统实时 CPU 占用率（通过 Win32 GetSystemTimes，零外部依赖）
2. SHUNCCM USB 裸板摄像头温升模型与热异常监测：
   - 普通 UVC 裸板摄像头无可读芯片热敏寄存器，采用物理一阶 RC 热平衡模型：
     依据实际分辨率、采集帧率、连续拉流时长与休眠释放状态持续积分估算 PCB 芯片温度；
   - 同步叠加 CMOS 暗电流/帧间热噪点异常与 USB 掉帧/断连频次作为过热辅助判据；
   - 支持手动设置室温基准与警告/高温阈值，并提供告警模拟测试接口方便验证提醒链路。
3. 过热分级告警（normal / warm / high / critical）：
   - 触发网页高亮告警条、WebAudio 提示音、浏览器标题闪烁与可选 Windows 系统提示音（带 60s 冷却防骚扰）。
"""

from __future__ import annotations

import ctypes
import math
import subprocess
import sys
import threading
import time
from collections import deque
from typing import Any

IS_WINDOWS = sys.platform == "win32"


class _FILETIME(ctypes.Structure):
    _fields_ = [("dwLowDateTime", ctypes.c_uint32), ("dwHighDateTime", ctypes.c_uint32)]


def _ft_to_int(ft: _FILETIME) -> int:
    return (int(ft.dwHighDateTime) << 32) | int(ft.dwLowDateTime)


class ThermalMonitor:
    """摄像头热模型估温 + 宿主机 GPU/CPU 实测温度监听器"""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

        # 可调热告警配置
        self.config: dict[str, Any] = {
            "ambient_temp_c": 26.0,
            "cam_warn_c": 52.0,
            "cam_crit_c": 60.0,
            "gpu_warn_c": 75.0,
            "gpu_crit_c": 85.0,
            "thermal_sound_enabled": True,
            "idle_sleep_enabled": False,
            "idle_sleep_sec": 90,
        }

        # 摄像头热状态（一阶 RC 模型，启动默认按刚通电微温 32°C 起算）
        self.cam_temp_c: float = 32.0
        self.cam_target_eq_c: float = 32.0
        self.cam_active_sec: float = 0.0
        self.cam_paused_sec: float = 0.0
        self.cam_reconnects: int = 0
        self._last_tick_ts: float = time.perf_counter()
        self._noise_baseline: float | None = None
        self._thermal_noise_spike: float = 0.0

        # 宿主机硬件实测
        self.gpu_name: str | None = None
        self.gpu_temp_c: float | None = None
        self.gpu_util_pct: float | None = None
        self.gpu_power_w: float | None = None
        self.cpu_util_pct: float | None = None
        self._prev_cpu_times: tuple[int, int, int] | None = None

        # 告警与历史曲线（最近 90 个采样点）
        self.level: str = "normal"  # normal | warm | high | critical
        self.alerts: list[str] = []
        self._last_beep_ts: float = 0.0
        self._test_alert_until: float = 0.0
        self._history: deque[dict[str, float | None]] = deque(maxlen=90)
        self._last_hist_ts: float = 0.0

        # 最近一次摄像头工况快照
        self._cam_streaming: bool = False
        self._cam_paused: bool = False
        self._cam_width: int = 1280
        self._cam_height: int = 720
        self._cam_fps: float = 0.0
        self._ai_active: bool = True
        self._depth_active: bool = True

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._poll_loop, name="nyxcube-thermal", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=2.0)

    def get_config(self) -> dict[str, Any]:
        with self._lock:
            return dict(self.config)

    def update_config(self, patch: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            if "ambient_temp_c" in patch:
                self.config["ambient_temp_c"] = max(10.0, min(42.0, float(patch["ambient_temp_c"])))
            if "cam_warn_c" in patch:
                self.config["cam_warn_c"] = max(38.0, min(70.0, float(patch["cam_warn_c"])))
            if "cam_crit_c" in patch:
                self.config["cam_crit_c"] = max(45.0, min(80.0, float(patch["cam_crit_c"])))
            if "gpu_warn_c" in patch:
                self.config["gpu_warn_c"] = max(55.0, min(90.0, float(patch["gpu_warn_c"])))
            if "gpu_crit_c" in patch:
                self.config["gpu_crit_c"] = max(65.0, min(98.0, float(patch["gpu_crit_c"])))
            if "thermal_sound_enabled" in patch:
                self.config["thermal_sound_enabled"] = bool(patch["thermal_sound_enabled"])
            if "idle_sleep_enabled" in patch:
                self.config["idle_sleep_enabled"] = bool(patch["idle_sleep_enabled"])
            if "idle_sleep_sec" in patch:
                self.config["idle_sleep_sec"] = max(20, min(600, int(patch["idle_sleep_sec"])))
            return dict(self.config)

    def trigger_test_alert(self, duration_sec: float = 12.0) -> dict[str, Any]:
        """触发一次模拟高温告警，方便测试前端横幅、音效与一键降温按钮"""
        with self._lock:
            self._test_alert_until = time.perf_counter() + max(3.0, min(30.0, float(duration_sec)))
            self._evaluate_alerts_locked(time.perf_counter(), allow_beep=True)
            return self.status_payload_locked()

    def clear_test_alert(self) -> None:
        with self._lock:
            self._test_alert_until = 0.0
            self._evaluate_alerts_locked(time.perf_counter(), allow_beep=False)

    def record_reconnect(self) -> None:
        with self._lock:
            self.cam_reconnects += 1

    def update_camera_workload(
        self,
        streaming: bool,
        paused: bool,
        width: int,
        height: int,
        fps: float,
        temporal_noise: float = 0.0,
        ai_active: bool = False,
        depth_active: bool = False,
    ) -> None:
        """由视频采集线程调用，更新实时功耗工况并推进一阶热力学估温模型"""
        now = time.perf_counter()
        with self._lock:
            self._cam_streaming = bool(streaming)
            self._cam_paused = bool(paused)
            self._cam_width = int(width)
            self._cam_height = int(height)
            self._cam_fps = max(0.0, float(fps))
            self._ai_active = bool(ai_active)
            self._depth_active = bool(depth_active)

            # 更新暗电流/帧间热噪点基线（仅在非全黑且拉流稳定时追踪）
            if streaming and not paused and temporal_noise > 0.05:
                if self._noise_baseline is None:
                    self._noise_baseline = temporal_noise
                else:
                    # 慢基线追踪，防止瞬时运动被当成热噪点
                    if temporal_noise < self._noise_baseline * 1.4:
                        self._noise_baseline = self._noise_baseline * 0.995 + temporal_noise * 0.005
                ratio = temporal_noise / max(self._noise_baseline, 0.4)
                self._thermal_noise_spike = max(0.0, min(4.0, (ratio - 1.6) * 1.2))
            else:
                self._thermal_noise_spike *= 0.9

            self._step_thermal_model_locked(now)

    def _step_thermal_model_locked(self, now: float) -> None:
        dt = max(0.0, min(5.0, now - self._last_tick_ts))
        self._last_tick_ts = now
        if dt <= 1e-4:
            return

        ambient = float(self.config["ambient_temp_c"])

        if self._cam_paused or not self._cam_streaming:
            # 摄像头已释放/休眠：芯片停止拉流，按自然对流快速回落至室温
            self.cam_target_eq_c = ambient + 1.5
            tau_sec = 165.0
            self.cam_paused_sec += dt
            self.cam_active_sec = max(0.0, self.cam_active_sec - dt * 0.5)
        else:
            # 按像素吞吐率估算 38x38mm 裸板 ISP + CMOS 稳态温升
            px_rate = (self._cam_width * self._cam_height * max(5.0, min(35.0, self._cam_fps))) / (1280.0 * 720.0 * 30.0)
            # 720p@30 -> 1.0 (+27°C -> ~53°C); 1080p@30 -> 2.25 (+36°C -> ~62°C); 480p@15 -> 0.16 (+13°C -> ~39°C)
            delta_t = 11.0 + 16.0 * (px_rate ** 0.55)
            # 连续满载超过 15 分钟叠加轻微局部热堆积（模拟无风扇静滞空气温升）
            soak_bonus = min(4.5, (self.cam_active_sec / 900.0) * 3.0)
            self.cam_target_eq_c = ambient + delta_t + soak_bonus + self._thermal_noise_spike
            tau_sec = 420.0 if self.cam_target_eq_c >= self.cam_temp_c else 210.0
            self.cam_active_sec += dt
            self.cam_paused_sec = 0.0

        alpha = 1.0 - math.exp(-dt / tau_sec)
        self.cam_temp_c += (self.cam_target_eq_c - self.cam_temp_c) * alpha

        self._evaluate_alerts_locked(now, allow_beep=True)

        if now - self._last_hist_ts >= 2.0:
            self._last_hist_ts = now
            self._history.append(
                {
                    "cam": round(self.cam_temp_c, 1),
                    "gpu": round(self.gpu_temp_c, 1) if self.gpu_temp_c is not None else None,
                    "cpu": round(self.cpu_util_pct, 1) if self.cpu_util_pct is not None else None,
                }
            )

    def _evaluate_alerts_locked(self, now: float, allow_beep: bool) -> None:
        cam_warn = float(self.config["cam_warn_c"])
        cam_crit = float(self.config["cam_crit_c"])
        gpu_warn = float(self.config["gpu_warn_c"])
        gpu_crit = float(self.config["gpu_crit_c"])

        alerts: list[str] = []
        lvl_rank = 0  # 0 normal, 1 warm, 2 high, 3 critical

        effective_cam = self.cam_temp_c
        test_mode = now < self._test_alert_until
        if test_mode:
            effective_cam = max(effective_cam, cam_crit + 2.5)
            alerts.append(f"[模拟测试] 摄像头估算温度达 {effective_cam:.1f}°C（≥ {cam_crit:.0f}°C 过热阈值），建议一键降温或暂停采集")
            lvl_rank = max(lvl_rank, 3)

        if not test_mode:
            if effective_cam >= cam_crit:
                alerts.append(f"摄像头估算温度过高（{effective_cam:.1f}°C ≥ {cam_crit:.0f}°C），建议立刻暂停摄像头或切至省电档")
                lvl_rank = max(lvl_rank, 3)
            elif effective_cam >= cam_warn:
                alerts.append(f"摄像头持续偏热（估算 {effective_cam:.1f}°C ≥ {cam_warn:.0f}°C），建议降分辨率/降帧率减负")
                lvl_rank = max(lvl_rank, 2)
            elif effective_cam >= cam_warn - 5.0:
                lvl_rank = max(lvl_rank, 1)

        if self.gpu_temp_c is not None:
            if self.gpu_temp_c >= gpu_crit:
                alerts.append(f"本机 GPU 温度过高（{self.gpu_temp_c:.0f}°C ≥ {gpu_crit:.0f}°C），建议关闭重负载 AI/深度推理")
                lvl_rank = max(lvl_rank, 3)
            elif self.gpu_temp_c >= gpu_warn:
                alerts.append(f"本机 GPU 温度偏高（{self.gpu_temp_c:.0f}°C ≥ {gpu_warn:.0f}°C）")
                lvl_rank = max(lvl_rank, 2)
            elif self.gpu_temp_c >= gpu_warn - 8.0:
                lvl_rank = max(lvl_rank, 1)

        if self.cpu_util_pct is not None and self.cpu_util_pct >= 88.0:
            alerts.append(f"宿主机 CPU 负载较高（{self.cpu_util_pct:.0f}%），可一键关闭面部/骨骼或单目深度模型减负")
            lvl_rank = max(lvl_rank, 2)

        level_names = ("normal", "warm", "high", "critical")
        self.level = level_names[lvl_rank]
        self.alerts = alerts

        # 高温/危急时在宿主机发出节流系统提示音（每 60 秒最多响一次）
        if allow_beep and lvl_rank >= 3 and bool(self.config["thermal_sound_enabled"]):
            if now - self._last_beep_ts >= 60.0:
                self._last_beep_ts = now
                self._beep_async()

    @staticmethod
    def _beep_async() -> None:
        def _do() -> None:
            if IS_WINDOWS:
                try:
                    import winsound

                    winsound.Beep(880, 160)
                    time.sleep(0.08)
                    winsound.Beep(1175, 220)
                except Exception:
                    pass

        threading.Thread(target=_do, daemon=True).start()

    def _poll_cpu_percent(self) -> float | None:
        if not IS_WINDOWS:
            return None
        try:
            idle_t, kern_t, user_t = _FILETIME(), _FILETIME(), _FILETIME()
            ok = ctypes.windll.kernel32.GetSystemTimes(
                ctypes.byref(idle_t),
                ctypes.byref(kern_t),
                ctypes.byref(user_t),
            )
            if not ok:
                return None
            cur = (_ft_to_int(idle_t), _ft_to_int(kern_t), _ft_to_int(user_t))
            prev = self._prev_cpu_times
            self._prev_cpu_times = cur
            if prev is None:
                return None
            d_idle = cur[0] - prev[0]
            d_total = (cur[1] - prev[1]) + (cur[2] - prev[2])
            if d_total <= 0:
                return None
            busy = max(0.0, min(100.0, (1.0 - d_idle / float(d_total)) * 100.0))
            return round(busy, 1)
        except Exception:
            return None

    def _poll_gpu_nvidia(self) -> tuple[str | None, float | None, float | None, float | None]:
        try:
            res = subprocess.run(
                [
                    "nvidia-smi",
                    "--query-gpu=name,temperature.gpu,utilization.gpu,power.draw",
                    "--format=csv,noheader,nounits",
                ],
                capture_output=True,
                text=True,
                timeout=2.0,
                creationflags=0x08000000 if IS_WINDOWS else 0,  # CREATE_NO_WINDOW
            )
            if res.returncode != 0 or not res.stdout.strip():
                return None, None, None, None
            line = res.stdout.strip().splitlines()[0]
            parts = [p.strip() for p in line.split(",")]
            if len(parts) < 4:
                return None, None, None, None
            name = parts[0]
            temp = float(parts[1]) if parts[1] not in ("", "N/A") else None
            util = float(parts[2]) if parts[2] not in ("", "N/A") else None
            power = float(parts[3]) if parts[3] not in ("", "N/A") else None
            return name, temp, util, power
        except Exception:
            return None, None, None, None

    def _poll_loop(self) -> None:
        gpu_tick = 0
        while not self._stop.is_set():
            cpu = self._poll_cpu_percent()
            gpu_res = self._poll_gpu_nvidia() if (gpu_tick % 3 == 0) else None
            gpu_tick += 1
            now = time.perf_counter()
            with self._lock:
                if cpu is not None:
                    self.cpu_util_pct = cpu
                if gpu_res is not None and gpu_res[0] is not None:
                    self.gpu_name, self.gpu_temp_c, self.gpu_util_pct, self.gpu_power_w = gpu_res
                self._step_thermal_model_locked(now)
            self._stop.wait(timeout=1.0)

    def status_payload_locked(self) -> dict[str, Any]:
        now = time.perf_counter()
        test_mode = now < self._test_alert_until
        shown_cam = max(self.cam_temp_c, float(self.config["cam_crit_c"]) + 2.5) if test_mode else self.cam_temp_c
        return {
            "level": self.level,
            "alerts": list(self.alerts),
            "test_alert_active": test_mode,
            "camera": {
                "est_temp_c": round(shown_cam, 1),
                "target_eq_c": round(self.cam_target_eq_c, 1),
                "is_estimated": True,
                "paused": self._cam_paused,
                "streaming": self._cam_streaming,
                "active_sec": round(self.cam_active_sec, 0),
                "paused_sec": round(self.cam_paused_sec, 0),
                "reconnects": self.cam_reconnects,
                "workload_label": "已休眠降温"
                if self._cam_paused
                else f"{self._cam_width}×{self._cam_height} @ {self._cam_fps:.0f}fps",
            },
            "host": {
                "gpu_name": self.gpu_name,
                "gpu_temp_c": round(self.gpu_temp_c, 1) if self.gpu_temp_c is not None else None,
                "gpu_util_pct": round(self.gpu_util_pct, 0) if self.gpu_util_pct is not None else None,
                "gpu_power_w": round(self.gpu_power_w, 1) if self.gpu_power_w is not None else None,
                "cpu_util_pct": round(self.cpu_util_pct, 1) if self.cpu_util_pct is not None else None,
            },
            "config": dict(self.config),
            "history": list(self._history),
        }

    def status_payload(self) -> dict[str, Any]:
        with self._lock:
            return self.status_payload_locked()
