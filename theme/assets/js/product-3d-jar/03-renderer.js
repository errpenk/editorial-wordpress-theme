function program(gl) {
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
}

// Build one seamless cylindrical material in memory. All source rectangles
// contain only the spread itself. No jar graphics, bread or lettering.
function sauceTexture(gl,photo,o) {
  if(!photo||!o.samples?.length||o.contents!=='sauce')return null;
  const W=photo.naturalWidth||photo.width,H=photo.naturalHeight||photo.height;
  if(o.samples.some(([x,y,d])=>x+d>W||y+d>H))return null;
  let seed=o.seed*271;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const canvas=(w,h)=>{
    const surface=document.createElement('canvas');
    surface.width=w;surface.height=h;
    return surface.getContext('2d');
  };
  const patches=o.samples.map(([x,y,d])=>{
    const tile=canvas(d,d);
    tile.drawImage(photo,x,y,d,d,0,0,d,d);
    const r=d*.5,edge=tile.createRadialGradient(r,r,r*.49,r,r,r);
    edge.addColorStop(0,'#000');edge.addColorStop(1,'#0000');
    tile.globalCompositeOperation='destination-in';
    tile.fillStyle=edge;
    tile.fillRect(0,0,d,d);
    return tile.canvas;
  });
  const w=o.ratio>1.5?1856:1248;
  const h=Math.ceil(w*o.ratio*2*o.fill/5.88)+8;
  const field=canvas(w,h);
  field.fillStyle='rgb('+o.color.join(',')+')';
  field.fillRect(0,0,w,h);
  const cols=Math.ceil(w/40),rows=Math.ceil(h/40);
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const x=(j+rand()*.65)*w/cols,y=(i+rand()*.65)*h/rows;
    const tile=patches[Math.floor(rand()*patches.length)];
    const angle=rand()*tau,flip=rand()<.5?-1:1;
    const r=54+rand()*37;
    for(let cy=y>h-r?y-h:y;cy<h+r;cy+=h)for(let cx=x>w-r?x-w:x;cx<w+r;cx+=w){
      field.setTransform(flip,0,0,1,cx,cy);
      field.rotate(angle);
      field.drawImage(tile,-r,-r,r*2,r*2);
    }
  }
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,field.canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}

export function makeJar({gl,canvas,options:o,cover,label,lidMark}){
  const proof=labelLayout(o,label);
  const {width:W,height:H,bleed}=proof;
  const front=-proof.centre;
  const back=-(o.back-bleed)*proof.arc;
  const angles=[[front,o.ratio>2 ? .067:.087],[back,.019],[front,Math.PI/2]];
  const geometry=packGeometry(lidMark?o:{...o,lidMark:null},proof);
  // Retain only draw counts after uploading the two CPU-side typed arrays.
  const {contentsEnd,indices:{length:indexCount}}=geometry;
  const bytes=geometry.indices.BYTES_PER_ELEMENT;
  const indexType=bytes===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
  const p=program(gl);
  gl.useProgram(p);
  const u=name=>gl.getUniformLocation(p,name);
  const camera=u('angles'),size=u('scale'),view=u('viewSlope');
  gl.uniform1f(u('height'),2*o.ratio);
  gl.uniform1f(u('limit'),2*o.ratio*o.fill);
  gl.uniform1f(u('seal'),2*o.ratio*o.cap);
  gl.uniform1f(u('front'),front);
  gl.uniform1i(u('preserve'),['whole','slices'].includes(o.contents));
  gl.uniform1f(u('sliceOil'),o.liquid==='olive' ? 1 : o.liquid==='sunflower' ? .83 : 0);
  gl.uniform1i(u('sliced'),o.contents==='slices');
  gl.uniform1i(u('wallPacked'),!!o.wallFaces?.length);
  const cuts=Array.isArray(o.cutSamples)?o.cutSamples.slice(0,maxCutSamples):[];
  gl.uniform1i(u('cutCount'),cuts.length);
  if(cuts.length)gl.uniform4fv(u('cutSamples[0]'),cuts.flatMap(([x,y,rx,ry])=>[(x-bleed)/W,(y-bleed)/H,rx/W,-ry/H]));
  gl.uniform1i(u('mince'),o.contents==='sauce');
  gl.uniform1i(u('honey'),o.contents==='honey');
  gl.uniform1f(u('haze'),o.haze||0);
  gl.uniform4f(u('mixture'),o.grind||1,o.flecks||0,o.oil||0,o.seed||0);
  gl.uniform1i(u('amber'),o.shape==='syrup');
  gl.uniform1i(u('oilBottle'),o.shape==='oil');
  gl.uniform1i(u('can'),o.shape==='can');
  gl.uniform3fv(u('tint'),o.color.map(x=>x/255));
  const cap=o.shape==='syrup'?[.084,.072,.064]:o.shape==='can'?[1,.99,.96]:
    o.flecks>.25?[.797,.676,.548]:
    o.shape==='oil'?(o.paleCap?[.931,.824,.621]:[.116,.123,.119]):[.804,.749,.665];
  gl.uniform3fv(u('metal'),cap);
  gl.activeTexture(gl.TEXTURE0);
  const tex=labelTexture(gl,label,proof),screen=gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,screen);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.uniform1i(u('interior'),1);
  gl.uniform1i(u('artwork'),0);
  gl.activeTexture(gl.TEXTURE2);
  const sauce=sauceTexture(gl,cover,o);
  gl.uniform1i(u('ingredients'),sauce?2:0);
  gl.uniform1i(u('sampled'),!!sauce);
  gl.activeTexture(gl.TEXTURE3);
  const mark=lidMark && texture(gl,lidMark);
  gl.uniform1i(u('lidInk'),mark?3:0);
  gl.activeTexture(gl.TEXTURE0);
  const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  gl.bufferData(gl.ARRAY_BUFFER,geometry.vertices,gl.STATIC_DRAW);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
  [3,3,2,1].forEach((size,i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,36,[0,12,24,32][i]);
  });
  let width=0,height=0;
  function draw(yaw,pitch,aspect){
    gl.useProgram(p);gl.bindVertexArray(vao);
    gl.enable(gl.DEPTH_TEST);
    const projected=o.ratio*Math.cos(pitch)+Math.sin(pitch);
    const factor=Math.min(aspect*.792,.842/Math.max(1,projected));
    gl.uniform2f(camera,yaw,pitch);
    gl.uniform1f(view,Math.sin(pitch));
    gl.uniform2f(size,factor/aspect,factor);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,screen);
    if(width!==canvas.width||height!==canvas.height){
      width=canvas.width;height=canvas.height;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    gl.drawElements(gl.TRIANGLES,contentsEnd,indexType,0);
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,width,height);
    gl.drawElements(gl.TRIANGLES,indexCount-contentsEnd,indexType,contentsEnd*bytes);
    gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);
  }
  function dispose(){
    gl.deleteBuffer(vb);gl.deleteBuffer(ib);gl.deleteVertexArray(vao);
    if(mark)gl.deleteTexture(mark);
    if(sauce)gl.deleteTexture(sauce);
    gl.deleteTexture(tex);gl.deleteTexture(screen);gl.deleteProgram(p);
  }
  return {draw,angles,dispose,minPixelRatio:1.5};
}
