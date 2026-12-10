import argparse
from pathlib import Path

from pxr import Usd, UsdGeom, UsdPhysics


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def main():
    default_scene = Path(__file__).resolve().parents[1] / "scenes" / "drop-test.usda"
    parser = argparse.ArgumentParser(description="Check authored OpenUSD physics schemas")
    parser.add_argument("--scene", type=Path, default=default_scene)
    scene_path = parser.parse_args().scene
    stage = Usd.Stage.Open(str(scene_path))
    require(stage.GetDefaultPrim().GetPath().pathString == "/World", "Expected /World as default prim")
    require(UsdGeom.GetStageUpAxis(stage) == UsdGeom.Tokens.z, "Expected Z-up")
    require(UsdGeom.GetStageMetersPerUnit(stage) == 1, "Expected meters")
    require(UsdPhysics.GetStageKilogramsPerUnit(stage) == 1, "Expected kilograms")

    physics = UsdPhysics.Scene.Get(stage, "/World/Physics")
    require(physics and physics.GetGravityMagnitudeAttr().Get() > 0, "Missing gravity")

    ground = stage.GetPrimAtPath("/World/Ground")
    require(ground and ground.HasAPI(UsdPhysics.CollisionAPI), "Missing ground collider")
    require(not ground.HasAPI(UsdPhysics.RigidBodyAPI), "Ground should be static")
    blocks = [stage.GetPrimAtPath("/World/TestBlock")]
    upper = stage.GetPrimAtPath("/World/UpperBlock")
    if upper:
        blocks.append(upper)
    for block in blocks:
        require(block and block.HasAPI(UsdPhysics.CollisionAPI), "Missing block collider")
        require(block.HasAPI(UsdPhysics.RigidBodyAPI), f"Expected a rigid body at {block.GetPath()}")
        require(block.HasAPI(UsdPhysics.MassAPI), f"Missing mass schema on {block.GetPath()}")
        require(UsdPhysics.MassAPI(block).GetMassAttr().Get() > 0, "Expected positive block mass")
    print(f"Scene structure verified: {scene_path.name}")


if __name__ == "__main__":
    main()
