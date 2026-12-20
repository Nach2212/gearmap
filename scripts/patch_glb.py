"""Patch public/carro-q8.glb from main:carro-q8.glb without modifying the BIN chunk."""

import json
import os
import struct
import subprocess

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_GLB = os.path.join(REPO_ROOT, "public", "carro-q8.glb")


def mat4_from_trs(t, r, s):
    tx, ty, tz = t if t else (0.0, 0.0, 0.0)
    qx, qy, qz, qw = r if r else (0.0, 0.0, 0.0, 1.0)
    sx, sy, sz = s if s else (1.0, 1.0, 1.0)
    x2, y2, z2 = qx + qx, qy + qy, qz + qz
    xx, xy, xz = qx * x2, qx * y2, qx * z2
    yy, yz, zz = qy * y2, qy * z2, qz * z2
    wx, wy, wz = qw * x2, qw * y2, qw * z2
    return [
        [(1.0 - (yy + zz)) * sx, (xy - wz) * sy, (xz + wy) * sz, tx],
        [(xy + wz) * sx, (1.0 - (xx + zz)) * sy, (yz - wx) * sz, ty],
        [(xz - wy) * sx, (yz + wx) * sy, (1.0 - (xx + yy)) * sz, tz],
        [0.0, 0.0, 0.0, 1.0],
    ]


def mat4_mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def xform(m, p):
    return [
        m[0][0] * p[0] + m[0][1] * p[1] + m[0][2] * p[2] + m[0][3],
        m[1][0] * p[0] + m[1][1] * p[1] + m[1][2] * p[2] + m[1][3],
        m[2][0] * p[0] + m[2][1] * p[1] + m[2][2] * p[2] + m[2][3],
    ]


def scale_acc(acc, v):
    if not acc.get("normalized"):
        return v
    ct = acc["componentType"]
    div = 32767.0 if ct == 5122 else (65535.0 if ct == 5123 else (127.0 if ct == 5120 else 255.0))
    return [x / div for x in v]


def build_maps(nodes):
    parent = {}
    for i, n in enumerate(nodes):
        for c in n.get("children", []):
            parent[c] = i

    def path(i):
        parts = []
        cur = i
        while cur is not None:
            parts.append(nodes[cur].get("name", f"node_{cur}"))
            cur = parent.get(cur)
        return "/".join(reversed(parts))

    by_path = {}
    for i in range(len(nodes)):
        p = path(i)
        if p not in by_path:
            by_path[p] = i
    return parent, by_path


def world_mat(nodes, parent, i):
    chain = []
    cur = i
    while cur is not None:
        chain.append(cur)
        cur = parent.get(cur)
    m = [[1.0, 0.0, 0.0, 0.0], [0.0, 1.0, 0.0, 0.0], [0.0, 0.0, 1.0, 0.0], [0.0, 0.0, 0.0, 1.0]]
    for idx in reversed(chain):
        n = nodes[idx]
        m = mat4_mul(m, mat4_from_trs(n.get("translation"), n.get("rotation"), n.get("scale")))
    return m


def bbox(gltf, parent, root_idx, only_panel=False):
    nodes = gltf["nodes"]
    mn = [1e9, 1e9, 1e9]
    mx = [-1e9, -1e9, -1e9]
    stack = [root_idx]
    while stack:
        idx = stack.pop()
        n = nodes[idx]
        if "mesh" in n:
            nm = n.get("name", "")
            if (not only_panel) or ("polySurface" in nm or "pPlane2" in nm):
                wm = world_mat(nodes, parent, idx)
                for pr in gltf["meshes"][n["mesh"]]["primitives"]:
                    acc = gltf["accessors"][pr["attributes"]["POSITION"]]
                    lo = scale_acc(acc, acc["min"])
                    hi = scale_acc(acc, acc["max"])
                    for x in (lo[0], hi[0]):
                        for y in (lo[1], hi[1]):
                            for z in (lo[2], hi[2]):
                                pt = xform(wm, (x, y, z))
                                for k in range(3):
                                    mn[k] = min(mn[k], pt[k])
                                    mx[k] = max(mx[k], pt[k])
        stack.extend(n.get("children", []))
    return mn, mx


def main():
    raw = subprocess.check_output(["git", "-C", REPO_ROOT, "show", "main:carro-q8.glb"])
    magic, version, total_len = struct.unpack("<III", raw[:12])
    assert magic == 0x46546C67 and version == 2
    json_len, json_type = struct.unpack("<II", raw[12:20])
    assert json_type == 0x4E4F534A
    gltf = json.loads(raw[20 : 20 + json_len].decode("utf-8"))
    bin_header_off = 20 + json_len
    bin_len, bin_type = struct.unpack("<II", raw[bin_header_off : bin_header_off + 8])
    assert bin_type == 0x004E4942
    bin_payload = raw[bin_header_off + 8 : bin_header_off + 8 + bin_len]

    nodes = gltf["nodes"]
    parent, by_path = build_maps(nodes)

    # 1. Remove inactive / duplicate nodes from children arrays
    n_carro_rot = by_path["CarroRotate"]
    n_estructura = by_path["CarroRotate/Estructura"]
    nodes[n_carro_rot]["children"] = [c for c in nodes[n_carro_rot]["children"] if c != n_estructura]

    n_carro = by_path["CarroRotate/carro"]
    n_cabina = by_path["CarroRotate/carro/Cabina"]
    nodes[n_carro]["children"] = [n_cabina]

    n_puertas = by_path["CarroRotate/Puertas"]
    n_pasajeros = by_path["CarroRotate/Puertas/PasajerosPiloto"]
    nodes[n_puertas]["children"] = [c for c in nodes[n_puertas]["children"] if c != n_pasajeros]

    # Rotation matrix of CarroRotate/Puertas parent chain (only CarroRotate has rotation, scale=1)
    m_puertas = world_mat(nodes, parent, n_puertas)

    def world_delta_to_puertas_local(dw):
        # Since scale of CarroRotate is (1,1,1), inverse rotation is transpose of upper-left 3x3
        return [
            m_puertas[0][0] * dw[0] + m_puertas[1][0] * dw[1] + m_puertas[2][0] * dw[2],
            m_puertas[0][1] * dw[0] + m_puertas[1][1] * dw[1] + m_puertas[2][1] * dw[2],
            m_puertas[0][2] * dw[0] + m_puertas[1][2] * dw[1] + m_puertas[2][2] * dw[2],
        ]

    # 2. Align all 9 curtain doors to their frames
    door_specs = [
        ("P1", "CarroRotate/Puertas/piloto1", "CarroRotate/CarroQ8/copiloto/copiloto_1", "z", -1.286, None),
        ("P2", "CarroRotate/Puertas/piloto2", "CarroRotate/CarroQ8/copiloto/copiloto_2", "z", -1.286, None),
        ("P3", "CarroRotate/Puertas/piloto3", "CarroRotate/CarroQ8/copiloto/copiloto_3", "z", -1.286, None),
        ("P4", "CarroRotate/Puertas/piloto4", "CarroRotate/CarroQ8/copiloto/copiloto_4", "z", -1.286, None),
        ("C1", "CarroRotate/Puertas/copiloto1", "CarroRotate/CarroQ8/piloto/piloto_1", "z", +1.538, None),
        ("C2", "CarroRotate/Puertas/copiloto2", "CarroRotate/CarroQ8/piloto/piloto_2", "z", +1.538, None),
        ("C3", "CarroRotate/Puertas/copiloto3", "CarroRotate/CarroQ8/piloto/piloto_3", "z", +1.538, None),
        ("C4", "CarroRotate/Puertas/copiloto4", "CarroRotate/CarroQ8/piloto/piloto_4", "z", +1.538, None),
        ("T",  "CarroRotate/Puertas/trasera",   "CarroRotate/CarroQ8/trasera",           "x", -5.182, +1.920),
    ]

    print("=== DOOR ALIGNMENT ===")
    for cid, dp, fp, axis, target_n, target_ymax in door_specs:
        d_idx = by_path[dp]
        f_idx = by_path[fp]
        fmn, fmx = bbox(gltf, parent, f_idx, only_panel=False)
        pmn, pmx = bbox(gltf, parent, d_idx, only_panel=True)

        if axis == "z":
            fcx = (fmn[0] + fmx[0]) * 0.5
            pcx = (pmn[0] + pmx[0]) * 0.5
            cur_z = (pmn[2] + pmx[2]) * 0.5
            dw = [fcx - pcx, 0.0, target_n - cur_z]
        else:
            fcz = (fmn[2] + fmx[2]) * 0.5
            pcz = (pmn[2] + pmx[2]) * 0.5
            cur_x = (pmn[0] + pmx[0]) * 0.5
            dy = (target_ymax - pmx[1]) if target_ymax is not None else 0.0
            dw = [target_n - cur_x, dy, fcz - pcz]

        dl = world_delta_to_puertas_local(dw)
        t = list(nodes[d_idx].get("translation", [0.0, 0.0, 0.0]))
        nodes[d_idx]["translation"] = [t[0] + dl[0], t[1] + dl[1], t[2] + dl[2]]

        amn, amx = bbox(gltf, parent, d_idx, only_panel=True)
        print(
            f"  {cid:2s}: before=({pmn[0]:+.3f}..{pmx[0]:+.3f}, {pmn[1]:+.3f}..{pmx[1]:+.3f}, {pmn[2]:+.3f}..{pmx[2]:+.3f})"
            f" -> after=({amn[0]:+.3f}..{amx[0]:+.3f}, {amn[1]:+.3f}..{amx[1]:+.3f}, {amn[2]:+.3f}..{amx[2]:+.3f})"
        )

    # 3. Restore curtain stripes (web_Metal, web_AmarilloCarro, web_NegroCarro) and rear Escudo
    for mi in range(3, 11):
        prims = gltf["meshes"][mi]["primitives"]
        prims[0]["material"] = 32  # web_Metal
        prims[1]["material"] = 37  # web_AmarilloCarro
        prims[2]["material"] = 40  # web_NegroCarro

    gltf["meshes"][11]["primitives"][0]["material"] = 1  # Escudo

    # 4. Fix Halligan (mat[25]) which had no baseColorFactor or texture (rendered stark white)
    halligan_mat = gltf["materials"][25]
    assert halligan_mat.get("name") == "Halligan"
    halligan_mat["pbrMetallicRoughness"] = {
        "baseColorFactor": [0.35, 0.37, 0.40, 1.0],
        "metallicFactor": 0.85,
        "roughnessFactor": 0.42,
    }

    # Pack new GLB
    json_bytes = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "
    bin_pad = (-len(bin_payload)) % 4
    bin_padded = bin_payload + (b"\x00" * bin_pad)

    new_total = 12 + 8 + len(json_bytes) + 8 + len(bin_padded)
    out = bytearray()
    out += struct.pack("<III", 0x46546C67, 2, new_total)
    out += struct.pack("<II", len(json_bytes), 0x4E4F534A)
    out += json_bytes
    out += struct.pack("<II", len(bin_padded), 0x004E4942)
    out += bin_padded

    with open(OUT_GLB, "wb") as f:
        f.write(out)
    print(f"Wrote {OUT_GLB} ({len(out)} bytes)")


if __name__ == "__main__":
    main()
