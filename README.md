# Mossland Physical Simulation Lab

Small, reproducible OpenUSD physics experiments.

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
- `scripts/run_drop_test.py` reads those values from the USD stage, creates the corresponding MuJoCo bodies, advances the simulation, and checks that the cube falls, contacts the floor, and settles at the expected height.

```mermaid
sequenceDiagram
    participant U as USD stage
    participant A as Adapter
    participant M as MuJoCo
    participant V as Validator
    U->>A: gravity, transforms, size, mass
    A->>M: static and dynamic box bodies
    loop 1 ms steps for 2 s
        M->>M: integrate rigid-body motion
        M-->>V: pose, velocity, contacts
    end
    V->>V: verify fall + contact + rest
```

## Reproduce

Python 3.11 is the tested version.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/check_scene.py
.venv/bin/python scripts/run_drop_test.py
```

To save the machine-readable observation:

```sh
.venv/bin/python scripts/run_drop_test.py --output results/drop-test.json
```

## Verified result

The test was run headlessly on macOS arm64 with Python 3.11.14, `usd-core` 26.8, and MuJoCo 4.1.0. With a 1 ms step for 2 seconds:

- initial cube center: 0.600 m
- first floor contact: 0.320 s
- expected resting center: 0.100 m
- final cube center: 0.100 m
- final speed: below 0.01 m/s

```mermaid
timeline
    title Observed drop-test timeline
    0.000 s : Cube released at z = 0.600 m
    0.320 s : First floor contact
    2.000 s : Cube settled at z ≈ 0.100 m
```

Both the OpenUSD structure check and the runtime drop/contact check pass. The precise machine-readable output is stored in `results/drop-test.json`.
