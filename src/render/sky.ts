import * as THREE from 'three';

/** Sky dome and falling snow. Both follow the camera; snow stays out of the building. */
export class Sky {
  readonly dome: THREE.Mesh;
  readonly snow: THREE.Points;
  readonly u = {
    top: { value: new THREE.Color('#0a0f1c') }, low: { value: new THREE.Color('#1a2130') }, glow: { value: new THREE.Color('#2a2018') },
    stars: { value: 0 }, t: { value: 0 },
  };
  private su = { t: { value: 0 }, amt: { value: 0 }, eye: { value: new THREE.Vector3() }, col: { value: new THREE.Color('#ffffff') }, size: { value: 5 }, wind: { value: 0.5 }, near: { value: 0 } };
  constructor() {
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(190, 32, 18),
      new THREE.ShaderMaterial({
        uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: /* glsl */ `varying vec3 d; uniform vec3 top,low,glow; uniform float stars,t;
          float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
          void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float k=pow(1.-y,3.2);
            vec3 c=mix(top,low,k); c+=glow*pow(1.-y,14.);
            vec3 q=vec3(v.xz/(y+.22)*1.4,t*.006); float cl=n(q*1.5)*.6+n(q*3.7)*.28+n(q*9.)*.12; c*=mix(1.,.62+.8*cl,.75*smoothstep(0.,.25,v.y+.05));
            vec3 g=floor(v*230.); float s=step(.9986,h(g))*stars*smoothstep(.08,.5,y)*(1.-cl); c+=vec3(.8,.88,1.)*s*.5*h(g+3.);
            gl_FragColor=vec4(c,1.); }`,
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    const N = 5200, p = new Float32Array(N * 3), r = new Float32Array(N);
    for (let i = 0; i < N; i++) { p[i * 3] = Math.random() * 30; p[i * 3 + 1] = Math.random() * 12; p[i * 3 + 2] = Math.random() * 30; r[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.su, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `attribute float r; uniform float t,amt,size,wind,near; uniform vec3 eye; varying float a;
        void main(){ vec3 p=position; p.y-=t*(.7+r*.8); p.x+=sin(t*.6+r*40.)*.35+t*wind*(.6+r*.5); p.z+=cos(t*.5+r*31.)*.35;
          vec3 o=eye-vec3(15.,5.,15.); p=mod(p-o,vec3(30.,12.,30.))+o;
          // nothing falls inside the footprint of the building (three.js space)
          bool inside = p.x>-.4&&p.x<12.9&&p.z<.4&&p.z>-17.4&&p.y<4.9; bool porch=p.x>5.1&&p.x<7.4&&p.z<1.6&&p.z>.0&&p.y<2.6;
          vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; a=(inside||porch||r>amt)?0.:smoothstep(15.,9.,length(p.xz-eye.xz))*smoothstep(.2+near*1.5,1.+near*2.,-m.z);
          gl_PointSize=a>0.?size*(.5+r)/max(.4,-m.z):0.; }`,
      fragmentShader: `varying float a; uniform vec3 col; void main(){ vec2 q=gl_PointCoord-.5; float d=smoothstep(.5,.1,length(q)); if(a*d<.01) discard; gl_FragColor=vec4(col,a*d*.75); }`,
    }));
    this.snow.frustumCulled = false;
  }
  /** 0 out in it, 1 behind a windshield: nothing falls closer than the glass */
  shelter(k: number) { this.su.near.value = k; }
  setSnow(amt: number, col: THREE.ColorRepresentation, wind = 0.5) {
    this.su.amt.value = amt; this.su.col.value.set(col); this.su.wind.value = wind; this.snow.visible = amt > 0;
  }
  update(dt: number, eye: THREE.Vector3, lines: number) {
    this.dome.position.copy(eye); this.u.t.value += dt; this.su.t.value += dt; this.su.eye.value.copy(eye); this.su.size.value = lines * 0.034;
  }
}
