// The depth buffer keeps the players and the felt sharp while defocusing distant lights.
let target, pass, screen, cine;
function setupFilm() {
  const geometry = new THREE.PlaneGeometry(2, 2);
  target = new THREE.WebGLRenderTarget(1, 1, {
    depthTexture: new THREE.DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  cine = new THREE.ShaderMaterial({
    uniforms: {
      source: { value: target.texture },
      depth: { value: target.depthTexture },
      texel: { value: new THREE.Vector2(1, 1) },
      zoom: { value: 1 },
      focus: { value: 8 },
    },
    depthWrite: false,
    depthTest: false,
    vertexShader: 'varying vec2 v;void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
  varying vec2 v;
  uniform sampler2D source,depth;
  uniform vec2 texel;
  uniform float zoom,focus;
  void main(){
   float d=texture2D(depth,v).x;
   float z=3.15/(70.-d*69.955);
   float bokeh=smoothstep(focus,focus+5.25,z);
   vec3 color=texture2D(source,v).rgb;
   vec3 glow=vec3(0.);
   float strength=0.;
   if(bokeh>.01){
    vec3 outColor=color;
    for(int k=0;k<12;k++){
     float index=float(k)+.4;
     vec2 offset=vec2(cos(index*2.39996),sin(index*2.39996))*sqrt(index)*texel*zoom*bokeh*1.14;
     vec3 nearColor=texture2D(source,v+offset).rgb;
     float strengthK=max(0.,max(nearColor.r,max(nearColor.g,nearColor.b))-.32)*2.1;
     outColor+=nearColor*(1.+strengthK);
     strength+=strengthK;
     glow+=strengthK*nearColor;
    }
    color=mix(color,outColor/(13.+strength),.9);
    color+=glow*.022;
   }
   vec2 r=(v-.5)*vec2(1.38,1.14);
   float t=dot(r,r);
   color*=mix(1.09,.73,smoothstep(0.,.77,t));
   color*=1.-.33*bokeh;
   float luma=dot(color,vec3(.2126,.7152,.0722));
   color=mix(vec3(luma),color,1.05);
   color=pow(max(vec3(0.),color),vec3(1.077,1.084,1.098));
   color+=vec3(.003,.005,.009)*(1.-smoothstep(.0,.3,luma));
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
  }`,
  });
  pass = new THREE.Scene();
  screen = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  pass.add(new THREE.Mesh(geometry, cine));
}
function renderView() {
  if (quality < 1) {
    renderer.render(scene, camera);
    return;
  }
  const { width: w, height: h } = renderer.domElement;
  if (!target) setupFilm();
  if (target.width !== w || target.height !== h) {
    target.setSize(w, h);
    cine.uniforms.texel.value.set(1 / w, 1 / h);
    cine.uniforms.focus.value = camera.position.length() + 3.62;
    cine.uniforms.zoom.value = Math.min(w / 1600, 1.5);
  }
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(pass, screen);
}
