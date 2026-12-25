<h1 align="center">Humanoit</h1>

<p align="center">Shape, dress and animate 3D characters in your browser.</p>

[![A character’s eyes follow the cursor in Humanoit’s eye motion editor](docs/images/eye-motion.webp)][demo]

<div align="center">

**[▶ Watch the full demo (1:16)][demo]** · [Open the editor](https://humanoit.dev/)

[![Code license MIT](https://img.shields.io/badge/code-MIT-388160?style=flat-square)](LICENSE)
[![Editor built with Three.js](https://img.shields.io/badge/editor-Three.js-c47352?style=flat-square)](#your-first-character)
[![Desktop Chrome and Edge](https://img.shields.io/badge/desktop-Chrome_%C2%B7_Edge-496eaa?style=flat-square)](#run-locally)
[![Node.js 22.12 or newer](https://img.shields.io/badge/Node.js-22.12%2B-567846?style=flat-square)](#run-locally)
[![GLB and OBJ export](https://img.shields.io/badge/export-GLB_%C2%B7_OBJ-82609d?style=flat-square)](#save-and-export)

[![Donate any amount via Stripe](https://img.shields.io/badge/Donate-any_amount-46672f?style=for-the-badge)](https://humanoit.dev/donate)

[Run locally](#run-locally) · [First character](#your-first-character) · [Editor guide](docs/editor.md) · [Export](#save-and-export) · [Contribute](CONTRIBUTING.md)

</div>

[demo]: https://video.twimg.com/amplify_video/2133211746189922305/vid/avc1/1920x1080/_6E1hlqokYXMovEn.mp4

## Three creative workflows. One browser tab.

Think of the body and face controls in **MetaHuman Creator**, the strand grooming tools in **Ornatrix** and the pattern-based clothing design in **Marvelous Designer**. Humanoit brings these workflows together in one open-source 3D editor.

Sculpt a smile. Comb and trim individual locks of hair. Draw a 2D pattern, sew the panels together and simulate how the fabric drapes. Then change the character’s proportions and check the fit again without moving files between apps.

**One character. One project. One editor.**

<p align="center">
<a href="docs/images/iris.webp"><img src="docs/images/iris.webp" width="32%" alt="A blue-grey iris, individual lashes and reflections along the lower eyelid"></a>
<a href="docs/images/ribbon.webp"><img src="docs/images/ribbon.webp" width="21.6%" alt="A dark ribbon tied in a bow just above the knee"></a>
<a href="docs/images/stance.webp"><img src="docs/images/stance.webp" width="24%" alt="A relaxed stance with one foot turned slightly outward and soft shadows on the floor"></a>
<a href="docs/images/tiptoe.webp"><img src="docs/images/tiptoe.webp" width="17.2%" alt="Side view of a raised heel with the toes flexed against the floor"></a>
</p>

The editor runs in desktop Chrome or Edge. **Humanoit Companion is required**, even for the first character. It prepares the character files on your computer and runs optional tools such as [cloth simulation](docs/companion.md#optional-models-and-solvers). You choose where to save your projects.

## Run locally

Use **Node.js 22.12 or newer**. From the repository root, run

```sh
npm ci
npm run dev
```

Open [localhost:5848/editor](http://localhost:5848/editor). The first setup downloads up to about **186 MB** of editor files, plus the installer and any missing tools. No AI account is required.

1. **Start Companion.** Review **Show command**, copy the Terminal or PowerShell command and run it in a second terminal. Leave it open. If Companion is already running, go straight to **Connect**.
2. **Connect and download.** Verify the editor address in the approval window, choose **Allow connection**, review the listed packages and terms, then choose **Download**.
3. Choose your Projects folder from **Open** or **Save As**. With **Remember this connection** enabled, Humanoit reconnects until you choose **Disconnect** in **Settings → Integrations → Companion**. If Companion stops, use the same command to start the installed copy.

[First launch and troubleshooting](docs/editor.md#first-launch) · [System requirements](docs/packages.md#what-a-new-computer-still-needs) · [What runs locally](docs/companion.md#what-runs-where)

To run the editor straight from source with the packages already present in `~/Humanoit` (no Companion download):

```sh
node node_modules/vite/bin/vite.js --mode development
```

Open [127.0.0.1:5848/editor.html](http://127.0.0.1:5848/editor.html). Packages, worker assets and the AI gateway are served from the same loopback origin. If a desktop download manager such as IDM is hooked into your browser, it treats `.bin` package requests as downloads even when a query string follows. In dev mode only, the client asks for `.bin`/`.zip` package URLs with a trailing slash and the Vite middleware maps them back to the real files; production URLs are unchanged.

## AI assistant (optional, bring your own API key)

The local editor has a docked AI assistant that can read the current character and, when you allow it, operate the editor for you. Click **AI 助手** in the top bar. Without a configured key the panel still opens and points you to **API 设置**.

- **Providers.** Use the DeepSeek preset (`https://api.deepseek.com`, `deepseek-chat`), an OpenRouter preset, or any OpenAI-compatible Chat Completions endpoint (custom base URL and model name). Temperature is configurable.
- **Key storage.** The key is sent once to the local server and kept in `Humanoit/ai-assistant.json` under your local app data folder (for example `%LOCALAPPDATA%\Humanoit\ai-assistant.json`). It is never returned to the browser, and the settings dialog can clear it. Requests go from the local server straight to the provider you chose.
- **Permissions.** By default the assistant may read the editor state and change controls. Turn off *allow the assistant to operate the editor* in API settings for read-only inspection. Capture and project-file proposals are off until enabled.
- **Validated edits.** Control changes go through the same command layer and value validation as manual edits; the tool result reports every applied or rejected field.

## 人偶工坊 · 桌面版（单 exe，全中文）

仓库根目录的 `人偶工坊.exe`（与 `desktop\publish\HumanoitStudio.exe` 为同一文件）是 Windows x64 的单文件桌面程序（约 126 MB）：自包含 .NET 8 运行时、Node 服务端、人偶编辑器与 62 MB 桌面载荷，无需安装 Node 或 .NET，只需系统自带或已安装的 **WebView2 Runtime**（Windows 11 与多数 Windows 10 已内置，内核随 Edge 自动更新）。双击即可运行；首次启动会在 `%LOCALAPPDATA%\HumanoitStudio\app\1.0.0` 解出运行文件（约 1–2 秒），之后启动直接复用；重新构建后载荷的 SHA-256 变化会自动触发重新解压，无需手工清目录。角色包仍在 `%USERPROFILE%\Humanoit`，AI Key 仍在 `%LOCALAPPDATA%\Humanoit\ai-assistant.json`。

窗口布局：**左侧**为固定的实时预览（全身渲染 + 当前体型/脸型/身高/胖瘦摘要）；**顶部**为实时属性滑块（身高、胖瘦、肌肉量、女性化、脸宽、脸长，拖动松手即应用，可撤销）与操作按钮（撤销、重做、保存、导出图片、录制视频、AI 助手、模板库、设置）；**中间**是内嵌的 Edge WebView2 浏览器，显示完整原版编辑器（已整体汉化）；**右侧**是 5×5 身材模板矩阵与 5×5 脸型模板矩阵，点击任意格子立即套用并可撤销；**右下角**是 AI 助手对话框。

- **身材模板矩阵（25 个）**：行 = 身高（娇小 148 → 玲珑 156 → 匀称 166 → 高挑 176 → 修长 186 cm），列 = 体型（清瘦 → 苗条 → 匀称 → 丰润 → 丰腴），每格一个命名模板（如「白桦」「山茶」），一次写入身高、体脂、肌肉、肩宽、胸围、腰围、臀围、腿围、颈围等比例；数据在 `src/data/templates.js`（`bodyTemplateValues`）。
- **脸型模板矩阵（25 个）**：行 = 脸长（俏短 → 偏短 → 标准 → 偏长 → 长雅），列 = 脸宽（窄瘦 → 清瘦 → 标准 → 圆润 → 丰满），每格一个命名模板（如「清柳」「兰草」一类），调整脸宽、下颌宽、颧骨、面颊饱满度、太阳穴、嘴宽、鼻宽、下巴宽、眼宽与眼距；数据在同一文件（`faceTemplateValues`）。AI 助手也能通过 `humanoit_list_templates` 与 `humanoit_apply_template` 工具自行套用。
- **AI 助手**：对话框支持文字输入、**图片输入**（点「图片」选一张人像或全身照，压缩后随消息发给支持视觉的模型）与**语音输入**（点「语音输入」，使用 Edge/WebView2 的 Web Speech 识别，中文普通话；需联网与麦克风权限）。模型结合当前角色状态与图像比例估算身高/体重比例与脸型，先套用最接近的身材 + 脸型模板，再微调控制项并汇报所用估算依据。需要先在 API 设置里配置服务商、接口地址、模型与 Key；图片分析需选择支持视觉的模型。
- **导出图片**：可选 1024 / 2048 / 3840 像素与透明背景（PNG Alpha），来自编辑器真实渲染管线；桌面版直接保存到 `文档\人偶工坊导出`（重名自动加序号，无需另存为对话框），完成后窗口右下角提示完整路径。
- **录制视频**：可选时长 4 / 6 / 8 / 10 秒、帧率 24 / 30 fps，可勾选环绕人偶旋转 360°；采用**逐帧离线编码**（Canvas → WebCodecs VP9 → 内置 WebM 封装器，`src/studio-app/webm.js`），按帧索引渲染，不依赖实时帧率，因此慢机器也只是等待更久，不会丢帧或产出空文件；输出 `.webm`（VP9，可用 Edge 直接播放或导入剪辑软件）。录制中可取消。
- **设置**：界面语言（中文 / English，实时切换，工作台与内嵌编辑器同步）、打开 AI 接口设置、语音输入与图片输入开关。界面默认全中文；未在词典中的动态文案会按词表逐词翻译，主要面板（属性、模板、AI、导出、设置、服装、RF、身体、脸型等）均有完整译文。
- **文件格式与保存**：项目保存走编辑器原有 `.hwproj`；导出与编辑仍各有独立逻辑，AI 操作同样经过命令层的范围校验，工具结果会逐项汇报已应用/被拒绝的字段。

### 从源码重新构建桌面版

```powershell
# 1) 构建前端（必须用 development 模式：直连本机 /api 中间件，无需 Companion）
node node_modules/vite/bin/vite.js build --mode development
# 2) 重打桌面载荷（dist、public、services、node 运行时、node_modules 最小集、内嵌 node.exe）
powershell.exe -NoProfile -ExecutionPolicy Bypass -File desktop\build-payload.ps1
# 3) 发布单文件 exe（需要 .NET 8 SDK）
dotnet publish desktop\HumanoitStudio\HumanoitStudio.csproj -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o desktop\publish
```

桌面壳代码在 `desktop/HumanoitStudio/Program.cs`（WinForms 窗口、载荷解压、拉起内置 Node 服务、WebView2 初始化、WebMessage 导出落盘与完成提示）；内置服务在 `desktop/server.mjs`（纯 Node HTTP，直接挂载 `services/` 下的各 Vite 插件中间件与 `deploy/ai-assistant.mjs`，静态服务 `dist/`）。内置 Node 通过 `HUMANOIT_PARENT_PID` 看门狗感知桌面壳退出（正常关闭或强杀后 2–3 秒内自动退出），不会残留后台进程。每次修改前端后需重打载荷并重新发布；修改壳或载荷后启动过的旧进程需先退出（窗口右上角关闭会同时结束内置 Node 服务）。

桌面版端到端验证脚本：`desktop/e2e-studio.cjs`（先用 `PORT=5890 node desktop/server.mjs` 启动测试服务，再 `node desktop/e2e-studio.cjs`；Playwright 以无头 Chromium 对同一份 `dist` 验证：加载、模板套用、滑块、PNG 导出、录制 WebM、中文覆盖率、AI 图片+模板工具），截图输出到桌面临时目录 `humanoit-e2e`。语音识别依赖联网的 Web Speech 与麦克风、图片分析依赖支持视觉的模型，这两项需要在真实桌面上配置好服务后人工确认。

### 发型、服装与最近一次验证（2026-12-20）

- **发型模板**：工作台「发型」页提供 36 个一键发型（15 个基础款 + 9 个移植自「魔偶_美发造型人偶」的参数化造型 + 12 个进阶沙龙款），每个发型格子都带一张由人偶实时渲染的预览缩略图（`public/hair-templates/<id>.jpg`），并支持叠加 8 种卷度类型；数据在 `src/data/hair-templates.js`，点击立即套用且可撤销。发型只写发型/卷度相关控制项，不会改动身材与脸型模板的绑定。
- **身材—脸型联动**：滑块手势（身高 / 胖瘦）会按 `src/data/linkage.js` 联动头身比、脸宽、下颌、颧骨、面颊等参数；点击模板后的滑块微调会解除该维度模板的绑定并显示「自定义」。
- **服装布料烘焙（NeDO）**：衣服试穿/垂坠需要本地布料运行时 `%USERPROFILE%\Humanoit\Runtimes\cloth-bake`（包含 `source`、`venv`、`metal`；`venv` 内是 numpy 等 Python 依赖）。运行时缺失时服装区显示 Fit unavailable，其它功能不受影响。极端体型（例如体脂滑块拉到 2.5 后穿连帽衫）首轮可能出现三角穿插，`scripts/cloth-bake/solve.py` 会自动增大布料余量并重试（最多 3 轮，实测约 60–90 秒后成功）；体脂 0–2.2 以及身高 150 cm 的连帽衫烘焙均已验证可一次成功。
- **最近一次端到端验证**：`desktop/e2e-studio.cjs` 对打包 exe 的内嵌服务 21/21 通过（25 身材 + 25 脸型模板、36 发型缩略图加载、滑块联动、撤销重做、PNG 导出、WebM 视频导出、中英文切换、编辑器全中文审计 0 残留、AI 抽屉与设置）；`desktop/e2e-studio-ext.cjs` 对同一服务 13/13 通过（36 发型 + 缩略图 + 8 卷度、发型套用、胖瘦联动、顶栏 AI 文本与图片请求经本地 mock LLM、`humanoit_inspect` 工具真实执行、语音入口在无麦克风时给出中文提示）。复现扩展验证：先运行 `node desktop/e2e-ai-mock.cjs`（监听 127.0.0.1:18999），再运行 `BASE=http://127.0.0.1:<端口> node desktop/e2e-studio-ext.cjs`；脚本会把 AI 配置临时指向本地 mock，结束时恢复原配置（包括清除测试用 Key）。
- **需真实环境人工确认**：语音识别依赖联网 Web Speech 与麦克风权限；图片 → 人模的真实效果依赖所选多模态模型；NeDO 布料实机烘焙耗时随 CPU 变化。

### 模板库从哪里来？——本地参数化，不是下载来的

- **没有外部下载源**：身材、脸型、发型、卷度模板全部是内置的**参数化预设数据**——身材/脸型在 `src/data/templates.js`，发型/卷度在 `src/data/hair-templates.js`。套用一个模板 = 把一组经过校验的控件数值/发型滑块数值写入 3D 人偶引擎，由引擎实时重建人偶；不依赖云端模板库，也不需要联网下载。想新增或调整模板，直接改这两个数据文件即可（发型模板的参数范围会被 `tests/hair-templates.test.mjs` 校验）。
- **发型模板的来路**：36 款 = 15 个原创基础款 + 9 个从本机另一项目「魔偶_美发造型人偶」（`06_美发/魔偶_美发造型人偶/js/app.js` 的命名造型参数）移植的造型 + 12 个本次新增的进阶沙龙款（狼尾短发、挂耳短发、空气刘海内扣、公主切、中分直发、低马尾、双麻花辫、羊毛卷长发、复古手推波浪、少年感碎发、沙滩松弛卷、一刀切波波）。「魔偶」的头发是程序化生成的参数，没有独立发型模型文件，所以移植的是它的造型参数，并在本编辑器里重新映射为「刀型 cut + finish 滑块」。
- **发型模板图**：`docs/发型模板图/` 下有 36 张单款图（`01-超短寸头.jpg` … `36-一刀切波波.jpg`）、一张 `00-发型模板总览.jpg`（6×6 展墙）与一张 `01-卷度类型总览.jpg`（8 种卷度统一套在「黑长直」上）。每张图都是 `desktop/make-hair-gallery.cjs` 打开真实人偶、逐款套用发型后用 2048px 透明 PNG 导出并裁剪成 4:5 头肩人像（480×600 JPEG，暖色影棚底）。工作台「发型」页格子里显示的 `public/hair-templates/<id>.jpg` 就是同一批缩略图；缺图的格子会自动回退成纯文字。
- **重新生成模板图**：先起本地服务（`node node_modules/vite/bin/vite.js --mode development`，默认 `http://127.0.0.1:5848`），再运行 `node desktop/make-hair-gallery.cjs`（软件渲染下约 20–25 分钟渲染全部 44 张）。支持 `BASE=<服务地址>`、`ONLY=silk-floor,hime`（只重渲染指定款）与 `SHEETS_ONLY=1`（不重渲染，只用现有缩略图重建总览图）；`node desktop/check-gallery-image.cjs <jpg 路径…>` 可输出分区明暗统计做程序化质检。

## Your first character

Start a new **Petite** project. In **Body → Params**, pin **Height** and adjust another measurement. Press <kbd>F</kbd> to frame the body, then hold <kbd>Alt</kbd> and drag to orbit. Each image below opens at full size.

For a stylized character, choose **Explore Templates → Anime**. The [illustrated character guide](docs/editor.md#start-with-anime) covers applying the body and face separately, fitting a drawing set and changing the renderer.

<table>
<tr>
<td width="50%" valign="top">
<a href="docs/images/face.webp"><img src="docs/images/face.webp" alt="Face sculpting landmarks with the nose tip selected" width="100%"></a>
<br><b>01 · Sculpt the face</b>
<p>In <b>Face → Sculpt</b>, turn on <b>Markers</b>. Drag the nose tip, then hold <kbd>Shift</kbd> and drag to change its depth. Try <b>Expression → Smile</b> to check the result.</p>
</td>
<td width="50%" valign="top">
<a href="docs/images/hair.webp"><img src="docs/images/hair.webp" alt="Using the Tint brush to paint violet streaks into a blue bob" width="100%"></a>
<br><b>02 · Groom the hair</b>
<p>Choose <b>Shadow Blonde · Layered Waves</b> in <b>Hair → Hairstyle</b>. Open <b>Edit hairstyle → Edit</b>, select <b>Strands → Tint</b> and choose an accent color. Click a lock to add a streak.</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="docs/images/pattern.webp"><img src="docs/images/pattern.webp" alt="Front and back pattern panels beside the fitted 3D skirt and its pleat controls" width="100%"></a>
<br><b>03 · Edit a garment pattern</b>
<p>In <b>Clothing → Library</b>, add the <b>Foldover sweater</b> and <b>Knife-pleated skirt</b>. In <b>Outfit</b>, select the skirt and open <b>Pattern</b> to edit the panels. Select the sweater to <a href="docs/images/clothing.webp">change its color</a> under <b>Material → Dye</b>.</p>
</td>
<td width="50%" valign="top">
<a href="docs/images/hand.webp"><img src="docs/images/hand.webp" alt="Hand wireframe with a measurement following the middle finger from the wrist to the fingertip" width="100%"></a>
<br><b>04 · Check the proportions</b>
<p>Choose <b>Hands → Pose → Fan</b>. In <b>Measure</b>, select <b>Wrist to tip · chain</b> and turn on <b>Show guide</b>. Switch to <b>Wireframe</b> to see where the measurement runs.</p>
</td>
</tr>
</table>

To see your character move, open **Animation → Library** and play **Idle**. Pause and choose **Keep this frame** to keep editing the pose, or press <kbd>Esc</kbd> to restore the original pose.

## Save and export

Save the editable project first. Then choose **Export** in the top bar.

| Choose | Result |
| --- | --- |
| Editable project | A `.humanoit` file you can reopen with the wardrobe and character settings intact |
| Rigged model | A GLB in the current pose with the visible wardrobe |
| Animation rig | A neutral GLB with clips selected in **Pose → Rigging** |
| Surface model | An OBJ of the posed geometry |
| Measurements | A CSV of targets, fitted values and slider bounds |
| Viewport image | A PNG from the current camera |

See the [editor guide](docs/editor.md) for shortcuts, cloth previews, texture maps and rig setup. Check the [terms for the assets you use](LICENSES.md) before sharing a project or export.

## Development

- **Test without character files** with `npm run test:public`. Run `npm test` for the full suite with local packages.
- **Explore the code** in the [editor](src/app/), [hair tools](src/hair-studio/), [clothing tools](src/clothing/), [Companion](companion/) and [package catalog](services/package-catalog.mjs).
- **Find or move local files.** Everything Companion installs or downloads stays in `~/Humanoit`, or in `HUMANOIT_HOME` if set. Projects and provider keys keep their own locations. See [where Companion keeps files](docs/companion.md#where-companion-keeps-files).
- **Host the editor or connect an assistant** using the [browser and MCP guide](docs/browser-and-mcp.md). The [Companion guide](docs/companion.md) covers native tools and hardware support.
- **Report a bug or send a change** using the [contribution guide](CONTRIBUTING.md). Please [report security issues privately](SECURITY.md).

## License and credits

Created and maintained by [Avetis Zakharyan](AUTHORS). Humanoit’s original code, documentation and three Soft Porcelain v1 texture maps use the [MIT License](LICENSE). Keep the copyright and permission notices in copies or substantial portions of the software or maps. A visible credit such as “Based on Humanoit by Avetis Zakharyan” is welcome and optional.

[Third-party components and assets](LICENSES.md) have their own terms. The editor lists them under **About Humanoit → Licenses and credits**.
