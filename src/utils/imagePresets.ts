export type PresetCategory = 'people' | 'fauna' | 'places' | 'things';

export interface MediaPreset {
  id: string;
  label: string;
  category: PresetCategory;
  url: string;
  accentColor: string;
}

export interface MapPreset {
  id: string;
  label: string;
  subtitle: string;
  url: string;
}

function svgUri(svg: string): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg.trim())}`;
}

/* ===========================
   High-Craft Preset Maps (6)
   =========================== */

const HIGHLAND_VALLEY_MAP_SVG = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750">
  <defs>
    <radialGradient id="parch" cx="50%" cy="48%" r="72%">
      <stop offset="0%" stop-color="#f2e7cc"/>
      <stop offset="68%" stop-color="#e3d1ab"/>
      <stop offset="100%" stop-color="#cbb282"/>
    </radialGradient>
    <linearGradient id="river" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#88b2be"/>
      <stop offset="100%" stop-color="#5d8b9e"/>
    </linearGradient>
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0.1"/>
      <feComponentTransfer><feFuncA type="linear" slope="0.06"/></feComponentTransfer>
      <feBlend mode="multiply" in2="SourceGraphic"/>
    </filter>
  </defs>
  <rect width="1200" height="750" fill="url(#parch)"/>
  <g fill="none" stroke="#9e8259" stroke-opacity="0.28" stroke-width="1.2">
    <path d="M-20 140 Q 220 90 410 180 T 860 130 T 1240 200"/>
    <path d="M-20 210 Q 200 155 430 245 T 890 190 T 1240 270"/>
    <path d="M-20 280 Q 190 230 420 315 T 900 265 T 1240 340"/>
    <path d="M-20 520 Q 260 460 510 540 T 940 480 T 1240 530"/>
    <path d="M-20 590 Q 260 545 530 620 T 960 560 T 1240 610"/>
    <ellipse cx="260" cy="210" rx="150" ry="90"/>
    <ellipse cx="260" cy="210" rx="100" ry="56"/>
    <ellipse cx="905" cy="220" rx="165" ry="98"/>
    <ellipse cx="905" cy="220" rx="112" ry="62"/>
  </g>
  <!-- Winding highland river -->
  <path d="M350 -10 C 370 110, 445 145, 480 250 C 510 340, 420 420, 470 500 C 530 595, 690 560, 770 670 L 820 760"
        fill="none" stroke="url(#river)" stroke-width="26" stroke-linecap="round"/>
  <path d="M350 -10 C 370 110, 445 145, 480 250 C 510 340, 420 420, 470 500 C 530 595, 690 560, 770 670 L 820 760"
        fill="none" stroke="#dbe9ed" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round"/>
  <!-- Tributary -->
  <path d="M980 280 C 890 320, 780 390, 690 420 C 600 450, 520 430, 465 460"
        fill="none" stroke="url(#river)" stroke-width="11" stroke-linecap="round"/>
  <!-- Lake -->
  <path d="M510 360 Q 590 330 650 385 Q 680 445 610 475 Q 520 495 490 430 Z"
        fill="#77a3b2" stroke="#4f7484" stroke-width="2" fill-opacity="0.9"/>
  <!-- Mountain ranges -->
  <g stroke="#59462f" stroke-width="2" stroke-linejoin="round">
    <path d="M130 220 L185 140 L240 220 Z" fill="#c7b28f"/><path d="M185 140 L240 220 L205 220 Z" fill="#a8906c"/>
    <path d="M195 235 L265 125 L335 235 Z" fill="#cbb694"/><path d="M265 125 L335 235 L288 235 Z" fill="#a48c67"/>
    <path d="M290 250 L345 170 L400 250 Z" fill="#c7b28f"/><path d="M345 170 L400 250 L362 250 Z" fill="#a8906c"/>
    <path d="M770 215 L830 120 L895 215 Z" fill="#c7b28f"/><path d="M830 120 L895 215 L850 215 Z" fill="#a48c67"/>
    <path d="M845 230 L920 110 L995 230 Z" fill="#cbb694"/><path d="M920 110 L995 230 L945 230 Z" fill="#9c835d"/>
    <path d="M940 245 L1000 155 L1060 245 Z" fill="#c7b28f"/><path d="M1000 155 L1060 245 L1022 245 Z" fill="#a48c67"/>
    <path d="M180 610 L235 535 L290 610 Z" fill="#c7b28f"/><path d="M235 535 L290 610 L254 610 Z" fill="#a48c67"/>
    <path d="M240 625 L300 545 L360 625 Z" fill="#cbb694"/><path d="M300 545 L360 625 L318 625 Z" fill="#9f8660"/>
  </g>
  <!-- Pine forest clusters -->
  <g fill="#6d865a" stroke="#475c39" stroke-width="1">
    <circle cx="195" cy="360" r="14"/><circle cx="220" cy="350" r="17"/><circle cx="245" cy="365" r="13"/>
    <circle cx="215" cy="382" r="16"/><circle cx="240" cy="390" r="14"/><circle cx="270" cy="378" r="15"/>
    <circle cx="172" cy="385" r="13"/><circle cx="290" cy="405" r="12"/><circle cx="265" cy="415" r="14"/>
    <circle cx="805" cy="470" r="16"/><circle cx="835" cy="462" r="18"/><circle cx="865" cy="478" r="14"/>
    <circle cx="828" cy="492" r="15"/><circle cx="860" cy="500" r="16"/><circle cx="892" cy="492" r="13"/>
    <circle cx="910" cy="468" r="14"/><circle cx="788" cy="498" r="12"/><circle cx="845" cy="520" r="13"/>
    <circle cx="585" cy="185" r="14"/><circle cx="612" cy="175" r="16"/><circle cx="635" cy="192" r="13"/>
    <circle cx="608" cy="206" r="13"/><circle cx="648" cy="212" r="12"/>
  </g>
  <!-- Old trade roads -->
  <g fill="none" stroke="#855a34" stroke-width="2.4" stroke-dasharray="9 7" stroke-linecap="round">
    <path d="M120 490 C 260 465, 360 420, 495 420 C 600 420, 690 365, 760 310 C 860 270, 990 340, 1110 385"/>
    <path d="M605 468 C 595 540, 630 620, 690 690"/>
    <path d="M495 420 C 510 310, 560 250, 665 130"/>
  </g>
  <!-- Decorative compass rose -->
  <g transform="translate(1070, 610)" stroke="#5c4730" fill="none">
    <circle r="54" stroke-width="1.5" stroke-opacity="0.7"/>
    <circle r="46" stroke-width="1" stroke-dasharray="4 4" stroke-opacity="0.5"/>
    <polygon points="0,-50 9,-9 50,0 9,9 0,50 -9,9 -50,0 -9,-9" fill="#8b6b43" fill-opacity="0.35" stroke-width="1.4"/>
    <polygon points="0,-50 9,-9 0,0" fill="#5c4730"/>
    <polygon points="50,0 9,9 0,0" fill="#5c4730"/>
    <polygon points="0,50 -9,9 0,0" fill="#5c4730"/>
    <polygon points="-50,0 -9,-9 0,0" fill="#5c4730"/>
    <text x="0" y="-60" text-anchor="middle" font-family="Georgia,serif" font-size="16" font-weight="bold" fill="#4b3a27" stroke="none">N</text>
  </g>
  <!-- Ornate border frame -->
  <rect x="22" y="22" width="1156" height="706" fill="none" stroke="#6b5235" stroke-width="3" rx="6"/>
  <rect x="32" y="32" width="1136" height="686" fill="none" stroke="#6b5235" stroke-width="1" stroke-opacity="0.65" rx="4"/>
</svg>
`);

const STARPORT_SECTOR_MAP_SVG = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750">
  <defs>
    <radialGradient id="space" cx="42%" cy="46%" r="75%">
      <stop offset="0%" stop-color="#14233f"/>
      <stop offset="55%" stop-color="#0b1326"/>
      <stop offset="100%" stop-color="#050812"/>
    </radialGradient>
    <radialGradient id="neb1" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="neb2" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#a855f7" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#a855f7" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="neb3" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#14b8a6" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="#14b8a6" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse">
      <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#60a5fa" stroke-opacity="0.09" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1200" height="750" fill="url(#space)"/>
  <ellipse cx="320" cy="240" rx="340" ry="220" fill="url(#neb1)"/>
  <ellipse cx="860" cy="490" rx="350" ry="230" fill="url(#neb2)"/>
  <ellipse cx="760" cy="200" rx="220" ry="170" fill="url(#neb3)"/>
  <rect width="1200" height="750" fill="url(#grid)"/>
  <!-- Sector rings -->
  <g transform="translate(600,375)" fill="none" stroke="#7dd3fc" stroke-opacity="0.14" stroke-width="1.2">
    <circle r="130"/><circle r="245" stroke-dasharray="6 8"/><circle r="370"/>
    <line x1="-540" y1="0" x2="540" y2="0" stroke-opacity="0.08"/>
    <line x1="0" y1="-340" x2="0" y2="340" stroke-opacity="0.08"/>
  </g>
  <!-- Starfield -->
  <g fill="#e0f2fe" opacity="0.75">
    <circle cx="95" cy="88" r="1.4"/><circle cx="215" cy="140" r="1"/><circle cx="310" cy="65" r="1.8"/>
    <circle cx="480" cy="112" r="1.2"/><circle cx="670" cy="85" r="1.5"/><circle cx="910" cy="130" r="1.1"/>
    <circle cx="1095" cy="95" r="1.7"/><circle cx="140" cy="390" r="1.2"/><circle cx="245" cy="620" r="1.5"/>
    <circle cx="420" cy="665" r="1"/><circle cx="690" cy="640" r="1.6"/><circle cx="1020" cy="590" r="1.4"/>
    <circle cx="1125" cy="340" r="1.2"/><circle cx="80" cy="560" r="1.8"/><circle cx="520" cy="520" r="1.1"/>
    <circle cx="980" cy="240" r="1.5"/><circle cx="770" cy="430" r="1.1"/><circle cx="350" cy="480" r="1.3"/>
  </g>
  <!-- Jump lanes -->
  <g fill="none" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="7 6">
    <line x1="250" y1="260" x2="465" y2="195"/>
    <line x1="465" y1="195" x2="600" y2="375"/>
    <line x1="250" y1="260" x2="365" y2="495"/>
    <line x1="365" y1="495" x2="600" y2="375"/>
    <line x1="600" y1="375" x2="845" y2="265"/>
    <line x1="600" y1="375" x2="820" y2="525"/>
    <line x1="845" y1="265" x2="1015" y2="395"/>
    <line x1="820" y1="525" x2="1015" y2="395"/>
  </g>
  <!-- Star systems -->
  <g>
    <circle cx="600" cy="375" r="24" fill="#fbbf24" fill-opacity="0.22"/>
    <circle cx="600" cy="375" r="11" fill="#fde68a"/>
    <circle cx="600" cy="375" r="34" fill="none" stroke="#fde68a" stroke-opacity="0.45" stroke-width="1.2"/>

    <circle cx="250" cy="260" r="16" fill="#38bdf8" fill-opacity="0.25"/>
    <circle cx="250" cy="260" r="7" fill="#7dd3fc"/>

    <circle cx="465" cy="195" r="14" fill="#c084fc" fill-opacity="0.24"/>
    <circle cx="465" cy="195" r="6" fill="#e9d5ff"/>

    <circle cx="365" cy="495" r="17" fill="#2dd4bf" fill-opacity="0.22"/>
    <circle cx="365" cy="495" r="7" fill="#99f6e4"/>

    <circle cx="845" cy="265" r="18" fill="#fb7185" fill-opacity="0.24"/>
    <circle cx="845" cy="265" r="7.5" fill="#fecdd3"/>

    <circle cx="820" cy="525" r="15" fill="#60a5fa" fill-opacity="0.26"/>
    <circle cx="820" cy="525" r="6.5" fill="#bfdbfe"/>

    <circle cx="1015" cy="395" r="14" fill="#fbbf24" fill-opacity="0.22"/>
    <circle cx="1015" cy="395" r="6" fill="#fde68a"/>
  </g>
  <!-- HUD border frame -->
  <rect x="24" y="24" width="1152" height="702" fill="none" stroke="#38bdf8" stroke-opacity="0.32" stroke-width="1.5" rx="12"/>
  <path d="M24 72 L24 24 L72 24 M1128 24 L1176 24 L1176 72 M24 678 L24 726 L72 726 M1128 726 L1176 726 L1176 678" fill="none" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round"/>
</svg>
`);

const RIVER_CITADEL_CITY_MAP_SVG = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750">
  <defs>
    <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f6f1e6"/>
      <stop offset="100%" stop-color="#e5d9c3"/>
    </linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#97b8c4"/>
      <stop offset="100%" stop-color="#6e93a3"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="750" fill="url(#paper)"/>
  <!-- Surrounding meadows -->
  <path d="M0 0 L1200 0 L1200 750 L0 750 Z" fill="none"/>
  <!-- River curving through the city -->
  <path d="M-20 470 C 200 410, 390 540, 620 455 C 830 375, 980 280, 1220 330 L 1220 435 C 990 385, 845 480, 635 555 C 405 640, 210 510, -20 575 Z"
        fill="url(#water)" stroke="#4f6f7c" stroke-width="2.5"/>
  <!-- Outer stone wall -->
  <path d="M235 170 L640 120 L925 225 L955 520 L650 635 L265 565 L195 360 Z"
        fill="#efe6d3" fill-opacity="0.72" stroke="#5b4d3c" stroke-width="9" stroke-linejoin="round"/>
  <path d="M235 170 L640 120 L925 225 L955 520 L650 635 L265 565 L195 360 Z"
        fill="none" stroke="#c8b698" stroke-width="3" stroke-dasharray="14 10"/>
  <!-- River channel inside walls -->
  <path d="M204 452 C 340 430, 470 505, 625 452 C 760 406, 860 340, 938 338 L948 418 C 865 420, 770 485, 635 538 C 480 595, 345 518, 224 532 Z"
        fill="url(#water)" stroke="#4f6f7c" stroke-width="2"/>
  <!-- Inner citadel keep -->
  <circle cx="570" cy="275" r="78" fill="#dfd1b6" stroke="#5b4d3c" stroke-width="5"/>
  <rect x="530" y="235" width="80" height="80" rx="6" fill="#c9b492" stroke="#4d3f2f" stroke-width="3"/>
  <!-- District blocks -->
  <g fill="#d9c8aa" stroke="#7d6a53" stroke-width="1.4">
    <rect x="310" y="220" width="90" height="58" rx="4"/><rect x="415" y="210" width="60" height="68" rx="4"/>
    <rect x="315" y="295" width="76" height="52" rx="4"/><rect x="405" y="296" width="68" height="48" rx="4"/>
    <rect x="325" y="362" width="110" height="44" rx="4"/><rect x="670" y="195" width="85" height="62" rx="4"/>
    <rect x="770" y="225" width="82" height="56" rx="4"/><rect x="672" y="275" width="92" height="54" rx="4"/>
    <rect x="778" y="296" width="74" height="42" rx="4"/><rect x="670" y="344" width="62" height="40" rx="4"/>
    <rect x="425" y="545" width="94" height="42" rx="4"/><rect x="535" y="555" width="92" height="42" rx="4"/>
    <rect x="680" y="495" width="96" height="56" rx="4"/><rect x="795" y="458" width="82" height="68" rx="4"/>
    <rect x="645" y="565" width="86" height="36" rx="4"/>
  </g>
  <!-- Bridges -->
  <g fill="#efe6d3" stroke="#5b4d3c" stroke-width="2.5">
    <rect x="492" y="438" width="24" height="90" transform="rotate(-14 504 483)"/>
    <rect x="678" y="395" width="24" height="94" transform="rotate(24 690 442)"/>
    <rect x="832" y="330" width="22" height="90" transform="rotate(14 843 375)"/>
  </g>
  <!-- Watchtowers along wall -->
  <g fill="#7d6a53" stroke="#473a2c" stroke-width="2">
    <circle cx="235" cy="170" r="14"/><circle cx="640" cy="120" r="15"/><circle cx="925" cy="225" r="14"/>
    <circle cx="955" cy="520" r="14"/><circle cx="650" cy="635" r="15"/><circle cx="265" cy="565" r="14"/>
    <circle cx="195" cy="360" r="14"/>
  </g>
  <!-- Approach roads -->
  <g fill="none" stroke="#9e8768" stroke-width="8" stroke-linecap="round">
    <path d="M0 280 Q 110 290 198 340"/>
    <path d="M640 0 L640 106"/>
    <path d="M1200 185 Q 1060 200 940 225"/>
    <path d="M665 750 L652 648"/>
  </g>
  <rect x="20" y="20" width="1160" height="710" fill="none" stroke="#5b4d3c" stroke-width="2.5" rx="6"/>
</svg>
`);

const DESERT_BASIN_MAP_SVG = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750">
  <defs>
    <radialGradient id="sand" cx="50%" cy="46%" r="72%">
      <stop offset="0%" stop-color="#f5dfb3"/>
      <stop offset="62%" stop-color="#e3be84"/>
      <stop offset="100%" stop-color="#c39258"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="750" fill="url(#sand)"/>
  <!-- Sweeping dune ridges -->
  <g fill="none" stroke="#a67441" stroke-opacity="0.34" stroke-width="2">
    <path d="M-20 120 Q 180 70 360 150 T 760 110 T 1220 165"/>
    <path d="M-20 240 Q 210 180 410 270 T 830 220 T 1220 280"/>
    <path d="M-20 390 Q 190 340 390 420 T 840 360 T 1220 420"/>
    <path d="M-20 560 Q 230 500 440 590 T 880 540 T 1220 590"/>
    <path d="M-20 660 Q 220 620 460 695 T 900 645 T 1220 685"/>
  </g>
  <!-- Red canyon mesa plateaus -->
  <g stroke="#7c4724" stroke-width="2" fill="#b86b3a" fill-opacity="0.55">
    <path d="M120 170 L210 130 L315 155 L340 230 L245 275 L140 250 Z"/>
    <path d="M155 182 L215 154 L288 172 L306 218 L238 248 L168 230 Z" fill="#cf8a56" fill-opacity="0.72"/>
    <path d="M840 160 L960 120 L1080 170 L1095 265 L965 305 L855 255 Z"/>
    <path d="M875 182 L960 152 L1045 186 L1056 244 L962 272 L888 236 Z" fill="#cf8a56" fill-opacity="0.72"/>
    <path d="M770 500 L890 470 L985 520 L960 615 L815 625 L750 565 Z"/>
    <path d="M804 518 L885 496 L950 532 L932 590 L828 598 L784 558 Z" fill="#cf8a56" fill-opacity="0.72"/>
  </g>
  <!-- Emerald oasis springs -->
  <g>
    <ellipse cx="565" cy="365" rx="68" ry="42" fill="#a8c383" fill-opacity="0.65"/>
    <ellipse cx="565" cy="365" rx="40" ry="23" fill="#4f95a3" stroke="#2c6673" stroke-width="2"/>
    <ellipse cx="325" cy="525" rx="34" ry="20" fill="#a8c383" fill-opacity="0.65"/>
    <ellipse cx="325" cy="525" rx="18" ry="11" fill="#4f95a3" stroke="#2c6673" stroke-width="1.6"/>
  </g>
  <!-- Caravan trade routes -->
  <g fill="none" stroke="#6e4323" stroke-width="2.5" stroke-dasharray="9 7" stroke-linecap="round">
    <path d="M60 440 C 210 475, 255 520, 325 525 C 430 515, 495 440, 565 365 C 660 325, 760 285, 865 245"/>
    <path d="M565 365 C 630 435, 680 515, 770 555"/>
    <path d="M325 525 C 290 610, 265 660, 210 730"/>
    <path d="M565 365 C 530 250, 520 140, 540 20"/>
  </g>
  <rect x="22" y="22" width="1156" height="706" fill="none" stroke="#7c4724" stroke-width="3" rx="6"/>
  <rect x="32" y="32" width="1136" height="686" fill="none" stroke="#7c4724" stroke-width="1" stroke-opacity="0.6" rx="4"/>
</svg>
`);

export const MAP_PRESETS: MapPreset[] = [
  {
    id: 'starter-parchment',
    label: 'Parchment World',
    subtitle: 'Classic illustrated fantasy world',
    url: '/src/assets/images/starter_world_map_1797778500425.jpg',
  },
  {
    id: 'archipelago-atlas',
    label: 'Archipelago Isles',
    subtitle: 'Volcanic islands & sea trade lanes',
    url: '/src/assets/images/map_archipelago_atlas_1797793540517.jpg',
  },
  {
    id: 'highland-valley',
    label: 'Highland Valley',
    subtitle: 'Peaks, glacial lake & river pass',
    url: HIGHLAND_VALLEY_MAP_SVG,
  },
  {
    id: 'starport-sector',
    label: 'Starport Sector',
    subtitle: 'Dark sci-fi orbital jump chart',
    url: STARPORT_SECTOR_MAP_SVG,
  },
  {
    id: 'river-citadel',
    label: 'River Citadel',
    subtitle: 'Walled city districts & bridges',
    url: RIVER_CITADEL_CITY_MAP_SVG,
  },
  {
    id: 'desert-basin',
    label: 'Desert Basin',
    subtitle: 'Dunes, canyons & emerald oases',
    url: DESERT_BASIN_MAP_SVG,
  },
];

/* ===========================
   Illustrated Vector Helpers
   for People, Fauna, Places & Things
   =========================== */

function makePortraitPreset(bg1: string, bg2: string, accent: string, hair: string, cloak: string, skin: string): string {
  return svgUri(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="38%" r="46%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="320" height="320" fill="url(#bg)"/>
    <circle cx="160" cy="128" r="130" fill="url(#glow)"/>
    <circle cx="160" cy="138" r="96" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="2"/>
    <path d="M52 320 C 64 232, 108 202, 160 202 C 212 202, 256 232, 268 320 Z" fill="${cloak}"/>
    <path d="M126 208 L160 250 L194 208 L178 198 L160 218 L142 198 Z" fill="${accent}" fill-opacity="0.88"/>
    <ellipse cx="160" cy="132" rx="46" ry="54" fill="${skin}"/>
    <path d="M108 134 C 106 82, 130 62, 160 62 C 192 62, 214 84, 212 138 C 202 108, 184 96, 160 96 C 134 96, 118 110, 108 134 Z" fill="${hair}"/>
    <circle cx="160" cy="238" r="7" fill="#fef3c7" fill-opacity="0.9"/>
  </svg>
  `);
}

function makeScenePreset(sky1: string, sky2: string, orb: string, back: string, mid: string, front: string, extra = ''): string {
  return svgUri(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${sky1}"/>
        <stop offset="100%" stop-color="${sky2}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="300" fill="url(#sky)"/>
    <circle cx="290" cy="86" r="46" fill="${orb}" fill-opacity="0.22"/>
    <circle cx="290" cy="86" r="24" fill="${orb}" fill-opacity="0.92"/>
    <path d="M0 198 L85 130 L165 182 L255 112 L345 170 L400 140 L400 300 L0 300 Z" fill="${back}"/>
    <path d="M0 222 Q 110 175 215 215 T 400 195 L400 300 L0 300 Z" fill="${mid}"/>
    <path d="M0 250 Q 120 222 250 255 T 400 236 L400 300 L0 300 Z" fill="${front}"/>
    ${extra}
  </svg>
  `);
}

function makeEmblemPreset(bg1: string, bg2: string, ring: string, shape: string): string {
  return svgUri(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 270">
    <defs>
      <radialGradient id="g" cx="50%" cy="46%" r="68%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </radialGradient>
    </defs>
    <rect width="360" height="270" fill="url(#g)"/>
    <circle cx="180" cy="135" r="92" fill="none" stroke="${ring}" stroke-opacity="0.28" stroke-width="2"/>
    <circle cx="180" cy="135" r="76" fill="none" stroke="${ring}" stroke-opacity="0.16" stroke-width="1.2" stroke-dasharray="6 6"/>
    ${shape}
  </svg>
  `);
}

export const PRESET_CATEGORIES: {id: PresetCategory; label: string}[] = [
  {id: 'people', label: 'People'},
  {id: 'fauna', label: 'Fauna & Flora'},
  {id: 'places', label: 'Places'},
  {id: 'things', label: 'Things & Relics'},
];

export const MEDIA_PRESETS: MediaPreset[] = [
  // --- PEOPLE (6) ---
  {
    id: 'person-traveler',
    label: 'Harbor Cartographer',
    category: 'people',
    url: '/src/assets/images/preset_person_traveler_1797793541185.jpg',
    accentColor: '#3b6ea5',
  },
  {
    id: 'person-archivist',
    label: 'Azure Archivist',
    category: 'people',
    url: makePortraitPreset('#1d3557', '#0d1b2a', '#60a5fa', '#26384f', '#1e3a5f', '#e7c3a8'),
    accentColor: '#3b6ea5',
  },
  {
    id: 'person-herbalist',
    label: 'Moss Herbalist',
    category: 'people',
    url: makePortraitPreset('#26463a', '#13261f', '#6ee7b7', '#5a3a29', '#2e5947', '#deb293'),
    accentColor: '#2e6a50',
  },
  {
    id: 'person-diplomat',
    label: 'Crimson Envoy',
    category: 'people',
    url: makePortraitPreset('#5c1f33', '#2a0e19', '#f472b6', '#2b1c22', '#7a2540', '#ecc9b0'),
    accentColor: '#a64362',
  },
  {
    id: 'person-sunsmith',
    label: 'Amber Artisan',
    category: 'people',
    url: makePortraitPreset('#5c3818', '#29170a', '#fbbf24', '#3d2415', '#8a4f1f', '#d9a480'),
    accentColor: '#b8761b',
  },
  {
    id: 'person-oracle',
    label: 'Violet Seer',
    category: 'people',
    url: makePortraitPreset('#3b235c', '#1b102e', '#c084fc', '#cbd5e1', '#4f2f7a', '#edd3c4'),
    accentColor: '#7c4a9c',
  },

  // --- FAUNA & FLORA (6) ---
  {
    id: 'fauna-spirit-stag',
    label: 'Dawn Stag',
    category: 'fauna',
    url: '/src/assets/images/preset_fauna_spirit_stag_1797793540219.jpg',
    accentColor: '#2e6a50',
  },
  {
    id: 'flora-pressed-ferns',
    label: 'Pressed Ferns',
    category: 'fauna',
    url: '/src/assets/images/cover_botanical_tome_1797774741704.jpg',
    accentColor: '#2e6a50',
  },
  {
    id: 'fauna-sky-wyvern',
    label: 'Ridge Wyvern',
    category: 'fauna',
    url: makeEmblemPreset(
      '#243c5a',
      '#0e1726',
      '#7dd3fc',
      `<path d="M180 78 C 168 106, 146 118, 92 108 C 118 130, 140 144, 152 162 L 136 188 L 164 176 L 180 202 L 196 176 L 224 188 L 208 162 C 220 144, 242 130, 268 108 C 214 118, 192 106, 180 78 Z" fill="#bae6fd" fill-opacity="0.9"/>
       <circle cx="180" cy="126" r="8" fill="#0f172a"/>`
    ),
    accentColor: '#0891b2',
  },
  {
    id: 'fauna-reef-manta',
    label: 'Tide Glider',
    category: 'fauna',
    url: makeEmblemPreset(
      '#134e4a',
      '#072227',
      '#5eead4',
      `<path d="M180 86 C 154 118, 118 128, 76 144 C 122 154, 154 166, 174 184 L 180 220 L 186 184 C 206 166, 238 154, 284 144 C 242 128, 206 118, 180 86 Z" fill="#99f6e4" fill-opacity="0.88"/>`
    ),
    accentColor: '#0f766e',
  },
  {
    id: 'flora-moon-blossom',
    label: 'Moon Blossom',
    category: 'fauna',
    url: makeEmblemPreset(
      '#3f224d',
      '#180f24',
      '#f0abfc',
      `<g fill="#f5d0fe" fill-opacity="0.88">
         <ellipse cx="180" cy="96" rx="18" ry="38"/>
         <ellipse cx="180" cy="174" rx="18" ry="38"/>
         <ellipse cx="141" cy="135" rx="38" ry="18"/>
         <ellipse cx="219" cy="135" rx="38" ry="18"/>
       </g>
       <circle cx="180" cy="135" r="16" fill="#fde68a"/>`
    ),
    accentColor: '#9333ea',
  },
  {
    id: 'fauna-cinder-fox',
    label: 'Cinder Fox',
    category: 'fauna',
    url: makeEmblemPreset(
      '#612a18',
      '#240f08',
      '#fdba74',
      `<path d="M180 96 L142 142 L154 196 L180 180 L206 196 L218 142 Z" fill="#fed7aa" fill-opacity="0.92"/>
       <polygon points="142,142 128,88 164,116" fill="#fdba74"/>
       <polygon points="218,142 232,88 196,116" fill="#fdba74"/>
       <circle cx="180" cy="168" r="6" fill="#431407"/>`
    ),
    accentColor: '#c2591e',
  },

  // --- PLACES (6) ---
  {
    id: 'place-sky-citadel',
    label: 'Sky Citadel',
    category: 'places',
    url: '/src/assets/images/preset_place_sky_citadel_1797793540270.jpg',
    accentColor: '#3b6ea5',
  },
  {
    id: 'place-coastal-citadel',
    label: 'Coastal Keep',
    category: 'places',
    url: '/src/assets/images/cover_citadel_dawn_1797774738746.jpg',
    accentColor: '#3b6ea5',
  },
  {
    id: 'place-vaulted-archive',
    label: 'Vaulted Archive',
    category: 'places',
    url: '/src/assets/images/cover_sunken_archive_1797793538921.jpg',
    accentColor: '#2d3b7d',
  },
  {
    id: 'place-alpine-lagoon',
    label: 'Alpine Lagoon',
    category: 'places',
    url: '/src/assets/images/bg_light_alpine_mist_1797777369059.jpg',
    accentColor: '#0891b2',
  },
  {
    id: 'place-dusk-dunes',
    label: 'Crimson Dunes',
    category: 'places',
    url: makeScenePreset('#4f2447', '#f08a5d', '#fde68a', '#8c3b4a', '#b85042', '#592330'),
    accentColor: '#a6533e',
  },
  {
    id: 'place-midnight-peaks',
    label: 'Midnight Peaks',
    category: 'places',
    url: makeScenePreset(
      '#0b132b',
      '#1c2541',
      '#e0e7ff',
      '#1f3256',
      '#142442',
      '#0a1122',
      `<g fill="#fde68a" opacity="0.8"><circle cx="72" cy="54" r="2"/><circle cx="136" cy="84" r="1.5"/><circle cx="210" cy="44" r="2"/><circle cx="348" cy="60" r="1.8"/></g>`
    ),
    accentColor: '#2d3b7d',
  },

  // --- THINGS & RELICS (6) ---
  {
    id: 'thing-star-atlas',
    label: 'Celestial Atlas',
    category: 'things',
    url: '/src/assets/images/cover_star_atlas_1797774739299.jpg',
    accentColor: '#2d3b7d',
  },
  {
    id: 'thing-sun-crystal',
    label: 'Aether Crystal',
    category: 'things',
    url: makeEmblemPreset(
      '#155e75',
      '#082f49',
      '#67e8f9',
      `<polygon points="180,68 228,132 180,202 132,132" fill="#a5f3fc" fill-opacity="0.9"/>
       <polygon points="180,68 228,132 180,148" fill="#ffffff" fill-opacity="0.4"/>
       <polygon points="180,148 132,132 180,202" fill="#0891b2" fill-opacity="0.65"/>`
    ),
    accentColor: '#0891b2',
  },
  {
    id: 'thing-brass-compass',
    label: 'Wayfinder Compass',
    category: 'things',
    url: makeEmblemPreset(
      '#523819',
      '#1f1409',
      '#fcd34d',
      `<circle cx="180" cy="135" r="56" fill="#291c0d" stroke="#fbbf24" stroke-width="5"/>
       <polygon points="180,82 192,135 180,188 168,135" fill="#fde68a"/>
       <polygon points="127,135 180,123 233,135 180,147" fill="#d97706"/>
       <circle cx="180" cy="135" r="8" fill="#fef3c7"/>`
    ),
    accentColor: '#b8761b',
  },
  {
    id: 'thing-arcane-sigil',
    label: 'Arcane Sigil',
    category: 'things',
    url: makeEmblemPreset(
      '#4c1d95',
      '#1e1036',
      '#d8b4fe',
      `<polygon points="180,76 232,166 128,166" fill="none" stroke="#e9d5ff" stroke-width="4"/>
       <polygon points="180,194 128,104 232,104" fill="none" stroke="#c084fc" stroke-width="3.2"/>
       <circle cx="180" cy="135" r="14" fill="#f3e8ff"/>`
    ),
    accentColor: '#7c4a9c',
  },
  {
    id: 'thing-silver-blade',
    label: 'Silver Blade',
    category: 'things',
    url: makeEmblemPreset(
      '#334155',
      '#0f172a',
      '#cbd5e1',
      `<g transform="rotate(42 180 135)">
         <polygon points="180,62 191,158 169,158" fill="#e2e8f0"/>
         <rect x="150" y="158" width="60" height="10" rx="4" fill="#fbbf24"/>
         <rect x="174" y="168" width="12" height="34" rx="4" fill="#64748b"/>
         <circle cx="180" cy="206" r="8" fill="#fbbf24"/>
       </g>`
    ),
    accentColor: '#475569',
  },
  {
    id: 'thing-alchemy-vial',
    label: 'Elixir Vial',
    category: 'things',
    url: makeEmblemPreset(
      '#065f46',
      '#022c22',
      '#6ee7b7',
      `<rect x="166" y="76" width="28" height="26" rx="5" fill="#d1fae5" fill-opacity="0.75"/>
       <path d="M166 102 L140 166 C 134 182, 146 198, 162 198 L198 198 C 214 198, 226 182, 220 166 L194 102 Z" fill="#a7f3d0" fill-opacity="0.28" stroke="#d1fae5" stroke-width="3.5"/>
       <path d="M148 158 L142 170 C 138 182, 148 192, 162 192 L198 192 C 212 192, 222 182, 218 170 L212 158 Z" fill="#34d399" fill-opacity="0.88"/>`
    ),
    accentColor: '#2e6a50',
  },
];
