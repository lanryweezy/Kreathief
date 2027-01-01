#!/usr/bin/env python3
"""
GPU Neural Matting & Quadrant Slicer for Kreathief 100 3D Mascots (Nano Banana 3).

Reads a manifest JSON of 25 2x2 NB3 studio character sheets (100 mascots),
finds the exact white-gutter valley between quadrants (so no ear, tail, or shoe
is ever clipped), runs cached `briaai/RMBG-1.4` on CUDA GPU for studio-grade
alpha matting + white-halo edge decontamination + dust island removal, exports
centered 512x512 RGBA WebP cutouts into `public/images/studio-2026/`, and builds
four 5x5 dark-checkerboard QA contact sheets for visual inspection.
"""

import importlib
import json
import os
import sys
import time
import types
import cv2
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT_DIR = os.path.join(ROOT, 'public', 'images', 'studio-2026')


def find_split_coord(gray: np.ndarray, axis: int) -> int:
    """Find the whitest gutter line near the midpoint along axis (0=horizontal row, 1=vertical col)."""
    size = gray.shape[axis]
    lo = int(size * 0.42)
    hi = int(size * 0.58)
    # Score each row/col by how many non-white pixels (<242) it contains
    non_white = (gray < 242).astype(np.int32)
    if axis == 0:
        profile = non_white[lo:hi, :].sum(axis=1)
    else:
        profile = non_white[:, lo:hi].sum(axis=0)
    # Prefer valleys with 0 non-white pixels closest to exact center
    min_val = int(profile.min())
    candidates = np.where(profile == min_val)[0] + lo
    center = size // 2
    best = int(candidates[np.argmin(np.abs(candidates - center))])
    return best


def slice_2x2_sheet(pil_rgb: Image.Image):
    """Slice a 2x2 white-background sheet into [TL, TR, BL, BR] crops using white-gutter detection."""
    arr = np.array(pil_rgb)
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    split_y = find_split_coord(gray, axis=0)
    split_x = find_split_coord(gray, axis=1)
    h, w = arr.shape[:2]

    # Small padding around each quadrant crop onto pure white so RMBG-1.4 never sees border touches
    quads = [
        arr[0:split_y, 0:split_x],
        arr[0:split_y, split_x:w],
        arr[split_y:h, 0:split_x],
        arr[split_y:h, split_x:w],
    ]
    padded = []
    for q in quads:
        qh, qw = q.shape[:2]
        pad = 24
        canvas = np.full((qh + pad * 2, qw + pad * 2, 3), 255, dtype=np.uint8)
        canvas[pad:pad + qh, pad:pad + qw] = q
        padded.append(Image.fromarray(canvas, mode='RGB'))
    return padded, (split_x, split_y)


def load_rmbg14(device: torch.device):
    import glob
    print(f'[RMBG-1.4] Loading cached briaai/RMBG-1.4 on {device} ...', flush=True)
    snap_glob = os.path.join(
        os.path.expanduser('~'),
        '.cache', 'huggingface', 'hub', 'models--briaai--RMBG-1.4', 'snapshots', '*',
    )
    snaps = sorted(glob.glob(snap_glob))
    if not snaps:
        raise FileNotFoundError(f'No cached RMBG-1.4 snapshot found at {snap_glob}')
    snap = snaps[-1]
    pkg = types.ModuleType('_rmbg14_pkg')
    pkg.__path__ = [snap]
    sys.modules['_rmbg14_pkg'] = pkg
    mod = importlib.import_module('_rmbg14_pkg.briarmbg')
    model = mod.BriaRMBG()
    pt_path = os.path.join(snap, 'pytorch_model.bin')
    st_path = os.path.join(snap, 'model.safetensors')
    if os.path.exists(st_path):
        from safetensors.torch import load_file
        state = load_file(st_path, device='cpu')
    else:
        state = torch.load(pt_path, map_location='cpu', weights_only=True)
    model.load_state_dict(state, strict=False)
    model.to(device)
    model.eval()
    return model


def infer_rmbg_alpha(model, pil_rgb: Image.Image, device: torch.device) -> np.ndarray:
    w, h = pil_rgb.size
    arr = np.array(pil_rgb).astype(np.float32) / 255.0
    tensor = torch.from_numpy(arr).permute(2, 0, 1).unsqueeze(0).to(device)
    resized = F.interpolate(tensor, size=(1024, 1024), mode='bilinear', align_corners=False)
    normed = (resized - 0.5) / 1.0
    with torch.inference_mode():
        out = model(normed)
        # RMBG-1.4 returns ([d0, d1, ...], [features...])
        pred = out[0][0] if isinstance(out, (tuple, list)) else out
        if isinstance(pred, (tuple, list)):
            pred = pred[0]
        pred = F.interpolate(pred, size=(h, w), mode='bilinear', align_corners=False)
        ma = pred.max()
        mi = pred.min()
        mask = (pred - mi) / torch.clamp(ma - mi, min=1e-6)
        alpha = mask.squeeze().clamp(0.0, 1.0).cpu().numpy()
    return alpha


def decontaminate_white_bg(rgb: np.ndarray, alpha: np.ndarray):
    a = np.where(alpha < 0.05, 0.0, alpha)
    a = np.where(a > 0.96, 1.0, a)
    rgb_f = rgb.astype(np.float32)
    semi = (a > 0.0) & (a < 0.96)
    out_rgb = rgb_f.copy()
    if np.any(semi):
        a_s = a[semi][:, None]
        # Remove white (#FFFFFF) background halo from semi-transparent anti-aliased edges
        out_rgb[semi] = np.clip((rgb_f[semi] - (1.0 - a_s) * 255.0) / np.maximum(a_s, 0.32), 0.0, 255.0)
    return np.clip(out_rgb, 0, 255).astype(np.uint8), a


def clean_dust_islands(alpha_u8: np.ndarray, min_area_ratio: float = 0.002):
    binary = (alpha_u8 > 28).astype(np.uint8)
    min_px = max(32, int(binary.shape[0] * binary.shape[1] * min_area_ratio))
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(binary, connectivity=8)
    keep = np.zeros_like(binary, dtype=bool)
    kept = 0
    for lbl in range(1, num_labels):
        if stats[lbl, cv2.CC_STAT_AREA] >= min_px:
            keep |= (labels == lbl)
            kept += 1
    return np.where(keep, alpha_u8, 0).astype(np.uint8), kept


def make_square_rgba(rgba: np.ndarray, size: int = 512, pad_ratio: float = 0.05) -> np.ndarray:
    ch, cw = rgba.shape[:2]
    inner = int(round(size * (1.0 - 2.0 * pad_ratio)))
    scale = min(inner / max(cw, 1), inner / max(ch, 1))
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    f = rgba.astype(np.float32)
    af = f[:, :, 3:4] / 255.0
    pm = np.dstack([f[:, :, :3] * af, f[:, :, 3:4]])
    rs = cv2.resize(pm, (nw, nh), interpolation=cv2.INTER_AREA if scale < 1.0 else cv2.INTER_CUBIC)
    ra = np.clip(rs[:, :, 3:4], 0.0, 255.0)
    unpm = np.where(ra > 1.0, np.clip(rs[:, :, :3] / np.maximum(ra / 255.0, 1e-4), 0.0, 255.0), 0.0)
    canvas = np.zeros((size, size, 4), dtype=np.uint8)
    ox, oy = (size - nw) // 2, (size - nh) // 2
    canvas[oy:oy + nh, ox:ox + nw] = np.dstack([unpm, ra]).astype(np.uint8)
    return canvas


def build_qa_sheet(pack_id: str, items: list, out_path: str):
    cols, tile, pad, label_h = 5, 220, 12, 26
    rows = (len(items) + cols - 1) // cols
    sheet_w = cols * tile + (cols + 1) * pad
    sheet_h = rows * (tile + label_h) + (rows + 1) * pad
    sheet = Image.new('RGB', (sheet_w, sheet_h), (18, 18, 22))
    draw = ImageDraw.Draw(sheet)

    # Prebuild dark checkerboard tile
    checker = np.zeros((tile, tile, 3), dtype=np.uint8)
    sq = 14
    for y in range(tile):
        for x in range(tile):
            v = 34 if ((x // sq) + (y // sq)) % 2 == 0 else 46
            checker[y, x] = (v, v, v + 4)
    checker_pil = Image.fromarray(checker, mode='RGB')

    for idx, item in enumerate(items):
        r, c = divmod(idx, cols)
        ox = pad + c * (tile + pad)
        oy = pad + r * (tile + label_h + pad)
        cell = checker_pil.copy()
        im = Image.open(item['out_path']).convert('RGBA').resize((tile - 12, tile - 12), Image.Resampling.LANCZOS)
        cell.paste(im, (6, 6), im)
        sheet.paste(cell, (ox, oy))
        label = f"{idx + 1:02d}. {item['name'][:26]}"
        draw.text((ox + 2, oy + tile + 5), label, fill=(230, 230, 236))

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    sheet.save(out_path, format='JPEG', quality=88)
    print(f'[QA] Saved {out_path} ({len(items)} mascots)', flush=True)


def main():
    if len(sys.argv) < 2:
        print('Usage: python scripts/matte-nb3-mascots.py <manifest.json> [qa_dir]')
        sys.exit(1)

    manifest_path = sys.argv[1]
    qa_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'tmp_mascot_qa')
    manifest = json.load(open(manifest_path, 'r', encoding='utf-8'))

    os.makedirs(OUT_DIR, exist_ok=True)
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    model = load_rmbg14(device)

    t0 = time.time()
    pack_buckets = {}
    qc_issues = []
    total = 0

    for sheet_idx, sheet in enumerate(manifest['sheets'], 1):
        src_path = sheet['sheet_path']
        if not os.path.exists(src_path):
            raise FileNotFoundError(f'Missing sheet {sheet_idx}: {src_path}')
        pil_rgb = Image.open(src_path).convert('RGB')
        quads, split_xy = slice_2x2_sheet(pil_rgb)
        if len(sheet['items']) != 4:
            raise ValueError(f'Sheet {sheet_idx} must have 4 items')

        for q_idx, item in enumerate(sheet['items']):
            if item.get('skip'):
                continue
            q_pil = quads[q_idx]
            rgb = np.array(q_pil)
            alpha = infer_rmbg_alpha(model, q_pil, device)
            clean_rgb, clean_alpha = decontaminate_white_bg(rgb, alpha)
            alpha_u8 = np.clip(np.round(clean_alpha * 255.0), 0, 255).astype(np.uint8)
            cleaned_u8, kept_islands = clean_dust_islands(alpha_u8)

            nz = np.where(cleaned_u8 > 10)
            if len(nz[0]) < 100:
                qc_issues.append((item['id'], 'empty_mask'))
                continue

            alpha_ratio = float((cleaned_u8 > 24).mean())
            if alpha_ratio < 0.06 or alpha_ratio > 0.90:
                qc_issues.append((item['id'], f'alpha_ratio={alpha_ratio:.3f}'))

            rgba = np.dstack([clean_rgb, cleaned_u8])
            cropped = rgba[int(nz[0].min()):int(nz[0].max()) + 1, int(nz[1].min()):int(nz[1].max()) + 1]
            sq512 = make_square_rgba(cropped, size=512, pad_ratio=0.05)

            out_path = os.path.join(OUT_DIR, f"{item['id']}.webp")
            Image.fromarray(sq512, mode='RGBA').save(out_path, format='WEBP', quality=92, method=4)
            total += 1
            pack_buckets.setdefault(item['pack_id'], []).append({**item, 'out_path': out_path})

        if sheet_idx % 5 == 0 or sheet_idx == len(manifest['sheets']):
            print(f'[{sheet_idx}/{len(manifest["sheets"])}] Matted {total} mascots in {time.time() - t0:.1f}s (split={split_xy})', flush=True)

    for pack_id, items in pack_buckets.items():
        build_qa_sheet(pack_id, items, os.path.join(qa_dir, f'qa_{pack_id}.jpg'))

    print(f'DONE: {total} transparent 512x512 WebP mascots written to {OUT_DIR} in {time.time() - t0:.1f}s')
    if qc_issues:
        print('QC WARNINGS:', qc_issues)
    else:
        print('QC CHECK: 0 warnings across all cutouts!')


if __name__ == '__main__':
    main()
