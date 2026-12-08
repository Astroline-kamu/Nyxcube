# ADR-0003：StickS3 局域网 Wi-Fi UDP 无线通道与 NVS 免硬编码配网

- **状态**：Accepted
- **日期**：2026-12-04

## 功能场景

用户在挥动 `M5Stack StickS3` 喂鱼（`FISH FOOD`）或在 3D 视界中记录粒子云轨迹（`3D CLOUD`）时，有线 Type-C 线缆会限制手部自由活动。希望让 StickS3 接入局域网 Wi-Fi 实现电池供电无线推流，同时确保：
1. Mac 电脑不断网（连接同一局域网，而非连设备热点）；
2. Wi-Fi 密码不进入 Git 源码；
3. 插线充电与拔线无线之间零感知切换、不产生重复数据帧。

## 决策

1. **传输协议采用 UDP（宿主机监听 `0.0.0.0:8766`，StickS3 监听 `8767`）**：
   - 复用与 USB 串口完全一致的单行 JSON 载荷，关闭 Wi-Fi Modem Sleep（`WiFi.setSleep(false)`）避免 100Hz 采样出现周期性休眠抖动。
   - 相比 TCP/WebSocket，UDP 在 100Hz 实时惯性流下无队头阻塞，局域网延迟约 2~8ms。
2. **双保险自动发现 Mac IP**：
   - 网页配网下发时，宿主机自动探测当前局域网 IP 一并写入 StickS3 NVS 作为单播直连目标（兼容禁广播路由器）；
   - 同时 StickS3 在未收到 `HUB_ACK` 或超时时向 `255.255.255.255:8766` 发送 `hello` 广播，宿主机回 `HUB_ACK` 完成自动追回与 IP 更新。
3. **NVS（`Preferences`）免硬编码配网**：
   - 首次通过已插线的 USB 串口，在 `/cloud` 顶部「Wi-Fi 配网」弹窗输入 2.4GHz SSID 与密码，后端透传 `{"cmd":"wifi_set",...}` 写入 StickS3 芯片 NVS 掉电保存，服务端与代码库绝不保存明文密码。
4. **宿主机侧双通道仲裁**：
   - StickS3 写串口前检查 `Serial.availableForWrite()` 防止拔线后 CDC 缓冲阻塞；
   - `host/server.py` 在 USB 串口在线期间仅用 UDP 同步 Wi-Fi/信号/电量状态并回 `HUB_ACK`、过滤重复业务帧；拔掉 USB 线后零延迟切换 UDP 接管全部 `imu/pose/event` 与下行控制指令。

## 不选项

1. **StickS3 自建热点（AP 模式）**：Mac 连设备热点时会断外网，体验较差；留作后续外出无路由器场景的可选扩展。
2. **Wi-Fi 密码写入本地头文件编译烧录**：换 Wi-Fi 需重新编译进入 ROM Download Mode 烧录，成本过高。
3. **TCP 长连接推流**：Wi-Fi 偶发丢包会触发重传堆积，导致 3D 轨迹卡顿后突然瞬移。

## 影响

- **正面**：`FISH FOOD` 与 `3D CLOUD` 拔线后 100% 无线运行，且屏幕顶部与网页实时展示 Wi-Fi 状态、RSSI 与电池电量。
- **注意项**：
  - ESP32-S3 仅支持 **2.4GHz Wi-Fi** 频段；
  - 第 1 页 `MAC WAND` 的零权限原生键盘快捷键仍依赖有线 USB-HID（无线态仍推送挥动事件到鱼缸页，后续等 `ESP32-C3-MINI` 到货即可通过 ESP-NOW 接收棒实现无线免权限 HID）；
  - 250mAh 电池开启无休眠 Wi-Fi 约连续使用 1~1.5 小时，插回 Type-C 自动充电并切回串口。
