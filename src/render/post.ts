import * as THREE from 'three';

/**
 * The presentation layer. The scene renders at a modest internal resolution into a float target,
 * then one pass applies soft halation, tone mapping, grade, grain and dither. Nothing here hides the
 * image; turn every knob to zero and the scene still holds up.
 */
const quadVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

export class Post {
  readonly rt: THREE.WebGLRenderTarget;
  private small: THREE.WebGLRenderTarget[] = [];
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private scene = new THREE.Scene();
  readonly u = {
    tScene: { value: null as THREE.Texture | null },
    tGlow: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2() },
    uTime: { value: 0 },
    uExposure: { value: 1 },
    uGrain: { value: 1 },
    uFade: { value: 0 },
    uFadeCol: { value: new THREE.Color(0, 0, 0) },
    uSat: { value: 0.92 },
    uWarm: { value: 0 },
    uGamma: { value: 1 },
    uLid: { value: 0 },
    uPulse: { value: new THREE.Vector4(0, 0, 0, 0) },
    uLens: { value: 0 },
  };
  private comp: THREE.ShaderMaterial;
  private down: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;

  constructor(private r: THREE.WebGLRenderer) {
    const o = { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(4, 4, o);
    for (let i = 0; i < 2; i++) this.small.push(new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 0, depthBuffer: false }));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const mk = (fragmentShader: string, uniforms: any) =>
      new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.down = mk(
      `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
       void main(){ vec3 c = vec3(0.); for(int i=0;i<4;i++){ vec2 o = (vec2(float(i&1), float(i>>1))-.5)*2.*px; c += min(texture2D(t, vUv+o).rgb, vec3(12.)); }
       c*=.25; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(.75, 2.4, l), 1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() } },
    );
    this.blur = mk(
      `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
       void main(){ vec3 c = texture2D(t,vUv).rgb*.2; for(int i=1;i<7;i++){ float w=.18*exp(-float(i*i)/14.); c+=(texture2D(t,vUv+d*float(i)).rgb+texture2D(t,vUv-d*float(i)).rgb)*w; } gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, d: { value: new THREE.Vector2() } },
    );
    this.comp = mk(
      /* glsl */ `
      varying vec2 vUv; uniform sampler2D tScene, tGlow; uniform vec2 uRes; uniform float uTime,uExposure,uGrain,uFade,uSat,uWarm,uGamma,uLid,uLens; uniform vec3 uFadeCol; uniform vec4 uPulse;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 agx(vec3 v){
        const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        v=A*v; v=clamp(log2(max(v,1e-6)),-12.47393,4.026069); v=(v+12.47393)/16.5;
        vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
        const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
        // slight contrast in display space, before the outset
        v = pow(max(v,0.), vec3(1.16)); return clamp(B*v,0.,1.);
      }
      void main(){
        vec2 uv=vUv;
        // a footfall felt through the floor: one soft ring travelling from its bearing
        if(uPulse.w>0.){ vec2 d=(uv-uPulse.xy)*vec2(uRes.x/uRes.y,1.); float r=length(d); float w=exp(-pow((r-uPulse.z)*9.,2.)); uv+=normalize(d+1e-5)*w*.012*uPulse.w; }
        vec3 c=texture2D(tScene,uv).rgb;
        c+=texture2D(tGlow,uv).rgb*.16;
        c*=uExposure;
        vec2 q=uv-.5; c*=1.-dot(q,q)*.55;
        c=agx(c);
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,uSat);
        c+=vec3(.010,.004,-.012)*uWarm*(1.-l);
        c=mix(c, c*vec3(.97,1.,1.02)+vec3(.0,.002,.004), 1.-l);
        // grain lives in the midtones and is resolution-sized, like a sensor
        vec2 g=floor(vUv*uRes); float n=h(g+floor(uTime*18.)*17.3)-.5;
        c+=n*.055*uGrain*(1.-abs(l-.35)*1.2);
        if(uPulse.w>0.){ vec2 d=(vUv-uPulse.xy)*vec2(uRes.x/uRes.y,1.); float w=exp(-pow((length(d)-uPulse.z)*9.,2.)); c+=vec3(.55,.62,.7)*w*.10*uPulse.w; }
        // lens rim of the glasses
        c*=1.-uLens*.10*smoothstep(.40,.52,length(q*vec2(1.,.86)));
        // eyelids
        float lid=smoothstep(0.,.10,abs(vUv.y-.5)-(.62*(1.-uLid))); c*=1.-lid*step(.001,uLid);
        c=pow(max(c,0.),vec3(1./uGamma));
        c=mix(c,uFadeCol,uFade);
        c+=(h(gl_FragCoord.xy+uTime)-.5)/255.;
        gl_FragColor=vec4(c,1.);
      }`,
      this.u,
    );
  }

  resize(w: number, h: number, scale: number, samples: number) {
    const W = Math.max(320, Math.round(w * scale)), H = Math.max(180, Math.round(h * scale));
    if (this.rt.samples !== samples) { this.rt.samples = samples; this.rt.dispose(); }
    this.rt.setSize(W, H);
    this.small.forEach((s) => s.setSize(W >> 2, H >> 2));
    this.u.uRes.value.set(W, H);
  }

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }

  render(time: number) {
    const [a, b] = this.small;
    this.down.uniforms.t.value = this.rt.texture;
    this.down.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height);
    this.pass(this.down, a);
    this.blur.uniforms.t.value = a.texture;
    this.blur.uniforms.d.value.set(1.3 / a.width, 0);
    this.pass(this.blur, b);
    this.blur.uniforms.t.value = b.texture;
    this.blur.uniforms.d.value.set(0, 1.3 / a.height);
    this.pass(this.blur, a);
    this.u.tScene.value = this.rt.texture;
    this.u.tGlow.value = a.texture;
    this.u.uTime.value = time % 1000;
    this.pass(this.comp, null);
  }
}
