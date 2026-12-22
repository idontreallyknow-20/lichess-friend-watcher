import { useEffect, useRef } from 'react';

export type Mood = 'idle' | 'playing' | 'online' | 'offline' | 'tilting';

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
uniform vec2 r;uniform float t,power,day;uniform vec3 a,b,ground;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,k=.5;for(int i=0;i<4;i++){v+=k*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;k*=.5;}return v;}
void main(){
vec2 u=gl_FragCoord.xy/r;float s=r.x/r.y;vec2 p=vec2(u.x*s,u.y);
// a curtain of light: a wandering edge that is sharp below and long above
float w=fbm(vec2(p.x*.75+t*.035,t*.05));
float e=.12+.62*w+.10*sin(p.x*1.7+t*.11);
float d=u.y-e;
float body=smoothstep(-.10,.05,d)*exp(-max(d,0.)*2.7);
float ray=.62+.75*fbm(vec2(p.x*5.5+w*3.+t*.06,u.y*.45-t*.03));
float second=smoothstep(-.22,.2,d+.22)*exp(-max(d+.22,0.)*2.1)*fbm(vec2(p.x*1.1-t*.04,t*.03+9.));
float l=(body*ray*.95+second*.7)*power;
vec3 c=mix(a,b,clamp(d*1.7+.25*fbm(p*1.3+t*.02),0.,1.));
vec3 o=day>.5?mix(ground,mix(c,vec3(1.),.12),clamp(l*.62,0.,.8)):ground+c*l*.72+c*c*l*l*.22;
o+=(h(gl_FragCoord.xy+t)-.5)/180.;
gl_FragColor=vec4(o,1.);}`;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** What the light says. The page is lit by whatever the player is doing. */
const LIGHT: Record<Exclude<Mood, 'idle'>, { a: string; b: string; power: number }> = {
  playing: { a: '#35f2a0', b: '#0e8fb8', power: 1 },
  online: { a: '#5cb4ff', b: '#4a48e0', power: 0.72 },
  offline: { a: '#5d6f8c', b: '#2a3350', power: 0.42 },
  tilting: { a: '#ff7a3d', b: '#d0214f', power: 1 },
};

export function Sky({ mood, glow, ground, day }: { mood: Mood; glow: [string, string]; ground: string; day: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const want = mood === 'idle' ? { a: glow[0], b: glow[1], power: 0.86 } : LIGHT[mood];
  const aim = useRef({ a: rgb(want.a), b: rgb(want.b), power: want.power, ground: rgb(ground), day });
  aim.current = { a: rgb(want.a), b: rgb(want.b), power: want.power, ground: rgb(ground), day };

  useEffect(() => {
    const cv = canvas.current;
    const gl = cv?.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!cv || !gl) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const u = { r: at('r'), t: at('t'), a: at('a'), b: at('b'), power: at('power'), ground: at('ground'), day: at('day') };

    const now = { ...aim.current };
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    const size = () => {
      // It is all soft, so a third of the pixels is plenty.
      cv.width = Math.max(1, Math.round(cv.clientWidth / 3));
      cv.height = Math.max(1, Math.round(cv.clientHeight / 3));
      gl.viewport(0, 0, cv.width, cv.height);
    };
    const mix = (from: number[], to: number[], k: number) => from.map((v, i) => v + (to[i] - v) * k);
    const draw = (ms: number) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || ms - last < 32) return;
      const k = last ? 1 - Math.exp(-(ms - last) / 700) : 1;
      last = ms;
      const to = aim.current;
      now.a = mix(now.a, to.a, k);
      now.b = mix(now.b, to.b, k);
      now.ground = mix(now.ground, to.ground, k);
      now.power += (to.power - now.power) * k;
      gl.uniform2f(u.r, cv.width, cv.height);
      gl.uniform1f(u.t, still ? 40 : 40 + ms / 1000);
      gl.uniform3fv(u.a, now.a);
      gl.uniform3fv(u.b, now.b);
      gl.uniform3fv(u.ground, now.ground);
      gl.uniform1f(u.power, now.power);
      gl.uniform1f(u.day, to.day ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    size();
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', size);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
    };
  }, []);

  return <canvas ref={canvas} className="sky" aria-hidden="true" />;
}
