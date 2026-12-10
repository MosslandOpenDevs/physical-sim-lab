# Mossland Physical Simulation Lab

Small, reproducible OpenUSD physics experiments.

[![OpenUSD drop test](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/workflows/drop-test.yml/badge.svg)](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/workflows/drop-test.yml)

## Run the 3D demo

**[Open the drop test in MuJoCo Live](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/drop-test.xml)**. Physics and rendering run in the browser. Use the viewer's play and pause controls to watch the drop, reset to return the cube to its starting height, and drag or scroll to change the view. The [viewer documentation](https://mujoco.readthedocs.io/en/4.1.0/studio/web_viewers.html) describes supported browsers and model loading.

The browser loads [the MJCF export](scenes/drop-test.xml) of [the OpenUSD source](scenes/drop-test.usda). The headless check and browser export share the same model generator. CI regenerates the browser model and compares it with the committed copy.

```sh
.venv/bin/python scripts/run_drop_test.py --export-mjcf scenes/drop-test.xml
```

```mermaid
flowchart LR
    USD[OpenUSD scene] --> Inspect[Structure check]
    USD --> Adapter[USD-to-runtime adapter]
    Adapter --> Sim[MuJoCo simulation]
    Sim --> Motion[Fall]
    Motion --> Contact[Floor contact]
    Contact --> Rest[Stable rest]
    Inspect --> Pass{Verified}
    Rest --> Pass
```

## Implemented experiment

`scenes/drop-test.usda` defines a Z-up, meter/kilogram scene with Earth gravity, a static floor, and a 0.5 kg cube. The cube starts at a center height of 0.6 m and has 0.2 m sides.

```text
                 Z ↑
                   │   ┌──────────┐  center = 0.600 m
                   │   │ 0.5 kg   │  size   = 0.200 m
                   │   └──────────┘
                   │
    z = 0.000 m ───┼════════════════  floor top
                   │████████████████  static collider
```

| Authored property | Value |
| --- | ---: |
| Up axis | Z |
| Length unit | 1 meter |
| Mass unit | 1 kilogram |
| Gravity | (0, 0, −9.81) m/s² |
| Cube mass | 0.5 kg |
| Cube side | 0.2 m |
| Initial cube center | 0.6 m |

Two checks are included:

- `scripts/check_scene.py` verifies the authored OpenUSD units, gravity, collision APIs, rigid-body API, and mass.
- `scripts/run_drop_test.py` translates this stage into two MuJoCo box colliders and steps the model headlessly. It checks that the cube falls, contacts the floor, and comes to rest near the geometric resting height.

```mermaid
sequenceDiagram
    participant U as USD stage
    participant A as Adapter
    participant M as MuJoCo
    participant V as Validator
    U->>A: gravity, transforms, size, mass
    A->>M: static and dynamic box bodies
    loop At each sampled state
        M->>M: integrate and refresh collision geometry
        M-->>V: synchronized height, velocity, contacts
    end
    V->>V: verify fall + contact + rest
```

## Reproduce

The checks use Python 3.11, OpenUSD Python bindings and MuJoCo.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/check_scene.py
.venv/bin/python scripts/run_drop_test.py
.venv/bin/python -m unittest discover -s tests -v
```

## Verified results

All three runs passed on macOS 27.2.1 (arm64) with Python 3.11.14, `usd-core` 26.8, and MuJoCo 4.1.0. Each starts at 0.600 m and runs for 2.000 s. The geometric resting center is 0.100 m.

![Measured center height, vertical velocity and signed contact distance for three rigid-body drop runs](docs/drop-contact.svg)

| Integrator step | Contact time constant | First contact | Lowest center height | Deepest overlap | Final center height | Run record |
| ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1.0 ms | 20 ms | 0.3200 s | 0.077924 m | 22.08 mm | 0.099892 m | [Baseline](results/drop-test.json) |
| 0.5 ms | 20 ms | 0.3195 s | 0.077329 m | 22.67 mm | 0.099892 m | [Half step](results/drop-test-half-step.json) |
| 0.5 ms | 10 ms | 0.3195 s | 0.088502 m | 11.50 mm | 0.099973 m | [Stiffer contact](results/drop-test-stiffer-contact.json) |

Ideal free fall over the 0.500 m gap predicts first contact at about 0.3193 s. Halving the integration step changed the measured maximum overlap by 0.60 mm. At a fixed 0.5 ms step, halving the contact time constant reduced maximum overlap by about 49%. The transient overlap is consistent with the compliance in the simulator's [contact model](https://mujoco.readthedocs.io/en/4.1.0/modeling.html#solver-parameters).

The runner samples pose and velocity at each state and recomputes collision detection for that same pose. It reports the minimum signed distance among cube–floor contacts. Negative distances represent overlap, and the CSV field is empty when the collision detector reports no contacts for that pair.

The pass criteria are a drop of more than 0.1 m, contact after release and at the final step, a final height within 2 mm of the geometric resting height, and final linear and angular speeds below 0.01 m/s and 0.01 rad/s respectively. The overlap sweep measures sensitivity to the configured contact model. The adapter covers this two-box scene, and the measurements characterize the simulated contact.

## Regenerate the figure

Use the same environment as above. This creates the CSV and JSON files in a temporary directory and regenerates the README figure.

```sh
trace_dir=$(mktemp -d)
.venv/bin/python scripts/run_drop_test.py \
  --csv "$trace_dir/baseline.csv" --output "$trace_dir/baseline.json"
.venv/bin/python scripts/run_drop_test.py --timestep 0.0005 \
  --csv "$trace_dir/half-step.csv" --output "$trace_dir/half-step.json"
.venv/bin/python scripts/run_drop_test.py --timestep 0.0005 --contact-time-constant 0.01 \
  --csv "$trace_dir/stiffer.csv" --output "$trace_dir/stiffer.json"
.venv/bin/python -m pip install matplotlib==3.10.9
.venv/bin/python scripts/plot_drop_trace.py \
  --trace "$trace_dir/baseline.csv" "1 ms step / 20 ms contact" \
  --trace "$trace_dir/half-step.csv" "0.5 ms step / 20 ms contact" \
  --trace "$trace_dir/stiffer.csv" "0.5 ms step / 10 ms contact" \
  --output docs/drop-contact.svg
```
