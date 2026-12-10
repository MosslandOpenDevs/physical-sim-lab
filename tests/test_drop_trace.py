import csv
import io
import math
import unittest

from scripts.run_drop_test import DEFAULT_SCENE, run


class DropTraceTest(unittest.TestCase):
    def test_contact_and_pose_are_sampled_at_the_same_time(self):
        timestep = 0.001
        trace = io.StringIO()
        result = run(DEFAULT_SCENE, 2.0, timestep, trace)
        trace.seek(0)
        rows = list(csv.DictReader(trace))

        self.assertTrue(result["passed"])
        self.assertEqual(len(rows), 2001)
        self.assertEqual(float(rows[0]["time_s"]), 0.0)
        self.assertEqual(float(rows[-1]["time_s"]), 2.0)
        self.assertEqual(float(rows[-1]["center_z_m"]), result["final_center_z_m"])

        gravity = abs(result["gravity_m_s2"][2])
        release_z = result["initial_center_z_m"]
        rest_z = result["expected_rest_center_z_m"]
        free_fall_time = math.sqrt(2 * (release_z - rest_z) / gravity)
        first_contact = next(i for i, row in enumerate(rows) if int(row["contact_count"]))
        impact = rows[first_contact]
        self.assertEqual(float(impact["time_s"]), result["first_contact_time_s"])
        self.assertGreaterEqual(float(impact["time_s"]), free_fall_time)
        self.assertLess(float(impact["time_s"]), free_fall_time + timestep)
        pre_impact = rows[first_contact - 1]
        self.assertEqual(pre_impact["min_contact_distance_m"], "")
        self.assertAlmostEqual(
            float(pre_impact["vertical_velocity_m_s"]),
            -gravity * float(pre_impact["time_s"]),
            places=5,
        )
        self.assertAlmostEqual(
            float(impact["min_contact_distance_m"]),
            float(impact["center_z_m"]) - rest_z,
            places=6,
        )


if __name__ == "__main__":
    unittest.main()
