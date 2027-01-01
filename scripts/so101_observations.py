"""Extract SO-101 samples from four local Z0217 recordings.

Input files come from the revision in web/public/motion/data/credits.json.
Use meta/episodes/chunk-000/file-000.parquet (--episodes), the first data
shard (--state) and the first observation.images.fixed and .handeye videos.
Use the original frames to avoid a second pass of colour compression.
"""

import argparse
import json
import math
from pathlib import Path

import cv2
import duckdb
import numpy as np


def region(image, wrist):
    """Return the largest red candidate as [cx, cy, area, left, top, w, h]."""
    if image.shape != (480, 640, 3):
        raise ValueError("The regions of interest assume 640 by 480 frames")
    h, s, v = cv2.split(cv2.cvtColor(image, cv2.COLOR_BGR2HSV))
    red = (((h < 11) | (h > 171)) & (s > 87) & (v > 48)).astype(np.uint8)
    if not wrist:
        red[282:] = 0
    red = cv2.morphologyEx(red, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    red = cv2.morphologyEx(red, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    contours, _ = cv2.findContours(red, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for blob in sorted(contours, key=cv2.contourArea, reverse=True):
        area = cv2.contourArea(blob)
        x, y, w, height = cv2.boundingRect(blob)
        if area < (580 if wrist else 48) or min(w, height) < 5:
            continue
        if wrist and (x + w < 78 or x > 560):
            continue
        moments = cv2.moments(blob)
        center = [round(np.float64(moments[k] / moments["m00"]), 1) for k in ("m10", "m01")]
        return [*center, int(area), x, y, w, height]
    return None


def recording(path):
    stream = cv2.VideoCapture(str(path))
    try:
        if not stream.isOpened() or abs(stream.get(cv2.CAP_PROP_FPS) - 30) > .01:
            raise ValueError("Expected 30 fps")
        while True:
            ok, frame = stream.read()
            if not ok:
                raise ValueError("Truncated camera stream")
            yield frame
    finally:
        stream.release()


def records(episodes, state):
    config = {"threads": 2, "autoinstall_known_extensions": "false",
              "autoload_known_extensions": "false"}
    with duckdb.connect(":memory:", config=config) as db:
        items = db.execute(
            'SELECT episode_index, length, dataset_from_index, dataset_to_index, '
            '"videos/observation.images.fixed/from_timestamp", '
            '"videos/observation.images.handeye/from_timestamp" '
            'FROM read_parquet(?) ORDER BY episode_index LIMIT 4', [str(episodes)]
        ).fetchall()
        if len(items) != 4:
            raise ValueError("Expected four takes")
        samples = db.execute(
            'SELECT episode_index, frame_index, timestamp, "observation.state" '
            'FROM read_parquet(?) ORDER BY "index" LIMIT ?', [str(state), items[-1][3]]
        ).fetchall()
    offset = 0
    for expected, (index, length, first, end, fixed, wrist) in enumerate(items):
        if (index != expected or first != offset or length != end - first or end > len(samples)
                or first != round(30 * fixed) or first != round(30 * wrist)):
            raise ValueError("Camera and joint records have different starting frames")
        values = []
        for i, (episode, frame, time, joints) in enumerate(samples[first:end]):
            if episode != index or i != frame or abs(time - i / 30) > .0001:
                raise ValueError("Frame alignment check failed")
            if len(joints) != 6 or not all(map(math.isfinite, joints)):
                raise ValueError("Six servo readings are required")
            values.append(np.round(joints, 3).tolist())
        yield index, values
        offset = end


def extract(args):
    fixed, wrist = recording(args.fixed), recording(args.handeye)
    args.out.mkdir(exist_ok=False, parents=True)
    try:
        for index, positions in records(args.episodes, args.state):
            rows = [{"joints": p, "fixed": region(next(fixed), False),
                     "wrist": region(next(wrist), True)} for p in positions]
            data = {"episode": index, "rate": 30, "frames": rows}
            target = args.out / f"take-{index + 1}.json"
            target.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n",
                              encoding="utf-8")
            print(target.name, len(rows))
    finally:
        fixed.close()
        wrist.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("episodes", "state", "fixed", "handeye", "out"):
        parser.add_argument("--" + key, type=Path, required=True)
    options = parser.parse_args()
    for path in (options.episodes, options.state, options.fixed, options.handeye):
        if not path.is_file():
            parser.error("Expected local files")
    cv2.setNumThreads(2)
    extract(options)
