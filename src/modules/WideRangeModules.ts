import * as T from "three";
import type { AudioFrameData } from "../core/types";
import { common, FullscreenPass } from "../shaders/shared";
import { ShaderModule } from "./ShaderModule";

const header =
  common +
  `
uniform float uSpeed,uDetail,uIntensity,uHue,uReactivity;
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
`;

const liquid =
  header +
  `
float height(vec2 p){
 float t=uTime*uSpeed;
 float r=length(p-vec2(sin(t*.31),cos(t*.27))*.35);
 return sin(p.x*5.+sin(p.y*4.+t*.5))*cos(p.y*5.-t*.6)*.12
 +sin(r*(16.+uDetail*10.)-t*3.)*(.035+uBass*uReactivity*.06)
 +sin(length(p+vec2(.5,-.2))*22.-t*2.)*.035;
}
void main(){
 vec2 p=(vUv-.5)*vec2(uResolution.x/uResolution.y,1.)*2.;
 float e=.004;
 float h=height(p);
 vec3 n=normalize(vec3((height(p-vec2(e,0.))-height(p+vec2(e,0.)))/(2.*e),
 (height(p-vec2(0.,e))-height(p+vec2(0.,e)))/(2.*e),1.));
 vec3 light=normalize(vec3(-.4,.6,1.));
 float spec=pow(max(dot(reflect(-light,n),vec3(0.,0.,1.)),0.),36.);
 float caustic=pow(.5+.5*sin((p.x+p.y+n.x*.2+n.y*.3)*24.*uDetail),12.);
 vec3 color=mix(vec3(.008,.025,.07),palette(uHue+.52+h*.8)*.5,.35+.65*max(n.z,0.));
 color+=palette(uHue+.12)*caustic*.28+vec3(.65,.9,1.)*spec*(1.4+uTreble*uReactivity);
 color*=uIntensity*(.65+uRms*uReactivity*.7);
 color*=1.-smoothstep(.3,1.8,length(p))*.6;
 gl_FragColor=vec4(color,1.);
}`;

const terrain =
  header +
  `
void main(){
 vec2 p=(vUv-.5)*vec2(uResolution.x/uResolution.y,1.);
 float t=uTime*uSpeed;
 vec3 color=vec3(.008,.005,.025);
 // Project many independent terrain cross-sections; nearer rows occlude distant ones.
 for(int i=0;i<48;i++){
  float z=1.+float(47-i)*.22;
  float travel=z+t*.65;
  float x=p.x*z*2.;
  float h=sin(x*1.5+sin(travel*.9))*cos(travel*.7)*.22;
  h+=sin(x*3.1-travel)*.09*uDetail;
  h+=fft(clamp(abs(x)*.13,0.,1.))*uReactivity*.45;
  float y=(h-.8)/z+.17;
  float d=p.y-y;
  float width=max(fwidth(d),1./uResolution.y);
  float line=1.-smoothstep(width,width*2.2,abs(d));
  float vertical=pow(.5+.5*cos(x*9.*uDetail),28.);
  float body=1.-smoothstep(0.,width*2.,d);
  color=mix(color,vec3(.008,.004,.022),body*.92);
  color+=palette(uHue+z*.025+t*.012)*(line+vertical*body*.12)*exp(-z*.06)*(.7+uBass*uReactivity);
 }
 float sun=length((p-vec2(.0,.24))*vec2(1.,1.));
 float disc=1.-smoothstep(.095,.098,sun);
 float stripes=smoothstep(.2,.3,sin(p.y*240.));
 color+=palette(uHue+.13)*disc*stripes*.6*step(.16,p.y);
 gl_FragColor=vec4(color*uIntensity,1.);
}`;

const particles =
  header +
  `
void main(){
 vec2 p=(vUv-.5)*vec2(uResolution.x/uResolution.y,1.);
 float t=uTime*uSpeed;
 vec3 color=vec3(.002,.004,.012);
 // Analytic orbits keep particles deterministic across seeking and video exports.
 for(int i=0;i<96;i++){
  float k=float(i), seed=hash(k+1.);
  float angle=k*2.39996+t*(.12+seed*.22);
  float radius=.08+sqrt((k+.5)/96.)*.61;
  radius*=1.+uBass*uReactivity*.18*sin(k*.7+t);
  vec3 pos=vec3(cos(angle)*radius,sin(angle)*radius,sin(angle*.7+k)*.5);
  pos.xz=rot(t*.17)*pos.xz;
  pos.yz=rot(.6+sin(t*.13)*.35)*pos.yz;
  float depth=1.3+pos.z;
  vec2 center=pos.xy/depth;
  float size=(.0025+.004*seed)*uDetail/depth;
  float d=length(p-center);
  float core=1.-smoothstep(size,size+1./uResolution.y,d);
  float halo=exp(-d/max(size*3.,.001))*.24;
  float spectrum=fft(seed)*uReactivity;
  color+=palette(uHue+seed*.6+t*.015)*(core*1.8+halo)*(.45+spectrum+uTreble*uReactivity*.5);
 }
 color*=uIntensity*(.65+uRms*uReactivity*.5);
 gl_FragColor=vec4(color,1.);
}`;

export class WideRangeModule extends ShaderModule {
  params = { speed: 1, detail: 1, intensity: 1.3, hue: 0, reactivity: 1 };
  controls = {
    speed: { min: 0.1, max: 3, step: 0.01 },
    detail: { min: 0.5, max: 2, step: 0.01 },
    intensity: { min: 0.1, max: 3, step: 0.01 },
    hue: { min: 0, max: 1, step: 0.01 },
    reactivity: { min: 0, max: 2, step: 0.01, label: "Audio response" },
  };
  private extra = {
    uSpeed: { value: 1 },
    uDetail: { value: 1 },
    uIntensity: { value: 1.3 },
    uHue: { value: 0 },
    uReactivity: { value: 1 },
  };
  constructor(
    readonly id: string,
    readonly name: string,
    private readonly effect: "liquid" | "terrain" | "particles",
  ) {
    super();
  }
  init(_renderer: T.WebGLRenderer, w: number, h: number) {
    this.pass = new FullscreenPass(
      { liquid, terrain, particles }[this.effect],
      { ...this.uniforms, ...this.extra },
    );
    this.resize(w, h);
  }
  override update(audio: AudioFrameData, time: number, dt: number) {
    super.update(audio, time, dt);
    this.extra.uSpeed.value = this.params.speed;
    this.extra.uDetail.value = this.params.detail;
    this.extra.uIntensity.value = this.params.intensity;
    this.extra.uHue.value = this.params.hue;
    this.extra.uReactivity.value = this.params.reactivity;
  }
}
