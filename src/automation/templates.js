// 预设模板的自动化命令（与 MCP / 内置 AI 助手共用）
//
// 身材模板与脸型模板不再是“孤立的数字”：
//   · 套用身高/胖瘦时同步调整头身比（proportion.head）与面部脂肪垫（脸宽/下颌/面颊/太阳穴）；
//   · 套用脸型模板时叠加当前体脂对应的面部增量，保证脸型和身材一致。
import {CommandError} from './errors.js'
import {templateCatalog,findTemplate,templateChanges} from '../data/templates.js'
import {setControls,controlCatalog} from './controls-catalog.js'
import {mergeBuildIntoFace,buildFaceChange} from '../data/linkage.js'

// 用编辑器当前控件信息裁剪，保证模板永远落在合法范围内
function clipped(catalog,id,value){
  const info=catalog.get(id)?.info
  const v=Number(value)
  if(!Number.isFinite(v))return null
  let out=v
  if(Number.isFinite(info?.min))out=Math.max(info.min,out)
  if(Number.isFinite(info?.max))out=Math.min(info.max,out)
  return {id,value:out}
}

export function run(ctx,name,args){
  switch(name){
    case 'humanoit_list_templates':
      return {library:templateCatalog(args.kind)}
    case 'humanoit_apply_template':{
      const template=findTemplate(args.kind,args.id)
      if(!template)throw new CommandError('未知模板：'+args.id+'。请先调用 humanoit_list_templates 查看。')
      const catalog=controlCatalog(ctx)
      const fatOf=()=>Number(catalog.get('body.27')?.info?.value)||0
      const changes=templateChanges(template)
      if(args.kind==='face'){
        // 脸型模板叠加当前体脂的联动增量
        const merged=mergeBuildIntoFace(template.values,fatOf())
        changes.length=0
        for(const [id,value] of Object.entries(merged))changes.push({id,value})
      }else{
        // 身材模板：胖瘦变化同步联动面部脂肪垫
        for(const {id,delta} of buildFaceChange(fatOf(),template.values['body.27'])){
          const info=catalog.get(id)?.info
          if(!info||info.readOnly)continue
          changes.push({id,value:(Number(info.value)||0)+delta})
        }
      }
      const safe=[]
      for(const change of changes){
        const c=clipped(catalog,change.id,change.value)
        if(c)safe.push(c)
      }
      const applied=setControls(ctx,safe)
      return {kind:template.kind,id:template.id,name:template.name,rowLabel:template.rowLabel,colLabel:template.colLabel,
        applied:applied.applied}
    }
    default:throw new CommandError('未知模板操作。')
  }
}
