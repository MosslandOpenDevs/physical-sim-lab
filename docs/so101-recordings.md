# Replaying an SO-101 transfer

Use [Scan video](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html?trial=2&lang=en) to run the region detector on both camera views again. The fast initial view uses stored regions. A rescan reads only the joint values from the sample log and recomputes image regions from the decoded MP4. Chroma conversion and compression can move the edges of a region by a few pixels. Counts near a visibility threshold can change with the decoder.

## Local inputs

Open **Format and sample files** for a matching pair. Supply both files in the same tab. No upload is performed. Use a single transfer with one red cube and the same arrangement of cameras, arm, table and bin. Masking both views or switching to the fixed camera alone reruns the state estimator.

| Input | Required values |
|---|---|
| Video | MP4 up to 150 MB, 1 to 30 seconds, constant 30 fps. Two synchronized 640 × 480 images side by side, fixed on the left, wrist on the right. |
| Time base | One row per video frame starting at 0. Trim the video and sensor streams together. |
| Joint log | UTF-8 CSV or JSON, up to 1 MiB. Five positions in the range −100 to 100 followed by jaw opening from 0 to 100 percent. |
| CSV | `frame,j1,j2,j3,j4,j5,gripper` with no omitted or duplicated frame numbers. |
| JSON | `rate` of 30 and a `frames` array. Each entry must have a `joints` array of six numbers. Recorded boxes and proposed events are ignored. |

A successful length check cannot detect an offset between two recordings of the same duration. Verify time alignment and the location of the bin in the fixed view before interpreting the results. The JSON download is an analysis report. Retain the video and joint input for another run.

## What the evidence supports

1. The [image detector](../web/public/motion/scan-block.mjs) filters red regions independently in each view. It withholds the position when the two largest eligible regions are similar in size.
2. The [motion estimator](../web/public/motion/grasp-model.mjs) compares jaw closure with the preceding aperture and checks that the tool tip is near the starting region. A stable region between the jaws sets a local reference in the wrist image. During brief occlusion at contact the last fixed-camera observation at the origin can contribute for up to eight frames at 30 Hz.
3. A lift requires the tool to rise while the fixed-camera region leaves the starting position. A wrist region can support parts of the subsequent route when the arm obscures the fixed camera. With both views missing the trajectory has a gap.
4. A smaller release movement needs additional evidence. The wrist region must shift and shrink while the fixed view sees the block inside the bin near the predicted tip for two consecutive frames. The resting point is checked separately over twelve consecutive fixed-camera observations within four pixels of their median. A resting point alone cannot establish an uninterrupted trajectory.

The display uses nominal link dimensions from the [SO-101 robot description](https://github.com/TheRobotStudio/SO-ARM100/blob/main/Simulation/SO101/so101_new_calib.urdf). Units are approximate millimetres with Z up. There is no per-unit encoder calibration, measured depth, contact force or impact time. The estimated descent is illustrative. Logging and analysis run entirely in the browser. No commands are sent to a robot.

## Recordings and reproducibility

The bundled recordings are episodes 0–3 from [Z0217, SO101 Pick Cube Dataset](https://huggingface.co/datasets/Z0217/so101-pick-cube-dataset/tree/b9561855e37f51239ef81539744063e2039aacea), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The camera images are joined, muted and re-encoded. The logs contain normalized servo readings and extracted image regions. Keep the attribution with derivatives of these recordings. The dataset consists of successful demonstrations. A replay checks recognition of the sequence under that setup and provides no estimate of the false positive rate on real failed grasps.

Run `node --test web/motion.test.js` for the signal, ambiguity and occlusion checks.
