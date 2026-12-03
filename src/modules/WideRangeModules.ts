import * as T from "three";
import type { AudioFrameData } from "../core/types";
import { common, FullscreenPass } from "../shaders/shared";
import { ShaderModule } from "./ShaderModule";

const header =
  common +
  `
uniform float uSpeed,uDetail,uIntensity,uHue,uReactivity,uAttack;
uniform vec4 uImpacts[32];
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
`;

const liquid =
  header +
  `
float height(vec2 p){
 float t=uTime*uSpeed;
 float drive=uReactivity;
 float bass=uBass*drive, mid=uMid*drive;
 p*=1.+bass*.3;
 p+=vec2(sin(p.y*4.+t),cos(p.x*5.-t))*(mid*.22+uAttack*drive*.16);
 float r=length(p-vec2(sin(t*.31),cos(t*.27))*.35);
 float spectrum=fft(clamp(r*.65,0.,1.))*drive;
 float scope=wave(clamp(p.x*.25+.5,0.,1.))*drive;
 return sin(p.x*5.+sin(p.y*4.+t*.5))*cos(p.y*5.-t*.6)*.12
 +sin(r*(16.+uDetail*10.)-t*3.)*(.035+bass*.22+spectrum*.12)
 +sin(length(p+vec2(.5,-.2))*22.-t*2.)*(.035+mid*.12)
 +scope*.16+sin(r*32.-t*4.)*uBeat*drive*.14;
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
 vec3 color=mix(vec3(.008,.025,.07),palette(uHue+.52+h*.8+uMid*uReactivity*.12)*.5,.35+.65*max(n.z,0.));
 color+=palette(uHue+.12)*caustic*.28+vec3(.65,.9,1.)*spec*(1.4+uTreble*uReactivity*3.+uAttack*uReactivity*2.);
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

const ink =
  header +
  `
float field(vec2 p){
 float value=0., amplitude=.5;
 for(int i=0;i<5;i++){
  value+=amplitude*sin(p.x+sin(p.y));
  p=rot(.8)*p*1.9+vec2(1.7,2.3);
  amplitude*=.5;
 }
 return value;
}
void main(){
 vec2 p=(vUv-.5)*vec2(uResolution.x/uResolution.y,1.)*3.;
 float t=uTime*uSpeed*.3;
 vec2 flow=vec2(field(p*uDetail+t),field(p*uDetail-vec2(t,1.2)));
 float f=field(p*2.*uDetail+flow*(2.+uBass*uReactivity*2.)+vec2(t,-t));
 f+=wave(clamp(vUv.x,0.,1.))*.2*uReactivity;
 float pigment=smoothstep(-.4,.6,f);
 vec3 paper=vec3(.91,.85,.72);
 vec3 dye=mix(vec3(.008,.012,.026),palette(uHue+f*.35+t*.06)*.6,pigment);
 vec3 color=mix(paper,dye,smoothstep(-.55,-.25,f));
 float vein=pow(.5+.5*sin(f*65.),24.);
 color+=palette(uHue+.1)*vein*.18*(1.+uTreble*uReactivity);
 gl_FragColor=vec4(color*uIntensity*(.8+uRms*uReactivity*.25),1.);
}`;

const sculpture =
  header +
  `
float shape(vec3 p){
 float t=uTime*uSpeed;
 float punch=min(1.5,uBeat*.65+uAttack*.85)*uReactivity;
 p.xz=rot(t*.35+uBass*uReactivity*.32)*p.xz;
 p.yz=rot(t*.23+uMid*uReactivity*.25)*p.yz;
 // A twisted, hollow octahedron with independently moving facets.
 p.xz=rot(p.y*(.5+uMid*uReactivity*1.25+punch*.35)*sin(t*.6))*p.xz;
 float outer=(dot(abs(p),vec3(1.))- (.8+uBass*uReactivity*.34+punch*.12))*.57735;
 float shell=abs(outer)-(.025+punch*.012);
 float slots=abs(sin((p.y+p.x*.3)*12.*uDetail+t+uMid*uReactivity*.7))-(.22+punch*.12);
 return max(shell,-slots*.07);
}
void main(){
 vec2 p=(vUv-.5)*vec2(uResolution.x/uResolution.y,1.);
 vec3 ro=vec3(0.,0.,2.6),rd=normalize(vec3(p*2.,-2.));
 float travel=0.; vec3 q=ro; float d=1.;
 for(int i=0;i<64;i++){
  q=ro+rd*travel;d=shape(q);
  if(d<.0015||travel>4.)break;
  travel+=max(d*.65,.002);
 }
 vec3 color=vec3(.008,.012,.025)+palette(uHue+.6)*.025*exp(-length(p)*4.);
 if(travel<4.&&d<.0015){
  vec2 e=vec2(.003,0.);
  vec3 n=normalize(vec3(shape(q+e.xyy)-shape(q-e.xyy),shape(q+e.yxy)-shape(q-e.yxy),shape(q+e.yyx)-shape(q-e.yyx)));
  float diffuse=max(dot(n,normalize(vec3(-1.,2.,3.))),0.);
  float rim=pow(1.-abs(dot(n,-rd)),3.);
  color=palette(uHue+q.y*.35+uTime*uSpeed*.025)*(.18+diffuse*.9);
  color+=palette(uHue+.3)*rim*(1.+uTreble*uReactivity*2.+uAttack*uReactivity*1.4);
  color+=palette(uHue+.12)*uBeat*uReactivity*.14;
 }
 gl_FragColor=vec4(color*uIntensity,1.);
}`;

const shockwaves =
  header +
  `
void main(){
 vec2 aspect=vec2(uResolution.x/uResolution.y,1.);
 vec2 p=(vUv-.5)*aspect;
 float t=uTime*uSpeed;
 vec3 color=vec3(.003,.008,.018);
 // Subtle standing waves keep the scene alive between percussion hits.
 float grid=sin(p.x*30.*uDetail+t)*sin(p.y*30.*uDetail-t);
 color+=palette(uHue+.55)*pow(abs(grid),16.)*.035;
 for(int i=0;i<32;i++){
  vec4 hit=uImpacts[i];
  float age=uTime-hit.z;
  if(hit.w>0.&&age>=0.&&age<4.){
   vec2 q=p-hit.xy*aspect;
   float radius=age*uSpeed*(.3+hit.w*.045);
   float dist=length(q)-radius;
   float width=.006+.012*age;
   float ring=exp(-abs(dist)/width);
   float wake=exp(-abs(dist+.055)/(.018+age*.01))*.4;
   wake+=exp(-abs(dist+.11)/(.014+age*.01))*.18;
   float fade=exp(-age*1.05)*hit.w*uReactivity;
   color+=palette(uHue+float(i)*.13+age*.08)*(ring+wake)*fade*2.;
  }
 }
 gl_FragColor=vec4(color*uIntensity,1.);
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
    uAttack: { value: 0 },
    uImpacts: {
      value: Array.from({ length: 32 }, () => new T.Vector4(0, 0, -10, 0)),
    },
    uSpeed: { value: 1 },
    uDetail: { value: 1 },
    uIntensity: { value: 1.3 },
    uHue: { value: 0 },
    uReactivity: { value: 1 },
  };
  constructor(
    readonly id: string,
    readonly name: string,
    private readonly effect:
      "liquid" | "terrain" | "particles" | "ink" | "sculpture" | "shockwaves",
  ) {
    super();
  }
  init(_renderer: T.WebGLRenderer, w: number, h: number) {
    this.pass = new FullscreenPass(
      { liquid, terrain, particles, ink, sculpture, shockwaves }[this.effect],
      { ...this.uniforms, ...this.extra },
    );
    this.resize(w, h);
  }
  private impactIndex = 0;
  private lastImpact = -10;
  private previousAttack = 0;
  private previousBeat = 0;
  private previousKick = false;
  private energy = 0;
  protected override onReset() {
    this.impactIndex = 0;
    this.lastImpact = -10;
    this.previousAttack = 0;
    this.previousBeat = 0;
    this.previousKick = false;
    this.energy = 0;
    this.extra.uImpacts.value.forEach((hit) => hit.set(0, 0, -10, 0));
  }
  override update(audio: AudioFrameData, time: number, dt: number) {
    super.update(audio, time, dt);
    const attack = Math.max(
      audio.lowAttack ?? 0,
      audio.midAttack ?? 0,
      audio.highAttack ?? 0,
    );
    this.extra.uAttack.value = attack;
    const energy = audio.bass * 0.65 + audio.rms * 0.35;
    const drop = energy > 0.48 && energy - this.energy > 0.22;
    // Detect fresh attacks even when the previous beat envelope is still high.
    const onset =
      (audio.kick && !this.previousKick) ||
      attack - this.previousAttack > 0.08 ||
      audio.beat - this.previousBeat > 0.18;
    const rolling =
      (attack > 0.22 || audio.beat > 0.65) && time - this.lastImpact > 0.24;
    if (
      this.effect === "shockwaves" &&
      (onset || rolling || drop) &&
      time - this.lastImpact > 0.065
    ) {
      const strength = Math.max(attack, audio.beat, audio.bass * 0.8);
      const count = drop ? 10 : strength > 0.7 ? 6 : 3;
      for (let n = 0; n < count; n++) {
        const index = this.impactIndex++;
        // Spread simultaneous hits around the whole pool instead of stacking one center.
        this.extra.uImpacts.value[index % 32].set(
          Math.sin(index * 2.39996) *
            (0.22 + 0.18 * Math.sin(index * 0.73) ** 2),
          Math.cos(index * 1.618) * 0.38,
          time,
          Math.min(2, 0.55 + strength * (drop ? 1.25 : 0.85)),
        );
      }
      this.lastImpact = time;
    }
    this.previousAttack = attack;
    this.previousBeat = audio.beat;
    this.previousKick = audio.kick;
    this.energy +=
      (energy - this.energy) * (1 - Math.exp(-Math.max(0, dt) * 4));
    this.extra.uSpeed.value = this.params.speed;
    this.extra.uDetail.value = this.params.detail;
    this.extra.uIntensity.value = this.params.intensity;
    this.extra.uHue.value = this.params.hue;
    this.extra.uReactivity.value = this.params.reactivity;
  }
}
