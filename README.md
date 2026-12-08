# NyxCube-50

基于 50mm 分光棱镜、ESP32-S3、M5Stack StickS3 与桌面视觉的 100% 零焊接全息交互与体感控制套件。

## 快速开始

### 1. 启动本地 / 局域网全息鱼缸、3D 粒子云与无线中枢

**macOS / Linux：**
```bash
cd nyxcube
python3 -m venv host/.venv
host/.venv/bin/pip install -r host/requirements.txt
host/.venv/bin/python host/server.py
```

**Windows（PowerShell，推荐 Python 3.11）：**
```powershell
cd nyxcube
py -3.11 -m venv host\.venv
host\.venv\Scripts\pip install -r host\requirements.txt
host\.venv\Scripts\python host\server.py
```

> 若仅运行 StickS3 鱼缸与 3D 粒子云（暂不用 OpenCV/MediaPipe 摄像头视觉），Windows 上也可只装轻量依赖：`pip install pyserial fastapi "uvicorn[standard]"`。

服务默认监听 **`0.0.0.0:8765`**（HTTP/WS）与 **`0.0.0.0:8766`**（Wi-Fi UDP），启动后终端会自动打印本机与内网访问地址：
- 本机打开：`http://127.0.0.1:8765`（全息鱼缸） / `http://127.0.0.1:8765/cloud`（3D 粒子云视界）
- **内网其他设备（手机 / 平板 / 另一台电脑）打开**：`http://<宿主机局域网IP>:8765/cloud`（也可在页面右上角「Wi-Fi 配网」弹窗一键复制）
- **Windows 防火墙提示**：首次启动如弹出防火墙提示，请勾选允许**专用网络 / 公用网络**访问（或放行入站 TCP `8765` 与 UDP `8766`），否则同局域网设备与 StickS3 无线 UDP 将被拦截。

插入 `M5Stack StickS3` 后支持跨平台自动识别串口（Windows `COMx` / macOS `/dev/cu.usbmodem*` / Linux `/dev/ttyACM*`），两个网页顶部可一键互跳。

### 2. 编译并烧录 StickS3 固件

> 烧录前先停掉占着串口的 `host/server.py`。

```bash
cd /Users/niyredra/Code/Niyredra/demo/nyxcube/firmware/sticks3
pio run -t upload
```

如果卡在串口握手进不了下载模式，长按 StickS3 侧面电源键 3~5 秒直到机身内部绿灯亮起，再执行 `pio run -t upload`；烧完拔插一次 Type-C 即可。

### 3. StickS3 当前按键与手势（V4 固件 · 三页循环 + Wi-Fi 无线）

短按侧面小键 `BtnB` 在三种页面间循环切换（`MAC WAND → FISH FOOD → 3D CLOUD`）：

- **页面 1 · `MAC WAND`（默认）**：按住正面大键 `BtnA` 挥动（内置回弹防二次误触锁）
  - 左挥：`Ctrl + ←`（切左侧桌面空间）
  - 右挥：`Ctrl + →`（切右侧桌面空间）
  - 上挑：`Ctrl + ↑`（进入 Mission Control 全任务视图）
  - 下压：`Esc`（退出全任务 / 恢复窗口）
- **页面 2 · `FISH FOOD`**：静默键盘，防误触电脑（支持拔线 Wi-Fi 无线喂鱼）
  - 倒扣机身摇晃：往模拟鱼缸撒鱼食
  - 短按 `BtnA`：手动喂食 / 吃光后补满
- **页面 3 · `3D CLOUD`**：静默键盘，切入 100Hz 六轴高频采集（支持拔线 Wi-Fi UDP 无线采集），配合 `/cloud` 在 3D 视界中按当前位置累积发光粒子云并记录轨迹（内置 1€ 去抖滤波，落盘至 `host/recordings/`，支持回放与导出 `.ply`）
  - 短按 `BtnA`：暂停 / 继续落点采集
  - 长按 `BtnA`（≥ 0.65s）：静止陀螺仪零偏校准并通知电脑端归原点

#### Wi-Fi 无线配网（免改代码、掉电记忆）
1. 先用 Type-C 线连接 StickS3 并启动 `host/server.py`，打开 [http://127.0.0.1:8765/cloud](http://127.0.0.1:8765/cloud)；
2. 点击右上角 **「Wi-Fi 配网」**，填入 2.4GHz Wi-Fi 名称与密码后点击「下发并保存到 StickS3」（仅存芯片 NVS，电脑不留明文密码）；
3. 等顶部状态变为 **`USB + Wi-Fi 就绪（可拔线）`** 且 StickS3 屏幕左上角显示 `WIFI:OK`，直接拔掉 Type-C 线即可无线使用。

### 4. 重建 3D 外壳模型（硬件到货复核尺寸后）

编辑 [hardware/build_nyxcube50.py](hardware/build_nyxcube50.py) 顶部参数后运行：

```bash
blender --background --python hardware/build_nyxcube50.py
```

脚本会直接把最新 STL、`.blend` 工程与渲染图输出到 `hardware/` 目录下。

## 文档索引

- 硬件 BOM、引脚级接线表与 3D 打印说明：[knowledge/hardware-and-enclosure.md](knowledge/hardware-and-enclosure.md)
- 架构决策记录：
  - [knowledge/adr/0001-sticks3-tinyusb-composite-hid.md](knowledge/adr/0001-sticks3-tinyusb-composite-hid.md)
  - [knowledge/adr/0002-sticks3-3d-pointcloud-trajectory.md](knowledge/adr/0002-sticks3-3d-pointcloud-trajectory.md)
  - [knowledge/adr/0003-sticks3-wifi-udp-nvs-provisioning.md](knowledge/adr/0003-sticks3-wifi-udp-nvs-provisioning.md)
