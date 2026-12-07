import * as T from "three";
import type { AudioFrameData } from "../core/types";
import { common, FullscreenPass } from "../shaders/shared";
import { ShaderModule } from "./ShaderModule";

const fragment =
  common +
  `
uniform float uIntensity,uHue,uDetail,uBreath,uShimmer,uEnergy,uPulse,uBody;
vec3 ink(float x){
 vec3 teal=vec3(.035,.38,.43), copper=vec3(.95,.32,.12);
 float blend=.5+.5*sin(x+uHue*6.28318);
 return mix(teal,copper,blend);
}
vec2 destination(float chapter){
 float region=mod(chapter,3.);
 if(region<1.)return vec2(-.7436439,.1318259);
 if(region<2.)return vec2(-.101096,.956286);
 return vec2(-1.25066,.02012);
}
vec3 coast(vec2 p,float chapter,float progress){
 // Each chapter only moves inward. A new coastline opens inside the old one.
 // Bounded depth keeps the detail stable on single-precision mobile GPUs.
 float scale=3.2*exp(-6.*progress);
 vec2 center=mix(vec2(-.55,0.),destination(chapter),1.-exp(-10.*progress));
 p=rot(.09*sin(uTime*.065)+uBody*.18+uPulse*.12)*p;
 p*=scale*exp(-uBreath*.65-uPulse*.2);
 p+=scale*.045*uBody*vec2(sin(p.y/scale*7.+uTime),cos(p.x/scale*6.-uTime));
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
 float contour=smoothIter*.47-uTime*.16-uBreath*2.8-uPulse*1.6+uBody;
 float bands=.5+.5*cos(contour);
 float fine=.5+.5*cos(smoothIter*2.6-uTime*.26);
 // Filter fine contour lines rather than letting deep detail sparkle.
 fine=mix(.5,fine,exp(-fwidth(smoothIter)*1.7));
 float ribbon=exp(-trap*18.);
 vec3 exterior=ink(contour*.27+uBody*.8+uShimmer*.35)*(.19+bands*.65+fine*.13);
 exterior+=vec3(.28,.8,.79)*ribbon*(.12+uShimmer*1.8+uPulse*.5);
 float crest=pow(bands,8.);
 exterior+=vec3(1.,.65,.32)*crest*(.09+uBreath*.8+uPulse*1.2);
 vec3 interior=vec3(.006,.014,.025)+vec3(.025,.12,.14)*ribbon*.38;
 vec3 col=mix(interior,exterior,escaped);
 col*=uIntensity*(.85+uEnergy*.7+uPulse*.35);
 return col;
}
void main(){
 vec2 p=(vUv-.5)*vec2(uResolution.x/uResolution.y,1.);
 float journey=uTime/22.;
 float chapter=floor(journey), progress=fract(journey);
 vec3 col=coast(p,chapter,progress);
 // The next full Mandelbrot grows out of the current detail as a soft portal.
 // At the chapter boundary it exactly matches the next camera's opening frame.
 float reveal=smoothstep(.72,1.,progress);
 if(reveal>0.){
  float radius=mix(.001,length(vec2(uResolution.x/uResolution.y,1.))*.7,reveal);
  vec3 nested=coast(p/max(reveal,.001),chapter+1.,0.);
  float edge=1.-smoothstep(radius*.78,radius,length(p));
  col=mix(col,nested,edge* smoothstep(0.,.12,reveal));
 }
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
    reactivity: 1,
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
  private body = 0;
  private readonly extra = {
    uIntensity: { value: 1.2 },
    uHue: { value: 0 },
    uDetail: { value: 150 },
    uBreath: { value: 0 },
    uShimmer: { value: 0 },
    uEnergy: { value: 0 },
    uPulse: { value: 0 },
    uBody: { value: 0 },
  };
  init(_renderer: T.WebGLRenderer, width: number, height: number) {
    this.pass = new FullscreenPass(fragment, {
      ...this.uniforms,
      ...this.extra,
    });
    this.resize(width, height);
  }
  protected override onReset() {
    this.phase =
      this.bass =
      this.shimmer =
      this.energy =
      this.pulse =
      this.body =
        0;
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
      18,
      4,
    );
    this.shimmer = follow(
      this.shimmer,
      bounded(audio.treble + (audio.highAttack ?? 0) * 0.5),
      24,
      7,
    );
    this.energy = follow(this.energy, bounded(audio.rms), 3, 1);
    this.body = follow(this.body, bounded(audio.mid), 12, 3);
    // Latch one-frame transients and give each hit a musical release tail.
    this.pulse *= Math.exp(-delta * 4.5);
    this.pulse = Math.max(
      this.pulse,
      audio.kick ? 0.7 + bounded(audio.beat) * 0.3 : 0,
      bounded(audio.lowAttack ?? 0) * 0.85,
    );
    this.phase +=
      delta *
      this.params.speed *
      (1 + this.energy * 0.65 * this.params.reactivity);
    this.uniforms.uTime.value = this.phase;
    this.extra.uBreath.value =
      (this.bass * 0.8 + this.pulse * 0.2) * this.params.reactivity;
    this.extra.uShimmer.value = this.shimmer * this.params.reactivity;
    this.extra.uPulse.value = this.pulse * this.params.reactivity;
    this.extra.uBody.value = this.body * this.params.reactivity;
    this.extra.uEnergy.value = this.energy * this.params.reactivity;
    this.extra.uIntensity.value = this.params.intensity;
    this.extra.uHue.value = this.params.hue;
    this.extra.uDetail.value = Math.max(80, Math.min(180, this.params.detail));
  }
}
