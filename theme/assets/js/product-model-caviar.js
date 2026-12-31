// Foil ring centre and elliptical radii in the uncropped cover, in UV space.
// Keys select an artwork layout. WordPress supplies the cover and available
// formats, including their labels and current selection.
const frames={
  beluga:[.4958,.4115,.3301,.2505],
  amur:[.4959,.4121,.3288,.2488],
  'royal-baerii':[.4967,.4116,.3294,.2493],
  'russian-oscetra':[.4958,.4107,.3303,.2504],
  'royal-kaluga':[.4938,.4112,.3303,.2495],
  'royal-oscetra':[.4953,.4133,.3298,.2500],
  'seaweed-caviar':[.4957,.4093,.3548,.2691],
  'caviareat-seaweed-caviar':[.4924,.4111,.3305,.2497],
  'caviareat-schrenkii-imperial':[.5817,.4163,.2655,.2595],
  'caviareat-royal-oscietra':[.5849,.4148,.2592,.2564],
  'caviareat-royal-kaluga':[.5816,.4151,.2618,.2573],
  'caviareat-royal-baerii':[.5816,.4151,.2618,.2573],
  'caviareat-huso-dauricus':[.5787,.4161,.2646,.2589],
  'caviareat-beluga-huso-huso':[.5874,.4148,.2577,.2563],
  'caviareat-huso-dauricus-tin':[.5041,.3868,.3630,.2704],
  'caviareat-royal-baerii-blue-tin':[.5038,.3872,.3630,.2707],
  'caviareat-royal-oscietra-blue-tin':[.5038,.3872,.3630,.2707],
  'caviareat-beluga-huso-huso-blue-tin':[.5042,.3869,.3638,.2709]
};

// Only proportions and relative scale are used to project the shells.
const shells={
  '30g':[63.7,15.8], '50g':[63.7,22], '100g':[87.7,21.8],
  '250g':[102.4,37.2], '500g':[141.7,35.6], '1000g':[183.1,41.3]
};

export const designs=Object.keys(frames);

export function profile(id,formats){
  if(typeof id!=='string'||!Array.isArray(frames[id])||!Array.isArray(formats))return null;
  const blue=id.endsWith('-tin');
  const top=id.startsWith('caviareat-')&&!blue&&id!=='caviareat-seaweed-caviar';
  const coverAspect=blue ? .906:top ? .99:1.205;
  const [cx,cy,rx,ry]=frames[id];
  const margin=id==='seaweed-caviar' ? .953 : (top||blue ? .930 : .925);
  const print=[cx,cy,rx/margin,ry/margin];
  const sizes={};
  for(const format of formats){
    // The tall blue lid has one format. Its relative scale within its
    // own set is always one, so keep the reference blue shell ratio.
    const shape=blue&&format?.id==='1700g' ? shells['1000g'] : shells[format?.id];
    if(!Array.isArray(shape))continue;
    const [d,h]=shape;
    sizes[format.id]=blue ? [d*.84,d*.42] : [d,h];
  }
  if(!Object.keys(sizes).length)return null;
  if(blue){
    // This is a mask condition for the weight line in the lid photograph.
    // It never supplies a selectable format.
    const printSize=id==='caviareat-huso-dauricus-tin'?'1700g':'1000g';
    return {blue,print,sizes,printSize,coverAspect};
  }
  const seal=top?[.235,.92,.416,.032]:[.091,.909,.402,.04];
  return {blue,print,sizes,seal,coverAspect,satinRim:top,printRadius:top ? .84 : .88};
}
