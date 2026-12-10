from pathlib import Path

from pxr import Usd, UsdGeom, UsdPhysics


def require(condition, message):
    if not condition:
        raise SystemExit(message)


scene_path = Path(__file__).resolve().parents[1] / "scenes" / "drop-test.usda"
stage = Usd.Stage.Open(str(scene_path))
require(stage.GetDefaultPrim().GetPath().pathString == "/World", "Expected /World as default prim")
require(UsdGeom.GetStageUpAxis(stage) == UsdGeom.Tokens.z, "Expected Z-up")
require(UsdGeom.GetStageMetersPerUnit(stage) == 1, "Expected meters")

physics = UsdPhysics.Scene.Get(stage, "/World/Physics")
require(physics and physics.GetGravityMagnitudeAttr().Get() > 0, "Missing gravity")

ground = stage.GetPrimAtPath("/World/Ground")
block = stage.GetPrimAtPath("/World/TestBlock")
for prim in (ground, block):
    require(prim and prim.HasAPI(UsdPhysics.CollisionAPI), f"Missing collider on {prim.GetPath()}")

require(not ground.HasAPI(UsdPhysics.RigidBodyAPI), "Ground should be static")
require(block.HasAPI(UsdPhysics.RigidBodyAPI), "Block should be dynamic")
require(block.HasAPI(UsdPhysics.MassAPI), "Missing mass schema")
require(UsdPhysics.MassAPI(block).GetMassAttr().Get() > 0, "Expected positive block mass")
print(f"Scene structure verified: {scene_path.name}")
