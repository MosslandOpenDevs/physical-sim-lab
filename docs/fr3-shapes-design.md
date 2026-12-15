# FR3 · Test a controller on a new socket

[Machine-readable design](../web/public/lab/shapes/protocol.json) · [Existing contact probe](fr3-probe.md) · [Input transfer study](fr3-transfer.md) · [Direct regression baseline](fr3-step.md)

## Question and scope

Does adding a six-axis wrist measurement change the number of successful insertions more after exploratory demonstrations than after straight demonstrations? The two factors follow the experimental question in [FINEST, Zhang et al., 2026](https://arxiv.org/abs/2612.04960). We test a small supervised correction model on a simulated FR3 with a box plug. This is an independent task with a fixed probing schedule, one learned 2D correction and one retry. The model does not learn a complete motion policy. The study does not reproduce the paper’s benchmark, training corpus or hardware results.

We fixed this design before fitting the new models. It is a repository protocol, with no external registration. The original square bore and arm controller have been explored in earlier experiments. All three evaluation grids are public.

## Geometry and partition

The plug is 10 × 10 × 40 mm. Four physical box walls extend from z = 0 to z = 30 mm in the local socket frame. Opposite face pairs have horizontal unit normals at the following angles to x.

| Family | First pair | Second pair | Contact geometry |
| --- | ---: | ---: | --- |
| Square | 0° | 90° | Plug faces parallel to the walls |
| Diamond | 45° | 135° | Plug corners face all four walls |
| Skew | 0° | 60° | One parallel pair and one oblique pair |

For a unit normal `n`, the inside face lies `5 (|nx| + |ny|) + c` mm from the socket center. A centered plug has clearance `c` along each wall normal. The different apertures have different areas and lateral tolerances. Equal normal clearance does not imply equal difficulty. Positive x means the plug starts to the right of the socket center.

Each of three folds trains on two families and tests on every setting of the third. A training episode, its reflected counterpart and every observation within them have one group ID. The split excludes the whole family, including both clearances, before fitting the scaler and model. Neither model selection nor early stopping uses held-out outcomes. A 48-run timing and geometry check uses separate offsets with y = 0.23 mm and known corrections. No pilot frame enters a fit or score.

## Demonstrations and observation budget

- For each family and each of two normal clearances, generate 256 points using the base-2 and base-3 radical inverses for the first 256 distinct mirror pairs, starting at index 1. Scale each coordinate into [−3.8, 3.8] mm and reflect both axes together. Use exactly the same 512 points for each demonstration path. The **2,048 demonstrations per fit** include both training families and both clearances. Keep all examples, including failures of the scripted correction.
- Start at rest, command the same seven-joint arm every 2 ms, and integrate at 250 µs. Sample the initial six-axis wrist offset at rest. From 1.880 to 2.120 s keep the same axial schedule. The straight path has no lateral motion. The probe path visits +x, +y, −x, −y at 1.2 mm and returns to center. Both paths retract and then apply a scripted shift equal to the negative fixture offset. The target is available only during training and reference checks.
- The 25 readings at 10 ms intervals include seven joint tracking errors in mrad, seven angular velocities in rad/s and the six wrist channels in N and N·mm. A joint-only model has all six wrist columns set to zero before fitting or transforming data. All four conditions use exactly 500 input positions. They omit object coordinates, family, clearance, time step, seed, fault flag and contact labels. The clock starts at the same fixed time even with the wrist masked.
- Independently fit each of four models per fold and seed. Use the same initialized layers and shuffle schedule across conditions for the seed. Standardize from the training set, clip at ±6, apply three hidden SiLU layers of widths 128, 96 and 64, and regress x and y in mm by mean squared error. AdamW uses batches of 128 for 64 epochs with cosine decay from 0.001 to 0.00008 and weight decay 0.0001. Use the final epoch. Limit each output to ±5 mm. Seeds are 1731, 17 and 37.
- At evaluation, all four models receive a common trajectory prefix. Predict once from the window, complete withdrawal by 2.300 s, shift by 2.460 s, reinsert and finish at 4 s. A 50 ms freeze repeats the 2.070 s wrist value for the last five samples only. It is a software intervention on the input. Raw physics and joint observations are retained. Joint-only commands and measurements must remain identical with and without the freeze.

**Design check before simulation.** The first 256 indices yielded only 508 distinct offsets after reflection. Index 6 reflects 5 and 7 reflects 4. We kept the earlier index in each pair and continued to indices 257 and 258. The split checker rejects duplicate offsets and any shared training/test family in a fold. This correction was made before the pilot or any training.

## Endpoint and comparisons

The primary block uses the probe path at 250 µs. Every block has 3 families × 9 signed x offsets × 2 clearances × 2 signal states × 3 seeds × 4 models = **1,296 rows**. Test y is zero. Pair rows at identical family, clearance, offset, signal state and seed. The three seeds repeat the same 54 physical settings. The joint-only freeze rows are duplicate controls. Count neither the repeated seeds nor these checks as new independent fixtures.

The plug seats when its tip center reaches at least 24 mm and its occupied cross-section inside the socket stays within all four inside faces. Clip the oriented box to the 0–30 mm slab and test every included vertex and every edge intersection at either end. A successful hold requires seating at all 101 samples from 3.800 to 4.000 s inclusive. Track depth, signed minimum normal clearance, final continuous hold time, a late loss of seating, and which criterion fails at the end.

For normal sensing, calculate the change in the number of holds when adding the wrist channels for each demonstration path. Subtract the change after straight demonstrations from the change after exploratory demonstrations. Report both gains and losses at the same settings, the interaction by family and seed, and the same quantities during the freeze. Pair the force measurements before comparing them. Report the nearest-rank P95 among **all** trials in a group, including failures. The peak sum of normal forces at the plug walls and the norm of the tared wrist force are separate quantities. Both use the common 2 ms sampling clock and can miss peaks between samples. No overload or hardware-safe threshold is assumed.

Secondary blocks reuse the weights. Integration at 500 µs and 2 ms checks sensitivity to resolution. A straight path at 250 µs checks how the result changes when the evaluation motion matches the straight demonstrations instead. A fixed zero shift and a correction using the known offset bound interpretation of the learned controllers. A known shift is a diagnostic and need not succeed under contact. Report changes in direction and failures. Illustrative replays selected after scoring do not determine the metric.
