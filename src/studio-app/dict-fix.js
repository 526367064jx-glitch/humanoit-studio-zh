// 人工校订补充词典：动态文案里残留的英文 token、商品名与短语（优先于自动生成的 ZH_EXTRA）。
// 修改后无需重新 merge；merge-i18n.mjs 只重写 dict-extra.js。
export const ZH_FIX = {
  // Reset <name> 模板里 name() 的查找来源
  'selection': '所选内容',
  'garment': '服装',
  // 动态物理滑块两侧文字
  'Right ← balance → left': '右 ← 平衡 → 左',
  'Heel ← lean → toes': '脚跟 ← 前倾 → 脚趾',
  'balance': '平衡',
  'lean': '前倾',
  // 内容目录里的发型商品名
  'Shadow Blonde · Layered Waves': '暗影金 · 层叠波浪',
  'Apply Shadow Blonde · Layered Waves': '应用「暗影金 · 层叠波浪」',
  // 启动进度与参考板标签（遗留遗漏项）
  'Finishing setup…': '正在完成设置…',
  'Eyes to chin': '眼睛到下巴',
}
