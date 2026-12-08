# AGENTS.md

## 启动必读

每次会话开始或上下文压缩恢复后，按顺序读取：
1. 全局身份与规范：`~/.codex/AGENTS.md` 及 `~/.codex/memories/mem_parts/MEMORY.md` 要求的四份常驻记忆。
2. 本项目硬件与架构文档：
   - `knowledge/hardware-and-enclosure.md`（完整采购清单、引脚级接线表、3D 外壳与到货复核项）
   - `knowledge/adr/` 下全部架构决策记录（动手改架构前先核对是否冲突）

## 项目定位

`nyxcube` 是 **NyxCube-50 桌面全息透明棱镜 & 多模态体感交互系统**的独立工程仓库：
- 一体化 50mm 半透半反分光棱镜显示终端（结构 B：50mm 棱镜 + 2.8 寸 ST7789 屏幕 + `ESP32-S3-N16R8` + 前置 1080P 120° 宽动态 USB 摄像头 + 右侧磁吸停靠槽）。
- 手持无线六轴体感控制器（`M5Stack StickS3`）：兼具电子鱼食盒与零权限 USB-HID 桌面切屏魔杖功能，并实时回传六轴遥测。
- Mac 宿主机事件中枢与模拟全息鱼缸（`host/`）：FastAPI + WebSocket + `pyserial`，后续接入 OpenCV ArUco `solvePnP` 与 MediaPipe Hands。

## 目录结构

```text
nyxcube/
├── firmware/
│   └── sticks3/          # M5Stack StickS3 PlatformIO 固件（TinyUSB HID + CDC 串口）
├── host/
│   ├── server.py         # FastAPI + WebSocket + USB串口/Wi-Fi UDP(8766)双通道 + 轨迹落盘/PLY导出（端口 8765）
│   ├── web/index.html    # 60fps 全息模拟鱼缸实时联调台（/，支持棱镜垂直镜像与无线状态）
│   ├── web/cloud.html    # WebGL2 3D 重叠发光粒子云、1€ 去抖滤波、回放与 Wi-Fi 配网（/cloud）
│   ├── recordings/       # 电脑端落盘的原始 IMU 与 3D 轨迹 JSON（不入 Git）
│   ├── requirements.txt  # Python 3.11 依赖（含 OpenCV / MediaPipe）
│   └── .venv/            # 本地虚拟环境（不入 Git）
├── hardware/
│   ├── build_nyxcube50.py        # Blender 5.1 全参数化外壳与走线数字孪生脚本
│   ├── nyxcube50_enclosure.blend # 分层 3D 装配工程
│   ├── stl/                      # 0 非流形边、免支撑打印 STL（底座 + 顶盖）
│   └── renders/                  # 7 张外观 / 内部走线 X 光 / 桌面全景渲染图
└── knowledge/
    ├── hardware-and-enclosure.md # BOM 清单、引脚接线表、3D 打印说明与复核项
    └── adr/                      # 架构决策记录
```

## 核心约束与踩坑纪律

- **100% 零焊接**：用户手头没有电烙铁，硬件选型、接线方案与外壳结构坚持免焊接（焊接排针 + 10cm 母对母杜邦线 + M2 螺丝螺母 + 磁吸）。
- **烧录前先释放串口**：执行 `pio run -t upload` 前，必须先停掉占用 `/dev/cu.usbmodem*` 的 `host/server.py`，刷完再重启。
- **TinyUSB 下载模式兜底**：StickS3 当前开启 `ARDUINO_USB_MODE=0`（TinyUSB 复合设备），如果某次烧录自动复位进不了下载模式，长按侧面电源键 3~5 秒直到机身内部绿灯亮起进入 ROM Download Mode，刷完拔插一次 USB-C 恢复正常启动。
- **代码与文档习惯**：遵循记忆库 `feedback_code_comments.md`（中文注释、分段块注释、copyright 头）与 `feedback_documentation_adr.md`（架构/权衡决策写 ADR）；仅在明确指示时执行 `git commit` / `git push`。

## 当前进度（截至 2026-12-05）

- **已到手并验证**：
  - `M5Stack StickS3`（`ESP32-S3-PICO-1-N8R8`，8MB Flash + 8MB OPI PSRAM，MAC `1c:e4:cb:63:a7:3c`），已刷 V2 固件，支持 `MAC WAND` 切屏魔杖与 `FISH FOOD` 鱼食盒双模式，经 `/dev/cu.usbmodem1CE4CB63A73C2` 联动本地鱼缸网页。
  - 中景园 `ZJY280S0800TGL3` 2.8 寸 IPS ST7789 屏（50×86mm，8 针排针，**仅支持 3.3V**，背面无 5V LDO）。
  - `host/server.py` + `host/web/index.html` 在 `http://127.0.0.1:8765` 运行正常。
  - `hardware/stl/` 已升级至 **V2 模块化 6 件套 STL**（独立可立 + 主机前脸燕尾快拆的 24 齿锁死俯仰云台，全部 `0` 非流形边、免支撑平放直打，详见 `knowledge/adr/0002-modular-tilt-lock-camera-gimbal.md`）。
- **快递在途**：
  - 50×50×50mm 1:1 分光棱镜、舜鑫 1080P 2.8mm 宽动态 120° USB 摄像头（38×38mm）、优信 `ESP32-S3-N16R8`（焊接）、`ESP32-C3-MINI`（板载天线）、10cm 母对母杜邦线、M2 螺丝螺母、0.4mm 哑光黑背胶植绒贴纸。
- **待推进事项**：
  1. `ESP32-S3-N16R8` 与杜邦线到货后，编写 `firmware/display-s3` 点亮 `ZJY280S0800TGL3` 并跑垂直镜像全息小鱼。
  2. StickS3 体感手感微调；按需增加 `MAC / WIN` 双系统快捷键切换（`Preferences` 掉电保存）及无线模式（Wi-Fi UDP / BLE / ESP-NOW）。
  3. 编写 `firmware/receiver-c3`（ESP-NOW 接收棒），并在 `host/` 接入 OpenCV ArUco `solvePnP` + MediaPipe Hands。
