const {program,mesh,noise,randomSource}=await import('./product-3d-gl.js'+new URL(import.meta.url).search);

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in float height;
layout(location=3) in vec2 rolled;
centroid out vec2 metalUV;
centroid out vec3 N,P,world;
flat out vec3 V;
centroid out float h;
uniform float ratio;
uniform vec2 angle,scale;
void main(){
  h=height;
  metalUV=rolled;
  V=vec3(0.,sin(angle.y),cos(angle.y));
  // Unit radius, ground at y=-ratio. Only the camera orbits vertically.
  if(height<0.){
    vec2 offset=point.xz*vec2(1.85,1.76*V.y+.08);
    vec2 clip=vec2(offset.x,-ratio*V.z-offset.y)*scale;
    world=vec3(offset,0.);
    P=vec3(clip,0.);
    N=vec3(0.,1.,0.);
    gl_Position=vec4(clip,.98,1.);
    return;
  }
  float s=sin(angle.x), c=cos(angle.x);
  mat3 spin=mat3(c,0.,-s, 0.,1.,0., s,0.,c);
  N=spin*normal;
  P=point;
  world=spin*point;
  vec3 eye=vec3(world.x,dot(world.yz,V.zy*vec2(1.,-1.)),dot(world,V));
  gl_Position=vec4(eye.xy*scale,-eye.z*.24,1.);
}`;
const fragment=`#version 300 es
precision highp float;
centroid in vec3 N,P,world;
flat in vec3 V;
centroid in float h;
centroid in vec2 metalUV;
uniform sampler2D label, microfinish;
uniform vec4 printFrame,seal;
uniform float printRadius;
uniform bool blue,branded,hideWeight,satinRim;
uniform float ratio,foot;
out vec4 color;
` + noise + `
// Studio coordinates: y up, z towards the viewer. The same large front-left
// softbox illuminates the rolled rim and casts the shadow behind the tin.
const vec3 key=vec3(-.71,1.,.39);
vec4 shadow(){
  // Project the contact ring and the raised lid separately. A very thin
  // contact line remains visible even when looking along the ground plane.
  vec2 footprint=vec2(world.x,world.y/length(vec2(V.y,.006)));
  float d=max(0.,length(footprint)-foot);
  float occlusion=.52*exp(-43.*d)+.072*exp(-12.*d);
  vec2 projection=-2.*ratio*key.xz;
  float width=.11+.49*ratio;
  vec2 penumbra=vec2(world.x,world.y/(V.y+.033));
  float reach=max(0.,length(penumbra)-.97);
  float shade=1.-smoothstep(.96-width,.96+width,length(penumbra-projection));
  float alpha=occlusion+(1.-occlusion)*.112*shade*exp(-5.*reach);
  // Feather the penumbra before the edge of a narrow or low canvas.
  vec2 fade=1.-smoothstep(vec2(.79),vec2(.99),abs(P.xy));
  if(!blue)alpha*=mix(1.,.55,smoothstep(.15,.55,V.y))*exp(-7.*reach);
  alpha*=fade.x*fade.y;
  return vec4(vec3(.13,.105,.08)*alpha,alpha);
}
// Display-referred response of the gold finish. In shadow the blue channel
// falls away first. Only the brightest reflections approach the white source.
vec3 goldFinish(float v){
  vec3 dark=vec3(.118,.05,.009);
  vec3 amber=vec3(.405,.281,.048);
  vec3 gold=vec3(.809,.681,.374);
  vec3 glint=vec3(.992,.868,.573);
  vec3 c=mix(dark,amber,sat((v-.072)/.242));
  c=mix(c,gold,sat((v-.314)/.394));
  c=mix(c,glint,sat((v-.708)/.173));
  return mix(c,vec3(1.15,1.083,.894),sat((v-.881)/.155));
}
// Filter the rectangular reflections over their pixel footprint. This
// keeps narrow polished creases continuous at a grazing angle.
float card(float x,float width,float blur){
  float feather=max(blur,.50*fwidth(x));
  return (1.-smoothstep(width-feather,width+feather,abs(x)))*min(1.,1.5*width/feather);
}
// Cylinder azimuth in studio space. A low view sees the vertical softbox
// directly. As the eye rises its reflection contracts onto the rolled edges.
vec3 goldTin(vec3 n,vec3 R,float r,float rim){
  vec2 radial=world.xz/max(.001,r);
  float x=radial.x, z=radial.y;
  float slope=V.y-.63;
  float level=1.-smoothstep(.04,.69,V.y);
  float front=smoothstep(.04,.64,z);
  float left=strip(x+.43+.072*slope,.209)*front;
  float glint=strip(x+.412+.072*slope,.125)*front;
  float lens=strip(x-.204,.35)*front;
  float right=strip(x-.81,.198)*smoothstep(.0,.436,z);
  // Two vertical strip lights and the dark field between them. The curved
  // wall spreads them further than the polished lid. Keep the very edges
  // neutral, where the clear coat catches the white sweep at grazing angles.
  float keyLight=dot(R,normalize(vec3(-.84,-.19,.483)));
  float returnLight=dot(R,normalize(vec3(.864,-.14,-.50)));
  float soft=pow(sat(keyLight),5.);
  float bounce=pow(sat(returnLight),9.);
  float field=level*(.19*soft+.121*bounce-.072*lens-.023);
  // A diffuser with a brighter leading edge. The lacquer on the skirt
  // resolves the light's shape, the less reflective body only its glow.
  float panelX=R.x*.497+R.z*.868+.073*(h-.69);
  float softbox=card(panelX,.172,.143)*smoothstep(.794,.966,keyLight);
  float line=strip(panelX-.112,.072)*smoothstep(.842,.985,keyLight);
  float edge=smoothstep(.764,.995,abs(x));
  float wall=.465-.076*x+.099*smoothstep(.01,.35,h);
  wall-=.215*(1.-smoothstep(-.026,.295,h))+.04*slope;
  wall+=.028*left-.022*lens+.035*edge+.024*right;
  wall+=.656*field+.035*softbox-.035*strip(x-.61,.32)+.064*rim-.042*strip(h-.409,.052);
  wall+=.047*strip(x+.753,.246)*strip(h-.095,.149);
  wall+=level*(.046*strip(h-.061,.08)+.095*strip(h-.019,.015));
  float skirt=.642-.021*x+.011*left-.035*right+.034*strip(h-.809,.082);
  skirt+=field+.083*softbox+.096*line+.108*level*pow(sat(returnLight),35.);
  skirt+=.072*strip(x-.91,.084)+.054*strip(x+.932,.057);
  skirt-=.027*strip(x+.669,.112);
  // The lens is reflected most strongly just right of centre. Where the
  // front-left lamp grazes the lip there is a narrow return under its edge.
  // A small variation in the bend of the rolled metal changes the width of
  // a reflection as the pack turns. Only its position varies, not the tint.
  float bend=.0013*sin(17.*P.x+8.*P.z)+.0008*sin(29.*P.z-9.*P.x);
  float band=h-.885+.039*slope-.009*x-.01*left+bend;
  float flag=card(band,.031-.011*left-.011*right,.009+.004*level);
  skirt-=(.336+.142*lens-.102*left-.301*right)*flag*(1.-.274*level);
  skirt+=card(band+.039,.006,.008)*(.026+.206*glint+.044*left);
  skirt+=.062*strip(band-.057,.016)*(.38+left+.54*right);
  skirt-=.059*card(band-.043,.003,.006)*front;
  // The two folds exchange light with the adjacent surfaces. In particular
  // the lower ridge picks up the key through a much smaller solid angle.
  float fold=h-.039-.023*slope+.005*x-.68*bend;
  float join=.559-.022*x+.044*left+.057*right+.45*field;
  join-=(.29+.149*lens-.128*left+.158*right)*card(fold-.624,.016-.007*glint,.009);
  join-=(.278+.142*lens-.218*right)*card(fold-.486,.03-.009*left,.01);
  join-=(.245+.081*lens-.183*right)*card(fold-.389,.012,.009);
  join+=.064*strip(fold-.548,.026)+.054*strip(fold-.435,.018);
  join+=left*(.263*card(fold-.595,.008,.008)+.162*strip(fold-.438,.017));
  join+=.102*card(fold-.526,.005,.006)*(.52+glint);
  join+=.034*strip(fold-.653,.011)*(.4+left);
  join+=.105*right+.046*rim+level*.078*strip(fold-.565,.031);
  join+=level*(.09*soft-.059*lens)*strip(fold-.576,.119);
  float v=mix(wall,join,smoothstep(.379,.414,h));
  v=mix(v,skirt,smoothstep(.678-.012*level,.702-.009*level,h));

  // Looking into the rolled edge reverses the reflection. The far edge
  // faces the camera, so the dark part of the room falls on its left.
  float panel=smoothstep(-.433,.964,-.306*z-1.23*x);
  float inner=card(r-.915+.006*slope,.0108,.0043);
  float sky=.751+.118*n.y-.032*slope-.048*x*z;
  sky+=.106*strip(r-.942,.019)+.102*strip(r-.891,.009);
  sky-=inner*(.082+.533*panel+.345*right);
  sky-=(.182+.058*strip(x+.52,.35))*smoothstep(.956,.984,r)*(1.-front);
  sky-=.093*smoothstep(.96,.979,r)*front;
  sky+=.121*pow(sat(dot(R,normalize(key))),8.);
  float bevel=r-.971+.007*slope-.29*bend;
  sky-=card(bevel,.0058,.0029)*front*(.424+.219*lens-.273*left-.299*right);
  sky+=.117*strip(bevel+.012,.006)*left;
  sky-=.064*strip(r-.947,.011)*strip(x+.827,.083);
  sky+=level*(.108*strip(h-.994,.009)+.078*soft);
  v=mix(v,sky,smoothstep(.92,.958,h));
  if(!branded){
    float face=.541+.087*world.z-.062*world.x+.075*strip(world.x+.44*world.z+.28,.5);
    v=mix(v,face,1.-smoothstep(.867,.899,r));
  }
  vec3 finish=goldFinish(v+.026*rim);
  float grazing=edge*(.356-.177*x)*smoothstep(.902,.951,r)*(1.-smoothstep(.905,.98,h));
  finish=mix(finish,vec3(.895,.843,.794),grazing*(.51+.42*rim));
  // Clear varnish catches an untinted glint just under the roll.
  float sheen=glint*card(band+.038,.005,.009)+line*strip(h-.756,.095);
  finish+=vec3(.041,.058,.103)*sheen;
  if(satinRim){
    // Satin crown with a polished inside bead. Its narrow, white reflection
    // moves onto the dark front of the crown as the camera rises.
    float t=sat((r-printRadius)/(.988-printRadius));
    float arch=.351+.078*sin(t*3.14159)+.178*t-.247*z-.118*x;
    arch+=.122*strip(z+.958,.419)*strip(t-.781,.219);
    float innerLight=.179+(.558+.196*V.y)*strip(x-.161,.68)*front;
    arch+=innerLight*card(t-.066,.043,.033)+.062*strip(t-.117,.049);
    arch+=.092*pow(sat(dot(R,normalize(key))),3.)+.314*strip(t-.921,.029);
    arch-=.042*strip(t-.828,.079)+.076*strip(t-.228,.195)*(1.-front);
    vec3 crown=goldFinish(arch)*vec3(.892,.995,.99)+vec3(.036,.024,.046);
    crown+=vec3(.108,.065,.037)*smoothstep(.46,.93,arch);
    finish=mix(finish,crown,smoothstep(.927,.946,h));
  }
  if(!branded)finish=finish*vec3(.907,.94,.948)+vec3(.031,.029,.03);
  // The rolled wall has a short circumferential grain. The top is stamped
  // from flat stock, with a more pronounced satin finish on the wide rim.
  float side=texture(microfinish,metalUV).r;
  float top=texture(microfinish,P.xz*.81).r;
  float cap=smoothstep(.907,.946,h);
  float faceWeight=cap*smoothstep(.5,.91,n.y);
  float strength=mix(.035,satinRim?.106:.046,cap);
  float light=.61+.39*smoothstep(.08,.51,finish.g);
  float scatter=(mix(side,top,faceWeight)-.5)*strength*light;
  return finish+vec3(.97,1.,.92)*scatter;
}
// The enamel blue can has flat sides with one fine joint at mid height.
// A wide light on the left wraps around it, with a narrower return at right.
vec3 blueTin(vec3 n,vec3 R,float r,float rim){
  float x=world.x/max(.001,r);
  float level=1.-smoothstep(.05,.84,V.y);
  float left=pow(sat(-x),1.78);
  float right=pow(sat(x),4.6);
  float box=pow(sat(dot(R,normalize(vec3(-.979,-.255,-.12)))),4.);
  vec3 wall=vec3(.196,.283,.526);
  wall+=vec3(.535,.545,.428)*left+vec3(.294,.332,.291)*right;
  wall+=vec3(.15,.16,.133)*box*level;
  wall-=vec3(.036,.054,.072)*strip(h-.913,.116);
  wall+=vec3(.023,.026,.034)*strip(h-.445,.203)*(.35+left);
  wall+=vec3(.037,.045,.051)*box+.032*rim;
  wall+=vec3(.006,.011,.036)*strip(h-.29,.17);
  vec3 base=vec3(.009,.108,.398)+vec3(.103,.211,.242)*left;
  wall=mix(base,wall,smoothstep(.06,.266,h));
  wall+=vec3(.013,.039,.096)*strip(h-.181,.066);
  float joint=h-.457;
  wall+=vec3(.025,.055,.077)*card(joint-.014,.008,.01);
  wall-=vec3(.126,.127,.11)*card(joint,.008,.007);
  float roll=smoothstep(.913,.978,h);
  vec3 lip=vec3(.042,.393,.822)+vec3(.124,.122,.06)*left;
  lip+=.117*max(n.y,0.)+.084*rim;
  lip-=vec3(.069,.269,.365)*strip(r-.953,.016);
  lip-=vec3(.023,.194,.23)*strip(h-.947,.017);
  vec3 foot=vec3(.014,.219,.677)+vec3(.375,.441,.388)*left;
  foot-=vec3(.018,.087,.194)*smoothstep(.0,.53,x);
  foot+=.112*strip(h-.024,.01)*(.35+left);
  wall=mix(foot,wall,smoothstep(.055,.105,h));
  wall+=vec3(.05,.111,.169)*strip(h-.058,.01)*(.33+left);
  // Fine enamel scatters the window across a wider area than the bare
  // metal. The exposed edges of the joint and rolled lip still catch it.
  float light=strip(x+.724,.38)*(.48+.52*level);
  float scatter=texture(microfinish,metalUV).r-.5;
  wall+=vec3(.079,.071,.056)*light*strip(h-.48,.319);
  wall+=vec3(.087,.117,.127)*card(joint-.024,.01,.015)*(.3+light);
  lip+=.096*strip(h-.985,.016)*(.38+light);
  return mix(wall,lip,roll)+scatter*(.028+.013*light+.013*roll);
}
// Average along the foil, keeping the sampling footprint clear of the type
// on either side of the weight row even at grazing angles.
vec3 foilBand(vec2 dir,float d){
  vec2 uv=printFrame.xy+printFrame.zw*dir*d;
  vec2 stepUV=printFrame.zw*vec2(dir.y,-dir.x)*.012;
  return .5*textureLod(label,uv,2.).rgb+
         .25*(textureLod(label,uv-stepUV,2.).rgb+textureLod(label,uv+stepUV,2.).rgb);
}
void main(){
  if(h<0.){color=shadow();return;}
  vec3 n=normalize(N), R=reflect(-V,n);
  float radius=length(P.xz);
  float rim=pow(1.-sat(dot(n,V)),3.);
  float light=dot(n,normalize(key));
  float soft=pow(sat(dot(R,normalize(key))),4.);
  vec3 c=blue?blueTin(n,R,radius,rim):goldTin(n,R,radius,rim);
  // Project the print from the actual product photograph onto the recessed lid.
  if(branded && h>.91){
    vec2 p=P.xz/printRadius;
    // Correct the skew in the oblique gold-lid photographs before mapping
    // the whole print. A single affine transform preserves straight type.
    vec2 sheet=blue||satinRim?p:p-vec2(.004,.016)*p.yx;
    vec2 st=printFrame.xy+printFrame.zw*sheet;
    vec3 artwork=texture(label,st,-.28).rgb;
    // Maintain small type at oblique angles without adding another gloss
    // layer over the reflections already recorded by the camera.
    vec3 localMean=texture(label,st,1.35).rgb;
    artwork+=.31*clamp(artwork-localMean,vec3(-.14),vec3(.14));
    if(hideWeight && p.y>.59){
      // Another size uses this same proof. Continue the surrounding foil
      // over just the net weight line, keeping the full-size name and logo.
      float d=length(p);
      vec2 dir=p/max(.001,d);
      float ink=smoothstep(.775,.792,d)*(1.-smoothstep(.875,.89,d))*smoothstep(.79,.82,dir.y);
      vec3 foil=mix(foilBand(dir,.776),foilBand(dir,.884),smoothstep(.776,.884,d));
      artwork=mix(artwork,foil,ink);
    }
    // Diffuse ink under clear varnish. Restrict metallic reflections
    // to the warm foil, and soften the shadow inside the crimp.
    float foil=smoothstep(.098,.35,artwork.r-artwork.b)*smoothstep(.33,.86,artwork.r);
    float sheen=soft*sat(.58-.52*world.x+.22*world.z);
    float recess=1.-.073*smoothstep(.968,1.,length(p));
    artwork*=recess*(.968+.038*light-.018*world.x+.01*world.z);
    artwork+=.017*sheen+vec3(1.,.945,.707)*foil*.062*sheen;
    artwork+=.013*rim;
    c=mix(artwork,c,smoothstep(.994,1.006,length(p)));
  }
  // The two ends of the seal pass over the rolled lid and continue down
  // the tin wall. Leave only the foot exposed, with a lightly rounded cut.
  if(seal.w>0. && h>.055 && radius>printRadius-.025){
    float width=seal.w/printFrame.w*printRadius;
    vec2 edge=vec2(abs(P.z)-width,(.11-h)*2.*ratio);
    float corner=.009;
    float cut=length(max(edge+corner,0.))+min(max(edge.x,edge.y)+corner,0.)-corner;
    float feather=max(.001,fwidth(cut)*.6);
    float mask=(1.-smoothstep(-feather,feather,cut))*smoothstep(printRadius-.024,printRadius-.006,radius);
    // Take the unprinted colour next to each end of the lid artwork.
    float end=P.x<0.?seal.x:seal.y;
    float start=printFrame.x+sign(P.x)*printFrame.z;
    vec2 blank=vec2(mix(start,end,.68),seal.z+.75*seal.w);
    vec3 tab=textureLod(label,blank,1.).rgb;
    if(satinRim){
      // A taut seal bridges the grooves. Use one scale for both axes so
      // the complete wordmark from this lid fits once on each side.
      vec2 mark=vec2(sign(P.x)*(.54-h)*2.*ratio,P.z)/(1.78*ratio);
      vec2 frame=vec2(.405,.065);
      vec2 logo=clamp(mark,-frame,frame)+vec2(-.004,.129);
      vec3 ink=texture(label,printFrame.xy+printFrame.zw*logo,-.22).rgb;
      float gold=smoothstep(.193,.47,ink.r);
      if(all(lessThan(abs(mark),frame)))tab=mix(tab,ink,gold);
    }
    tab*=.85+.121*max(n.y,0.)+.067*light-.08*strip(h-.606,.04);
    c=mix(c,tab+.024*soft,mask);
  }
  // Compress only the highlight shoulder, preserving dark label ink.
  vec3 excess=max(vec3(0.),c-.919);
  color=vec4(min(c,vec3(.919))+.081*(1.-exp(-excess/.081)),1.);
}`;

// Remove the local average so the finish has no cloudy patches. Wrap the
// neighbourhood at both edges so the tile repeats without visible seams.
const grainSize=512;
let grainPixels;
function makeGrain(){
  const size=grainSize, mask=size-1;
  const random=randomSource(2371);
  const raw=new Uint8Array(size*size), data=new Uint8ClampedArray(raw.length);
  for(let i=0;i<raw.length;i++)raw[i]=random()*256;
  // A rolling column sum followed by a rolling row sum gives the same
  // wrapped 5x5 box. Keep these sums integral until the final division.
  const columns=new Uint16Array(size);
  for(let y=-2;y<=2;y++)for(let x=0;x<size;x++)columns[x]+=raw[(y&mask)*size+x];
  for(let y=0;y<size;y++){
    let sum=0;
    for(let i=-2;i<=2;i++)sum+=columns[i&mask];
    const row=y*size;
    for(let x=0;x<size;x++){
      const i=row+x;
      data[i]=127.5+.91*(raw[i]-sum/25);
      sum+=columns[(x+3)&mask]-columns[(x-2)&mask];
    }
    const next=((y+3)&mask)*size, prev=((y-2)&mask)*size;
    for(let x=0;x<size;x++)columns[x]+=raw[next+x]-raw[prev+x];
  }
  return new Uint8Array(data.buffer);
}

function grainTexture(gl) {
  if(!grainPixels)grainPixels=makeGrain();
  const id=gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,id);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,grainSize,grainSize,0,gl.RED,gl.UNSIGNED_BYTE,grainPixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  return id;
}

function shell(target,profile,h) {
  const vertices=[], indices=[], segments=224;
  let distance=0;
  const rows=profile.map(([r,y])=>[r,(y-.5)*h]);
  rows.forEach(([radius,y],row)=>{
    const [x0,y0]=rows[Math.max(0,row-1)], [x1,y1]=rows[Math.min(row+1,rows.length-1)];
    // Measure along the folds so the grain doesn't stretch over the beads.
    distance+=Math.hypot(radius-x0,y-y0);
    const length=Math.hypot(y1-y0,x1-x0), nx=(y1-y0)/length, ny=-(x1-x0)/length;
    for(let j=0;j<=segments;j++) {
      const s=j/segments, x=Math.sin(2*Math.PI*s), z=Math.cos(2*Math.PI*s);
      vertices.push(x*radius,y,z*radius,nx*x,ny,nx*z,y/h+.5,s*4,distance*.95);
      const i=row*(segments+1)+j;
      if(row&&j)indices.push(i-segments-2,i-segments-1,i,i-segments-2,i,i-1);
    }
  });
  // Ground quad at far depth. It only shades pixels outside the shell.
  const i=vertices.length/9;
  for(const z of [-1,1])for(const x of [-1,1])vertices.push(x,0,z,0,1,0,-1,0,0);
  indices.push(i,i+1,i+3,i,i+3,i+2);
  target.data(vertices,indices);
}

export function makeTin({gl,host,options,print,formats,selected}) {
  const shader=program(gl,vertex,fragment), u=shader.u;
  const blue=!!options.blue, branded=!!options.cover;
  const grain=grainTexture(gl);
  gl.uniform1i(u('microfinish'),1);
  const pitch=branded ? (blue || options.satinRim ? .95 : .685) : .46;
  gl.uniform1i(u('blue'),blue?1:0);
  gl.uniform1i(u('satinRim'),options.satinRim?1:0);
  gl.uniform1i(u('branded'),branded?1:0);
  gl.uniform4fv(u('printFrame'),options.print||[0,0,0,0]);
  gl.uniform4fv(u('seal'),options.seal||[0,0,0,0]);
  gl.uniform1f(u('printRadius'),options.printRadius||(blue ? .943 : .912));
  const body=mesh(gl,[3,3,1,2]);
  const maxDiameter=Math.max(...formats.map(item=>item.d));
  const maxRatio=Math.max(...formats.map(item=>item.h/item.d));
  const gauge=host.querySelector('.lux-3d-gauge');
  let format, ratio;
  function setFormat(next) {
    if(next===format)return;
    format=next;
    ratio=next.h/next.d;
    const base=next.flat
      ? [[0,0],[.935,0],[.953,.005],[.965,.018],[.97,.046]]
      : [[0,.03],[.846,.03],[.867,.027],[.892,.006],[.913,0],[.926,0],[.942,.011],[.954,.04],
         [.96,.083],[.965,.148],[.969,.23]];
    const lacquer=[[0,.013],[.906,.013],[.931,.002],[.958,0],[.972,.003],[.977,.017],
      [.979,.035],[.976,.054],[.964,.066],[.947,.087],[.944,.127],[.943,.45],
      [.943,.465],[.946,.476],[.951,.484],[.952,.493],[.952,.892],[.957,.924],
      [.971,.943],[.991,.956],[1,.968],[1,.983],[.994,.995],[.984,1],[.972,.999],
      [.964,.994],[.957,.984],[.951,.975],[.94,.974],[0,.974]];
    // Thin folded edge of the lid fits over the lower bead. Keep the wide
    // pressed lid skirt and its rolled rim separate from the satin body.
    const pressed=[...base,[.972,.374],[.974,.403],[.98,.424],[.985,.451],[.985,.474],
      [.983,.495],[.977,.528],[.975,.552],[.978,.567],[.987,.576],[.997,.596],[1,.619],
      [1,.644],[.996,.674],[.994,.699],[.994,.843],[.99,.881],[.984,.931],[.982,.963],
      [.978,.985],[.97,.997],[.958,1],[.94,.998],[.93,.986],[.921,.958],[.913,.949],
      [.895,.946],[.876,.946],[0,.946]];
    shell(body,blue?lacquer:pressed,2*ratio);
  }
  setFormat(selected);
  gl.enable(gl.DEPTH_TEST);
  return {
    // A subpixel fold can span several distinct reflections on a 1x screen.
    minPixelRatio:2,
    angles:[[0,pitch],[0,0],[0,Math.PI/2]],
    setFormat,
    draw(yaw,pitch,aspect) {
      const w=host.clientWidth,h=host.clientHeight;
      const extent=Math.max(.85,Math.sin(pitch)+maxRatio*Math.cos(pitch));
      const size=Math.pow(format.d/maxDiameter,branded?.068:.21);
      const r=Math.min(w*.425,h*.465/extent)*size;
      const sx=r*2/w, sy=r*2/h;
      shader.use();
      gl.uniform1i(u('hideWeight'),options.printSize && options.printSize!==format.id?1:0);
      gl.uniform1f(u('ratio'),ratio);
      gl.uniform1f(u('foot'),blue ? .958 : format.flat ? .951 : .926);
      gl.uniform2f(u('angle'),yaw,pitch);
      gl.uniform2f(u('scale'),sx,sy);
      body.draw();
      const bottom=h/2+ratio*r*Math.cos(pitch);
      if(gauge)Object.assign(gauge.style,{left:w/2-r-Math.min(18,r*.13)+'px',top:bottom-ratio*2*r+'px',
        height:ratio*2*r+'px',opacity:Math.max(0,1-pitch*12)});
    },
    dispose() {
      body.dispose();
      gl.deleteTexture(grain);
      gl.deleteTexture(print);
      shader.dispose();
    }
  };
}
