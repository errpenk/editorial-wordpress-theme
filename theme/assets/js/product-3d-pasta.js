const {program,mesh,texture,camera,noise,randomSource}=await import('./product-3d-gl.js'+new URL(import.meta.url).search);

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec2 st;
layout(location=2) in float surface;
layout(location=3) in vec2 panelST;
out vec3 local,eye;
out vec2 uv,panel;
flat out float part;
`+camera+`
void main(){
  local=point;
  uv=st;
  panel=panelST;
  part=surface;
  eye=rotation()*point;
  gl_Position=vec4(eye.xy*scale,-eye.z*.24,1.);
}`;
// Bake a light-space depth map once. The soft contact bands between
// ribbons then follow their real contours at every viewing angle.
const light=`
  vec3 lightSpace(vec3 p){
    return vec3(.311*p.x+.129*p.y+.5,.382*p.z-.083*p.y+.5,.50-.86*p.y);
  }
`;
function shadowMap(gl,item,shader) {
  const caster=program(gl,`#version 300 es
    layout(location=0) in vec3 point;
    `+light+`
    void main(){gl_Position=vec4(2.*lightSpace(point)-1.,1.);}
  `,`#version 300 es
    precision mediump float;
    void main(){}
  `);
  const target=gl.createFramebuffer();
  const map=gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1024,768);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.viewport(0,0,1024,768);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  item.draw();
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.deleteFramebuffer(target);
  caster.dispose();
  shader.use();
  gl.activeTexture(gl.TEXTURE0);
  return map;
}

const fragment=bag=>`#version 300 es
${bag?'#define PAPER':''}
precision highp float;
in vec3 local,eye;
in vec2 uv;
flat in float part;
uniform sampler2D artwork;
uniform float halfHeight;
#ifdef PAPER
in vec2 panel;
uniform vec4 windowFrame;
uniform vec3 sideLight,sideShadow;
#else
uniform vec3 tint;
uniform float markings,folded,sheet;
uniform highp sampler2DShadow shadow;
#endif
out vec4 color;
`+noise+light+`
#ifdef PAPER
// A paper crease has a lit lip and a shallow shadow. Widen it gently on
// distant faces so it can't turn into a flickering single-pixel line.
float score(float d,float w){
  float radius=max(w,.68*fwidth(d));
  return w/radius*(strip(d+radius,radius)-strip(d-radius,radius));
}
// Short, crossed fibres in object space. Fade the finest octave when a
// pixel covers more than one fibre, particularly on the narrow gussets.
float pulp(vec2 p){
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  float grain=.016*(noise(p*vec2(52.,78.))-.5);
  float lint=.029*(noise(q*vec2(185.,57.))-.5)
            +.032*(noise(p*vec2(79.,198.))-.5);
  return grain*(1.-smoothstep(.012,.029,footprint))
        +lint*(1.-smoothstep(.004,.009,footprint));
}
#endif
void main(){
  vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
  vec3 key=normalize(vec3(-.72,.91,.74));
  float diffuse=dot(n,key);
  float rim=pow(max(0.,dot(n,normalize(vec3(.94,.21,.24)))),7.);
  float soft=clamp(.52+.28*local.y/halfHeight-.21*eye.x,0.,1.);
  vec3 c;
#ifdef PAPER
  // The print already carries the studio illumination, including the
  // shadow on the gusset. Light only the change in angle and material.
  bool side=part< -1.5;
  vec2 sheet=vec2(side?local.z:local.x,part>.5?local.z:local.y);
  float fiber=pulp(sheet);
  float run=panel.y;
  float margin=min(panel.x,1.-panel.x);
  float knee=run-.5+.005*sin(4.6*panel.x);
  float press=.055*score(margin,.006)+.035*score(run-.055,.004)
             -(.014+.028*strip(margin,.18))*score(knee,.005)-.056*score(run-.987,.004);
  if(side){
    // The concertina fold opens into a triangle just below the neck.
    float valley=panel.x-.5+.01*sin(9.*run);
    float shoulder=knee+.20*margin;
    press-=.111*strip(valley,.057)*(1.-smoothstep(.33,.62,run));
    press+=.102*score(shoulder,.011)+.052*score(valley,.012);
  }else if(part<.5){
    // A little puckering where the tucked corners meet the side folds.
    float wrinkle=margin-.88*abs(knee)+.013*sin(23.*run);
    press+=.068*score(wrinkle,.018)*(1.-smoothstep(0.,.19,margin));
    press+=.026*score(margin+.018*sin(19.*run)-.064,.025)*strip(run-.45,.26);
    press+=.048*score(run-.946-.26*margin,.007)*strip(margin,.135);
  }
  float foot=1.-smoothstep(-1.,-.74,local.y/halfHeight);
  float falloff=.82+.135*diffuse+.038*n.z+.073*soft;
  float edge=smoothstep(.86,1.,abs(local.x));
  float grazing=pow(1.-clamp(n.z,0.,1.),3.);
  vec3 paper=vec3(.963,.96,.93);
  if(part<0.){
    vec4 ink=texture(artwork,uv);
    vec3 stock=mix(paper,ink.rgb,ink.a);
    // Mild local contrast on fine print only, before lighting.
    vec3 nearby=texture(artwork,uv,1.12).rgb;
    stock+=clamp(stock-nearby,-.128,.128)*(.26*ink.a);
    if(side && sideLight.b>0.){
      // A slanted packshot only reaches the outside silhouette. Continue
      // the paper into the fold, without clamping letters along that edge.
      vec3 base=mix(sideLight,sideShadow,smoothstep(.43,1.,run));
      float cyan=smoothstep(.025,.15,stock.b-stock.r);
      float dark=1.-smoothstep(.41,.90,stock.g/base.g);
      float edgeInk=smoothstep(.054,.065,margin)*cyan*ink.a;
      // Preserve the ink contrast. Reduce the photographed light falloff
      // at either edge so it isn't multiplied by the rotating light twice.
      float detail=.36*smoothstep(.07,.20,margin)*(1.-smoothstep(.88,.98,run));
      vec3 panelInk=mix(base,stock,edgeInk*mix(detail,1.,dark));
      stock=mix(stock,panelInk,smoothstep(.27,.50,run));
    }
    float bright=smoothstep(.61,.96,dot(stock,vec3(.25,.65,.1)));
    c=stock*(.889+.126*diffuse+.019*n.z+.035*soft+press+fiber);
    c+=.008*grazing*bright;
    // Narrow reflection on the clear film only. Its position follows the
    // eye, while both the window contour and the contents follow the bag.
    if(!side && windowFrame.z>0.){
      vec2 p=(uv-windowFrame.xy)/windowFrame.zw;
      float film=1.-smoothstep(.918,1.,length(p));
      vec3 R=reflect(vec3(0.,0.,-1.),n);
      float line=p.x-.23*p.y+.52+R.x*.64;
      float sheen=.048*strip(line,.245)+.013*strip(line-.356,.083);
      float lip=strip(length(p)-.947,.046)*(.062-.036*p.y);
      c=mix(c,stock*(.96+.022*diffuse-lip)+vec3(.96,.975,1.)*sheen,film);
    }
  }else{
    // Unprinted paper reverse. A narrow overlap casts a short seam shadow.
    float fold=panel.x-.523+.002*sin(8.*run);
    float seam=.058*score(fold,.003)-.04*strip(fold-.005,.012)-.016*strip(fold+.041,.009);
    c=paper*(falloff+1.23*fiber+(part<.5?press+seam:0.));
  }
  c*=1.-.049*foot-.018*edge;
  c+=vec3(.931,.971,1.)*rim*.033;
  c-=max(vec3(0.),c-.944)*.58;
#else
  {
    // Use each product's own flour and flecks as local albedo, never
    // projecting the photographed outline or seams across the bundle.
    vec2 tile=uv*vec2(.218,.64)+vec2(.137,.265)*part;
    vec2 st=vec2(.11)+abs(fract(tile)-.5)*1.56;
    // The lower exposed sheet has clean grain without paper or seams.
    vec2 patchUV=vec2(.421,.68)+vec2(.432,.211)*abs(fract(uv*vec2(.20,.53)+part*.139)-.5)*2.;
    st=mix(st,patchUV,sheet);
    vec4 tex=texture(artwork,st,-.28);
    vec4 average=textureLod(artwork,st,3.8);
    vec4 tone=textureLod(artwork,st,7.5);
    vec3 crumb=(tex.rgb-average.rgb)*smoothstep(.88,1.,min(tex.a,average.a));
    float relief=dot(crumb,vec3(.24,.57,.19));
    // The light egg dough transmits warm light between ribbons. Dark
    // herb and mushroom dough instead keeps its local mottled albedo.
    float egg=smoothstep(.676,.838,tint.r);
    vec3 dye=clamp(mix(tint,tone.rgb,.71*smoothstep(.86,1.,tone.a))+crumb*markings,
      tint*mix(.19,.73,egg),tint*1.33+.21);
    float bits=smoothstep(.27,.53,dot(tone.rgb-tex.rgb,vec3(.64,.36,0.)))*smoothstep(.97,1.,tex.a);
    // Ignore elongated dark seams in the photo when sampling small inclusions.
    float side=min(textureLod(artwork,st+vec2(.021,0.),3.).r,textureLod(artwork,st-vec2(.021,0.),3.).r);
    bits*=smoothstep(.24,.57,side-tex.r);
    vec2 coord=uv+vec2(.37,.63)*part;
    float flour=noise(coord*42.)*.52+noise(coord*81.)*.48;
    float pores=noise(coord*vec2(193.,193.))-.5;
    float dust=smoothstep(.63,.834,flour+.115*pores+.82*relief);
    float cellulose=noise(coord*vec2(26.,142.))-.5;
    float hue=.98+.04*fract(part*.734);
    vec3 base=mix(tint,dye,.965)*hue;
    base=mix(base,vec3(1.,.924,.81),dust*(.045+.15*tint.r));
    base*=(1.+cellulose*.031+pores*.014)*(1.-.76*bits);
    // Fine, matte extrusion ridges remain attached to the strand on rotation.
    float height=.00068*flour+.00025*pores+.00052*cellulose+.0011*relief;
    vec3 dx=dFdx(eye),dy=dFdy(eye);
    vec3 x=cross(dy,n),y=cross(n,dx);
    vec3 normal=normalize(n-(dFdx(height)*x+dFdy(height)*y)/max(1.e-9,dot(dx,x)));
    vec3 pos=lightSpace(local);
    float light=0.;
    for(int i=0;i<13;i++){
      float r=sqrt(float(i))*.00268;
      float angle=float(i)*2.39996;
      vec2 offset=vec2(cos(angle),sin(angle))*r;
      light+=texture(shadow,pos+vec3(offset,-.00115-r*.71));
    }
    float visibility=light/13.;
    float depth=clamp((halfHeight-local.y)/max(.08,halfHeight*1.72),0.,1.);
    float keyLight=max(0.,dot(normal,key));
    float bounce=.724+.073*n.z+.081*soft;
    vec3 fill=mix(vec3(.503,.46,.452),vec3(.932,.731,.45),egg);
    vec3 occlusion=mix(fill,vec3(1.),visibility);
    c=base*(bounce+(.237*keyLight+.04*diffuse)*visibility)*occlusion;
    c*=1.-depth*vec3(.054,.099,.149);
    c+=vec3(.14,.071,.016)*egg*(1.-visibility);
    c+=folded*vec3(.09,.072,.036)*(.86+.14*visibility);
    float rough=smoothstep(.35,.84,flour+pores*.13);
    float sheen=pow(max(0.,dot(normal,normalize(key+vec3(0.,0.,1.)))),mix(23.,7.,rough));
    c+=vec3(1.,.945,.862)*(.021*sheen*visibility+.032*rim)*(.53+.47*tint.r);
    c+=vec3(.084,.06,.02)*tint.r*(1.-n.z)*(1.-depth);
    c-=max(vec3(0.),c-.959)*.56;
  }
#endif
  color=vec4(c,1.);
}`;

// Each row is a cross section normal to a straight or returning path. Keep
// its exact contour on the cap as well, including the rounded cut edges.
function noodles({count,width,nest},rand,vertices,indices) {
  const {sin,cos,PI,max,min,abs}=Math;
  const sheet=width>.18, fine=width<.03;
  const stacks=sheet ? 9 : nest ? 4 : fine ? 8 : 9;
  const span=nest ? 1.88 : .77;
  const wide=sheet ? 1.27 : nest ? .027 : span/count*(fine ? .75 : .76);
  const thick=sheet ? .013 : nest ? .031 : min(wide*.61,.0165+abs(wide-.083)*.088);
  const jitter=()=>2*rand()-1;
  const points=nest?28:40;
  const paths=[];
  for(let level=0;level<stacks;level++){
    const loose=!sheet&&level===stacks-1;
    const lanes=sheet ? 1 : nest ? Math.ceil(count*1.49) : fine ? Math.ceil(count*1.06) : count;
    const rows=loose?Math.max(1,Math.floor(lanes*.58)):lanes;
    const phase=rand()*6.28, skew=jitter()*.070;
    const radius=.043+level*thick*1.36;
    const stops=[];
    // On the folded bundle the cut ends tuck under the stack, with two
    // continuous bends. Concentric turns keep the inner layers separate.
    if(nest){
      const cut=jitter()*.34;
      const half=1.05;
      for(let j=0;j<=points/2;j++)stops.push([cut+.006+(half-cut-.006)*j*2/points,0,-1]);
      for(let j=1;j<=9;j++)stops.push([half,sin(j*PI/9),-cos(j*PI/9)]);
      for(let j=1;j<=points;j++)stops.push([half*(1-2*j/points),0,1]);
      for(let j=1;j<=9;j++)stops.push([-half,-sin(j*PI/9),cos(j*PI/9)]);
      for(let j=1;j<=points/2;j++)stops.push([-half+(half+cut-.006)*j*2/points,0,-1]);
    }else{
      // Extra, closely spaced planes allow staggered ends while retaining
      // identical support samples from one ribbon to the next.
      for(let j=0;j<=points;j++){
        const s=j<4?-1.35+j*.024:j>points-4?1.35+(j-points)*.024:1.254*(2*j-points)/(points-8);
        stops.push([s,0,1]);
      }
    }
    let prior;
    for(let j=0;j<rows;j++){
      const lane=((j+.5)/rows-.5)*span*(nest?1.03-level*.025:1);
      const spread=1-(lane*2/span)**2;
      const a=rand()*6.28, b=rand()*6.28;
      const drift=(sheet ? .008:.034)*jitter();
      const f=sheet ? level/(stacks-1)-.5 : 0;
      const w=wide*(1+jitter()*.044);
      const h=thick*(1+jitter()*(nest ? .08:.047));
      const cut=()=>nest||sheet?0:Math.floor(rand()*5);
      const start=cut(),end=stops.length-1-cut();
      const path=stops.map(([px,nx,ny])=>{
        const slack=nest&&loose ? (.72+.42*ny)*(.010*(1+sin(a+1.6*px))+.011*(1+cos(3*px+b))) : 0;
        const bend=nest ? radius+slack : 0;
        const x=px*(sheet ? .81:1)+nx*bend+(sheet ? .62*f+.016*cos(a):0);
        const angle=2.5*x;
        const lilt=nest ? .037*sin(angle+phase+.91*lane)+.017*sin(angle*1.8+a)+.021*sin(3*x+ny+lane*2):
          .044*sin(2.17*x+phase+lane*2.7)+.020*sin(3.43*x+a)+.003*sin(7*x+b);
        const edge=nest&&(j===0||j===rows-1)?(j===0?-1:1)*.027*(1+sin(a+2.7*x+1.5*ny)):0;
        const z=sheet ? .37*f+drift+.026*sin(a)*x:lane+drift+edge+(.43+spread*.56)*(skew*x+lilt)*(nest&&loose?1.44:1);
        const slope=sheet?0:nest ? .11*sin(3.2*x+b):(.15*sin(2.6*x+b)+.074*cos(3.85*x+a))*h/w;
        const width=w*(1+.012*cos(x*8.6+b)+.007*sin(x*14+a));
        const depth=h*(1+.026*sin(4*x+b));
        const bound=.5*(depth+width*abs(slope));
        return {x,z,nx,ny,slope,width,depth,bound,y:nest?ny*bend:bound};
      });
      // Project neighbouring sections apart in the same layer. Linear
      // interpolation then keeps their edges separated between samples.
      if(prior)for(let k=0;k<path.length;k++){
        const row=path[k],other=prior[k];
        row.z=max(row.z,other.z+(row.width+other.width)*(nest ? .565:.515));
      }
      prior=path;
      if(!nest){
        // Rest on the complete swept footprints below, not just on the
        // centre lines. Extend each support plane to both ends of a segment.
        for(const lower of paths){
          if(lower.level===level)continue;
          for(let k=max(start,lower.start);k<min(end,lower.end);k++){
            const l=lower.path[k],m=lower.path[k+1],p=path[k],q=path[k+1];
            if(min(l.z-p.z,m.z-q.z)>.51*max(l.width+p.width,m.width+q.width)||
               min(p.z-l.z,q.z-m.z)>.51*max(l.width+p.width,m.width+q.width))continue;
            p.y=max(p.y,l.y+l.bound+p.bound);
            q.y=max(q.y,m.y+m.bound+q.bound);
          }
        }
        // A dried strip bridges a small void instead of dropping vertically.
        const lift=(p,q)=>p.y=max(p.y,q.y-.148*abs(p.x-q.x));
        for(let k=start;k<end;k++)lift(path[k+1],path[k]);
        for(let k=end;k>start;k--)lift(path[k-1],path[k]);
        for(let pass=0;pass<3;pass++)for(let k=start+1;k<end;k++){
          const p=path[k];
          p.y=max(p.y,(path[k-1].y+2*p.y+path[k+1].y)*.25);
        }
        for(const row of path)row.y+=sheet ? .002:.001;
      }
      paths.push({path,start,end,level});
    }
  }

  let height=0;
  for(const {path} of paths)for(const r of path)height=max(height,r.y+r.bound);
  const slices=sheet?28:nest?1:3;
  const bevel=sheet ? .003 : nest ? .14:min(.16,.18*thick/wide);
  const section=[];
  for(const s of [1,-1]){
    for(let i=0;i<=slices;i++){
      const t=2*i/slices-1;
      section.push([s*(.5-bevel)*t,s*(.5-.06*t*t)]);
    }
    section.push([s*.5,s*.27],[s*.5,-s*.27]);
  }
  // Draw from the top to avoid shading the hidden layers on mobile.
  for(let id=paths.length;id>0;id--){
    const {path,start,end}=paths[id-1];
    const n=section.length;
    const first=vertices.length/6;
    let length=0;
    for(let k=start;k<=end;k++){
      const r=path[k],last=path[k-1];
      if(k>start)length+=Math.hypot(r.x-last.x,r.y-last.y,r.z-last.z);
      for(const [across,up] of section){
        const d=across*r.width, h=up*r.depth+d*r.slope;
        let z=r.z+d;
        let x=r.x+r.nx*h;
        let y=r.y+r.ny*h;
        if(nest){
          // A common smooth deformation carries neighbouring bent strands
          // together, changing the turn length and height across the bundle.
          x+=.021*sin(10*z+2.7*x)+.016*cos(19*z-2*x)+.013*cos(26*z+3*x)-.079*x*z**6;
          y*=.82+.13*cos(3*z+2.6*x)+.087*sin(14*z-2*x);
          y+=.013*sin(2.4*x+8*z)+.014*sin(5*x+4*z)+.008*sin(16*z+2*x);
          z+=y*z*z*(.17*sin(3*x-1.6*z)-.08*cos(4*x+1.6*z));
        }
        const warp=(.018*sin(x*2.3+z*3.1)+.012*cos(4.9*x-z*4.3)+.008*sin(7.8*z+x))*(nest ? .55:1);
        y+=warp-(nest?0:height*.5);
        vertices.push(x,y,z,length,d,id);
      }
      const base=first+(k-start)*n;
      if(k===start||k===end)for(const edge of [base+slices,base+2*slices+2]){
        indices.push(edge,edge+1,edge+2,edge,edge+2,edge===base+slices?edge+3:base);
      }
      for(let j=0;j<n;j++){
        const p=base+j,q=base+(j+1)%n;
        if(k>start)indices.push(p-n,p,q,q,q-n,p-n);
        if((k===start||k===end)&&j<slices){
          const a=base+2*slices+2-j;
          indices.push(p,q,a,a,q,a-1);
        }
      }
    }
  }
  return nest ? max(height,.24) : height*.5;
}

function geometry(options,asset) {
  const vertices=[], indices=[];
  function patch(w,h,surface,sample) {
    for(let i=0;i<=h;i++) for(let j=0;j<=w;j++){
      const n=vertices.length/8;
      vertices.push(...sample(j/w,i/h),surface,j/w,i/h);
      if(i&&j)indices.push(n-w-2,n-1,n,n-w-2,n,n-w-1);
    }
  }
  const mix=(a,b,t)=>a+(b-a)*t;
  const rand=randomSource(options.seed);
  if(options.bag){
    const ratio=options.ratio;
    const corners=options.uv;
    // Keep the shoulder, gusset fold and window aligned with the printed
    // stock even on taller bags, which have a much shorter folded neck.
    const levels=corners.map(row=>(row[1]+row[3])*.5);
    const heights=levels.map(y=>1-2*(y-levels[0])/(levels[4]-levels[0]));
    const phase=Number(options.seed)||0;
    function level(q) {
      const row=Math.min(3,Math.floor(q*4));
      return [row,q*4-row];
    }
    function side(u,v,w) {
      const [i,t]=level(v);
      const depth=mix([.009,.105,.48,.492,.462][i],[.105,.48,.492,.462][i],t);
      const x=u*2-1;
      const z=1-2*w;
      // Pinch the top shut, leaving a lightly curled paper edge. Each side
      // concertinas inwards, then expands around the filled part of the bag.
      const seal=Math.max(0,1-v*2);
      const tuck=(1-Math.abs(z))*(.184*Math.max(0,1-Math.abs(v-.245)*3.9)+.035*(1-seal));
      const crease=.011*Math.sin(16*v+9*w)+.007*Math.sin(37*v-7*u);
      const curl=seal*(.06+.024*Math.sin(3*x+phase)+.009*Math.sin(11*x));
      const pillow=.058*(1-x*x)+.015*Math.sin(16*u+v*5)*Math.cos(8*v);
      const corner=Math.max(0,3*Math.abs(x)-2);
      const dent=.033*corner*Math.exp(-((v-.97+.22*(1-Math.abs(x)))**2)/.00076);
      return [x*(.96-tuck+crease),ratio*mix(heights[i],heights[i+1],t)+seal*.01*Math.sin(4*x),
        z*(depth+(1-seal)*pillow-dent)+curl];
    }
    function print(q,v,left,right) {
      const [i,t]=level(v);
      const at=k=>mix(corners[i][k],corners[i+1][k],t);
      return [mix(at(left),at(right),q),mix(at(left+1),at(right+1),q)];
    }
    patch(44,72,-1,(u,v)=>[...side(u,v,0),...print(u,v,0,2)]);
    patch(44,72,0,(u,v)=>[...side(u,v,1),u,v]);
    for(const u of [0,1])patch(24,72,-2,(w,v)=>{
      const q=u?w:1-w;
      const st=options.sidePaper ? print((q-.065)/.87,v,4,6) : print(q,v,2,4);
      return [...side(u,v,w),...st];
    });
    for(const v of [0,1])patch(44,24,1,(u,w)=>[...side(u,v,w),u,w]);
  }
  const height=options.bag?options.ratio:noodles(options,rand,vertices,indices);
  asset.data(vertices,indices);
  return height;
}

export function makePasta({gl,options,cover,host}) {
  const {bag,nest}=options;
  const sheet=options.width>.18;
  const shader=program(gl,vertex,fragment(bag));
  const item=mesh(gl,bag?[3,2,1,2]:[3,2,1]);
  const image=texture(gl,cover);
  const height=geometry(options,item);
  gl.uniform1f(shader.u('halfHeight'),height);
  gl.enable(gl.DEPTH_TEST);
  let shadows;
  if(bag){
    gl.uniform4fv(shader.u('windowFrame'),options.windowFrame||[0,0,0,0]);
    if(options.sidePaper){
      const paper=options.sidePaper.map(x=>x/255);
      gl.uniform3fv(shader.u('sideLight'),paper.slice(0,3));
      gl.uniform3fv(shader.u('sideShadow'),paper.slice(3));
    }
  }else{
    shadows=shadowMap(gl,item,shader);
    gl.uniform1i(shader.u('shadow'),1);
    gl.uniform3fv(shader.u('tint'),(options.tint||[255,255,255]).map(v=>v/255));
    gl.uniform1f(shader.u('folded'),nest?1:0);
    gl.uniform1f(shader.u('sheet'),sheet?1:0);
    gl.uniform1f(shader.u('markings'),options.markings||1.);
  }
  const floor=host.querySelector('.lux-3d-shade');
  const shade=floor.appendChild(document.createElement('i'));
  const contact=floor.appendChild(document.createElement('i'));
  Object.assign(contact.style,{background:'rgba(52,37,17,.235)',borderRadius:bag?'10%':'16%'});
  // A soft shadow must reach white before the edge of a narrow canvas.
  floor.style.maskImage='linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)';

  return {
    minPixelRatio:1.5,
    angles:bag?[[-.418,.172],[Math.PI-.4,.1],[-.24,Math.PI/2]]:[[nest ? .061:.192,nest?1.28:1.24],[Math.PI+.36,.37],[0,Math.PI/2]],
    draw(yaw,pitch,aspect) {
      const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
      const a=Math.sin(pitch),b=Math.cos(pitch);
      const rx=bag ? 1 : nest ? 1.32 : 1.43, ry=bag ? height : height+.032;
      const rz=bag ? .56 : nest ? 1.13 : sheet ? .93 : .55;
      const w=host.clientWidth,h=host.clientHeight;
      const x=rx*c+rz*s,z=rx*s+rz*c;
      const r=bag?Math.min(w*.38/Math.max(1.13,x),h*.44/Math.max(1.48,b*ry+a*z)):
        Math.min(w*.445/Math.max(x,1.2),h*.424/Math.max(1,b*ry+a*z));
      gl.uniform2f(shader.u('angle'),yaw,pitch);
      gl.uniform2f(shader.u('scale'),2*r/w,2*r/h);
      item.draw();
      // Project both axes of the contact shadow onto the floor. When looking
      // along the strands their length recedes, leaving only the bundle width.
      const turn=Math.cos(yaw), side=Math.sin(yaw), depth=Math.hypot(a,.136*b);
      // Project a tighter footprint below the soft ambient shadow. A
      // shallow depth at grazing angles retains a thin contact line.
      const footprint=Math.hypot(a,.047*b);
      Object.assign(contact.style,{left:'50.3%',top:h/2+r*b*(ry-.014)+'px',
        width:r*(bag?1.93:nest?2.24:sheet?2.29:2.61)+'px',
        height:r*(bag ? .94:nest?1.82:sheet?1.38:.838)+'px',
        filter:'blur('+Math.max(1.2,r*(bag ? .038:.058))+'px)',
        transform:`translate(-50%,-50%) matrix(${turn},${-side*footprint},${side},${turn*footprint},0,0)`});
      const project=bag?'':` matrix(${turn},${-side*depth},${side},${turn*depth},0,0)`;
      Object.assign(shade.style,{left:w/2+r*.083+'px',top:h/2+r*(b*ry-a*.039)+'px',width:r*rx*2.62+'px',
        height:(bag ? .23+2.2*a*rz : 2.44*rz)*r+'px',
        transform:'translate(-50%,-50%)'+project,opacity:bag?'.62':'.42'});
    },
    dispose(){ shade.remove(); contact.remove(); shader.dispose(); item.dispose(); gl.deleteTexture(image); if(shadows)gl.deleteTexture(shadows); }
  };
}
