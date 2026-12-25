// 人偶工坊 · 桌面工作台前端
// 顶部：属性滑块（带 −/+ 步进）与操作按钮；中间：内嵌编辑器 iframe（唯一预览）；
// 右侧：身材 5×5、脸型 5×5、发型 8×5 三张矩阵同屏；外加入口：AI 助手、PNG 导出、视频录制、设置。
import { ZH } from './dict.js'
import { buildMap, attachTranslator } from './i18n.js'
import { muxWebM } from './webm.js'
import { hairMatrixCatalog } from '../data/hair-templates.js'
import { headProportionForHeight, buildFaceDelta, BUILD_FACE_CONTROLS } from '../data/linkage.js'
import { initSalon, loadSalonIndex, pickMatrixSalonStyles, styleTitle, SALON_PALETTE } from './salon.js'
import { initClothing } from './clothing.js'
import { initSculpt } from './sculpt.js'
import { initFacePresets, FACE_PRESETS } from './face-presets.js'

const $ = (sel, root = document) => root.querySelector(sel)
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]

const T = {
  appName: { zh: '人偶工坊', en: 'Humanoit Studio' },
  appSub: { zh: '本地人偶设计与导出工作台', en: 'Local figure design & export studio' },
  undo: { zh: '撤销', en: 'Undo' }, redo: { zh: '重做', en: 'Redo' }, save: { zh: '保存', en: 'Save' },
  exportImage: { zh: '导出图片', en: 'Export image' }, recordVideo: { zh: '录制视频', en: 'Record video' },
  aiAssistant: { zh: 'AI 助手', en: 'AI assistant' }, library: { zh: '模板库', en: 'Templates' },
  settings: { zh: '设置', en: 'Settings' }, aiTip: { zh: '打开 AI 助手对话框（可输入文字、语音或图片）', en: 'Open the AI assistant dialog (text, voice or image)' },
  libraryTip: { zh: '显示或隐藏模板库', en: 'Show or hide the template library' },
  attributes: { zh: '实时属性', en: 'Live attributes' }, attrHint: { zh: '拖动滑块或点 − / + 微调，松手即应用，可撤销', en: 'Drag a slider or tap − / + to fine-tune; release to apply — undoable' },
  stepDown: { zh: '减小', en: 'Decrease' }, stepUp: { zh: '增大', en: 'Increase' },
  viewHint: { zh: '左键平移 · 右键拖动旋转三维视角 · 滚轮缩放', en: 'Left-drag pan · Right-drag orbit in 3D · Wheel zoom' },
  clothGrabBtn: { zh: '拖拽服装', en: 'Drag fabric' },
  clothGrabTip: { zh: '直接拖拽衣服或丝袜：按住向后拉会拉伸变形，松手自然回弹；按住 Shift 松手可固定', en: 'Drag clothes or stockings directly: pull to stretch, release to rebound; hold Shift on release to pin' },
  clothGrabOn: { zh: '拖拽服装已开启：按住衣服或丝袜向后拉，松手回弹', en: 'Fabric drag on: pull clothes or stockings, release to rebound' },
  clothGrabOff: { zh: '拖拽服装已关闭', en: 'Fabric drag off' },
  clothSwayBtn: { zh: '动感人偶', en: 'Figure sway' },
  clothSwayTip: { zh: '叠加原地轻摆：肩膀、手臂与重心自然微动，衣服贴身随动，不改变当前姿势', en: 'Add a gentle in-place sway: shoulders, arms and balance move slightly while clothes follow the body, keeping your pose' },
  clothSwayOn: { zh: '动感人偶已开启：衣服会随身体自然贴合起伏', en: 'Figure sway on: worn clothes follow the moving body' },
  clothSwayOff: { zh: '动感人偶已关闭，衣物回到贴合姿态', en: 'Figure sway off: garments return to their fitted pose' },
  libBodyAxis: { zh: '竖：身高 · 横：体型', en: 'Rows: height · Cols: build' },
  libFaceAxis: { zh: '竖：脸长 · 横：脸宽', en: 'Rows: face length · Cols: face width' },
  libHairAxis: { zh: '竖：长度 · 横：卷度', en: 'Rows: length · Cols: curl' },
  libBodyRows: { zh: '身高', en: 'Height' }, libBodyCols: { zh: '体型', en: 'Build' },
  libFaceRows: { zh: '脸长', en: 'Length' }, libFaceCols: { zh: '脸宽', en: 'Width' },
  libHairRows: { zh: '长度', en: 'Length' }, libHairCols: { zh: '卷度', en: 'Curl' },
  resetView: { zh: '重置视角', en: 'Reset view' }, frontView: { zh: '正面', en: 'Front' },
  livePreview: { zh: '实时预览', en: 'Live preview' }, previewLoading: { zh: '正在准备人偶…', en: 'Preparing the figure…' },
  bodyLabel: { zh: '体型', en: 'Body' }, faceLabel: { zh: '脸型', en: 'Face' }, heightLabel: { zh: '身高', en: 'Height' }, buildLabel: { zh: '胖瘦', en: 'Build' },
  previewNote: { zh: '预览与中间编辑区实时同步。导出图片与视频均来自中间的真实人偶渲染。', en: 'The preview mirrors the editor live. Exports come from the real figure render.' },
  loadingTitle: { zh: '正在准备人偶工坊…', en: 'Preparing Humanoit Studio…' }, loadingSub: { zh: '首次加载需要几秒钟，正在读取本地角色数据', en: 'First load takes a few seconds while local character data is read.' },
  bodyTemplates: { zh: '身材模板', en: 'Body templates' }, faceTemplates: { zh: '脸型模板', en: 'Face templates' },
  hide: { zh: '收起', en: 'Hide' }, current: { zh: '当前', en: 'Current' },
  exportImageNote: { zh: '从真实人偶渲染管线导出 PNG 静帧，包含当前体型、脸型、服装与光照。', en: 'Export a PNG still from the real render pipeline with the current body, face, outfit and lighting.' },
  exportSize: { zh: '导出尺寸', en: 'Export size' }, transparentBg: { zh: '透明背景（PNG Alpha）', en: 'Transparent background (PNG alpha)' },
  cancel: { zh: '取消', en: 'Cancel' }, startExport: { zh: '导出 PNG', en: 'Export PNG' },
  recordNote: { zh: '录制人偶展示视频：环绕旋转或静止镜头，完成后导出 WebM 文件。', en: 'Record a figure showcase: orbit or static shot, exported as a WebM file.' },
  duration: { zh: '时长', en: 'Duration' }, fps: { zh: '帧率', en: 'Frame rate' }, rotate360: { zh: '环绕人偶旋转 360°', en: 'Orbit 360° around the figure' },
  recordReady: { zh: '准备就绪', en: 'Ready' }, startRecord: { zh: '开始录制', en: 'Start recording' },
  language: { zh: '界面语言', en: 'Language' },
  apiTitle: { zh: 'AI 接口（大模型 API）', en: 'AI API (LLM provider)' },
  apiNote: { zh: '填写服务商、接口地址、模型与 API Key 后，可用对话框驱动人偶调整、模板套用和图片分析。', en: 'Set provider, endpoint, model and API key to let the dialog drive the figure, templates and image analysis.' },
  openApiSettings: { zh: '打开 API 设置…', en: 'Open API settings…' },
  voiceTitle: { zh: '语音与图片输入', en: 'Voice & image input' },
  voiceNote: { zh: '启用语音输入（使用浏览器语音识别，需联网与麦克风权限）', en: 'Enable voice input (browser speech recognition; needs network + microphone)' },
  imageNote: { zh: '启用图片输入（需选用支持视觉的模型）', en: 'Enable image input (requires a vision-capable model)' },
  exportTitle: { zh: '导出', en: 'Export' },
  exportNote: { zh: '导出图片与视频时会弹出保存位置；在桌面版中默认建议保存到「文档 / 人偶工坊导出」。视频为 WebM 格式（VP9/VP8），可用 Edge 直接播放。', en: 'A save dialog appears for images and video; the desktop build suggests Documents / HumanoitStudio exports. Video is WebM (VP9/VP8) and plays in Edge.' },
  done: { zh: '完成', en: 'Done' },
  height: { zh: '身高', en: 'Height' }, build: { zh: '胖瘦', en: 'Build' }, muscle: { zh: '肌肉量', en: 'Muscle' },
  feminine: { zh: '女性化', en: 'Feminine' }, faceWidth: { zh: '脸宽', en: 'Face width' }, faceLength: { zh: '脸长', en: 'Face length' },
  custom: { zh: '自定义', en: 'Custom' }, resetDone: { zh: '视角已重置', en: 'View reset' },
  appliedBody: { zh: '已应用身材模板：', en: 'Body template applied: ' }, appliedFace: { zh: '已应用脸型模板：', en: 'Face template applied: ' },
  notReady: { zh: '编辑器尚未就绪，请稍候…', en: 'The editor is not ready yet…' },
  saved: { zh: '项目已保存', en: 'Project saved' },
  exportRendering: { zh: '正在渲染高分辨率图片…', en: 'Rendering high-resolution image…' },
  exportDone: { zh: '图片已导出', en: 'Image exported' }, exportFailed: { zh: '导出失败：', en: 'Export failed: ' },
  recording: { zh: '正在录制…', en: 'Recording…' }, recordDone: { zh: '视频已导出', en: 'Video exported' },
  recordFailed: { zh: '录制失败：', en: 'Recording failed: ' }, recordNoSupport: { zh: '当前环境不支持逐帧视频编码（需要新版 Edge / WebView2 内核）', en: 'Frame-by-frame video encoding is unavailable here (requires a recent Edge / WebView2 runtime)' },
  recordProgress: { zh: '编码中', en: 'Encoding' }, recordCancelled: { zh: '已取消录制', en: 'Recording cancelled' },
  recordStarted: { zh: '录制中，请勿切换页面…', en: 'Recording — keep this window visible…' },
  libBodyDesc: { zh: '行 = 身高（娇小 → 修长），列 = 体型（清瘦 → 丰腴）。点击任意格子立即套用，可撤销。', en: 'Rows = height (petite → towering), columns = build (slim → ample). Click a cell to apply — undoable.' },
  libFaceDesc: { zh: '行 = 脸长（俏短 → 长雅），列 = 脸宽（窄瘦 → 丰满）。点击任意格子立即套用，可撤销。', en: 'Rows = face length (short → long), columns = face width (narrow → full). Click a cell to apply — undoable.' },
  attrFaceWidthHint: { zh: '脸宽同时调整颧骨、下颌与面颊饱满度', en: 'Face width also adjusts cheekbone, jaw and cheek fullness' },
  attrFaceLengthHint: { zh: '脸长同时调整额部、鼻长与下颌高度', en: 'Face length also adjusts forehead, nose and jaw height' },
  saveFailed: { zh: '保存失败：', en: 'Save failed: ' }, aiNotConfigured: { zh: '未配置模型', en: 'Not configured' }, aiConfigured: { zh: '已配置模型', en: 'Configured' }
  , hairTemplates: { zh: '发型模板', en: 'Hair templates' }
  , hairTypes: { zh: '卷度类型', en: 'Curl types' }, hairLabel: { zh: '发型', en: 'Hair' }
  , libHairDesc: { zh: '发型模板 = 8 种长度 × 5 档卷度，共 40 款：行是长度（超短 → 及腰），列是卷度（直发 → 爆卷）。点击任意格子立即换发，可撤销。', en: '40 hair templates = 8 lengths × 5 curl levels: rows run from crop to waist, columns from straight to afro. Click a cell to apply — undoable.' }
  , appliedHair: { zh: '已应用发型模板：', en: 'Hair template applied: ' }, appliedRealHair: { zh: '已换上真实发丝发型：', en: 'Real-strand hairstyle worn: ' }, appliedCurl: { zh: '已应用卷度：', en: 'Curl type applied: ' }
  , askPlaceholder: { zh: '告诉 AI：例如「把体型调成高挑纤瘦、脸型偏长」「换成及腰·卷发」…', en: 'Tell the AI: e.g. "make the build tall and lean, face longer" or "switch to waist-length wavy hair"…' }
  , askImage: { zh: '图片', en: 'Image' }, askVoice: { zh: '语音', en: 'Voice' }, askSend: { zh: '发送', en: 'Send' }
  , askImageTip: { zh: '附加一张图片，让 AI 估算体型与脸型（需支持视觉的模型）', en: 'Attach an image so the AI can estimate build and face (vision model required)' }
  , askVoiceTip: { zh: '语音输入（使用浏览器语音识别，需联网与麦克风权限）', en: 'Voice input (browser speech recognition; network + microphone required)' }
  , askImageRemove: { zh: '移除图片', en: 'Remove image' }, askImageName: { zh: 'AI 输入图片', en: 'AI input image' }
  , askBadImage: { zh: '请选择图片文件（JPG / PNG / WebP 等）', en: 'Please choose an image file (JPG / PNG / WebP …)' }
  , askBigImage: { zh: '图片过大（超过 20MB），请换一张小一点的图片', en: 'Image is too large (over 20MB) — choose a smaller one' }
  , askVoiceUnsupported: { zh: '当前环境不支持语音识别，请使用键盘输入。', en: 'Speech recognition is not available here — please type instead.' }
  , askVoiceStalled: { zh: '语音识别未能启动，请检查麦克风权限或改用键盘输入。', en: 'Speech recognition did not start — check microphone permission or type instead.' }
  , askListening: { zh: '正在聆听…请说话', en: 'Listening… speak now' }, askVoiceError: { zh: '语音识别不可用：', en: 'Speech recognition error: ' }
  , askSent: { zh: '已发送给 AI 助手，正在思考…', en: 'Sent to the AI assistant — thinking…' }
  , askDone: { zh: 'AI 已完成本轮调整', en: 'AI finished this round' }, askFailed: { zh: '发送失败：', en: 'Send failed: ' }
  , askBusy: { zh: '思考中…', en: 'Thinking…' }
  , askNotConfigured: { zh: '尚未配置模型 API，请先打开「设置 → 打开 API 设置」', en: 'Model API is not configured yet — open Settings → Open API settings' }
  , askThinking: { zh: 'AI 正在思考…', en: 'AI is thinking…' }
  , salonBtn: { zh: '真实发型库', en: 'Hair salon' }
  , salonTip: { zh: '浏览 343 款离线真实发丝发型', en: 'Browse 343 offline hairstyles made of real strands' }
  , salonTitle: { zh: '真实发型库 · 343 款', en: 'Real hair library · 343 styles' }
  , salonSub: { zh: 'USC-HairSalon 官方免费发型包 · 本地离线 · 每款 6000 根真实发丝', en: 'Official free USC-HairSalon pack · fully offline · 6000 real strands per style' }
  , salonClose: { zh: '关闭', en: 'Close' }
  , salonLoading: { zh: '发型数据加载中…', en: 'Loading hairstyle data…' }
  , salonSaveFailed: { zh: '保存发型图失败：', en: 'Failed to save style image: ' }
  , salonHint: { zh: '左键拖动旋转 · 滚轮缩放 · 双击复位', en: 'Left-drag to rotate · Wheel to zoom · Double-click to reset' }
  , salonColor: { zh: '发色', en: 'Hair color' }
  , salonApplyTip: { zh: '把选中的真实发丝发型直接穿到人偶身上：编辑器原生发丝渲染，约 5–15 秒；右侧 8×5 发型矩阵的每一格也都是真实发丝。', en: 'Wear the selected real-strand hairstyle directly on the figure with the editor’s native strand rendering (about 5–15 s); every cell of the 8×5 hair matrix is real strands too.' }
  , salonApply: { zh: '穿到人偶身上', en: 'Wear on figure' }
  , salonSnapshotTip: { zh: '保存 900×1125 带标题的发型展示图（PNG）', en: 'Save a 900×1125 titled PNG showcase image' }
  , salonSnapshot: { zh: '保存发型图', en: 'Save style image' }
  , salonLenLabel: { zh: '长度', en: 'Length' }
  , salonCurlLabel: { zh: '卷度', en: 'Curl' }
  , clothBtn: { zh: '服装库', en: 'Wardrobe' }
  , clothTip: { zh: '浏览 8 大类 32 套内置真实服装搭配', en: 'Browse 32 built-in real-garment looks in 8 categories' }
  , clothTitle: { zh: '服装库 · 8 大类 32 套搭配', en: 'Wardrobe · 32 looks in 8 categories' }
  , clothSub: { zh: '从编辑器内置的 37 件真实版片服装中精选 · 点击即穿 · 本地离线', en: 'Selected from the 37 built-in real garment patterns · click to wear · fully offline' }
  , clothClose: { zh: '关闭', en: 'Close' }
  , clothClear: { zh: '清除全部服装', en: 'Remove all garments' }
  , clothClearTip: { zh: '移除人偶身上的全部服装层', en: 'Remove every garment layer from the mannequin' }
  , clothDone: { zh: '完成', en: 'Done' }
  , clothNote: { zh: '说明：夹克、衬衫、针织衫、短裙、牛仔裤等都是编辑器内置的三维服装求解，会随身高、体型、肌肉量变化重新拟合；裙子按设计宽松悬挂、不随体型贴合。当前版本不含棉服版型，冬装以夹克 + 长袖叠穿代替。想微调配饰或袜子，也可在编辑器自身的服装面板里继续修改。', en: 'Note: jackets, shirts, knitwear, skirts and jeans are the editor’s real 3D garment solver and refit with height, build and muscle; skirts hang loose by design and do not follow the body shape. This version has no padded-coat pattern, so winter looks layer a jacket over sleeves instead. Accessories and hosiery can be fine-tuned in the editor’s own garment panel.' }
  , sculptBtn: { zh: '细节塑形', en: 'Detail sculpt' }
  , sculptTip: { zh: '自由微调头颈、胸、腰腹、臀胯、腿、脸与手臂', en: 'Fine-tune head, bust, waist, hips, legs, face and arms' }
  , sculptTitle: { zh: '细节塑形', en: 'Detail sculpt' }
  , sculptSub: { zh: '自由微调身体每一处 · 左右对称部位联动调整 · 实时生效、可撤销', en: 'Fine-tune every part of the body · symmetric parts move together · live and undoable' }
  , sculptClose: { zh: '关闭', en: 'Close' }
  , sculptResetGroup: { zh: '本组恢复', en: 'Reset group' }
  , sculptResetGroupTip: { zh: '把本组的调节项恢复为默认值', en: 'Restore this group to default values' }
  , sculptResetAll: { zh: '全部恢复', en: 'Reset all' }
  , sculptResetAllTip: { zh: '把全部调节项恢复为默认值', en: 'Restore every control to its default value' }
  , sculptDone: { zh: '收起', en: 'Collapse' }
  , sculptDoneTip: { zh: '收起面板', en: 'Collapse panel' }
  , close: { zh: '关闭', en: 'Close' }
  , busyWait: { zh: '正在处理中，请稍候再试', en: 'Busy — please try again in a moment' }
  , faceMore: { zh: `更多脸型 · ${FACE_PRESETS.length} 款`, en: `More face shapes · ${FACE_PRESETS.length}` }
  , faceMoreTip: { zh: `${FACE_PRESETS.length} 款命名脸型预设：骨相与五官同步调整，点击即用、可撤销`, en: `${FACE_PRESETS.length} named face presets adjusting bone structure and features together — one click, undoable` }
  , facePresetTitle: { zh: `更多脸型 · ${FACE_PRESETS.length} 款`, en: `More face shapes · ${FACE_PRESETS.length}` }
  , facePresetSub: { zh: '经典骨相 / 气质风格 / 时尚轮廓 / 时尚大片 / 电影角色 · 骨相与五官同步调整 · 点击即用、可撤销', en: 'Classic bone structure / Mood & style / Trend profiles / Editorial / Cinematic characters · bone structure and features together · one click, undoable' }
  , importHelpBtn: { zh: '导入说明', en: 'Import help' }
  , importHelpTip2: { zh: '查看支持导入的文件格式与说明', en: 'See supported import formats and tips' }
  , importMaterialBtn: { zh: '导入素材', en: 'Import file' }
  , importMaterialTip: { zh: '从本机选择工程、人物数据、模型网格或发型文件导入', en: 'Choose a project, character data, mesh or hairstyle file from this computer' }
  , exportStateBtn: { zh: '导出状态', en: 'Export state' }
  , exportStateTip: { zh: '把当前人物完整状态保存为 .humanoit 文件（含体型、脸型、发型、服装与资产）', en: 'Save the complete character state as a .humanoit file (body, face, hair, outfit and assets)' }
  , importStateBtn: { zh: '导入状态', en: 'Import state' }
  , importStateTip: { zh: '选择之前导出的 .humanoit 状态文件并恢复当前人偶', en: 'Restore a previously exported .humanoit state file' }
  , importHelpTitle: { zh: '导入说明', en: 'Import help' }
  , importHelpIntro: { zh: '支持导入以下本地文件（都在本机处理，不会上传网络）：', en: 'Supported local files (all processed on this computer, never uploaded):' }
  , importHelp1: { zh: '· 工程包：.humanoit / .zip —— 完整人物状态，含体型、脸型、发型、服装与全部资产', en: '· Project bundle: .humanoit / .zip — complete character state with body, face, hair, outfit and assets' }
  , importHelp2: { zh: '· 人物数据：.json / .dna / .body / .face / .bin 等人物或身体数据', en: '· Character data: .json / .dna / .body / .face / .bin and similar creator or body data' }
  , importHelp3: { zh: '· 模型网格：.glb / .obj —— 可贴合身体或作为自定义网格（MetaHuman 模式）', en: '· Meshes: .glb / .obj — fit to the body or use as a custom mesh (MetaHuman mode)' }
  , importHelp4: { zh: '· 发型：.hair —— 真实发丝发型，130 MB 以内（MetaHuman 模式）', en: '· Hair: .hair — real-strand hairstyles up to 130 MB (MetaHuman mode)' }
  , importHelpTip: { zh: '提示：“导出状态”会保存一份完整 .humanoit 文件，之后点“导入状态”即可原样恢复当前人偶。', en: 'Tip: “Export state” saves a complete .humanoit file; use “Import state” later to restore the figure exactly.' }
  , stateExporting: { zh: '正在打包人物状态…', en: 'Packing character state…' }
  , stateExported: { zh: '人物状态已导出：', en: 'Character state exported: ' }
  , stateExportFailed: { zh: '导出状态失败：', en: 'Export state failed: ' }
  , stateImporting: { zh: '正在导入人物状态…', en: 'Importing character state…' }
  , stateImported: { zh: '人物状态已导入并恢复', en: 'Character state imported and restored' }
  , stateImportFailed: { zh: '导入状态失败：', en: 'Import state failed: ' }
  , stateImportBad: { zh: '请选择 .humanoit 或 .zip 人物状态文件', en: 'Please choose a .humanoit or .zip character state file' }
}

const state = {
  lang: localStorage.getItem('humanoit.studio.lang') || 'zh',
  bodyId: null, faceId: null, hairId: null, hair: null,
  askImage: null, asking: false, listening: false,
  values: {}, applied: {}, ready: false, recording: false, exporting: false, applying: false,
  grab: false, sway: false,
  catalog: null, salonIndex: null, hairReal: {},
  prefs: {
    voice: localStorage.getItem('humanoit.studio.voice') !== '0',
    images: localStorage.getItem('humanoit.studio.images') !== '0'
  }
}
const t = key => (T[key] && T[key][state.lang]) || (T[key] && T[key].zh) || key
const iframe = $('#editor')
const bridge = () => { try { return iframe.contentWindow.__humanoitStudio } catch { return null } }
let i18nMap = null
let stopI18n = null
let salonUI = null
let clothingUI = null
let sculptUI = null
let facePresetsUI = null

// ---------- 试衣动效：直接拖衣与原地轻摆 ----------
let swayRaf = 0
let swayLast = 0
let swayTime = 0
function swayFrame(now) {
  swayRaf = 0
  if (!state.sway || state.recording || !state.ready) return
  const b = bridge()
  if (!b) return
  const elapsed = swayLast ? (now - swayLast) / 1000 : 1 / 30
  if (swayLast && elapsed < 1 / 32) {
    swayRaf = requestAnimationFrame(swayFrame)
    return
  }
  const dt = Math.max(1 / 120, Math.min(0.05, elapsed))
  swayLast = now
  swayTime += dt
  try {
    // 编辑器在当前姿势上叠加骨骼微动；这里只传真实时间步长，不再转动整人。
    b.clothSway?.(0, 0, dt)
  } catch (error) { console.warn('sway frame failed', error) }
  if (state.sway && !state.recording) swayRaf = requestAnimationFrame(swayFrame)
}
function suspendSway(reset = true) {
  cancelAnimationFrame(swayRaf)
  swayRaf = 0
  swayLast = 0
  swayTime = 0
  if (reset) { try { bridge()?.clothSway?.(0, 0, 0, true) } catch {} }
}
function resumeSway() {
  if (!state.sway || swayRaf || state.recording || !state.ready) return
  swayLast = 0
  swayTime = 0
  swayRaf = requestAnimationFrame(swayFrame)
}
function updateClothButtons() {
  const grab = $('#btn-cloth-grab'), sway = $('#btn-cloth-sway')
  if (!grab || !sway) return
  grab.disabled = sway.disabled = !state.ready
  grab.classList.toggle('on', !!state.grab)
  sway.classList.toggle('on', !!state.sway)
  grab.setAttribute('aria-pressed', state.grab ? 'true' : 'false')
  sway.setAttribute('aria-pressed', state.sway ? 'true' : 'false')
}
function setClothGrab(on) {
  const b = bridge()
  if (!b || !state.ready) { toast(t('notReady'), 'error'); return }
  const next = !!on
  try { b.clothGrab?.(next) } catch (error) { console.warn('cloth grab failed', error); return }
  state.grab = next
  updateClothButtons()
  toast(t(next ? 'clothGrabOn' : 'clothGrabOff'))
}
function setClothSway(on) {
  const b = bridge()
  if (!b || !state.ready) { toast(t('notReady'), 'error'); return }
  const next = !!on
  state.sway = next
  if (!next) {
    suspendSway(true)
  } else {
    suspendSway(true)
    swayRaf = requestAnimationFrame(swayFrame)
  }
  updateClothButtons()
  toast(t(next ? 'clothSwayOn' : 'clothSwayOff'))
}

// ---------- 通用 UI ----------
function applyStaticLang() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en'
  for (const el of $$('[data-i18n]')) el.textContent = t(el.dataset.i18n)
  for (const el of $$('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle)
  for (const el of $$('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder)
  buildSliders()
  buildLibraryUI()
  salonUI?.relocalize()
  clothingUI?.relocalize()
  sculptUI?.relocalize()
  facePresetsUI?.relocalize()
}
let toastTimer = 0
function toast(msg, kind = 'ok') {
  const el = $('#toast')
  el.textContent = msg
  el.className = 'show ' + kind
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { el.className = '' }, 3200)
}

// ---------- 属性滑块 ----------
const ATTRS = [
  { key: 'height', labelKey: 'height', min: 135, max: 220, step: 0.5, fmt: v => `${Number(v).toFixed(1)} cm` },
  { key: 'build', labelKey: 'build', min: -2.75, max: 2.75, step: 0.01, fmt: v => `${buildWord(Number(v))} · ${Number(v).toFixed(2)}` },
  { key: 'muscle', labelKey: 'muscle', min: -2.32, max: 2.32, step: 0.01, fmt: v => Number(v).toFixed(2) },
  { key: 'feminine', labelKey: 'feminine', min: -2, max: 2, step: 0.01, fmt: v => Number(v).toFixed(2) },
  { key: 'faceWidth', labelKey: 'faceWidth', min: -100, max: 100, step: 1, fmt: v => Number(v).toFixed(0), hintKey: 'attrFaceWidthHint' },
  { key: 'faceLength', labelKey: 'faceLength', min: -100, max: 100, step: 1, fmt: v => Number(v).toFixed(0), hintKey: 'attrFaceLengthHint' }
]
const CONTROL_IDS = ['body.0', 'body.27', 'body.29', 'body.28', 'face.faceWidth', 'face.chinLength']
const sliders = {}
let pendingTimer = 0
let pendingKey = null

function buildSliders() {
  const host = $('#attr-sliders')
  const active = document.activeElement
  host.textContent = ''
  for (const attr of ATTRS) {
    const wrap = document.createElement('div')
    wrap.className = 'attr'
    const top = document.createElement('div')
    top.className = 'attr-top'
    const lab = document.createElement('label')
    lab.textContent = t(attr.labelKey)
    lab.htmlFor = 'attr-' + attr.key
    const out = document.createElement('output')
    out.id = 'out-' + attr.key
    const ctrl = document.createElement('div')
    ctrl.className = 'attr-ctrl'
    const dec = document.createElement('button')
    dec.type = 'button'; dec.className = 'step-btn'; dec.textContent = '−'
    dec.title = `${t('stepDown')} (${attr.step})`
    dec.setAttribute('aria-label', `${t('stepDown')} ${t(attr.labelKey)}`)
    const inc = document.createElement('button')
    inc.type = 'button'; inc.className = 'step-btn'; inc.textContent = '+'
    inc.title = `${t('stepUp')} (${attr.step})`
    inc.setAttribute('aria-label', `${t('stepUp')} ${t(attr.labelKey)}`)
    ctrl.append(dec, out, inc)
    top.append(lab, ctrl)
    const input = document.createElement('input')
    input.type = 'range'; input.id = 'attr-' + attr.key
    input.min = attr.min; input.max = attr.max; input.step = attr.step
    input.value = Number(state.values[attr.key] ?? defaultAttrValue(attr.key))
    input.title = attr.hintKey ? t(attr.hintKey) : ''
    const prev = sliders[attr.key]
    if (prev && active === prev.input && document.body.contains(prev.input)) {
      // keep focus while language rebuilds are not expected during drag
    }
    input.addEventListener('input', () => {
      out.textContent = attr.fmt(input.value)
      pendingKey = attr.key
      scheduleApply(attr.key, Number(input.value))
    })
    input.addEventListener('change', () => { flushApply() })
    dec.addEventListener('click', () => stepAttr(attr.key, -1))
    inc.addEventListener('click', () => stepAttr(attr.key, 1))
    wrap.append(top, input)
    host.append(wrap)
    sliders[attr.key] = { input, out, attr, dec, inc }
    out.textContent = attr.fmt(input.value)
    updateStepButtons(sliders[attr.key], Number(input.value))
  }
}
function updateStepButtons(s, v) {
  const eps = s.attr.step / 1000
  s.dec.disabled = !(v > s.attr.min + eps)
  s.inc.disabled = !(v < s.attr.max - eps)
}
// − / + 步进：立即应用一档，连续点击时按顺序排队执行，避免竞态和数值回跳。
const stepQueue = new Map()
let drainingSteps = false
function stepAttr(key, dir) {
  const s = sliders[key]
  if (!s || !state.ready || state.recording) return
  // 以权威状态值为基准：range 输入会把 value 归整到 step 网格（模板套用的 168.28 会被读成 168.5），
  // 直接读 input.value 会导致 + 再 − 无法回到原值。这里在真实值上精确加减一档并夹到范围内。
  const cur = typeof state.values[key] === 'number' ? state.values[key] : Number(s.input.value)
  const next = Math.min(s.attr.max, Math.max(s.attr.min, Number((cur + dir * s.attr.step).toFixed(4))))
  if (Math.abs(next - cur) < 1e-9) return
  s.input.value = next
  s.out.textContent = s.attr.fmt(next)
  state.values[key] = next
  updateStepButtons(s, next)
  stepQueue.delete(key)
  stepQueue.set(key, next)
  if (drainingSteps) return
  drainingSteps = true
  ;(async () => {
    try {
      while (stepQueue.size) {
        const [k, v] = stepQueue.entries().next().value
        stepQueue.delete(k)
        await flushApply(k, v)
      }
    } catch (error) { console.warn('step apply failed', error) }
    finally { drainingSteps = false }
  })()
}
function defaultAttrValue(key) {
  return ({ height: 168, build: 0, muscle: 0, feminine: 0, faceWidth: 0, faceLength: 0 })[key] ?? 0
}
function buildWord(v) {
  if (v < -1.3) return state.lang === 'zh' ? '清瘦' : 'Slim'
  if (v < -0.5) return state.lang === 'zh' ? '偏瘦' : 'Lean'
  if (v < 0.4) return state.lang === 'zh' ? '匀称' : 'Even'
  if (v < 1.2) return state.lang === 'zh' ? '丰润' : 'Soft'
  return state.lang === 'zh' ? '丰腴' : 'Ample'
}
function scheduleApply(key, value) {
  clearTimeout(pendingTimer)
  pendingTimer = setTimeout(() => { flushApply(key, value) }, 220)
}
async function flushApply(key = pendingKey, value = null) {
  clearTimeout(pendingTimer)
  if (!key || !state.ready || state.recording) return
  const b = bridge(); if (!b) return
  if (value === null) value = Number(sliders[key].input.value)
  pendingKey = null
  let changes
  if (key === 'height') changes = [
    { id: 'body.0', value },
    // 联动：身高每高 1cm 头略缩小，整体头身比更修长（可撤销）
    { id: 'proportion.head', value: headProportionForHeight(value) }
  ]
  else if (key === 'build') {
    // 联动：体脂变化同步带动脸宽 / 下颌 / 面颊 / 太阳穴
    const prevBuild = Number(state.applied.build ?? state.values.build ?? 0)
    const before = buildFaceDelta(prevBuild), after = buildFaceDelta(value)
    let cur = {}
    try { cur = b.controls(BUILD_FACE_CONTROLS) || {} } catch {}
    changes = [{ id: 'body.27', value }]
    for (const id of BUILD_FACE_CONTROLS) {
      const base = typeof cur[id] === 'number' ? cur[id] : before[id]
      const next = Math.round(base + after[id] - before[id])
      changes.push({ id, value: Math.max(-100, Math.min(100, next)) })
    }
  }
  else if (key === 'muscle') changes = [{ id: 'body.29', value }]
  else if (key === 'feminine') changes = [{ id: 'body.28', value }]
  else if (key === 'faceWidth') changes = [
    { id: 'face.faceWidth', value: Math.round(value) },
    { id: 'face.jawWidth', value: Math.round(value * 0.66) },
    { id: 'face.cheekVolume', value: Math.round(value * 0.8) },
    { id: 'face.temples', value: Math.round(value * 0.5) }
  ]
  else if (key === 'faceLength') changes = [
    { id: 'face.chinLength', value: Math.round(value) },
    { id: 'face.forehead', value: Math.round(value * 0.5) },
    { id: 'face.noseLength', value: Math.round(value * 0.55) },
    { id: 'face.jawHeight', value: Math.round(value * 0.4) },
    { id: 'face.mouthHeight', value: Math.round(value * 0.25) }
  ]
  else return
  state.applying = true
  try {
    await b.setControls(changes)
    if (key === 'faceWidth' || key === 'faceLength') state.faceId = null
    else state.bodyId = null
    await refreshAll()
  } catch (error) { toast(String(error?.message || error), 'error') }
  finally { state.applying = false }
}
const round1 = v => Math.round(Number(v) * 100) / 100

function syncValues() {
  const b = bridge()
  if (!b || !state.ready) return
  let raw
  try { raw = b.controls(CONTROL_IDS) } catch { return }
  if (!raw) return
  state.values = {
    height: raw['body.0'], build: raw['body.27'], muscle: raw['body.29'], feminine: raw['body.28'],
    faceWidth: raw['face.faceWidth'], faceLength: raw['face.chinLength']
  }
  for (const attr of ATTRS) {
    const s = sliders[attr.key]
    if (!s) continue
    const v = state.values[attr.key]
    if (typeof v !== 'number' || Number.isNaN(v)) continue
    state.applied[attr.key] = v
    if (document.activeElement !== s.input && !stepQueue.has(attr.key)) s.input.value = v
    // 显示真实值（range 输入的 value 会被浏览器归整到步长网格，不能拿来显示）
    s.out.textContent = attr.fmt(v)
    updateStepButtons(s, v)
  }
}

// ---------- 模板库：身材 5×5、脸型 5×5、发型 8×5 三张矩阵同屏 ----------
function templatesOf(kind) {
  if (kind === 'hair') return state.hair?.templates || []
  return state.catalog?.[kind]?.templates || []
}
function nameOf(kind, id) {
  if (!id) return ''
  const tpl = templatesOf(kind).find(x => x.id === id)
  return tpl ? tpl.name : ''
}
function selectedIdOf(kind) {
  return kind === 'hair' ? state.hairId : kind === 'body' ? state.bodyId : state.faceId
}
function matrixOf(kind) {
  if (kind === 'hair') {
    const m = state.hair
    if (!m) return null
    return {
      rows: m.rows, cols: m.cols, rowLabel: 'libHairRows', colLabel: 'libHairCols',
      cell: (r, c) => {
        const tpl = m.templates.find(x => x.row === m.rows[r].id && x.col === m.cols[c].id) || null
        if (!tpl) return null
        const realId = state.hairReal?.[`${tpl.row}|${tpl.col}`]
        return realId ? { ...tpl, realId } : tpl
      }
    }
  }
  const cat = state.catalog?.[kind]
  if (!cat) return null
  return {
    rows: cat.rows, cols: cat.cols,
    rowLabel: kind === 'body' ? 'libBodyRows' : 'libFaceRows',
    colLabel: kind === 'body' ? 'libBodyCols' : 'libFaceCols',
    cell: (r, c) => cat.templates.find(x => x.row === r && x.col === c) || null
  }
}
function buildMatrix(kind, host) {
  const m = matrixOf(kind)
  if (!m) return
  host.textContent = ''
  host.style.setProperty('--cols', String(m.cols.length))
  host.style.setProperty('--rows', String(m.rows.length))
  host.dataset.kind = kind
  const corner = document.createElement('div')
  corner.className = 'corner'
  const axRow = document.createElement('span'); axRow.textContent = `${t(m.rowLabel)} ↓`
  const axCol = document.createElement('span'); axCol.textContent = `${t(m.colLabel)} →`
  corner.append(axRow, axCol)
  host.append(corner)
  for (const col of m.cols) {
    const h = document.createElement('div'); h.className = 'col-head'
    h.textContent = col.label || col.name
    if (col.note) h.title = col.note
    host.append(h)
  }
  const selectedId = selectedIdOf(kind)
  for (let r = 0; r < m.rows.length; r++) {
    const row = m.rows[r]
    const rh = document.createElement('div'); rh.className = 'row-head'
    const rl = document.createElement('span'); rl.textContent = row.label
    rh.append(rl)
    if (row.cm) { const rc = document.createElement('small'); rc.textContent = `${row.cm}`; rh.append(rc) }
    if (row.note) rh.title = row.note
    host.append(rh)
    for (let c = 0; c < m.cols.length; c++) {
      const col = m.cols[c]
      const tpl = m.cell(r, c)
      const cell = document.createElement('button')
      cell.type = 'button'
      cell.className = 'cell' + (kind === 'hair' ? ' hair-cell' : '') + (tpl && tpl.id === selectedId ? ' selected' : '')
      cell.dataset.id = tpl ? tpl.id : ''
      cell.dataset.kind = kind
      cell.dataset.row = String(r); cell.dataset.col = String(c)
      cell.dataset.realId = tpl && tpl.realId ? String(tpl.realId) : ''
      cell.title = tpl ? [tpl.name, tpl.summary, tpl.note].filter(Boolean).join(' · ') : ''
      const nm = document.createElement('span'); nm.className = 'cell-name'; nm.textContent = tpl ? tpl.name : '—'
      cell.append(nm)
      if (kind !== 'hair' && tpl) {
        const sub = document.createElement('span'); sub.className = 'cell-sub'; sub.textContent = `${row.label}·${col.label}`
        cell.append(sub)
      }
      cell.addEventListener('click', () => applyTemplate(kind, tpl ? tpl.id : '', tpl))
      host.append(cell)
    }
  }
}
function buildLibraryUI() {
  if (!state.catalog) return
  for (const kind of ['body', 'face', 'hair']) {
    const host = document.getElementById('lib-' + kind + '-matrix')
    if (host) buildMatrix(kind, host)
  }
}
async function commitTemplate(kind, id, tpl, { announce = true } = {}) {
  if (!state.ready || !id) {
    if (announce) toast(t('notReady'), 'error')
    return { ok: false, reason: 'not-ready' }
  }
  const b = bridge(); if (!b) return { ok: false, reason: 'no-bridge' }
  if (state.recording || state.applying) return { ok: false, reason: 'busy' }
  state.applying = true
  try {
    let res
    // 发型矩阵：每格都换上一款真实发丝发型（编辑器原生发丝渲染）；失败或旧版兼容时回退程序化模板。
    if (kind === 'hair' && tpl && tpl.realId && typeof b.wearSalonHair === 'function') {
      const style = state.salonIndex?.styles.find(s => s.id === tpl.realId)
      const pal = SALON_PALETTE.find(p => p.key === 'black')
      res = await b.wearSalonHair(tpl.realId, { name: tpl.name + ' · 真实发丝' + (style ? ' #' + style.id : ''), color: pal?.root })
      state.hairRealUsed = tpl.realId
    } else {
      res = await b.applyTemplate(kind, id)
    }
    if (kind === 'body') state.bodyId = id
    else if (kind === 'face') state.faceId = id
    else state.hairId = id
    buildLibraryUI()
    await refreshAll()
    const label = res?.name || res?.template?.name || tpl?.name || ''
    const appliedKey = kind === 'body' ? 'appliedBody' : kind === 'face' ? 'appliedFace' : (tpl && tpl.realId && typeof b.wearSalonHair === 'function' ? 'appliedRealHair' : 'appliedHair')
    if (announce) toast(t(appliedKey) + label)
    return { ok: true, res: res || { name: label }, label }
  } catch (error) {
    if (announce) toast(String(error?.message || error), 'error')
    return { ok: false, error }
  } finally { state.applying = false }
}
async function applyTemplate(kind, id, tpl) {
  const r = await commitTemplate(kind, id, tpl)
  return r.res
}
async function refreshAll() {
  if (!state.ready) return
  syncValues()
  if (state.catalog) detectTemplates()
  buildLibraryUI()
  updateToolbar()
  applyPrefsToEditor()
  // 撤销/重做、套用模板、AI 指令等外部改动后，同步浮动塑形面板显示的实际数值。
  try { sculptUI?.refresh?.() } catch {}
}

function updateToolbar() {
  const b = bridge()
  let st = { canUndo: false, canRedo: false }
  try { st = b?.state?.() || st } catch {}
  $('#btn-undo').disabled = !st.canUndo
  $('#btn-redo').disabled = !st.canRedo
  let ai = { configured: false, busy: false, open: false }
  try { ai = b?.aiStatus?.() || ai } catch {}
  const aiBtn = $('#btn-ai')
  aiBtn.classList.toggle('on', !!ai.open || !!ai.busy)
  const aiLabel = aiBtn.querySelector('[data-i18n]')
  if (aiLabel) aiLabel.textContent = ai.busy ? t('askBusy') : t('aiAssistant')
  const sendBtn = $('#ask-send')
  if (sendBtn) {
    const busy = state.asking || !!ai.busy
    sendBtn.disabled = busy || !state.ready
    const label = sendBtn.querySelector('[data-i18n]')
    if (label) label.textContent = busy ? t('askBusy') : t('askSend')
  }
  const s = $('#api-status')
  if (s) s.textContent = (ai.configured ? t('aiConfigured') : t('aiNotConfigured')) + (ai.busy ? (state.lang === 'zh' ? ' · 思考中…' : ' · thinking…') : '')
  updateClothButtons()
}

// ---------- 就绪检测与语言 ----------
let readyTimer = 0
function waitReady() {
  clearInterval(readyTimer)
  const started = Date.now()
  readyTimer = setInterval(() => {
    const b = bridge()
    let ok = false
    try { ok = !!(b && b.ready()) } catch {}
    if (ok) {
      clearInterval(readyTimer)
      state.ready = true
      document.body.classList.remove('loading')
      $('#editor-loading').classList.add('hidden')
      setTimeout(async () => {
        try { state.catalog = b.library() } catch (error) { console.warn('library failed', error) }
        try { state.hair = hairMatrixCatalog() } catch (error) { console.warn('hair library failed', error) }
        await loadHairRealMap()
        try { state.values = b.controls(CONTROL_IDS) || {} } catch {}
        // 识别当前是否正好是某个模板
        detectTemplates()
        buildSliders()
        await refreshAll()
        observeAiPanel()
      }, 120)
    } else if (Date.now() - started > 90000) {
      // 如果 90 秒仍未就绪，不关闭 loading，给用户仍可操作的提示
    }
  }, 260)
}
const DETECT_MAP = {
  'body.0': 'height', 'body.27': 'build', 'body.29': 'muscle', 'body.28': 'feminine',
  'face.faceWidth': 'faceWidth', 'face.chinLength': 'faceLength'
}
// 右栏 8×5 发型矩阵 → 每格挑一款最接近的真实发丝发型（离线 index.json）。
async function loadHairRealMap() {
  try {
    const index = await loadSalonIndex()
    state.salonIndex = index
    state.hairReal = state.hair ? pickMatrixSalonStyles(index, state.hair.rows, state.hair.cols) : {}
  } catch (error) { console.warn('salon matrix map failed', error); state.hairReal = {} }
}
function detectTemplates() {
  const cat = state.catalog; if (!cat) return
  const v = state.values
  // 脸型模板应用时会叠加当前体脂的面部联动，这里按同样的口径反推
  const fatDelta = buildFaceDelta(v.build ?? 0)
  for (const kind of ['body', 'face']) {
    let found = null
    for (const tpl of cat[kind].templates) {
      const entries = Object.entries(tpl.values || {}).filter(([id]) => DETECT_MAP[id])
      if (!entries.length) continue
      const ok = entries.every(([id, val]) => {
        const cur = v[DETECT_MAP[id]]
        let expected = val
        if (kind === 'face' && BUILD_FACE_CONTROLS.includes(id)) {
          expected = Math.max(-100, Math.min(100, Number(val) + (fatDelta[id] || 0)))
        }
        return typeof cur === 'number' && Math.abs(cur - expected) < 0.011
      })
      if (ok) { found = tpl.id; break }
    }
    if (kind === 'body') state.bodyId = found; else state.faceId = found
  }
  buildLibraryUI()
}
function applyPrefsToEditor() {
  try {
    const doc = iframe.contentDocument
    if (!doc) return
    let style = doc.getElementById('studio-prefs')
    if (!style) { style = doc.createElement('style'); style.id = 'studio-prefs'; doc.head.append(style) }
    const rules = []
    if (!state.prefs.voice) rules.push('.ai-voice{display:none!important}')
    if (!state.prefs.images) rules.push('.ai-attach{display:none!important}')
    style.textContent = rules.join('\n')
  } catch {}
  try {
    const imgBtn = $('#ask-image'), voiceBtn = $('#ask-voice')
    if (imgBtn) imgBtn.hidden = !state.prefs.images
    if (voiceBtn) voiceBtn.hidden = !state.prefs.voice
  } catch {}
}
let aiPoll = 0
// 轮询只为同步撤销/重做按钮与 AI 按钮状态；不再回读 WebGL 像素（左侧预览面板已移除）。
function observeAiPanel() {
  clearInterval(aiPoll)
  aiPoll = setInterval(() => {
    try {
      if (!state.ready || state.recording || state.applying || state.exporting) return
      updateToolbar()
    } catch {}
  }, 1500)
}
function setLanguage(lang) {
  if (lang === state.lang) return
  state.lang = lang
  localStorage.setItem('humanoit.studio.lang', lang)
  applyStaticLang()
  facePresetsUI?.clearActive()
  const help = $('#corner-help'); if (help) help.hidden = true
  // 重载编辑器以切换原生/汉化界面
  state.ready = false; state.bodyId = null; state.faceId = null; state.hairId = null
  stepQueue.clear(); state.values = {}; state.applied = {}
  document.body.classList.add('loading')
  $('#editor-loading').classList.remove('hidden')
  if (lang === 'zh') {
    if (stopI18n) stopI18n()
    stopI18n = attachTranslator(iframe, i18nMap)
  } else if (stopI18n) { stopI18n(); stopI18n = null }
  iframe.src = './editor.html?embed=1&lang=' + lang + '&t=' + Date.now()
  setTimeout(waitReady, 400)
}

// ---------- 导出 ----------
function stamp() {
  const d = new Date(); const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
function baseName() {
  const b = nameOf('body', state.bodyId) || '自定义'
  const f = nameOf('face', state.faceId) || '自定义'
  return `人偶工坊-${b}-${f}-${stamp()}`
}
function base64ToBlob(base64, mime) {
  const bin = atob(base64); const len = bin.length; const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}
function saveBytes(base64, name, mime) {
  const wv = window.chrome?.webview
  if (wv && typeof wv.postMessage === 'function') {
    wv.postMessage({ type: 'save', name, mime, base64 })
    return 'host'
  }
  const blob = base64ToBlob(base64, mime)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return 'browser'
}
async function doExportPng() {
  if (state.exporting) return
  if (!state.ready) { $('#export-status').textContent = t('notReady'); return }
  const b = bridge(); const size = Number($('#export-size').value); const transparent = $('#export-transparent').checked
  const status = $('#export-status'); const btn = $('#export-go')
  state.exporting = true; btn.disabled = true; status.textContent = t('exportRendering'); status.className = 'dlg-status'
  const wereSwaying = state.sway
  if (wereSwaying) suspendSway(true)
  try {
    const res = await b.exportPng(size, transparent)
    const name = baseName() + '.png'
    const mode = saveBytes(res.base64, name, res.type || 'image/png')
    const human = `${(res.bytes / 1024 / 1024).toFixed(2)} MB`
    status.textContent = `${t('exportDone')}：${name}（${size}px · ${human}）` + (mode === 'host' ? '' : state.lang === 'zh' ? ' · 浏览器已开始下载' : ' · browser download started')
    status.className = 'dlg-status ok'
    toast(`${t('exportDone')}：${name}`)
  } catch (error) {
    status.textContent = t('exportFailed') + String(error?.message || error); status.className = 'dlg-status error'
  } finally { state.exporting = false; btn.disabled = false; if (wereSwaying) resumeSway() }
}

async function doRecord() {
  if (state.recording) return
  if (!state.ready) { $('#record-status').textContent = t('notReady'); return }
  const b = bridge()
  const canvas = b.canvas?.()
  if (!canvas || typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') { $('#record-status').textContent = t('recordNoSupport'); return }
  const duration = Number($('#record-duration').value); const fps = Number($('#record-fps').value); const rotate = $('#record-rotate').checked
  const status = $('#record-status'); const progress = $('#record-progress'); const go = $('#record-go'); const cancel = $('#record-cancel')
  const width = canvas.width; const height = canvas.height
  const codec = 'vp09.00.10.08'
  const bitrate = Math.max(2_000_000, Math.min(12_000_000, Math.round(width * height * fps * 0.12)))
  try {
    const support = await VideoEncoder.isConfigSupported({ codec, width, height, bitrate, framerate: fps })
    if (!support.supported) { status.textContent = t('recordNoSupport'); return }
  } catch { status.textContent = t('recordNoSupport'); return }
  state.recording = true; state.recordCancelled = false; go.disabled = true; cancel.disabled = false; progress.value = 0
  status.textContent = t('recording'); status.className = ''
  if (state.sway) suspendSway(true)
  // 逐帧离线编码：每帧读取真实人偶画布 → WebCodecs 编成 VP9 → 自写 WebM 封装。
  // 相比实时 MediaRecorder 截流，不依赖主线程帧率，录多长都逐帧确定；慢机器只是耗时更久，不会丢帧或产出 0 字节。
  const frames = []
  let encodeError = null
  const encoder = new VideoEncoder({
    output: (chunk) => {
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      frames.push({ data, ts: chunk.timestamp, key: chunk.type === 'key' })
    },
    error: (e) => { encodeError = e },
  })
  try {
    encoder.configure({ codec, width, height, bitrate, framerate: fps, latencyMode: 'quality' })
    const total = Math.max(1, Math.round(duration * fps))
    const frameUs = 1e6 / fps
    const keyEvery = Math.max(1, Math.round(fps))
    for (let i = 0; i < total; i++) {
      if (state.recordCancelled) break
      if (state.sway) {
        // 视频逐帧离线编码：按帧时间确定性地推进摆动，不依赖实时 rAF。
        b.clothSway?.(0, 0, 1 / fps)
      }
      if (rotate) b.orbitBy((Math.PI * 2) / total)
      else b.render()
      progress.value = Math.round((i / total) * 100)
      const label = t('recordProgress') || 'Encoding'
      status.textContent = `${t('recording')} · ${label} ${i + 1}/${total}`
      if (i % 2 === 0) await new Promise(r => setTimeout(r, 0))
      const vf = new VideoFrame(canvas, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) })
      encoder.encode(vf, { keyFrame: i % keyEvery === 0 })
      vf.close()
      while (encoder.encodeQueueSize > 2) await new Promise(r => setTimeout(r, 10))
      if (encodeError) throw encodeError
    }
    await encoder.flush()
    if (encodeError) throw encodeError
    if (state.recordCancelled || !frames.length) {
      status.textContent = t('recordCancelled') || t('cancel')
      progress.value = 0
      return
    }
    const type = 'video/webm'
    const muxed = muxWebM(frames, { width, height, fps, durationMs: Math.round((frames.length * 1000) / fps) })
    let binary = ''; const chunk = 0x8000
    for (let i = 0; i < muxed.length; i += chunk) binary += String.fromCharCode.apply(null, muxed.subarray(i, i + chunk))
    const name = baseName() + '.webm'
    saveBytes(btoa(binary), name, type)
    progress.value = 100
    status.textContent = `${t('recordDone')}：${name}（${(muxed.length / 1024 / 1024).toFixed(2)} MB）`
    status.className = 'dlg-status ok'
    toast(`${t('recordDone')}：${name}`)
  } catch (error) {
    status.textContent = t('recordFailed') + String(encodeError?.message || error?.message || error)
    status.className = 'dlg-status error'
  } finally {
    try { if (encoder.state !== 'closed') encoder.close() } catch {}
    state.recording = false; go.disabled = false; cancel.disabled = false
    if (state.sway) {
      suspendSway(true)
      resumeSway()
    }
  }
}

// ---------- 人物状态：导出 / 导入 ----------
function bytesToBase64(bytes) {
  const CH = 0x8000; let bin = ''
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH))
  return btoa(bin)
}
function stateExportName(name) {
  const base = String(name || '人物状态').replace(/\.(humanoit|zip)$/i, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) || '人物状态'
  return `${base}-${stamp()}.humanoit`
}
async function exportCharacterState() {
  const b = bridge()
  if (!b || !state.ready) { toast(t('notReady'), 'error'); return { ok: false, error: 'not-ready' } }
  if (state.applying || state.exporting || state.recording) { toast(t('busyWait'), 'error'); return { ok: false, error: 'busy' } }
  state.applying = true
  try {
    toast(t('stateExporting'))
    const res = await b.exportState()
    const filename = stateExportName(res?.filename)
    const mode = saveBytes(res.base64, filename, 'application/zip')
    const mb = (res.bytes / 1024 / 1024).toFixed(2)
    toast(`${t('stateExported')}${filename}（${mb} MB）` + (mode === 'host' ? '' : state.lang === 'zh' ? ' · 浏览器已开始下载' : ' · browser download started'))
    return { ok: true, filename, bytes: res.bytes, mode }
  } catch (error) {
    toast(t('stateExportFailed') + String(error?.message || error), 'error')
    return { ok: false, error: String(error?.message || error) }
  } finally { state.applying = false }
}
async function importCharacterState(file) {
  if (!file) return false
  const b = bridge()
  if (!b || !state.ready) { toast(t('notReady'), 'error'); return false }
  if (state.applying || state.exporting || state.recording) { toast(t('busyWait'), 'error'); return false }
  if (!/\.(humanoit|zip)$/i.test(file.name || '') || file.size > 256 * 1024 * 1024) { toast(t('stateImportBad'), 'error'); return false }
  state.applying = true
  try {
    toast(t('stateImporting'))
    const bytes = new Uint8Array(await file.arrayBuffer())
    const res = await b.importState(bytesToBase64(bytes), file.name)
    if (!res || !res.ok) { toast(t('stateImportFailed') + (state.lang === 'zh' ? '文件无法识别或已损坏' : 'unrecognised or corrupted file'), 'error'); return false }
    state.bodyId = null; state.faceId = null; state.hairId = null; state.hairRealUsed = null
    facePresetsUI?.clearActive()
    await refreshAll()
    toast(t('stateImported'))
    return true
  } catch (error) {
    toast(t('stateImportFailed') + String(error?.message || error), 'error')
    return false
  } finally {
    state.applying = false
    const input = $('#state-file'); if (input) input.value = ''
  }
}
async function importMaterialPick() {
  const b = bridge()
  if (!b || !state.ready) { toast(t('notReady'), 'error'); return false }
  if (state.applying || state.exporting || state.recording) { toast(t('busyWait'), 'error'); return false }
  try {
    await b.importPick()
    // 导入成功后编辑器状态会变化；稍后刷新工作台（模板高亮、滑块值由编辑器回读）。
    setTimeout(() => { try { refreshAll() } catch {} }, 800)
    return true
  } catch (error) {
    toast(String(error?.message || error), 'error')
    return false
  }
}

// ---------- 顶栏 AI 对话（文本 / 图片 / 语音 → API 思考 → 驱动人偶） ----------
let recognition = null
let voiceStartTimer = 0
function clearAskImage() {
  state.askImage = null
  const input = $('#ask-file'); if (input) input.value = ''
  const thumb = $('#ask-thumb'); if (thumb) thumb.hidden = true
  const img = $('#ask-thumb img'); if (img) img.removeAttribute('src')
}
function renderAskImage() {
  const thumb = $('#ask-thumb'); if (!thumb) return
  const img = thumb.querySelector('img')
  if (state.askImage) { img.src = state.askImage.dataUrl; thumb.hidden = false }
  else { img.removeAttribute('src'); thumb.hidden = true }
}
async function pickAskImage(file) {
  if (!file) return false
  if (!/^image\//.test(file.type || '')) { toast(t('askBadImage'), 'error'); return false }
  if (file.size > 20 * 1024 * 1024) { toast(t('askBigImage'), 'error'); return false }
  try {
    const bitmap = await createImageBitmap(file)
    const max = 1024
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
    const cw = Math.max(1, Math.round(bitmap.width * scale)), ch = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch
    const g = canvas.getContext('2d')
    g.fillStyle = '#f4f1ec'; g.fillRect(0, 0, cw, ch)
    g.drawImage(bitmap, 0, 0, cw, ch)
    bitmap.close?.()
    state.askImage = { dataUrl: canvas.toDataURL('image/jpeg', 0.86), name: file.name || '图片' }
    renderAskImage()
    toast(state.lang === 'zh' ? `已附加图片：${file.name || '图片'}（发送时由视觉模型估算体型与脸型）` : `Image attached: ${file.name || 'image'} (a vision model will estimate build & face on send)`)
    return true
  } catch (error) { toast(t('askBadImage'), 'error'); return false }
}
const VOICE_ERRORS = {
  'not-allowed': '未授予麦克风权限', 'service-not-allowed': '未授予麦克风权限', 'no-speech': '没有听到语音',
  'audio-capture': '未找到可用的麦克风', 'network': '语音识别网络不可用', 'language-not-supported': '不支持的语言'
}
function toggleAskVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  const btn = $('#ask-voice'); const input = $('#ask-input')
  if (!SR) { toast(t('askVoiceUnsupported'), 'error'); return }
  if (state.listening) { try { recognition?.stop() } catch {} ; return }
  try {
    recognition = new SR()
    const rec = recognition
    clearTimeout(voiceStartTimer)
    // 兜底：部分环境下识别引擎既不触发 onstart 也不触发 onerror（如无麦克风且权限请求挂起），
    // 6 秒内没进入聆听状态就给出明确中文提示，避免按钮点了没反应。
    voiceStartTimer = setTimeout(() => {
      if (recognition === rec && !state.listening) { try { rec.abort?.() } catch {} ; toast(t('askVoiceStalled'), 'error') }
    }, 6000)
    recognition.lang = state.lang === 'zh' ? 'zh-CN' : 'en-US'
    recognition.interimResults = true; recognition.continuous = false; recognition.maxAlternatives = 1
    const base = input.value
    recognition.onstart = () => {
      clearTimeout(voiceStartTimer)
      state.listening = true; btn?.classList.add('recording')
      if (btn) btn.firstElementChild.textContent = t('askListening')
      toast(t('askListening'))
    }
    recognition.onresult = (e) => {
      let spoken = ''
      for (let i = 0; i < e.results.length; i++) spoken += e.results[i][0].transcript
      input.value = base + spoken
    }
    recognition.onerror = (e) => { clearTimeout(voiceStartTimer); toast(t('askVoiceError') + (VOICE_ERRORS[e.error] || e.error || 'unknown'), 'error') }
    recognition.onend = () => {
      clearTimeout(voiceStartTimer)
      state.listening = false; btn?.classList.remove('recording')
      if (btn) btn.firstElementChild.textContent = t('askVoice')
      try { recognition = null } catch {}
      input.focus()
    }
    recognition.start()
  } catch (error) { toast(t('askVoiceError') + String(error?.message || error), 'error') }
}
async function askAI() {
  const b = bridge()
  if (!b || !state.ready) { toast(t('notReady'), 'error'); return false }
  if (state.asking) return false
  const input = $('#ask-input')
  const text = (input?.value || '').trim()
  if (!text && !state.askImage) { input?.focus(); return false }
  let ai = {}
  try { ai = b.aiStatus?.() || {} } catch {}
  // 用户还没打开过编辑器里的 AI 抽屉时，配置尚未读取；发送前先补读一次配置。
  if (!ai.configured) {
    try { await b.ai()?.refresh?.() } catch {}
    try { ai = b.aiStatus?.() || {} } catch {}
  }
  if (!ai.configured) { toast(ai.reason || t('askNotConfigured'), 'error'); try { b.openAISettings?.() } catch {} ; return false }
  if (ai.busy) { toast(t('askBusy'), 'error'); return false }
  if (state.listening) { try { recognition?.stop() } catch {} }
  const image = state.askImage?.dataUrl
  state.asking = true; updateToolbar()
  if (input) input.value = ''
  clearAskImage()
  toast(t('askSent'))
  try {
    const started = await b.askAI(text, image)
    if (started) { toast(t('askDone')); setTimeout(() => { refreshAll() }, 250) }
    else toast(t('askFailed') + t('askNotConfigured'), 'error')
    return !!started
  } catch (error) { toast(t('askFailed') + String(error?.message || error), 'error'); return false }
  finally { state.asking = false; updateToolbar() }
}

// ---------- 事件绑定 ----------
function bindEvents() {
  const travel = async fn => { const b = bridge(); if (!b || !state.ready) return; state.applying = true; try { await fn(b); await refreshAll() } catch (e) { toast(String(e?.message || e), 'error') } finally { state.applying = false } }
  $('#btn-undo').addEventListener('click', () => travel(b => b.undo()))
  $('#btn-redo').addEventListener('click', () => travel(b => b.redo()))
  $('#btn-save').addEventListener('click', async () => { const b = bridge(); if (!b || !state.ready) return; try { await b.save(); toast(t('saved')) } catch (e) { toast(t('saveFailed') + String(e?.message || e), 'error') } })
  $('#btn-ai').addEventListener('click', () => { const b = bridge(); if (!b || !state.ready) { toast(t('notReady'), 'error'); return }; b.toggleAI(); setTimeout(() => { updateToolbar(); applyPrefsToEditor() }, 200) })
  // 发型库首次打开要拉索引、铺 343 张卡片并渲染真实发丝，延后到下一个任务执行，让按钮点击先完成、界面先响应。
  $('#btn-salon').addEventListener('click', () => { if (!state.ready) { toast(t('notReady'), 'error'); return }; setTimeout(() => { salonUI?.open() }, 30) })
  $('#btn-cloth').addEventListener('click', () => { if (!state.ready) { toast(t('notReady'), 'error'); return }; clothingUI?.open() })
  $('#btn-sculpt').addEventListener('click', () => { if (!state.ready) { toast(t('notReady'), 'error'); return }; sculptUI?.open() })
  $('#btn-cloth-grab').addEventListener('click', () => setClothGrab(!state.grab))
  $('#btn-cloth-sway').addEventListener('click', () => setClothSway(!state.sway))
  $('#btn-face-more').addEventListener('click', () => { if (!state.ready) { toast(t('notReady'), 'error'); return }; facePresetsUI?.open() })
  // 左下角：导入说明 / 导入素材 / 人物状态导出与导入
  const cornerHelp = $('#corner-help')
  $('#corner-help-btn').addEventListener('click', () => { cornerHelp.hidden = !cornerHelp.hidden })
  $('#corner-help-x').addEventListener('click', () => { cornerHelp.hidden = true })
  $('#corner-import').addEventListener('click', () => { importMaterialPick() })
  $('#corner-state-export').addEventListener('click', () => { exportCharacterState() })
  $('#corner-state-import').addEventListener('click', () => { const input = $('#state-file'); if (!input) return; input.value = ''; input.click() })
  $('#state-file').addEventListener('change', e => { const f = e.target.files?.[0]; if (f) importCharacterState(f) })
  $('#btn-library').addEventListener('click', () => { const p = $('#library-pane'); p.classList.toggle('collapsed'); p.classList.toggle('open') })
  $('#lib-close').addEventListener('click', () => { const p = $('#library-pane'); p.classList.add('collapsed'); p.classList.remove('open') })
  // 顶栏 AI 输入框：文字 / 图片 / 语音
  $('#askbar')?.addEventListener('submit', e => { e.preventDefault(); askAI() })
  $('#ask-image')?.addEventListener('click', () => $('#ask-file').click())
  $('#ask-file')?.addEventListener('change', e => { const f = e.target.files?.[0]; if (f) pickAskImage(f) })
  $('#ask-thumb-x')?.addEventListener('click', clearAskImage)
  $('#ask-voice')?.addEventListener('click', toggleAskVoice)
  $('#btn-reset-view').addEventListener('click', () => { const b = bridge(); if (!b || !state.ready) return; try { (b.resetView ? b.resetView() : b.orbitBy(0)); b.render() } catch {} })
  $('#btn-front-view').addEventListener('click', () => { const b = bridge(); if (!b || !state.ready) return; try { (b.resetView ? b.resetView() : b.orbitBy(0)); b.render() } catch {} })

  $('#btn-export').addEventListener('click', () => { $('#export-status').textContent = ''; $('#export-dialog').showModal() })
  $('#export-go').addEventListener('click', doExportPng)
  $('#btn-record').addEventListener('click', () => { $('#record-status').textContent = t('recordReady'); $('#record-progress').value = 0; $('#record-dialog').showModal() })
  $('#record-go').addEventListener('click', doRecord)
  $('#record-cancel').addEventListener('click', () => { if (state.recording) { state.recordCancelled = true; return } $('#record-dialog').close() })
  for (const el of $$('[data-close]')) el.addEventListener('click', () => el.closest('dialog')?.close())
  for (const dlg of $$('dialog.studio-dialog')) dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close() })

  $('#btn-settings').addEventListener('click', () => {
    $('#set-language').value = state.lang
    $('#set-voice').checked = state.prefs.voice
    $('#set-images').checked = state.prefs.images
    updateToolbar(); $('#settings-dialog').showModal()
  })
  $('#set-language').addEventListener('change', e => setLanguage(e.target.value))
  $('#btn-open-ai-settings').addEventListener('click', () => {
    $('#settings-dialog').close()
    const b = bridge(); if (!b || !state.ready) { toast(t('notReady'), 'error'); return }
    try { b.openAISettings() } catch (e) { toast(String(e?.message || e), 'error') }
  })
  $('#set-voice').addEventListener('change', e => { state.prefs.voice = e.target.checked; localStorage.setItem('humanoit.studio.voice', e.target.checked ? '1' : '0'); applyPrefsToEditor() })
  $('#set-images').addEventListener('change', e => { state.prefs.images = e.target.checked; localStorage.setItem('humanoit.studio.images', e.target.checked ? '1' : '0'); applyPrefsToEditor() })

  window.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || !state.ready) return
    const k = e.key.toLowerCase()
    if (k === 's') { e.preventDefault(); $('#btn-save').click() }
  })
  try {
    iframe.addEventListener('load', () => {
      try {
        iframe.contentWindow.addEventListener('keydown', e => {
          if (!(e.ctrlKey || e.metaKey)) return
          const k = e.key.toLowerCase()
          if (k === 's') { e.preventDefault(); $('#btn-save').click() }
        })
      } catch {}
    })
  } catch {}
  // 来自桌面壳（WebView2 宿主）的消息
  try {
    window.chrome?.webview?.addEventListener('message', e => {
      const m = e.data || {}
      if (m.type === 'saved') {
        toast(m.ok ? (state.lang === 'zh' ? `已保存到：${m.path}` : `Saved to: ${m.path}`) : (t('saveFailed') + (m.error || '')), m.ok ? 'ok' : 'error')
      } else if (m.type === 'hostInfo') {
        if (m.lang && m.lang !== state.lang) setLanguage(m.lang)
      }
    })
  } catch {}
}

// ---------- 启动 ----------
async function boot() {
  i18nMap = buildMap(ZH)
  applyStaticLang()
  bindEvents()
  salonUI = initSalon({
    t,
    getLang: () => state.lang,
    toast,
    onSave: (base64, name) => saveBytes(base64, name, 'image/png'),
    onApply: async tpl => {
      if (!state.ready) throw new Error(t('notReady'))
      const real = templatesOf('hair').find(x => x.id === tpl.id)
      if (!real) throw new Error(state.lang === 'zh' ? '找不到对应的近似发型模板' : 'No matching hair template')
      const r = await commitTemplate('hair', real.id, real, { announce: false })
      if (!r.ok) throw new Error(r.error ? String(r.error?.message || r.error) : t('notReady'))
      return { name: tpl.name, ...(r.res || {}) }
    },
    onApplyReal: async (style, tpl, colorKey) => {
      if (!state.ready) throw new Error(t('notReady'))
      if (state.recording || state.applying) throw new Error(state.lang === 'zh' ? '正在处理中，请稍候再试' : 'Busy, please try again in a moment')
      const b = bridge(); if (!b || typeof b.wearSalonHair !== 'function') throw new Error(state.lang === 'zh' ? '当前编辑器不支持真实发丝发型' : 'This editor does not support real-strand hairstyles')
      const pal = SALON_PALETTE.find(p => p.key === colorKey) || SALON_PALETTE[0]
      state.applying = true
      try {
        await b.wearSalonHair(style.id, { name: styleTitle(style, state.lang), color: pal.root })
        state.hairRealUsed = style.id
        const near = templatesOf('hair').find(x => x.id === tpl.id)
        if (near) state.hairId = near.id
        buildLibraryUI()
        await refreshAll()
      } finally { state.applying = false }
    }
  })
  clothingUI = initClothing({
    t,
    getLang: () => state.lang,
    toast,
    getBridge: () => bridge(),
    onChanged: async () => { try { await refreshAll() } catch {} }
  })
  sculptUI = initSculpt({
    getLang: () => state.lang,
    toast,
    getBridge: () => bridge(),
    onChanged: async () => { try { await refreshAll() } catch {} }
  })
  facePresetsUI = initFacePresets({
    t,
    getLang: () => state.lang,
    toast,
    getBridge: () => bridge(),
    onChanged: async () => { try { await refreshAll() } catch {} }
  })
  if (state.lang === 'zh') stopI18n = attachTranslator(iframe, i18nMap)
  iframe.src = './editor.html?embed=1&lang=' + state.lang
  waitReady()
}
boot()

// 便于自动化测试与宿主诊断
window.__studio = { state, bridge, refreshAll, applyTemplate, askAI, pickAskImage, clearAskImage, toggleAskVoice, setLanguage, T, salon: () => salonUI, clothing: () => clothingUI, sculpt: () => sculptUI, facePresets: () => facePresetsUI, exportState: exportCharacterState, importState: importCharacterState }
