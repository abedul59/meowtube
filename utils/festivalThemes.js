export const defaultTheme = { id: 'default', name: '經典深色', collection: '預設', icon: '▰', colors: ['#111827', '#273246', '#f8fafc'], pattern: 'stars' }

const groups = [
  ['聖誕節', [
    ['christmas-pine', '松林聖誕', '🎄', '#09211b', '#1f5540', '#f6ca78', 'forest'],
    ['christmas-ribbon', '紅絲帶禮盒', '🎁', '#2c0b16', '#76243a', '#ffe0ba', 'ribbon'],
    ['christmas-ginger', '薑餅屋', '🍪', '#29170e', '#74482e', '#ffcf9b', 'dots'],
    ['christmas-snow', '雪夜村莊', '❄', '#102236', '#315676', '#dff5ff', 'stars'],
    ['christmas-bell', '金鐘燭光', '🔔', '#241a10', '#695123', '#ffdc83', 'glow']
  ]],
  ['新年', [
    ['new-year-fireworks', '午夜煙火', '🎆', '#10132e', '#403269', '#ffd48d', 'stars'],
    ['new-year-toast', '香檳祝酒', '🥂', '#272011', '#6e5a31', '#fff2b7', 'dots'],
    ['new-year-clock', '跨年鐘樓', '🕰', '#151c30', '#3f547c', '#eddbaf', 'ribbon'],
    ['new-year-disco', '鏡球派對', '🪩', '#211333', '#573968', '#ffccf8', 'grid'],
    ['new-year-aurora', '極光迎新', '✦', '#102129', '#23576a', '#bdf8df', 'glow']
  ]],
  ['情人節', [
    ['valentine-rose', '玫瑰晚宴', '🌹', '#2b0f1d', '#742e4b', '#ffd4df', 'glow'],
    ['valentine-letter', '手寫情書', '💌', '#281b29', '#624467', '#ffe1d6', 'ribbon'],
    ['valentine-heart', '糖心派對', '♥', '#300c25', '#763b70', '#ffd1f5', 'dots'],
    ['valentine-chocolate', '黑巧克力', '🍫', '#26150f', '#674135', '#f9c7a8', 'grid'],
    ['valentine-moon', '海邊月光', '☾', '#12172d', '#465077', '#d7e8ff', 'waves']
  ]],
  ['聖派翠克節', [
    ['patricks-clover', '三葉草園', '☘', '#102415', '#2d623f', '#d3ffab', 'dots'],
    ['patricks-harp', '凱爾特豎琴', '♫', '#201b0c', '#57512a', '#ffdb78', 'ribbon'],
    ['patricks-hills', '翡翠山丘', '⛰', '#0c2523', '#296351', '#a8efd0', 'forest'],
    ['patricks-rainbow', '彩虹金幣', '🌈', '#1a243f', '#4f4778', '#ffe69c', 'waves'],
    ['patricks-pub', '都柏林小酒館', '🍺', '#282013', '#625237', '#fbd099', 'grid']
  ]],
  ['復活節', [
    ['easter-egg', '彩蛋花園', '🥚', '#20273a', '#4f6176', '#fce4b6', 'dots'],
    ['easter-bunny', '兔子野餐', '🐇', '#32203c', '#695277', '#f9d5ff', 'grid'],
    ['easter-tulip', '鬱金香晨光', '🌷', '#293024', '#5f6c49', '#ffe1ce', 'glow'],
    ['easter-lily', '百合禮拜堂', '⚜', '#182a39', '#3d6476', '#fff1c9', 'ribbon'],
    ['easter-chick', '小雞與雛菊', '🐣', '#3b2716', '#765631', '#fff4a4', 'forest']
  ]],
  ['狂歡節', [
    ['mardi-mask', '紫金假面', '🎭', '#221038', '#52326f', '#ffe2a1', 'ribbon'],
    ['mardi-parade', '紐奧良遊行', '🎉', '#2c1642', '#624065', '#c2f9c6', 'dots'],
    ['mardi-jazz', '爵士之夜', '🎷', '#232013', '#64532b', '#ffe08f', 'glow'],
    ['mardi-beads', '亮彩串珠', '◆', '#0c272a', '#385372', '#f0c7ff', 'grid'],
    ['mardi-lantern', '彩燈遊船', '🏮', '#311625', '#713950', '#ffc7b9', 'waves']
  ]],
  ['美國獨立日', [
    ['july-sparkler', '七月煙火', '🎇', '#141f40', '#3c567d', '#ffb4b3', 'stars'],
    ['july-banner', '紅藍旗幟', '★', '#2e1327', '#514163', '#f7eafa', 'ribbon'],
    ['july-picnic', '草地野餐', '🧺', '#352219', '#7b483c', '#ffe0bc', 'grid'],
    ['july-harbor', '港灣夜景', '⚓', '#0f2439', '#2f5873', '#c7effb', 'waves'],
    ['july-fair', '夏日市集', '🎡', '#37202f', '#72435f', '#ffcf99', 'dots']
  ]],
  ['慕尼黑啤酒節', [
    ['oktober-check', '巴伐利亞藍白', '◆', '#14273e', '#315c83', '#e0f4ff', 'grid'],
    ['oktober-pretzel', '蝴蝶餅烘焙坊', '🥨', '#302415', '#785534', '#ffd7a0', 'dots'],
    ['oktober-mug', '啤酒帳篷', '🍻', '#2b220c', '#6f5b22', '#ffe59b', 'glow'],
    ['oktober-alpine', '阿爾卑斯木屋', '⛰', '#122724', '#3a6255', '#e7edbc', 'forest'],
    ['oktober-band', '銅管樂隊', '🎺', '#31201d', '#794e3d', '#ffcf93', 'ribbon']
  ]],
  ['萬聖節', [
    ['halloween-pumpkin', '南瓜燈小徑', '🎃', '#291503', '#743a16', '#ffc987', 'glow'],
    ['halloween-witch', '女巫紫霧', '☾', '#20132c', '#523765', '#e9baff', 'stars'],
    ['halloween-bats', '古堡蝙蝠', '🦇', '#131a29', '#38405a', '#ebd1ff', 'grid'],
    ['halloween-ghost', '幽靈莊園', '👻', '#15262a', '#395956', '#c8ffed', 'forest'],
    ['halloween-candy', '不給糖就搗蛋', '🍬', '#321727', '#703755', '#ffd1a0', 'ribbon']
  ]],
  ['感恩節', [
    ['thanks-maple', '楓葉長桌', '🍁', '#2d1a0e', '#734122', '#ffc278', 'forest'],
    ['thanks-harvest', '豐收穀倉', '🌾', '#29200f', '#655125', '#ffe0a0', 'ribbon'],
    ['thanks-pie', '南瓜派廚房', '🥧', '#351b17', '#744039', '#ffceae', 'grid'],
    ['thanks-cranberry', '蔓越莓花環', '✿', '#321826', '#62394b', '#ffd4da', 'dots'],
    ['thanks-fireplace', '壁爐團聚', '🕯', '#2b1b16', '#664335', '#ffd2a5', 'glow']
  ]]
]

export const festivalThemes = groups.flatMap(([collection, variants]) =>
  variants.map(([id, name, icon, base, surface, accent, pattern]) => ({
    id, name, collection, icon, colors: [base, surface, accent], pattern
  }))
)

export const themeCollections = groups.map(([collection]) => collection)

export function getFestivalTheme(id) {
  return festivalThemes.find(theme => theme.id === id) ?? defaultTheme
}

export function festivalThemeStyle(theme) {
  const [base, surface, accent] = theme.colors
  return { '--festival-base': base, '--festival-surface': surface, '--festival-accent': accent }
}
