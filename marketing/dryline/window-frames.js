// Coordinates are in the 580 × 326 layout reference. The mask is rasterized
// in source-photo pixels, and scaled with the desk (including on phones).
// panes = glass, cut = foreground, ridge = distant skyline in front of the sky.
// keys preserve fine dark details such as anemometer cups and pine needles.
export const frames={
  31:{ // Dryline – two unobstructed panes down to the back edge of the desk.
    panes:'M1.53 1.34H288.88V243.28H1.53Z M290.97 1.34H578.48V243.28H290.97Z',
    glassHeight:703,
    // Native pixel outlines. Exclude only the actual monitor backs and the two arms.
    hardware:'M174 280H1495Q1500 280 1500 285V616Q1500 621 1495 621H174Q169 621 169 616V285Q169 280 174 280Z '+
      'M385 620H485L586 639Q604 642 604 657V693H615V704H550V694H561Q560 677 545 673L410 644Q389 640 385 620Z '+
      'M1226 620H1319Q1313 640 1290 644L1158 672Q1141 676 1141 694H1149V704H1088V694H1098V658Q1098 642 1114 639Z',
    // The backyard plate contains transparency between the individual branches.
    // Render extra sky to either side so clouds can pass behind the trees.
    skyWidth:2048, h:73,
    // Tempest at the fence. Leave the air gap under its cap transparent to the sky.
    detail:'M1255.2 176.6C1261.2 170.6 1285.2 170.6 1292.2 176.6V184Q1283.6 182.3 1275.5 182.3V188H1271.4V182.3Q1262 182.3 1255.2 184Z '+
      'M1256 189.5Q1272.4 186.3 1291 189.5L1287.6 204.8H1285.5V235.5H1278V276H1269V235.5H1261.5V204.8L1258.8 204Z'
  },
};
