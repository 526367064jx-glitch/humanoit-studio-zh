// 更多脸型 · 40 款命名面部预设
// 每款预设同时调整骨相（脸宽、颧骨、下颌、下巴、额头）与五官（眉眼、鼻、唇），
// 写入编辑器原生 face.* 控制项（范围均为 -100..100，0 为默认），一次可撤销编辑。
// 应用时会先把全部 face.* 归零再写入预设值，因此与 5×5 脸长×脸宽矩阵互不残留。
// 数值经过手工调校：单值均不超过 ±40，只有少数风格化特征（大眼、厚唇、深眼窝、硬汉下颌）接近 40。

export const FACE_PRESET_GROUPS = [
  { id: 'classic', zh: '经典骨相', en: 'Classic bone structure' },
  { id: 'mood', zh: '气质风格', en: 'Mood & style' },
  { id: 'trend', zh: '时尚轮廓', en: 'Trend profiles' },
  { id: 'editorial', zh: '时尚大片', en: 'Editorial' },
  { id: 'cinematic', zh: '电影角色', en: 'Cinematic characters' }
]

export const FACE_PRESETS = [
  // ───────── 经典骨相 ─────────
  { id: 'oval', group: 'classic', zh: '鹅蛋脸', en: 'Oval', descZh: '轮廓流畅匀称，颧骨柔和、下颌自然收窄，最百搭的经典脸型。', descEn: 'Smooth balanced outline, soft cheekbones and a naturally tapered jaw.',
    values: { 'face.faceWidth': -6, 'face.forehead': 4, 'face.temples': -4, 'face.cheekbone': 8, 'face.cheekHeight': 4, 'face.cheekVolume': 4, 'face.jawWidth': -14, 'face.jawHeight': -4, 'face.chinLength': -2, 'face.chinWidth': -10, 'face.chinDepth': -2, 'face.eyeTilt': 4 } },
  { id: 'melon', group: 'classic', zh: '瓜子脸', en: 'Melon seed', descZh: '额头适中、颧骨窄、下巴尖细，清秀灵动的东方古典脸型。', descEn: 'Moderate forehead, narrow cheeks and a delicately pointed chin.',
    values: { 'face.faceWidth': -14, 'face.forehead': 2, 'face.temples': -10, 'face.cheekbone': -4, 'face.cheekVolume': -8, 'face.jawWidth': -26, 'face.jawHeight': -6, 'face.chinLength': 10, 'face.chinWidth': -24, 'face.chinDepth': 2, 'face.eyeTilt': 6 } },
  { id: 'round', group: 'classic', zh: '圆润娃娃脸', en: 'Round baby face', descZh: '苹果肌饱满、下巴短圆，大而圆的眼睛带来减龄少女感。', descEn: 'Full apples of the cheeks, short round chin and big round eyes.',
    values: { 'face.faceWidth': 10, 'face.forehead': 4, 'face.cheekbone': -6, 'face.cheekVolume': 26, 'face.jawWidth': -4, 'face.jawHeight': -8, 'face.chinLength': -16, 'face.chinWidth': -6, 'face.chinDepth': -4, 'face.eyeSize': 16, 'face.eyeOpen': 8, 'face.eyeHeight': 2, 'face.noseLength': -10, 'face.noseWidth': -4, 'face.upperLip': 8, 'face.lowerLip': 10 } },
  { id: 'squareSoft', group: 'classic', zh: '方圆脸', en: 'Soft square', descZh: '下颌略显方正但转角柔和，端庄大气又不失亲和。', descEn: 'A softly squared jaw with gentle corners — poised and approachable.',
    values: { 'face.faceWidth': 10, 'face.temples': 2, 'face.cheekbone': 6, 'face.cheekVolume': 2, 'face.jawWidth': 20, 'face.jawHeight': -4, 'face.chinLength': -2, 'face.chinWidth': 14, 'face.browDepth': 6, 'face.noseDepth': 4 } },
  { id: 'squareStrong', group: 'classic', zh: '国字脸', en: 'Strong square', descZh: '额头宽、下颌角明显、下巴宽厚，轮廓硬朗有力量感。', descEn: 'Broad forehead, defined jaw angles and a solid chin — strong and decisive.',
    values: { 'face.faceWidth': 16, 'face.cheekbone': 12, 'face.cheekVolume': -2, 'face.jawWidth': 32, 'face.jawHeight': 0, 'face.chinLength': -4, 'face.chinWidth': 22, 'face.chinDepth': 4, 'face.browDepth': 12, 'face.browHeight': -4, 'face.noseDepth': 6 } },
  { id: 'heart', group: 'classic', zh: '心形脸', en: 'Heart', descZh: '额头与颧骨较宽、下巴窄尖，上宽下窄的甜美轮廓。', descEn: 'Wide forehead and cheekbones tapering into a narrow, pointed chin.',
    values: { 'face.forehead': 8, 'face.temples': 10, 'face.cheekbone': 14, 'face.cheekHeight': 6, 'face.cheekVolume': 4, 'face.jawWidth': -22, 'face.jawHeight': -4, 'face.chinLength': 8, 'face.chinWidth': -22, 'face.eyeSize': 4, 'face.cornerLift': 4 } },
  { id: 'diamond', group: 'classic', zh: '菱形脸', en: 'Diamond', descZh: '额头偏窄、颧骨高而突出、下巴尖，立体感强的高颧骨轮廓。', descEn: 'Narrow temples, prominent high cheekbones and a pointed chin.',
    values: { 'face.faceWidth': -2, 'face.forehead': -4, 'face.temples': -14, 'face.cheekbone': 22, 'face.cheekHeight': 10, 'face.cheekVolume': -8, 'face.jawWidth': -18, 'face.jawHeight': -2, 'face.chinLength': 6, 'face.chinWidth': -18, 'face.eyeTilt': 8 } },
  { id: 'long', group: 'classic', zh: '长形脸', en: 'Long', descZh: '三庭纵向舒展、鼻长下巴长，成熟知性的长脸轮廓。', descEn: 'Elongated vertical thirds with a longer nose and chin — mature and intellectual.',
    values: { 'face.faceWidth': -4, 'face.forehead': 8, 'face.temples': -4, 'face.cheekbone': 2, 'face.cheekVolume': -4, 'face.jawWidth': -4, 'face.jawHeight': 6, 'face.chinLength': 18, 'face.noseLength': 12, 'face.mouthHeight': 4, 'face.eyeHeight': -4, 'face.mouthWidth': -2 } },

  // ───────── 气质风格 ─────────
  { id: 'cool', group: 'mood', zh: '清冷淡颜', en: 'Cool & understated', descZh: '面部留白舒展、五官清秀纤细，高鼻梁薄唇，气质疏离而干净。', descEn: 'Airy facial proportions, fine features, high bridge and thin lips — aloof and clean.',
    values: { 'face.faceWidth': -8, 'face.temples': -8, 'face.cheekbone': 2, 'face.cheekVolume': -8, 'face.jawWidth': -12, 'face.chinWidth': -10, 'face.browHeight': 4, 'face.browArch': 2, 'face.browDepth': -6, 'face.eyeSize': -6, 'face.eyeTilt': -4, 'face.eyeSpace': 4, 'face.bridge': 12, 'face.noseWidth': -14, 'face.noseLength': 6, 'face.noseDepth': 4, 'face.tipAngle': 2, 'face.mouthWidth': -8, 'face.upperLip': 2, 'face.lowerLip': 2, 'face.mouthDepth': -2 } },
  { id: 'glam', group: 'mood', zh: '明艳浓颜', en: 'Bold & glamorous', descZh: '大眼睛、浓眉弓、立体高鼻与饱满红唇，五官大而抓人。', descEn: 'Big eyes, arched brows, a sculpted nose and full lips — bold, vivid features.',
    values: { 'face.faceWidth': 4, 'face.cheekbone': 14, 'face.cheekHeight': 6, 'face.cheekVolume': 6, 'face.jawWidth': -6, 'face.chinLength': 4, 'face.eyeSize': 18, 'face.eyeOpen': 12, 'face.eyeWidth': 10, 'face.eyeSpace': 2, 'face.eyeTilt': 6, 'face.browHeight': 2, 'face.browArch': 10, 'face.browDepth': 8, 'face.bridge': 14, 'face.noseWidth': -8, 'face.noseLength': -2, 'face.noseDepth': 14, 'face.tipAngle': 4, 'face.mouthWidth': 14, 'face.upperLip': 18, 'face.lowerLip': 20, 'face.mouthDepth': 8, 'face.cornerLift': 4 } },
  { id: 'sweet', group: 'mood', zh: '甜美邻家', en: 'Sweet girl next door', descZh: '面颊圆润、眼角微扬带笑，小翘鼻与上扬嘴角亲切可人。', descEn: 'Full cheeks, softly lifted eyes, a button nose and an easy smile.',
    values: { 'face.faceWidth': 4, 'face.cheekbone': -4, 'face.cheekVolume': 16, 'face.jawWidth': -8, 'face.chinLength': -8, 'face.chinWidth': -4, 'face.chinDepth': -2, 'face.eyeSize': 12, 'face.eyeOpen': 8, 'face.eyeTilt': 6, 'face.eyeSpace': 2, 'face.browHeight': -2, 'face.browArch': 8, 'face.browDepth': -2, 'face.noseLength': -6, 'face.noseDepth': -2, 'face.tipAngle': 8, 'face.mouthWidth': 4, 'face.upperLip': 8, 'face.lowerLip': 10, 'face.cornerLift': 10, 'face.mouthHeight': 2 } },
  { id: 'mature', group: 'mood', zh: '知性御姐', en: 'Poised & mature', descZh: '高颧骨长脸、细长凤眼微挑，高鼻深目，成熟自信的气场。', descEn: 'Long face, high cheekbones, lifted elongated eyes and a confident mature air.',
    values: { 'face.faceWidth': -6, 'face.temples': -6, 'face.forehead': 4, 'face.cheekbone': 14, 'face.cheekHeight': 8, 'face.cheekVolume': -6, 'face.jawWidth': -4, 'face.jawHeight': 4, 'face.chinLength': 12, 'face.eyeSize': 2, 'face.eyeTilt': 14, 'face.eyeOpen': 2, 'face.eyeWidth': 6, 'face.eyeSpace': 4, 'face.browHeight': 4, 'face.browArch': 10, 'face.browDepth': 4, 'face.bridge': 10, 'face.noseWidth': -12, 'face.noseLength': 10, 'face.noseDepth': 6, 'face.tipAngle': -4, 'face.mouthWidth': 6, 'face.upperLip': 6, 'face.lowerLip': 4, 'face.cornerLift': 2 } },
  { id: 'boyish', group: 'mood', zh: '少年感', en: 'Boyish', descZh: '眉眼舒展、平直眉形，下颌线清晰，干净清爽的少年气。', descEn: 'Relaxed brows, a clean jawline and crisp, youthful freshness.',
    values: { 'face.faceWidth': 2, 'face.forehead': 2, 'face.cheekbone': 4, 'face.cheekVolume': -4, 'face.jawWidth': 10, 'face.jawHeight': -2, 'face.chinWidth': 6, 'face.chinLength': 0, 'face.browDepth': 8, 'face.browHeight': -4, 'face.browArch': -6, 'face.eyeSize': -2, 'face.eyeOpen': 2, 'face.eyeTilt': 2, 'face.bridge': 6, 'face.noseWidth': 2, 'face.noseDepth': 4, 'face.tipAngle': -2, 'face.mouthWidth': 8, 'face.upperLip': 2, 'face.lowerLip': 2, 'face.mouthDepth': 2 } },
  { id: 'mixed', group: 'mood', zh: '混血立体', en: 'Mixed sculpt', descZh: '深眼窝、高眉骨、高鼻梁，颧骨立体，轮廓深邃分明。', descEn: 'Deep-set eyes, strong brow bone, high nose bridge and sculpted cheekbones.',
    values: { 'face.faceWidth': -2, 'face.temples': -4, 'face.forehead': 2, 'face.cheekbone': 18, 'face.cheekHeight': 10, 'face.cheekVolume': -6, 'face.jawWidth': -4, 'face.chinLength': 4, 'face.chinWidth': -2, 'face.chinDepth': 4, 'face.browDepth': 16, 'face.browHeight': 4, 'face.browArch': 8, 'face.eyeDepth': 22, 'face.eyeSize': 8, 'face.eyeOpen': 4, 'face.eyeTilt': 6, 'face.eyeWidth': 6, 'face.eyeSpace': -2, 'face.bridge': 26, 'face.noseWidth': -10, 'face.noseLength': 8, 'face.noseDepth': 22, 'face.tipAngle': 2, 'face.mouthWidth': 8, 'face.upperLip': 10, 'face.lowerLip': 12, 'face.mouthDepth': 10 } },
  { id: 'retro', group: 'mood', zh: '复古港风', en: 'Retro Hong Kong', descZh: '浓眉深目、方圆下颌、饱满红唇，明艳大气的复古港星韵味。', descEn: 'Thick brows, a rounded square jaw and full lips — glamorous retro Hong Kong charm.',
    values: { 'face.faceWidth': 4, 'face.cheekbone': 10, 'face.cheekVolume': 4, 'face.jawWidth': 10, 'face.jawHeight': 0, 'face.chinWidth': 8, 'face.chinLength': 2, 'face.browDepth': 14, 'face.browHeight': -2, 'face.browArch': 6, 'face.eyeSize': 6, 'face.eyeOpen': 4, 'face.eyeTilt': 8, 'face.eyeWidth': 6, 'face.bridge': 8, 'face.noseWidth': -4, 'face.noseLength': 2, 'face.noseDepth': 8, 'face.mouthWidth': 8, 'face.upperLip': 14, 'face.lowerLip': 16, 'face.mouthDepth': 6 } },
  { id: 'innocent', group: 'mood', zh: '无辜幼态', en: 'Innocent youth', descZh: '短脸大眼、下垂眼尾、短鼻小口，纯真无辜的幼态脸。', descEn: 'Short face, big softly drooping eyes, a small nose and small mouth — pure and childlike.',
    values: { 'face.faceWidth': 8, 'face.forehead': 6, 'face.cheekbone': -6, 'face.cheekVolume': 22, 'face.jawWidth': -10, 'face.jawHeight': -8, 'face.chinLength': -18, 'face.chinWidth': -6, 'face.chinDepth': -2, 'face.eyeHeight': 6, 'face.browHeight': 6, 'face.browDepth': -8, 'face.browArch': -2, 'face.eyeSize': 18, 'face.eyeOpen': 10, 'face.eyeTilt': -6, 'face.eyeSpace': 4, 'face.eyeWidth': 4, 'face.noseWidth': -2, 'face.noseLength': -14, 'face.noseDepth': -4, 'face.tipAngle': 10, 'face.mouthHeight': -4, 'face.mouthWidth': -8, 'face.upperLip': 8, 'face.lowerLip': 10, 'face.cornerLift': 6 } },

  // ───────── 时尚轮廓 ─────────
  { id: 'aloof', group: 'trend', zh: '高级厌世脸', en: 'High-fashion aloof', descZh: '宽眼距、微垂眼皮、平直嘴角，冷感松弛的高级时装脸。', descEn: 'Wide-set eyes, relaxed lids and a flat mouth — cool and effortless high-fashion.',
    values: { 'face.faceWidth': -2, 'face.temples': -6, 'face.cheekbone': 10, 'face.cheekHeight': 8, 'face.cheekVolume': -12, 'face.jawWidth': -6, 'face.jawHeight': 4, 'face.chinLength': 6, 'face.chinWidth': -4, 'face.browHeight': 6, 'face.browArch': -4, 'face.browDepth': -4, 'face.eyeSize': -4, 'face.eyeOpen': -14, 'face.eyeTilt': -6, 'face.eyeSpace': 12, 'face.eyeWidth': 4, 'face.eyeDepth': -4, 'face.bridge': 6, 'face.noseWidth': -10, 'face.noseLength': 6, 'face.tipAngle': -6, 'face.mouthHeight': -2, 'face.mouthWidth': 2, 'face.upperLip': 2, 'face.lowerLip': 6, 'face.cornerLift': -8 } },
  { id: 'cat', group: 'trend', zh: '猫系脸', en: 'Feline', descZh: '外眼角明显上挑、颧骨精致、小翘鼻，慵懒又撩人的猫系五官。', descEn: 'Sharply lifted outer eyes, delicate cheekbones and a small upturned nose.',
    values: { 'face.cheekbone': 12, 'face.cheekVolume': 8, 'face.jawWidth': -14, 'face.chinLength': -6, 'face.chinWidth': -12, 'face.eyeTilt': 18, 'face.eyeOpen': 4, 'face.eyeSize': 6, 'face.eyeWidth': 8, 'face.browHeight': 2, 'face.browArch': 12, 'face.browDepth': 4, 'face.noseWidth': -10, 'face.noseLength': -6, 'face.noseDepth': 2, 'face.tipAngle': 12, 'face.mouthWidth': 2, 'face.upperLip': 8, 'face.lowerLip': 6, 'face.cornerLift': 4 } },
  { id: 'dog', group: 'trend', zh: '犬系脸', en: 'Puppy', descZh: '圆眼、眼尾微垂、面颊圆润，亲切无害的犬系邻家感。', descEn: 'Round eyes with softly drooping corners and full cheeks — friendly and harmless.',
    values: { 'face.faceWidth': 6, 'face.cheekVolume': 18, 'face.jawWidth': -8, 'face.chinLength': -10, 'face.chinWidth': -4, 'face.eyeTilt': -12, 'face.eyeSize': 10, 'face.eyeOpen': 6, 'face.eyeWidth': 2, 'face.eyeSpace': 2, 'face.browHeight': -2, 'face.browArch': 4, 'face.noseWidth': 2, 'face.noseLength': -6, 'face.noseDepth': -2, 'face.tipAngle': 6, 'face.mouthWidth': 2, 'face.upperLip': 6, 'face.lowerLip': 8, 'face.cornerLift': 10 } },
  { id: 'fox', group: 'trend', zh: '狐系脸', en: 'Fox', descZh: '窄长脸、细长上挑眼、尖下巴，眉眼精致而略带魅惑。', descEn: 'Narrow long face, slim upturned eyes and a pointed chin — refined and alluring.',
    values: { 'face.faceWidth': -12, 'face.temples': -8, 'face.cheekbone': 12, 'face.cheekHeight': 10, 'face.cheekVolume': -14, 'face.jawWidth': -18, 'face.chinLength': 8, 'face.chinWidth': -20, 'face.chinDepth': 2, 'face.eyeSize': -2, 'face.eyeOpen': -2, 'face.eyeTilt': 22, 'face.eyeWidth': 10, 'face.eyeSpace': 2, 'face.browHeight': 2, 'face.browArch': 14, 'face.browDepth': 4, 'face.bridge': 10, 'face.noseWidth': -14, 'face.noseLength': 10, 'face.noseDepth': 8, 'face.tipAngle': -8, 'face.mouthWidth': 4, 'face.upperLip': 4, 'face.lowerLip': 4, 'face.cornerLift': -2 } },
  { id: 'deer', group: 'trend', zh: '鹿系脸', en: 'Deer', descZh: '清澈大眼、圆润眼型、饱满额头，灵气又温柔的鹿系少女。', descEn: 'Large clear round eyes, a full forehead and a gentle, lively air.',
    values: { 'face.faceWidth': 2, 'face.forehead': 6, 'face.cheekbone': 2, 'face.cheekHeight': 4, 'face.cheekVolume': 6, 'face.jawWidth': -8, 'face.chinLength': -4, 'face.chinWidth': -6, 'face.eyeSize': 22, 'face.eyeOpen': 14, 'face.eyeWidth': 8, 'face.eyeSpace': 6, 'face.browHeight': 4, 'face.browArch': 4, 'face.browDepth': -2, 'face.bridge': 4, 'face.noseWidth': -6, 'face.noseLength': -4, 'face.noseDepth': 2, 'face.tipAngle': 6, 'face.mouthWidth': -2, 'face.upperLip': 6, 'face.lowerLip': 8, 'face.mouthDepth': 2, 'face.cornerLift': 4 } },
  { id: 'catfish', group: 'trend', zh: '鲶鱼系高级脸', en: 'Catfish high-fashion', descZh: '宽眼距、高颧骨、宽嘴厚唇，非传统却极有辨识度的超模脸。', descEn: 'Wide-set eyes, high cheekbones and a wide full mouth — unconventional runway presence.',
    values: { 'face.faceWidth': 2, 'face.temples': -4, 'face.cheekbone': 20, 'face.cheekHeight': 12, 'face.cheekVolume': -6, 'face.jawWidth': 4, 'face.chinLength': 2, 'face.chinWidth': 6, 'face.eyeSpace': 18, 'face.eyeSize': 2, 'face.eyeOpen': -2, 'face.eyeTilt': 4, 'face.eyeWidth': 8, 'face.eyeDepth': 4, 'face.browHeight': 2, 'face.browArch': -2, 'face.browDepth': 4, 'face.bridge': 4, 'face.noseWidth': 4, 'face.noseLength': -2, 'face.noseDepth': 4, 'face.tipAngle': 4, 'face.mouthWidth': 22, 'face.upperLip': 22, 'face.lowerLip': 24, 'face.mouthDepth': 10, 'face.cornerLift': 2 } },
  { id: 'doll', group: 'trend', zh: '娃娃系', en: 'Doll', descZh: '超短脸、超大圆眼、短鼻小嘴，像精致人偶般的梦幻五官。', descEn: 'Ultra-short face, huge round eyes, tiny nose and small rosebud lips — doll-like.',
    values: { 'face.faceWidth': 10, 'face.forehead': 8, 'face.cheekbone': -10, 'face.cheekVolume': 26, 'face.jawWidth': -14, 'face.jawHeight': -10, 'face.chinLength': -26, 'face.chinWidth': -10, 'face.chinDepth': -4, 'face.eyeHeight': 8, 'face.browHeight': 8, 'face.browDepth': -10, 'face.eyeSize': 26, 'face.eyeOpen': 14, 'face.eyeWidth': 8, 'face.eyeSpace': 4, 'face.eyeTilt': -4, 'face.bridge': -6, 'face.noseWidth': -8, 'face.noseLength': -18, 'face.noseDepth': -6, 'face.tipAngle': 14, 'face.mouthHeight': -6, 'face.mouthWidth': -12, 'face.upperLip': 10, 'face.lowerLip': 12, 'face.mouthDepth': 2, 'face.cornerLift': 8 } },
  { id: 'salt', group: 'trend', zh: '盐系脸', en: 'Salt-style', descZh: '干净利落、细长单眼皮感、薄唇，清淡克制的盐系气质。', descEn: 'Clean and crisp — slim understated eyes, thin lips and a calm salt-style air.',
    values: { 'face.faceWidth': -2, 'face.forehead': 2, 'face.cheekbone': 6, 'face.cheekVolume': -10, 'face.jawWidth': 2, 'face.chinLength': 2, 'face.browArch': -8, 'face.eyeSize': -8, 'face.eyeOpen': -6, 'face.eyeWidth': 2, 'face.eyeSpace': 6, 'face.bridge': 6, 'face.noseLength': 2, 'face.noseDepth': 2, 'face.tipAngle': -2, 'face.upperLip': -8, 'face.lowerLip': -8, 'face.cornerLift': -2 } },

  // ───────── 时尚大片 ─────────
  { id: 'highCheekSquare', group: 'editorial', zh: '高颧方颌', en: 'High-cheek square jaw', descZh: '高颧骨配宽而方的下颌，面颊略带凹陷，轮廓利落硬朗，适合高级时装大片。', descEn: 'High cheekbones over a broad square jaw with hollowed cheeks - crisp, sculptural and editorial.',
    values: { 'face.faceWidth': 10, 'face.temples': -6, 'face.skullDepth': 6, 'face.cheekbone': 30, 'face.cheekHeight': 18, 'face.cheekVolume': -18, 'face.jawWidth': 32, 'face.jawHeight': 6, 'face.chinLength': 4, 'face.chinWidth': 22, 'face.chinDepth': 10, 'face.browDepth': 14, 'face.browHeight': -6, 'face.eyeSize': -6, 'face.eyeOpen': -8, 'face.eyeTilt': 8, 'face.eyeSpace': 6, 'face.bridge': 14, 'face.noseWidth': -8, 'face.noseLength': 6, 'face.tipAngle': -4, 'face.mouthWidth': 8, 'face.upperLip': 2, 'face.lowerLip': 4, 'face.cornerLift': -6 } },
  { id: 'sharpHeart', group: 'editorial', zh: '锐角心形', en: 'Sharp heart', descZh: '额头与颧骨宽展、太阳穴饱满，下颌急剧收窄到尖细下巴，上宽下窄的心形轮廓。', descEn: 'Broad forehead and cheekbones tapering sharply into a narrow pointed chin - a graphic heart shape.',
    values: { 'face.faceWidth': 2, 'face.forehead': 14, 'face.temples': 16, 'face.skullDepth': 2, 'face.cheekbone': 22, 'face.cheekHeight': 10, 'face.cheekVolume': 2, 'face.jawWidth': -24, 'face.jawHeight': -6, 'face.chinLength': 12, 'face.chinWidth': -28, 'face.chinDepth': 4, 'face.eyeSize': 8, 'face.eyeOpen': 6, 'face.eyeTilt': 4, 'face.eyeSpace': 4, 'face.browHeight': 4, 'face.browArch': 8, 'face.noseWidth': -10, 'face.noseLength': 2, 'face.tipAngle': 8, 'face.mouthWidth': -6, 'face.upperLip': 8, 'face.lowerLip': 10, 'face.cornerLift': 4 } },
  { id: 'facetedDiamond', group: 'editorial', zh: '切面菱形', en: 'Faceted diamond', descZh: '窄额窄下颌、颧骨高而外扩，面颊清瘦有切面感，眉眼深邃的立体菱形脸。', descEn: 'Narrow forehead and jaw frame high flared cheekbones and hollow planes - a faceted diamond face.',
    values: { 'face.faceWidth': -8, 'face.forehead': -10, 'face.temples': -18, 'face.cheekbone': 34, 'face.cheekHeight': 20, 'face.cheekVolume': -24, 'face.jawWidth': -22, 'face.jawHeight': 2, 'face.chinLength': 10, 'face.chinWidth': -20, 'face.chinDepth': 6, 'face.browDepth': 16, 'face.browHeight': -2, 'face.eyeDepth': 10, 'face.eyeSize': -4, 'face.eyeOpen': -6, 'face.eyeTilt': 10, 'face.eyeSpace': 2, 'face.bridge': 16, 'face.noseWidth': -12, 'face.noseLength': 8, 'face.mouthWidth': -4, 'face.upperLip': 2, 'face.lowerLip': 4, 'face.cornerLift': -2 } },
  { id: 'longOval', group: 'editorial', zh: '长鹅蛋', en: 'Long oval', descZh: '三庭拉长但轮廓依然圆顺，额头与颧骨过渡柔和，下颌轻收，清瘦修长的长鹅蛋脸。', descEn: 'Elongated vertical thirds with a smooth oval outline, soft cheekbones and a gently tapered jaw.',
    values: { 'face.faceWidth': -8, 'face.forehead': 10, 'face.temples': -2, 'face.cheekbone': 4, 'face.cheekHeight': 6, 'face.cheekVolume': -8, 'face.jawWidth': -12, 'face.jawHeight': 6, 'face.chinLength': 16, 'face.chinWidth': -12, 'face.chinDepth': -2, 'face.eyeSize': -2, 'face.eyeHeight': -6, 'face.eyeWidth': 4, 'face.eyeTilt': 2, 'face.eyeSpace': 4, 'face.browHeight': 4, 'face.browArch': 4, 'face.noseWidth': -10, 'face.noseLength': 16, 'face.noseDepth': 4, 'face.tipAngle': -2, 'face.mouthWidth': -4, 'face.upperLip': 4, 'face.lowerLip': 6, 'face.mouthHeight': 4 } },
  { id: 'neotenous', group: 'editorial', zh: '圆幼态', en: 'Neotenous round', descZh: '短脸宽额、面颊极度饱满、下巴短小后缩，眼距宽的大圆眼带来强幼态感。', descEn: 'Short wide face, extremely full cheeks, tiny recessed chin and wide-set round eyes - strongly neotenous.',
    values: { 'face.faceWidth': 14, 'face.forehead': 6, 'face.cheekbone': -12, 'face.cheekVolume': 32, 'face.jawWidth': -12, 'face.jawHeight': -12, 'face.chinLength': -28, 'face.chinWidth': -12, 'face.chinDepth': -6, 'face.eyeSize': 26, 'face.eyeOpen': 12, 'face.eyeHeight': 8, 'face.eyeSpace': 12, 'face.eyeWidth': 6, 'face.eyeTilt': -6, 'face.browHeight': 8, 'face.browArch': -2, 'face.browDepth': -10, 'face.bridge': -6, 'face.noseWidth': -10, 'face.noseLength': -16, 'face.tipAngle': 12, 'face.mouthHeight': -6, 'face.mouthWidth': -12, 'face.upperLip': 10, 'face.lowerLip': 12, 'face.cornerLift': 6 } },
  { id: 'elder', group: 'editorial', zh: '暮年骨相', en: 'Aged elder', descZh: '面颊凹陷、眉弓与颧骨突出，眼窝深、眼皮下垂，薄唇嘴角下垂，呈现老年骨相。', descEn: 'Hollow cheeks, prominent brow and cheekbones, deep-set drooping eyes and thin downturned lips - an aged face.',
    values: { 'face.faceWidth': -4, 'face.forehead': -6, 'face.temples': -10, 'face.cheekbone': 18, 'face.cheekHeight': 12, 'face.cheekVolume': -30, 'face.jawWidth': 6, 'face.jawHeight': 10, 'face.chinLength': 8, 'face.chinWidth': 4, 'face.chinDepth': 4, 'face.browDepth': 14, 'face.browHeight': -8, 'face.eyeSize': -8, 'face.eyeOpen': -18, 'face.eyeHeight': -8, 'face.eyeDepth': 10, 'face.eyeTilt': -8, 'face.eyeSpace': 4, 'face.bridge': 8, 'face.noseWidth': 6, 'face.noseLength': 14, 'face.noseDepth': 8, 'face.tipAngle': -10, 'face.mouthWidth': -8, 'face.mouthHeight': -4, 'face.mouthDepth': -6, 'face.upperLip': -18, 'face.lowerLip': -20, 'face.cornerLift': -16, 'face.earSize': 8, 'face.earHeight': 6 } },
  { id: 'rugged', group: 'editorial', zh: '硬汉', en: 'Rugged tough', descZh: '眉弓粗重低平、下颌宽厚方正、颧骨硬朗，眼窝深、鼻梁宽厚，阳刚的硬汉脸。', descEn: 'Heavy low brows, broad squared jaw and hard cheekbones with a strong nose - a rugged masculine face.',
    values: { 'face.faceWidth': 16, 'face.skullDepth': 12, 'face.temples': 4, 'face.cheekbone': 16, 'face.cheekHeight': 6, 'face.cheekVolume': -12, 'face.jawWidth': 38, 'face.jawHeight': -6, 'face.chinLength': -4, 'face.chinWidth': 28, 'face.chinDepth': 16, 'face.browDepth': 30, 'face.browHeight': -16, 'face.browArch': -12, 'face.eyeSize': -14, 'face.eyeOpen': -10, 'face.eyeDepth': 12, 'face.eyeTilt': -4, 'face.eyeSpace': -2, 'face.bridge': 12, 'face.noseWidth': 14, 'face.noseLength': 6, 'face.noseDepth': 18, 'face.tipAngle': -4, 'face.mouthWidth': 10, 'face.upperLip': -10, 'face.lowerLip': -8, 'face.mouthDepth': 6, 'face.cornerLift': -8 } },
  { id: 'runway', group: 'editorial', zh: '超模', en: 'Runway supermodel', descZh: '极高颧骨、面颊清瘦、下颌线分明，宽眼距细长上挑眼与厚唇，强势的超模大片脸。', descEn: 'Razor-sharp cheekbones, hollow cheeks, a defined jaw and wide-set lifted eyes with full lips - runway supermodel.',
    values: { 'face.faceWidth': -10, 'face.forehead': -2, 'face.temples': -14, 'face.skullDepth': 8, 'face.cheekbone': 34, 'face.cheekHeight': 22, 'face.cheekVolume': -26, 'face.jawWidth': 12, 'face.jawHeight': 10, 'face.chinLength': 8, 'face.chinWidth': 4, 'face.chinDepth': 8, 'face.eyeSize': -6, 'face.eyeOpen': -8, 'face.eyeTilt': 14, 'face.eyeSpace': 12, 'face.eyeWidth': 8, 'face.browHeight': 10, 'face.browArch': -4, 'face.browDepth': 12, 'face.bridge': 16, 'face.noseWidth': -16, 'face.noseLength': 8, 'face.noseDepth': 10, 'face.tipAngle': -6, 'face.mouthWidth': 16, 'face.mouthHeight': -4, 'face.upperLip': 12, 'face.lowerLip': 14, 'face.cornerLift': -6 } },

  // ───────── 电影角色 ─────────
  { id: 'exotic', group: 'cinematic', zh: '异域', en: 'Exotic dramatic', descZh: '深眼窝、高眉骨与高鼻梁，颧骨外扩、鼻头微钩，浓眉大眼厚唇的异域浓烈长相。', descEn: 'Deep sockets, high brow and bridge, flared cheekbones, slightly hooked nose and full lips - exotic and dramatic.',
    values: { 'face.faceWidth': 6, 'face.forehead': 2, 'face.temples': -2, 'face.skullDepth': 10, 'face.cheekbone': 28, 'face.cheekHeight': 14, 'face.cheekVolume': 4, 'face.jawWidth': 10, 'face.jawHeight': 2, 'face.chinLength': 4, 'face.chinWidth': 6, 'face.chinDepth': 10, 'face.browDepth': 24, 'face.browHeight': 6, 'face.browArch': 12, 'face.eyeDepth': 26, 'face.eyeSize': 12, 'face.eyeOpen': 6, 'face.eyeTilt': 12, 'face.eyeSpace': -2, 'face.bridge': 30, 'face.noseWidth': 8, 'face.noseLength': 10, 'face.noseDepth': 22, 'face.tipAngle': -12, 'face.mouthWidth': 18, 'face.upperLip': 22, 'face.lowerLip': 26, 'face.mouthDepth': 12, 'face.cornerLift': 2 } },
  { id: 'fragile', group: 'cinematic', zh: '病娇冷感', en: 'Fragile cold', descZh: '窄脸削瘦、面颊凹陷、下颌细窄，大而空洞的眼睛配下垂眼尾与薄唇，病态冷感。', descEn: 'Gaunt narrow face, hollow cheeks and a tiny jaw with large hollow eyes, drooping corners and thin lips - fragile and cold.',
    values: { 'face.faceWidth': -14, 'face.forehead': 2, 'face.temples': -12, 'face.skullDepth': -4, 'face.cheekbone': 8, 'face.cheekHeight': 8, 'face.cheekVolume': -28, 'face.jawWidth': -22, 'face.jawHeight': -4, 'face.chinLength': 6, 'face.chinWidth': -18, 'face.chinDepth': -6, 'face.browDepth': -12, 'face.browHeight': 8, 'face.browArch': -6, 'face.eyeDepth': -14, 'face.eyeSize': 16, 'face.eyeOpen': 8, 'face.eyeHeight': 6, 'face.eyeTilt': -10, 'face.eyeSpace': 8, 'face.eyeWidth': 6, 'face.bridge': 4, 'face.noseWidth': -14, 'face.noseLength': 4, 'face.noseDepth': -6, 'face.tipAngle': 6, 'face.mouthWidth': -10, 'face.upperLip': 2, 'face.lowerLip': 6, 'face.mouthHeight': -4, 'face.cornerLift': -12 } },
  { id: 'villain', group: 'cinematic', zh: '冷峻反派', en: 'Cold villain', descZh: '薄而上挑的剑眉、细长鹰眼、高颧骨与尖下巴，鹰钩鼻配薄唇冷笑的反派骨相。', descEn: 'Thin arched brows, narrow hawk eyes, high cheekbones, a pointed chin, hooked nose and thin cold lips - the villain.',
    values: { 'face.faceWidth': -6, 'face.forehead': 4, 'face.temples': -8, 'face.cheekbone': 26, 'face.cheekHeight': 16, 'face.cheekVolume': -18, 'face.jawWidth': 0, 'face.jawHeight': 8, 'face.chinLength': 12, 'face.chinWidth': -8, 'face.chinDepth': 10, 'face.browDepth': 10, 'face.browHeight': 8, 'face.browArch': 22, 'face.eyeDepth': 8, 'face.eyeSize': -8, 'face.eyeOpen': -14, 'face.eyeHeight': -4, 'face.eyeTilt': 20, 'face.eyeSpace': 0, 'face.bridge': 18, 'face.noseWidth': -12, 'face.noseLength': 12, 'face.noseDepth': 14, 'face.tipAngle': -18, 'face.mouthWidth': 2, 'face.upperLip': -10, 'face.lowerLip': -6, 'face.mouthDepth': 4, 'face.cornerLift': -10 } },
  { id: 'noirDetective', group: 'cinematic', zh: '黑色侦探', en: 'Noir detective', descZh: '粗重压低的眉骨、深邃眼窝、方阔下颌与宽下巴，鼻梁厚实、嘴角紧抿的黑色电影硬派脸。', descEn: 'Heavy lowered brow, deep eye sockets, broad square jaw, strong nose and a tight mouth - a film noir detective.',
    values: { 'face.faceWidth': 10, 'face.forehead': 4, 'face.skullDepth': 8, 'face.cheekbone': 12, 'face.cheekHeight': 6, 'face.cheekVolume': -14, 'face.jawWidth': 30, 'face.jawHeight': 0, 'face.chinLength': 2, 'face.chinWidth': 24, 'face.chinDepth': 14, 'face.browDepth': 26, 'face.browHeight': -12, 'face.browArch': -8, 'face.eyeDepth': 14, 'face.eyeSize': -10, 'face.eyeOpen': -16, 'face.eyeTilt': -6, 'face.eyeSpace': 2, 'face.bridge': 12, 'face.noseWidth': 10, 'face.noseLength': 8, 'face.noseDepth': 14, 'face.tipAngle': -6, 'face.mouthWidth': 6, 'face.upperLip': -8, 'face.lowerLip': -6, 'face.cornerLift': -10 } },
  { id: 'warrior', group: 'cinematic', zh: '飒爽战士', en: 'Battle warrior', descZh: '高颧骨配方下颌、颧弓外扩，眉眼压低、眼神锐利，鼻梁挺直，轮廓充满力量与英气。', descEn: 'High cheekbones over a square jaw, low brows, sharp narrow eyes and a straight nose - a powerful warrior face.',
    values: { 'face.faceWidth': 8, 'face.forehead': 2, 'face.cheekbone': 28, 'face.cheekHeight': 14, 'face.cheekVolume': -16, 'face.jawWidth': 26, 'face.jawHeight': 10, 'face.chinLength': 4, 'face.chinWidth': 18, 'face.chinDepth': 10, 'face.browDepth': 22, 'face.browHeight': -10, 'face.browArch': -6, 'face.eyeDepth': 8, 'face.eyeSize': -6, 'face.eyeOpen': -4, 'face.eyeTilt': 12, 'face.eyeSpace': 2, 'face.bridge': 14, 'face.noseWidth': -4, 'face.noseLength': 4, 'face.noseDepth': 10, 'face.tipAngle': -4, 'face.mouthWidth': 6, 'face.upperLip': 2, 'face.lowerLip': 4, 'face.cornerLift': -6 } },
  { id: 'vampire', group: 'cinematic', zh: '暗夜吸血鬼', en: 'Vampire', descZh: '苍白削瘦的高颧脸、尖耳与尖下巴，眼窝深陷、眼角上挑，薄唇微扬的吸血鬼骨相。', descEn: 'Gaunt high cheekbones, pointed ears and chin, sunken upturned eyes and thin curling lips - a vampire.',
    values: { 'face.faceWidth': -10, 'face.forehead': 2, 'face.temples': -10, 'face.skullDepth': 8, 'face.cheekbone': 32, 'face.cheekHeight': 20, 'face.cheekVolume': -24, 'face.jawWidth': -6, 'face.jawHeight': 8, 'face.chinLength': 14, 'face.chinWidth': -12, 'face.chinDepth': 12, 'face.browDepth': 8, 'face.browHeight': 8, 'face.browArch': 18, 'face.eyeDepth': 14, 'face.eyeSize': -4, 'face.eyeOpen': -12, 'face.eyeHeight': -2, 'face.eyeTilt': 18, 'face.eyeSpace': 4, 'face.bridge': 18, 'face.noseWidth': -14, 'face.noseLength': 10, 'face.noseDepth': 12, 'face.tipAngle': -14, 'face.mouthWidth': 0, 'face.upperLip': -6, 'face.lowerLip': 2, 'face.mouthHeight': -6, 'face.cornerLift': -4, 'face.earSize': 10, 'face.earHeight': 12, 'face.earAngle': 16 } },
  { id: 'tragic', group: 'cinematic', zh: '破碎感', en: 'Tragic fragility', descZh: '八字下垂的眉形与眼尾、窄下颌尖下巴，面颊清瘦、嘴角下垂、下唇略厚，楚楚可怜的破碎感。', descEn: 'Sad drooping brows and eye corners, narrow jaw and pointed chin, hollow cheeks and downturned lips - tragic fragility.',
    values: { 'face.faceWidth': -8, 'face.forehead': 0, 'face.temples': -6, 'face.cheekbone': 6, 'face.cheekHeight': 8, 'face.cheekVolume': -14, 'face.jawWidth': -18, 'face.jawHeight': 2, 'face.chinLength': 4, 'face.chinWidth': -16, 'face.chinDepth': -4, 'face.browDepth': -10, 'face.browHeight': 10, 'face.browArch': -14, 'face.eyeDepth': 4, 'face.eyeSize': 10, 'face.eyeOpen': -4, 'face.eyeHeight': 6, 'face.eyeTilt': -16, 'face.eyeSpace': 8, 'face.eyeWidth': 4, 'face.bridge': 6, 'face.noseWidth': -8, 'face.noseLength': 2, 'face.noseDepth': 2, 'face.tipAngle': 8, 'face.mouthWidth': -8, 'face.mouthHeight': -4, 'face.mouthDepth': -2, 'face.upperLip': 0, 'face.lowerLip': 8, 'face.cornerLift': -18 } },
  { id: 'sculpted', group: 'cinematic', zh: '雕塑感', en: 'Sculpted', descZh: '颅骨饱满、额头高、颧骨高耸、面颊内收，眉骨与鼻梁形成硬朗光影切面的雕塑脸。', descEn: 'A full cranium, high forehead, soaring cheekbones and hollowed cheeks with a strong brow and bridge - a sculpted face.',
    values: { 'face.faceWidth': -6, 'face.forehead': 10, 'face.temples': -6, 'face.skullDepth': 20, 'face.cheekbone': 30, 'face.cheekHeight': 18, 'face.cheekVolume': -20, 'face.jawWidth': 16, 'face.jawHeight': 10, 'face.chinLength': 8, 'face.chinWidth': 10, 'face.chinDepth': 14, 'face.browDepth': 18, 'face.browHeight': 6, 'face.browArch': -6, 'face.eyeDepth': 16, 'face.eyeSize': -4, 'face.eyeOpen': -10, 'face.eyeSpace': 10, 'face.bridge': 22, 'face.noseWidth': -12, 'face.noseLength': 8, 'face.noseDepth': 18, 'face.tipAngle': -4, 'face.mouthWidth': 10, 'face.upperLip': 4, 'face.lowerLip': 6, 'face.cornerLift': -6 } }
]

// ───────── 界面 ─────────
export function initFacePresets({ t, getLang, toast, getBridge, onChanged }) {
  const $ = (s, r = document) => r.querySelector(s)
  const dialog = $('#face-dialog')
  if (!dialog) return null
  const lang = () => (getLang() === 'en' ? 'en' : 'zh')
  const L = () => ({
    all: lang() === 'zh' ? '全部' : 'All',
    group: id => { const g = FACE_PRESET_GROUPS.find(x => x.id === id); return g ? g[lang()] : id },
    busy: lang() === 'zh' ? '正在应用预设，请稍候…' : 'Applying preset…',
    applied: lang() === 'zh' ? '已应用脸型预设：' : 'Face preset applied: ',
    failed: lang() === 'zh' ? '应用失败：' : 'Apply failed: ',
    noReady: lang() === 'zh' ? '编辑器尚未就绪，请稍候…' : 'The editor is not ready yet…',
    empty: lang() === 'zh' ? '没有可用的脸型预设' : 'No presets available',
    current: lang() === 'zh' ? '当前预设' : 'Active preset'
  })
  const state = { cat: 'all', busy: false, activeId: null, open: false }
  const catsEl = $('#face-cats')
  const gridEl = $('#face-grid')
  const statusEl = $('#face-status')

  function setStatus(msg) { if (statusEl) statusEl.textContent = msg || '' }

  function paintCats() {
    if (!catsEl) return
    const l = L()
    const cats = [{ id: 'all', label: l.all }, ...FACE_PRESET_GROUPS.map(g => ({ id: g.id, label: g[lang()] }))]
    catsEl.innerHTML = ''
    for (const c of cats) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'cloth-chip' + (state.cat === c.id ? ' on' : '')
      b.dataset.cat = c.id
      b.setAttribute('role', 'tab')
      b.setAttribute('aria-selected', state.cat === c.id ? 'true' : 'false')
      const n = c.id === 'all' ? FACE_PRESETS.length : FACE_PRESETS.filter(p => p.group === c.id).length
      b.textContent = `${c.label} ${n}`
      b.addEventListener('click', () => { state.cat = c.id; paintCats(); paintGrid() })
      catsEl.append(b)
    }
  }

  function paintGrid() {
    if (!gridEl) return
    gridEl.innerHTML = ''
    const list = FACE_PRESETS.filter(p => state.cat === 'all' || p.group === state.cat)
    if (!list.length) { const p = document.createElement('p'); p.className = 'cloth-empty'; p.textContent = L().empty; gridEl.append(p); return }
    for (const preset of list) {
      const card = document.createElement('button')
      card.type = 'button'
      card.className = 'face-card' + (state.activeId === preset.id ? ' active' : '')
      card.dataset.id = preset.id
      card.setAttribute('role', 'option')
      card.setAttribute('aria-selected', state.activeId === preset.id ? 'true' : 'false')
      card.disabled = state.busy
      const top = document.createElement('span'); top.className = 'face-card-top'
      const cat = document.createElement('span'); cat.className = 'cloth-card-cat'; cat.textContent = L().group(preset.group)
      const name = document.createElement('strong'); name.className = 'cloth-card-title'; name.textContent = preset[lang()] || preset.zh
      top.append(cat, name)
      const en = document.createElement('span'); en.className = 'face-card-en'; en.textContent = lang() === 'zh' ? preset.en : ''
      const desc = document.createElement('span'); desc.className = 'face-card-desc'; desc.textContent = lang() === 'zh' ? preset.descZh : preset.descEn
      card.append(top, en, desc)
      card.addEventListener('click', () => applyPreset(preset))
      gridEl.append(card)
    }
  }

  async function applyPreset(preset) {
    if (state.busy) { toast(L().busy); return false }
    const b = getBridge()
    if (!b || typeof b.setControls !== 'function') { toast(L().noReady, 'error'); return false }
    state.busy = true
    setStatus(L().busy); paintGrid()
    try {
      // 取编辑器当前全部 face.* 控制项，先把它们全部归零，再写入预设值。
      const ids = typeof b.controlIds === 'function' ? b.controlIds('face.') : [...new Set(FACE_PRESETS.flatMap(p => Object.keys(p.values)))]
      const info = typeof b.controlInfo === 'function' ? (b.controlInfo(ids) || {}) : {}
      const changes = ids.map(id => {
        const raw = Object.prototype.hasOwnProperty.call(preset.values, id) ? preset.values[id] : 0
        const r = info[id]
        const value = r ? Math.min(r.max, Math.max(r.min, raw)) : raw
        return { id, value }
      })
      if (!changes.length) throw new Error(L().empty)
      await b.setControls(changes)
      state.activeId = preset.id
      setStatus(L().applied + (preset[lang()] || preset.zh))
      toast(L().applied + (preset[lang()] || preset.zh))
      try { await onChanged?.() } catch {}
      return true
    } catch (err) {
      const msg = L().failed + String(err?.message || err)
      setStatus(msg); toast(msg, 'error')
      return false
    } finally { state.busy = false; paintGrid() }
  }

  function open() {
    if (state.cat !== 'all' && !FACE_PRESET_GROUPS.some(g => g.id === state.cat)) state.cat = 'all'
    setStatus('')
    paintCats(); paintGrid()
    if (!dialog.open) dialog.showModal()
    state.open = true
  }
  function close() { if (dialog.open) dialog.close(); state.open = false }
  function relocalize() { paintCats(); paintGrid(); if (state.open) setStatus('') }
  function clearActive() { if (state.activeId) { state.activeId = null; paintGrid() } }

  $('#face-close')?.addEventListener('click', close)
  $('#face-done')?.addEventListener('click', close)
  dialog.addEventListener('click', e => { if (e.target === dialog) close() })
  dialog.addEventListener('close', () => { state.open = false })
  dialog.addEventListener('cancel', () => { state.open = false })
  // 点击对话框外部（dialog 自身）关闭时，showModal 的默认行为之外再兜底一次。

  return {
    open, close, relocalize, clearActive, applyPreset, paint: () => { paintCats(); paintGrid() },
    get state() { return state }, presets: FACE_PRESETS, groups: FACE_PRESET_GROUPS
  }
}
