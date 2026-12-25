// 人偶工坊 · 预设模板库（纯数据模块，浏览器与 Node 测试共用）
//
// 两套 5×5 矩阵：
//   身材：行 = 身高（娇小 → 修长），列 = 体型（清瘦 → 丰腴）
//   脸型：行 = 脸长（俏短 → 长雅），列 = 脸宽（窄瘦 → 丰满）
// 每格一个独立模板，点击即通过 humanoit_set_controls 一次性应用。
// 数值全部落在编辑器滑块的合法范围内（体型/脸型比例均为百分比偏移）。
// 另有 40 个发型模板（8 长度 × 5 卷度，hair-templates.js），通过发型命令应用。
import { mergeBuildIntoFace } from './linkage.js'
import { hairTemplateCatalog } from './hair-templates.js'

export const BODY_ROWS=[
  {id:'petite', label:'娇小', cm:148, head:8,  note:'148 cm · 小巧骨架'},
  {id:'petite-tall', label:'玲珑', cm:156, head:4,  note:'156 cm · 紧凑比例'},
  {id:'average', label:'匀称', cm:166, head:0,  note:'166 cm · 标准比例'},
  {id:'tall', label:'高挑', cm:176, head:-3, note:'176 cm · 修长四肢'},
  {id:'towering', label:'修长', cm:186, head:-6, note:'186 cm · 模特比例'}
]

export const BODY_COLS=[
  {id:'slim',  label:'清瘦', fat:-1.7,  muscle:-0.35, shoulder:-4, chest:-4, waist:-8, hip:-4, thigh:-6, calf:-4, neck:-4},
  {id:'lean',  label:'苗条', fat:-0.85, muscle:-0.1,  shoulder:-2, chest:-2, waist:-4, hip:-2, thigh:-3, calf:-2, neck:-2},
  {id:'even',  label:'匀称', fat:-0.05, muscle:0.15,  shoulder:0,  chest:0,  waist:0,  hip:0,  thigh:0,  calf:0,  neck:0},
  {id:'soft',  label:'丰润', fat:0.95,  muscle:0.1,   shoulder:3,  chest:3,  waist:5,  hip:5,  thigh:4,  calf:3,  neck:2},
  {id:'ample', label:'丰腴', fat:1.9,   muscle:-0.1,  shoulder:5,  chest:6,  waist:9,  hip:9,  thigh:8,  calf:5,  neck:3}
]

export const BODY_NAMES=[
  ['初芽','轻羽','小鹿','蜜桃','软糖'],
  ['柳絮','青竹','春燕','溪石','云朵'],
  ['白桦','山茶','青禾','暖玉','麦穗'],
  ['修竹','白杨','银杏','丹桂','梧桐'],
  ['鹤影','松风','云杉','晚枫','沉香']
]

export const FACE_ROWS=[
  {id:'short', label:'俏短', forehead:-16, chinLength:-34, jawHeight:-14, noseLength:-18, mouthHeight:-6, eyeHeight:6,  browHeight:4, note:'短脸 · 幼态感'},
  {id:'brief', label:'偏短', forehead:-8,  chinLength:-16, jawHeight:-6,  noseLength:-9,  mouthHeight:-3, eyeHeight:3,  browHeight:2, note:'偏短脸 · 亲和感'},
  {id:'even',  label:'标准', forehead:0,   chinLength:0,   jawHeight:0,   noseLength:0,   mouthHeight:0,  eyeHeight:0,  browHeight:0, note:'标准脸 · 均衡三庭'},
  {id:'long',  label:'偏长', forehead:9,   chinLength:17,  jawHeight:7,   noseLength:10,  mouthHeight:4,  eyeHeight:-3, browHeight:-2, note:'偏长脸 · 知性感'},
  {id:'longer',label:'长雅', forehead:18,  chinLength:34,  jawHeight:15,  noseLength:20,  mouthHeight:8,  eyeHeight:-6, browHeight:-4, note:'长脸 · 成熟轮廓'}
]

export const FACE_COLS=[
  {id:'narrow', label:'窄瘦', faceWidth:-34, jawWidth:-22, cheekbone:-12, cheekVolume:-18, temples:-15, mouthWidth:-12, noseWidth:-6, chinWidth:-12, eyeWidth:-6, eyeSpace:-4},
  {id:'lean',   label:'清瘦', faceWidth:-17, jawWidth:-11, cheekbone:-5,  cheekVolume:-9,  temples:-8,  mouthWidth:-6,  noseWidth:-3, chinWidth:-6,  eyeWidth:-3, eyeSpace:-2},
  {id:'even',   label:'标准', faceWidth:0,   jawWidth:0,   cheekbone:0,   cheekVolume:0,   temples:0,   mouthWidth:0,   noseWidth:0,  chinWidth:0,   eyeWidth:0,  eyeSpace:0},
  {id:'round',  label:'圆润', faceWidth:18,  jawWidth:12,  cheekbone:6,   cheekVolume:15,  temples:9,   mouthWidth:6,   noseWidth:3,  chinWidth:6,   eyeWidth:3,  eyeSpace:2},
  {id:'full',   label:'丰满', faceWidth:36,  jawWidth:24,  cheekbone:10,  cheekVolume:28,  temples:18,  mouthWidth:12,  noseWidth:6,  chinWidth:12,  eyeWidth:6,  eyeSpace:4}
]

export const FACE_NAMES=[
  ['糯米','樱桃','团子','蜜瓜','满月'],
  ['柳芽','桃夭','苹果','甜杏','芍药'],
  ['清柳','兰草','鹅蛋','芙蓉','牡丹'],
  ['竹叶','玉簪','瓜子','菱形','蔷薇'],
  ['柳叶','木兰','檀心','鸢尾','昙花']
]

function round(value){return Math.round(Number(value)*100)/100}

export function bodyTemplateValues(row,col){
  return {
    'body.0':row.cm,
    'body.27':col.fat,
    'body.29':col.muscle,
    'proportion.head':row.head,
    'proportion.shoulder':col.shoulder,
    'proportion.chest':col.chest,
    'proportion.waist':col.waist,
    'proportion.hip':col.hip,
    'proportion.thigh':col.thigh,
    'proportion.calf':col.calf,
    'proportion.neck':col.neck
  }
}

export function faceTemplateValues(row,col){
  return {
    'face.forehead':row.forehead,
    'face.chinLength':row.chinLength,
    'face.jawHeight':row.jawHeight,
    'face.noseLength':row.noseLength,
    'face.mouthHeight':row.mouthHeight,
    'face.eyeHeight':row.eyeHeight,
    'face.browHeight':row.browHeight,
    'face.faceWidth':col.faceWidth,
    'face.jawWidth':col.jawWidth,
    'face.cheekbone':col.cheekbone,
    'face.cheekVolume':col.cheekVolume,
    'face.temples':col.temples,
    'face.mouthWidth':col.mouthWidth,
    'face.noseWidth':col.noseWidth,
    'face.chinWidth':col.chinWidth,
    'face.eyeWidth':col.eyeWidth,
    'face.eyeSpace':col.eyeSpace
  }
}

/** 脸型模板 + 当前体脂的联动值（胖瘦会同步影响脸宽、下颌、面颊、太阳穴） */
export function faceTemplateValuesForBuild(row,col,fat){
  return mergeBuildIntoFace(faceTemplateValues(row,col),fat)
}

function build(kind){
  const rows=kind==='body'?BODY_ROWS:FACE_ROWS,cols=kind==='body'?BODY_COLS:FACE_COLS,names=kind==='body'?BODY_NAMES:FACE_NAMES
  const out=[]
  for(let r=0;r<rows.length;r++)for(let c=0;c<cols.length;c++){
    const row=rows[r],col=cols[c]
    const values=kind==='body'?bodyTemplateValues(row,col):faceTemplateValues(row,col)
    out.push({
      id:kind+'-'+row.id+'-'+col.id, kind, name:names[r][c], row:r, col:c,
      rowId:row.id, colId:col.id, rowLabel:row.label, colLabel:col.label,
      summary:(kind==='body'?row.cm+' cm · ':row.note.split(' · ')[0]+' · ')+(kind==='body'?col.label+'体型':col.label+'脸廓'),
      note:kind==='body'?row.note:row.note.split(' · ')[1],
      values:Object.fromEntries(Object.entries(values).map(([id,v])=>[id,round(v)]))
    })
  }
  return out
}

export const BODY_TEMPLATES=build('body')
export const FACE_TEMPLATES=build('face')
export const TEMPLATE_LIBRARY={body:BODY_TEMPLATES,face:FACE_TEMPLATES}

export function templateChanges(template){
  return Object.entries(template.values).map(([id,value])=>({id,value}))
}

export function findTemplate(kind,idOrName){
  if(kind==='hair')return hairCatalog().find(t=>t.id===idOrName)||hairCatalog().find(t=>t.name===idOrName)||null
  const list=TEMPLATE_LIBRARY[kind]||[]
  return list.find(t=>t.id===idOrName)||list.find(t=>t.name===idOrName)||null
}

function hairCatalog(){return hairTemplateCatalog()}

export function templateCatalog(kind){
  const pick=list=>list.map(({id,name,row,col,rowId,colId,rowLabel,colLabel,summary,note,values})=>({id,name,row,col,rowId,colId,rowLabel,colLabel,summary,note,values}))
  const out={}
  for(const k of ['body','face'])if(!kind||kind===k)out[k]={rows:(k==='body'?BODY_ROWS:FACE_ROWS).map(({id,label,cm,note})=>({id,label,cm,note})),
    cols:(k==='body'?BODY_COLS:FACE_COLS).map(({id,label})=>({id,label})),templates:pick(TEMPLATE_LIBRARY[k])}
  return out
}
