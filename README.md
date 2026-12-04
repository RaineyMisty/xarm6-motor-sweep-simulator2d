# xArm 6 · J2/J3/J5 Planar Preview

[中文（主文档）](README_zh.md) | English translation

Double-click `index.html` to use the tool offline. The left column shows the robot arm, the middle column contains a 20×20 J2/J3 grid without point numbers and the J5 levels, and the right column lets you select and inspect action paths. J1, J4, and J6 stay at 0°.

The program divides the joint ranges from `xarm6_gripper.xml` into 20 levels per joint. It computes forward kinematics from the MJCF hierarchy, joint positions, and joint axes. The arm and gripper outline support points in `data/model_data.js` come from the original STL meshes, so their lengths and widths come from the model rather than hand-drawn proportions. The left view projects onto the world X–Z plane and shows the J5 joint center, the TCP, and the approximate lowest height of moving parts.

The initial view shows the MuJoCo model's zero-angle pose (the XML specifies no initial keyframe or joint qpos). This pose does not correspond to any of the 20 grid levels, so neither the J2/J3 grid nor the J5 column has a selection outline at startup. Tapping a grid cell selects its discrete J2/J3 pose; holding the left mouse button or dragging a finger turns the whole grid into a continuous J2/J3 coordinate surface, interpolating joint angles between cells and skipping intermediate targets when swiped quickly. Clicking J5 changes only J5. Unselected joints remain at zero angle. Scrolling over the arm view, grid, or J5 column adjusts J5 one level at a time: scroll up toward the top of the list and down toward the bottom. The first scroll starts from the J5 level closest to zero angle. Scrolling over the mapping table on the right moves through action steps continuously, one row per wheel notch. When the target pose changes, `src/motion_interpolation.js` inserts animation frames between the current displayed angles and the target angles. Faster drags shorten the transition, which always follows the latest pointer position. The initial zero pose appears immediately. Interpolation is for visualization only: it does not model real motor speed or dynamic collisions at intermediate poses. A black outline alone marks the current selection. J5 levels map to physical angles in reverse order: level 19 is about -97°, and level 0 is about 180°.

Once “Show trajectory” below the grid is enabled, red dots above the arm drawing record the gripper TCP position in the X–Z plane on every frame. Dot spacing reflects the apparent motion speed. “Hide trajectory” hides it and pauses recording; enabling it again starts a new segment from the current pose. “Clear trajectory” removes the saved path and, if recording is enabled, starts again from the current pose.

## Ball Toy

The yellow ball in the left view is a separate two-dimensional physics toy. Gravity acts on it, and it bounces off the floor and the left and right walls; there is no ceiling. Hold the left mouse button or a finger on the J2/J3 grid to keep the magnet active; release to turn it off and throw the ball. Attraction becomes noticeable only when the ball is within about 0.14 m of the gripper TCP and rises sharply up close. Once caught, the ball follows the gripper. Pushing the gripper about 0.08 m below the floor forces it to detach; lifting it again can reattach the ball while the grid remains pressed. On release, the ball velocity comes from its actual displacement over the last few held frames divided by elapsed time. This short-window average has no gameplay speed cap, so different swing speeds produce different heights. Invalid timing, stale samples, and implausible position jumps are filtered. Right-click has no simulation action for now. The top-left display shows the ball's clearance above the floor and its best free-flight height. When a rising ball crosses 1200 mm and sets a new record, a tilted yellow badge appears immediately. Its number climbs with the ball, freezes at the peak, and remains for about 2.4 seconds. The ball does not collide with the arm's physical geometry.

The ball field's side boundaries follow the arm canvas edges. The floor stays level except for matching small rounded corners within about 0.08 m of each wall, keeping the ball out of the sharp corners. There is no long slope behind the base on the left.

## Mobile Portrait

On a phone in portrait orientation, the arm view and action controls share the top row, while the J2/J3 grid and J5 column take the larger lower area. Touch and drag across the grid to change the pose continuously while holding the magnet, then lift the finger to throw the ball. Mapping opens the full-width mapping table. Desktop landscape keeps the three-column layout.

## Project Layout

- `index.html`: Offline page entry point.
- `src/`: Page interaction, kinematics, ball physics, and grid analysis code.
- `data/`: Geometry and collision data generated from the model.
- `actions/`: Separate action preset files.
- `experiments/`: Copyable Node experiment example.
- `scripts/`: Scripts that regenerate data from the MuJoCo model.
- `tests/`: Node tests; `genomes/`: Saved genome files.

## Action Paths

Action 1 records the 58 green cells in the lower half of the height map, row by row from row 10 to row 19, left to right within each row. Action 2 is an experimental four-layer fan-shaped path and is selected by default. Each action lives in a separate file in the `actions` folder. The page reads these files but does not create or edit actions through the interface. Clicking a cell in the middle grid only previews the arm pose. Holding the left mouse button and dragging across cells switches the J2/J3 pose with the pointer until release. Dragging does not change an action file or J5. The right column shows `n 0 0 -> J3 0 J2` using the same numbers as the middle grid. Action 2's first-step `J5 → 10` change is shown separately, and the corresponding cell has a blue top border. Clicking a mapping row restores that step's J5 level. Focus the table and press Ctrl+C to copy the mapping with grid-label numbers and J5-change comments. The mouse wheel scrolls continuously one row at a time, arrow keys move one row, and Page Up/Down scrolls by the viewport height; no scrollbar is shown.

The “Play action” button on the right plays cells in action-file order from step 0. It waits for J2/J3 interpolation before advancing; a step that explicitly changes J5 also waits for J5 to reach its target. Action 1 keeps the current J5 level; Action 2 sets J5 to 10 on its first step and then keeps that level. During playback, the mapping table scrolls automatically and highlights the current step. The 0.5×, 1×, and 2× controls beside Play action set slow, normal, and fast action playback; 1× is the default. Changing speed during playback immediately adjusts the remaining time of the current move and does not change manual J5 wheel speed. Scrolling J5 during playback changes J5 without stopping the action or restarting J2/J3 interpolation. Press the button again to stop. Manually clicking the grid, J5, or a mapping row, or changing the preset, also stops playback.

The grid is recomputed for the current J5 angle; initially it uses J5 = 0 radians. Cells whose moving geometry has a lowest point at `Z ≤ 0` are red. Cells visited by the selected action are green and show action step numbers starting at 0. If an action revisits a cell, the cell shows its first step number and a hover reveals all step numbers. When an action cell touches the ground, it keeps its green fill and gains a red inner outline. A manually selected cell has only a black outline. This ground-contact check is an approximation of model geometry, not a MuJoCo dynamic collision result.

Cells with a self-collision warning are filled red and overlaid with two red diagonals forming an `×`, distinguishing them from ground-contact-only red cells. Action step numbers and the current black outline remain visible. Grid calculations and caching are in `src/grid_analysis.js`; the specific self-collision check is in `src/self_collision.js` and is marked for later review. The current check reads the original model's `*_vhacd.obj` collision meshes, tests overlap between convex pieces, and skips adjacent links. It is not equivalent to MuJoCo contact solving. To revise the algorithm later, edit only the self-collision module. Hover over a cell to see the parts currently detected.

`actions/action1.js` and `actions/action2.js` are independent explicit tables. A file's `[J3,J2]` entries are internal indices used for calculation. The right column displays and copies the middle grid's labels, obtained by converting each joint with `19 − internal index`. For example, `[4,10]` in a file appears as `J3=15,J2=9` on the grid. To change J5, use `[J3,J2,J5]` for a step; subsequent steps keep the most recently specified J5 level. J5 numbers are not reversed. Action 2 explicitly sets J5 = 10 at step 0. To add an action, create a file of the same structure under `actions` and add its `script` tag to `index.html`. The dropdown is generated automatically from the loaded action files.

## Rationale for Action 2

Action 2 is an explicit path assembled piece by piece in the specified order. It currently has 39 steps, numbered 0–38. Steps 0–10 form the opening segment. Steps 11–12 are displayed grid coordinates `(1,0,17) → (3,0,17)`. Steps 13–28 continue through selected grid cells. After the latest changes, steps 29–33 are `(8,0,14) → (9,0,12) → (9,0,14) → (11,0,10) → (12,0,12)`. Steps 34–38 are `(15,0,9) → (15,0,7) → (15,0,5) → (15,0,3) → (15,0,2)`. Each tuple is a displayed grid coordinate in `J3,0,J2` order; it is converted back to internal indices when written to the action file. J5 is set to 10 on the first step. This path is still being refined and has not received a complete continuity or collision check.

## Quick Experiment Interface

`src/simulator.js` is a standalone calculation module. The browser page and Node scripts share the same level mapping and forward kinematics. Copy `experiments/experiment.js` to write a new experiment, then run `node experiments/experiment.js 15`. You do not need to start the web page or install dependencies.

```js
const model = require('./data/model_data');
const sim = require('./src/simulator').createSimulator(model);
const one = sim.pose({j2: 10, j3: 10, j5: 15}, {includeParts: false});
const home = sim.poseRadians(); // Initial MuJoCo zero-angle pose
const byPoint = sim.fromPoint(211, 15, {includeParts: false});
const rows = sim.sweep(15); // 400 points, ordered by point number 1–400
```

The `j2` and `j3` arguments are internal selector indices (0–19); `displayedLevels` contains the levels shown on the page. Their orders are reversed. The `j5` argument matches the displayed number, but its mapping to physical angle is reversed. Each result contains `point`, `levels`, `displayedLevels`, `radians`, `joints`, `sites`, `j5Height`, `tcpHeight`, and `minMovingZ`. Lengths and heights are in meters; angles are in radians. `pose` includes drawing `parts` by default; batch `sweep` omits them automatically. Point numbers match the height map: the top-left cell is 20 and the top-right cell is 1. Run `node tests/test_simulator.js` to check the mapping and interface.

## Updating the Model

If the MuJoCo model or STL meshes change, run the following commands in this folder:

```powershell
node .\scripts\build_model_data.js "C:\Users\tingx\.feagi\my_experiments\xarm6_no_bun\model\xarm6_gripper.xml"
node .\scripts\build_collision_data.js "C:\Users\tingx\.feagi\my_experiments\xarm6_no_bun\model\xarm6_gripper.xml"
```

These commands regenerate `data/model_data.js` and `data/collision_data.js`. Refresh the page to see the updated geometry and collision data. Node.js is required for regeneration; ordinary use in the browser needs no dependency installation or running server.

## Scope

This is an instantaneous geometric forward-kinematics preview. The support points in `data/model_data.js` approximate the STL outlines. Lowest-point and self-collision markings are static geometry warnings, not complete MuJoCo contact detection. The page also does not simulate gravity, actuator torque, controller tracking, trajectory continuity, or physical contact. The original height map records J5 height after actual MuJoCo execution. If its values differ from this preview, check whether the controller reached its target, encountered a collision, or settled into a different configuration. Do not use this preview alone to declare a green region executable.
