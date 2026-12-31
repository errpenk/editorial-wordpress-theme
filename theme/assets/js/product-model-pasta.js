// Each crease seed belongs to one paper die. The other measurements are
// image width and height, bag aspect, paper colours, window ellipse and
// landmark pairs tracing the face and gusset from the seal to the base.
const bags={
  'spaghetti-ad-archetto':[16,206.09,610,3.35,[133,218,222,84,146,176],[101,445,61,65], [
    [47,24,197,17,197,17,198,18],
    [39,101,197,98,198,98,201,101],
    [24,140,188,137,193,139,217,145],
    [25,359,187,366,192,365,217,358],
    [27,583,187,598,190,598,215,571]
  ]],
  'mezze-maniche':[17,240,514,2.34,[124,222,219,84,176,189],[121,416,58,58], [
    [31,33,201,18,202,11,205,11],
    [29,90,200,86,201,83,211,81],
    [8,160,195,161,201,162,229,158],
    [10,301,195,313,201,310,234,298],
    [10,479,196,503,198,500,234,472]
  ]],
  'rigatoni':[18,240,500,2.32,[126,221,210,93,170,169],[117,404,56,56], [
    [29,25,205,14,206,14,207,14],
    [14,112,199,105,202,108,218,101],
    [9,172,194,170,199,176,230,172],
    [13,305,194,317,200,314,235,303],
    [12,469,194,490,199,491,233,464]
  ]],
  'bucatini-ad-archetto':[19,219.52,610,3.35,[155,238,245,85,178,201],[99,440,60,65], [
    [45,19,198,19,198,19,199,19],
    [38,102,189,94,191,99,199,98],
    [23,133,180,127,191,130,220,135],
    [21,336,181,342,192,341,219,335],
    [25,576,180,599,188,595,221,566]
  ]],
  'penne-triangolari':[21,215.9,610,3.35,[130,224,229,83,169,187],[98,434,62,68], [
    [62,24,210,10,210,10,211,10],
    [44,95,199,81,200,84,206,79],
    [21,179,183,170,194,169,221,178],
    [23,345,185,345,193,344,222,339],
    [24,579,187,598,193,596,223,565]
  ]],
  'spaghetti-quadrati-ad-archetto':[22,211.77,610,3.35,[131,220,224,84,155,177],[101,442,61,65], [
    [54,23,206,12,206,12,207,12],
    [37,84,191,84,194,84,204,82],
    [24,127,185,125,189,125,217,129],
    [22,338,186,349,189,344,216,336],
    [26,577,185,598,188,598,215,571]
  ]],
  'fusilloni':[23,240,453,2.18,[117,208,207,81,152,162],[126,357,54,54], [
    [43,16,212,12,215,12,216,12],
    [27,76,201,76,204,74,213,74],
    [16,128,193,129,197,129,227,127],
    [16,261,194,267,196,266,227,257],
    [16,421,196,442,198,442,228,414]
  ]]
};

export const designs=Object.keys(bags);

export function profile(id){
  if(typeof id!=='string'||!Array.isArray(bags[id]))return null;
  const [seed,width,height,ratio,sidePaper,ellipse,points]=bags[id];
  // The reference frame is 240 units wide. Only positions include the
  // side inset. Keep radii independent of it to preserve the round window.
  const inset=(240-width)/2;
  const normalize=(row,radii=false)=>row.map((v,i)=>
    +(i%2?v/height:(v-(radii&&i===2?0:inset))/width).toFixed(5));
  return {bag:true,seed,ratio,coverAspect:width/height,sidePaper,uv:points.map(row=>normalize(row)),
    windowFrame:normalize(ellipse,true)};
}
