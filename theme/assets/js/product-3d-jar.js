const {texture}=await import('./product-3d-gl.js'+new URL(import.meta.url).search);

// Bottle of revolution. The first pass renders liquid, meniscus and solids. The second
// pass uses their projected colours to refract the contents through the curved glass.
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in float kind;
uniform vec2 angles, scale;
uniform float height;
centroid out vec3 local, n, eye;
out vec2 uv;
flat out float material;
void main(){
  vec2 c=cos(angles), s=sin(angles);
  mat3 yaw=mat3(c.x,0.,-s.x, 0.,1.,0., s.x,0.,c.x);
  mat3 pitch=mat3(1.,0.,0., 0.,c.y,s.y, 0.,-s.y,c.y);
  local=position; uv=st; material=kind;
  n=pitch*yaw*normal;
  eye=pitch*yaw*(position-vec3(0.,height*.5,0.));
  gl_Position=vec4(eye.xy*scale,-eye.z/(height*.5+1.1),1.);
  if(kind<-.5){
    vec2 p=vec2(1.94*st.x,(.26+1.35*s.y)*st.y-height*.5*c.y);
    gl_Position=vec4(p*scale,.995,1.);
  }
}`;

const maxCutSamples=40;
const fragment = `#version 300 es
precision highp float;
centroid in vec3 n,local,eye;
in vec2 uv;
flat in float material;
uniform sampler2D artwork, interior, ingredients, lidInk;
uniform bool sampled;
uniform int cutCount;
uniform vec4 cutSamples[${maxCutSamples}];
uniform vec3 tint, metal;
uniform float front,height,limit,seal,sliceOil,viewSlope;
uniform vec2 scale, angles;
uniform vec4 mixture;
uniform float haze;
uniform bool preserve, sliced, mince, honey, amber, oilBottle, can, wallPacked;
out vec4 outPixel;
float clamp01(float x){return clamp(x,0.,1.);}
float peak(float x,float width){return exp(-x*x/(width*width));}
float random(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 q=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(random(q),random(q+vec2(1,0)),f.x),
             mix(random(q+vec2(0,1)),random(q+1.),f.x),f.y);
}
// Distance to a wart centre, distance to a crack and a random colour index per cell.
vec3 cells(vec2 p){
  vec2 q=floor(p),f=fract(p);
  float near=9.,far=9.,id=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 c=vec2(i,j);
    vec2 seed=vec2(random(q+c),random(q+c+33.29));
    vec2 d=c+seed*.8+.1-f;
    float dd=dot(d,d);
    if(dd<near){far=near;near=dd;id=seed.x;}
    else far=min(far,dd);
  }
  return vec3(sqrt(near),sqrt(far)-sqrt(near),id);
}
vec3 microNormal(vec3 N,float bump,float strength){
  vec3 a=dFdx(eye),b=dFdy(eye);
  vec3 u=cross(b,N),v=cross(N,a);
  float det=dot(a,u);
  vec3 grad=dFdx(bump)*u+dFdy(bump)*v;
  return normalize(N-clamp(sign(det)*strength*grad/max(abs(det),1.e-9),vec3(-.72),vec3(.72)));
}
float key(vec3 n){return max(0.,dot(n,normalize(vec3(-.42,.84,.57))));}
float spot(vec3 n){return pow(max(0.,dot(n,normalize(vec3(-.34,.4,1.)))),27.);}
// A cut crosses several smaller fibres. Return albedo and surface relief separately
// so the oil glints move with the light while the inclusions stay in the jar.
vec4 chopped(vec2 p){
  float dark=mixture.y;
  vec2 flow=vec2(noise(p*.27),noise(p*.29+13.8));
  float cluster=noise(p*.136+flow*.47);
  vec2 q=p+1.24*flow;
  float pulp=noise(q*1.25),fine=noise(p*3.13);
  vec2 cut=q+vec2(pulp,fine)*.37+.24*vec2(noise(p*2.7),noise(p*1.91));
  vec3 piece=cells(cut*vec2(.81,1.08));
  vec3 crumb=cells(mat2(1.54,-1.13,1.63,1.84)*cut+.16*fine);
  float bits=noise(cut*2.1);
  float fringe=.16*(bits-.5)+.1*(fine-.5);
  float chop=smoothstep(-.012,.17,piece.y+fringe)*smoothstep(.23,.72,pulp+.19*(cluster-.5));
  float crumbly=smoothstep(.08,.27,crumb.y+fringe);
  float darkChop=1.-smoothstep(dark-.07,dark+.057,piece.z+.21*(cluster-.5));
  float flecks=1.-smoothstep(dark*.88-.037,dark*.88+.05,crumb.z);
  float shell=max(darkChop*chop,flecks*crumbly*(.43+.61*bits));
  float fibre=noise(mat2(1.71,-1.2,3.83,6.92)*cut);
  float body=.563+.30*cluster+.16*flow.y+.16*pulp+.24*(fine-.5)+.22*(bits-.5);
  body+=chop*((piece.z-.47)*.29+.052)+crumbly*(crumb.z-.5)*.22+.16*(fibre-.5);
  body*=1.-.26*(1.-smoothstep(.22,.47,pulp))*(1.-chop);
  vec3 c=tint*body;
  c=mix(c,vec3(.071,.044,.031)*(.71+.94*fine),shell*(.56+.38*fine));
  c+=vec3(.20,.175,.125)*smoothstep(.678,.91,.46*bits+.31*pulp+.23*fine)*(1.-shell);
  float relief=.32*pulp+.17*chop+.11*crumbly+.19*fine+.12*bits+.09*fibre;
  return vec4(c,relief);
}
// Separate the photographed mushroom fibres from the broad lighting in
// the reference. Re-light the broken, oily surface from the current view.
vec3 relish(vec3 N,vec4 mash){
  vec2 extent=vec2(textureSize(ingredients,0));
  float heightScale=extent.x/(5.88*extent.y);
  vec2 st=vec2(uv.x,local.y*heightScale);
  if(local.y>=limit-.0125)st=local.xz*vec2(1./5.88,heightScale);
  float white=1.-smoothstep(.085,.136,mixture.y);
  float dark=smoothstep(.22,.27,mixture.y);
  vec3 lo=textureLod(ingredients,st,3.8).rgb;
  float glow=dot(lo,vec3(.29,.57,.14));
  // The solids lie at different depths behind a thin film of oil.
  vec2 offset=vec2(N.x/5.88,viewSlope*heightScale);
  float layer=mix(.28,.604,white);
  float relief=dot(textureLod(ingredients,st,1.3).rgb,vec3(.31,.56,.13));
  st+=offset*(.027*(relief-layer)+.019*(mash.a-.5));
  vec3 photo=texture(ingredients,st,-.78).rgb;
  float lum=dot(photo,vec3(.31,.56,.13));
  float pulpTone=dot(textureLod(ingredients,st,2.).rgb,vec3(.31,.56,.13));
  float shadow=mix(.089,.236,white);
  float solid=clamp01((lum-.34*(glow-layer)-shadow)*mix(1.34,1.29,white));
  float wet=1.-smoothstep(.152,.46,pulpTone-.285*white);
  vec3 base=mix(vec3(.135,.102,.074),vec3(.805,.713,.591),solid);
  base=mix(base,vec3(.079,.056,.042)+vec3(.665,.578,.479)*solid,dark);
  base=mix(base,vec3(.317,.251,.193)+vec3(.692,.627,.546)*solid,white);
  base+=.55*((photo-lo)-vec3(lum-glow));
  base*=.98+.78*(glow-layer)+.31*(mash.a-.5);
  base=mix(base,mash.rgb,mix(.098,.25,white));
  float ridge=relief+.39*pulpTone+.14*mash.a+.21*lum;
  vec3 M=microNormal(N,ridge,.0092*23./mixture.x);
  float diffuse=.573+.31*key(M)+.274*M.z;
  vec3 reflected=reflect(vec3(0.,0.,-1.),M);
  float left=peak(reflected.x+.61,.133)*peak(reflected.y-.37,.32);
  float right=peak(reflected.x-.687,.082)*peak(reflected.y-.11,.47);
  float glint=(.51*left+.39*right)*smoothstep(.05,.46,reflected.z);
  float sheen=smoothstep(.428,.74,lum-.21*white)*(.094+.14*spot(M));
  vec3 c=base*diffuse+vec3(1.,.844,.535)*wet*.028;
  c+=vec3(1.,.947,.829)*(glint*(.247+.441*wet)+sheen);
  c*=.81+.19*smoothstep(.119,.255,local.y);
  return c;
}
// Cut pieces close to the glass catch narrow wet highlights, while the
// adjoining purée and the skin of a mushroom have much softer reflections.
vec3 ingredient(vec3 N){
  float id=floor(uv.x*.25+.5);
  vec2 q=vec2(uv.x-4.*id,uv.y);
  float bit=random(vec2(id,3.8));
  float rind=1.-smoothstep(mixture.y,mixture.y+.18,bit);
  float pale=random(vec2(43.,id));
  float grit=noise(uv*5.2);
  float fibre=noise(uv*vec2(2.5,12.)+grit*.31);
  float wet=noise(uv*3.1+fibre*.38);
  float r=length(q);
  vec3 M=microNormal(N,grit+.29*wet,.0034);
  vec3 flesh=mix(tint*vec3(.43,.48,.56),tint*vec3(1.13,1.22,1.43)+vec3(.068,.056,.043),pale);
  vec3 color=mix(flesh,vec3(.062,.041,.018)+.26*tint*pale,rind);
  color*=.67+.26*grit+.26*fibre+.21*wet;
  color*=.65+.24*key(M)+.18*max(0.,M.z);
  color*=1.-.21*smoothstep(.49,1.,r+.13*(grit-.5));
  vec3 R=reflect(vec3(0.,0.,-1.),M);
  float panel=peak(R.x+.71,.125)*peak(R.y-.33,.39)+.75*peak(R.x-.554,.083)*peak(R.y+.08,.44);
  float glint=panel*(.038+.394*wet)*smoothstep(.07,.53,R.z);
  float edge=peak(r-.836,.094)*smoothstep(.36,.8,wet)*(.18+.46*key(M));
  float coverage=.72-.43*smoothstep(.48,.98,r+.26*(fibre-.5));
  vec3 matrix=tint*vec3(.89,.97,1.16)*(.52+.3*wet+.13*grit);
  return mix(matrix,color,coverage)+vec3(1.,.93,.75)*(glint+edge)*.74;
}
vec3 sauce(vec3 N){
  float grind=mixture.x;
  // Cross-fade just the join in the cylindrical map. The surface of the oil
  // is planar and the submerged mushroom layer is slightly uneven.
  float wrap=grind*5.88;
  vec2 p=vec2(uv.x*wrap,local.y*grind)+mixture.w;
  if(local.y>=limit-.0125)p=local.xz*grind+mixture.w;
  vec4 mash=chopped(p);
  if(uv.x>.963 && local.y<limit-.0125)
    mash=mix(mash,chopped(p-vec2(wrap,0.)),smoothstep(.963,1.,uv.x));
  vec2 bed=vec2(uv.x*67.,local.y*9.7)+mixture.w;
  float pool=noise(bed+vec2(mash.a,.18*noise(bed*2.7)))+.49*(mash.a-.5);
  if(uv.x>.963)pool=mix(pool,noise(bed-vec2(67.,0.)+vec2(mash.a,.18*noise((bed-vec2(67.,0.))*2.7)))
    +.49*(mash.a-.5),smoothstep(.963,1.,uv.x));
  float gap=limit-local.y;
  float boundary=gap+.044*(pool-.5)+.028*(mash.a-.5);
  float oil=1.-smoothstep(mixture.z*.28,mixture.z*.91,boundary);
  float wet=smoothstep(.33,.74,1.-mash.a)*(.33+.67*pool);
  vec3 M=microNormal(N,mash.a,.013*22./grind);
  float shine=pow(max(0.,dot(M,normalize(vec3(-.25,.17,1.)))),67.);
  float sheen=.027*spot(M)+.31*shine*wet+.147*peak(M.x-.61,.066)*wet;
  vec3 c=mash.rgb*(.733+.265*key(M)+.128*M.z)+vec3(.094,.062,.013)*wet;
  if(sampled){
    c=relish(N,mash);
    sheen*=.49;
  }
  // Partial menisci around small trapped pockets of olive oil.
  float pocket=.74*pool+.26*noise(local.zy*27.+local.x*31.)-.56*mash.a;
  c=mix(c,c*vec3(.74,.683,.46),smoothstep(.548,.681,pocket));
  sheen+=.21*peak(pocket-.625,.024)*smoothstep(.31,.82,M.y+.51*M.z);
  vec3 olive=mix(vec3(.29,.181,.019),vec3(.81,.623,.14),.21+.53*N.z+.23*pool);
  c=mix(c,olive,.82*oil);
  c*=1.-.26*peak(boundary-mixture.z*.79,.01);
  return c+vec3(1.,.92,.76)*(sheen+oil*.14*spot(N));
}
// Microscopic air trapped at the wall and further into the liquid. Scatter
// centres within each cell, with more pinpricks near the fill line.
vec3 air(vec3 c,vec3 point,float depth){
  float theta=atan(point.x,point.z)/6.2831853;
  vec2 p=vec2(theta*78.,point.y*13.)+depth*23.;
  vec2 cell=floor(p);
  cell.x=mod(cell.x,78.);
  float id=random(cell);
  float nearTop=peak(point.y-limit+.073,.114);
  if(id>.047+.172*nearTop)return c;
  vec2 v=fract(p)-.2-.60*vec2(random(cell+78.),random(cell+113.));
  float r=.029+.108*pow(random(cell+21.),3.);
  float l=length(v);
  float ring=peak(l-r,.036);
  float glint=peak(length(v-vec2(-.37,.62)*r),.045);
  return c+(vec3(.87,.75,.49)*glint+ring*(.28*v.y/max(.02,l)-.114)*c)*depth;
}
vec3 liquid(vec3 N){
  // Follow the incident ray into a finite cylinder. The far wall and bottom
  // truncate the path differently as the bottle is tilted towards the camera.
  vec2 s=sin(angles),b=cos(angles);
  vec3 D=refract(vec3(0.,0.,-1.),N,honey?.668:amber?.703:.682);
  vec3 ray=vec3(b.x*D.x-s.x*(b.y*D.z-s.y*D.y),b.y*D.y+s.y*D.z,
                s.x*D.x+b.x*(b.y*D.z-s.y*D.y));
  float h0=amber?.272:.114;
  float d=dot(local.xz,ray.xz),r2=dot(local.xz,local.xz);
  float k=max(.0001,dot(ray.xz,ray.xz));
  float wall=(sqrt(max(0.,d*d+k*(.8761-r2)))-d)/k;
  float bottom=(local.y-h0)/max(.0001,-ray.y);
  float path=max(.0,min(wall,bottom));
  float x=dot(local.xz,vec2(b.x,s.x));
  float gap=limit-local.y;
  float heel=local.y-h0;
  float floorLight=smoothstep(-.15,.22,wall-bottom);
  vec3 farPoint=local+ray*path;
  float backBorder=length(farPoint.xz);
  float focus=peak(x-.708,.14)+.51*peak(x+.76,.103);
  float bend=peak(heel-.073,.074)+.54*peak(gap-.046,.043);
  float rim=peak(gap-.015,.014);
  vec3 T=pow(tint,vec3(.11+.535*path));
  vec3 c;
  if(oilBottle){
    // The short path in the neck and at the edge transmits a much paler
    // colour. The thicker base catches light from the far side of the glass.
    float green=1.-smoothstep(.14,.34,tint.b);
    vec3 oil=pow(tint,vec3(.145+(.30+.24*green)*path));
    float rear=.98+.062*x-.16*peak(x+.68,.127)-.14*peak(x-.511,.149);
    rear*=1.-.18*floorLight-.24*peak(gap-.021,.019)-.31*pow(abs(x),5.);
    c=oil*rear;
    c+=vec3(.947,.992,.603)*(.16*focus+.11*bend+.13*rim);
    c*=1.-.26*peak(abs(x)-.804,.114);
    c*=1.-.34*peak(heel-.032,.029)-.22*peak(abs(x)-.857,.031);
    c+=vec3(.16,.18,.091)*peak(heel-.124,.086)*peak(x-.32,.38);
  }else if(honey){
    float back=.988+.06*x-.08*peak(x+.59,.15)-.37*pow(abs(x),7.);
    back-=.08*peak(x-.593,.137)+floorLight*(.054+.102*peak(backBorder-.81,.13));
    back*=1.-.21*peak(gap-.034,.023)-.12*peak(heel-.022,.049)-.08*peak(heel-.16,.19);
    vec3 caustic=vec3(1.,.823,.319)*(.172*focus+.096*bend+.126*rim);
    c=T*back+caustic;
    c+=vec3(.071,.064,.039)*peak(x+.17,.52)*peak(gap-.25,.35);
    c*=1.-.14*peak(gap-.088,.135)*peak(x+.41,.51);
    c*=mix(vec3(1.),vec3(.97,.674,.215),.84*pow(abs(x),3.)+.24*floorLight+.18*peak(heel-.23,.278));
    // At grazing angles a bright window is repeated by the far side wall.
    float reflection=peak(abs(x)-.849,.046)+.41*peak(x-.783,.028);
    c+=vec3(.184,.144,.069)*reflection*(1.+.42*bend);
    c*=1.-.093*peak(x+.791,.033)-.108*peak(x-.709,.044);
    c+=vec3(.041,.032,.019)*(noise(local.xy*1.65+local.z*.82)-.5);
    c+=vec3(.101,.083,.061)*peak(heel-.092,.071)*peak(x-.423,.27);
    c-=vec3(.13,.185,.102)*peak(heel-.051,.023)*(.6+.4*focus);

  }else{
    // Both passes through dark amber glass absorb blue light. The short
    // paths at the edge catch the rear softbox, especially through the heel.
    float through=.102+.17*pow(abs(x),3.)+.21*bend+.037*focus;
    through*=.78+.22*peak(local.y-limit*.68,1.76);
    through*=1.-.54*floorLight-.34*rim;
    vec3 warm=vec3(.759,.435,.194);
    c=warm*T*(through+haze*.62)+vec3(.018,.021,.015);
    c+=vec3(.136,.071,.019)*haze*path;
    c+=vec3(1.,.43,.094)*(.081+.21*bend)*peak(x-.827,.083);
    c*=1.-.239*peak(heel-.2,.21)-.166*peak(gap-.19,.236);
    c+=vec3(.157,.071,.019)*peak(gap-.043,.046)*(.51+.49*focus);
    c+=vec3(.159,.066,.013)*peak(heel-.128,.185)*focus;
    c=air(c,local,.31);
  }
  return c;
}
// Solid coordinates avoid a visible seam and pinched tips on the warty
// rind. The nearest two growths define the deep grooves between them.
vec3 rindCells(vec3 p){
  vec3 q=floor(p),f=fract(p);
  float near=9.,far=9.,id=0.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 k=vec3(x,y,z),h=fract((q+k)*vec3(.1031,.103,.0973));
    h+=dot(h,h.yxz+33.33);
    vec3 seed=fract((h.xxy+h.yzz)*h.zyx);
    vec3 d=k+.13+.74*seed-f;
    float dd=dot(d,d);
    if(dd<near){far=near;near=dd;id=seed.x;}
    else far=min(far,dd);
  }
  return vec3(sqrt(near),sqrt(far)-sqrt(near),id);
}
vec3 tuber(vec3 N){
  if(uv.x>1.5){
    float variety=random(vec2(uv.x-1.,uv.y));
    vec3 pt=local*(13.6+5.9*variety)+uv.y;
    vec2 plane=pt.xy+pt.z*vec2(.73,-.84);
    vec3 grain=vec3(noise(pt.xy),noise(pt.yz),noise(pt.zx));
    vec3 cell=rindCells(pt+.76*grain+.113*noise(plane*2.35));
    float fleck=noise(plane*5.7);
    float edge=smoothstep(.007,.158,cell.y+.091*(fleck-.5));
    float peakHeight=.48*(1.-cell.x)+.46*sqrt(cell.y)+.15*edge;
    vec3 M=microNormal(N,peakHeight+.21*fleck+.23*grain.z,.031);
    float tone=(.116+.094*cell.z+.132*fleck)*(.76+.4*variety);
    vec3 skin=mix(vec3(.73,.692,.715),vec3(.97,.83,.646),.12+.62*noise(plane*.3));
    float light=.32+.76*key(M)+.29*max(0.,M.z);
    light+=.28*max(0.,N.y+.13*N.x)+.13*max(0.,N.z);
    float damp=.45*spot(M)*(.17+.71*edge)*(.38+.88*fleck);
    damp+=.13*pow(max(0.,dot(M,normalize(vec3(.66,.43,.65)))),30.);
    float occlusion=(.39+.61*smoothstep(-.47,.84,eye.z))*(.45+.55*smoothstep(.11,.28,local.y));
    return (skin*tone*(.42+.58*edge)*light+vec3(.99,.967,.94)*damp)*occlusion;
  }
  vec2 p=uv*vec2(36.,19.);
  vec2 warp=vec2(noise(p*.49),noise(p*.74+2.));
  vec3 pattern=cells(p+1.29*warp+vec2(.4*noise(p*1.7),.31*noise(p*1.18)));
  float grit=noise(p*4.8);
  float cracks=smoothstep(.016,.13,pattern.y+.09*(grit-.5));
  float hill=mix(1.-pattern.x,sqrt(pattern.y),.46);
  vec3 M=microNormal(N,hill+.35*grit+.18*warp.x,.043);
  float lit=.56+.57*key(M)+.23*M.z;
  float tone=(.083+.157*pattern.z+.123*grit)*(.41+.59*cracks);
  vec3 rind=mix(vec3(.79,.71,.64),vec3(1.,.79,.61),noise(p*.27));
  float contact=(.46+.54*smoothstep(.098,.234,local.y))*(.72+.28*smoothstep(.0,.313,limit-local.y));
  contact*=.82+.31*warp.y;
  return (tone*rind*lit+.32*spot(M)*(.33+.67*cracks))*(.48+.52*smoothstep(-.4,.78,eye.z))*contact;
}
vec3 slice(vec3 N){
  float id=floor(uv.x*.25+.5);
  vec2 p=vec2(uv.x-id*4.,uv.y);
  float r=length(p);
  vec2 q=uv*4.9;
  float pulp=noise(q*1.1),fibre=noise(q*6.),fleck=noise(q*12.);
  vec2 warp=q+vec2(.73*noise(q*.76),.89*noise(q*.61+9.))+.18*(fibre-.5);
  // Pale veins branch through the cut flesh. Interrupt each narrow branch
  // with the grain of the pulp so the lines soften on more distant slices.
  float branch=noise(warp*1.94+vec2(fibre,-pulp)*.46);
  float core=noise(warp+.36*branch);
  float fade=1.-smoothstep(.19,.62,length(fwidth(q)));
  float veins=1.-smoothstep(.015,.092,abs(core-.546));
  veins+=.69*(1.-smoothstep(.008,.066,abs(branch-.51)))*smoothstep(.09,.38,core)*fade;
  float shell;
  float grit=.51*fibre+.32*fleck+.17*noise(q*19.);
  vec3 skin=mix(vec3(.069,.034,.016),vec3(.236,.13,.073),grit*grit*1.52);
  float pale=random(vec2(id,1.423));
  // Translucent flesh and pale branching veins beneath a continuous film.
  vec3 body;
  if(wallPacked){
    // Broad cuts show an ivory interior with a thin, knobbly black rind.
    float grain=.53*pulp+.29*fibre+.18*grit;
    shell=smoothstep(.889,.967,r+.122*(grain-.5)+.082*(fleck-.5));
    skin*=vec3(.6,.5,.75);
    float exposed=smoothstep(.706,.935,length(local.xz));
    body=mix(vec3(.68,.4,.136),vec3(1.,.954,.829),.215+.73*sqrt(pale));
    body*=.852+.27*grain+.124*(grit-.5)-.073*peak(r-.856,.104);
    body+=vec3(.127,.118,.098)*veins*(.48+.65*grit);
    body*=1.-.59*smoothstep(.727,.91,grit+.18*(pulp-.5));
    if(cutCount>0){
      // The reference cuts retain their own grain. Elsewhere only borrow
      // the broad colour, so the same bright flecks don't repeat on rotation.
      vec4 area=cutSamples[int(id)%cutCount];
      vec2 st=area.xy+p*area.zw;
      bool measured=int(id)<cutCount;
      vec3 albedo=textureLod(artwork,st,measured ? .25 : 2.4).rgb;
      body=mix(body,albedo,measured ? .78 : .51)*(.92+.2*grain);
      shell=smoothstep(.852,.962,r+.155*(grain-.5)+.12*(fleck-.5));
    }
    body*=.42+.58*exposed;
  }else{
    shell=smoothstep(.951,.991,r+.045*(pulp-.5)+.043*(fibre-.5));
    body=mix(vec3(.421,.288,.162),vec3(.906,.782,.557),.18+.8*pale);
    body*=.754+.17*pulp+.044*(grit-.5);
    body+=vec3(.154,.137,.106)*veins*(.48+.65*grit)*(1.-.33*pale);
    body*=1.-.35*smoothstep(.756,.95,grit+.18*(pulp-.5));
    body+=vec3(.091,.077,.046)*smoothstep(.77,1.,r);
  }
  vec3 M=microNormal(N,pulp+.216*fibre+.18*grit,.0025+.002*shell);
  vec3 flesh=mix(body,skin,shell);
  vec3 R=reflect(vec3(0.,0.,-1.),M);
  float face=abs(M.z);
  float diff=.642+.257*key(M)+.13*face;
  float sheen=peak(R.x+.53+.29*R.y,.172)*peak(R.y-.42,.62);
  float strip=peak(R.y-.72-.36*R.x,.09)*peak(R.x-.09,.61);
  float flow=noise(q*1.92+2.*pulp+.39*fibre);
  float film=peak(flow-.594,.088)*smoothstep(.56,.94,pulp+.42*fibre);
  float glint=(.46*sheen+.381*strip)*(.41+.68*pulp)*smoothstep(-.19,.44,R.z);
  glint+=film*(.125+.2*spot(M))+.086*pow(1.-face,2.)*(.44+.56*fibre);
  glint+=peak(r-.946+.028*grit,.024)*smoothstep(.52,.87,flow+.17*grit)*(.162+.37*spot(M));
  // The cut face catches a few soft bands from the same lights that fall
  // on the glass. The thin film pools around the dark, uneven rind.
  vec2 slope=M.xy+vec2(fibre-.5,grit-.5)*.11;
  float catchLight=peak(slope.x+.21+.31*slope.y,.116)*peak(slope.y-.21,.375);
  float caustic=peak(slope.y+.17*slope.x-.357,.061)*peak(slope.x-.176,.443);
  float flecks=smoothstep(.635,.864,flow+.26*fibre);
  float bead=peak(flow-.505,.083)*smoothstep(.34,.72,grit+.29*pulp);
  float lip=peak(r-.92+.042*(pulp-.5),.03);
  glint+=(.39*catchLight+.29*caustic)*(.17+.37*flecks+.48*bead);
  glint+=lip*(.065+.146*flecks)*(.22+.78*abs(M.y));
  glint+=smoothstep(.698,.883,fibre*.62+fleck*.38)*(.039+.23*flecks)*(.43+.67*abs(M.y));
  if(wallPacked){
    float wet=peak(flow-.62,.082)*smoothstep(.54,.87,grit+.23*fibre);
    float pool=peak(r-.86+.05*(pulp-.5),.053)*smoothstep(.42,.84,flow);
    glint=glint*.58*(1.-.83*shell)+(wet+.65*pool)*(.092+.36*spot(M));
    if(cutCount>0)glint+=.19*wet+.08*pool+.12*lip*flecks;
  }
  return flesh*diff+vec3(1.,.956,.808)*glint*(.645+.62*sliceOil);
}
// Light travelling through the liquid to the visible cut. The depth of the
// frontmost shaving is stored by the first pass, in the same space as eye.z.
vec3 immersion(vec3 behind,float depth,vec3 N){
  float gap=clamp(eye.z-(depth-.739)/.17-.068,0.,1.75);
  float back=step(.967,depth);
  float h=limit-local.y;
  // Looking slightly down, a ray above the near meniscus can still enter
  // the top of the oil bath before reaching the far side of the jar.
  float down=max(.003,viewSlope);
  float through=mix(gap,1.8*max(.18,N.z),back)-max(0.,-h)/down;
  float d=max(0.,min(through,mix(1.75,1.08,back)));
  vec3 absorb=mix(vec3(.93,1.09,1.3),vec3(.32,.58,1.09),sliceOil);
  vec3 glow=mix(vec3(.201,.152,.093),tint*vec3(.151,.128,.09),sliceOil);
  vec3 fluid=mix(glow,behind,exp(-absorb*d));
  fluid*=vec3(1.,1.-.011*sliceOil,1.-.033*sliceOil);
  fluid*=.76+.24*smoothstep(.096,.35,local.y);
  float rim=abs(N.x);
  float window=peak(N.x+.42,.36)+.81*peak(N.x-.68,.18);
  float light=window*(.38+.58*local.y/limit)+.43*smoothstep(.29,.83,rim);
  vec3 gold=mix(vec3(.86,.738,.479),vec3(1.,.688,.16),sliceOil);
  fluid+=gold*light*(.033+.041*sliceOil)*smoothstep(.022,.52,d);
  float caustic=peak(h-.067,.062)+.73*peak(local.y-.183,.052);
  fluid+=gold*(.02+.079*sliceOil)*caustic*(.57+.56*window);
  // A concave meniscus wets the wall above the bulk surface.
  float line=h+.012+.005*noise(local.xz*15.);
  fluid*=1.-.48*peak(line-.019,.012);
  fluid+=gold*(.38+.51*window)*peak(line+.003,.0075);
  fluid+=gold*(.19+.44*window)*peak(line-.032,.007)*sliceOil;
  // Microscopic air pockets wet the glass, mainly under the liquid line.
  // Place them in jar coordinates so they stay fixed when the jar turns.
  vec2 wall=vec2(atan(local.x,local.z)*3.81972,local.y*24.);
  vec2 tile=floor(wall),v=fract(wall)-.5;
  float seed=random(tile);
  v+=.41*(vec2(random(tile+17.),random(tile-7.))-.5);
  float rad=.059+.135*pow(random(tile+61.),4.);
  float ring=length(v)/rad;
  float bubbles=smoothstep(.967-.112*peak(h-.052,.061),.999,seed);
  bubbles*=smoothstep(.0,.037,h)*smoothstep(.23,.77,N.z);
  fluid*=1.-.49*bubbles*peak(ring-.72,.37);
  fluid+=bubbles*vec3(1.,.93,.732)*(.49*peak(ring-.94,.18)+.93*peak(length(v/rad+vec2(.31,-.34)),.39));
  float top=smoothstep(.01,.055,-h)*smoothstep(.0,.105,through);
  fluid=mix(fluid,gold*(.66+.23*window),.301*top);
  return mix(behind,fluid,max(smoothstep(-.018,.0,line),top));
}
// The first pass stores a small depth range in the alpha of the slices. Darken
// creases where another shaving sits just above the refracted point.
float occlusion(vec2 p,float depth){
  float shadow=0.;
  float phase=.86*random(gl_FragCoord.xy);
  for(int j=0;j<12;j++){
    float a=2.4*float(j)+phase,r=.009+.0065*float(j);
    vec2 d=vec2(cos(a),sin(a));
    float z=texture(interior,p+d*r*.5*scale).a;
    float near=smoothstep(r*.13+.006,r*.26+.026,z-depth)*(1.-smoothstep(.963,.992,z));
    shadow+=near*(.091+.049*d.y-.022*d.x);
  }
  return 1.-min(.62,wallPacked?shadow*1.41:shadow);
}
// Soft studio panels have a finite height and a dark edge. Keeping these
// reflections on the glass separates them from the scattered light below it.
float panel(float a,float width,float feather){
  return 1.-smoothstep(width-feather,width+feather,abs(a));
}
// Roll the brightest reflections into the white of the studio while
// preserving the hue in gold foil, glass and the lighter ingredients.
vec3 finish(vec3 c){
  float brightest=max(max(c.r,c.g),c.b);
  float excess=max(0.,brightest-.827);
  return c*(min(brightest,.827)+.17*excess/(.17+excess))/max(.001,brightest);
}
// The vertical softbox ends below the neck. Its top edge bends around
// the shoulder. The small opposing light traces the far wall of the jar.
vec3 windowLight(float a,vec3 R,float t){
  float panelY=R.y+.58*(t-.56);
  float left=panel(a+1.12,.231,.156)*panel(panelY-.19,.484,.248);
  float border=peak(a+1.388,.058)*peak(panelY-.194,.421);
  float strip=panel(a-1.947,.068,.071)*peak(panelY+.05,.419);
  float cap=peak(R.y-.74,.16)*(.31+.69*peak(a+1.25,1.08));
  return vec3(.917,.951,1.)*(.121*left+.133*border+.135*strip+.191*cap);
}
// A round heel shows two images of the light, one reflected at the front
// and a narrower one transmitted through the thick bottom. The far edge
// drops out first as the bottle tilts. Keep both out of the printed sleeve.
vec3 glassBase(vec3 c,vec3 R){
  float x=eye.x, y=local.y, side=x*x;
  float edge=smoothstep(.57,.98,abs(x));
  float rise=oilBottle?.22:.135;
  float weight=1.-smoothstep(.081,rise,y);
  vec2 foot=local.xz;
  float mould=noise(foot*24.+local.y*6.)-.5;
  float arc=y-.026*side+.026*viewSlope*sqrt(max(.0,1.-side))+.005*mould;
  float focus=peak(arc-.069,.013)*peak(x-.08,.66);
  float returnLight=peak(arc-.039,.008)*(.27+.73*peak(x+.39,.34));
  float rim=peak(R.y+.81,.19)*(.16+.48*edge);
  // The light path across the foot is tinted by the filling. The flat
  // ends reflect the room more strongly than the part facing the camera.
  vec3 base=oilBottle?vec3(.57,.702,.538):honey?vec3(.861,.684,.371):vec3(.66,.626,.55);
  base*=.98-.3*peak(x-.584,.266)-.18*peak(x+.73,.133)-.21*peak(y-.014,.019);
  base+=.101*peak(x+.13,.59)+vec3(.88,.961,1.)*(rim+.136*edge);
  base+=vec3(.223,.17,.078)*peak(x+.565,.131)*peak(arc-.057,.043);
  base+=vec3(.937,.962,.876)*(.168*focus+.183*returnLight);
  base*=1.-.398*peak(arc-.086,.008)*peak(x+.213,.691)-.347*peak(arc-.02,.022);
  // Small variations in the pressed base split the bright curve into
  // short glints. Filter them out when the whole foot is a few pixels high.
  float detail=1.-smoothstep(.009,.036,2./(float(textureSize(interior,0).x)*scale.x));
  float ripple=noise(foot*89.+local.y*24.)-.5;
  base+=detail*(.249*ripple+.111*mould)*peak(arc-.069,.011);
  if(mince){
    // Thin glass under a tall sauce jar shows more of the filling.
    float tall=smoothstep(2.15,3.09,height);
    float dark=smoothstep(.23,.275,mixture.y);
    base=mix(base,c,max(.54*tall,.78*dark)*smoothstep(.021,.071,y));
    base*=1.-.26*dark;
    base+=.057*peak(x-.044,.502);
  }
  if(oilBottle){
    base+=vec3(.297,.352,.143)*peak(y-.088,.055)*peak(x-.14,.54);
    base+=vec3(.13,.21,.21)*peak(y-.152,.023);
    base+=vec3(.198,.19,.076)*peak(y-.076,.051)*sin(44.*x+5.*mould)*detail;
  }
  return mix(c,base,weight*(.88-.18*edge));
}
// The shoulder turns under the cap, reflecting the dark underside and
// then the tall side windows. Compute their angular extent at each point.
vec3 glassSurface(vec3 c,vec3 N,vec3 R,float a){
  float y=local.y;
  float x=eye.x;
  float pitch=cos(angles.y);
  float slope=N.y*pitch+N.z*viewSlope;
  float turn=smoothstep(.075,.58,slope);
  float sides=peak(x+.876,.103)+.76*peak(x-.897,.081);
  vec3 daylight=vec3(.919,.959,1.);
  float fresnel=pow(1.-clamp01(N.z),4.);
  c+=daylight*fresnel*(.14+.41*turn);
  if(amber){
    float shoulder=turn*peak(y-height*.629-.13,.174);
    float flare=panel(a+1.18,.199,.066)+.58*panel(a-1.573,.174,.059);
    c*=1.-.65*shoulder-.28*peak(y-.33,.164);
    c+=daylight*shoulder*(.91*flare+.38*peak(x+.461,.094)+.231*peak(x-.709,.093));
    c+=daylight*.23*peak(a-1.42,.156)*peak(y-height*.629,.154);
    c+=vec3(1.,.452,.094)*peak(x-.816,.078)*peak(y-.406,.27)*(.142+1.04*haze);
    c+=daylight*peak(a-.863,.185)*(.044+.086*peak(y-seal-.567,.315));
    c+=daylight*peak(a+1.126,.238)*peak(y-seal-.512,.37)*.098;
    return c;
  }
  if(y<.221)c=glassBase(c,R);
  if(oilBottle){
    float collar=peak(y-seal+.44,.34);
    float throat=1.-smoothstep(.404,.513,length(local.xz));
    // The top of the studio panel is mirrored around the curved shoulder.
    // The straight part of the neck cuts out the centre of its reflection.
    float panelEdge=panel(R.y-.897,.096,.041)*turn*panel(x,.813,.073);
    float beam=peak(x-.27,.302)*turn;
    c*=1.-.32*turn*peak(abs(x)-.79,.138)-.36*peak(y-limit+.018,.025);
    c*=1.-.44*throat*peak(y-limit+.354,.052);
    c+=vec3(1.,1.,.98)*(.43*beam+.71*panelEdge+.198*collar*peak(a+1.81,.191));
    c+=daylight*peak(a+1.23,.174)*peak(y-limit+.38,.34)*.21;
    c*=1.-throat*peak(y-limit+.028-.177*x*x,.031)*(.194+.248*peak(x+.118,.185));
    return c;
  }
  float gap=seal-y;
  float crown=peak(gap-.109,.076);
  float under=peak(gap-.054,.032);
  float arc=gap-.219+.058*x*x+.045*viewSlope;
  float arcLight=peak(arc-((mince||sliced)?.019:0.),.014)*panel(x+.059,.533,.143);
  float center=peak(x+.128,.391);
  float shade=preserve?(sliced?.37:.56):honey?.084:.143;
  c*=1.-shade*crown*(1.-.4*sides)-.259*under;
  c+=daylight*pitch*(
     sides*(.196*crown+.22*turn+.065*under)
    +(.192+.139*center)*arcLight
    +.151*peak(gap-.058,.009)*panel(x+.12,.579,.31)
    +.146*peak(x+.133,.408)*peak(gap-.189,.139));
  c+=daylight*turn*(.322*peak(a+1.39,.123)+.216*peak(a-1.42,.204));
  c+=daylight*peak(gap-.102,.019)*peak(x+.043,.028)*.261;
  if(mince){
    float dark=smoothstep(.23,.275,mixture.y);
    c*=1.-dark*vec3(.34,.389,.464)*crown;
    c+=vec3(.12,.115,.11)*peak(x+.111,.39)*peak(gap-.151,.107);
    c+=vec3(.112,.101,.008)*under*peak(x+.18,.67)*smoothstep(2.15,3.03,height);
    c+=vec3(.182,.162,.126)*peak(x-.146,.622)*peak(y-.17,.078)*(1.-.63*dark);
  }
  if(honey){
    c=mix(c,vec3(1.,.831,.486),.64*peak(gap-.068,.078)*panel(x,.71,.17));
    c+=vec3(.199,.142,.043)*crown;
  }
  return c;
}
// Above the near meniscus, the eye can see the distant liquid surface
// through air. Only the part above that far rim looks through both dry walls.
vec3 headspace(vec3 N,vec3 below){
  float x=abs(N.x),h=local.y-limit;
  float clearance=seal-local.y;
  float rear=1.84*viewSlope*sqrt(max(.001,1.-x*x));
  float shadow=1.-.52*peak(clearance,.068)-.19*peak(clearance-.127,.031);
  vec3 airTint=vec3(.908,.924,.928)*shadow;
  airTint*=.99-.47*pow(x,3.)-.15*peak(x-.676,.154);
  airTint+=.098*peak(clearance-.064,.016)+.091*peak(x-.86,.044);
  if(amber)airTint*=vec3(.255,.134,.078);
  vec3 bath=honey?vec3(.985,.731,.302):mince?vec3(.392,.284,.079):tint;
  if(amber)bath=vec3(.312,.144,.051)*tint;
  vec3 surface=mix(bath,below,amber?.38:mince?.81:.51);
  surface*=.74+.28*peak(N.x-.22,.76);
  surface+=vec3(.235,.191,.107)*peak(h-.027,.019)*(.54+.46*N.z);
  surface+=.153*peak(h-rear+.009,.009);
  vec3 c=mix(surface,airTint,smoothstep(rear-.015,rear+.014,h));
  c*=1.-.286*peak(h-rear-.003,.011);
  // The short curved lip of liquid climbs the inside of the glass.
  float line=h+.005*noise(local.xz*12.);
  c=mix(below,c,smoothstep(-.012,.013,line));
  c*=1.-.48*peak(line+.007,.011);
  c+=vec3(.435,.397,.302)*peak(line-.008,.0055)*(.57+.43*peak(N.x-.34,.54));
  return c;
}
vec3 bottle(vec3 N,vec3 R,float a,vec3 body,float coverage,float grain){
  float z=clamp01(N.z), y=local.y, t=y/seal;
  float foot=1.-smoothstep(.017,amber?.295:.134,y);
  float side=pow(1.-z,2.);
  float neck=smoothstep(seal-.37,seal-.04,y);
  float upper=peak(R.y-.37,.35);
  float streak=.262*panel(a+1.12,.197,.09)+.33*peak(a+1.344,.047);
  float box=.158*panel(a+1.07,.33,.32)+.29*peak(a-.65,.429);
  float low=peak(y-.075,.047);
  float band=peak(R.y-.71,.13)+.67*peak(R.y+.87,.096);
  float slope=smoothstep(.15,.83,abs(N.y));
  float rim=peak(z-.127,.071);
  float fresnel=.038+.962*pow(1.-z,5.);
  vec3 c;
  if(amber){
    float neckGlow=.63*peak(a+2.32,.224)+.27*peak(a-1.64,.33);
    vec3 empty=vec3(.074,.042,.029)+vec3(.38,.166,.035)*neckGlow;
    c=mix(empty,body,coverage);
    if(y>limit-.03 && y<limit+.35){
      // The dense amber wall almost hides the meniscus.
      c=mix(c,headspace(N,c),.16*(1.-smoothstep(.204,.35,y-limit)));
    }
    c*=1.-.331*neck-.65*foot;
    c*=1.-.61*peak(y-.258+.124*N.x*N.x,.089);
    c=mix(c,vec3(.051,.029,.022),clamp01(.76*side+.73*low));
    c+=vec3(.97,.46,.102)*(.24*peak(a-2.23,.126)+.11*peak(a+2.4,.15))*
      (.36+1.17*peak(t-.095,.082)+.16*neck);
    c+=vec3(.89,.84,.83)*(
      streak*(.49+.32*upper+.74*peak(t-.871,.175)+.32*peak(t-1.04,.164))*(1.-.82*foot)
      +.10*panel(a-1.972,.178,.08)*(.31+upper)
      +.057*peak(a+2.58,.074)+.08*band+.045*rim);
    c+=vec3(1.,.51,.123)*peak(y-.092,.023)*(.11+.51*peak(a-2.,.34));
    c+=.25*peak(y-.038,.013)*peak(a+1.24,.31);
    c+=slope*(.38*box+.48*upper*streak+.12*band);
    c+=.286*panel(a+1.32,.217,.092)*peak(y-seal+.421,.089);
    c+=.084*peak(y-.105,.017)*panel(a+.307,.89,.21);
    c+=.096*peak(y-seal-.126,.019)*(.54+box);
    c+=.114*peak(y-.205,.034)*peak(a-2.1,.52);
    // Narrow white returns sit on top of the amber transmission, most
    // apparent against the dark glass of the neck.
    c+=vec3(.94,.96,1.)*neck*(.145*panel(a-1.28,.21,.17)+.18*peak(a+1.57,.087));
    c+=.226*peak(y-seal+.437,.094)*peak(eye.x-.625,.179);
    c+=.096*peak(y-seal+.431,.094)*peak(eye.x+.558,.227);
    c+=.053*peak(a+.59,.28)*peak(t-.105,.117)+grain*.003;
    c+=vec3(.069,.075,.08)*peak(eye.x-.654,.132)*peak(t-.087,.086);
  }else{
    vec3 empty=vec3(.847,.831,.775);
    vec3 heel=mix(vec3(.735,.73,.695),vec3(.922,.825,.565),honey?.87:.0);
    c=mix(mix(empty,heel,foot),body,coverage);
    if(y>limit-.03)c=headspace(N,c);
    c*=(.96+.04*z-.382*side-.23*neck)*(1.-.14*peak(a-2.13,.37));
    c*=1.-.136*peak(y-.178,.084);
    c=mix(c,heel,.31*foot+.061*side);
    c+=vec3(.922,.942,1.)*(
      box*(.124+.38*peak(t-.69,.319))*(honey?.68:1.)
      +.033*panel(a+1.34,.138,.083)+.052*peak(a-1.86,.19)
      +.16*band+.21*peak(a+2.51,.14)*(.43+.57*upper));
    c+=slope*(.075+.28*box+.149*upper+.071*peak(R.y+.33,.046));
    if(mince){
      c+=.086*panel(a+.968,.228,.207)*(.76+.24*upper)+.048*peak(a-1.6,.09);
      c+=vec3(.081,.086,.092)*peak(a-.775,.265)*peak(t-.674,.375);
      c*=1.-.085*peak(y-limit+.059,.071);
      c=mix(c,body,.59*coverage*smoothstep(limit-.04,limit+.078,y));
      c*=1.-.244*peak(y-seal+.067,.052);
      c+=vec3(.096,.085,.064)*peak(y-.163,.082);
      c+=vec3(.123,.124,.121)*peak(a-.14,.78)*(.12+.84*foot+.66*peak(y-limit,.166));
    }
    if(honey){
      c+=vec3(.118,.092,.032)*smoothstep(limit-.134,limit+.056,y);
      c+=vec3(.195,.197,.16)*peak(y-seal+.157,.023)*peak(a+.213,1.35);
      c+=.095*peak(a-1.947,.054)*(.56+.44*peak(t-.21,.17));
      c+=vec3(.181,.133,.056)*peak(y-.128,.018)*(.66+.34*peak(a+.625,.54));
    }
    c+=foot*(.014+.064*peak(a-.78,.35))+.004*grain;
    c+=.157*rim;
  }
  c+=windowLight(a,R,t)*(amber?.51:honey?.93:.79)*(1.-.52*foot);
  c=mix(c,vec3(.89,.88,.871),fresnel*(.057+.49*rim+.26*upper));
  c*=1.-.51*peak(z-.052,.048)-.38*peak(z-.285,.081);
  return finish(glassSurface(c,N,R,a));
}
void main(){
  if(material<-.5){
    float tilt=sin(angles.y);
    vec2 p=uv*vec2(1.94,.26+1.35*tilt);
    vec2 penumbra=(p-vec2(.215,.15*tilt))/vec2(1.29,.146+1.13*tilt);
    float shade=.151*exp(-2.24*dot(penumbra,penumbra))*(1.-smoothstep(.71,1.,dot(uv,uv)));
    float r=length(p/vec2(.917,length(vec2(.016,.92*tilt))));
    float contact=.525*exp(-16.*max(.0,r-1.));
    vec2 screen=abs(vec2(p.x,p.y-height*.5*cos(angles.y))*scale);
    vec2 fade=1.-smoothstep(vec2(.84),vec2(.994),screen);
    float a=(contact+shade*(1.-contact))*fade.x*fade.y;
    outPixel=vec4(vec3(.152,.109,.068)*a,a);return;
  }
  vec3 N=normalize(n);
  float radius=length(local.xz);
  float edge=pow(1.-clamp01(N.z),2.);
  float grain=random(gl_FragCoord.xy)-.5;
  float rel=local.y/height;
  vec3 c;
  if(material==0.){
    // For solid preserves, draw the back of the liquid volume behind the pieces.
    if(preserve && N.z>0. && (sliced||N.y<.2))discard;
    if(mince)c=sauce(N);
    else if(honey||amber||oilBottle)c=liquid(N);
    else{
      float rim=abs(N.x);
      float meniscus=peak(local.y-limit,.015);
      float base=peak(local.y-.146,.082);
      float transmission=.63+.22*rel+.172*pow(rim,2.)+.085*noise(local.xz*3.);
      c=tint*(transmission+.14*base+.18*meniscus);
      c+=vec3(.14,.11,.055)*peak(N.x-.34,.49)*(.54+rel);
      c*=.93+.14*peak(N.x+.42,.18)-.19*peak(N.x-.75,.12);
      c=mix(c,vec3(.98,.92,.75),.18*meniscus+.09*base);
      c*=1.-.26*peak(local.y-limit+.024,.017);
      c*=1.-.35*smoothstep(.82,.98,rim);
      if(sliced)c*=.648+.145*rim+.304*sliceOil;
      else if(preserve)c*=(.52+.29*rim)*(.44+.56*smoothstep(.12,.35,local.y));
    }
  }else if(material==1.)c=tuber(N);
  else if(material==2.)c=slice(N);
  else if(material==7.)c=ingredient(N);
  else{
    vec3 R=reflect(vec3(0.,0.,-1.),N);
    float a=atan(R.x,R.z);
    float boxA=peak(a+1.16,.31),boxB=peak(a-1.6,.47);
    float strip=peak(a+.84,.044)+.78*peak(a-2.27,.065);
    float soft=peak(a+2.42,.2);
    float lamp=boxA*.71+boxB*.51+strip*.42+soft*.63;
    if(material==3.){
      // A displaced sample through the glass. The heel and shoulder bend the
      // image more strongly than the straight wall.
      vec2 screen=gl_FragCoord.xy/vec2(textureSize(interior,0));
      // Follow the transmitted ray through the wall (glass IOR 1.51).
      // The path length increases when the ray crosses the wall obliquely.
      vec3 ray=refract(vec3(0.,0.,-1.),N,1./1.51);
      vec2 bend=-ray.xy*(.118/max(.6,-dot(ray,N)));
      bend.y*=1.28;
      if(sliced){
        bend.x*=1.24+.18*sliceOil;
        bend.y-=.031*peak(local.y-.138,.115);
        bend.y+=.029*peak(local.y-limit+.032,.031);
      }
      if(mince||honey||amber){
        // Greater displacement through the curved heel and lip.
        float ripple=noise(vec2(uv.x*36.,local.y*6.))-.5;
        bend*=.811;
        bend+=ripple*vec2(.0006,.0012);
        bend.y-=peak(local.y-(amber?.255:.118),amber?.15:.082)*(amber?.12:.033);
        vec2 st=screen-bend*.5*scale;
        // A second view of submerged cuts, seen through the curved glass
        // shoulder. Preserve scale so the grains do not stretch into streaks.
        float shoulder=smoothstep(limit-.116,limit-.018,local.y);
        if(mince && shoulder>0.){
          vec2 offset=vec2(.041*N.x,(.323+mixture.z)*cos(angles.y));
          st=mix(st,screen-offset*.5*scale,shoulder);
        }
        vec4 body=texture(interior,st);
        if(mince||honey){
          // Diffusion through the film of oil between chopped mushrooms and
          // the inner wall. The thicker shoulder softens the image further.
          vec2 off=(mince?.00135+.0038*shoulder:.0015)*scale*(1.+abs(N.y));
          vec4 blur=texture(interior,st+off)+texture(interior,st-off)
            +texture(interior,st+vec2(-off.x,off.y))+texture(interior,st+vec2(off.x,-off.y));
          body=mix(body,.25*blur,.145+(mince?.321*shoulder:0.));
        }
        outPixel=vec4(bottle(N,R,a,body.rgb,smoothstep(.48,.99,body.a),grain),1.);
        return;
      }
      vec4 f=texture(interior,screen-bend*.5*scale);
      vec3 glass=vec3(.803,.824,.783);
      float body=clamp01(f.a*2.-.1);
      vec3 behind=mix(glass,f.rgb,body);
      if(sliced){
        if(f.a>.552 && f.a<.967)behind*=occlusion(screen-bend*.5*scale,f.a);
        behind=immersion(behind,f.a,N);
      }else if(preserve && f.a>.552 && f.a<.967){
        float distance=clamp(eye.z-(f.a-.739)/.17-.068,0.,1.8);
        behind*=occlusion(screen-bend*.5*scale,f.a);
        behind=mix(vec3(.173,.15,.116),behind,exp(-distance*vec3(.52,.63,.79)));
      }
      if(local.y>limit-.015)behind=headspace(N,behind);
      if(preserve&&!sliced){
        // A thick, clear heel and the shoulder catch light through the brine.
        float heel=1.-smoothstep(.136,.253,local.y);
        float collar=smoothstep(limit-.094,limit+.036,local.y);
        behind=mix(behind,vec3(.781,.765,.726),.80*heel);
        behind=mix(behind,vec3(.327,.343,.351),.46*collar);
        behind+=vec3(.28,.29,.315)*peak(local.y-limit+.024,.06)*peak(N.x+.42,.65)*smoothstep(2.12,2.4,limit);
        behind+=vec3(.236,.252,.272)*peak(local.y-seal+.189,.032)*peak(N.x+.3,.56);
      }
      // In a squat glass jar the recessed shoulder is in the shade of
      // the metal cap. Let the cuts remain visible under its return.
      if(wallPacked&&!can){
        float shade=smoothstep(limit-.27,limit+.017,local.y);
        behind*=mix(vec3(1.),vec3(.33,.38,.49),shade);
        float heel=1.-smoothstep(.133,.24,local.y);
        behind=mix(behind,vec3(.72,.683,.603),.83*heel);
      }
      float foot=1.-smoothstep(.025,.168,local.y);
      float ledge=smoothstep(.28,.92,abs(N.y));
      float side=peak(N.z-.22,.21);
      float kiss=.12*peak(R.y-.46,.14)+.108*peak(R.y+.76,.16);
      float spec=.066*boxA+.061*boxB+.084*strip+.19*soft;
      float v=.56+.44*peak(rel-.8,.46);
      float falloff=smoothstep(.06,.32,local.y);
      vec3 glassColor=behind*(.79+.213*falloff-.49*side);
      glassColor*=1.-.31*smoothstep(seal-.19,seal,local.y);
      glassColor=mix(glassColor,glass,.22*edge+.25*ledge+.27*foot);
      float lens=.215*peak(N.z-.15,.058)+.221*edge;
      if(oilBottle){
        vec3 heel=mix(vec3(.421,.563,.387),vec3(.761,.876,.709),peak(N.x-.28,.628));
        float base=1.-smoothstep(.179,.341,local.y);
        glassColor=mix(glassColor,heel,.924*base);
        glassColor+=vec3(.189,.229,.077)*peak(local.y-.069,.057)*panel(N.x,.566,.22);
        glassColor+=vec3(.163,.237,.129)*peak(local.y-.108,.019)*peak(N.x+.523,.192);
        glassColor+=vec3(.094,.144,.127)*peak(local.y-.119,.038)*panel(N.x,.78,.29);
        glassColor*=1.-.17*peak(local.y-.216,.042)-.16*peak(abs(N.x)-.761,.055);
        glassColor+=vec3(.97,.978,.842)*peak(a-.54,.553)*peak(local.y-limit+.037,.108)*.196;
        glassColor*=1.-.36*peak(local.y-.134,.024)-.136*peak(local.y-.027,.013);
        glassColor+=vec3(.15,.16,.085)*ledge*panel(a+.18,.84,.42);
        glassColor+=vec3(.128,.155,.066)*ledge*peak(eye.x+.087,.524)*smoothstep(.72,.765,rel);
        glassColor*=1.-.236*peak(abs(N.x)-.719,.112)*smoothstep(limit-.42,limit-.14,local.y);
      }
      if(preserve&&!can){
        float neck=smoothstep(seal-.269,seal-.127,local.y);
        glassColor*=1.-.415*neck*panel(a,.986,.761);
        glassColor+=.135*neck*peak(a+1.78,.349);
      }
      c=glassColor+(.29*lamp+kiss)*ledge+spec*v+kiss+lens;
      c+=windowLight(a,R,local.y/seal)*(1.-.59*foot);
      c*=1.-.39*peak(N.z-.073,.047);
      if(!can)c=glassSurface(c,N,R,a);
      c=finish(c+.004*grain);
    }else if(material==4.||material==8.||material==9.){
      vec3 paper;
      if(material==4.){
        paper=texture(artwork,uv,-.18).rgb;
        paper+=.18*clamp(paper-texture(artwork,uv,1.08).rgb,vec3(-.12),vec3(.12));
      }else{
        // Only the unprinted paper and its horizontal foil rules continue
        // past the proof. Keep the two paper colours independent. Limit the
        // footprint to the blank edge so a mip never imports adjacent type.
        // CLAMP_TO_EDGE at level one reads just the outer two columns.
        float x=material==8.?0.:1.;
        float y=min(uv.y,1.-uv.y)<.12?uv.y:.5;
        paper=textureLod(artwork,vec2(x,y),1.).rgb;
      }
      float foil=smoothstep(.12,.37,paper.r-paper.b)*smoothstep(.41,.90,paper.r);
      // Paper scatters across the cylinder. Only warm metallic inks pick
      // up a narrow reflection as the printed artwork turns past the key.
      float diffuse=.703+.046*key(N)+.252*N.z-.095*edge;
      float softPrint=(amber?.018:.053)*peak(a+.31,1.14);
      float lip=min(uv.y,1.-uv.y);
      c=paper*diffuse+softPrint*(1.-.58*paper);
      c+=foil*vec3(1.,.844,.535)*(.076*boxA+.043*boxB+.061*strip+.025*peak(a+.256,.4));
      c*=1.-.052*peak(lip,.005);
      c=finish(c);
    }else if(material==5.){
      bool ribbed=amber||oilBottle;
      float grip=ribbed?smoothstep(.53,.57,1.-uv.y):0.;
      float knurl=cos(uv.x*6.283185*(amber?86.:96.));
      grip*=smoothstep(.017,.046,uv.y);
      // Filter the fine flutes on smaller caps before they alias.
      knurl*=1.-smoothstep(.29,.64,(amber?86.:96.)*fwidth(uv.x));
      float top=max(0.,N.y);
      if(ribbed && metal.r<.25){
        if(amber)grip=smoothstep(.22,.27,1.-uv.y)*smoothstep(.017,.046,uv.y);
        c=metal*(.77+.22*key(N)+.23*N.z);
        c+=(.104*lamp+.139*peak(a+1.26,.092)+.11*peak(a-1.42,.156))*(1.-.54*grip);
        c+=.134*peak(R.y-.46,.217)+.048*top;
        if(amber)c*=1.-.31*peak(uv.y-.791,.037);
        else c+=.053*peak(uv.y-.25,.031)+.036*peak(uv.y-.31,.056);
      }else if(can){
        // The translucent overcap picks up warm light from the foil below
        // its lip. The thicker lower return shows a cooler, softer shadow.
        c=metal*(.751+.173*N.z+.061*key(N)+.162*top+.072*boxA);
        c*=1.-.245*smoothstep(.766,.98,uv.y);
        c+=vec3(.103,.087,.032)*peak(uv.y-.463,.157)*panel(eye.x,.8,.231);
        c+=vec3(.023,.042,.105)*peak(uv.y-.702,.149)+.095*peak(N.y-.64,.251);
        c+=.069*peak(eye.x+.35,.465)*peak(uv.y-.185,.242);
      }else{
        // The broad satin panel on the lid reflects a soft gradient. Only
        // the rolled shoulder and lower return carry sharp reflections.
        float satin=.641+.136*peak(a-.14,1.52)+.049*peak(a+2.26,.56);
        satin+=.047*key(N)+.03*R.y+.038*N.z-.038*peak(a-1.665,.65);
        float turn=peak(uv.y-.091,.032);
        float roll=turn*(.117+.712*peak(eye.x+.071,.596));
        float returnLight=peak(uv.y-.911,.036)*(.068+.087*peak(a+.43,.99));
        c=metal*(satin+.046*peak(uv.y-.32,.38)-.078*peak(uv.y-.19,.063));
        c+=vec3(.041,.045,.059)*peak(a+.35,.712)+.026*peak(a-1.453,.32);
        c+=vec3(.067,.07,.092)*peak(abs(a)-2.34,.546);
        c+=vec3(1.,.986,.917)*(roll+returnLight);
        c+=.116*top+.041*peak(N.y-.78,.185);
        c*=1.-.132*smoothstep(.898,1.,uv.y);
        if(oilBottle){
          c+=.137*peak(a+.42,.836)+.014*boxB;
          c*=1.-.142*peak(uv.y-.398,.046)-.117*peak(uv.y-.276,.032);
        }
      }
      c+=grip*knurl*(amber?.082:.045)+.003*grain;
      if(ribbed && uv.y<.03)c+=.045*(peak(radius-.34,.019)-peak(radius-.324,.009));
      c=finish(c);
    }else{
      // Centre the actual ink on a foil disc, with room for the ends of the rules.
      // Neither the matte paper nor its reflection samples the side label.
      vec2 p=mat2(cos(front),-sin(front),sin(front),cos(front))*local.xz;
      vec2 dims=vec2(textureSize(lidInk,0));
      vec2 st=p*vec2(1.,dims.x/dims.y)/(.436*1.84);
      float ink=texture(lidInk,st+.5,-.22).a;
      ink*=1.-smoothstep(.497,.501,max(abs(st.x),abs(st.y)));
      float aa=clamp(.58*fwidth(radius),.00065,.014);
      float disc=1.-smoothstep(.436-aa,.436+aa,radius);
      float ring=smoothstep(.776-aa,.776+aa,radius)-smoothstep(.785-aa,.785+aa,radius);
      float shine=peak(eye.x+.17+.085*eye.y,.235)+.83*peak(eye.x-.425,.176);
      vec3 gold=vec3(.805,.578,.236)+vec3(.151,.169,.207)*shine;
      vec3 printColor=mix(gold,vec3(.125,.078,.045),ink);
      vec3 paper=mix(vec3(.118,.107,.099),vec3(.741,.568,.335),ring);
      c=mix(paper,printColor,disc)+.027*(1.-N.z);
    }
  }
  outPixel=vec4(c,(material==1.||material==2.) ? .739+.17*clamp(eye.z,-1.,1.24) : 1.);
}`;

const tau=Math.PI*2;
// A vertical drop stops at the highest contact between the actual two
// triangulated skins. In plan view the gap is linear on the overlap, so
// extrema occur at a projected vertex or where two edges cross.
function dropSurface(size=28,base=.111){
  const bins=Array.from({length:size*size},()=>[]);
  const heights=new Float64Array(size*size).fill(base);
  const cell=x=>Math.floor((x+1)*size*.5);
  function point(p,face,sign){
    const [a,b,c]=face;
    const dx=p.x-a.x,dz=p.z-a.z,ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z;
    const det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-14)return;
    const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det;
    if(u>=0&&v>=0&&u+v<=1)rise=Math.max(rise,sign*(p.y-a.y-u*(b.y-a.y)-v*(c.y-a.y)));
  }
  function edge(a,b,c,d){
    const ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z,dx=c.x-a.x,dz=c.z-a.z;
    const det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-14)return;
    const u=(dx*vz-dz*vx)/det,v=(dx*uz-dz*ux)/det;
    if(u>=0&&u<=1&&v>=0&&v<=1)rise=Math.max(rise,a.y+u*(b.y-a.y)-c.y-v*(d.y-c.y));
  }
  let rise;
  function scan(points,faces,add,minimum=-Infinity){
    rise=minimum;
    for(let i=0;i<faces.length;i+=3){
      const f=[points[faces[i]],points[faces[i+1]],points[faces[i+2]]];
      const [a,b,c]=f;
      // Opposite faces of this closed mesh cannot be a first contact.
      const underside=(b.z-a.z)*(c.x-a.x)>(b.x-a.x)*(c.z-a.z);
      if(!add&&!underside)continue;
      const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x);
      const z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z);
      const low=Math.min(a.y,b.y,c.y),high=Math.max(a.y,b.y,c.y);
      const box=add&&!underside?{f,x0,x1,z0,z1,high,seen:null}:null;
      for(let z=cell(z0);z<=cell(z1);z++)for(let x=cell(x0);x<=cell(x1);x++){
        const key=z*size+x,bin=bins[key];
        if(add){
          if(box)bin.push(box);
          heights[key]=Math.max(heights[key],high);
        }else if(heights[key]>low+rise){
          for(let k=bin.length-1;k>=0;k--){
            const g=bin[k];
            if(g.high<=low+rise||g.seen===f||g.x1<x0||g.x0>x1||g.z1<z0||g.z0>z1)continue;
            g.seen=f;
            for(let j=0;j<3;j++){
              point(g.f[j],f,1);
              point(f[j],g.f,-1);
              for(let m=0;m<3;m++)edge(g.f[j],g.f[(j+1)%3],f[m],f[(m+1)%3]);
            }
          }
        }
      }
    }
    return rise;
  }
  // A soft shaving follows broad ridges in the previous layer. A compact
  // radial kernel also gives the slope for both faces, without grid seams.
  function support(x,z){
    const width=2.8,width2=width*width;
    const u=(x+1)*size*.5-.5,v=(z+1)*size*.5-.5;
    let h=0,weight=0,sx=0,sz=0,wx=0,wz=0;
    for(let j=Math.max(0,Math.ceil(v-width));j<=Math.min(size-1,v+width);j++){
      for(let i=Math.max(0,Math.ceil(u-width));i<=Math.min(size-1,u+width);i++){
        const dx=i-u,dz=j-v,a=1-(dx*dx+dz*dz)/width2;
        if(a<=0||heights[j*size+i]<=base)continue;
        const y=heights[j*size+i],w=a*a*a,d=3*size*a*a/width2;
        h+=w*y;weight+=w;sx+=d*dx*y;sz+=d*dz*y;wx+=d*dx;wz+=d*dz;
      }
    }
    if(weight<.1)return {h:base,x:0,z:0};
    h/=weight;
    return {h,x:(sx-wx*h)/weight,z:(sz-wz*h)/weight};
  }
  return {scan,support,at:(x,z)=>heights[cell(z)*size+cell(x)]};
}

// A printed pixel has the same physical size along the arc and up the wall.
// Fit the full trimmed sheet between the shoulder and heel. The blank
// margins have separate geometry and never change the print's UVs.
const paperRadius=1.003;
function labelLayout(o,label){
  const bleed=o.bleed||0;
  // The cut paths and trim coordinates refer to the measured proof. A
  // proportional WordPress image variant can have a different pixel width.
  const sourceWidth=label.naturalWidth||label.width;
  const sourceHeight=label.naturalHeight||label.height;
  const proofWidth=o.proofWidth||sourceWidth;
  const width=proofWidth-2*bleed;
  const height=Math.round(sourceHeight*proofWidth/sourceWidth)-2*bleed;
  if(width<=0||height<=0)throw Error('Invalid label dimensions');
  const scale=Math.min(tau*paperRadius/width,2*o.ratio*(o.top-o.bottom)/height);
  const mid=o.ratio*(o.top+o.bottom),half=.5*height*scale;
  const arc=scale/paperRadius;
  return {width,height,bleed,arc,scale,centre:(o.front-bleed)*arc,bottom:mid-half,top:mid+half};
}

// Exclude registration marks before building mip levels. Otherwise filtering
// near the trim edge pulls magenta lines into the print as it turns away.
function labelTexture(gl,label,{width,height,bleed}){
  if(!bleed&&(label.naturalWidth||label.width)===width)return texture(gl,label);
  const sheet=document.createElement('canvas');
  sheet.width=width;sheet.height=height;
  sheet.getContext('2d').drawImage(label,-bleed,-bleed,width+2*bleed,height+2*bleed);
  return texture(gl,sheet);
}

// Sample the measured perimeter from its centre. Rays give corresponding
// points on all rings of the cut, including indents in the dark skin.
function cutOutline([cx,cy,...rim],steps){
  return Array.from({length:steps},(_,j)=>{
    const a=tau*j/steps,u=Math.cos(a),v=Math.sin(a);
    let distance=0;
    for(let i=0;i<rim.length;i+=2){
      const x=rim[i]-cx,y=cy-rim[i+1];
      const dx=rim[(i+2)%rim.length]-rim[i],dy=rim[i+1]-rim[(i+3)%rim.length];
      const det=u*dy-v*dx;
      if(Math.abs(det)<1e-8)continue;
      const t=(v*x-u*y)/det;
      if(t>=0&&t<=1)distance=Math.max(distance,(x*dy-y*dx)/det);
    }
    return [u*distance,v*distance];
  });
}

// Settle the outside cuts against the cylindrical wall, then inwards onto
// one another. The contact solver works in the unrolled (angle, height)
// plane with inward depth in place of gravity. Mirror seam contacts only.
function packWall(o,vertices,indices,rand,level,proof,rows,steps,faces){
  const {arc,height,bleed,scale:labelRise}=proof;
  const bed=dropSurface(56,0),bottom=.166,top=level-.054;
  const rise=(top-bottom)/height;
  const outlines=o.wallFaces.map(p=>cutOutline(p,steps));
  // Fit a full turn plus seam overlap into the solver's [-1,1] grid.
  const toX=a=>(a-Math.PI)/4,toZ=h=>(h-bottom)/(top-bottom)*1.8-.9;
  const wall=.93,core=.632;
  let count=0,misses=0;
  while(count<o.count*5.25&&misses<16){
    const anchor=o.wallFaces[count];
    const contour=anchor?outlines[count]:outlines[Math.floor(rand()*outlines.length)];
    const rot=anchor?0:tau*rand(),c=Math.cos(rot),s=Math.sin(rot);
    // The print may show mostly small fragments. Size the unobserved
    // shavings separately without stretching the measured silhouettes.
    const scale=anchor?1:(.73+.65*rand())*(o.looseScale||1),skew=anchor?1:.73+.57*rand();
    const phase=tau*rand(),tilt=anchor ? .114:.36;
    const tx=tilt*(rand()-.5),tz=tilt*(rand()-.5),bend=.39*(rand()-.5);
    const half=.005+.004*rand();
    let angle=anchor?(anchor[0]-bleed)*arc:0,centre,low=0,high=0,span=0;
    const edge=contour.map(([u,v])=>{
      const k=anchor?1:scale*(.95+.10*rand());
      const x=anchor?u*arc:k*(c*u-s*v*skew)*arc;
      const z=anchor?v*labelRise:k*(s*u+c*v*skew)*rise;
      low=Math.min(low,z);high=Math.max(high,z);span=Math.max(span,Math.abs(x));
      return {x,z};
    });
    if(span>.42||high-low>top-bottom){misses++;continue;}
    if(anchor){
      const y=proof.top-(anchor[1]-bleed)*labelRise;
      centre=Math.max(bottom-low,Math.min(top-high,y));
    }else{
      // Fill shallow gaps first without arranging the pieces into rows.
      let best=Infinity;
      for(let trial=0;trial<18;trial++){
        // Let loose pieces reach the narrow spaces at the heel and
        // shoulder, where a uniform choice of centres leaves open bands.
        const a=tau*rand(),t=rand();
        const nearEnd=o.shape==='jar'&&trial<2;
        const h=bottom-low+(top-bottom+low-high)*(nearEnd ? .93*trial+.07*t : t);
        let score=bed.at(toX(a),toZ(h))*3;
        for(let j=0;j<steps;j+=3)score+=bed.at(toX((a+edge[j].x+tau)%tau),toZ(h+edge[j].z));
        score+=rand()*.22;
        if(score<best){best=score;angle=a;centre=h;}
      }
    }
    const mesh=[];
    let near=Infinity,far=-Infinity;
    for(const [r,side] of rows)for(let j=0;j<(r?steps:1);j++){
      const x=edge[j].x*r,z=edge[j].z*r,t=phase+13*x+8*z;
      const depth=tx*x+tz*z+bend*(x*x-z*z)+.011*Math.sin(t)+side*half;
      const dx=tx+2*bend*x+.143*Math.cos(t),dz=tz-2*bend*z+.088*Math.cos(t);
      const bevel=r===1?2/Math.max(.001,Math.hypot(x,z)):0;
      near=Math.min(near,depth);far=Math.max(far,depth);
      mesh.push({x:toX(angle+x),y:depth,z:toZ(centre+z),angle:angle+x,h:centre+z,
        nx:bevel*x-dx*side,ny:side,nz:bevel*z-dz*side,
        u:4*count+r*Math.cos(tau*j/steps),v:r*Math.sin(tau*j/steps)});
    }
    const shift=angle<span?tau/4:angle+span>tau?-tau/4:0;
    const copy=shift?mesh.map(p=>({x:p.x+shift,y:p.y,z:p.z})):null;
    let lift=bed.scan(mesh,faces,false,-near);
    if(copy)lift=bed.scan(copy,faces,false,lift);
    lift+=.001;
    if(lift+far>wall-core){misses++;continue;}
    const start=vertices.length/9;
    for(const p of mesh){
      p.y+=lift;
      const radius=wall-p.y,sa=Math.sin(p.angle),ca=Math.cos(p.angle);
      vertices.push(radius*sa,p.h,radius*ca,ca*p.nx/radius-sa*p.ny,p.nz,
        -sa*p.nx/radius-ca*p.ny,p.u,p.v,2);
    }
    for(const i of faces)indices.push(start+i);
    // A wide triangle cuts inside its arc when rolled back onto the wall.
    // Include that sagitta in the support for the next piece, especially
    // along the long edges of a notch, without thickening the visible mesh.
    let chord=0;
    for(let i=0;i<faces.length;i+=3){
      const a=mesh[faces[i]].angle,b=mesh[faces[i+1]].angle,c=mesh[faces[i+2]].angle;
      chord=Math.max(chord,Math.max(a,b,c)-Math.min(a,b,c));
    }
    const pad=Math.max(.002,wall*(1-Math.cos(chord/2)));
    for(const p of mesh)p.y+=pad;
    bed.scan(mesh,faces,true);
    if(copy){
      for(const p of copy)p.y+=lift+pad;
      bed.scan(copy,faces,true);
    }
    count++;misses=0;
  }
  return {count,core};
}

function packSlices(o,vertices,indices,rand,level,shoulder,proof){
  const bed=dropSurface(), steps=26;
  const rows=[[0,-1],[.39,-1],[.73,-1],[.95,-1],[1,-.62],[1,.62],[.95,1],[.73,1],[.39,1],[0,1]];
  const faces=[],last=1+steps*(rows.length-2);
  for(let j=0;j<steps;j++){
    const next=(j+1)%steps;
    faces.push(0,1+next,1+j,last-steps+j,last-steps+next,last);
    for(let row=1;row+steps<last;row+=steps){
      const a=row+j,b=row+next;
      // Rings on the top run inward. Mirror the diagonal too, so both
      // faces follow the same fold even at the thinnest part of a curl.
      if(row>last/2)faces.push(a,b,a+steps,b,b+steps,a+steps);
      else faces.push(a,b,b+steps,a,b+steps,a+steps);
    }
  }
  const outer=o.wallFaces?.length
    ? packWall(o,vertices,indices,rand,level,proof,rows,steps,faces) : null;
  const mean=Math.sqrt(3.08*(level-.17)/o.count);
  const ceiling=level-.122;
  const wall=outer?outer.core-.008:.931-.91*Math.max(0,ceiling-shoulder);
  // Measure against the same facets as the inner wall. Treating the
  // curved heel as a perfect circle can put an edge through its steep part.
  const step=tau/144,apothem=Math.cos(step*.5);
  const floor=r=>.11132+.0375*Math.max(0,r-.78)+(18/56-.0375)*Math.max(0,r-.86)
    +(2.5-18/56)*Math.max(0,r-.916);
  let count=0,misses=0;
  while(count<o.count*7&&misses<16){
    const chip=rand()<.18||misses>4;
    const radius=mean*(.72+.405*rand())*(chip ? .61:1),skew=.572+.369*rand();
    const rot=tau*rand(),cr=Math.cos(rot),sr=Math.sin(rot);
    const tilt=(count<8 ? .01+.145*rand() : .04+.388*rand()**1.45)*(rand()<.53?1:-1);
    const ct=Math.cos(tilt),st=Math.sin(tilt);
    const phase=tau*rand(),notch=tau*rand(),dent=.077+.236*rand();
    const twist=.64*(rand()-.5), arch=.28*(rand()-.5),curl=.308*(rand()-.5);
    const half=.0035+.0024*rand(),mesh=[];
    const edge=Array.from({length:steps},(_,j)=>{
      const a=tau*j/steps;
      return 1+.106*Math.sin(3*a+phase)+.055*Math.sin(4*a+2*phase)
        +.038*Math.sin(7*a+notch)+.065*(rand()-.5)-dent*Math.exp(13*(Math.cos(a-notch)-1));
    });
    let high=-Infinity,limit=wall;
    for(const [r,side] of rows)for(let j=0;j<(r?steps:1);j++){
      const a=tau*j/steps,u=Math.cos(a)*r,v=Math.sin(a)*r;
      const X=u*edge[j]*radius,Y=v*edge[j]*radius*skew;
      const x=X*cr-Y*sr,l=X*sr+Y*cr;
      // A saddle with a loose curl at the edge and a softer crosswise fold.
      const t=(4*x+2*l)/radius+phase,wave=.056*Math.cos(t);
      const bend=(twist*x*l+arch*(l*l-x*x))/radius+curl*l*l*l/(radius*radius);
      const mid=l*st+bend+.056*radius*Math.sin(t),y=mid+side*half/ct,z=l*ct;
      const dx=(twist*l-2*arch*x)/radius+4*wave;
      const dl=(twist*x+2*arch*l+3*curl*l*l/radius)/radius+2*wave;
      const b=r===1?1.9/radius:0;
      const nx=-dx*side+b*x,ny=side,nz=-(st+dl)*side/ct+b*z;
      mesh.push({x,y,z,mid,nx,ny,nz,u:u+4*(count+(outer?.count||0)),v});
      limit=Math.min(limit,Math.sqrt(Math.max(0,wall*wall-x*x))-z);
    }
    // Probe several positions on the existing pile, favouring low pockets.
    // The coarse heights are only for placement. Contact is solved on the mesh.
    const preferWall=.128;
    let best=Infinity,azimuth=0,depth=0;
    for(let trial=0;trial<24;trial++){
      const a=rand()*tau,c=Math.cos(a),s=Math.sin(a);
      const d=limit*(trial<10 ? .987+.013*rand() : Math.sqrt(rand()));
      let h=-Infinity;
      for(let j=0;j<mesh.length/2;j+=5){
        const p=mesh[j];
        h=Math.max(h,bed.at(p.x*c+(p.z+d)*s,(p.z+d)*c-p.x*s)-p.y);
      }
      h+=.024*rand()-preferWall*d;
      if(h<best){best=h;azimuth=a;depth=d;}
    }
    const s=Math.sin(azimuth),c=Math.cos(azimuth);
    const rest=best+preferWall*depth,flex=.52,span=.57*radius;
    let lift=-Infinity;
    for(let i=0;i<mesh.length;i++){
      const p=mesh[i],{x,z,nx,nz}=p;
      p.x=x*c+(z+depth)*s;p.z=(z+depth)*c-x*s;
      p.nx=nx*c+nz*s;p.nz=nz*c-nx*s;
      if(count>=8){
        // Opposite rings share the same displacement so folds cannot
        // collapse the two faces together. Limit flex across deep gaps.
        if(p.ny<0)p.support=bed.support(p.x,p.z);
        else {
          const ring=Math.floor((i-1)/steps),j=(i-1)%steps;
          p.support=mesh[i===last?0:last-(ring+1)*steps+j].support;
        }
        const surface=p.support;
        const sag=Math.tanh((surface.h-p.mid-rest)/span),blend=flex*(1-sag*sag);
        p.y+=flex*span*sag;
        p.nx-=blend*(p.nx+p.ny*surface.x);
        p.nz-=blend*(p.nz+p.ny*surface.z);
      }
      high=Math.max(high,p.y);
      const angle=Math.atan2(p.x,p.z)/step;
      const r=Math.hypot(p.x,p.z)*Math.cos((angle-Math.floor(angle)-.5)*step)/apothem;
      lift=Math.max(lift,floor(r)-p.y);
    }
    lift=bed.scan(mesh,faces,false,lift-.00032)+.00032;
    if(high+lift>ceiling){misses++;continue;}
    const start=vertices.length/9;
    for(const p of mesh){
      p.y+=lift;
      vertices.push(p.x,p.y,p.z,p.nx,p.ny,p.nz,p.u,p.v,2);
    }
    for(const index of faces)indices.push(start+index);
    bed.scan(mesh,faces,true);
    count++;misses=0;
  }
}
// Place the measured silhouettes in the same frame as the pack photo.
// The horizontal positions are supplied by the view, while each vertical
// position follows from the actual skin of the pieces underneath it.
function packTubers(o,vertices,indices,proof){
  const steps=48,rings=28,bed=dropSurface(40),faces=[];
  const front=proof.centre,s=Math.sin(front),c=Math.cos(front);
  const at=(i,j)=>i===0?0:i===rings?1+(rings-1)*steps:1+(i-1)*steps+j%steps;
  for(let i=1;i<=rings;i++)for(let j=0;j<steps;j++){
    const a=at(i-1,j),b=at(i-1,j+1),d=at(i,j),e=at(i,j+1);
    // The drop solver works with the inward winding of a closed skin.
    if(i>1)faces.push(a,e,b);
    if(i<rings)faces.push(a,d,e);
  }
  o.tubers.forEach(([x0,z0,rx,ry,rz,yaw,roll],index)=>{
    const phase=2.4*index+(o.seed||0);
    const ca=Math.cos(yaw),sa=Math.sin(yaw),ct=Math.cos(roll),st=Math.sin(roll);
    const mesh=[];
    let lift=-Infinity;
    for(let i=0;i<=rings;i++)for(let j=0;j<(i===0||i===rings?1:steps);j++){
      const a=Math.PI*(i/rings-.5),b=tau*j/steps;
      const x=Math.cos(a)*Math.sin(b),y=Math.sin(a),z=Math.cos(a)*Math.cos(b);
      // An uneven shoulder, a shallow dimple and smaller lobes. Displace
      // the surface before rotating it so the contact mesh follows them.
      const lobe=.115*Math.sin(4*x-2*y+phase)*Math.cos(3*z+2*y)
        +.082*Math.cos(5*y+4*z-phase)*Math.sin(4*x+z+phase)
        +.033*Math.cos(11*x+7*y+phase)*Math.cos(9*z-3*y)
        +.016*Math.sin(18*x+22*z+phase)*Math.cos(21*y-19*z)
        -.161*Math.exp(12*(x*Math.cos(phase)*.8+y*.6+z*Math.sin(phase)*.8-1));
      const r=1+lobe;
      const u=rx*r*(x+.082*y*z),v=ry*r*(y+.057*x*x),w=rz*r*z;
      const along=u*ct-v*st;
      const X=x0+along*ca+w*sa,Y=u*st+v*ct,Z=z0+w*ca-along*sa;
      const radius=Math.hypot(X,Z)/Math.cos(Math.PI/144);
      const base=.111+.0375*Math.max(0,radius-.78)+(18/56-.0375)*Math.max(0,radius-.86)
        +(2.5-18/56)*Math.max(0,radius-.916);
      lift=Math.max(lift,base-Y);
      mesh.push({x:X*c+Z*s,y:Y,z:Z*c-X*s,nx:0,ny:0,nz:0});
    }
    lift=bed.scan(mesh,faces,false,lift)+.00045;
    const start=vertices.length/9;
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+2],d=faces[i+1];
      indices.push(start+a,start+b,start+d);
      const p=mesh[a],q=mesh[b],t=mesh[d];
      const ax=q.x-p.x,ay=q.y-p.y,az=q.z-p.z,bx=t.x-p.x,by=t.y-p.y,bz=t.z-p.z;
      for(const v of [p,q,t]){
        v.nx+=ay*bz-az*by;v.ny+=az*bx-ax*bz;v.nz+=ax*by-ay*bx;
      }
    }
    for(const p of mesh){
      p.y+=lift;
      const n=Math.hypot(p.nx,p.ny,p.nz);
      vertices.push(p.x,p.y,p.z,p.nx/n,p.ny/n,p.nz/n,index+2,phase,1);
    }
    bed.scan(mesh,faces,true);
  });
}

function packGeometry(o,proof) {
  const H=o.ratio*2, lip=H*o.cap, level=H*o.fill;
  const vertices=[], indices=[];
  const point=(x,y,z,nx,ny,nz,u,v,kind)=>vertices.push(x,y,z,nx,ny,nz,u,v,kind);
  function face(i,stride){
    indices.push(i-stride-1,i-stride,i,i-stride-1,i,i-1);
  }
  function lathe(profile,kind,steps=144,sweep=tau,start=0){
    const lower=profile[0][1], span=profile.at(-1)[1]-lower;
    profile.forEach(([r,y],row)=>{
      const [x0,y0]=profile[Math.max(0,row-1)],[x1,y1]=profile[Math.min(row+1,profile.length-1)];
      const size=Math.hypot(y1-y0,x1-x0), nx=(y1-y0)/size, ny=(x0-x1)/size;
      for(let j=0;j<=steps;j++){
        const s=j/steps,a=start+sweep*s,x=Math.sin(a),z=Math.cos(a);
        point(x*r,y,z*r,x*nx,ny,z*nx,s,span?1-(y-lower)/span:0,kind);
        if(row&&j)face(vertices.length/9-1,steps+1);
      }
    });
  }
  const jar=o.shape==='jar', oil=o.shape==='oil', syrup=o.shape==='syrup', can=o.shape==='can';
  const narrow=oil||syrup;
  const neck=oil?(o.paleCap ? .387:.538):syrup ? .703:can ? .994:.86;
  const shoulder=narrow?H*(syrup ? .629:(o.paleCap ? .713:.699)):can?lip:lip-.184;
  const slope=.126;
  function wall(a){
    const p=[[1-a,shoulder]];
    if(syrup){
      for(const [r,h] of [[.996,.065],[.981,.116],[.957,.157],[.927,.187],[.874,.212],
        [.773,.235],[.73,.26],[.71,.292],[neck,.331]])p.push([r-a,shoulder+h]);
      p.push([neck-a,lip+.028]);
      return p;
    }
    if(oil){
      for(const [r,h] of [[.995,.076],[.979,.151],[.946,.216],[.895,.257],[.809,.295],
        [neck+.147,.371],[neck+.068,.406],[neck+.024,.451],[neck+.004,.499],[neck,.533]]){
        p.push([r-a,shoulder+h]);
      }
      p.push([neck-a,lip+.028]);
      return p;
    }
    if(!can)p.push([.997-a,shoulder+slope*.22],[.987-a,shoulder+slope*.4],
      [.968-a,shoulder+slope*.56],[.934-a,shoulder+slope*.68],[neck+.032-a,shoulder+slope*.762],
      [neck+.011-a,shoulder+slope*.85],[neck+.002-a,shoulder+slope*.955],
      [neck-a,shoulder+slope*1.08],[neck-a,lip+.028]);
    return p;
  }
  const inside=wall(.064);
  const stop=inside.findIndex(([,y])=>y>=level);
  const [r1,y1]=inside[Math.max(0,stop-1)], [r2,y2]=inside[stop];
  const R=stop===0?r1:r1+(r2-r1)*(level-y1)/(y2-y1);
  const optical=['honey','syrup','sauce'].includes(o.contents);
  const base=syrup?.272:.111;
  const bottom=optical
    ? [[0,base+.023],[.66,base],[.817,base],[.89,base+.021],[.927,base+.064],[.936,base+.103],[.936,base+.14]]
    : [[0,.111],[.78,.111],[.86,.114],[.916,.132],[.936,.182]];
  const surface=optical
    ? [[R,level-.019],[R-.003,level],[R-.012,level-.002],[R-.027,level-.009],
       [R-.058,level-.012],[R-.124,level-.015],[0,level-.015]]
    : [[R,level-.013],[R-.005,level],[R-.058,level-.012],[0,level-.017]];
  if(o.contents==='sauce'){
    bottom[bottom.length-2][0]=.922;
    bottom[bottom.length-1][0]=.922;
    bottom.push([.922,level-o.oil-.021],[.936,level-o.oil]);
  }
  lathe([...bottom,...inside.slice(0,stop).filter(([,y])=>!optical||y<level-.02),...surface],0);

  // Local coordinates for each piece keep the skin and veins fixed while turning.
  let seed=147777;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function whole(cx,cy,cz,rx,ry,rz,rot,tilt,support) {
    const start=vertices.length;
    let bottom=Infinity,top=-Infinity;
    const sx=Math.sin(rot),cxr=Math.cos(rot),st=Math.sin(tilt),ct=Math.cos(tilt);
    const phase=rand()*tau,steps=48,rings=26;
    for(let i=0;i<=rings;i++)for(let j=0;j<=steps;j++){
      const v=i/rings, u=j/steps, a=(v-.5)*Math.PI;
      const x=Math.cos(a)*Math.sin(u*tau), y=Math.sin(a), z=Math.cos(a)*Math.cos(u*tau);
      const wobble=1+.088*Math.sin(5*x+3*z+phase)*Math.cos(y*4.2)+
        .065*Math.sin(3*y+6*z-2*x)*Math.cos(4*x-phase)+.026*Math.cos(13*z+8*y+5*x+phase);
      const lx=rx*x*wobble, ly=ry*(y*wobble);
      const lz=rz*z*wobble;
      const skew=ly*ct-lz*st, forward=ly*st+lz*ct;
      bottom=Math.min(bottom,cy+skew);
      top=Math.max(top,cy+skew);
      const normalY=y*ct-z*st, normalZ=y*st+z*ct;
      point(cx+lx*cxr+forward*sx,cy+skew,cz+forward*cxr-lx*sx,
          x*cxr+normalZ*sx,normalY,normalZ*cxr-x*sx,u,v,1);
      if(i&&j)face(vertices.length/9-1,steps+1);
    }
    // Let the first layer rest on the inside of the glass heel. The others
    // nest into the gaps between supports from the preceding layer.
    const floor=Math.max(.116,support);
    const fit=Math.min(1,(level-.041-floor)/(top-bottom));
    for(let i=start;i<vertices.length;i+=9){
      vertices[i+1]=floor+(vertices[i+1]-bottom)*fit;
      vertices[i+4]/=fit;
      const r=Math.hypot(vertices[i],vertices[i+2]);
      const wall=.931-1.6*Math.max(0,.17-vertices[i+1]);
      if(r>wall){vertices[i]*=wall/r;vertices[i+2]*=wall/r;}
    }
  }
  if(o.contents==='sauce'){
    // Sink each irregular perimeter into the continuous mince. Only the
    // exposed cut face fits between it and the inner radius of the glass.
    seed+=o.seed*3571;
    const density=o.grind/22;
    const area=5.8*(level-o.oil-.242);
    const count=Math.floor(area*density*density*(o.flecks<.1?98:166));
    const sides=9;
    for(let i=0;i<count;i++){
      const a=rand()*tau, twist=rand()*tau;
      const size=(.011+(o.flecks<.1?.046:.061)*rand()**1.82)/density;
      const ratio=.29+.58*rand(), lift=.003+.009*rand();
      const y=.221+size*1.17+(level-o.oil-.225-2.34*size)*rand();
      const ca=Math.cos(twist),sa=Math.sin(twist);
      const start=vertices.length/9;
      point(.926*Math.sin(a),y,.926*Math.cos(a),Math.sin(a),0,Math.cos(a),4*i,0,7);
      const contour=Array.from({length:sides},()=>.64+.53*rand());
      for(const row of [.68,1])for(let j=0;j<sides;j++){
        const t=tau*j/sides,x=row*Math.cos(t),z=row*Math.sin(t);
        const f=size*contour[j];
        const angle=a+f*(x*ca-z*sa*ratio)/.928;
        const h=y+f*(x*sa+z*ca*ratio);
        const r=row===1?.919:.922+lift*(.45+.53*rand());
        const tilt=row===1?.84:.19;
        const dx=tilt*(x*ca-z*sa),dy=tilt*(x*sa+z*ca);
        const s=Math.sin(angle),c=Math.cos(angle);
        point(r*s,h,r*c,s+dx*c,dy,c-dx*s,4*i+x,z,7);
      }
      for(let j=0;j<sides;j++){
        const b=start+1+j,c=start+1+(j+1)%sides;
        indices.push(start,b,c,b,b+sides,c,c,b+sides,c+sides);
      }
    }
  }else if(o.contents==='whole'&&o.tubers?.length){
    packTubers(o,vertices,indices,proof);
  }else if(o.contents==='whole'){
    const rings=({3:[3],4:[2,2],7:[3,4],13:[4,5,4]})[o.count];
    const room=level-.145,step=room/rings.length;
    rings.forEach((count,k)=>{
      const turn=k*(count===2?1.49:1.021)+.52*(rand()-.5);
      for(let j=0;j<count;j++){
        const a=tau*j/count+turn+.213*(rand()-.5);
        const radial=count===2 ? .432:count===3 ? .491:count===4 ? .525:.56;
        const size=count===2 ? .468:count===3 ? .438:count===4 ? .378:.345;
        const cx=radial*Math.sin(a),cz=radial*Math.cos(a);
        const base=.088+step*k*(.872+.078*rand());
        whole(cx,0,cz,size*(.97+rand()*.14),step*(.466+.055*rand()),size*(.807+.175*rand()),a,(rand()-.5)*.72,base);
      }
    });
  } else if(o.contents==='slices'){
    seed+=o.count*3489+o.color[2];
    packSlices(o,vertices,indices,rand,level,shoulder,proof);
  }
  const contentsEnd=indices.length;
  // Keep the ground shadow out of the refraction texture. Its alpha
  // would otherwise be read as ingredient depth at the base of the jar.
  for(const y of [-1,1])for(const x of [-1,1])point(0,0,0,0,1,0,x,y,-1);
  face(vertices.length/9-1,2);
  const heel=can ? [[.8,.042],[.85,.022],[.9,.004],[.942,.011],[.971,.033],[.992,.068],[1,.119]] :
    [[.716,.042],[.772,.024],[.825,.004],[.86,.003],[.901,.014],[.943,.037],
     [.973,.067],[.991,.099],[.999,.134],[1,.154]];
  lathe([[0,.042],...heel,[1,.174],[1,shoulder-.071],...wall(0),
    ...(syrup?[[neck,lip+.061],[neck-.021,lip+.079],[neck-.021,lip+.125],
      [neck,lip+.143],[neck,H-.585*(H-lip)],[neck,H-.554*(H-lip)],[0,H-.553*(H-lip)]]:[[0,lip+.041]])],3);
  const cap=can?1.045:syrup ? .741:oil?neck+.059:.981;
  const band=H-lip;
  const crimp=narrow?[ [.973,.013],[.989,.022],[.995,.045],[.995,.49],[.961,.507],[.957,.52],
      [.993,.525],[1,.536],[1,.575],[.964,.59],[.964,.6],[.997,.607],
      ...(oil?[[1,.68],[.974,.696],[1,.714],[1,.755],[.972,.777],[1,.8]]:[]),
      [1,.95],[.984,.984],[.942,.999],[.902,1],[0,1] ]
    :[[.927,.001],[.959,.02],[.984,.048],[.994,.092],[1,.20],[1,.843],
      [.995,.907],[.985,.957],[.957,.988],[.93,1],[.89,1],[.872,.988],[.852,.969],[.83,.962],[0,.962]];
  // The long black shrink capsule closes the neck almost to the shoulder.
  // Leave the short, unsleeved gold screw cap on miniature oil bottles.
  const skirt=oil&&!o.paleCap ? -.209 : 0;
  const closure=syrup?[[.961,.448],[.992,.457],[.992,.481],...crimp.slice(3)]:
    skirt?[[.968,skirt],[.993,skirt+.012],[1,skirt+.041],[.928,.236],[.962,.427],...crimp.slice(3)]:crimp;
  lathe([[0,lip+(syrup?.448:skirt)*band],...closure.map(([r,y])=>[r*cap,lip+band*y])],5);
  if(jar&&o.lidMark)lathe([[.82,H-band*.028],[0,H-band*.028]],6);
  const paper=[[paperRadius,proof.bottom],[paperRadius,proof.top]];
  const sweep=proof.arc*proof.width;
  lathe(paper,4,288,sweep);
  // Only extend proofs with verified blank stock at the trim line. Full
  // wraps stay as printed. Equal margins keep the join in its old position.
  const margin=(tau-sweep-(o.seam??tau))/2;
  if(margin>0){
    const steps=Math.ceil(288*margin/tau);
    lathe(paper,8,steps,margin,-margin);
    lathe(paper,9,steps,margin,sweep);
  }
  const Index=vertices.length/9>65535?Uint32Array:Uint16Array;
  return {vertices:new Float32Array(vertices),indices:new Index(indices),contentsEnd};
}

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
