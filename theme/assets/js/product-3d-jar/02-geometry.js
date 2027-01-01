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
