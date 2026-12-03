import * as T from "three";
import type { AudioFrameData } from "../core/types";
import { common, FullscreenPass, target } from "../shaders/shared";
import { ShaderModule } from "./ShaderModule";

const fragment =
  common +
  `
uniform sampler2D uFeedback;
uniform float uMode,uPersistence,uWarp,uSpeed,uIntensity,uHue,uReactivity;
void main(){
 vec2 aspect=vec2(uResolution.x/uResolution.y,1.);
 vec2 p=(vUv-.5)*aspect;
 float r=length(p), a=atan(p.y,p.x), t=uTime*uSpeed;
 // A cosine lookup joins both ends of the audio data continuously around the ring.
 float angularAudio=.5+.5*cos(a);
 float bass=uBass*uReactivity, mid=uMid*uReactivity;
 float dt=clamp(uDelta,0.,.1);
 // Slowly changing vector fields stretch the previous frame into liquid trails.
 vec2 q=p;
 if(uMode<.5){
   q=rot(dt*(.18+uWarp*.45*sin(r*5.-t*.4)+mid*.35))*p;
   q*=exp(-dt*(.22+bass*.22));
   q+=dt*uWarp*.035*vec2(sin(p.y*9.+t),cos(p.x*8.-t));
 }else if(uMode<1.5){
   q=rot(dt*(.12+uWarp*sin(r*8.-t*.3)))*p;
   q*=exp(dt*.12*sin(a*6.+t*.25));
   q+=dt*uWarp*.05*vec2(sin(p.y*12.+t*.4),sin(p.x*12.-t*.4));
 }else{
   q+=dt*(.06+.16*uWarp)*vec2(sin(p.y*6.+t*.35)+cos(p.x*4.-t*.3),cos(p.x*6.-t*.4)-sin(p.y*5.+t*.2));
   q=rot(dt*.07)*q;
 }
 vec2 uv=q/aspect+.5;
 // Black outside the frame prevents bright edge pixels smearing into borders.
 vec3 previous=texture2D(uFeedback,clamp(uv,0.,1.)).rgb;
 previous*=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
 float decay=pow(uPersistence,dt*60.);
 previous=mix(previous,previous.gbr,dt*.12);
 float px=1./uResolution.y;
 float path, accent;
 if(uMode<.5){
   float scope=wave(angularAudio)*uReactivity;
   path=r-(.25+.065*sin(a*3.+t*.65)+scope*.085+bass*.09);
   accent=exp(-abs(r-(.43+.04*sin(a*5.-t*.4)+fft(angularAudio)*.1*uReactivity))*90.)*.5;
 }else if(uMode<1.5){
   float folded=abs(mod(a+PI/6.,PI/3.)-PI/6.);
   vec2 k=vec2(cos(folded),sin(folded))*r;
   path=k.y-.09-.07*sin(k.x*14.-t)-wave(clamp(k.x,0.,1.))*.07*uReactivity;
   accent=exp(-abs(r-(.34+.08*cos(a*6.+t*.5)+bass*.07))*100.)*.55;
 }else{
   float field=sin(p.x*7.+sin(p.y*5.+t*.4))+cos(p.y*8.-sin(p.x*4.-t*.3));
   path=(field-sin(t*.5)*.65)*.10;
   accent=exp(-abs(r-(.23+wave(angularAudio)*.10*uReactivity+bass*.08))*85.)*.45;
 }
 float width=clamp(fwidth(path),px,px*4.);
 float line=1.-smoothstep(.001,.001+width*1.4,abs(path));
 float glow=exp(-abs(path)*55.)*.18;
 vec3 ink=palette(uHue+t*.025+r*.5+sin(a)*.25)*(line+glow);
 ink+=palette(uHue+.4-r*.4+t*.018)*accent;
 ink*=uIntensity*(.45+uRms*uReactivity+uBeat*uReactivity*.15);
 vec3 color=previous*decay+ink*(1.-decay)*2.8;
 color*=exp(-dt*.35*smoothstep(.45,1.2,r));
 gl_FragColor=vec4(min(color,vec3(12.)),1.);
}`;

/** Original feedback presets inspired by classic music visualizers. */
export class MilkdropModule extends ShaderModule {
  params = {
    persistence: 0.96,
    warp: 0.65,
    speed: 1,
    intensity: 1.3,
    hue: 0,
    reactivity: 1,
  };
  controls = {
    persistence: { min: 0.8, max: 0.99, step: 0.001, label: "Trail retention" },
    warp: { min: 0, max: 2, step: 0.01 },
    speed: { min: 0.1, max: 3, step: 0.01 },
    intensity: { min: 0.1, max: 3, step: 0.01 },
    hue: { min: 0, max: 1, step: 0.01 },
    reactivity: { min: 0, max: 2, step: 0.01, label: "Audio response" },
  };
  private renderer!: T.WebGLRenderer;
  private history!: T.WebGLRenderTarget;
  private next!: T.WebGLRenderTarget;
  private copy!: FullscreenPass;
  private extra = {
    uFeedback: { value: null as T.Texture | null },
    uMode: { value: 0 },
    uPersistence: { value: 0.96 },
    uWarp: { value: 0.65 },
    uSpeed: { value: 1 },
    uIntensity: { value: 1.3 },
    uHue: { value: 0 },
    uReactivity: { value: 1 },
  };
  constructor(
    readonly id: string,
    readonly name: string,
    mode: number,
  ) {
    super();
    this.extra.uMode.value = mode;
  }
  init(renderer: T.WebGLRenderer, w: number, h: number) {
    this.renderer = renderer;
    this.pass = new FullscreenPass(fragment, {
      ...this.uniforms,
      ...this.extra,
    });
    this.copy = new FullscreenPass(
      "varying vec2 vUv;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,vUv);}",
      { image: { value: null } },
    );
    this.history = target(w, h);
    this.next = target(w, h);
    super.resize(w, h);
    this.onReset();
  }
  protected override onReset() {
    if (!this.history) return;
    const saved = this.renderer.getRenderTarget();
    const color = this.renderer.getClearColor(new T.Color());
    const alpha = this.renderer.getClearAlpha();
    this.renderer.setClearColor(0, 1);
    for (const buffer of [this.history, this.next]) {
      this.renderer.setRenderTarget(buffer);
      this.renderer.clear();
    }
    this.renderer.setClearColor(color, alpha);
    this.renderer.setRenderTarget(saved);
  }
  override update(audio: AudioFrameData, time: number, dt: number) {
    super.update(audio, time, dt);
    this.extra.uPersistence.value = this.params.persistence;
    this.extra.uWarp.value = this.params.warp;
    this.extra.uSpeed.value = this.params.speed;
    this.extra.uIntensity.value = this.params.intensity;
    this.extra.uHue.value = this.params.hue;
    this.extra.uReactivity.value = this.params.reactivity;
  }
  override render(renderer: T.WebGLRenderer, output: T.WebGLRenderTarget) {
    this.extra.uFeedback.value = this.history.texture;
    this.pass.render(renderer, this.next);
    [this.history, this.next] = [this.next, this.history];
    this.copy.material.uniforms.image.value = this.history.texture;
    this.copy.render(renderer, output);
  }
  override resize(w: number, h: number) {
    super.resize(w, h);
    if (
      !this.history ||
      (this.history.width === w && this.history.height === h)
    )
      return;
    const saved = this.renderer.getRenderTarget();
    this.next.setSize(w, h);
    this.copy.material.uniforms.image.value = this.history.texture;
    this.copy.render(this.renderer, this.next);
    this.history.setSize(w, h);
    [this.history, this.next] = [this.next, this.history];
    this.renderer.setRenderTarget(saved);
  }
  override dispose() {
    super.dispose();
    this.history.dispose();
    this.next.dispose();
    this.copy.dispose();
  }
}
