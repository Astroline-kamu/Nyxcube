# ADR-0001：StickS3 采用 TinyUSB 复合设备（USB-HID 键盘 + USB-CDC 串口）

- **状态**：Accepted
- **日期**：2026-12-03

## 功能场景

用户手持 `M5Stack StickS3` 作为桌面体感魔杖与模拟鱼缸控制器：一方面需要挥动切换桌面空间、呼出/退出全任务视图，另一方面需要在本地网页联调台（`http://127.0.0.1:8765`）实时查看六轴姿态与鱼食互动，且希望插到其他电脑时尽量免配置。

## 目标

1. 零 macOS 辅助功能（Accessibility）授权即可稳定触发系统级桌面切换与 Mission Control。
2. 同一根 Type-C 线继续保留串口 JSON 遥测，不影响本地模拟鱼缸联调。
3. 换插 Windows / Linux / 其他 Mac 时硬件即插即用，不依赖宿主机提前装常驻脚本。

## 决策

在 `firmware/sticks3/platformio.ini` 中配置 `-DARDUINO_USB_MODE=0` 与 `-DARDUINO_USB_CDC_ON_BOOT=1`，切换 ESP32-S3 到软件 **TinyUSB 复合设备模式**，在固件里同时启用 `USBHIDKeyboard` 与 `Serial`（USB-CDC）：
- 魔杖模式（按住 `BtnA`）在固件本地完成六轴姿态判断与手腕回弹防误触锁，直接向操作系统内核发送原生 USB-HID 组合键（当前为 macOS：`Ctrl+←`、`Ctrl+→`、`Ctrl+↑`、`Esc`）。
- 鱼食模式下完全静默键盘输出，避免摇瓶喂鱼误触宿主机。
- 两种模式均通过 USB-CDC 串口向 `host/server.py` 推送 JSON 事件和 20Hz 姿态流。

## 不选项

1. **宿主机脚本代理（串口 → Python → macOS `osascript` / `CGEvent`）**：
   - 依赖 macOS 辅助功能权限（当前环境 `AXIsProcessTrusted()` 为 `False`）；
   - 在全屏应用或 Mission Control 界面下容易失灵或延迟偏高；
   - 换到另一台电脑必须重装 Python 环境和授权脚本，无法即插即用。
2. **仅用蓝牙 BLE HID**：
   - 配对切设备步骤比插拔 USB 繁琐，且开发阶段无法顺带走同一条有线高速串口刷写/看日志；后续可作为补充无线模式加入，但不作为基础形态。

## 影响

- **正面**：零权限稳定控系统窗口，切换 Mac/Windows 只需在固件里加一套快捷键映射表（如 Windows `Win+Ctrl+←/→`、`Win+Tab`）即可。
- **已知副作用与回滚成本**：
  - 首次接入新 Mac 时系统可能弹出一次 `Keyboard Setup Assistant`（直接关闭红叉即可，不影响方向键与 `Esc`）。
  - TinyUSB 模式下偶尔无法靠串口信号自动复位进入下载模式，需要长按 StickS3 侧面电源键 3~5 秒待内部绿灯亮起手动进 ROM Download Mode；回滚只需改回 `ARDUINO_USB_MODE=1` 重刷。
  - 编译日志会出现无害宏重定义告警 `ARDUINO_USB_MODE redefined`（源于 `esp32-s3-devkitc-1` 板级 JSON 默认带 `=1`，后续可补 `build_unflags = -DARDUINO_USB_MODE=1` 消除）。
