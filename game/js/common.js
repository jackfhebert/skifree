// Shared light, haze and noise, so snow, trees and buildings all sit in the same air.
import * as THREE from 'three';

export const LOD = { k: 1 };   // under 1 on slow computers: far things get simpler sooner
export const U = {
  sunDir: { value: new THREE.Vector3(0, 1, 0) },
  sunCol: { value: new THREE.Color(2.45, 2.18, 1.83) },
  skyCol: { value: new THREE.Color(0.50, 0.68, 1.05) },
  time: { value: 0 },
  sierra: { value: 0 },   // 1: deep blue California sky, dark pines with little snow on them, red-brown volcanic rock
  fineArea: { value: new THREE.Vector4(0, 0, 60, 0) },   // circle of fine snow near the skier: x, z, radius, on
  focus: { value: new THREE.Vector4(0, 0, 0, 0) },   // the skier, so trees in front of them can fade
};
export function setSun({ azimuth, altitude }) {
  const a = THREE.MathUtils.degToRad(azimuth), h = THREE.MathUtils.degToRad(altitude);
  U.sunDir.value.set(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
}

export const GLSL = /* glsl */`
uniform vec3 sunDir, sunCol, skyCol; uniform float time, sierra; uniform vec4 focus, fineArea;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return noise(p)*.5+noise(p*2.03+7.)*.25+noise(p*4.1+3.)*.125+noise(p*8.3)*.0625; }
vec3 skyColor(vec3 d){
  float h=max(d.y,0.), s=max(dot(d,sunDir),0.);
  vec3 c=mix(vec3(.66,.90,1.22),vec3(.055,.24,.80),pow(h,.45)); if(sierra>.5) c=mix(vec3(.30,.60,1.08),vec3(.002,.045,.30),pow(h,.40));
  return c+vec3(1.,.8,.55)*(pow(s,8.)*.18+pow(s,90.)*.35)*(1.-.45*sierra);
}
vec3 light(vec3 albedo, vec3 n, float sun){
  return albedo*(sunCol*max(dot(n,sunDir),0.)*sun + skyCol*(.62+.38*n.y)*.62 + vec3(.10,.10,.11));
}
vec3 haze(vec3 c, vec3 world){
  vec3 v=world-cameraPosition; float d=length(v); v/=d;
  float f=1.-exp(-pow(d*mix(1.25e-5,3.4e-5,sierra),1.25)); 
  return mix(c, skyColor(normalize(vec3(v.x,max(v.y,0.)*.5+.02,v.z)))*mix(mix(vec3(.95),vec3(.50,.66,.88),smoothstep(.03,.25,f)),vec3(.95),sierra), f);   // far forest goes deep blue
}`;

// Plain lit material (buildings, towers, chairs). Vertex colours; snow settles on upward faces.
export const litMaterial = (snow = 1) => new THREE.ShaderMaterial({
  uniforms: { ...U, snowAmt: { value: snow } }, vertexColors: true, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vN,vW,vC; void main(){ mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
    m=m*instanceMatrix;
    #endif
    vC=color; vN=mat3(m)*normal; vec4 w=m*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: GLSL + `varying vec3 vN,vW,vC; uniform float snowAmt; void main(){
    vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
    vec3 a=mix(vC,vec3(.93,.95,.98),smoothstep(.45,.7,n.y)*snowAmt);
    gl_FragColor=vec4(haze(light(a,n,1.),vW),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});

// Images are read through fetch + createImageBitmap so the exact pixel values are available.
export async function loadPixels(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close();
  return g.getImageData(0, 0, c.width, c.height);
}
export function dataTexture(img) {
  const t = new THREE.DataTexture(new Uint8Array(img.data.buffer), img.width, img.height, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}
export function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
