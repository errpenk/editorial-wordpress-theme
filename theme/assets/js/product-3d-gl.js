// Small WebGL2 helpers scoped to the viewer. Each mesh owns its buffers.
export function program(gl, vertex, fragment) {
  const id = gl.createProgram();
  function add(type, text) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(id,shader);
    gl.deleteShader(shader);
  }
  add(gl.VERTEX_SHADER,vertex);
  add(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
  gl.useProgram(id);
  const locations = new Map();
  return {
    use() { gl.useProgram(id); },
    u(name) {
      if (!locations.has(name)) locations.set(name,gl.getUniformLocation(id,name));
      return locations.get(name);
    },
    dispose() { gl.deleteProgram(id); }
  };
}

export function mesh(gl, sizes, instances=[]) {
  const array=gl.createVertexArray();
  gl.bindVertexArray(array);
  function buffer(sizes,first,divisor) {
    const id=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,id);
    let offset=0;
    const stride=sizes.reduce((a,b)=>a+b,0)*4;
    sizes.forEach((size,i)=>{
      gl.enableVertexAttribArray(i+first);
      gl.vertexAttribPointer(i+first,size,gl.FLOAT,false,stride,offset);
      gl.vertexAttribDivisor(i+first,divisor);
      offset+=size*4;
    });
    return id;
  }
  const vb=buffer(sizes,0,0), ib=gl.createBuffer();
  const extra=instances.length?buffer(instances,sizes.length,1):null;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  let length=0, count=0;
  return {
    data(vertices,indices) {
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);
      length=indices.length;
    },
    instances(values) {
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER,extra);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
      count=values.length/instances.reduce((a,b)=>a+b,0);
    },
    draw() {
      gl.bindVertexArray(array);
      if (extra) gl.drawElementsInstanced(gl.TRIANGLES,length,gl.UNSIGNED_INT,0,count);
      else gl.drawElements(gl.TRIANGLES,length,gl.UNSIGNED_INT,0);
    },
    dispose() {
      gl.deleteVertexArray(array);
      for (const id of [vb,ib,extra]) if (id) gl.deleteBuffer(id);
    }
  };
}

export function texture(gl,image) {
  const id=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,id);
  if (image) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const anis=gl.getExtension('EXT_texture_filter_anisotropic');
  if (anis) gl.texParameterf(gl.TEXTURE_2D,anis.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(anis.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return id;
}

// Deterministic appearance after closing, re-opening or switching languages.
export function randomSource(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

export const camera = `
  uniform vec2 angle, scale;
  mat3 rotation() {
    vec2 s=sin(angle), c=cos(angle);
    mat3 spin=mat3(c.x,0.,-s.x, 0.,1.,0., s.x,0.,c.x);
    mat3 tilt=mat3(1.,0.,0., 0.,c.y,s.y, 0.,-s.y,c.y);
    return tilt*spin;
  }
`;
export const noise = `
  float sat(float x){return clamp(x,0.,1.);}
  float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p) {
    vec2 t=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(t),hash(t+vec2(1,0)),f.x),
               mix(hash(t+vec2(0,1)),hash(t+1.),f.x),f.y);
  }
  float strip(float x,float w){return exp(-x*x/(w*w));}
`;
