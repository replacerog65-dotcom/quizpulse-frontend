// src/utils/quizData.js

export const INITIAL_QUIZZES = [
  { id:1,  title:'Biology Basic',    questions:10, subject:'🔬', type:'mcq',    status:'edit',    plays:342,  rating:4.8 },
  { id:2,  title:'Multimedia Quiz',  questions:8,  subject:'🎬', type:'tf',     status:'edit',    plays:218,  rating:4.6 },
  { id:3,  title:'Programming',      questions:4,  subject:'💻', type:'pin',    status:'start',   plays:501,  rating:4.9 },
  { id:4,  title:'Modeling',         questions:9,  subject:'📐', type:'puzzle', status:'preview', plays:134,  rating:4.5 },
  { id:5,  title:'Mobile App',       questions:11, subject:'📱', type:'type',   status:'start',   plays:289,  rating:4.7 },
  { id:6,  title:'Data Structures',  questions:15, subject:'🗃️', type:'mcq',    status:'edit',    plays:178,  rating:4.6 },
  { id:7,  title:'World History',    questions:20, subject:'🌍', type:'tf',     status:'start',   plays:412,  rating:4.8 },
  { id:8,  title:'Basic Chemistry',  questions:12, subject:'⚗️', type:'type',   status:'edit',    plays:95,   rating:4.4 },
]

export const REPORTS = [
  { id:1, date:'2025-03-18', title:'Biology Basic',   avg:78, players:34, duration:'22m', high:98, low:45 },
  { id:2, date:'2025-03-19', title:'Programming',     avg:91, players:28, duration:'18m', high:100, low:62 },
  { id:3, date:'2025-03-20', title:'Multimedia Quiz', avg:65, players:41, duration:'30m', high:94, low:32 },
  { id:4, date:'2025-03-22', title:'Mobile App',      avg:83, players:19, duration:'15m', high:97, low:55 },
  { id:5, date:'2025-03-24', title:'World History',   avg:74, players:55, duration:'35m', high:99, low:40 },
]

export const LIBRARY = [
  { id:'k1', title:'Human Body Systems',  subject:'🔬', questions:20, plays:'1.2M', grade:'Grade 9-12', type:'mcq' },
  { id:'k2', title:'World Capitals',       subject:'🌍', questions:30, plays:'3.4M', grade:'All Ages',   type:'mcq' },
  { id:'k3', title:'Math Speed Challenge', subject:'📊', questions:15, plays:'890K', grade:'Grade 5-8',  type:'type' },
  { id:'k4', title:'English Vocabulary',   subject:'📝', questions:25, plays:'2.1M', grade:'Grade 6-10', type:'tf' },
  { id:'k5', title:'Solar System',         subject:'🪐', questions:18, plays:'1.5M', grade:'Grade 4-8',  type:'mcq' },
  { id:'k6', title:'Countries & Flags',    subject:'🏳️', questions:40, plays:'4.2M', grade:'All Ages',   type:'mcq' },
]

export const Q_TYPES = {
  knowledge: [
    { id:'mcq',        label:'Multiple Choice', icon:'🔵', desc:'4 options, one correct answer' },
    { id:'tf',         label:'True or False',   icon:'⚖️',  desc:'Binary true/false question' },
    { id:'type',       label:'Type Answer',     icon:'✏️',  desc:'Students type their answer' },
    { id:'fill_blank', label:'Fill in Blank',   icon:'📝',  desc:'Students fill blanks in the text' },
    { id:'drag_text',  label:'Drag the Words',  icon:'🧲',  desc:'Drag words into the blanks in a passage' },
    { id:'numeric',    label:'Numeric',         icon:'🔢',  desc:'Students enter a number' },
    { id:'puzzle',     label:'Puzzle',          icon:'🧩',  desc:'Reorder items to solve' },
    { id:'matching',   label:'Matching',        icon:'🔗',  desc:'Match left items to right items' },
    { id:'image',      label:'Image Choice',    icon:'🖼️',  desc:'MCQ with a supporting image' },
    { id:'speed',      label:'Speed Round',     icon:'⚡',  desc:'Fast MCQ — speed earns more points' },
    { id:'pin',        label:'Pin Answer',      icon:'📍',  desc:'Click on image to pin answer' },
  ],
  collection: [
    { id:'poll',   label:'Poll',            icon:'📊',  desc:'Gather student opinions' },
    { id:'scale',  label:'Scale',           icon:'📏',  desc:'Rate on a 1–5 slider' },
    { id:'drop',   label:'Drop Pin',        icon:'🗺️',  desc:'Pin a location on a map' },
    { id:'brain',  label:'Brainstorm',      icon:'💡',  desc:'Open-ended idea collection' },
  ],
}

export const ALL_TYPES = [...Q_TYPES.knowledge, ...Q_TYPES.collection]
export const TYPE_LABEL = Object.fromEntries(ALL_TYPES.map(t => [t.id, t.label]))
export const TYPE_ICON  = Object.fromEntries(ALL_TYPES.map(t => [t.id, t.icon]))

export const ANS_COLORS = ['#1B4FE8','#111827','#E53935','#F5A623']

export const LIVE_ENVIRONMENTS = [
  { id:'classroom', label:'🏫 Classroom',   desc:'Traditional school setting with chalkboard sounds',      bg:'env-classroom', emoji:'🏫', particleColor:'rgba(255,255,255,.15)', sound:'chalkboard' },
  { id:'temple',    label:'🏛️ Temple',      desc:'Ancient temple with echoing stone acoustics',            bg:'env-temple',    emoji:'🏛️', particleColor:'rgba(255,200,100,.12)', sound:'echo' },
  { id:'military',  label:'🎖️ Military',    desc:'Boot camp style — high pressure, sharp sounds',         bg:'env-military',  emoji:'🎖️', particleColor:'rgba(100,255,100,.10)', sound:'march' },
  { id:'space',     label:'🚀 Space',       desc:'Zero-gravity cosmic quiz experience',                    bg:'env-space',     emoji:'🚀', particleColor:'rgba(150,200,255,.15)', sound:'cosmic' },
  { id:'ocean',     label:'🌊 Ocean Deep',  desc:'Underwater adventure with wave sounds',                  bg:'env-ocean',     emoji:'🌊', particleColor:'rgba(100,200,255,.12)', sound:'waves' },
  { id:'savanna',   label:'🌅 Savanna',     desc:'African sunset with acacia silhouettes and wildlife',    bg:'env-savanna',   emoji:'🌅', particleColor:'rgba(200,120,30,.4)',   sound:'safari' },
  { id:'kili',      label:'🏔️ Kilimanjaro', desc:"Tanzania's snow-capped peak towering over vast plains", bg:'env-kili',      emoji:'🏔️', particleColor:'rgba(200,230,255,.2)',  sound:'wind' },
  { id:'zanzibar',  label:'🏝️ Zanzibar',    desc:'Tropical beach paradise with dhow boats and palms',     bg:'env-zanzibar',  emoji:'🏝️', particleColor:'rgba(0,200,220,.2)',    sound:'waves' },
]

// Selectable Island maps (mirrors config('island.environments') on the API).
// `bg` is a CSS gradient class (fallback); `colors` ([top, mid, bottom]) tints
// loading states; `img` is the illustrated scene shown to students and instructors.
export const ISLAND_ENVIRONMENTS = [
  { id:'treasure', label:'🏝️ Treasure Cove',      desc:'Sun-soaked island with hidden treasure trails', bg:'env-treasure', emoji:'🏝️', colors:['#0b3a5b','#0a6e8c','#13a89e'], img:'/maps/treasure.svg' },
  { id:'volcano',  label:'🌋 Volcano Isle',        desc:'Climb the smoking peak, level by level',         bg:'env-volcano',  emoji:'🌋', colors:['#2b0a0a','#6b1d12','#c0392b'], img:'/maps/volcano.svg' },
  { id:'frozen',   label:'❄️ Frozen Archipelago',  desc:'Icy islands across a frostbitten sea',           bg:'env-frozen',   emoji:'❄️', colors:['#0a2540','#2b6ca3','#b3e0f2'], img:'/maps/frozen.svg' },
  { id:'jungle',   label:'🌿 Jungle Ruins',        desc:'Overgrown temples deep in the rainforest',       bg:'env-jungle',   emoji:'🌿', colors:['#0d2a14','#1e5631','#4a8d3a'], img:'/maps/jungle.svg' },
  { id:'coral',    label:'🪸 Coral Atoll',         desc:'Bright reef ringed by turquoise lagoons',        bg:'env-coral',    emoji:'🪸', colors:['#014d63','#00a3b4','#ff7e79'], img:'/maps/coral.svg' },
  { id:'sky',      label:'☁️ Sky Islands',         desc:'Floating islands drifting above the clouds',     bg:'env-sky',      emoji:'☁️', colors:['#2b3a67','#5b8fd9','#cfe6ff'], img:'/maps/sky.svg' },
  { id:'solar',    label:'☀️ Solar System',        desc:'Hop between planets orbiting the sun',            bg:'env-solar',    emoji:'☀️', colors:['#0a0420','#2a1a6a','#ff8c00'], img:'/maps/solar.svg' },
  { id:'mountains',label:'⛰️ Mountain Peaks',      desc:'Climb snowy summits ridge by ridge',             bg:'env-mountains',emoji:'⛰️', colors:['#1c2b3a','#4a6275','#e6eef5'], img:'/maps/mountains.svg' },
  { id:'desert',   label:'🏜️ Desert Dunes',        desc:'Cross golden dunes under a blazing sky',          bg:'env-desert',   emoji:'🏜️', colors:['#7a3b12','#c87f2e','#f4d58d'], img:'/maps/desert.svg' },
  { id:'galaxy',   label:'🌌 Deep Space',          desc:'Drift through stars and distant nebulae',         bg:'env-galaxy',   emoji:'🌌', colors:['#0a0420','#2d0a4e','#6a1b9a'], img:'/maps/galaxy.svg' },
]

// Alias: instructors "choose a map" for their island (same data, map-centric naming).
export const ISLAND_MAPS = ISLAND_ENVIRONMENTS
export const ISLAND_MAP_BY_ID = Object.fromEntries(ISLAND_ENVIRONMENTS.map(m => [m.id, m]))

export const NAV_ITEMS = [
  { id:'dashboard', label:'Dashboard',   icon:'📊' },
  { id:'create',    label:'Create Quiz', icon:'✏️' },
  { id:'quizzes',   label:'My Quizzes',  icon:'📋' },
  { id:'library',   label:'Library',     icon:'📚' },
  { id:'report',    label:'Report',      icon:'📈' },
]

export function makeQuestion(typeId = 'mcq') {
  const base = { id: Date.now() + Math.random(), type: typeId, text: '', media: null, maxPoints: 100 }
  if (typeId === 'mcq')        return { ...base, answers: [{ t:'',c:true },{ t:'',c:false },{ t:'',c:false },{ t:'',c:false }] }
  if (typeId === 'tf')         return { ...base, correct: true }
  if (typeId === 'type')       return { ...base, correctAnswer: '' }
  if (typeId === 'fill_blank') return { ...base, blankAnswers: [''] }
  if (typeId === 'drag_text')  return { ...base, blankAnswers: [''], distractors: [] }
  if (typeId === 'numeric')    return { ...base, correctAnswer: '', tolerance: '0' }
  if (typeId === 'puzzle')     return { ...base, pieces: ['','','',''] }
  if (typeId === 'matching')   return { ...base, pairs: [{ left:'', right:'' }, { left:'', right:'' }] }
  if (typeId === 'image')      return { ...base, answers: [{ url:'',name:'',c:true },{ url:'',name:'',c:false },{ url:'',name:'',c:false },{ url:'',name:'',c:false }] }
  if (typeId === 'speed')      return { ...base, answers: [{ t:'',c:true },{ t:'',c:false },{ t:'',c:false },{ t:'',c:false }], timeLimit: 10 }
  if (typeId === 'pin')        return { ...base, pinX: null, pinY: null }
  if (typeId === 'poll')       return { ...base, options: ['','','',''] }
  if (typeId === 'scale')      return { ...base, minLabel:'Strongly Disagree', maxLabel:'Strongly Agree', steps:5 }
  if (typeId === 'drop')       return { ...base, mapHint: '' }
  if (typeId === 'brain')      return { ...base, prompt: '' }
  return base
}
