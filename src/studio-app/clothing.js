// 服装库 · 从编辑器内置的真实服装（含 atelier.js 新增的配色/材质变体）里精选的 43 套场景搭配。
// 全部离线：无需下载，不依赖任何外部服务；点击卡片即通过桥接的 outfit / wearOutfit 命令为人偶穿戴。
// 每张卡片配一张真实上身预览图（public/cloth/<搭配 id>.jpg，由编辑器渲染管线离线生成）。
//
// 说明：服装是编辑器真实的三维版片求解系统（会随身高/体型/肌肉量重新拟合）；
// 裙子按设计为宽松悬挂、不随体型贴合（与用户“裙子除外”的约定一致）。
// 官方内容包（services/pack-files.json）只含皮肤/脸型/发型/配饰等，没有成衣库，因此这里用内置服装组织成 8 大类。

export const CLOTH_GARMENTS = {
  sandTop: ['沙色短上衣', 'Sand crop top'],
  sandShorts: ['沙色运动短裤', 'Sand track shorts'],
  sweater: ['翻折领针织衫', 'Foldover sweater'],
  pleats: ['刀褶裙', 'Knife-pleated skirt'],
  tights: ['透肤丝袜', 'Sheer tights'],
  garter: ['缎面袜圈', 'Satin garter'],
  motoJacket: ['黑曜机车夹克', 'Onyx moto jacket'],
  knitCrew: ['宽松圆领针织', 'Slouch knit'],
  plaidMini: ['石楠格纹短裙', 'Heather plaid skirt'],
  plaidInk: ['墨色格纹短裙', 'Ink plaid skirt'],
  checkShirt: ['梅紫法兰绒衬衫', 'Plum flannel'],
  slipDress: ['蕾丝吊带裙', 'Lace slip dress'],
  hoodie: ['水洗连帽卫衣', 'Washed hoodie'],
  cutoff: ['牛仔短裤', 'Denim cutoffs'],
  longTee: ['黑色长袖', 'Black long sleeve'],
  plaidDress: ['手帕裙', 'Handkerchief dress'],
  meshTop: ['网纱长袖', 'Mesh long sleeve'],
  tourTee: ['巡演 T 恤', 'Tour tee'],
  laceTie: ['花卉系带短上衣', 'Floral tie top'],
  cargo: ['工装牛仔裤', 'Cargo jeans'],
  boots: ['系带靴', 'Lace-up boots'],
  buckles: ['双扣靴', 'Double-buckle boots'],
  strider: ['束带靴', 'Harness boots'],
  highTops: ['帆布高帮鞋', 'Canvas high-tops'],
  beanie: ['罗纹针织帽', 'Ribbed beanie'],
  glasses: ['黑框眼镜', 'Black frames'],
  choker: ['环扣颈链', 'Loop choker'],
  velvetBand: ['绒面颈带', 'Velvet choker'],
  pendant: ['坠饰项链', 'Drop pendant'],
  crossChain: ['十字链', 'Cross chains'],
  lockChain: ['锁形项链', 'Lock necklace'],
  hipChain: ['腰链', 'Chain belt'],
  eyeletBelt: ['孔眼腰带', 'Eyelet belt'],
  diamondCuff: ['钻石脚链', 'Diamond anklet'],
  railCuff: ['轨形脚链', 'Rail anklet'],
  silverStack: ['四环叠戴', 'Four-band stack'],
  silverRing: ['银戒', 'Silver band'],
  cardiganMist: ['雾霾蓝针织开衫', 'Mist-blue knit cardigan'],
  knitStripe: ['海盐条纹针织', 'Sea-salt striped knit'],
  leatherCognac: ['焦糖机车皮夹克', 'Cognac leather jacket'],
  satinSlip: ['香槟缎面吊带裙', 'Champagne satin slip'],
  hoodieTangerine: ['亮橘连帽卫衣', 'Tangerine hoodie'],
  longTeeCream: ['奶油白长袖', 'Cream long sleeve'],
  cutoffLight: ['浅水洗牛仔短裤', 'Light-wash cutoffs'],
  plaidSage: ['鼠尾草格纹短裙', 'Sage plaid skirt']
}

export const CLOTH_CATEGORIES = [
  {id: 'beach', zh: '沙滩装', en: 'Beachwear'},
  {id: 'casual', zh: '休闲装', en: 'Casual'},
  {id: 'smart', zh: '便装', en: 'Smart casual'},
  {id: 'work', zh: '工作服', en: 'Workwear'},
  {id: 'home', zh: '家居服', en: 'Loungewear'},
  {id: 'sleep', zh: '睡衣', en: 'Sleepwear'},
  {id: 'winter', zh: '冬装', en: 'Winter'},
  {id: 'formal', zh: '正装', en: 'Formal'}
]

export const CLOTH_OUTFITS = [
  {id: 'beach-sand', cat: 'beach', zh: '沙色运动套装', en: 'Sand workout set', ids: ['sandTop', 'sandShorts'], noteZh: '编辑器出厂默认搭配', noteEn: 'Editor default look'},
  {id: 'beach-shorts', cat: 'beach', zh: '沙色短上衣 + 牛仔短裤 + 帆布高帮', en: 'Sand crop top + cutoffs + high-tops', ids: ['sandTop', 'cutoff', 'highTops']},

  {id: 'casual-hoodie', cat: 'casual', zh: '水洗卫衣 + 牛仔短裤', en: 'Washed hoodie + cutoffs', ids: ['hoodie', 'cutoff']},
  {id: 'casual-tee', cat: 'casual', zh: '巡演 T 恤 + 石楠格纹短裙 + 帆布高帮', en: 'Tour tee + heather plaid skirt + high-tops', ids: ['tourTee', 'plaidMini', 'highTops']},
  {id: 'casual-mesh', cat: 'casual', zh: '网纱长袖 + 工装牛仔裤', en: 'Mesh long sleeve + cargo jeans', ids: ['meshTop', 'cargo']},
  {id: 'casual-jk-light', cat: 'casual', zh: 'JK 学院风 · 浅色格纹：格纹衬衫 + 石楠格纹短裙 + 透肤丝袜 + 帆布高帮', en: 'JK uniform · light: flannel shirt + heather plaid skirt + sheer tights + canvas high-tops', ids: ['checkShirt', 'plaidMini', 'tights', 'highTops'], noteZh: '主流 JK 短裙制服搭配', noteEn: 'Classic JK-style pleated mini uniform'},
  {id: 'casual-jk-ink', cat: 'casual', zh: 'JK 学院风 · 深色格纹：格纹衬衫 + 墨色格纹短裙 + 透肤丝袜 + 双扣靴', en: 'JK uniform · dark: flannel shirt + ink plaid skirt + sheer tights + buckle boots', ids: ['checkShirt', 'plaidInk', 'tights', 'buckles'], noteZh: '墨色短裙 + 双扣短靴的暗色学院风', noteEn: 'Dark JK uniform with buckle boots'},
  {id: 'casual-hoodie-skirt', cat: 'casual', zh: '水洗卫衣 + 墨色格纹短裙 + 透肤丝袜 + 帆布高帮', en: 'Washed hoodie + ink plaid skirt + sheer tights + high-tops', ids: ['hoodie', 'plaidInk', 'tights', 'highTops'], noteZh: '卫衣 + 短裙 + 丝袜的休闲混搭', noteEn: 'Hoodie with mini skirt and tights'},
  {id: 'casual-shorts', cat: 'casual', zh: '巡演 T 恤 + 沙色运动短裤 + 帆布高帮', en: 'Tour tee + sand track shorts + high-tops', ids: ['tourTee', 'sandShorts', 'highTops'], noteZh: '运动短裤夏季搭配', noteEn: 'Sporty shorts look'},
  {id: 'casual-pleats', cat: 'casual', zh: '巡演 T 恤 + 刀褶长裙 + 帆布高帮', en: 'Tour tee + knife-pleat skirt + high-tops', ids: ['tourTee', 'pleats', 'highTops'], noteZh: '短袖 + 长百褶裙 + 高帮', noteEn: 'Tee with a long pleated skirt'},
  {id: 'casual-stripe', cat: 'casual', zh: '海盐条纹针织 + 浅水洗牛仔短裤 + 帆布高帮', en: 'Sea-salt striped knit + light-wash cutoffs + canvas high-tops', ids: ['knitStripe', 'cutoffLight', 'highTops'], noteZh: '条纹针织与浅色牛仔的清爽休闲搭', noteEn: 'Fresh casual pairing of striped knit and light denim'},
  {id: 'casual-tangerine', cat: 'casual', zh: '亮橘连帽卫衣 + 墨色格纹短裙 + 帆布高帮', en: 'Tangerine hoodie + ink plaid skirt + canvas high-tops', ids: ['hoodieTangerine', 'plaidInk', 'highTops'], noteZh: '亮色卫衣压一条深色格纹短裙', noteEn: 'Bright hoodie anchored by a dark plaid mini'},
  {id: 'casual-cream', cat: 'casual', zh: '奶油白长袖 + 浅水洗牛仔短裤 + 帆布高帮', en: 'Cream long sleeve + light-wash cutoffs + canvas high-tops', ids: ['longTeeCream', 'cutoffLight', 'highTops'], noteZh: '奶油白与浅水洗牛仔的夏日基础搭', noteEn: 'Cream base with light-wash denim for summer'},

  {id: 'smart-knit', cat: 'smart', zh: '翻折领针织衫 + 刀褶裙 + 银戒', en: 'Foldover sweater + knife-pleat skirt + silver ring', ids: ['sweater', 'pleats', 'silverRing']},
  {id: 'smart-crew', cat: 'smart', zh: '宽松圆领针织 + 墨色格纹短裙 + 透肤丝袜', en: 'Slouch knit + ink plaid skirt + sheer tights', ids: ['knitCrew', 'plaidInk', 'tights']},
  {id: 'smart-tights', cat: 'smart', zh: '宽松圆领针织 + 石楠格纹短裙 + 透肤丝袜 + 系带靴', en: 'Slouch knit + heather plaid skirt + sheer tights + lace-up boots', ids: ['knitCrew', 'plaidMini', 'tights', 'boots']},
  {id: 'smart-slip', cat: 'smart', zh: '蕾丝吊带长裙 + 透肤丝袜 + 系带靴 + 银戒', en: 'Lace slip dress + sheer tights + lace-up boots + silver ring', ids: ['slipDress', 'tights', 'boots', 'silverRing'], noteZh: '吊带长裙叠穿丝袜与短靴', noteEn: 'Slip dress layered with tights and boots'},
  {id: 'smart-pleats-tights', cat: 'smart', zh: '翻折领针织衫 + 刀褶长裙 + 透肤丝袜 + 帆布高帮', en: 'Foldover sweater + knife-pleat skirt + sheer tights + high-tops', ids: ['sweater', 'pleats', 'tights', 'highTops']},
  {id: 'smart-cardigan', cat: 'smart', zh: '雾霾蓝针织开衫 + 鼠尾草格纹短裙 + 透肤丝袜 + 系带靴', en: 'Mist-blue cardigan + sage plaid skirt + sheer tights + lace-up boots', ids: ['cardiganMist', 'plaidSage', 'tights', 'boots'], noteZh: '同色系低饱和针织与格纹叠搭', noteEn: 'Tonal low-saturation knit layered with plaid'},
  {id: 'smart-satin-tights', cat: 'smart', zh: '香槟缎面吊带裙 + 透肤丝袜 + 系带靴 + 银戒', en: 'Champagne satin slip + sheer tights + lace-up boots + silver ring', ids: ['satinSlip', 'tights', 'boots', 'silverRing'], noteZh: '缎面吊带裙叠穿丝袜与短靴', noteEn: 'Satin slip layered with tights and boots'},

  {id: 'work-flannel', cat: 'work', zh: '梅紫法兰绒衬衫 + 工装牛仔裤 + 系带靴', en: 'Plum flannel + cargo jeans + lace-up boots', ids: ['checkShirt', 'cargo', 'boots']},
  {id: 'work-longtee', cat: 'work', zh: '黑色长袖 + 工装牛仔裤 + 帆布高帮', en: 'Black long sleeve + cargo jeans + high-tops', ids: ['longTee', 'cargo', 'highTops']},
  {id: 'work-pleats', cat: 'work', zh: '梅紫法兰绒衬衫 + 刀褶长裙 + 透肤丝袜 + 系带靴', en: 'Plum flannel + knife-pleat skirt + sheer tights + lace-up boots', ids: ['checkShirt', 'pleats', 'tights', 'boots']},
  {id: 'work-sage', cat: 'work', zh: '奶油白长袖 + 鼠尾草格纹短裙 + 透肤丝袜 + 系带靴', en: 'Cream long sleeve + sage plaid skirt + sheer tights + lace-up boots', ids: ['longTeeCream', 'plaidSage', 'tights', 'boots'], noteZh: '低饱和格纹与奶油长袖的通勤搭', noteEn: 'Low-saturation plaid with a cream base for work'},
  {id: 'work-cognac', cat: 'work', zh: '焦糖机车皮夹克 + 奶油白长袖 + 工装牛仔裤 + 系带靴', en: 'Cognac leather jacket + cream long sleeve + cargo jeans + lace-up boots', ids: ['leatherCognac', 'longTeeCream', 'cargo', 'boots'], noteZh: '焦糖皮夹克提亮全身硬朗轮廓', noteEn: 'Cognac leather sharpens the workwear silhouette'},

  {id: 'home-longtee', cat: 'home', zh: '黑色长袖 + 牛仔短裤', en: 'Black long sleeve + cutoffs', ids: ['longTee', 'cutoff']},
  {id: 'home-sweater', cat: 'home', zh: '翻折领针织衫 + 牛仔短裤', en: 'Foldover sweater + cutoffs', ids: ['sweater', 'cutoff']},
  {id: 'home-knit-pleats', cat: 'home', zh: '宽松圆领针织 + 刀褶裙', en: 'Slouch knit + knife-pleat skirt', ids: ['knitCrew', 'pleats'], noteZh: '居家也能穿的长裙针织搭配', noteEn: 'Cosy knit with a pleated skirt'},
  {id: 'home-cream', cat: 'home', zh: '奶油白长袖 + 浅水洗牛仔短裤', en: 'Cream long sleeve + light-wash cutoffs', ids: ['longTeeCream', 'cutoffLight'], noteZh: '柔软奶油色长袖的居家搭', noteEn: 'Soft cream long sleeve for lounging'},

  {id: 'sleep-slip', cat: 'sleep', zh: '蕾丝吊带裙 + 绒面颈带', en: 'Lace slip dress + velvet choker', ids: ['slipDress', 'velvetBand']},
  {id: 'sleep-crew', cat: 'sleep', zh: '宽松圆领针织 + 透肤丝袜', en: 'Slouch knit + sheer tights', ids: ['knitCrew', 'tights']},
  {id: 'sleep-slip-tights', cat: 'sleep', zh: '蕾丝吊带裙 + 透肤丝袜 + 银戒', en: 'Lace slip dress + sheer tights + silver ring', ids: ['slipDress', 'tights', 'silverRing']},
  {id: 'sleep-satin', cat: 'sleep', zh: '香槟缎面吊带裙 + 绒面颈带', en: 'Champagne satin slip + velvet choker', ids: ['satinSlip', 'velvetBand'], noteZh: '缎面与绒面的柔和睡前搭', noteEn: 'Satin and velvet for a soft bedtime look'},

  {id: 'winter-moto', cat: 'winter', zh: '黑曜机车夹克 + 黑色长袖 + 工装牛仔裤 + 系带靴', en: 'Onyx moto jacket + black long sleeve + cargo jeans + lace-up boots', ids: ['motoJacket', 'longTee', 'cargo', 'boots'], noteZh: '夹克叠穿长袖，代替棉服', noteEn: 'Layered jacket stands in for a padded coat'},
  {id: 'winter-skirt', cat: 'winter', zh: '黑曜机车夹克 + 墨色格纹短裙 + 透肤丝袜 + 双扣靴', en: 'Onyx moto jacket + ink plaid skirt + sheer tights + buckle boots', ids: ['motoJacket', 'plaidInk', 'tights', 'buckles'], noteZh: '夹克叠穿短裙长袜，代替棉服', noteEn: 'Layered jacket stands in for a padded coat'},
  {id: 'winter-pleats', cat: 'winter', zh: '黑曜机车夹克 + 黑色长袖 + 刀褶长裙 + 透肤丝袜 + 双扣靴', en: 'Onyx moto jacket + black long sleeve + knife-pleat skirt + sheer tights + buckle boots', ids: ['motoJacket', 'longTee', 'pleats', 'tights', 'buckles'], noteZh: '夹克 + 长袖 + 长裙叠穿，代替棉服', noteEn: 'Layered jacket and long skirt stand in for a padded coat'},
  {id: 'winter-shorts', cat: 'winter', zh: '水洗连帽卫衣 + 牛仔短裤 + 透肤丝袜 + 束带靴', en: 'Washed hoodie + denim cutoffs + sheer tights + harness boots', ids: ['hoodie', 'cutoff', 'tights', 'strider'], noteZh: '卫衣 + 短裤 + 长袜 + 靴子的冬日叠穿', noteEn: 'Hoodie, shorts, tights and boots for winter'},
  {id: 'winter-cognac', cat: 'winter', zh: '焦糖机车皮夹克 + 奶油白长袖 + 鼠尾草格纹短裙 + 双扣靴', en: 'Cognac leather jacket + cream long sleeve + sage plaid skirt + buckle boots', ids: ['leatherCognac', 'longTeeCream', 'plaidSage', 'buckles'], noteZh: '焦糖皮夹克叠穿长袖与格纹裙，代替棉服', noteEn: 'Cognac leather layered over a base and plaid skirt in place of a coat'},

  {id: 'formal-dress', cat: 'formal', zh: '手帕裙 + 坠饰项链 + 银戒', en: 'Handkerchief dress + drop pendant + silver ring', ids: ['plaidDress', 'pendant', 'silverRing']},
  {id: 'formal-slip', cat: 'formal', zh: '蕾丝吊带裙 + 坠饰项链 + 环扣颈链', en: 'Lace slip dress + drop pendant + loop choker', ids: ['slipDress', 'pendant', 'choker']},
  {id: 'formal-slip-tights', cat: 'formal', zh: '蕾丝吊带长裙 + 透肤丝袜 + 坠饰项链 + 绒面颈带', en: 'Lace slip dress + sheer tights + drop pendant + velvet choker', ids: ['slipDress', 'tights', 'pendant', 'velvetBand']},
  {id: 'formal-dress-tights', cat: 'formal', zh: '手帕裙 + 透肤丝袜 + 坠饰项链 + 环扣颈链', en: 'Handkerchief dress + sheer tights + drop pendant + loop choker', ids: ['plaidDress', 'tights', 'pendant', 'choker']},
  {id: 'formal-satin', cat: 'formal', zh: '香槟缎面吊带裙 + 坠饰项链 + 环扣颈链', en: 'Champagne satin slip + drop pendant + loop choker', ids: ['satinSlip', 'pendant', 'choker'], noteZh: '缎面光泽配金属项链的晚宴搭', noteEn: 'Satin sheen with metal necklaces for evening'}
]

const LABELS = {
  zh: {
    all: '全部', count: n => `当前穿着 ${n} 层服装`, none: '当前未穿服装（白模）',
    applying: '正在为人偶穿戴并重新拟合版片，请稍候…（约需数十秒）', applied: '已穿戴：', cleared: '已清除全部服装',
    busy: '正在处理上一次换装，请稍候…', noReady: '编辑器尚未就绪，请稍候…', failed: '换装失败：',
    clearFailed: '清除失败：', loadFailed: '读取当前服装失败：', empty: '该分类暂无搭配'
  },
  en: {
    all: 'All', count: n => `${n} garment layer${n === 1 ? '' : 's'} worn`, none: 'No clothes worn (mannequin)',
    applying: 'Fitting garments and re-solving patterns… (may take tens of seconds)', applied: 'Worn: ', cleared: 'All garments removed',
    busy: 'A fitting is still in progress, please wait…', noReady: 'Editor is not ready yet…', failed: 'Fitting failed: ',
    clearFailed: 'Clear failed: ', loadFailed: 'Could not read current outfit: ', empty: 'No looks in this category'
  }
}

export function initClothing(opts) {
  const {toast, getLang, getBridge, onChanged} = opts
  const $ = sel => document.querySelector(sel)
  const dialog = $('#cloth-dialog')
  const catsEl = $('#cloth-cats')
  const gridEl = $('#cloth-grid')
  const currentEl = $('#cloth-current')
  const statusEl = $('#cloth-status')
  const clearBtn = $('#cloth-clear')
  const doneBtn = $('#cloth-done')
  const closeBtn = $('#cloth-close')
  if (!dialog) return null

  const state = {open: false, cat: 'all', busy: false, activeId: null, layers: null, status: ''}
  const L = () => LABELS[getLang() === 'en' ? 'en' : 'zh']
  const nameOf = (id, lang) => (CLOTH_GARMENTS[id] ? CLOTH_GARMENTS[id][lang === 'en' ? 1 : 0] : id)

  function setStatus(msg) { state.status = msg || ''; if (statusEl) statusEl.textContent = state.status }

  function paintCurrent() {
    if (!currentEl) return
    if (state.layers == null) { currentEl.textContent = '—'; return }
    currentEl.textContent = state.layers > 0 ? L().count(state.layers) : L().none
  }

  function paintCats() {
    if (!catsEl) return
    const lang = getLang() === 'en' ? 'en' : 'zh'
    catsEl.innerHTML = ''
    const items = [{id: 'all', label: L().all}].concat(CLOTH_CATEGORIES.map(c => ({id: c.id, label: c[lang]})))
    for (const it of items) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'cloth-chip' + (state.cat === it.id ? ' on' : '')
      b.dataset.cat = it.id
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', state.cat === it.id ? 'true' : 'false')
      b.textContent = it.label + (it.id === 'all' ? ` ${CLOTH_OUTFITS.length}` : ` ${CLOTH_OUTFITS.filter(o => o.cat === it.id).length}`)
      b.addEventListener('click', () => { state.cat = it.id; paintCats(); paintGrid() })
      catsEl.append(b)
    }
  }

  function paintGrid() {
    if (!gridEl) return
    const lang = getLang() === 'en' ? 'en' : 'zh'
    gridEl.innerHTML = ''
    const list = CLOTH_OUTFITS.filter(o => state.cat === 'all' || o.cat === state.cat)
    if (!list.length) {
      const p = document.createElement('p'); p.className = 'cloth-empty'; p.textContent = L().empty; gridEl.append(p); return
    }
    for (const o of list) {
      const cat = CLOTH_CATEGORIES.find(c => c.id === o.cat)
      const card = document.createElement('button')
      card.type = 'button'; card.className = 'cloth-card' + (state.activeId === o.id ? ' active' : '')
      card.dataset.outfit = o.id; card.disabled = state.busy
      card.setAttribute('role', 'option'); card.setAttribute('aria-selected', state.activeId === o.id ? 'true' : 'false')
      // 真实上身预览图（离线渲染，见 desktop/render-cloth-previews.cjs）；缺图时自动退回纯文字卡片
      const figure = document.createElement('span'); figure.className = 'cloth-card-img'
      const img = document.createElement('img')
      img.src = `./cloth/${o.id}.jpg`; img.alt = o[lang]; img.loading = 'lazy'; img.draggable = false
      img.addEventListener('error', () => figure.remove())
      figure.append(img); card.append(figure)
      const top = document.createElement('span'); top.className = 'cloth-card-top'
      const catTag = document.createElement('span'); catTag.className = 'cloth-card-cat'; catTag.textContent = cat ? cat[lang] : o.cat
      const title = document.createElement('span'); title.className = 'cloth-card-title'; title.textContent = o[lang]
      top.append(catTag, title)
      const pieces = document.createElement('span'); pieces.className = 'cloth-card-pieces'
      pieces.textContent = o.ids.map(id => nameOf(id, lang)).join(' + ')
      card.append(top, pieces)
      const note = (lang === 'en' ? o.noteEn : o.noteZh)
      if (note) { const n = document.createElement('span'); n.className = 'cloth-card-note'; n.textContent = note; card.append(n) }
      card.addEventListener('click', () => applyOutfit(o))
      gridEl.append(card)
    }
  }

  function paintButtons() {
    if (clearBtn) clearBtn.disabled = state.busy
    if (doneBtn) doneBtn.disabled = state.busy
  }

  function render() { paintCats(); paintGrid(); paintButtons(); paintCurrent() }

  async function refresh() {
    const b = getBridge()
    if (!b || typeof b.outfit !== 'function') return
    try {
      const o = await b.outfit()
      const layers = Array.isArray(o.layers) ? o.layers : []
      state.layers = layers.length
      const worn = new Set(layers.filter(l => l.visible !== false).map(l => l.preset || l.type))
      state.activeId = null
      for (const o2 of CLOTH_OUTFITS) {
        if (o2.ids.length === worn.size && o2.ids.every(id => worn.has(id))) { state.activeId = o2.id; break }
      }
    } catch (err) { setStatus(L().loadFailed + String(err?.message || err)) }
    render()
  }

  async function applyOutfit(outfit) {
    if (state.busy) { toast(L().busy); return }
    const b = getBridge()
    if (!b || typeof b.wearOutfit !== 'function') { toast(L().noReady, 'error'); return }
    state.busy = true; state.activeId = outfit.id
    setStatus(L().applying); render()
    try {
      const res = await b.wearOutfit(outfit.ids)
      state.layers = Array.isArray(res?.layers) ? res.layers.length : state.layers
      const lang = getLang() === 'en' ? 'en' : 'zh'
      setStatus(L().applied + outfit[lang])
      toast(L().applied + outfit[lang])
      await refresh()
      try { await onChanged?.() } catch {}
    } catch (err) {
      state.activeId = null
      const msg = L().failed + String(err?.message || err)
      setStatus(msg); toast(msg, 'error')
      await refresh()
    } finally { state.busy = false; render() }
  }

  async function clearAll() {
    if (state.busy) { toast(L().busy); return }
    const b = getBridge()
    if (!b || typeof b.clearOutfit !== 'function') { toast(L().noReady, 'error'); return }
    state.busy = true; render()
    try {
      await b.clearOutfit()
      state.layers = 0; state.activeId = null
      setStatus(L().cleared); toast(L().cleared)
      await refresh()
      try { await onChanged?.() } catch {}
    } catch (err) {
      const msg = L().clearFailed + String(err?.message || err)
      setStatus(msg); toast(msg, 'error')
    } finally { state.busy = false; render() }
  }

  function open() {
    if (!dialog.open) dialog.showModal()
    state.open = true
    state.cat = 'all'
    setStatus('')
    render()
    refresh()
  }

  function close() {
    if (dialog.open) dialog.close()
    state.open = false
  }

  async function relocalize() {
    render()
    setStatus(state.status)
    if (state.open) await refresh()
  }

  closeBtn?.addEventListener('click', close)
  doneBtn?.addEventListener('click', close)
  clearBtn?.addEventListener('click', clearAll)
  dialog.addEventListener('close', () => { state.open = false })
  dialog.addEventListener('cancel', () => { state.open = false })

  return {
    open, close, applyOutfit, clearAll, refresh, relocalize,
    get state() { return state },
    outfits: CLOTH_OUTFITS, categories: CLOTH_CATEGORIES
  }
}
