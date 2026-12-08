# Copyright (c) 2026 Niyredra All rights reserved.
#
# @date: 12/05/2026, 08:50 AM
# @author: Niyredra <Astroline_kamu@outlook.com>
#
# https://niyredra.com
#
# 在下Niyredra，全宇宙最凶狠的龙！
# 嗷～

"""
NyxCube-50 V2 模块化外壳、可拆独立俯仰云台与引脚级走线数字孪生脚本（Blender 5.1）

整体升级要点（对比 V1 固定摄像头一体机）：
1. 摄像头拆分为独立可俯仰锁死模块，支持两种摆放形态：
   - 独立立于桌面任意位置（宽底 U 型云台支架，重心稳不倾倒）
   - 通过背后竖向燕尾滑轨直接挂回主机前脸，单手提起主机摄像头也不会脱落
2. 俯仰锁死机构：
   - 摄像头小仓与 U 型双臂接触面内置 24 齿端面咬合齿（15° 一格，精准覆盖 -15°/0°/+15°/+30°/+45°）
   - 两侧穿 M2 螺丝 + 螺母 + 可打印星形手拧帽，调好角度拧紧即刚性卡死，防 solvePnP 标定漂移
   - 几何高度精确校验：云台转轴 Z=29.5mm，全 360° 最高扫掠高度 53.1mm < 棱镜可视窗底缘 54.5mm，绝不遮挡全息鱼
3. 通用 38×38mm 摄像头仓：
   - 4 颗合盖 M2 螺丝全部布置在 38×38mm PCB 外部四角，靠内腔限位槽 + 后盖压柱夹紧 PCB
   - 无论实测摄像头是 34mm 还是 28mm 孔距都能零修改一次装入
4. 全部 6 个可打印 STL 均已归零 Z=0、0 非流形边、0 支撑平放直打：
   - part1_lower_chassis.stl  主机底座（含前脸燕尾母槽 + 右侧 StickS3 磁吸停靠槽）
   - part2_top_bezel.stl      主机顶盖（50mm 棱镜承重卡槽 + 2.8 寸屏视窗）
   - part3_cam_gimbal_base.stl 独立 U 型云台支架（带背后燕尾公轨 + 24 齿内侧咬合盘）
   - part4_cam_pod_front.stl  摄像头前壳（120° 无暗角喇叭口 + 24 齿外侧咬合盘，面朝下打印）
   - part5_cam_pod_back.stl   摄像头后盖（4 根 PCB 压紧柱 + 散热窗 + USB 出线口）
   - part6_lock_knobs.stl     一对 2 颗 M2 梅花手拧锁紧旋钮帽
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

# ==============================================================================
# 1. 全参数化尺寸定义（单位全部为 mm，到货实测有偏差改此处重跑即可）
# ==============================================================================
OUT_DIR = os.path.dirname(os.path.abspath(__file__))
STL_DIR = os.path.join(OUT_DIR, "stl")
IMG_DIR = os.path.join(OUT_DIR, "renders")
os.makedirs(STL_DIR, exist_ok=True)
os.makedirs(IMG_DIR, exist_ok=True)

TOL = 0.35          # FDM PLA 标准装配公差（光固化 SLA 树脂可改 0.20）
TOL_SLIDE = 0.32    # 燕尾滑轨单边配合间隙（顺滑插拔且不晃动）

# --- 主机外壳尺寸 ---
W_OUT = 62.0
Y_FRONT = -40.0
Y_BACK = 62.5
D_OUT = Y_BACK - Y_FRONT   # 102.5 mm
WALL = 3.2
FLOOR_T = 3.2
CHAMFER = 2.5

Z_SPLIT = 46.5             # 底座顶面（预留 10cm 杜邦线自然弯折空间 + 保证摄像头不遮挡棱镜视窗）
Z_SCREEN_FLOOR = 43.3      # 2.8 寸屏 PCB 托台高度（3.2mm 沉槽包住 1.4mm PCB + 1.7mm 玻璃）
DECK_T = 3.0
PRISM_RIM_H = 5.0
Z_TOP = Z_SPLIT + DECK_T + PRISM_RIM_H  # 54.5 mm（棱镜玻璃可视底缘）

PRISM_SIZE = 50.0
PRISM_POCKET = PRISM_SIZE + 2 * TOL
PRISM_Y_CENTER = -2.0      # 对齐 2.8 寸屏有效显示区中心
VIEWPORT_W = 43.4
VIEWPORT_L = 49.4

SCR_PCB_W = 50.0 + 1.4     # 中景园 2.8 寸屏实测标准 50×86mm，四周留宽松装配余量
SCR_PCB_L = 86.0 + 1.8
SCR_Y_MIN = -33.0
SCR_Y_MAX = SCR_Y_MIN + SCR_PCB_L  # +54.8 mm

# --- 主机四角 M2 紧固螺丝 ---
SCREW_X = 25.4
SCREW_Y_F = -36.2
SCREW_Y_B = 58.2
M2_CLEAR_R = 1.25
M2_HEAD_R = 2.30
M2_NUT_R = 2.45

# --- 右侧 M5Stack StickS3 磁吸停靠槽 ---
STICK_H = 48.0
STICK_W = 24.0
STICK_T = 15.0
DOCK_Y_CENTER = 26.0
DOCK_Z_BOTTOM = 3.5
DOCK_POD_W = 8.0

# --- 主机前脸嵌入式内陷燕尾快拆槽（零外凸！推进上窗 -> 下落 15mm 咬死，单手拎起不脱落） ---
DOVE_NECK_W = 14.0         # 燕尾窄颈宽
DOVE_TAIL_W = 20.6         # 燕尾宽尾宽（约 38° 锁紧斜角）
DOVE_DEPTH = 4.2           # 燕尾公轨向主机内部嵌入深度
DOVE_Z_LEDGE = 4.0         # 母槽底部限位台阶（托底防拎起脱落）
DOVE_Z_LOCK_TOP = 18.8     # 下半部燕尾锁紧段顶高（上半部 18.8~34.0 为放入窗 + 45° 无支撑斜顶）
DOVE_Z_WIN_TOP = 34.0      # 放入窗直壁顶高（45° 斜顶收口至 38.8 < 屏幕托台 43.3）
DOVE_RECESS_DEPTH = 4.8    # 主机内部燕尾槽深（Y = -40.0 向内挖至 -35.2，零外凸！）

# --- 独立摄像头小仓与 U 型云台参数 ---
CAM_PCB = 38.0
CAM_POCKET = CAM_PCB + 0.8        # 38.8 × 38.8 mm 通用内腔（兼容 34mm / 28mm 任意孔距）
POD_W = 50.0                      # 左右总宽（50mm，四角合盖螺母完全包进侧壁不穿入 PCB 腔；整体云台宽 59.9mm < 主机 62mm 更协调）
POD_H = 43.6                      # 上下总高（紧凑设计，旋转最大扫掠半径仅 24.1mm）
POD_FRONT_D = 17.0                # 前壳深度（略收薄 0.5mm，更贴近主机前脸）
POD_BACK_T = 2.8                  # 后盖板厚（合体总深 19.8mm）
POD_PIVOT_LOCAL_Y = 9.5           # 转轴距前脸 9.5mm，距后盖外缘 10.3mm
POD_SCREW_X = 22.1                # 4 颗合盖 M2 螺丝 X（22.1 - 2.45 = 19.65 > 19.4，彻底包在实体壁内）
POD_SCREW_Z = 16.5                # 4 颗合盖 M2 螺丝 Z（避开中心 Ø14.4mm 锁紧齿盘）
CAM_LENS_DIA = 22.0               # M12 120° 广角镜头内孔径（前端再扩口至 Ø26mm 零暗角）

ROSETTE_R_IN = 3.0                # 端面咬合齿内径
ROSETTE_R_OUT = 7.2               # 端面咬合齿外径（Ø14.4mm，完整落入 17mm 前壳侧壁内）
ROSETTE_TEETH = 24                # 24 齿 = 15° 一格（精准卡住 -15°/0°/+15°/+30°/+45°）
ROSETTE_TOOTH_H = 0.75            # 齿高（FDM 0.4mm 喷嘴免支撑清晰成型）
ROSETTE_BASE_H = 0.35

GIMBAL_BASE_T = 3.6               # 云台底座厚
GIMBAL_ARM_T = 3.8                # U 型支臂壁厚
GIMBAL_GAP_HALF = POD_W / 2.0 + 1.15  # 26.15 mm（留出双侧齿盘咬合间隙）
GIMBAL_OUT_HALF = GIMBAL_GAP_HALF + GIMBAL_ARM_T  # 29.95 mm（总宽 59.9mm，稳重不晃）
GIMBAL_PIVOT_Z = 29.5             # 俯仰转轴中心高度（全角度下不碰底板、上不挡棱镜！）
GIMBAL_Y_BACK = Y_FRONT - 0.3     # -40.3 mm（紧贴平齐的主机前脸，燕尾公轨向内嵌入主机！）
GIMBAL_PIVOT_Y = Y_FRONT - 23.5   # -63.5 mm（紧贴主机且 +45° 极端仰角仍留 0.8mm 净空，整体比外凸版缩短 12.5mm！）
GIMBAL_Y_FRONT = GIMBAL_PIVOT_Y - 13.0  # -76.5 mm（总长仅 139mm，单放桌面重心依然稳固）
GIMBAL_DEMO_TILT_DEG = 25.0       # 主展示图默认抬头 25°（对准坐姿双手与人脸）


# ==============================================================================
# 2. 场景管理与高精度几何构建工具
# ==============================================================================
COLLECTIONS = {}


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 0.001  # 1 BU = 1 mm
    for cname in ("01_Printable_STL", "02_Hardware_Devices", "03_Wiring_Cables", "04_Studio"):
        col = bpy.data.collections.new(cname)
        scene.collection.children.link(col)
        COLLECTIONS[cname] = col
    return scene


def link_to(obj, col_name):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    COLLECTIONS[col_name].objects.link(obj)
    return obj


def set_single_material(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if hasattr(obj.data, "polygons"):
        for p in obj.data.polygons:
            p.material_index = 0


def make_box(name, x0, x1, y0, y1, z0, z1, col="01_Printable_STL", mat=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    COLLECTIONS[col].objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = (x1 - x0), (y1 - y0), (z1 - z0)
    cx, cy, cz = 0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (z0 + z1)
    mat_t = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.transform(bm, matrix=mat_t, verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    if mat is not None:
        set_single_material(obj, mat)
    return obj


def make_chamfered_box(name, x0, x1, y0, y1, z0, z1, ch_xy=2.5, ch_top=0.0, ch_bot=0.0, col="01_Printable_STL", mat=None):
    obj = make_box(name, x0, x1, y0, y1, z0, z1, col=col)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.edges.ensure_lookup_table()
    if ch_xy > 0:
        v_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.1]
        bmesh.ops.bevel(bm, geom=v_edges, offset=ch_xy, segments=1, affect='EDGES', clamp_overlap=True)
    if ch_top > 0:
        bm.edges.ensure_lookup_table()
        t_edges = [e for e in bm.edges if abs(e.verts[0].co.z - z1) < 1e-3 and abs(e.verts[1].co.z - z1) < 1e-3]
        bmesh.ops.bevel(bm, geom=t_edges, offset=ch_top, segments=1, affect='EDGES', clamp_overlap=True)
    if ch_bot > 0:
        bm.edges.ensure_lookup_table()
        b_edges = [e for e in bm.edges if abs(e.verts[0].co.z - z0) < 1e-3 and abs(e.verts[1].co.z - z0) < 1e-3]
        bmesh.ops.bevel(bm, geom=b_edges, offset=ch_bot, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    if mat is not None:
        set_single_material(obj, mat)
    return obj


def make_cylinder(name, center, radius, depth, axis='Z', segments=40, col="01_Printable_STL", mat=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    COLLECTIONS[col].objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments,
        radius1=radius, radius2=radius, depth=depth
    )
    if axis == 'X':
        rot = Matrix.Rotation(math.radians(90), 4, 'Y')
    elif axis == 'Y':
        rot = Matrix.Rotation(math.radians(90), 4, 'X')
    else:
        rot = Matrix.Identity(4)
    mat_t = Matrix.Translation(center) @ rot
    bmesh.ops.transform(bm, matrix=mat_t, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    if mat is not None:
        set_single_material(obj, mat)
    return obj


def make_cone_frustum(name, center, r_front, r_back, depth, axis='Y', segments=48, col="01_Printable_STL", mat=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    COLLECTIONS[col].objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments,
        radius1=r_front, radius2=r_back, depth=depth
    )
    if axis == 'Y':
        rot = Matrix.Rotation(math.radians(-90), 4, 'X')
    elif axis == 'X':
        rot = Matrix.Rotation(math.radians(90), 4, 'Y')
    else:
        rot = Matrix.Identity(4)
    mat_t = Matrix.Translation(center) @ rot
    bmesh.ops.transform(bm, matrix=mat_t, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    if mat is not None:
        set_single_material(obj, mat)
    return obj


def make_prism_ramp(name, x0, x1, y0, y1, z0, z1, slope_side='X-', col="01_Printable_STL"):
    obj = make_box(name, x0, x1, y0, y1, z0, z1, col=col)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    mid_x = 0.5 * (x0 + x1)
    mid_z = 0.5 * (z0 + z1)
    for v in bm.verts:
        if slope_side == 'X+' and v.co.z < mid_z and v.co.x < mid_x:
            v.co.x = x1
        elif slope_side == 'X-' and v.co.z < mid_z and v.co.x > mid_x:
            v.co.x = x0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def make_stepped_cavity(name, iw, iw_top, y0, y1, z0, z_ramp0, z_ramp1, z1):
    """一次成型带 45° 自支撑屏幕托台的主内腔切割体（避免共面布尔裂边）"""
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    COLLECTIONS["01_Printable_STL"].objects.link(obj)
    bm = bmesh.new()
    profile = [
        (-iw, z0), (iw, z0), (iw, z_ramp0), (iw_top, z_ramp1),
        (iw_top, z1), (-iw_top, z1), (-iw_top, z_ramp1), (-iw, z_ramp0),
    ]
    front_verts = [bm.verts.new((x, y0, z)) for (x, z) in profile]
    back_verts = [bm.verts.new((x, y1, z)) for (x, z) in profile]
    n = len(profile)
    bm.faces.new(front_verts)
    bm.faces.new(list(reversed(back_verts)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front_verts[i], back_verts[i], back_verts[j], front_verts[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    return obj


def make_dovetail_prism(name, y_neck, y_tail, w_neck, w_tail, z0, z1, bevel_bot_h=0.0, col="01_Printable_STL"):
    """
    生成沿 Z 轴竖直拉伸的闭合燕尾棱柱（0 悬垂、0 非流形边）。
    当 bevel_bot_h > 0 时，底部从 y_neck 到 y_tail 做 45° 自支撑斜面，方便燕尾公轨免支撑直打。
    """
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    COLLECTIONS[col].objects.link(obj)
    bm = bmesh.new()

    hn = w_neck / 2.0
    ht = w_tail / 2.0
    if bevel_bot_h <= 0.0:
        b0 = bm.verts.new((-hn, y_neck, z0))
        b1 = bm.verts.new((+hn, y_neck, z0))
        b2 = bm.verts.new((+ht, y_tail, z0))
        b3 = bm.verts.new((-ht, y_tail, z0))
        t0 = bm.verts.new((-hn, y_neck, z1))
        t1 = bm.verts.new((+hn, y_neck, z1))
        t2 = bm.verts.new((+ht, y_tail, z1))
        t3 = bm.verts.new((-ht, y_tail, z1))
        bm.faces.new((b0, b3, b2, b1))
        bm.faces.new((t0, t1, t2, t3))
        bm.faces.new((b0, b1, t1, t0))
        bm.faces.new((b1, b2, t2, t1))
        bm.faces.new((b2, b3, t3, t2))
        bm.faces.new((b3, b0, t0, t3))
    else:
        # 底部斜面过渡段（从 z0 - bevel_bot_h 的窄边斜升至 z0 的完整燕尾截面），全三角化保严格共面
        zb = z0 - bevel_bot_h
        b0 = bm.verts.new((-hn, y_neck, zb))
        b1 = bm.verts.new((+hn, y_neck, zb))
        m0 = bm.verts.new((-hn, y_neck, z0))
        m1 = bm.verts.new((+hn, y_neck, z0))
        m2 = bm.verts.new((+ht, y_tail, z0))
        m3 = bm.verts.new((-ht, y_tail, z0))
        t0 = bm.verts.new((-hn, y_neck, z1))
        t1 = bm.verts.new((+hn, y_neck, z1))
        t2 = bm.verts.new((+ht, y_tail, z1))
        t3 = bm.verts.new((-ht, y_tail, z1))
        # 下方 45° 斜底面
        bm.faces.new((b0, m3, m2))
        bm.faces.new((b0, m2, b1))
        bm.faces.new((b0, m0, m3))
        bm.faces.new((b1, m2, m1))
        bm.faces.new((b0, b1, m1, m0))
        # 主体竖直燕尾段
        bm.faces.new((m0, m1, t1, t0))
        bm.faces.new((m1, m2, t2, t1))
        bm.faces.new((m2, m3, t3, t2))
        bm.faces.new((m3, m0, t0, t3))
        bm.faces.new((t0, t1, t2, t3))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    return obj


def make_inward_entry_window(name, half_w, y_front, y_back, z_bot, z_top, col="01_Printable_STL"):
    """
    生成嵌入式内陷燕尾槽的上部放入窗切割体（顶部自带 45° 自支撑斜顶，绝对 0 悬垂、0 非流形边）
    """
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    COLLECTIONS[col].objects.link(obj)
    bm = bmesh.new()
    depth = y_back - y_front
    z_roof_front = z_top + depth  # 严格 45° 向上收口
    profile = [
        (y_front - 1.0, z_bot),
        (y_back,        z_bot),
        (y_back,        z_top),
        (y_front,       z_roof_front),
        (y_front - 1.0, z_roof_front),
    ]
    left_v = [bm.verts.new((-half_w, y, z)) for (y, z) in profile]
    right_v = [bm.verts.new((+half_w, y, z)) for (y, z) in profile]
    n = len(profile)
    bm.faces.new(list(reversed(left_v)))
    bm.faces.new(right_v)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((left_v[i], right_v[i], right_v[j], left_v[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    return obj


def make_hirth_rosette_x(name, x_embed, cy, cz, r_in, r_out, base_h, tooth_h, num_teeth, facing=+1, phase=0, col="01_Printable_STL"):
    """
    生成沿 X 轴朝向（facing=+1 朝 +X，-1 朝 -X）的闭合水密端面咬合齿盘（Hirth Rosette）。
    相邻两片齿盘将 phase 设为 0 与 1 即可每转 360°/num_teeth 精准峰谷咬合锁死。
    """
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    COLLECTIONS[col].objects.link(obj)
    bm = bmesh.new()

    n_seg = num_teeth * 2
    bi, bo, fi, fo = [], [], [], []
    for k in range(n_seg):
        ang = 2.0 * math.pi * k / n_seg
        ca, sa = math.cos(ang), math.sin(ang)
        is_peak = ((k + phase) % 2 == 1)
        x_front = x_embed + facing * (base_h + (tooth_h if is_peak else 0.0))
        bi.append(bm.verts.new((x_embed, cy + r_in * ca, cz + r_in * sa)))
        bo.append(bm.verts.new((x_embed, cy + r_out * ca, cz + r_out * sa)))
        fi.append(bm.verts.new((x_front, cy + r_in * ca, cz + r_in * sa)))
        fo.append(bm.verts.new((x_front, cy + r_out * ca, cz + r_out * sa)))

    for k in range(n_seg):
        kn = (k + 1) % n_seg
        # 背面平整环面
        bm.faces.new((bi[k], bo[k], bo[kn], bi[kn]))
        # 正面锯齿环面（严格三角化避免非共面面片导致布尔异常）
        bm.faces.new((fi[k], fi[kn], fo[kn]))
        bm.faces.new((fi[k], fo[kn], fo[k]))
        # 外圆柱面与内圆柱面
        bm.faces.new((bo[k], fo[k], fo[kn]))
        bm.faces.new((bo[k], fo[kn], bo[kn]))
        bm.faces.new((bi[k], bi[kn], fi[kn]))
        bm.faces.new((bi[k], fi[kn], fi[k]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    return obj


def make_cable_curve(name, points, radius, mat, col="03_Wiring_Cables", res=16):
    cdata = bpy.data.curves.new(name + "_curve", type='CURVE')
    cdata.dimensions = '3D'
    cdata.bevel_depth = radius
    cdata.bevel_resolution = 6
    cdata.resolution_u = res
    cdata.use_fill_caps = True
    spline = cdata.splines.new('NURBS')
    spline.points.add(len(points) - 1)
    for i, (x, y, z) in enumerate(points):
        spline.points[i].co = (x, y, z, 1.0)
    spline.use_endpoint_u = True
    spline.order_u = min(4, len(points))
    obj = bpy.data.objects.new(name, cdata)
    COLLECTIONS[col].objects.link(obj)
    cdata.materials.append(mat)
    return obj


def apply_bool(target, cutter, operation='DIFFERENCE', delete_cutter=True):
    mod = target.modifiers.new(name="Bool", type='BOOLEAN')
    mod.operation = operation
    mod.solver = 'EXACT'
    mod.object = cutter
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if delete_cutter:
        mesh = cutter.data
        bpy.data.objects.remove(cutter, do_unlink=True)
        bpy.data.meshes.remove(mesh, do_unlink=True)


def check_mesh_health(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    non_man = sum(1 for e in bm.edges if not e.is_manifold)
    bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs, ys, zs = [p.x for p in bb], [p.y for p in bb], [p.z for p in bb]
    vol = bm.calc_volume()
    bm.free()
    print(
        f"[CHECK] {obj.name}: size = {max(xs)-min(xs):.2f} x {max(ys)-min(ys):.2f} x {max(zs)-min(zs):.2f} mm "
        f"| Z=[{min(zs):.2f}, {max(zs):.2f}] | non_manifold_edges={non_man} | vol={vol/1000.0:.2f} cm^3"
    )
    return non_man


def export_stl(obj, filepath):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.wm.stl_export(
        filepath=filepath,
        export_selected_objects=True,
        global_scale=1.0,
        apply_modifiers=True,
        ascii_format=False,
    )
    print(f"[EXPORT] Wrote {filepath} ({os.path.getsize(filepath)} bytes)")


def transform_mesh_in_place(obj, mat):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()


# ==============================================================================
# 3. 全部 6 个可打印零支撑零件建模
# ==============================================================================
def build_part1_lower_chassis():
    """
    主机底座（V2 精简前脸）：
    - 移除原固定摄像头孔位，前脸改为「竖向燕尾母槽」快拆座
    - 保留右侧 StickS3 磁吸停靠槽、45° 自支撑 2.8 寸屏托台、ESP32-S3 导轨与背部走线散热窗
    """
    hw = W_OUT / 2.0
    body = make_chamfered_box(
        "part1_lower_chassis", -hw, hw, Y_FRONT, Y_BACK, 0.0, Z_SPLIT,
        ch_xy=CHAMFER, ch_top=0.0, ch_bot=1.2
    )

    # 右侧 M5Stack StickS3 磁吸停靠舱 + 45° 自支撑底部斜撑
    dock_y0 = DOCK_Y_CENTER - (STICK_W / 2.0 + 3.0)
    dock_y1 = DOCK_Y_CENTER + (STICK_W / 2.0 + 3.0)
    dock_pod = make_chamfered_box(
        "dock_pod", hw - 2.0, hw + DOCK_POD_W, dock_y0, dock_y1, DOCK_Z_BOTTOM, Z_SPLIT + 1.0,
        ch_xy=2.0, ch_top=0.0, ch_bot=0.0
    )
    dock_support = make_prism_ramp(
        "dock_support", hw - 2.0, hw + DOCK_POD_W, dock_y0 + 2.0, dock_y1 - 2.0,
        1.2, DOCK_Z_BOTTOM + 1.0, slope_side='X-'
    )
    apply_bool(body, dock_pod, 'UNION')
    apply_bool(body, dock_support, 'UNION')

    stick_slot_w = STICK_W + 0.8
    apply_bool(body, make_box(
        "stick_slot", hw + 1.5, hw + DOCK_POD_W + 2.0,
        DOCK_Y_CENTER - stick_slot_w / 2.0, DOCK_Y_CENTER + stick_slot_w / 2.0,
        DOCK_Z_BOTTOM + 3.0, Z_SPLIT + 2.0
    ), 'DIFFERENCE')
    apply_bool(body, make_box(
        "stick_usb_notch", hw + 2.5, hw + DOCK_POD_W + 2.0,
        DOCK_Y_CENTER - 6.5, DOCK_Y_CENTER + 6.5,
        DOCK_Z_BOTTOM - 0.5, DOCK_Z_BOTTOM + 3.8
    ), 'DIFFERENCE')

    # 主内腔（含 45° 自支撑屏幕托台）+ 2.8 寸屏沉槽 + 右壁内部磁吸铁片槽
    iw = hw - WALL
    iy0 = Y_FRONT + WALL
    iy1 = Y_BACK - WALL
    apply_bool(body, make_stepped_cavity(
        "cavity_stepped", iw=iw, iw_top=24.2, y0=iy0, y1=iy1,
        z0=FLOOR_T, z_ramp0=Z_SCREEN_FLOOR - 3.6, z_ramp1=Z_SCREEN_FLOOR, z1=Z_SPLIT + 2.0
    ), 'DIFFERENCE')
    apply_bool(body, make_box(
        "scr_pocket", -SCR_PCB_W / 2.0, SCR_PCB_W / 2.0, SCR_Y_MIN, SCR_Y_MAX,
        Z_SCREEN_FLOOR, Z_SPLIT + 2.0
    ), 'DIFFERENCE')
    apply_bool(body, make_box(
        "mag_pocket", iw - 1.0, hw + 0.2,
        DOCK_Y_CENTER - 10.0, DOCK_Y_CENTER + 10.0, 13.0, 35.0
    ), 'DIFFERENCE')

    # --- 前脸嵌入式内陷燕尾快拆槽（零外凸！完全藏在主板前方空腔内，不占任何外部桌面空间） ---
    # 1) 在主机前壁内侧加厚实体背板（Y = -39.4 .. -31.8，距 ESP32-S3 挡板仍有 13mm 富余，顶高 40.5 < 屏幕托台 43.3）
    dove_back_wall_y = Y_FRONT + DOVE_RECESS_DEPTH + 3.4  # -31.8 mm
    apply_bool(body, make_box(
        "inward_dove_backing", -16.0, 16.0, Y_FRONT + 0.6, dove_back_wall_y, FLOOR_T - 0.5, 40.5
    ), 'UNION')

    # 2) 切出下半部内陷燕尾锁紧母槽（Z = 4.0 .. 19.3，底部 4.0mm 实体托底防拎起脱落）
    dove_cut_main = make_dovetail_prism(
        "inward_dove_cut",
        y_neck=Y_FRONT - 0.6,
        y_tail=Y_FRONT + DOVE_RECESS_DEPTH,
        w_neck=DOVE_NECK_W + 2 * TOL_SLIDE - 0.8,
        w_tail=DOVE_TAIL_W + 2 * TOL_SLIDE,
        z0=DOVE_Z_LEDGE,
        z1=DOVE_Z_LOCK_TOP + 0.5
    )
    dove_cut_mouth = make_box(
        "inward_dove_mouth",
        -(DOVE_NECK_W / 2.0 + TOL_SLIDE), (DOVE_NECK_W / 2.0 + TOL_SLIDE),
        Y_FRONT - 1.5, Y_FRONT + 0.8,
        DOVE_Z_LEDGE, DOVE_Z_LOCK_TOP + 0.5
    )
    apply_bool(body, dove_cut_main, 'DIFFERENCE')
    apply_bool(body, dove_cut_mouth, 'DIFFERENCE')

    # 3) 切出上半部直推放入窗（Z = 18.8 .. 34.0，顶部自带 45° 自支撑斜顶收口至 38.8，0 悬垂免支撑！）
    apply_bool(body, make_inward_entry_window(
        "inward_dove_entry_win",
        half_w=DOVE_TAIL_W / 2.0 + 0.55,
        y_front=Y_FRONT,
        y_back=Y_FRONT + DOVE_RECESS_DEPTH + 0.08,
        z_bot=DOVE_Z_LOCK_TOP,
        z_top=DOVE_Z_WIN_TOP
    ), 'DIFFERENCE')

    # ESP32-S3 底板导轨与抬高散热筋（不再被前置摄像头挤压，空间更宽裕）
    for sx in (-15.0, 15.0):
        apply_bool(body, make_box(
            f"esp_rail_{sx}", sx - 1.2, sx + 1.2, -16.0, 44.5, FLOOR_T - 0.2, FLOOR_T + 5.5
        ), 'UNION')
    for sy in (-12.0, 14.0, 41.0):
        apply_bool(body, make_box(
            f"esp_rib_{sy}", -13.5, 13.5, sy - 1.5, sy + 1.5, FLOOR_T - 0.2, FLOOR_T + 2.0
        ), 'UNION')
    apply_bool(body, make_box(
        "esp_front_stop", -14.0, 14.0, -18.5, -16.5, FLOOR_T - 0.2, FLOOR_T + 6.0
    ), 'UNION')

    # 侧面散热凹槽与前脸两侧极简装饰细槽（避开居中内陷滑轨）
    for z_slot in (15.0, 19.5, 24.0, 28.5, 33.0):
        apply_bool(body, make_box(
            f"groove_l_{z_slot}", -hw - 0.5, -hw + 0.9, -18.0, 36.0, z_slot - 0.8, z_slot + 0.8
        ), 'DIFFERENCE')
    for fx0, fx1 in ((-24.5, -15.5), (15.5, 24.5)):
        for z_front in (14.0, 20.0, 26.0, 32.0):
            apply_bool(body, make_box(
                f"front_groove_{fx0}_{z_front}", fx0, fx1, Y_FRONT - 0.5, Y_FRONT + 0.7, z_front - 0.65, z_front + 0.65
            ), 'DIFFERENCE')

    # 背部 Type-C 出线口与竖向散热格栅
    apply_bool(body, make_box(
        "rear_exit", -16.0, 16.0, iy1 - 1.0, Y_BACK + 1.0, FLOOR_T + 1.0, 18.5
    ), 'DIFFERENCE')
    for vx in (-14.0, -7.0, 0.0, 7.0, 14.0):
        apply_bool(body, make_box(
            f"rear_vent_{vx}", vx - 1.4, vx + 1.4, iy1 - 1.0, Y_BACK + 1.0, 23.5, 36.5
        ), 'DIFFERENCE')

    # 四角 M2 螺柱 + 顶面齐平修剪 + 侧插式 M2 六角螺母槽
    corners = [
        (-SCREW_X, SCREW_Y_F, +1), (SCREW_X, SCREW_Y_F, -1),
        (-SCREW_X, SCREW_Y_B, +1), (SCREW_X, SCREW_Y_B, -1),
    ]
    for i, (cx, cy, _) in enumerate(corners):
        apply_bool(body, make_box(
            f"pillar_{i}", cx - 2.8, cx + 2.8, cy - 2.8, cy + 2.8, FLOOR_T - 1.0, Z_SPLIT + 1.0
        ), 'UNION')
    apply_bool(body, make_box(
        "top_skim", -hw - 15.0, hw + 15.0, Y_FRONT - 12.0, Y_BACK + 10.0, Z_SPLIT, Z_SPLIT + 5.0
    ), 'DIFFERENCE')
    for i, (cx, cy, inward_x) in enumerate(corners):
        apply_bool(body, make_cylinder(
            f"sbore_{i}", (cx, cy, Z_SPLIT - 5.0), radius=M2_CLEAR_R, depth=13.0, axis='Z', segments=24
        ), 'DIFFERENCE')
        apply_bool(body, make_cylinder(
            f"nut_{i}", (cx, cy, Z_SPLIT - 5.0), radius=M2_NUT_R, depth=2.4, axis='Z', segments=6
        ), 'DIFFERENCE')
        slot_x0 = cx if inward_x > 0 else cx - 5.5
        slot_x1 = cx + 5.5 if inward_x > 0 else cx
        apply_bool(body, make_box(
            f"nut_slot_{i}", slot_x0, slot_x1, cy - 2.15, cy + 2.15, Z_SPLIT - 6.2, Z_SPLIT - 3.8
        ), 'DIFFERENCE')

    # 底部 4 个硅胶防滑脚垫浅槽
    for fx in (-21.0, 21.0):
        for fy in (-31.0, 50.0):
            apply_bool(body, make_cylinder(
                f"foot_{fx}_{fy}", (fx, fy, 0.3), radius=4.2, depth=1.2, axis='Z', segments=24
            ), 'DIFFERENCE')

    return body


def build_part2_top_bezel():
    """主机顶盖：压紧 2.8 寸屏并形成 50mm 棱镜防滑承重框"""
    hw = W_OUT / 2.0
    bezel = make_chamfered_box(
        "part2_top_bezel", -hw, hw, Y_FRONT, Y_BACK, Z_SPLIT, Z_TOP,
        ch_xy=CHAMFER, ch_top=1.6, ch_bot=0.0
    )
    apply_bool(bezel, make_box(
        "rear_step_cut", -hw - 1.0, hw + 1.0, PRISM_Y_CENTER + PRISM_POCKET / 2.0 + 3.4, Y_BACK + 1.0,
        Z_SPLIT + DECK_T + 1.4, Z_TOP + 2.0
    ), 'DIFFERENCE')
    apply_bool(bezel, make_box(
        "front_step_cut", -hw - 1.0, hw + 1.0, Y_FRONT - 1.0, PRISM_Y_CENTER - PRISM_POCKET / 2.0 - 3.4,
        Z_SPLIT + DECK_T + 1.4, Z_TOP + 2.0
    ), 'DIFFERENCE')

    py0, py1 = PRISM_Y_CENTER - PRISM_POCKET / 2.0, PRISM_Y_CENTER + PRISM_POCKET / 2.0
    px0, px1 = -PRISM_POCKET / 2.0, PRISM_POCKET / 2.0
    apply_bool(bezel, make_box("prism_cut", px0, px1, py0, py1, Z_SPLIT + DECK_T, Z_TOP + 2.0), 'DIFFERENCE')
    for cx in (px0, px1):
        for cy in (py0, py1):
            apply_bool(bezel, make_cylinder(
                f"corner_relief_{cx}_{cy}", (cx, cy, Z_SPLIT + DECK_T + PRISM_RIM_H / 2.0 + 0.5),
                radius=1.5, depth=PRISM_RIM_H + 2.0, axis='Z', segments=20
            ), 'DIFFERENCE')
    apply_bool(bezel, make_box(
        "viewport", -VIEWPORT_W / 2.0, VIEWPORT_W / 2.0,
        PRISM_Y_CENTER - VIEWPORT_L / 2.0, PRISM_Y_CENTER + VIEWPORT_L / 2.0,
        Z_SPLIT - 1.0, Z_SPLIT + DECK_T + 1.0
    ), 'DIFFERENCE')
    apply_bool(bezel, make_box(
        "deck_accent", -18.0, 18.0, 34.0, 46.0, Z_SPLIT + DECK_T + 0.9, Z_SPLIT + DECK_T + 2.0
    ), 'DIFFERENCE')

    for i, (cx, cy) in enumerate([
        (-SCREW_X, SCREW_Y_F), (SCREW_X, SCREW_Y_F), (-SCREW_X, SCREW_Y_B), (SCREW_X, SCREW_Y_B)
    ]):
        apply_bool(bezel, make_cylinder(f"top_shole_{i}", (cx, cy, Z_SPLIT + 4.0), radius=M2_CLEAR_R, depth=12.0, axis='Z', segments=24), 'DIFFERENCE')
        apply_bool(bezel, make_cylinder(f"top_scbore_{i}", (cx, cy, Z_SPLIT + DECK_T + 1.0), radius=M2_HEAD_R, depth=4.0, axis='Z', segments=24), 'DIFFERENCE')

    return bezel


def build_part3_cam_gimbal_base():
    """
    独立可立 U 型俯仰云台支架：
    - 宽底平板重心稳，单放桌面任意位置不倾倒
    - 背后一体成型竖向燕尾公轨（带 45° 自支撑底斜坡），可滑入主机前脸快拆挂合
    - 左右支臂内侧带 24 齿端面咬合齿盘（phase=1），与摄像头仓咬合后拧紧 M2 即刚性锁死
    """
    base = make_chamfered_box(
        "part3_cam_gimbal_base",
        -GIMBAL_OUT_HALF, GIMBAL_OUT_HALF,
        GIMBAL_Y_FRONT, GIMBAL_Y_BACK,
        0.0, GIMBAL_BASE_T,
        ch_xy=2.5, ch_top=0.8, ch_bot=0.6
    )

    # 后端薄型燕尾挂架背脊（紧贴主机平齐前脸，厚度仅 3.2mm 不占多余空间）
    rear_spine = make_chamfered_box(
        "gimbal_rear_spine",
        -10.0, 10.0,
        GIMBAL_Y_BACK - 3.2, GIMBAL_Y_BACK,
        0.0, DOVE_Z_LOCK_TOP - 0.2,
        ch_xy=1.2, ch_top=0.6, ch_bot=0.0
    )
    apply_bool(base, rear_spine, 'UNION')

    # 竖向燕尾公轨（从背脊向主机内部嵌入 DOVE_DEPTH，高度 13.9mm 经上窗直推后向下 15mm 挂死，底带 45° 自支撑斜坡）
    male_dove = make_dovetail_prism(
        "gimbal_male_dove",
        y_neck=GIMBAL_Y_BACK - 0.5,
        y_tail=GIMBAL_Y_BACK + DOVE_DEPTH,
        w_neck=DOVE_NECK_W,
        w_tail=DOVE_TAIL_W,
        z0=DOVE_Z_LEDGE + 0.3,
        z1=DOVE_Z_LOCK_TOP - 0.6,
        bevel_bot_h=DOVE_Z_LEDGE + 0.3
    )
    apply_bool(base, male_dove, 'UNION')

    # 左右 U 型支臂（直立部分 + 顶部圆头，外径 8.6mm 与 Ø14.4mm 锁紧齿盘比例更紧凑利索）
    arm_y0 = GIMBAL_PIVOT_Y - 8.6
    arm_y1 = GIMBAL_PIVOT_Y + 8.6
    for side, sgn in (("L", -1), ("R", +1)):
        x0 = sgn * GIMBAL_GAP_HALF if sgn > 0 else sgn * GIMBAL_OUT_HALF
        x1 = sgn * GIMBAL_OUT_HALF if sgn > 0 else sgn * GIMBAL_GAP_HALF
        arm_rect = make_box(
            f"gimbal_arm_{side}", x0, x1, arm_y0, arm_y1, GIMBAL_BASE_T - 0.8, GIMBAL_PIVOT_Z
        )
        arm_top = make_cylinder(
            f"gimbal_arm_top_{side}",
            (0.5 * (x0 + x1), GIMBAL_PIVOT_Y, GIMBAL_PIVOT_Z),
            radius=8.6, depth=GIMBAL_ARM_T, axis='X', segments=40
        )
        apply_bool(base, arm_rect, 'UNION')
        apply_bool(base, arm_top, 'UNION')

        # 支臂内侧 24 齿咬合齿盘（朝向中心，phase=1 与摄像头仓 phase=0 严密峰谷咬合）
        x_embed = sgn * (GIMBAL_GAP_HALF + 0.5)
        rosette = make_hirth_rosette_x(
            f"gimbal_rosette_{side}",
            x_embed=x_embed,
            cy=GIMBAL_PIVOT_Y,
            cz=GIMBAL_PIVOT_Z,
            r_in=ROSETTE_R_IN,
            r_out=ROSETTE_R_OUT,
            base_h=0.5 + ROSETTE_BASE_H,
            tooth_h=ROSETTE_TOOTH_H,
            num_teeth=ROSETTE_TEETH,
            facing=-sgn,
            phase=1
        )
        apply_bool(base, rosette, 'UNION')

        # M2 转轴通孔 + 外侧微沉头平垫圈位
        apply_bool(base, make_cylinder(
            f"gimbal_pivot_hole_{side}",
            (sgn * (GIMBAL_GAP_HALF + GIMBAL_ARM_T * 0.5), GIMBAL_PIVOT_Y, GIMBAL_PIVOT_Z),
            radius=M2_CLEAR_R, depth=GIMBAL_ARM_T + 5.0, axis='X', segments=28
        ), 'DIFFERENCE')
        apply_bool(base, make_cylinder(
            f"gimbal_outer_seat_{side}",
            (sgn * (GIMBAL_OUT_HALF - 0.3), GIMBAL_PIVOT_Y, GIMBAL_PIVOT_Z),
            radius=3.2, depth=1.2, axis='X', segments=28
        ), 'DIFFERENCE')

    # 底座减重防滑脚垫浅槽 + 前端居中走线导向凹槽
    for fx in (-20.0, 20.0):
        for fy in (GIMBAL_Y_FRONT + 7.5, GIMBAL_Y_BACK - 7.5):
            apply_bool(base, make_cylinder(
                f"gimbal_foot_{fx}_{fy}", (fx, fy, 0.3), radius=3.8, depth=1.2, axis='Z', segments=24
            ), 'DIFFERENCE')

    return base


def build_part4_cam_pod_front_local():
    """
    摄像头前壳（在局部坐标系下构建，转轴中心为原点 (0, 0, 0)，镜头朝向 -Y）：
    - 局部坐标：X ∈ [-24, +24]，Y ∈ [-9.0, +8.5]（总深 17.5mm），Z ∈ [-21.8, +21.8]
    - 内腔 38.8 × 38.8 mm，四周留 1.5mm 边沿托台托住 38×38mm PCB（100% 兼容 34mm/28mm 孔距）
    - 左右外侧自带 24 齿咬合齿盘（phase=0），内侧自带 M2 六角螺母/螺头兼容沉槽
    """
    hw = POD_W / 2.0
    hh = POD_H / 2.0
    y0 = -POD_PIVOT_LOCAL_Y                  # -9.0 (前脸)
    y1 = POD_FRONT_D - POD_PIVOT_LOCAL_Y     # +8.5 (与后盖接合面)

    pod = make_chamfered_box(
        "part4_cam_pod_front", -hw, hw, y0, y1, -hh, hh,
        ch_xy=0.0, ch_top=0.0, ch_bot=0.0
    )
    # 沿前后 Y 轴的 4 条棱做 2.2mm 倒角（面朝下打印时完全竖直，0 悬垂！）
    bm = bmesh.new()
    bm.from_mesh(pod.data)
    y_edges = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) > 1.0]
    bmesh.ops.bevel(bm, geom=y_edges, offset=2.2, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(pod.data)
    bm.free()

    # 内部 38.8 × 38.8 mm 摄像头 PCB 腔（留 2.8mm 前壁，PCB 落于 y0+4.8 处）
    hp = CAM_POCKET / 2.0
    apply_bool(pod, make_box(
        "pod_pcb_cavity", -hp, hp, y0 + 4.8, y1 + 2.0, -hp, hp
    ), 'DIFFERENCE')
    # 前部更小一圈的元器件避让腔（35.2 × 35.2 mm，四周形成 1.8mm 宽的 PCB 托台，保护正面 SMD 元件）
    apply_bool(pod, make_box(
        "pod_smd_relief", -17.6, 17.6, y0 + 2.8, y0 + 5.4, -17.6, 17.6
    ), 'DIFFERENCE')

    # 120° 广角无暗角镜头圆孔 + 前脸内斜扩口（内径略小于通孔防切线共面，前脸平齐 y0 面朝下打印 0 支撑）
    apply_bool(pod, make_cylinder(
        "pod_lens_bore", (0.0, y0 + 2.0, 0.0), radius=CAM_LENS_DIA / 2.0, depth=8.0, axis='Y', segments=48
    ), 'DIFFERENCE')
    apply_bool(pod, make_cone_frustum(
        "pod_lens_flare", (0.0, y0 + 1.1, 0.0),
        r_front=CAM_LENS_DIA / 2.0 + 2.2, r_back=CAM_LENS_DIA / 2.0 - 0.8, depth=2.8, axis='Y', segments=48
    ), 'DIFFERENCE')

    # 左右两侧 24 齿端面咬合齿盘（phase=0，中心严格位于局部原点 Y=0, Z=0）
    for side, sgn in (("L", -1), ("R", +1)):
        rosette = make_hirth_rosette_x(
            f"pod_rosette_{side}",
            x_embed=sgn * (hw - 0.5),
            cy=0.0,
            cz=0.0,
            r_in=ROSETTE_R_IN,
            r_out=ROSETTE_R_OUT,
            base_h=0.5 + ROSETTE_BASE_H,
            tooth_h=ROSETTE_TOOTH_H,
            num_teeth=ROSETTE_TEETH,
            facing=sgn,
            phase=0
        )
        apply_bool(pod, rosette, 'UNION')

        # 侧壁转轴 M2 通孔 + 内侧 M2 六角螺母/螺头双兼容防转沉槽（位于 PCB 后方，零干涉）
        apply_bool(pod, make_cylinder(
            f"pod_pivot_bore_{side}", (sgn * hw, 0.0, 0.0),
            radius=M2_CLEAR_R, depth=14.0, axis='X', segments=24
        ), 'DIFFERENCE')
        apply_bool(pod, make_cylinder(
            f"pod_pivot_nut_{side}", (sgn * (hp + 1.1), 0.0, 0.0),
            radius=M2_NUT_R, depth=3.0, axis='X', segments=6
        ), 'DIFFERENCE')

    # 四角外置 M2 合盖螺母侧插槽（位于 local_y=+2.8，距后盖螺丝头仅 6.9mm，M2×8/10/12 全兼容，且前脸完全无缝美观！）
    for sx in (-POD_SCREW_X, POD_SCREW_X):
        for sz in (-POD_SCREW_Z, POD_SCREW_Z):
            apply_bool(pod, make_cylinder(
                f"pod_lid_bore_{sx}_{sz}", (sx, y1 - 5.5, sz),
                radius=M2_CLEAR_R, depth=13.0, axis='Y', segments=24
            ), 'DIFFERENCE')
            apply_bool(pod, make_cylinder(
                f"pod_lid_nut_{sx}_{sz}", (sx, 2.8, sz),
                radius=M2_NUT_R + 0.08, depth=2.6, axis='Y', segments=6
            ), 'DIFFERENCE')
            # 侧插通道 Y/X 略收窄防共面布尔裂边，仍宽于 M2 螺母 4.0mm 对边
            z_slot0 = sz if sz > 0 else -hh - 1.5
            z_slot1 = hh + 1.5 if sz > 0 else sz
            apply_bool(pod, make_box(
                f"pod_lid_nutslot_{sx}_{sz}", sx - 2.10, sx + 2.10, 1.58, 4.02, z_slot0, z_slot1
            ), 'DIFFERENCE')

    return pod


def build_part5_cam_pod_back_local():
    """
    摄像头后盖（局部坐标系：Y ∈ [+8.5, +11.5]，总厚 3.0mm）：
    - 4 根内伸 PCB 压紧柱直接顶住 38×38mm PCB 背面四角边沿，免螺丝直夹且不晃动
    - 留出 22×15mm 宽大 USB 出线口（对应 4 针白 JST 座）+ 顶部散热栅栏
    """
    hw = POD_W / 2.0
    hh = POD_H / 2.0
    y1 = POD_FRONT_D - POD_PIVOT_LOCAL_Y          # +8.5
    y2 = y1 + POD_BACK_T                          # +11.5

    lid = make_box("part5_cam_pod_back", -hw, hw, y1, y2, -hh, hh)
    bm = bmesh.new()
    bm.from_mesh(lid.data)
    y_edges = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) > 1.0]
    bmesh.ops.bevel(bm, geom=y_edges, offset=2.2, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(lid.data)
    bm.free()

    # 4 根向前延伸的 PCB 边角压紧柱（PCB 背面在 y0 + 4.8 + 1.6 = -2.6，压柱到 -2.4 留 0.2mm 柔性缓冲）
    pcb_back_y = -POD_PIVOT_LOCAL_Y + 4.8 + 1.6  # -2.6
    for px in (-17.8, 17.8):
        for pz in (-17.8, 17.8):
            apply_bool(lid, make_box(
                f"pcb_clamp_{px}_{pz}",
                px - 1.3, px + 1.3,
                pcb_back_y + 0.1, y1 + 0.6,
                pz - 1.3, pz + 1.3
            ), 'UNION')

    # 左右居中防偏位定位凸块（顺便从后侧挡住 pod_pivot_nut 里的两颗 M2 转轴螺母不掉落）
    for side, sgn in (("L", -1), ("R", +1)):
        x0 = sgn * 18.8 if sgn > 0 else -19.2
        x1 = 19.2 if sgn > 0 else sgn * 18.8
        apply_bool(lid, make_box(
            f"nut_keeper_{side}", min(x0, x1), max(x0, x1), 2.5, y1 + 0.6, -3.5, 3.5
        ), 'UNION')

    # 宽大后置 USB 线缆出线窗（避让 4 针白 JST 座并方便线缆自由弯曲）
    apply_bool(lid, make_box(
        "usb_exit_window", -12.0, 12.0, y1 - 1.0, y2 + 1.0, -14.0, -1.0
    ), 'DIFFERENCE')

    # 上方 3 条散热栅栏
    for vz in (5.0, 9.0, 13.0):
        apply_bool(lid, make_box(
            f"cam_vent_{vz}", -12.0, 12.0, y1 - 1.0, y2 + 1.0, vz - 1.0, vz + 1.0
        ), 'DIFFERENCE')

    # 4 颗 M2 后盖沉头螺丝孔
    for sx in (-POD_SCREW_X, POD_SCREW_X):
        for sz in (-POD_SCREW_Z, POD_SCREW_Z):
            apply_bool(lid, make_cylinder(
                f"lid_shole_{sx}_{sz}", (sx, y1 + 1.5, sz), radius=M2_CLEAR_R, depth=8.0, axis='Y', segments=24
            ), 'DIFFERENCE')
            apply_bool(lid, make_cylinder(
                f"lid_scbore_{sx}_{sz}", (sx, y2 - 0.6, sz), radius=M2_HEAD_R, depth=1.6, axis='Y', segments=24
            ), 'DIFFERENCE')

    return lid


def build_single_knob_local(name):
    """单颗 6 瓣波浪梅花手拧锁紧旋钮帽（纯解析曲线一次拉伸成型，绝对水密 0 非流形边，平放 Z ∈ [0, 7.0]）"""
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    COLLECTIONS["01_Printable_STL"].objects.link(obj)
    bm = bmesh.new()

    n_pts = 72
    bot_v, top_v = [], []
    for i in range(n_pts):
        ang = 2.0 * math.pi * i / n_pts
        r = 6.9 + 1.15 * math.cos(6.0 * ang)  # 6 瓣防滑手拧梅花轮廓（外径 16.1mm，手感刚好）
        x, y = r * math.cos(ang), r * math.sin(ang)
        bot_v.append(bm.verts.new((x, y, 0.0)))
        top_v.append(bm.verts.new((x, y, 7.0)))
    bm.faces.new(list(reversed(bot_v)))
    bm.faces.new(top_v)
    for i in range(n_pts):
        j = (i + 1) % n_pts
        bm.faces.new((bot_v[i], bot_v[j], top_v[j], top_v[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    # 中心 M2 穿孔 + 顶面深 M2 六角螺母防转沉槽（底留 1.6mm 8 层实体承压壁，兼容常规 M2×10 / M2×12 螺丝徒手拧紧！）
    apply_bool(obj, make_cylinder(
        f"{name}_bore", (0.0, 0.0, 3.5), radius=M2_CLEAR_R, depth=10.0, axis='Z', segments=28
    ), 'DIFFERENCE')
    apply_bool(obj, make_cylinder(
        f"{name}_hex", (0.0, 0.0, 4.6), radius=M2_NUT_R, depth=6.0, axis='Z', segments=6
    ), 'DIFFERENCE')
    return obj


def build_part6_lock_knobs_print_pair():
    """导出用成对旋钮文件（2 颗并排平放于 Z=0，直接一次打一对）"""
    k1 = build_single_knob_local("part6_lock_knobs")
    k2 = build_single_knob_local("part6_knob_b")
    transform_mesh_in_place(k1, Matrix.Translation((-11.0, 0.0, 0.0)))
    transform_mesh_in_place(k2, Matrix.Translation((+11.0, 0.0, 0.0)))
    apply_bool(k1, k2, 'UNION')
    return k1


# ==============================================================================
# 4. 材质库
# ==============================================================================
def make_material(name, base_color, metallic=0.0, roughness=0.4, emission=None, emission_strength=0.0, transmission=0.0, ior=1.5, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if transmission > 0:
        key = "Transmission Weight" if "Transmission Weight" in bsdf.inputs else "Transmission"
        bsdf.inputs[key].default_value = transmission
        bsdf.inputs["IOR"].default_value = ior
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None:
        ekey = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
        bsdf.inputs[ekey].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def build_materials():
    return {
        "charcoal": make_material("MatteCharcoalPLA", (0.068, 0.072, 0.082), metallic=0.08, roughness=0.45),
        "bezel": make_material("MatteBlackBezel", (0.032, 0.036, 0.044), metallic=0.08, roughness=0.42),
        "gimbal_slate": make_material("GimbalSlatePLA", (0.095, 0.105, 0.122), metallic=0.10, roughness=0.42),
        "knob_accent": make_material("KnobCyanAccent", (0.08, 0.42, 0.56), metallic=0.15, roughness=0.36),
        "xray_shell": make_material("XRayShell", (0.35, 0.42, 0.52), metallic=0.05, roughness=0.25, alpha=0.22),
        "velvet": make_material("BlackVelvetTape", (0.008, 0.008, 0.010), metallic=0.0, roughness=0.95),
        "glass": make_material("OpticalK9Glass", (0.93, 0.97, 1.0), roughness=0.02, transmission=0.96, ior=1.516),
        "splitter": make_material("BeamSplitterFilm", (0.70, 0.92, 1.0), metallic=0.35, roughness=0.08, transmission=0.65, ior=1.5, alpha=0.42),
        "cyan_glow": make_material("CyanFishGlow", (0.15, 0.92, 1.0), roughness=0.1, emission=(0.15, 0.92, 1.0), emission_strength=10.0),
        "gold_glow": make_material("FoodDotGlow", (1.0, 0.78, 0.15), roughness=0.1, emission=(1.0, 0.78, 0.15), emission_strength=9.0),
        "pcb_blue": make_material("ScreenBluePCB", (0.03, 0.16, 0.50), metallic=0.15, roughness=0.32),
        "pcb_black": make_material("BoardBlackPCB", (0.025, 0.028, 0.032), metallic=0.18, roughness=0.34),
        "lcd_glass": make_material("LCDGlass", (0.01, 0.014, 0.02), roughness=0.08),
        "metal": make_material("StainlessSteel", (0.76, 0.79, 0.82), metallic=0.92, roughness=0.24),
        "gold": make_material("GoldPinHeader", (0.92, 0.70, 0.18), metallic=0.95, roughness=0.22),
        "lens_dark": make_material("LensBarrel", (0.02, 0.02, 0.025), metallic=0.3, roughness=0.22),
        "lens_glass": make_material("LensOptics", (0.06, 0.18, 0.42), metallic=0.1, roughness=0.03, transmission=0.45),
        "jst_white": make_material("JSTWhitePlastic", (0.85, 0.85, 0.82), roughness=0.4),
        "dupont_blk": make_material("DuPontBlackHousing", (0.03, 0.03, 0.035), roughness=0.45),
        "usb_rubber": make_material("USBCableJacket", (0.035, 0.038, 0.042), roughness=0.62),
        "stick_body": make_material("StickS3Body", (0.08, 0.085, 0.095), metallic=0.05, roughness=0.45),
        "stick_cyan": make_material("StickS3Cyan", (0.05, 0.68, 0.98), roughness=0.3, emission=(0.05, 0.68, 0.98), emission_strength=2.2),
        "bed_plate": make_material("BuildPlatePEI", (0.14, 0.145, 0.155), metallic=0.15, roughness=0.55),
        "w_black": make_material("Wire_GND_Black", (0.04, 0.04, 0.045), roughness=0.45),
        "w_red": make_material("Wire_VCC_Red", (0.82, 0.06, 0.06), roughness=0.4),
        "w_orange": make_material("Wire_SCL_Orange", (0.95, 0.38, 0.02), roughness=0.4),
        "w_yellow": make_material("Wire_SDA_Yellow", (0.95, 0.78, 0.03), roughness=0.4),
        "w_green": make_material("Wire_RES_Green", (0.08, 0.68, 0.18), roughness=0.4),
        "w_blue": make_material("Wire_DC_Blue", (0.06, 0.34, 0.88), roughness=0.4),
        "w_purple": make_material("Wire_CS_Purple", (0.52, 0.10, 0.82), roughness=0.4),
        "w_white": make_material("Wire_BLK_White", (0.88, 0.88, 0.86), roughness=0.45),
    }


# ==============================================================================
# 5. 全硬件数字孪生（含可绕转轴联动的摄像头组件）与引脚级走线
# ==============================================================================
def build_hardware_and_wiring(M, cam_pivot_empty):
    C_HW = "02_Hardware_Devices"
    C_WR = "03_Wiring_Cables"

    # A. 50mm 分光棱镜 + 45° 分光膜 + 黑植绒 + 悬浮小鱼
    z_p0 = Z_SPLIT + DECK_T  # 49.5
    make_box("HW_Prism_50mm_K9", -25.0, 25.0, PRISM_Y_CENTER - 25.0, PRISM_Y_CENTER + 25.0, z_p0, z_p0 + 50.0, col=C_HW, mat=M["glass"])

    mesh_diag = bpy.data.meshes.new("diag_mesh")
    diag = bpy.data.objects.new("HW_Prism_45deg_Coating", mesh_diag)
    COLLECTIONS[C_HW].objects.link(diag)
    bm = bmesh.new()
    v1 = bm.verts.new((-24.7, PRISM_Y_CENTER - 24.7, z_p0 + 49.7))
    v2 = bm.verts.new((24.7, PRISM_Y_CENTER - 24.7, z_p0 + 49.7))
    v3 = bm.verts.new((24.7, PRISM_Y_CENTER + 24.7, z_p0 + 0.3))
    v4 = bm.verts.new((-24.7, PRISM_Y_CENTER + 24.7, z_p0 + 0.3))
    bm.faces.new((v1, v2, v3, v4))
    bm.to_mesh(mesh_diag)
    bm.free()
    set_single_material(diag, M["splitter"])

    for sx0, sx1 in ((-25.0, -21.7), (21.7, 25.0)):
        make_box(f"HW_VelvetMask_{sx0:.0f}", sx0, sx1, PRISM_Y_CENTER - 24.8, PRISM_Y_CENTER + 24.8, z_p0 - 0.35, z_p0 + 0.02, col=C_HW, mat=M["velvet"])

    bpy.ops.object.text_add(location=(0.0, PRISM_Y_CENTER, z_p0 + 23.0))
    txt = bpy.context.active_object
    txt.name = "HW_HoloFish_Preview"
    txt.data.body = "><(((o>"
    txt.data.size = 9.0
    txt.data.extrude = 0.25
    txt.data.align_x = 'CENTER'
    txt.data.align_y = 'CENTER'
    txt.rotation_euler = (math.radians(90), 0.0, 0.0)
    link_to(txt, C_HW)
    set_single_material(txt, M["cyan_glow"])

    for i, (dx, dz, r, m) in enumerate([
        (-8.0, 39.0, 1.3, M["cyan_glow"]), (-6.5, 42.0, 0.9, M["cyan_glow"]),
        (4.0, 41.0, 1.0, M["gold_glow"]), (7.5, 37.0, 0.85, M["gold_glow"]),
        (1.5, 34.5, 0.95, M["gold_glow"]), (10.0, 43.0, 0.75, M["gold_glow"]),
    ]):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=r, location=(dx, PRISM_Y_CENTER, z_p0 + dz))
        sp = bpy.context.active_object
        sp.name = f"HW_HoloParticle_{i}"
        link_to(sp, C_HW)
        set_single_material(sp, m)

    # B. 中景园 2.8 寸 IPS ST7789 屏（50×86mm）+ 底部 8 针排针
    make_box("HW_Screen_2p8_BluePCB", -25.0, 25.0, -32.2, 53.8, Z_SCREEN_FLOOR, Z_SCREEN_FLOOR + 1.4, col=C_HW, mat=M["pcb_blue"])
    make_box("HW_Screen_2p8_IPS_Glass", -24.5, 24.5, -31.0, 38.2, Z_SCREEN_FLOOR + 1.4, Z_SCREEN_FLOOR + 3.1, col=C_HW, mat=M["lcd_glass"])
    scr_hdr_y = 51.2
    make_box("HW_Screen_8Pin_Plastic", -10.5, 10.5, scr_hdr_y - 1.3, scr_hdr_y + 1.3, Z_SCREEN_FLOOR - 2.5, Z_SCREEN_FLOOR, col=C_HW, mat=M["dupont_blk"])
    scr_pin_xs = [(-3.5 + i) * 2.54 for i in range(8)]
    for idx, px in enumerate(scr_pin_xs):
        make_box(f"HW_Screen_Pin_{idx}", px - 0.32, px + 0.32, scr_hdr_y - 0.32, scr_hdr_y + 0.32, Z_SCREEN_FLOOR - 8.5, Z_SCREEN_FLOOR, col=C_HW, mat=M["gold"])

    # C. 38×38mm 1080P 120° USB 摄像头（绑定到 cam_pivot_empty 随俯仰角同步转动！）
    cam_y0 = -POD_PIVOT_LOCAL_Y + 4.8  # -4.2
    cam_parts = [
        make_box("HW_Cam_38x38_PCB", -19.0, 19.0, cam_y0, cam_y0 + 1.6, -19.0, 19.0, col=C_HW, mat=M["pcb_black"]),
        make_box("HW_Cam_M12_Holder", -7.5, 7.5, cam_y0 - 5.2, cam_y0, -7.5, 7.5, col=C_HW, mat=M["lens_dark"]),
        make_cylinder("HW_Cam_M12_Barrel", (0.0, -POD_PIVOT_LOCAL_Y - 1.2, 0.0), radius=8.2, depth=12.5, axis='Y', segments=40, col=C_HW, mat=M["lens_dark"]),
        make_cylinder("HW_Cam_FrontGlass", (0.0, -POD_PIVOT_LOCAL_Y - 7.5, 0.0), radius=6.6, depth=1.0, axis='Y', segments=40, col=C_HW, mat=M["lens_glass"]),
        make_box("HW_Cam_JST_Socket", -6.0, 4.0, cam_y0 + 1.6, cam_y0 + 8.0, -11.0, -5.0, col=C_HW, mat=M["jst_white"]),
    ]
    for p in cam_parts:
        p.parent = cam_pivot_empty

    # 摄像头独立 USB 线（从摄像头后盖窗口自然绕向左侧后方接电脑）
    make_cable_curve(
        "Cable_Camera_USB_Standalone",
        [
            (-1.0, GIMBAL_PIVOT_Y + 10.0, GIMBAL_PIVOT_Z - 9.0),
            (-4.0, GIMBAL_PIVOT_Y + 15.5, GIMBAL_PIVOT_Z - 14.5),
            (-24.0, GIMBAL_PIVOT_Y + 15.5, 7.5),
            (-37.0, -35.0, 3.0),
            (-38.0, 35.0, 2.2),
            (-26.0, 115.0, 2.2),
        ],
        radius=1.75, mat=M["usb_rubber"], col=C_WR
    )

    # D. ESP32-S3-N16R8 主板 + 双排金排针 + 尾部 Type-C 数据线
    esp_z0 = FLOOR_T + 2.0  # 5.2
    esp_y0, esp_y1 = -15.0, 44.0
    make_box("HW_ESP32S3_PCB", -14.0, 14.0, esp_y0, esp_y1, esp_z0, esp_z0 + 1.6, col=C_HW, mat=M["pcb_black"])
    make_box("HW_ESP32S3_RFShield", -9.0, 9.0, -11.5, 6.5, esp_z0 + 1.6, esp_z0 + 4.8, col=C_HW, mat=M["metal"])
    for tx, nm in ((-6.5, "UART"), (6.5, "USB_OTG")):
        make_box(f"HW_ESP32S3_TypeC_{nm}", tx - 4.5, tx + 4.5, esp_y1 - 6.5, esp_y1 + 0.8, esp_z0 + 1.6, esp_z0 + 4.8, col=C_HW, mat=M["metal"])

    for side, hx in (("L", -12.7), ("R", 12.7)):
        make_box(f"HW_ESP32S3_HdrBase_{side}", hx - 1.25, hx + 1.25, -13.8, 43.2, esp_z0 + 1.6, esp_z0 + 4.1, col=C_HW, mat=M["dupont_blk"])
        for p in range(22):
            py = -12.8 + p * 2.54
            make_box(f"HW_ESP32S3_Pin_{side}_{p}", hx - 0.3, hx + 0.3, py - 0.3, py + 0.3, esp_z0 + 4.1, esp_z0 + 9.8, col=C_HW, mat=M["gold"])

    make_box("Cable_ESP32_TypeC_Plug", 2.0, 11.0, esp_y1 + 0.5, esp_y1 + 14.5, esp_z0 + 0.8, esp_z0 + 6.2, col=C_WR, mat=M["dupont_blk"])
    make_cable_curve(
        "Cable_ESP32_USB_To_Mac",
        [(6.5, esp_y1 + 14.0, esp_z0 + 3.5), (6.5, 65.0, esp_z0 + 3.5), (7.5, 92.0, 3.8), (10.0, 120.0, 2.2)],
        radius=1.85, mat=M["usb_rubber"], col=C_WR
    )

    # E. 8 根 10cm 彩色杜邦线（GPIO 9~14 + 3V3 + GND）
    wiring_map = [
        (0, 21, "Wire_1_GND_to_GND_Black",       "w_black",  0.0),
        (1,  0, "Wire_2_VCC_to_3V3_Red",         "w_red",    6.0),
        (2, 18, "Wire_3_SCL_to_GPIO12_Orange",   "w_orange", 1.5),
        (3, 17, "Wire_4_SDA_to_GPIO11_Yellow",   "w_yellow", 2.5),
        (4, 19, "Wire_5_RES_to_GPIO13_Green",    "w_green",  1.0),
        (5, 20, "Wire_6_DC_to_GPIO14_Blue",      "w_blue",   0.5),
        (6, 16, "Wire_7_CS_to_GPIO10_Purple",    "w_purple", 3.5),
        (7, 14, "Wire_8_BLK_to_GPIO9_White",     "w_white",  4.8),
    ]
    esp_pin_x = -12.7
    esp_housing_z0 = esp_z0 + 4.1
    esp_housing_z1 = esp_z0 + 18.1
    scr_housing_z1 = Z_SCREEN_FLOOR - 2.5
    scr_housing_z0 = Z_SCREEN_FLOOR - 16.5

    for s_idx, e_idx, wname, mkey, arch_h in wiring_map:
        sx = scr_pin_xs[s_idx]
        ey = -12.8 + e_idx * 2.54
        make_box(f"Plug_ESP_{s_idx+1}", esp_pin_x - 1.25, esp_pin_x + 1.25, ey - 1.25, ey + 1.25, esp_housing_z0, esp_housing_z1, col=C_WR, mat=M["dupont_blk"])
        make_box(f"Plug_SCR_{s_idx+1}", sx - 1.25, sx + 1.25, scr_hdr_y - 1.25, scr_hdr_y + 1.25, scr_housing_z0, scr_housing_z1, col=C_WR, mat=M["dupont_blk"])
        mid_z = 25.5 + arch_h
        mid_x = -16.5 + s_idx * 0.7 if e_idx < 10 else (esp_pin_x + sx) * 0.5 - 2.0
        pts = [
            (esp_pin_x, ey, esp_housing_z1 - 0.5),
            (esp_pin_x, ey, esp_housing_z1 + 3.5 + arch_h * 0.4),
            (mid_x, (ey + scr_hdr_y) * 0.5 - 4.0, mid_z + 2.0),
            (sx, scr_hdr_y - 5.0, scr_housing_z0 - 5.0 - (s_idx % 3) * 0.7),
            (sx, scr_hdr_y, scr_housing_z0 - 2.0),
            (sx, scr_hdr_y, scr_housing_z0 + 0.5),
        ]
        make_cable_curve(wname, pts, radius=0.68, mat=M[mkey], col=C_WR)

    # F. 顶盖 4 颗 M2 螺丝与侧插螺母
    for i, (cx, cy) in enumerate([
        (-SCREW_X, SCREW_Y_F), (SCREW_X, SCREW_Y_F), (-SCREW_X, SCREW_Y_B), (SCREW_X, SCREW_Y_B)
    ]):
        make_cylinder(f"HW_TopM2ScrewHead_{i}", (cx, cy, Z_SPLIT + DECK_T + 0.2), radius=1.9, depth=1.4, axis='Z', segments=18, col=C_HW, mat=M["metal"])
        make_cylinder(f"HW_TopM2ScrewShaft_{i}", (cx, cy, Z_SPLIT - 2.2), radius=1.0, depth=10.0, axis='Z', segments=14, col=C_HW, mat=M["metal"])
        make_cylinder(f"HW_M2HexNut_{i}", (cx, cy, Z_SPLIT - 5.0), radius=2.25, depth=1.6, axis='Z', segments=6, col=C_HW, mat=M["metal"])

    # G. 右侧磁吸停靠 M5Stack StickS3
    sx0 = W_OUT / 2.0 + 1.8
    make_chamfered_box(
        "HW_M5Stack_StickS3_Body", sx0, sx0 + STICK_T,
        DOCK_Y_CENTER - STICK_W / 2.0, DOCK_Y_CENTER + STICK_W / 2.0,
        DOCK_Z_BOTTOM + 3.3, DOCK_Z_BOTTOM + 3.3 + STICK_H,
        ch_xy=1.5, ch_top=1.0, ch_bot=1.0, col=C_HW, mat=M["stick_body"]
    )
    make_box(
        "HW_M5Stack_StickS3_Screen", sx0 + STICK_T - 0.3, sx0 + STICK_T + 0.35,
        DOCK_Y_CENTER - 7.5, DOCK_Y_CENTER + 7.5,
        DOCK_Z_BOTTOM + 21.8, DOCK_Z_BOTTOM + 45.8, col=C_HW, mat=M["lcd_glass"]
    )
    make_box(
        "HW_M5Stack_StickS3_BtnAccent", sx0 + STICK_T - 0.2, sx0 + STICK_T + 0.4,
        DOCK_Y_CENTER - 6.0, DOCK_Y_CENTER + 6.0,
        DOCK_Z_BOTTOM + 11.8, DOCK_Z_BOTTOM + 16.3, col=C_HW, mat=M["stick_cyan"]
    )
    make_box(
        "HW_Dock_SteelPlate", W_OUT / 2.0 - WALL - 0.5, W_OUT / 2.0 - 0.2,
        DOCK_Y_CENTER - 8.5, DOCK_Y_CENTER + 8.5, 15.0, 33.0, col=C_HW, mat=M["metal"]
    )


# ==============================================================================
# 6. 影棚灯光与 6 视角验证渲染（挂载态 / 独立态 / 锁齿特写 / 全爆炸 / X光 / 打印排版）
# ==============================================================================
def setup_studio(scene, M):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.transmission_bounces = 8
    scene.cycles.transparent_max_bounces = 10
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 900
    scene.render.image_settings.file_format = 'PNG'

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.048, 0.052, 0.064, 1.0)
    bg.inputs["Strength"].default_value = 0.68

    mat_desk = make_material("DeskSurface", (0.11, 0.12, 0.138), metallic=0.05, roughness=0.45)
    make_box("Studio_DeskFloor", -600, 600, -600, 600, -2.0, 0.0, col="04_Studio", mat=mat_desk)

    def add_light(name, loc, target, energy, size, color=(1.0, 1.0, 1.0)):
        ldata = bpy.data.lights.new(name=name, type='AREA')
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        COLLECTIONS["04_Studio"].objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

    add_light("KeyLight", (-160, -180, 220), (0, -15, 42), energy=980000, size=150, color=(1.0, 0.98, 0.95))
    add_light("FillLight", (185, -135, 145), (0, -10, 38), energy=480000, size=160, color=(0.84, 0.92, 1.0))
    add_light("RimLight", (30, 195, 170), (0, -10, 50), energy=560000, size=130, color=(0.76, 0.90, 1.0))

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 50.0
    cam_data.clip_start = 1.0
    cam_data.clip_end = 3000.0
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    COLLECTIONS["04_Studio"].objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def render_view(scene, cam, loc, target, out_path, lens=50.0):
    cam.data.lens = lens
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved {out_path}")


def main():
    scene = reset_scene()
    M = build_materials()

    # 1) 生成全部 6 个可打印件并逐一做水密校验与零支撑 STL 导出
    part1 = build_part1_lower_chassis()
    part2 = build_part2_top_bezel()
    part3 = build_part3_cam_gimbal_base()
    part4 = build_part4_cam_pod_front_local()
    part5 = build_part5_cam_pod_back_local()
    part6_pair = build_part6_lock_knobs_print_pair()

    # 检查水密性（全部必须为 non_manifold_edges=0）
    bad_total = 0
    for obj in (part1, part2, part3, part4, part5, part6_pair):
        bad_total += check_mesh_health(obj)
    if bad_total > 0:
        raise RuntimeError(f"发现 {bad_total} 条非流形边，已中止导出！")

    # 按零支撑平放姿态逐个导出 STL（全部严格贴地 Z=0 且居中于原点，切片软件拖进去就能直接打）
    export_stl(part1, os.path.join(STL_DIR, "part1_lower_chassis.stl"))

    part2.location.z = -Z_SPLIT
    bpy.context.view_layer.update()
    export_stl(part2, os.path.join(STL_DIR, "part2_top_bezel.stl"))
    part2.location.z = 0.0

    gimbal_mid_y = 0.5 * (GIMBAL_Y_FRONT + GIMBAL_Y_BACK)
    part3.location.y = -gimbal_mid_y
    bpy.context.view_layer.update()
    export_stl(part3, os.path.join(STL_DIR, "part3_cam_gimbal_base.stl"))
    part3.location.y = 0.0

    # part4 面朝下（Rx(+90°): (x,y,z)->(x,-z,+y)，前脸 y=-9.0 落到 z=-9.0，上移 +9.0 即严格贴地 Z=0，零支撑！）
    part4.rotation_euler = (math.radians(+90), 0.0, 0.0)
    part4.location = (0.0, 0.0, POD_PIVOT_LOCAL_Y)
    bpy.context.view_layer.update()
    export_stl(part4, os.path.join(STL_DIR, "part4_cam_pod_front.stl"))
    part4.rotation_euler = (0.0, 0.0, 0.0)
    part4.location = (0.0, 0.0, 0.0)

    # part5 背面朝下（Rx(-90°): (x,y,z)->(x,+z,-y)，后盖底面 y=+11.5 落到 z=-11.5，上移 +11.5 贴地 Z=0，压柱朝上零支撑！）
    part5.rotation_euler = (math.radians(-90), 0.0, 0.0)
    part5.location = (0.0, 0.0, POD_FRONT_D - POD_PIVOT_LOCAL_Y + POD_BACK_T)
    bpy.context.view_layer.update()
    export_stl(part5, os.path.join(STL_DIR, "part5_cam_pod_back.stl"))
    part5.rotation_euler = (0.0, 0.0, 0.0)
    part5.location = (0.0, 0.0, 0.0)

    export_stl(part6_pair, os.path.join(STL_DIR, "part6_lock_knobs.stl"))

    # 隐藏导出用双旋钮，改用装配到云台两侧的两颗独立旋钮（+两根 M2 锁紧螺杆）进行装配展示
    part6_pair.hide_viewport = True
    part6_pair.hide_render = True

    # 2) 构建云台层级绑定，让摄像头整体支持在 Blender 里一键平移拆装与绕 X 轴俯仰旋转！
    gimbal_root = bpy.data.objects.new("CTRL_Camera_Gimbal_Root", None)
    gimbal_root.empty_display_type = 'PLAIN_AXES'
    gimbal_root.empty_display_size = 10.0
    COLLECTIONS["01_Printable_STL"].objects.link(gimbal_root)

    part3.parent = gimbal_root

    cam_pivot = bpy.data.objects.new("CTRL_Camera_Tilt_Pivot", None)
    cam_pivot.empty_display_type = 'CIRCLE'
    cam_pivot.empty_display_size = 12.0
    cam_pivot.location = (0.0, GIMBAL_PIVOT_Y, GIMBAL_PIVOT_Z)
    cam_pivot.rotation_euler = (math.radians(-GIMBAL_DEMO_TILT_DEG), 0.0, 0.0)  # 负 X 旋转 = 镜头抬头 +25°
    COLLECTIONS["01_Printable_STL"].objects.link(cam_pivot)
    cam_pivot.parent = gimbal_root

    part4.parent = cam_pivot
    part5.parent = cam_pivot

    knob_L = build_single_knob_local("part6_lock_knob_L")
    knob_R = build_single_knob_local("part6_lock_knob_R")
    knob_L.parent = gimbal_root
    knob_R.parent = gimbal_root
    knob_L.location = (-GIMBAL_OUT_HALF - 0.3, GIMBAL_PIVOT_Y, GIMBAL_PIVOT_Z)
    knob_L.rotation_euler = (0.0, math.radians(-90), 0.0)
    knob_R.location = (+GIMBAL_OUT_HALF + 0.3, GIMBAL_PIVOT_Y, GIMBAL_PIVOT_Z)
    knob_R.rotation_euler = (0.0, math.radians(+90), 0.0)

    # 两侧转轴金属 M2 螺杆视觉件
    for side, sgn in (("L", -1), ("R", +1)):
        bolt = make_cylinder(
            f"HW_GimbalPivotM2_{side}",
            (sgn * (GIMBAL_GAP_HALF + 1.2), GIMBAL_PIVOT_Y, GIMBAL_PIVOT_Z),
            radius=1.0, depth=12.0, axis='X', segments=16, col="02_Hardware_Devices", mat=M["metal"]
        )
        bolt.parent = gimbal_root

    # 赋材质 & 搭建完整硬件和走线
    set_single_material(part1, M["charcoal"])
    set_single_material(part2, M["bezel"])
    set_single_material(part3, M["gimbal_slate"])
    set_single_material(part4, M["charcoal"])
    set_single_material(part5, M["bezel"])
    set_single_material(knob_L, M["knob_accent"])
    set_single_material(knob_R, M["knob_accent"])
    set_single_material(part6_pair, M["knob_accent"])

    build_hardware_and_wiring(M, cam_pivot)
    cam = setup_studio(scene, M)

    # 保存完整可交互数字孪生 .blend（默认处于「前脸挂合 + 抬头 +25°」状态）
    blend_path = os.path.join(OUT_DIR, "nyxcube50_enclosure.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[SAVE] Saved V2 modular digital twin: {blend_path}")

    # --- Render 01: 前脸内陷挂合主视角（抬头 +25°，紧凑贴合零外凸 + 全息鱼零遮挡 + 侧吸 StickS3） ---
    render_view(scene, cam, (162, -198, 134), (0, -10, 44), os.path.join(IMG_DIR, "01_hero_docked.png"), lens=50.0)

    # --- Render 02: 抽离独立摆桌视角（清晰展示主机平齐前脸的内陷燕尾快拆槽 + 摄像头独立云台立于左前方抬头 +30°） ---
    gimbal_root.location = (-84.0, 14.0, 0.0)
    gimbal_root.rotation_euler = (0.0, 0.0, math.radians(-18.0))
    cam_pivot.rotation_euler = (math.radians(-30.0), 0.0, 0.0)
    bpy.data.objects["Cable_Camera_USB_Standalone"].hide_render = True
    bpy.context.view_layer.update()
    render_view(scene, cam, (-142, -210, 138), (-28, -16, 40), os.path.join(IMG_DIR, "02_detached_standalone.png"), lens=48.0)

    # --- Render 03: 独立云台特写（近拍 24 齿端面咬合锁齿 + 背后燕尾公轨 + 星形锁紧旋钮） ---
    gimbal_root.location = (0.0, 0.0, 0.0)
    gimbal_root.rotation_euler = (0.0, 0.0, 0.0)
    cam_pivot.rotation_euler = (math.radians(-30.0), 0.0, 0.0)
    # 略微向右拉开右旋钮并隐藏主机，清晰展示咬合齿盘和燕尾公轨！
    part1.hide_render = True
    part2.hide_render = True
    for obj in COLLECTIONS["02_Hardware_Devices"].objects:
        if not obj.name.startswith("HW_Cam_") and not obj.name.startswith("HW_Gimbal"):
            obj.hide_render = True
    for obj in COLLECTIONS["03_Wiring_Cables"].objects:
        obj.hide_render = True
    # 把右旋钮稍微往外拉 8mm，微调演示齿面与锁紧结构
    knob_R.location.x = GIMBAL_OUT_HALF + 7.5
    bpy.context.view_layer.update()
    render_view(scene, cam, (88, -22, 68), (0, GIMBAL_PIVOT_Y + 6.0, 26), os.path.join(IMG_DIR, "03_gimbal_closeup_lock.png"), lens=60.0)

    # 恢复显示与归位
    knob_R.location.x = GIMBAL_OUT_HALF + 0.3
    part1.hide_render = False
    part2.hide_render = False
    for obj in COLLECTIONS["02_Hardware_Devices"].objects:
        obj.hide_render = False
    for obj in COLLECTIONS["03_Wiring_Cables"].objects:
        obj.hide_render = False

    # --- Render 04: 半透明 X 光内部走线与挂载总览 ---
    cam_pivot.rotation_euler = (math.radians(-25.0), 0.0, 0.0)
    set_single_material(part1, M["xray_shell"])
    set_single_material(part2, M["xray_shell"])
    set_single_material(part4, M["xray_shell"])
    set_single_material(part5, M["xray_shell"])
    bpy.context.view_layer.update()
    render_view(scene, cam, (-155, 68, 95), (0, -8, 36), os.path.join(IMG_DIR, "04_wiring_xray_left.png"), lens=50.0)

    # 恢复实体哑光材质
    set_single_material(part1, M["charcoal"])
    set_single_material(part2, M["bezel"])
    set_single_material(part4, M["charcoal"])
    set_single_material(part5, M["bezel"])

    # --- Render 05: 整机 6 件套爆炸装配视图（同步抬起棱镜与小鱼避免与顶盖视觉穿插） ---
    bpy.data.objects["Cable_Camera_USB_Standalone"].hide_render = True
    prism_group = [
        "part2_top_bezel", "HW_Prism_50mm_K9", "HW_Prism_45deg_Coating", "HW_HoloFish_Preview",
        "HW_VelvetMask_-25", "HW_VelvetMask_22",
    ] + [f"HW_HoloParticle_{i}" for i in range(6)]
    for nm in prism_group:
        if nm in bpy.data.objects:
            bpy.data.objects[nm].location.z += 28.0
    gimbal_root.location = (0.0, -34.0, 0.0)
    cam_pivot.location.z = GIMBAL_PIVOT_Z + 22.0
    cam_pivot.rotation_euler = (0.0, 0.0, 0.0)
    part5.location.y = 18.0
    knob_L.location.x = -GIMBAL_OUT_HALF - 14.0
    knob_R.location.x = +GIMBAL_OUT_HALF + 14.0
    bpy.context.view_layer.update()
    render_view(scene, cam, (195, -215, 172), (0, -22, 54), os.path.join(IMG_DIR, "05_exploded_modular.png"), lens=45.0)

    # 恢复棱镜组 Z 坐标
    for nm in prism_group:
        if nm in bpy.data.objects:
            bpy.data.objects[nm].location.z -= 28.0

    # --- Render 06: 220×220mm 打印热床一键零支撑排版预览（直接发给朋友看！） ---
    # 隐藏所有硬件和走线，只把 6 个打印件按实际 STL 打印姿态排在一张 220×220mm 热床上
    for obj in COLLECTIONS["02_Hardware_Devices"].objects:
        obj.hide_render = True
    for obj in COLLECTIONS["03_Wiring_Cables"].objects:
        obj.hide_render = True
    knob_L.hide_render = True
    knob_R.hide_render = True

    # 解除父子关系以便平铺到热床
    for o in (part3, part4, part5):
        o.parent = None
    part6_pair.hide_render = False

    # 加一块 220×220mm PEI 热床底板参考
    make_box("Studio_220x220_PrintBed", -110.0, 110.0, -110.0, 110.0, -0.5, 0.0, col="04_Studio", mat=M["bed_plate"])

    # 排布 6 个 STL 在热床 Z=0 上（间距充裕、全部平底零支撑）
    part1.location = (-52.0, 18.0, 0.0)
    part1.rotation_euler = (0.0, 0.0, 0.0)

    part2.location = (44.0, 18.0, -Z_SPLIT)
    part2.rotation_euler = (0.0, 0.0, 0.0)

    part3.location = (-58.0, -18.0, 0.0)   # 原本在 Y=-76.5..-36.1，移至热床前左区
    part3.rotation_euler = (0.0, 0.0, 0.0)

    part4.rotation_euler = (math.radians(+90), 0.0, 0.0)
    part4.location = (18.0, -64.0, POD_PIVOT_LOCAL_Y)

    part5.rotation_euler = (math.radians(-90), 0.0, 0.0)
    part5.location = (74.0, -64.0, POD_FRONT_D - POD_PIVOT_LOCAL_Y + POD_BACK_T)

    part6_pair.location = (46.0, -96.0, 0.0)
    part6_pair.rotation_euler = (0.0, 0.0, 0.0)

    bpy.context.view_layer.update()
    render_view(scene, cam, (0, -210, 260), (0, -12, 10), os.path.join(IMG_DIR, "06_print_bed_layout.png"), lens=46.0)

    print("[DONE] V2 modular STLs (6 files) + .blend + 6 verification renders complete!")


if __name__ == "__main__":
    main()
