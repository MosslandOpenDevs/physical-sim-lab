# Mossland Physical Simulation Lab

Small, reproducible experiments with OpenUSD physics scenes.

## Drop test

The first scene contains a static floor and a 0.5 kg cube placed 0.6 m above it, with Z-up coordinates and Earth gravity. The expected behavior is a fall followed by contact with the floor.

Verify the authored scene with OpenUSD Python bindings:

```sh
python -m pip install usd-core
python scripts/check_scene.py
```

The check covers units, gravity, collision and rigid-body schemas, and block mass. The expected motion is documented for a future runtime check in a physics-enabled simulator.
