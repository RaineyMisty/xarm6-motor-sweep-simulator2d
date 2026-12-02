# xArm 6 · J2/J3/J5 平面预览

双击 `index.html` 即可离线使用。左栏显示机械臂，中栏是无点号的 20×20 J2/J3 网格和 J5 档位，右栏选择并查看动作路径。J1、J4、J6 固定在 0°。

程序从 `xarm6_gripper.xml` 的关节范围等分出各关节的 20 个档位，用 MJCF 层级、关节位置和转轴计算正运动学。`model_data.js` 中的机械臂及夹爪轮廓支撑点取自原 STL 网格，所以长度和宽度来自模型，而非手绘比例。左侧投影到世界坐标 X–Z 平面，显示 J5 关节中心、TCP 和运动部件的近似最低高度。

初始显示 MuJoCo 模型的零角度姿态（该 XML 没有指定初始 keyframe 或关节 qpos）。它不对应任何 20 档网格点，所以初始时 J2/J3 网格和 J5 都没有选中框。点击网格只改变 J2/J3；点击 J5 只改变 J5，未选的关节保持零角度。鼠标在机械臂视图、网格或 J5 列上滚动时，可逐档调节 J5；向上滚向列表上方，向下滚向列表下方。第一次滚动从最接近零角度的 J5 档位起步，右侧映射表的滚轮仍用于翻页。目标姿态改变时，`motion_interpolation.js` 在当前显示角度与目标角度之间补帧，快速连续拖动会从当前动画姿态平滑改向；初始零位即时显示。补帧仅用于可视化，不模拟真实电机速度或中间姿态的动态碰撞。当前选中项仅用黑框标记。J5 的档位到物理角度采用反向映射：第 19 档约为 -97°，第 0 档约为 180°。

## 动作路径

动作一预设按高度图下半部 58 个绿色格记录：从第 10 行到第 19 行，每行从左到右。动作二初始为空。每个动作是 `actions` 文件夹中的独立文件，页面只读取文件，不在界面中写入或修改动作。点击中栏网格只预览机械臂姿态；按住鼠标左键跨格拖动时，机械臂随指针实时切换 J2/J3 姿态，松开即停止。拖动不会修改动作文件或 J5。右栏显示 `n 0 0 -> J3 0 J2`，不包含 J5；点击表中某行也可预览该姿态。聚焦表格后按 Ctrl+C 可复制全部映射为代码可用的坐标对数组。鼠标滚轮或 Page Up/Down 可翻页，界面不显示滚动条。

网格按当前 J5 角度重新计算，初始使用 J5=0 弧度：运动部件几何最低点 `Z ≤ 0` 的格子标红；所选动作经过的格子标绿，并显示从 0 开始的动作顺序。若动作多次经过同一格，格内显示第一次的序号，悬停可见全部序号。动作格触地时保留绿色填充，用红色内框提示；当前单击的格子仅有黑框。该触地判断是模型几何近似，不等同于 MuJoCo 动态碰撞结果。

自碰撞预警格先染红，再用两条对角线画红色 `×`，与仅触地的红格区分；动作序号和当前黑框仍保留。网格计算与缓存位于 `grid_analysis.js`，具体自碰撞判定位于 `self_collision.js`，已标记为待复核。现有判定读取原模型的 `*_vhacd.obj` 碰撞网格并检查凸块重叠，跳过相邻连杆；它尚未等价于 MuJoCo 的接触求解，后续修改算法时只需改自碰撞模块。悬停可查看当前命中的部件。

`actions/action1.js` 是动作一的显式表；`actions/action2.js` 是动作二的独立空文件。图中第 10 行、最左格对应 `J3=19, J2=10`。表里的关节档位按原图物理级别输出，与中栏反向显示的轴数字分开处理。后续添加动作时，在 `actions` 下新增同结构的文件，并在 `index.html` 中加入对应的 `script` 标签；下拉框会根据加载的动作文件自动生成。

## 快速实验接口

`simulator.js` 是独立计算模块，浏览器页面和 Node 脚本共用同一份档位映射与正运动学。复制 `experiment.js` 写新实验，然后运行 `node experiment.js 15`。无需启动网页或安装依赖。

```js
const model = require('./model_data');
const sim = require('./simulator').createSimulator(model);
const one = sim.pose({j2: 10, j3: 10, j5: 15}, {includeParts: false});
const home = sim.poseRadians(); // MuJoCo 零角度初始姿态
const byPoint = sim.fromPoint(211, 15, {includeParts: false});
const rows = sim.sweep(15); // 400 个点，按点号 1–400 排列
```

`j2` 和 `j3` 参数是内部选择器索引（0–19），`displayedLevels` 是页面上显示的档位；两者顺序相反。`j5` 参数与页面显示相同，但到物理角度的映射反向。每个结果包含 `point`、`levels`、`displayedLevels`、`radians`、`joints`、`sites`、`j5Height`、`tcpHeight`、`minMovingZ`。长度与高度均为米，角度为弧度。`pose` 默认包含绘图用 `parts`；批量 `sweep` 自动省略它。点号与高度图一致，左上角为 20，右上角为 1。运行 `node test_simulator.js` 检查映射和接口。

## 模型更新

如果 MuJoCo 模型或 STL 改动，在本文件夹运行：

```powershell
node .\build_model_data.js "C:\Users\tingx\.feagi\my_experiments\xarm6_no_bun\model\xarm6_gripper.xml"
node .\build_collision_data.js "C:\Users\tingx\.feagi\my_experiments\xarm6_no_bun\model\xarm6_gripper.xml"
```

这会重新生成 `model_data.js`，刷新页面即可看到更新后的几何体。需要 Node.js；正常浏览页面不需要安装依赖或运行服务。

## 适用范围

这是瞬时的几何正运动学预览，`model_data.js` 中的支撑点是 STL 外形的近似。最低点并非完整碰撞检测；该页面也不模拟自碰撞、重力、执行器力矩、控制跟踪、轨迹连续性或物理接触。原高度图记录的是实际 MuJoCo 执行后的 J5 高度，两个结果有差异时，值得进一步检查控制是否到位、是否碰撞或落入其他构型。不要据此直接判定绿色区域可执行。
