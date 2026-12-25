import {nightDesigns} from './night.js'
import {includedAccessories,conflicts,garmentSlot} from './definitions.js'
import {starter} from '../content/starter.js'
import {addGarment,createGarment,createWardrobe,editRegion,moveGarment,setFabric} from './wardrobe.js'
import {applySheerKnit} from './stocking-material.js'
import {dyeNightTights} from './night-hosiery.js'
import {applyKnifePleats} from './pleated-skirt.js'

// Fit each preset to its wearer with fresh garment IDs and drape.
export function accessoryPresets(pack){
  return pack.designs.map(design=>({
    id:design.id,type:pack===includedAccessories?design.id:'accessory',name:design.name,
    accessory:{packageId:pack.id,version:pack.version,design}
  }))
}
const jewelryPresets=accessoryPresets(includedAccessories)
// Palette and material variants reuse the fitted starter patterns, so the
// solver, saves, conflicts, alternatives and Reset keep working unchanged.
const garmentVariants=[
  {id:'cardiganMist',type:'sweater',name:'Mist-blue knit cardigan'},
  {id:'knitStripe',type:'knitCrew',name:'Sea-salt striped knit'},
  {id:'leatherCognac',type:'motoJacket',name:'Cognac leather jacket'},
  {id:'satinSlip',type:'slipDress',name:'Champagne satin slip'},
  {id:'hoodieTangerine',type:'hoodie',name:'Tangerine hoodie'},
  {id:'longTeeCream',type:'longTee',name:'Cream long sleeve'},
  {id:'cutoffLight',type:'cutoff',name:'Light-wash cutoffs'},
  {id:'plaidSage',type:'plaidMini',name:'Sage plaid skirt'}
]
export const garmentPresets=[...starter.garments,...jewelryPresets,...garmentVariants]
// Keep old outfits and Reset working without a second card for the same knit.
export const findPreset=id=>garmentPresets.find(p=>p.id===(id==='knitTuck'?'knitCrew':id))

export function wearAccessorySet(state,pack){
  // Stage the additions together so a full wardrobe cannot leave a partial set.
  const wardrobe=state.wardrobe??createWardrobe()
  const next={look:{...state.look},wardrobe:{...wardrobe,items:wardrobe.items.slice()}}
  for(const preset of accessoryPresets(pack).reverse())addAccessory(next,preset)
  state.wardrobe=next.wardrobe
  Object.assign(state.look,next.look)
}
export const wearSilverSet=state=>wearAccessorySet(state,includedAccessories)

export function addAccessory(state,preset){
  const item=addGarment(state.wardrobe??=createWardrobe(),preset.type,{accessory:preset.accessory})
  state.look.clothing=true
  state.look.shade='studio'
  return item
}
const outsideIn=['eyes','hat','neck','collar','belt','ribbon','coat','feet','dress','top','bottom','base','stocking']
const depthOf=type=>outsideIn.indexOf(garmentSlot(type)??type)

const alternatives={
  sweater:['sandTop'],pleats:['sandShorts'],
  sandTop:['sandTop','sweater','jacket'],sandShorts:['sandShorts','skirt']
}

export function addGarmentPreset(state,kind){
  const preset=findPreset(kind)
  if(!preset)throw Error('Choose a valid garment preset.')
  if(preset.accessory)return addAccessory(state,preset)
  const w=state.wardrobe??=createWardrobe()
  // Keep the starter pieces as editable alternatives when changing looks.
  const item=addGarment(w,preset.type,{name:preset.name,preset:kind})
  for(const other of w.items){
    if(other!==item&&(alternatives[kind]?.includes(other.type)||conflicts(item.type,other.type)))other.visible=false
  }
  state.look.clothing=true
  state.look.shade='studio'
  configure(item,kind)
  if(kind==='lockChain'&&w.items.some(i=>i.type==='tourTee'&&i.visible))item.regions.whole.fit.offset=40
  if(kind==='crossChain'&&w.items.some(i=>i.type==='laceTie'&&i.visible))Object.assign(item.regions.whole.fit,{offset:0,fine:true})
  if(kind==='tights')state.look.stockings=0
  if(kind==='pleats'||preset.slot==='bottom'||preset.slot==='dress')state.look.skirt=false
  // Insert beneath outer pieces even if tights are added last. Never
  // reorder layers the user already arranged.
  const depth=depthOf(item.type)
  const index=w.items.findLastIndex(i=>{
    const layer=depthOf(i.type)
    return layer>=0&&layer<depth
  })
  if(index>0)moveGarment(w,item.id,index)
  return item
}

// Stage a complete look independently so a failed addition cannot alter a project.
export function makeLook({ids},body){
  const state={look:{},wardrobe:createWardrobe()}
  for(const id of ids)addGarmentPreset(state,id)
  for(const item of state.wardrobe.items){
    if(item.preset==='tights')dyeNightTights(item,ids,body)
    if(item.type==='crossChain'&&ids.includes('laceTie'))Object.assign(item.regions.whole.fit,{offset:0,fine:true})
    if(item.type==='lockChain'&&ids.includes('tourTee'))item.regions.whole.fit.offset=40
  }
  return state.wardrobe
}

function configure(item,kind,knitVersion=2){
  if(kind==='knitTuck')item.regions.whole.fit.height=100
  else if(kind==='plaidInk')nightDesigns.plaidMini.inkPlaid(item)
  else if(kind==='garter'){
    setFabric(item,'whole','satin')
    editRegion(item,'whole','material','shader','woven')
    editRegion(item,'whole','material','color','#b1b2b0')
    const {band,bow}=item.regions
    band.fit.height=100
    Object.assign(band.contact,{width:16,ratio:78,stiffness:105,depth:1.5,bulge:65})
    Object.assign(bow.fit,{fan:true,turn:10})
    item.region='whole'
  }else if(kind==='tights'){
    item.damageProfile='staged'
    applySheerKnit(item,knitVersion)
    item.regions.band.fit.highTop=true
    item.regions.band.contact.enabled=false
    item.region='leg'
  }else if(kind==='pleats'){
    applyKnifePleats(item)
    editRegion(item,'whole','material','color','#6d8356')
    editRegion(item,'whole','material','weaveTiling',14.5)
  }else if(kind==='cardiganMist'){
    for(const [r,c] of [['whole','#7f93a8'],['bodice','#7f93a8'],['sleeves','#7f93a8'],
      ['neckline','#687b90'],['waistband','#63758a'],['cuffs','#5d6f83']])
      if(item.regions[r])editRegion(item,r,'material','color',c)
  }else if(kind==='knitStripe'){
    for(const [r,c] of [['whole','#3f556b'],['body','#3f556b'],['sleeves','#3f556b'],
      ['neck','#33465a'],['welt','#33465a'],['cuffs','#33465a']])
      if(item.regions[r])editRegion(item,r,'material','color',c)
    for(const r of ['whole','body','sleeves'])if(item.regions[r]){
      editRegion(item,r,'material','woolStripe',true)
      editRegion(item,r,'material','woolStripeColor','#e8ddc5')
      editRegion(item,r,'material','woolStripeWidth',9)
      editRegion(item,r,'material','woolStripeOffset',18)
    }
  }else if(kind==='leatherCognac'){
    for(const [r,c] of [['body','#8b4f2c'],['sleeves','#8b4f2c'],['lapels','#7a4325'],['belt','#7a4325']])
      if(item.regions[r])editRegion(item,r,'material','color',c)
  }else if(kind==='satinSlip'){
    for(const r of ['bodice','skirt','trim'])if(item.regions[r])setFabric(item,r,'satin')
    for(const [r,c] of [['bodice','#e8cda6'],['skirt','#e8cda6'],['trim','#d9bd94'],
      ['straps','#c9a878'],['lace','#d2b58c']])
      if(item.regions[r])editRegion(item,r,'material','color',c)
  }else if(kind==='hoodieTangerine'){
    for(const [r,c] of [['body','#e5672d'],['sleeves','#d95c25'],['hood','#e5672d'],
      ['pocket','#d95c25'],['stitching','#c95320'],['ribbing','#c2521f'],['cord','#f2dcc4']])
      if(item.regions[r])editRegion(item,r,'material','color',c)
  }else if(kind==='longTeeCream'){
    editRegion(item,'whole','material','color','#e7dfd0')
    editRegion(item,'finish','material','color','#dcd3c2')
    editRegion(item,'seams','material','color','#d4c9b6')
  }else if(kind==='cutoffLight'){
    for(const [r,c] of [['legs','#8b9fb2'],['pockets','#8195a8'],['waistband','#7b8fa2'],
      ['seams','#93a7b9'],['stitch','#d8d0bf'],['fringe','#d2cabb']])
      if(item.regions[r])editRegion(item,r,'material','color',c)
  }else if(kind==='plaidSage'){
    editRegion(item,'whole','material','color','#5f7055')
    editRegion(item,'whole','material','stripeColor','#d9d2bf')
    editRegion(item,'whole','material','stripeWidth',4)
    editRegion(item,'whole','material','weaveContrast',.13)
  }
}

// Keep Reset tied to the design after renaming, duplicating or reopening it.
// Legacy garments without a preset still use their original template defaults.
export function presetRegions(item){
  if(item.accessory)return createGarment(item.type,{id:item.id,accessory:item.accessory}).regions
  if(findPreset(item.preset)?.type!==item.type)return
  const base=createGarment(item.type,{id:item.id})
  // A reset retains each region's chosen response, including legacy tights.
  configure(base,item.preset,key=>item.regions[key].material.knitVersion??1)
  return base.regions
}
