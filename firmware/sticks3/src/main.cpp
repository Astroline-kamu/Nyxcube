/*
 * Copyright (c) 2026 Niyredra All rights reserved.
 *
 * @date: 12/03/2026, 11:55 PM
 * @author: Niyredra <Astroline_kamu@outlook.com>
 *
 * https://niyredra.com
 *
 * 在下Niyredra，全宇宙最凶狠的龙！
 * 嗷～
 *
 */

/**
 * NyxCube-50 无线体感控制器、Mac USB-HID 魔杖 & 3D 点云采集固件（M5Stack StickS3 V5 · 双任务队列架构）
 *
 * 职责说明：
 * 1. 基于 TinyUSB 复合设备同时提供「USB HID 键盘」与「USB CDC 串口」，并叠加「Wi-Fi UDP 无线通道」：
 *    - 插线时走 USB 串口（同时可充电与下发 Wi-Fi 配置），拔线后自动无缝切到 Wi-Fi UDP
 *    - Wi-Fi 账号、密码与默认宿主机 IP 存储在 ESP32 NVS（Preferences）中掉电不丢，固件源码零明文密码
 *    - 启动连网后自动通过 UDP 单播 + 局域网广播发现宿主机中枢（端口 8766），同时监听本地 UDP 8767 接收远程指令
 * 2. V5 队列解耦架构（彻底消除刷屏引起的 30ms 采样盲区 + 通信包率降低 60%）：
 *    - FreeRTOS 高优先级采集任务（Core 1, Priority 2, vTaskDelayUntil 严格 10ms = 100Hz）单次 I2C 突发读六轴入环形队列
 *    - 主循环（Priority 1）按 40Hz 批量排空队列打包 imu_batch 发送，并低优先级刷新屏幕，互不阻塞
 * 3. 提供三个手持页面（短按侧键 BtnB 循环切换）：
 *    - 页面 1（MAC WAND 体感魔杖）：按住 BtnA 挥动，有线直发 USB-HID 切屏快捷键，无线下同样回传挥动事件
 *    - 页面 2（FISH FOOD 电子鱼食盒）：静默键盘防误触，倒扣抖动或短按 BtnA 撒鱼食/补满
 *    - 页面 3（3D CLOUD 点云采集）：严格 100Hz 队列采集 + 40Hz 批量上报；短按 BtnA 启停落点，长按 BtnA 静止零偏校准
 */

#include <Arduino.h>
#include <M5Unified.h>
#include <Preferences.h>
#include <USB.h>
#include <USBHIDKeyboard.h>
#include <WiFi.h>
#include <WiFiUdp.h>
#include <esp_wifi.h>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>
#include <freertos/semphr.h>
#include <freertos/task.h>
#include <math.h>
#include <stdarg.h>
#include <string.h>

// ==============================================================================
// 常量与手势 / 采集 / Wi-Fi 参数配置
// ==============================================================================
namespace Config {
    constexpr uint32_t IMU_INTERVAL_MS        = 16;   // 魔杖/鱼食模式 ~62Hz 采样
    constexpr uint32_t POSE_SEND_MS           = 50;   // 魔杖/鱼食模式 20Hz 上报姿态
    constexpr uint32_t CLOUD_IMU_INTERVAL_MS  = 10;   // 3D 点云模式严格 10.0ms (100Hz) 硬件定时采样
    constexpr uint32_t UI_REFRESH_MS          = 80;   // 魔杖/鱼食模式 ~12.5fps 刷屏
    constexpr uint32_t CLOUD_UI_REFRESH_MS    = 160;  // 3D 点云模式 6.25fps 刷屏（降功耗且被采集任务抢占零阻塞）
    constexpr size_t   CLOUD_QUEUE_DEPTH      = 64;   // 64 帧环形队列（640ms 缓冲，防瞬时网络抖动丢帧）
    constexpr size_t   CLOUD_BATCH_TARGET     = 3;    // 攒满 3 帧立即打包发送（~33Hz~40Hz，包率直降 60%+）
    constexpr size_t   CLOUD_BATCH_MAX_FRAMES = 6;    // 单包最多打包 6 帧（<480B，安全落入单帧 MTU）
    constexpr uint32_t CLOUD_BATCH_MAX_MS     = 25;   // 最大等待 25ms 即发包，保持低延迟（~40Hz）
    constexpr uint32_t FEED_COOLDOWN_MS       = 380;  // 鱼食摇瓶最小间隔
    constexpr uint32_t WAND_COOLDOWN_MS       = 520;  // 魔杖切屏最小间隔，吃掉手腕回摆惯性
    constexpr uint32_t CLOUD_LONG_PRESS_MS    = 650;  // 点云/座舱模式长按 BtnA 触发零偏校准时长
    constexpr uint32_t CLOUD_DOUBLE_TAP_MS    = 350;  // 中心正面蓝键双击加速窗口（ms）
    constexpr uint16_t CALIB_SAMPLES          = 60;   // 静止零偏校准采样数（60 × 10ms ≈ 0.6s）

    // Wi-Fi 与 UDP 自动发现参数
    constexpr uint16_t UDP_HUB_PORT          = 8766;  // Mac server.py UDP 监听端口
    constexpr uint16_t UDP_LOCAL_PORT        = 8767;  // StickS3 本地收包端口（ACK & 控制指令）
    constexpr uint32_t WIFI_HELLO_MS         = 1500;  // 周期性握手/心跳与自动发现间隔
    constexpr uint32_t WIFI_RETRY_MS         = 25000; // 长周期兜底重试（平时交给 SDK 自动重连，不频繁打断握手）
    constexpr uint32_t HUB_ACK_TIMEOUT_MS    = 6500;  // 超过此时长未见 ACK 则同步广播重新发现 Mac
    constexpr uint32_t BATTERY_POLL_MS       = 2000;  // 2 秒轮询一次电池电量与信号强度
    constexpr uint32_t WIFI_STATUS_PUSH_MS   = 3000;  // 未连上 Wi-Fi 时周期上报状态与原因给网页

    // 鱼食盒触发阈值
    constexpr float SHAKE_ACCEL_DELTA        = 0.55f;
    constexpr float INVERT_AXIS_THRESH       = 0.45f;

    // 魔杖角速度触发与归零复位阈值（deg/s）
    constexpr float GYRO_SWIPE_LR_THRESH     = 185.0f;
    constexpr float GYRO_SWIPE_UD_THRESH     = 175.0f;
    constexpr float GYRO_SETTLE_THRESH       = 65.0f;

    constexpr int MAX_FOOD_PELLETS           = 24;
    constexpr size_t CMD_BUF_SIZE            = 256;
    constexpr size_t JSON_TX_BUF_SIZE        = 1024;
}

enum class ControllerMode : uint8_t {
    WAND      = 0,
    FISH_FOOD = 1,
    CLOUD     = 2
};

// ==============================================================================
// Wi-Fi 无线链路与 NVS 凭据状态
// ==============================================================================
struct WifiRuntime {
    String ssid;
    String pass;
    String savedHostIp;

    bool configured       = false;
    bool udpStarted       = false;
    bool connected        = false;
    bool hubLinked        = false;

    IPAddress hubIp;
    bool hasHubIp         = false;

    int8_t rssi           = 0;
    int8_t batteryPct     = -1;
    bool charging         = false;

    uint32_t lastConnectAttemptMs = 0;
    uint32_t lastHelloMs          = 0;
    uint32_t lastHubAckMs         = 0;
    uint32_t lastBatteryPollMs    = 0;
    uint32_t lastStatusPushMs     = 0;
    bool staInitialized           = false;
};

// ==============================================================================
// 主运行时状态
// ==============================================================================
struct RuntimeState {
    ControllerMode mode = ControllerMode::WAND;
    int foodLeft        = Config::MAX_FOOD_PELLETS;

    // 原始六轴数据
    float ax = 0.0f, ay = 0.0f, az = 1.0f;
    float gx = 0.0f, gy = 0.0f, gz = 0.0f;
    float prevMag = 1.0f;

    // 3D 点云采集零偏与状态
    float gyroBiasX = 0.0f;
    float gyroBiasY = 0.0f;
    float gyroBiasZ = 0.0f;
    float restGravityMag = 1.0f;
    bool gyroCalibrated = false;

    bool cloudActive = true;
    bool calibrating = false;
    uint16_t calibCount = 0;
    float calibGxSum = 0.0f;
    float calibGySum = 0.0f;
    float calibGzSum = 0.0f;
    float calibGMagSum = 0.0f;

    uint32_t cloudSeq = 0;
    uint32_t cloudRateWindowMs = 0;
    uint32_t cloudRateCounter = 0;
    uint16_t cloudMeasuredHz = 0;

    // 点云/AR 座舱模式 BtnA 单击发射 + 双击加速 + 长按校准状态机
    bool btnAHeld = false;
    bool btnALongFired = false;
    uint32_t btnAPressMs = 0;
    uint32_t lastBtnATapMs = 0;

    // 手腕回弹防二次误触锁
    bool wandWaitSettle = false;

    uint32_t lastImuMs       = 0;
    uint32_t lastBatchSendMs = 0;
    uint32_t lastPoseMs      = 0;
    uint32_t lastUiMs        = 0;
    uint32_t lastFeedMs      = 0;
    uint32_t lastWandMs      = 0;
    uint32_t lastEventMs     = 0;
    const char* lastEvent  = "READY";
    const char* lastAction = "HOLD BtnA";

    char cmdBuf[Config::CMD_BUF_SIZE] = {0};
    size_t cmdLen = 0;

    bool uiDirty  = true;
    bool imuReady = false;
};

struct ImuQueueItem {
    uint32_t tsMs;
    float ax, ay, az;
    float gx, gy, gz;
};

static RuntimeState g_state;
static WifiRuntime g_wifi;
static Preferences g_prefs;
static WiFiUDP g_udp;
static M5Canvas g_canvas(&M5.Display);
static USBHIDKeyboard g_kbd;
static SemaphoreHandle_t g_i2cMutex = nullptr;
static QueueHandle_t g_imuQueue     = nullptr;

// ==============================================================================
// 工具函数与模式名称映射
// ==============================================================================
const char* modeToString(ControllerMode mode) {
    switch (mode) {
        case ControllerMode::FISH_FOOD: return "food";
        case ControllerMode::CLOUD:     return "cloud";
        case ControllerMode::WAND:
        default:                        return "wand";
    }
}

void playFeedbackTone(uint16_t freqHz, uint32_t durationMs) {
    if (M5.Speaker.isEnabled()) {
        M5.Speaker.tone(freqHz, durationMs);
    }
}

/**
 * 极简安全 JSON 字符串字段提取器（支持 \" 与 \\ 转义，无需额外依赖库）
 */
bool extractJsonString(const char* json, const char* key, String& out) {
    char pattern[40];
    snprintf(pattern, sizeof(pattern), "\"%s\"", key);
    const char* p = strstr(json, pattern);
    if (!p) return false;
    p += strlen(pattern);
    while (*p == ' ' || *p == '\t') p++;
    if (*p != ':') return false;
    p++;
    while (*p == ' ' || *p == '\t') p++;
    if (*p != '"') return false;
    p++;

    out = "";
    while (*p && *p != '"') {
        if (*p == '\\' && *(p + 1)) {
            p++;
            if (*p == '"' || *p == '\\' || *p == '/') out += *p;
            else if (*p == 'n') out += '\n';
            else if (*p == 't') out += '\t';
            else out += *p;
        } else {
            out += *p;
        }
        p++;
    }
    return (*p == '"');
}

// ==============================================================================
// 双通道（USB-CDC 串口 + Wi-Fi UDP）非阻塞发送层
// ==============================================================================
void sendUdpPacket(const IPAddress& dst, const char* data, size_t len) {
    if (!g_wifi.connected || !g_wifi.udpStarted) return;
    if (g_udp.beginPacket(dst, Config::UDP_HUB_PORT) == 1) {
        g_udp.write(reinterpret_cast<const uint8_t*>(data), len);
        g_udp.endPacket();
    }
}

void publishRawJson(const char* data, size_t len) {
    if (!data || len == 0) return;
    if (Serial) {
        Serial.write(reinterpret_cast<const uint8_t*>(data), len);
    }
    if (g_wifi.connected && g_wifi.hasHubIp) {
        sendUdpPacket(g_wifi.hubIp, data, len);
    }
}

/**
 * 统一输出一行 JSON：
 * 1. setup() 中已开启 Serial.setTxTimeoutMs(0)，USB-CDC 写满或拔线时自动零阻塞丢弃，且支持任意长度分片写出
 * 2. Wi-Fi 已连接且已知 Mac IP 时同步单播 UDP（Mac 端在插线期间自动去重，拔线瞬间零延迟接管）
 */
void publishJsonFormatted(const char* fmt, ...) {
    char buf[Config::JSON_TX_BUF_SIZE];
    va_list args;
    va_start(args, fmt);
    const int n = vsnprintf(buf, sizeof(buf), fmt, args);
    va_end(args);
    if (n <= 0) return;

    const size_t len = min(static_cast<size_t>(n), sizeof(buf) - 1);
    publishRawJson(buf, len);
}

String escapeJsonString(const String& in) {
    String out;
    out.reserve(in.length() + 4);
    for (size_t i = 0; i < in.length(); ++i) {
        const char c = in[i];
        if (c == '"' || c == '\\') {
            out += '\\';
            out += c;
        } else if (static_cast<unsigned char>(c) >= 0x20) {
            out += c;
        }
    }
    return out;
}

const char* wlStatusToReason(wl_status_t st) {
    switch (st) {
        case WL_CONNECTED:      return "CONNECTED";
        case WL_NO_SSID_AVAIL:  return "NO_SSID_24G";
        case WL_CONNECT_FAILED: return "AUTH_FAILED";
        case WL_CONNECTION_LOST:return "CONN_LOST";
        case WL_DISCONNECTED:   return "CONNECTING";
        case WL_IDLE_STATUS:    return "IDLE";
        default:                return "UNKNOWN";
    }
}

// ==============================================================================
// Wi-Fi NVS 持久化、连接与局域网自动发现
// ==============================================================================
void loadWifiCredentials() {
    g_prefs.begin("nyx_wifi", true);
    g_wifi.ssid        = g_prefs.getString("ssid", "");
    g_wifi.pass        = g_prefs.getString("pass", "");
    g_wifi.savedHostIp = g_prefs.getString("host_ip", "");
    g_prefs.end();

    g_wifi.configured = (g_wifi.ssid.length() > 0);
    if (g_wifi.savedHostIp.length() > 0 && g_wifi.hubIp.fromString(g_wifi.savedHostIp)) {
        g_wifi.hasHubIp = true;
    } else {
        g_wifi.hasHubIp = false;
    }
}

void saveWifiCredentials(const String& ssid, const String& pass, const String& hostIp) {
    g_prefs.begin("nyx_wifi", false);
    g_prefs.putString("ssid", ssid);
    g_prefs.putString("pass", pass);
    if (hostIp.length() > 0) {
        g_prefs.putString("host_ip", hostIp);
    }
    g_prefs.end();

    g_wifi.ssid       = ssid;
    g_wifi.pass       = pass;
    g_wifi.configured = (ssid.length() > 0);
    if (hostIp.length() > 0 && g_wifi.hubIp.fromString(hostIp)) {
        g_wifi.savedHostIp = hostIp;
        g_wifi.hasHubIp    = true;
    }
}

void saveDiscoveredHostIp(const IPAddress& ip) {
    const String ipStr = ip.toString();
    if (ipStr == g_wifi.savedHostIp) return;
    g_wifi.savedHostIp = ipStr;
    g_prefs.begin("nyx_wifi", false);
    g_prefs.putString("host_ip", ipStr);
    g_prefs.end();
}

void clearWifiCredentials() {
    g_prefs.begin("nyx_wifi", false);
    g_prefs.clear();
    g_prefs.end();

    g_wifi.ssid           = "";
    g_wifi.pass           = "";
    g_wifi.savedHostIp    = "";
    g_wifi.configured     = false;
    g_wifi.connected      = false;
    g_wifi.hubLinked      = false;
    g_wifi.hasHubIp       = false;
    g_wifi.staInitialized = false;
    WiFi.disconnect(true, true);
    WiFi.mode(WIFI_OFF);
    g_state.uiDirty = true;
}

void initWifiStaOnce() {
    if (g_wifi.staInitialized) return;
    WiFi.persistent(false);
    WiFi.mode(WIFI_STA);
    // 强制开放中国区 2.4GHz 全部 1~13 信道（ESP32 默认仅 1~11 信道，会漏掉 12/13 信道路由器）
    wifi_country_t cnCountry = {};
    memcpy(cnCountry.cc, "CN", 3);
    cnCountry.schan        = 1;
    cnCountry.nchan        = 13;
    cnCountry.max_tx_power = 20;
    cnCountry.policy       = WIFI_COUNTRY_POLICY_MANUAL;
    esp_wifi_set_country(&cnCountry);
    // 限制发射功率到 15dBm，避免紧凑机身 20dBm 校准浪涌引起 USB-PHY 复位
    WiFi.setTxPower(WIFI_POWER_15dBm);
    WiFi.setAutoReconnect(true);
    g_wifi.staInitialized = true;
}

void beginWifiConnect(uint32_t nowMs) {
    if (!g_wifi.configured) return;
    g_wifi.lastConnectAttemptMs = nowMs;
    g_wifi.connected = false;
    g_wifi.hubLinked = false;

    if (!g_wifi.staInitialized) {
        initWifiStaOnce();
    } else {
        WiFi.disconnect(false, false);
        delay(20);
    }
    WiFi.begin(g_wifi.ssid.c_str(), g_wifi.pass.c_str());
    g_state.uiDirty = true;
}

void emitWifiStatus() {
    const String ipStr = g_wifi.connected ? WiFi.localIP().toString() : "";
    const String hubStr = g_wifi.hasHubIp ? g_wifi.hubIp.toString() : "";
    const String safeSsid = escapeJsonString(g_wifi.ssid);
    const char* reason = g_wifi.configured ? wlStatusToReason(WiFi.status()) : "UNCONFIGURED";
    publishJsonFormatted(
        "{\"src\":\"sticks3\",\"mode\":\"%s\",\"event\":\"wifi_status\","
        "\"configured\":%d,\"connected\":%d,\"hub_linked\":%d,\"reason\":\"%s\","
        "\"ssid\":\"%s\",\"ip\":\"%s\",\"hub_ip\":\"%s\",\"udp_port\":%u,"
        "\"rssi\":%d,\"bat\":%d,\"chg\":%d}\n",
        modeToString(g_state.mode),
        g_wifi.configured ? 1 : 0,
        g_wifi.connected ? 1 : 0,
        g_wifi.hubLinked ? 1 : 0,
        reason,
        safeSsid.c_str(),
        ipStr.c_str(),
        hubStr.c_str(),
        Config::UDP_LOCAL_PORT,
        static_cast<int>(g_wifi.rssi),
        static_cast<int>(g_wifi.batteryPct),
        g_wifi.charging ? 1 : 0
    );
}

/**
 * 扫描 StickS3 实际能听到的附近 2.4GHz Wi-Fi 列表并回传给网页，避免 5GHz-only、12/13 信道或中文 SSID 手打误差
 */
void runWifiScanAndEmit() {
    initWifiStaOnce();
    // 扫描前必须先停止正在进行的 STA 握手，否则 esp_wifi_scan_start 会返回 WIFI_SCAN_FAILED (-2)
    const bool wasConnected = (WiFi.status() == WL_CONNECTED);
    if (!wasConnected) {
        WiFi.disconnect(false, false);
        delay(80);
    }
    const int n = WiFi.scanNetworks(false, false, false, 200);
    String json = "{\"src\":\"sticks3\",\"event\":\"wifi_scan\",\"count\":" + String(n) + ",\"networks\":[";
    int emitted = 0;
    for (int i = 0; i < n && emitted < 16; ++i) {
        const String s = WiFi.SSID(i);
        if (s.length() == 0) continue;
        const String esc = escapeJsonString(s);
        if (json.indexOf("\"ssid\":\"" + esc + "\"") >= 0) continue;
        if (emitted > 0) json += ",";
        json += "{\"ssid\":\"" + esc + "\",\"rssi\":" + String(WiFi.RSSI(i)) +
                ",\"ch\":" + String(WiFi.channel(i)) +
                ",\"enc\":" + String(WiFi.encryptionType(i) == WIFI_AUTH_OPEN ? 0 : 1) + "}";
        emitted++;
    }
    json += "]}\n";
    WiFi.scanDelete();
    publishJsonFormatted("%s", json.c_str());
    // 若已配置过 Wi-Fi 且未连上，扫完继续恢复连接
    if (g_wifi.configured && WiFi.status() != WL_CONNECTED) {
        beginWifiConnect(millis());
    }
}

void sendWifiHello(uint32_t nowMs) {
    if (!g_wifi.connected || !g_wifi.udpStarted) return;
    g_wifi.lastHelloMs = nowMs;

    char buf[Config::JSON_TX_BUF_SIZE];
    const String ipStr = WiFi.localIP().toString();
    const int n = snprintf(
        buf, sizeof(buf),
        "{\"src\":\"sticks3\",\"mode\":\"%s\",\"event\":\"hello\","
        "\"ip\":\"%s\",\"udp_port\":%u,\"rssi\":%d,\"bat\":%d,\"chg\":%d,\"active\":%d}\n",
        modeToString(g_state.mode),
        ipStr.c_str(),
        Config::UDP_LOCAL_PORT,
        static_cast<int>(g_wifi.rssi),
        static_cast<int>(g_wifi.batteryPct),
        g_wifi.charging ? 1 : 0,
        g_state.cloudActive ? 1 : 0
    );
    if (n <= 0) return;
    const size_t len = min(static_cast<size_t>(n), sizeof(buf) - 1);

    // 1) 如果已知 Mac IP，优先发单播保活（穿透禁广播的路由器）
    if (g_wifi.hasHubIp) {
        sendUdpPacket(g_wifi.hubIp, buf, len);
    }
    // 2) 未确认握手或超时时，同步发子网广播自动发现 Mac 新 IP
    if (!g_wifi.hubLinked || (nowMs - g_wifi.lastHubAckMs >= Config::HUB_ACK_TIMEOUT_MS)) {
        g_wifi.hubLinked = false;
        sendUdpPacket(IPAddress(255, 255, 255, 255), buf, len);
    }
}

void pollBatteryAndWifi(uint32_t nowMs) {
    // 1) 电池与信号周期采样（与 BMI270 共用 In_I2C，必须受互斥锁保护防止总线竞争）
    if (nowMs - g_wifi.lastBatteryPollMs >= Config::BATTERY_POLL_MS) {
        g_wifi.lastBatteryPollMs = nowMs;
        if (!g_i2cMutex || xSemaphoreTake(g_i2cMutex, pdMS_TO_TICKS(15)) == pdTRUE) {
            g_wifi.batteryPct = static_cast<int8_t>(constrain(M5.Power.getBatteryLevel(), 0, 100));
            g_wifi.charging   = (M5.Power.isCharging() == m5::Power_Class::is_charging_t::is_charging);
            if (g_i2cMutex) xSemaphoreGive(g_i2cMutex);
        }
        if (g_wifi.connected) {
            g_wifi.rssi = static_cast<int8_t>(WiFi.RSSI());
        }
    }

    if (!g_wifi.configured) return;

    // 2) Wi-Fi 连接状态监控
    const wl_status_t st = WiFi.status();
    const bool nowConn = (st == WL_CONNECTED);
    if (nowConn && !g_wifi.connected) {
        g_wifi.connected = true;
        g_wifi.rssi      = static_cast<int8_t>(WiFi.RSSI());
        WiFi.setSleep(false); // 连上后再关休眠，兼顾连接稳态与 100Hz UDP 低延迟
        if (!g_wifi.udpStarted) {
            g_wifi.udpStarted = g_udp.begin(Config::UDP_LOCAL_PORT);
        }
        playFeedbackTone(1120, 45);
        sendWifiHello(nowMs);
        emitWifiStatus();
        g_state.uiDirty = true;
    } else if (!nowConn) {
        if (g_wifi.connected) {
            g_wifi.connected = false;
            g_wifi.hubLinked = false;
            g_state.uiDirty  = true;
            emitWifiStatus();
        }
        // 周期向 USB 回报连接原因（例如 NO_SSID_24G / AUTH_FAILED），方便网页立即诊断
        if (nowMs - g_wifi.lastStatusPushMs >= Config::WIFI_STATUS_PUSH_MS) {
            g_wifi.lastStatusPushMs = nowMs;
            emitWifiStatus();
        }
        // 仅在明确失败且超过 25s 才重发 begin，避免频繁重置 RF 导致掉电/打断握手
        if ((st == WL_NO_SSID_AVAIL || st == WL_CONNECT_FAILED) &&
            (nowMs - g_wifi.lastConnectAttemptMs >= Config::WIFI_RETRY_MS)) {
            beginWifiConnect(nowMs);
        }
        return;
    }

    // 3) 心跳与自动发现
    if (nowMs - g_wifi.lastHelloMs >= Config::WIFI_HELLO_MS) {
        sendWifiHello(nowMs);
    }
    if (g_wifi.hubLinked && (nowMs - g_wifi.lastHubAckMs >= Config::HUB_ACK_TIMEOUT_MS)) {
        g_wifi.hubLinked = false;
        g_state.uiDirty  = true;
    }
}

// ==============================================================================
// Mac 原生 USB-HID 快捷键发射器
// ==============================================================================
void sendMacKey(uint8_t key, bool withCtrl) {
    if (withCtrl) {
        g_kbd.press(KEY_LEFT_CTRL);
        delay(8);
    }
    g_kbd.press(key);
    delay(35);
    g_kbd.releaseAll();
}

// ==============================================================================
// JSON 事件与传感器遥测上报
// ==============================================================================
void emitEvent(const char* eventName, float power, int count = 1) {
    publishJsonFormatted(
        "{\"src\":\"sticks3\",\"mode\":\"%s\",\"event\":\"%s\",\"power\":%.2f,\"count\":%d,"
        "\"food_left\":%d,\"active\":%d,\"bat\":%d,\"ax\":%.3f,\"ay\":%.3f,\"az\":%.3f}\n",
        modeToString(g_state.mode), eventName, power, count,
        g_state.foodLeft, g_state.cloudActive ? 1 : 0, static_cast<int>(g_wifi.batteryPct),
        g_state.ax, g_state.ay, g_state.az
    );
    g_state.lastEvent   = eventName;
    g_state.lastEventMs = millis();
    g_state.uiDirty     = true;
}

void emitPose() {
    publishJsonFormatted(
        "{\"src\":\"sticks3\",\"mode\":\"%s\",\"event\":\"pose\","
        "\"ax\":%.3f,\"ay\":%.3f,\"az\":%.3f,\"gx\":%.1f,\"gy\":%.1f,\"gz\":%.1f}\n",
        modeToString(g_state.mode),
        g_state.ax, g_state.ay, g_state.az,
        g_state.gx, g_state.gy, g_state.gz
    );
}

// ==============================================================================
// V5 FreeRTOS 高优先级 100Hz 采集任务（Core 1, Priority 2）与 40Hz 批量队列消费者
// ==============================================================================
void imuSamplerTask(void* /*arg*/) {
    TickType_t lastWake = xTaskGetTickCount();
    const TickType_t periodTicks = pdMS_TO_TICKS(Config::CLOUD_IMU_INTERVAL_MS);

    for (;;) {
        vTaskDelayUntil(&lastWake, periodTicks);
        if (!g_state.imuReady || g_state.mode != ControllerMode::CLOUD || !g_imuQueue) {
            continue;
        }

        m5::imu_data_t imu;
        bool ok = false;
        if (g_i2cMutex && xSemaphoreTake(g_i2cMutex, pdMS_TO_TICKS(8)) == pdTRUE) {
            M5.Imu.update();
            M5.Imu.getImuData(&imu);
            ok = true;
            xSemaphoreGive(g_i2cMutex);
        }
        if (!ok) continue;

        const uint32_t sampleTs = millis();
        g_state.ax = imu.accel.x;
        g_state.ay = imu.accel.y;
        g_state.az = imu.accel.z;
        g_state.gx = imu.gyro.x;
        g_state.gy = imu.gyro.y;
        g_state.gz = imu.gyro.z;

        ImuQueueItem item = {
            sampleTs,
            imu.accel.x, imu.accel.y, imu.accel.z,
            imu.gyro.x,  imu.gyro.y,  imu.gyro.z
        };
        if (xQueueSend(g_imuQueue, &item, 0) != pdTRUE) {
            // 队列满时丢弃最老 1 帧，确保最新采样永不丢失
            ImuQueueItem dropped;
            xQueueReceive(g_imuQueue, &dropped, 0);
            xQueueSend(g_imuQueue, &item, 0);
        }
    }
}

void emitCalibrationDone() {
    publishJsonFormatted(
        "{\"src\":\"sticks3\",\"mode\":\"%s\",\"event\":\"cloud_calibrated\","
        "\"bx\":%.3f,\"by\":%.3f,\"bz\":%.3f,\"g_ref\":%.4f,\"active\":%d}\n",
        modeToString(g_state.mode),
        g_state.gyroBiasX, g_state.gyroBiasY, g_state.gyroBiasZ,
        g_state.restGravityMag,
        g_state.cloudActive ? 1 : 0
    );
    g_state.lastEvent   = "CALIBRATED";
    g_state.lastEventMs = millis();
    g_state.uiDirty     = true;
}

/**
 * 在主循环（Priority 1）中按 40Hz 批量消费环形队列，将 2~6 帧打包成单条紧凑 imu_batch 发送：
 * - 采样由高优先级任务严格按 10.0ms 执行，彻底消除 SPI 刷屏导致的 30ms 盲区
 * - 通信包率从 100 包/秒 降至 ~40 包/秒，大幅降低 Wi-Fi/USB/Python 解析负载
 */
void drainCloudImuQueue(uint32_t nowMs) {
    if (!g_imuQueue) return;

    // 1) 零偏校准态：顺序消费队列中的精确 60 帧（0.6s）
    if (g_state.calibrating) {
        ImuQueueItem item;
        while (g_state.calibrating && xQueueReceive(g_imuQueue, &item, 0) == pdTRUE) {
            const float mag = sqrtf(item.ax * item.ax + item.ay * item.ay + item.az * item.az);
            g_state.calibGxSum   += item.gx;
            g_state.calibGySum   += item.gy;
            g_state.calibGzSum   += item.gz;
            g_state.calibGMagSum += mag;
            g_state.calibCount++;
            if (g_state.calibCount >= Config::CALIB_SAMPLES) {
                const float invN = 1.0f / static_cast<float>(Config::CALIB_SAMPLES);
                g_state.gyroBiasX      = g_state.calibGxSum * invN;
                g_state.gyroBiasY      = g_state.calibGySum * invN;
                g_state.gyroBiasZ      = g_state.calibGzSum * invN;
                g_state.restGravityMag = constrain(g_state.calibGMagSum * invN, 0.85f, 1.15f);
                g_state.gyroCalibrated = true;
                g_state.calibrating    = false;
                playFeedbackTone(1360, 75);
                emitCalibrationDone();
            }
        }
        return;
    }

    // 2) 正常采集态：攒够 3 帧或超过 25ms 即打包发一帧 imu_batch
    const UBaseType_t waiting = uxQueueMessagesWaiting(g_imuQueue);
    if (waiting == 0) return;
    if (waiting < Config::CLOUD_BATCH_TARGET && (nowMs - g_state.lastBatchSendMs < Config::CLOUD_BATCH_MAX_MS)) {
        return;
    }

    char buf[Config::JSON_TX_BUF_SIZE];
    int pos = snprintf(
        buf, sizeof(buf),
        "{\"src\":\"sticks3\",\"mode\":\"cloud\",\"event\":\"imu_batch\",\"seq\":%lu,"
        "\"g_ref\":%.4f,\"active\":%d,\"frames\":[",
        static_cast<unsigned long>(++g_state.cloudSeq),
        g_state.restGravityMag,
        g_state.cloudActive ? 1 : 0
    );
    if (pos <= 0) return;

    size_t packed = 0;
    ImuQueueItem item;
    while (packed < Config::CLOUD_BATCH_MAX_FRAMES &&
           static_cast<size_t>(pos) + 80 < sizeof(buf) &&
           xQueueReceive(g_imuQueue, &item, 0) == pdTRUE) {
        const float cgx = item.gx - g_state.gyroBiasX;
        const float cgy = item.gy - g_state.gyroBiasY;
        const float cgz = item.gz - g_state.gyroBiasZ;
        const int n = snprintf(
            buf + pos, sizeof(buf) - static_cast<size_t>(pos),
            "%s[%lu,%.4f,%.4f,%.4f,%.2f,%.2f,%.2f]",
            packed > 0 ? "," : "",
            static_cast<unsigned long>(item.tsMs),
            item.ax, item.ay, item.az,
            cgx, cgy, cgz
        );
        if (n <= 0) break;
        pos += n;
        packed++;
    }

    if (packed == 0) return;
    if (static_cast<size_t>(pos) + 4 < sizeof(buf)) {
        buf[pos++] = ']';
        buf[pos++] = '}';
        buf[pos++] = '\n';
        buf[pos]   = '\0';
        publishRawJson(buf, static_cast<size_t>(pos));
    }

    g_state.lastBatchSendMs   = nowMs;
    g_state.cloudRateCounter += static_cast<uint32_t>(packed);
    if (nowMs - g_state.cloudRateWindowMs >= 1000) {
        g_state.cloudMeasuredHz   = static_cast<uint16_t>(g_state.cloudRateCounter);
        g_state.cloudRateCounter  = 0;
        g_state.cloudRateWindowMs = nowMs;
    }
}

// ==============================================================================
// 模式切换与零偏校准控制
// ==============================================================================
void startCloudCalibration() {
    if (g_imuQueue) xQueueReset(g_imuQueue);
    g_state.calibrating   = true;
    g_state.calibCount    = 0;
    g_state.calibGxSum    = 0.0f;
    g_state.calibGySum    = 0.0f;
    g_state.calibGzSum    = 0.0f;
    g_state.calibGMagSum  = 0.0f;
    g_state.uiDirty       = true;
    playFeedbackTone(580, 50);
    emitEvent("cloud_calibrating", 1.0f, 0);
}

void switchMode(ControllerMode nextMode) {
    if (g_state.mode == nextMode) return;
    if (g_imuQueue) xQueueReset(g_imuQueue);
    g_state.mode           = nextMode;
    g_state.wandWaitSettle = false;
    g_state.btnAHeld       = false;
    g_state.btnALongFired  = false;
    g_state.calibrating    = false;

    if (nextMode == ControllerMode::CLOUD) {
        g_state.cloudRateWindowMs = millis();
        g_state.cloudRateCounter  = 0;
        g_state.lastBatchSendMs   = millis();
        playFeedbackTone(1040, 50);
    } else if (nextMode == ControllerMode::FISH_FOOD) {
        playFeedbackTone(660, 45);
    } else {
        playFeedbackTone(820, 45);
    }
    emitEvent("mode_switch", 1.0f, 0);
}

void cycleNextMode() {
    switch (g_state.mode) {
        case ControllerMode::WAND:      switchMode(ControllerMode::FISH_FOOD); break;
        case ControllerMode::FISH_FOOD: switchMode(ControllerMode::CLOUD);     break;
        case ControllerMode::CLOUD:
        default:                        switchMode(ControllerMode::WAND);      break;
    }
}

void toggleCloudActive() {
    g_state.cloudActive = !g_state.cloudActive;
    playFeedbackTone(g_state.cloudActive ? 1180 : 480, 45);
    emitEvent("cloud_state", g_state.cloudActive ? 1.0f : 0.0f, g_state.cloudActive ? 1 : 0);
}

// ==============================================================================
// 宿主机下行指令解析（USB 串口 & Wi-Fi UDP 共用同一解析入口）
// ==============================================================================
void handleControlLine(const char* line, bool fromUdp, const IPAddress* senderIp = nullptr) {
    const uint32_t nowMs = millis();

    if (fromUdp && senderIp && (*senderIp != IPAddress(0, 0, 0, 0))) {
        g_wifi.hubIp        = *senderIp;
        g_wifi.hasHubIp     = true;
        g_wifi.lastHubAckMs = nowMs;
        if (!g_wifi.hubLinked) {
            g_wifi.hubLinked = true;
            g_state.uiDirty  = true;
            saveDiscoveredHostIp(*senderIp);
        }
    }

    if (strcmp(line, "HUB_ACK") == 0) {
        return;
    }

    // 1) JSON 控制命令（Wi-Fi 配网写入 NVS / 查状态 / 清除）
    if (line[0] == '{') {
        String cmd;
        if (!extractJsonString(line, "cmd", cmd)) return;
        if (cmd == "wifi_set") {
            String ssid, pass, hostIp;
            if (extractJsonString(line, "ssid", ssid) && ssid.length() > 0) {
                extractJsonString(line, "pass", pass);
                extractJsonString(line, "host_ip", hostIp);
                saveWifiCredentials(ssid, pass, hostIp);
                playFeedbackTone(980, 55);
                beginWifiConnect(nowMs);
                emitWifiStatus();
            }
        } else if (cmd == "wifi_clear") {
            clearWifiCredentials();
            playFeedbackTone(420, 60);
            emitWifiStatus();
        } else if (cmd == "wifi_status") {
            emitWifiStatus();
        }
        return;
    }

    // 2) 轻量纯文本指令
    if (strcmp(line, "CALIBRATE") == 0) {
        if (g_state.mode != ControllerMode::CLOUD) switchMode(ControllerMode::CLOUD);
        startCloudCalibration();
    } else if (strcmp(line, "TOGGLE") == 0) {
        if (g_state.mode == ControllerMode::CLOUD) toggleCloudActive();
    } else if (strcmp(line, "ACTIVE:1") == 0) {
        if (g_state.mode == ControllerMode::CLOUD && !g_state.cloudActive) toggleCloudActive();
    } else if (strcmp(line, "ACTIVE:0") == 0) {
        if (g_state.mode == ControllerMode::CLOUD && g_state.cloudActive) toggleCloudActive();
    } else if (strcmp(line, "MODE:wand") == 0) {
        switchMode(ControllerMode::WAND);
    } else if (strcmp(line, "MODE:food") == 0) {
        switchMode(ControllerMode::FISH_FOOD);
    } else if (strcmp(line, "MODE:cloud") == 0) {
        switchMode(ControllerMode::CLOUD);
    } else if (strcmp(line, "WIFI_STATUS") == 0) {
        emitWifiStatus();
    } else if (strcmp(line, "WIFI_SCAN") == 0) {
        runWifiScanAndEmit();
    }
}

void pollIncomingCommands() {
    // 1) USB 串口下行命令
    while (Serial.available() > 0) {
        const char ch = static_cast<char>(Serial.read());
        if (ch == '\r') continue;
        if (ch == '\n') {
            if (g_state.cmdLen > 0) {
                g_state.cmdBuf[g_state.cmdLen] = '\0';
                handleControlLine(g_state.cmdBuf, false, nullptr);
                g_state.cmdLen = 0;
            }
            continue;
        }
        if (g_state.cmdLen + 1 < Config::CMD_BUF_SIZE) {
            g_state.cmdBuf[g_state.cmdLen++] = ch;
        } else {
            g_state.cmdLen = 0;
        }
    }

    // 2) Wi-Fi UDP 下行命令与 HUB_ACK
    if (!g_wifi.connected || !g_wifi.udpStarted) return;
    int pktSize = g_udp.parsePacket();
    while (pktSize > 0) {
        char udpBuf[Config::CMD_BUF_SIZE];
        const int readLen = g_udp.read(udpBuf, min(pktSize, static_cast<int>(sizeof(udpBuf) - 1)));
        if (readLen > 0) {
            udpBuf[readLen] = '\0';
            // 去掉末尾换行符
            int end = readLen - 1;
            while (end >= 0 && (udpBuf[end] == '\n' || udpBuf[end] == '\r')) {
                udpBuf[end--] = '\0';
            }
            if (udpBuf[0] != '\0') {
                const IPAddress remote = g_udp.remoteIP();
                handleControlLine(udpBuf, true, &remote);
            }
        }
        pktSize = g_udp.parsePacket();
    }
}

// ==============================================================================
// 手势识别与 3D 点云采集状态机
// ==============================================================================
void triggerFeed(float power, int pellets) {
    if (g_state.foodLeft <= 0) {
        playFeedbackTone(240, 90);
        emitEvent("empty_food", 0.0f, 0);
        return;
    }
    int actual = min(pellets, g_state.foodLeft);
    g_state.foodLeft -= actual;
    playFeedbackTone(1080, 45);
    emitEvent("feed", power, actual);
}

void processImuAndGestures(uint32_t nowMs) {
    if (!g_state.imuReady || g_state.mode == ControllerMode::CLOUD) return;

    m5::imu_data_t imu;
    if (!g_i2cMutex || xSemaphoreTake(g_i2cMutex, pdMS_TO_TICKS(10)) == pdTRUE) {
        M5.Imu.update();
        M5.Imu.getImuData(&imu);
        if (g_i2cMutex) xSemaphoreGive(g_i2cMutex);
    } else {
        return;
    }
    g_state.ax = imu.accel.x;
    g_state.ay = imu.accel.y;
    g_state.az = imu.accel.z;
    g_state.gx = imu.gyro.x;
    g_state.gy = imu.gyro.y;
    g_state.gz = imu.gyro.z;

    const float mag = sqrtf(
        g_state.ax * g_state.ax +
        g_state.ay * g_state.ay +
        g_state.az * g_state.az
    );
    const float jerk    = fabsf(mag - g_state.prevMag);
    const float excessG = fabsf(mag - 1.0f);
    g_state.prevMag     = mag;

    // --- 页面 2：电子鱼食盒 ---
    if (g_state.mode == ControllerMode::FISH_FOOD) {
        const bool isInverted = (g_state.ay < -Config::INVERT_AXIS_THRESH) ||
                                (g_state.az < -Config::INVERT_AXIS_THRESH);
        const bool isShaking  = (excessG > Config::SHAKE_ACCEL_DELTA) ||
                                (jerk > Config::SHAKE_ACCEL_DELTA);
        if (isInverted && isShaking && (nowMs - g_state.lastFeedMs >= Config::FEED_COOLDOWN_MS)) {
            g_state.lastFeedMs = nowMs;
            float power = constrain((excessG + jerk) * 0.5f, 0.3f, 1.5f);
            triggerFeed(power, (power > 0.95f) ? 4 : 2);
        }
        return;
    }

    // --- 页面 1：Mac 体感魔杖 ---
    if (!M5.BtnA.isPressed()) {
        g_state.wandWaitSettle = false;
        return;
    }

    const float agx = fabsf(g_state.gx);
    const float agy = fabsf(g_state.gy);
    const float agz = fabsf(g_state.gz);
    const float peakGyro = max(agx, max(agy, agz));

    if (g_state.wandWaitSettle) {
        if ((nowMs - g_state.lastWandMs >= Config::WAND_COOLDOWN_MS) &&
            (peakGyro < Config::GYRO_SETTLE_THRESH)) {
            g_state.wandWaitSettle = false;
        }
        return;
    }

    const bool isUpright = (g_state.ay > 0.60f) && (fabsf(g_state.az) < 0.65f);
    const float lrGyro   = isUpright ? (-g_state.gy) : g_state.gz;
    const float udGyro   = g_state.gx;

    const float absLR = fabsf(lrGyro);
    const float absUD = fabsf(udGyro);

    if (absLR >= Config::GYRO_SWIPE_LR_THRESH && absLR >= absUD * 1.15f) {
        g_state.lastWandMs     = nowMs;
        g_state.wandWaitSettle = true;
        if (lrGyro > 0) {
            g_state.lastAction = "SPACE << LEFT";
            sendMacKey(KEY_LEFT_ARROW, true);
            playFeedbackTone(740, 50);
            emitEvent("wave_left", constrain(absLR / 360.0f, 0.4f, 1.5f));
        } else {
            g_state.lastAction = "SPACE >> RIGHT";
            sendMacKey(KEY_RIGHT_ARROW, true);
            playFeedbackTone(880, 50);
            emitEvent("wave_right", constrain(absLR / 360.0f, 0.4f, 1.5f));
        }
    } else if (absUD >= Config::GYRO_SWIPE_UD_THRESH && absUD > absLR) {
        g_state.lastWandMs     = nowMs;
        g_state.wandWaitSettle = true;
        if (udGyro > 0) {
            g_state.lastAction = "MISSION CTRL";
            sendMacKey(KEY_UP_ARROW, true);
            playFeedbackTone(1240, 55);
            emitEvent("splash_up", constrain(absUD / 360.0f, 0.4f, 1.5f));
        } else {
            g_state.lastAction = "RESTORE WIN";
            sendMacKey(KEY_ESC, false);
            playFeedbackTone(520, 55);
            emitEvent("dive_down", constrain(absUD / 360.0f, 0.4f, 1.5f));
        }
    }
}

// ==============================================================================
// 屏幕双缓冲绘制层（顶部统一显示 Wi-Fi 无线状态与电池电量）
// ==============================================================================
void drawTopStatusBar(uint16_t bg, uint16_t fgDefault) {
    const int W = g_canvas.width();
    g_canvas.setTextSize(1);

    // 左侧：Wi-Fi 状态徽标
    const char* wifiTag = "NO WIFI";
    uint16_t wifiCol = fgDefault;
    if (g_wifi.connected && g_wifi.hubLinked) {
        wifiTag = "WIFI:OK";
        wifiCol = (bg == 0xF7BE) ? 0x03E0 : 0x07E0;
    } else if (g_wifi.connected) {
        wifiTag = "WIFI:FIND";
        wifiCol = (bg == 0xF7BE) ? 0x8200 : TFT_YELLOW;
    } else if (g_wifi.configured) {
        wifiTag = "WIFI...";
        wifiCol = (bg == 0xF7BE) ? 0x7BEF : 0xFD20;
    }
    g_canvas.setTextDatum(TL_DATUM);
    g_canvas.setTextColor(wifiCol, bg);
    g_canvas.drawString(wifiTag, 9, 8);

    // 右侧：电池电量 %
    char batBuf[16];
    if (g_wifi.batteryPct >= 0) {
        snprintf(batBuf, sizeof(batBuf), "%s%d%%", g_wifi.charging ? "+" : "", static_cast<int>(g_wifi.batteryPct));
    } else {
        snprintf(batBuf, sizeof(batBuf), "--%%");
    }
    g_canvas.setTextDatum(TR_DATUM);
    g_canvas.setTextColor(fgDefault, bg);
    g_canvas.drawString(batBuf, W - 9, 8);
}

void drawFishFoodUi(uint32_t nowMs) {
    const int W = g_canvas.width();
    const int H = g_canvas.height();
    const bool recentFeed = (nowMs - g_state.lastFeedMs) < 300;
    const uint16_t bg = recentFeed ? TFT_CYAN : 0xF7BE;
    const uint16_t fg = TFT_BLACK;

    g_canvas.fillScreen(bg);
    g_canvas.drawRect(4, 4, W - 8, H - 8, fg);
    drawTopStatusBar(bg, fg);

    g_canvas.setTextDatum(MC_DATUM);
    g_canvas.setTextColor(fg, bg);
    g_canvas.setTextSize(2);
    g_canvas.drawString("FISH", W / 2, 36);
    g_canvas.drawString("FOOD", W / 2, 58);
    g_canvas.drawFastHLine(16, 76, W - 32, fg);
    g_canvas.drawString("><(((o>", W / 2, 108);

    g_canvas.setTextSize(1);
    g_canvas.drawString("SHAKE UPSIDE DOWN", W / 2, 134);

    const int barX = 16, barY = 152, barW = W - 32, barH = 18;
    g_canvas.drawRect(barX, barY, barW, barH, fg);
    const int fillW = (barW - 4) * g_state.foodLeft / Config::MAX_FOOD_PELLETS;
    if (fillW > 0) g_canvas.fillRect(barX + 2, barY + 2, fillW, barH - 4, fg);

    char buf[32];
    snprintf(buf, sizeof(buf), "LEFT: %02d / %02d", g_state.foodLeft, Config::MAX_FOOD_PELLETS);
    g_canvas.drawString(buf, W / 2, 184);

    const bool inverted = (g_state.ay < -Config::INVERT_AXIS_THRESH) ||
                          (g_state.az < -Config::INVERT_AXIS_THRESH);
    g_canvas.drawString(inverted ? "[ INVERTED! ]" : "BtnA:Feed/Refill", W / 2, 204);
    g_canvas.drawString("BtnB: 3D Cloud", W / 2, 222);
}

void drawWandUi(uint32_t nowMs) {
    const int W = g_canvas.width();
    const int H = g_canvas.height();
    const bool holding = M5.BtnA.isPressed();
    const bool flash   = (nowMs - g_state.lastEventMs) < 420;
    const uint16_t bg  = 0x0841;

    g_canvas.fillScreen(bg);
    g_canvas.drawRect(4, 4, W - 8, H - 8, holding ? TFT_CYAN : 0x2965);
    drawTopStatusBar(bg, 0x9DFD);

    g_canvas.setTextDatum(MC_DATUM);
    g_canvas.setTextColor(holding ? TFT_CYAN : TFT_WHITE, bg);
    g_canvas.setTextSize(2);
    g_canvas.drawString("MAC WAND", W / 2, 32);

    g_canvas.setTextSize(1);
    g_canvas.setTextColor(holding ? TFT_YELLOW : 0x07E0, bg);
    g_canvas.drawString(holding ? ">> ARMED: FLICK <<" : "HID + WIFI READY", W / 2, 50);

    const uint16_t boxCol = flash ? 0x0455 : 0x10A2;
    g_canvas.fillRoundRect(10, 62, W - 20, 32, 6, boxCol);
    g_canvas.setTextColor(flash ? TFT_CYAN : TFT_WHITE, boxCol);
    g_canvas.drawString(g_state.lastAction, W / 2, 78);

    g_canvas.setTextColor(0xBDF7, bg);
    g_canvas.drawString("L/R : Switch Desk", W / 2, 110);
    g_canvas.drawString("UP  : Mission Ctrl", W / 2, 126);
    g_canvas.drawString("DOWN: Restore Win", W / 2, 142);

    const bool isUpright = (g_state.ay > 0.60f) && (fabsf(g_state.az) < 0.65f);
    const char* labels[2] = {"UD", "LR"};
    const float vals[2]   = {g_state.gx, isUpright ? (-g_state.gy) : g_state.gz};
    const uint16_t cols[2]= {0xFFE0, 0x07FF};

    g_canvas.setTextDatum(ML_DATUM);
    for (int i = 0; i < 2; ++i) {
        const int y = 164 + i * 22;
        char num[20];
        snprintf(num, sizeof(num), "%s %+4.0f", labels[i], vals[i]);
        g_canvas.setTextColor(TFT_WHITE, bg);
        g_canvas.drawString(num, 12, y);

        const int bx = 62, by = y - 4, bw = W - 74, bh = 8;
        g_canvas.drawRect(bx, by, bw, bh, 0x4208);
        const int mid = bx + bw / 2;
        const int len = static_cast<int>(constrain(vals[i] / 300.0f, -1.0f, 1.0f) * (bw / 2 - 2));
        if (len >= 0) g_canvas.fillRect(mid, by + 1, len, bh - 2, cols[i]);
        else          g_canvas.fillRect(mid + len, by + 1, -len, bh - 2, cols[i]);
    }

    g_canvas.setTextDatum(MC_DATUM);
    g_canvas.setTextColor(0x8410, bg);
    g_canvas.drawString("BtnB: Fish Food", W / 2, 222);
}

void drawCloudUi(uint32_t nowMs) {
    const int W = g_canvas.width();
    const int H = g_canvas.height();
    const uint16_t bg = 0x0823;
    const uint16_t borderCol = g_state.calibrating
                                   ? TFT_YELLOW
                                   : (g_state.cloudActive ? 0x07FF : 0x4228);

    g_canvas.fillScreen(bg);
    g_canvas.drawRect(4, 4, W - 8, H - 8, borderCol);
    drawTopStatusBar(bg, 0x9DFD);

    g_canvas.setTextDatum(MC_DATUM);
    g_canvas.setTextSize(2);
    g_canvas.setTextColor(0x05FF, bg);
    g_canvas.drawString("3D CLOUD", W / 2, 32);

    const uint16_t pillCol = g_state.calibrating
                                 ? 0x6280
                                 : (g_state.cloudActive ? 0x0350 : 0x2104);
    g_canvas.fillRoundRect(10, 48, W - 20, 24, 6, pillCol);
    g_canvas.setTextSize(1);
    if (g_state.calibrating) {
        g_canvas.setTextColor(TFT_YELLOW, pillCol);
        g_canvas.drawString("HOLD STILL: CALIB", W / 2, 60);
    } else if (g_state.cloudActive) {
        const bool blink = ((nowMs / 350) % 2) == 0;
        g_canvas.setTextColor(blink ? 0x07FF : TFT_WHITE, pillCol);
        g_canvas.drawString(g_wifi.hubLinked ? "* UDP LIVE 100Hz" : "* COLLECTING 100Hz", W / 2, 60);
    } else {
        g_canvas.setTextColor(0xBDF7, pillCol);
        g_canvas.drawString("|| PAUSED (IDLE)", W / 2, 60);
    }

    char meta[36];
    if (g_wifi.connected) {
        snprintf(meta, sizeof(meta), "%uHz %ddBm %s",
                 g_state.cloudMeasuredHz, static_cast<int>(g_wifi.rssi),
                 g_state.gyroCalibrated ? "CAL" : "--");
    } else {
        snprintf(meta, sizeof(meta), "%uHz USB %s",
                 g_state.cloudMeasuredHz, g_state.gyroCalibrated ? "CAL:OK" : "CAL:--");
    }
    g_canvas.setTextColor(0x9DFD, bg);
    g_canvas.drawString(meta, W / 2, 84);

    const float cgx = g_state.gx - g_state.gyroBiasX;
    const float cgy = g_state.gy - g_state.gyroBiasY;
    const float cgz = g_state.gz - g_state.gyroBiasZ;

    const char* labels[6] = {"AX", "AY", "AZ", "GX", "GY", "GZ"};
    const float vals[6]   = {g_state.ax, g_state.ay, g_state.az, cgx, cgy, cgz};
    const float scales[6] = {2.0f, 2.0f, 2.0f, 260.0f, 260.0f, 260.0f};
    const uint16_t cols[6]= {0x07FF, 0x07FF, 0x07FF, 0xFD20, 0xFD20, 0xFD20};

    g_canvas.setTextDatum(ML_DATUM);
    for (int i = 0; i < 6; ++i) {
        const int y = 104 + i * 16;
        char num[16];
        if (i < 3) snprintf(num, sizeof(num), "%s%+4.1f", labels[i], vals[i]);
        else       snprintf(num, sizeof(num), "%s%+4.0f", labels[i], vals[i]);
        g_canvas.setTextColor(TFT_WHITE, bg);
        g_canvas.drawString(num, 10, y);

        const int bx = 56, by = y - 3, bw = W - 66, bh = 7;
        g_canvas.drawRect(bx, by, bw, bh, 0x2945);
        const int mid = bx + bw / 2;
        const int len = static_cast<int>(constrain(vals[i] / scales[i], -1.0f, 1.0f) * (bw / 2 - 2));
        if (len >= 0) g_canvas.fillRect(mid, by + 1, len, bh - 2, cols[i]);
        else          g_canvas.fillRect(mid + len, by + 1, -len, bh - 2, cols[i]);
    }

    g_canvas.setTextDatum(MC_DATUM);
    g_canvas.setTextColor(0x8410, bg);
    g_canvas.drawString("BtnA:Fire 2x:Boost", W / 2, 206);
    g_canvas.drawString("Hold:Cal  B:Mode", W / 2, 222);
}

void renderUi(uint32_t nowMs) {
    switch (g_state.mode) {
        case ControllerMode::FISH_FOOD: drawFishFoodUi(nowMs); break;
        case ControllerMode::CLOUD:     drawCloudUi(nowMs);    break;
        case ControllerMode::WAND:
        default:                        drawWandUi(nowMs);     break;
    }
    g_canvas.pushSprite(0, 0);
    g_state.uiDirty = false;
}

// ==============================================================================
// Arduino 生命周期入口
// ==============================================================================
void setup() {
    g_kbd.begin();
    USB.begin();
    Serial.begin(115200);
    Serial.setTxTimeoutMs(0); // 拔线或无监听时零阻塞写出，且允许超过 64B 的完整 JSON 正常分片发送

    auto cfg = M5.config();
    cfg.internal_imu = true;
    cfg.internal_spk = true;
    M5.begin(cfg);

    delay(350);

    M5.Display.setRotation(0);
    M5.Display.setBrightness(160); // 略降亮度兼顾无线续航与清晰度
    g_canvas.createSprite(M5.Display.width(), M5.Display.height());

    M5.Speaker.setVolume(110);
    g_state.imuReady = M5.Imu.isEnabled();

    // 初始化 I2C 总线互斥锁、64 帧环形采集队列以及高优先级 100Hz 采集任务（Core 1, Priority 2）
    g_i2cMutex = xSemaphoreCreateMutex();
    g_imuQueue = xQueueCreate(Config::CLOUD_QUEUE_DEPTH, sizeof(ImuQueueItem));
    if (g_state.imuReady && g_i2cMutex && g_imuQueue) {
        xTaskCreatePinnedToCore(imuSamplerTask, "imu_100hz", 4096, nullptr, 2, nullptr, 1);
    }

    // 读 NVS 里已保存的 Wi-Fi 凭据；如有则后台异步连接（绝不阻塞启动）
    loadWifiCredentials();
    if (!g_i2cMutex || xSemaphoreTake(g_i2cMutex, pdMS_TO_TICKS(15)) == pdTRUE) {
        g_wifi.batteryPct = static_cast<int8_t>(constrain(M5.Power.getBatteryLevel(), 0, 100));
        g_wifi.charging   = (M5.Power.isCharging() == m5::Power_Class::is_charging_t::is_charging);
        if (g_i2cMutex) xSemaphoreGive(g_i2cMutex);
    }
    if (g_wifi.configured) {
        beginWifiConnect(millis());
    }

    playFeedbackTone(920, 60);
    emitEvent("boot_hid", 1.0f, 0);
    emitWifiStatus();
    renderUi(millis());
}

void loop() {
    M5.update();
    const uint32_t nowMs = millis();

    pollIncomingCommands();
    pollBatteryAndWifi(nowMs);

    if (M5.BtnB.wasPressed()) {
        cycleNextMode();
    }

    if (g_state.mode == ControllerMode::FISH_FOOD && M5.BtnA.wasPressed()) {
        if (g_state.foodLeft <= 0) {
            g_state.foodLeft = Config::MAX_FOOD_PELLETS;
            playFeedbackTone(1320, 80);
            emitEvent("refill", 1.0f, g_state.foodLeft);
        } else {
            triggerFeed(0.8f, 3);
        }
    }

    if (g_state.mode == ControllerMode::CLOUD) {
        if (M5.BtnA.wasPressed()) {
            g_state.btnAHeld      = true;
            g_state.btnALongFired = false;
            g_state.btnAPressMs   = nowMs;
            if (!g_state.calibrating) {
                // 中心正面按钮按下零延迟发射；350ms 内连按两下额外发射双击恒定加速事件
                playFeedbackTone(1580, 18);
                emitEvent("btn_fire", 1.0f, 1);
                if (g_state.lastBtnATapMs != 0 && (nowMs - g_state.lastBtnATapMs <= Config::CLOUD_DOUBLE_TAP_MS)) {
                    g_state.lastBtnATapMs = 0;
                    playFeedbackTone(1180, 35);
                    emitEvent("btn_boost", 1.0f, 1);
                } else {
                    g_state.lastBtnATapMs = nowMs;
                }
            }
        }
        if (g_state.btnAHeld && M5.BtnA.isPressed() && !g_state.btnALongFired) {
            if (nowMs - g_state.btnAPressMs >= Config::CLOUD_LONG_PRESS_MS) {
                g_state.btnALongFired = true;
                g_state.lastBtnATapMs = 0;
                startCloudCalibration();
            }
        }
        if (g_state.btnAHeld && M5.BtnA.wasReleased()) {
            g_state.btnAHeld = false;
        }
        // 3D CLOUD 模式：直接按 40Hz 批量消费高优先级 100Hz 环形队列，与刷屏彻底解耦
        drainCloudImuQueue(nowMs);
    } else {
        if (nowMs - g_state.lastImuMs >= Config::IMU_INTERVAL_MS) {
            g_state.lastImuMs = nowMs;
            processImuAndGestures(nowMs);
        }
        if (nowMs - g_state.lastPoseMs >= Config::POSE_SEND_MS) {
            g_state.lastPoseMs = nowMs;
            emitPose();
        }
    }

    const uint32_t uiPeriod = (g_state.mode == ControllerMode::CLOUD)
                                  ? Config::CLOUD_UI_REFRESH_MS
                                  : Config::UI_REFRESH_MS;
    if (g_state.uiDirty || (nowMs - g_state.lastUiMs >= uiPeriod)) {
        g_state.lastUiMs = nowMs;
        renderUi(nowMs);
    }
}
