// Pora dnia, góry i kolory każdej skoczni, w tej samej kolejności co HILLS.
const WOOD = ['#5b4459', '#8f6655', '#7a5550', '#5f4152'];
const STEEL = ['#4a5678', '#8c9bbd', '#66749b', '#4a5679'];
const WARM = [1.35, 1.12, 0.82];
const COLD = [1.02, 1.14, 1.32];

/**
 * film: ustawienia etapu filmowego (core/cinema.js), glow: [kolor, siła] światła bijącego od słońca albo księżyca.
 * dome: niebo dla komputera bez karty graficznej, od góry. peaks: najdalsze góry (line to własny zarys grani), ridges i fog: grzbiety we mgle,
 * floor: dno doliny, forest i veil: bliższy las, slope: śnieg w cieniu, snow: zeskok od lewej do prawej, fir: świerk (cień, środek, światło, dwa odcienie śniegu).
 * lamps: kolor reflektorów, town: ile świateł w dolinie, crowd: ile rzędów kibiców, flakes: śnieżyca, frame: konstrukcja rozbiegu, barn: stodoła.
 */
export const THEMES = [
  { // Gorlice: świt
    film: { sky: 'dawn', sun: [1040, 268, 34, 1], ambient: [0.88, 0.84, 0.94], peak: 0.26, bloom: 0.42, beam: [1040, 268, 0.05, 700], beamColor: [1, 0.74, 0.46], shadows: [0.02, 0.004, 0.045], highlights: [0.03, 0.012, -0.012], saturation: 1.12 },
    glow: [[1.25, 0.82, 0.5], 0.42], dome: ['#2f5596', '#8d93c4', '#e0a8a4', '#ffd7a0'],
    peaks: { y: 352, amp: 92, rough: [26, 11], colors: ['#b98fae', '#e0a69a', '#ffd9ac'], snow: '255,236,220' },
    ridges: [['#9a7fae', '#f0b9a6'], ['#6f6ba6', '#d9a5b0']], fog: ['255,236,218', '244,206,206'], floor: ['250,222,212', '238,212,220', '#c9bfe0'],
    forest: ['#7f83bd', '#59649f'], veil: '236,214,226', slope: ['#cbc4e4', '#7f8cc6'], snow: ['#dcd8ee', '#f1e6ec', '#fff0e0'], fir: ['#2b3f6d', '#3b5a80', '#8a7b8c', '#f4eaf2', '#fff1e6'],
    lamps: null, town: 14, crowd: 1, flakes: 0.35, frame: WOOD, barn: true,
  },
  { // Szczyrk: słoneczne południe
    film: { sky: 'day', sun: [800, 140, 30, 1], ambient: [0.9, 0.93, 1], peak: 0.26, bloom: 0.36, beam: [800, 140, 0.03, 700], beamColor: [1, 0.92, 0.74], shadows: [0, 0.01, 0.04], highlights: [0.02, 0.014, -0.01], saturation: 1.14 },
    glow: [[1.2, 1.02, 0.74], 0.3], dome: ['#2e6cc0', '#79b0e4', '#c3dcf0', '#f4e6d2'],
    peaks: { y: 372, amp: 84, rough: [12, 7], colors: ['#86a9d2', '#adc7e4', '#dbe8f3'], snow: '255,255,255' },
    ridges: [['#6e96be', '#b6d0e5'], ['#4a7799', '#9abcd4']], fog: ['236,245,252', '220,234,248'], floor: ['226,238,248', '212,228,243', '#b4cce4'],
    forest: ['#477492', '#305b78'], veil: '222,236,247', slope: ['#d5e1f2', '#93b1da'], snow: ['#d9e4f3', '#eaf0f8', '#fff8ec'], fir: ['#1d4656', '#2d676a', '#669080', '#eef5fb', '#ffffff'],
    lamps: null, town: 0, crowd: 2, flakes: 0.1, frame: WOOD,
  },
  { // Lahti: fiński zmierzch
    film: { sky: 'dusk', sun: [300, 250, 22, 0.9], ambient: [0.7, 0.63, 0.86], peak: 0.34, bloom: 0.6, shadows: [0.02, 0, 0.05], highlights: [0.02, 0.004, 0], saturation: 1.12 },
    glow: [[1.2, 0.62, 0.5], 0.24], dome: ['#141d52', '#5a3f86', '#c25a72', '#f49a62'],
    peaks: { y: 402, amp: 22, rough: [6, 5], colors: ['#8a5f94', '#c0748e', '#f09a7c'], snow: '255,210,190' },
    ridges: [['#6d568e', '#d08a94'], ['#484380', '#8f6e9e']], fog: ['246,176,160', '214,150,180'], floor: ['240,166,160', '196,146,184', '#8880ba'],
    forest: ['#4c4886', '#343869'], veil: '206,150,176', slope: ['#b6abd8', '#656bb0'], snow: ['#c2bade', '#dccbdc', '#f4d6c6'], fir: ['#272f5e', '#36446e', '#94707e', '#e9dcec', '#ffe6da'],
    lamps: WARM, town: 40, crowd: 2, flakes: 0.3, frame: STEEL,
  },
  { // Zakopane: noc pod Giewontem
    film: { sky: 'night', sun: [860, 104, 25, 1], ambient: [0.46, 0.51, 0.71], peak: 0.34, bloom: 0.55, shadows: [0, 0.008, 0.035], highlights: [0.02, 0.01, -0.004], saturation: 1.02 },
    glow: [[0.6, 0.72, 1.1], 0.2], dome: ['#060d2c', '#1c2a5c', '#3d4478', '#6a5a80'],
    peaks: { y: 352, amp: 60, rough: [20, 10], colors: ['#7f90c8', '#8e9ed0', '#a9b4dc'], snow: '232,240,255', line: 'giewont' },
    ridges: [['#5868a2', '#8b9aca'], ['#3d4b82', '#6d7cb0']], fog: ['168,182,230', '140,154,208'], floor: ['160,174,222', '126,142,196', '#6c7db4'],
    forest: ['#3b4a80', '#2a3666'], veil: '134,150,204', slope: ['#b4c0e6', '#6274b4'], snow: ['#c9d2ea', '#d8deef', '#e6e4e8'], fir: ['#223a5e', '#32546e', '#5b7a8e', '#e6edf8', '#f8faff'],
    lamps: WARM, town: 90, crowd: 3, flakes: 0.55, frame: STEEL,
  },
  { // Innsbruck: ostatnie światło nad miastem
    film: { sky: 'dusk', sun: [330, 200, 20, 0.8], ambient: [0.62, 0.58, 0.86], peak: 0.4, bloom: 0.66, shadows: [0.012, 0, 0.05], highlights: [0.02, 0.006, 0], saturation: 1.12 },
    glow: [[1.1, 0.7, 0.62], 0.2], dome: ['#111a4c', '#4a3c84', '#b05a7c', '#ee9468'],
    peaks: { y: 330, amp: 150, rough: [38, 15], colors: ['#7d73ae', '#b184ac', '#f0a68e'], snow: '255,226,214' },
    ridges: [['#6b5f9e', '#c68aa0'], ['#4c4a88', '#9476a6']], fog: ['240,176,170', '190,150,196'], floor: ['226,164,170', '164,136,186', '#7c78b4'],
    forest: ['#46468a', '#30366c'], veil: '184,144,184', slope: ['#b3abd8', '#6069b0'], snow: ['#c0bade', '#d8cce0', '#f0d8cc'], fir: ['#262f60', '#354570', '#86708a', '#e8deee', '#ffeae0'],
    lamps: WARM, town: 210, crowd: 3, flakes: 0.15, frame: STEEL,
  },
  { // Bischofshofen: śnieżyca w świetle reflektorów
    film: { sky: 'night', sun: [360, 150, 22, 0], ambient: [0.52, 0.55, 0.71], peak: 0.32, bloom: 0.55, mist: [250, 760, 0.3, 0.05], mistColor: [0.62, 0.66, 0.86], shadows: [0.004, 0.006, 0.035], highlights: [0.02, 0.01, 0], saturation: 1 },
    glow: [[0.7, 0.74, 1], 0.1], dome: ['#101838', '#2b3560', '#4c5280', '#77708c'],
    peaks: { y: 366, amp: 112, rough: [24, 10], colors: ['#7884b4', '#8c96c0', '#a8aecc'], snow: '236,240,252' },
    ridges: [['#606c9e', '#929cc4'], ['#465184', '#7a86b2']], fog: ['184,192,226', '160,168,208'], floor: ['176,184,220', '146,156,200', '#7a86b6'],
    forest: ['#414c80', '#2e3864'], veil: '150,160,206', slope: ['#bac3e4', '#6b79b4'], snow: ['#ccd3e8', '#d9dfee', '#e8e6ea'], fir: ['#25395a', '#355068', '#64788c', '#eaeff9', '#fbfcff'],
    lamps: WARM, town: 60, crowd: 3, flakes: 2.2, frame: STEEL,
  },
  { // Planica: mamut w dzień
    film: { sky: 'day', sun: [330, 130, 26, 1], ambient: [0.86, 0.91, 1.02], peak: 0.28, bloom: 0.38, beam: [330, 130, 0.03, 760], beamColor: [1, 0.94, 0.8], shadows: [0, 0.008, 0.05], highlights: [0.016, 0.012, -0.006], saturation: 1.12, contrast: 1.08 },
    glow: [[1.16, 1.04, 0.84], 0.28], dome: ['#2560b4', '#6ba4de', '#b6d4ee', '#eee2d4'],
    peaks: { y: 318, amp: 178, rough: [48, 19], colors: ['#7391c4', '#9db7dc', '#d6e2f2'], snow: '255,255,255' },
    ridges: [['#5d84b4', '#a6c2de'], ['#3f6a92', '#8cafcc']], fog: ['230,241,251', '210,226,244'], floor: ['222,235,247', '204,221,240', '#a8c2e0'],
    forest: ['#3f698c', '#2a5070'], veil: '214,229,244', slope: ['#ccdaf0', '#88a5d4'], snow: ['#d5e0f2', '#e6edf7', '#fdf8f0'], fir: ['#1b3f52', '#2a5e66', '#5f8a7e', '#ecf3fb', '#ffffff'],
    lamps: null, town: 0, crowd: 3, flakes: 0.12, frame: STEEL,
  },
  { // Magura: zorza
    film: { sky: 'polar', sun: [840, 104, 20, 0.7], ambient: [0.44, 0.57, 0.7], peak: 0.32, bloom: 0.58, shadows: [0, 0.014, 0.045], highlights: [0, 0.014, 0.01], saturation: 1.04 },
    glow: [[0.4, 1, 0.8], 0.22], dome: ['#050c2a', '#103a58', '#1f7a70', '#3a8f90'],
    peaks: { y: 372, amp: 78, rough: [14, 8], colors: ['#6f9ab8', '#86b4c4', '#a6d0d2'], snow: '222,250,248' },
    ridges: [['#4c7a9c', '#86b4c6'], ['#355c82', '#6892ae']], fog: ['160,214,220', '130,184,206'], floor: ['150,204,214', '118,168,194', '#6594b4'],
    forest: ['#335a80', '#234466'], veil: '124,176,200', slope: ['#aecbe4', '#5a86b4'], snow: ['#c2d6e6', '#d2e2ec', '#e2eaea'], fir: ['#1c3e58', '#2a5a6c', '#54867f', '#e4f1f6', '#f6fdfc'],
    lamps: COLD, town: 24, crowd: 2, flakes: 0.3, frame: WOOD,
  },
];
