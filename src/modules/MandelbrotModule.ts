import * as T from "three";
import type { AudioFrameData } from "../core/types";
import { common, FullscreenPass } from "../shaders/shared";
import { ShaderModule } from "./ShaderModule";

const fragment =
  common +
  `
uniform float uIntensity,uHue,uDetail,uBreath,uShimmer,uEnergy;
vec3 ink(float x){
 vec3 teal=vec3(.035,.38,.43), copper=vec3(.95,.32,.12);
 float blend=.5+.5*sin(x+uHue*6.28318);
 return mix(teal,copper,blend);
}
void main(){
 vec2 p=(vUv-.5)*vec2(uResolution.x/uResolution.y,1.);
 // A curated coast near the main cardioid: bounded zoom avoids float precision loss.
 float journey=.5-.5*cos(uTime*.085);
 float scale=mix(2.8,.065,journey*journey);
 vec2 center=mix(vec2(-.55,0.),vec2(-.745,.186),journey);
 p=rot(.09*sin(uTime*.065))*p;
 p*=scale*(1.-uBreath*.045);
 vec2 c=center+p, z=vec2(0.);
 float trap=10., smoothIter=0., escaped=0.;
 for(int i=0;i<180;i++){
  if(float(i)>=uDetail)break;
  z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;
  trap=min(trap,abs(length(z-vec2(-.35,.15))-.55));
  float r2=dot(z,z);
  if(r2>256.){
   smoothIter=float(i)+1.-log2(log2(r2)*.5);
   escaped=1.;break;
  }
 }
 float contour=smoothIter*.47-uTime*.16;
 float bands=.5+.5*cos(contour);
 float fine=.5+.5*cos(smoothIter*2.6-uTime*.26);
 // Filter fine contour lines rather than letting deep detail sparkle.
 fine=mix(.5,fine,exp(-fwidth(smoothIter)*1.7));
 float ribbon=exp(-trap*18.);
 vec3 exterior=ink(contour*.27)*(.19+bands*.65+fine*.13);
 exterior+=vec3(.28,.8,.79)*ribbon*(.12+uShimmer*.22);
 float crest=pow(bands,8.);
 exterior+=vec3(1.,.65,.32)*crest*(.09+uBreath*.16);
 vec3 interior=vec3(.006,.014,.025)+vec3(.025,.12,.14)*ribbon*.38;
 vec3 col=mix(interior,exterior,escaped);
 col*=uIntensity*(.85+uEnergy*.2);
 col*=1.-.22*smoothstep(.25,.9,length(vUv-.5));
 gl_FragColor=vec4(col,1.);
}`;

export class MandelbrotModule extends ShaderModule {
  readonly id = "mandelbrot";
  readonly name = "Mandelbrot — Velvet Coast";
  params = {
    speed: 0.65,
    intensity: 1.2,
    hue: 0,
    reactivity: 0.65,
    detail: 150,
  };
  controls = {
    speed: { min: 0, max: 2, step: 0.01 },
    reactivity: { min: 0, max: 1, step: 0.01 },
    detail: { min: 80, max: 180, step: 1 },
  };
  private phase = 0;
  private bass = 0;
  private shimmer = 0;
  private energy = 0;
  private pulse = 0;
  private readonly extra = {
    uIntensity: { value: 1.2 },
    uHue: { value: 0 },
    uDetail: { value: 150 },
    uBreath: { value: 0 },
    uShimmer: { value: 0 },
    uEnergy: { value: 0 },
  };
  init(_renderer: T.WebGLRenderer, width: number, height: number) {
    this.pass = new FullscreenPass(fragment, {
      ...this.uniforms,
      ...this.extra,
    });
    this.resize(width, height);
  }
  protected override onReset() {
    this.phase = this.bass = this.shimmer = this.energy = this.pulse = 0;
  }
  override update(audio: AudioFrameData, time: number, dt: number) {
    super.update(audio, time, dt);
    const delta = Math.max(0, Math.min(dt, 0.1));
    const bounded = (n: number) => Math.min(1, Math.max(0, n));
    const follow = (
      current: number,
      target: number,
      attack: number,
      release: number,
    ) =>
      current +
      (target - current) *
        (1 - Math.exp(-delta * (target > current ? attack : release)));
    this.bass = follow(
      this.bass,
      bounded(audio.bass * 0.75 + audio.subBass * 0.25),
      4,
      1.6,
    );
    this.shimmer = follow(this.shimmer, bounded(audio.treble), 5, 2);
    this.energy = follow(this.energy, bounded(audio.rms), 3, 1);
    // Soft attack and long release: a kick swells the coast instead of cutting the camera.
    this.pulse = follow(
      this.pulse,
      audio.kick ? bounded(audio.beat) : 0,
      8,
      2.5,
    );
    this.phase +=
      delta *
      this.params.speed *
      (1 + this.energy * 0.12 * this.params.reactivity);
    this.uniforms.uTime.value = this.phase;
    this.extra.uBreath.value =
      (this.bass * 0.8 + this.pulse * 0.2) * this.params.reactivity;
    this.extra.uShimmer.value = this.shimmer * this.params.reactivity;
    this.extra.uEnergy.value = this.energy * this.params.reactivity;
    this.extra.uIntensity.value = this.params.intensity;
    this.extra.uHue.value = this.params.hue;
    this.extra.uDetail.value = Math.max(80, Math.min(180, this.params.detail));
  }
}
