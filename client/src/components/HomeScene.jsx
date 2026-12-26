import { createRoot, extend } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, ClampToEdgeWrapping, Color, DataTexture, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh, PlaneGeometry, RGBAFormat, ShaderMaterial, Vector2 } from 'three'
import { coloursAt } from '../lib/field.js'
import { FOCAL, LIGHT, OTHERS, SHEET, TIMES, sharpness } from '../lib/home.js'

// Only the parts of three.js that are used here, so that the rest of it is never sent.
extend({ InstancedMesh, Mesh, ShaderMaterial, BoxGeometry, PlaneGeometry })

const TALL = 128
const MANY = TIMES.length
// All the skies in one small picture: across is the time, down is the height. The graphics card mixes the times by itself.
function skyTexture(part) {
  const data = new Uint8Array(MANY * TALL * 4)
  for (let time = 0; time < MANY; time++) {
    const colours = coloursAt(time, part)
    for (let y = 0; y < TALL; y++) {
      const at = (y / (TALL - 1)) * (colours.length - 1), i = Math.min(colours.length - 2, Math.floor(at))
      for (let ch = 0; ch < 3; ch++) data[(y * MANY + time) * 4 + ch] = colours[i][ch] + (colours[i + 1][ch] - colours[i][ch]) * (at - i)
      data[(y * MANY + time) * 4 + 3] = 255
    }
  }
  const map = new DataTexture(data, MANY, TALL, RGBAFormat)
  Object.assign(map, { minFilter: LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, needsUpdate: true })
  return map
}

const SKY = {
  vertexShader: 'varying vec2 at;void main(){at=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader: `precision highp float;
    varying vec2 at;uniform sampler2D above,below;uniform float time,ground,wide,fill;uniform vec2 lamp;uniform float shine;uniform vec2 mine;
    const vec3 WARM=vec3(1.,.79,.53);
    float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5;}
    void main(){
      float t=(time+.5)/${MANY}.;
      vec3 c=at.y<ground?texture2D(above,vec2(t,at.y/ground)).rgb:texture2D(below,vec2(t,(at.y-ground)/(1.-ground))).rgb;
      // The light in the student's glass warms the air around it, and the lamp warms the water.
      vec2 far=vec2((at.x-mine.x)*wide,at.y-mine.y);
      float near=fill*exp(-dot(far*vec2(1.5,1.),far*vec2(1.5,1.))*5.5);
      vec2 l=vec2((at.x-lamp.x)*wide,(at.y-lamp.y)*(at.y>ground?2.6:1.6));
      near+=shine*.3*exp(-dot(l,l)*16.);
      c+=WARM*near*.42*(1.-c);
      gl_FragColor=vec4(c+grain(gl_FragCoord.xy)/170.,1.);
    }`,
}

// One glass. `up` is 1 for the glass and -1 for its mirror in the water.
const GLASS = {
  vertexShader: `attribute vec4 counts;attribute float lit,there;
    varying vec2 at;varying float side,lightUp,far,shown;varying vec4 many;uniform float up;
    void main(){
      at=vec2(uv.x,position.y+.5);side=normal.x+2.*normal.y;lightUp=lit;many=counts;shown=there;
      vec4 p=instanceMatrix*vec4(position,1.);
      p.y*=up;
      vec4 seen=viewMatrix*p;far=-seen.z;
      gl_Position=projectionMatrix*seen;
    }`,
  fragmentShader: `precision highp float;
    varying vec2 at;varying float side,lightUp,far,shown;varying vec4 many;uniform float up,mirror;
    vec3 light(float y,float cool){vec3 a=mix(vec3(1.,.79,.53),vec3(.56,.70,.96),cool),b=mix(vec3(1.,.95,.86),vec3(.93,.96,1.),cool);return mix(a,b,smoothstep(0.,.62,y))-smoothstep(.7,1.,y)*vec3(0.,.04,.1)*(1.-cool);}
    void main(){
      float all=many.x+many.y+many.z+many.w,y=at.y;
      vec2 px=fwidth(at);
      vec3 colour=mix(vec3(.84,.90,1.),vec3(1.,.93,.81),smoothstep(.5,0.,y));
      float alpha=mix(.09,.26,abs(y-.5)*2.);
      float x=at.x,part=lightUp,cool=0.,gap=1.,flank=step(.5,abs(side));
      if(all>.5){
        // The sides of the glass belong to its first and its last light.
        float u=mix(at.x,side>0.?.999:.001,flank)*all,i=floor(u);x=fract(u);
        float d=fwidth(u);
        // From far away the lights of one PG run together, so nothing flickers.
        gap=mix(smoothstep(.09,.09+d,x)*smoothstep(.09,.09+d,1.-x),.82,smoothstep(.25,.6,d));gap=mix(gap,1.,flank);
        cool=step(many.x,i)*(1.-step(many.x+many.y,i));
        part=lightUp*(1.-.5*step(many.x+many.y,i)*(1.-step(many.x+many.y+many.z,i)))*(1.-step(many.x+many.y+many.z,i));
      }
      float edge=1.-smoothstep(0.,1.6,min(min(at.x,1.-at.x)/px.x,min(y,1.-y)/px.y));
      if(all>.5)edge=0.;
      alpha=max(alpha,edge*.62);colour=mix(colour,vec3(.95,.97,1.),edge);
      float on=step(.004,part)*(1.-smoothstep(part-px.y,part+px.y,y));
      // The upper edge of the light is its brightest line.
      float top=on*smoothstep(part-3.*px.y-.012,part,y)*step(part,.985);
      vec3 shine=light(y,cool)+top*.25;
      // Glass is brighter near its left and right edge, because light runs along them.
      shine-=.07*smoothstep(.28,.5,abs(x-.5))*(1.-cool);
      colour=mix(colour,shine,on);alpha=mix(alpha,.97,on);
      if(flank>.5){on=step(y,part)*step(.004,part);colour=mix(vec3(.80,.88,1.),light(y,cool)*.82,on);alpha=mix(all>.5?.12:.34,.95,on);}
      // The upper and the lower side are never seen, except the upper one from high above.
      if(abs(side)>1.5)alpha=side>0.?alpha*.8:0.;
      alpha*=gap*shown;
      alpha*=mix(.4,1.,smoothstep(75.,14.,far));
      if(up<0.)alpha*=mirror*smoothstep(.95,0.,y);
      if(alpha<.004)discard;
      gl_FragColor=vec4(colour,alpha);
    }`,
}

const DEEP = 0.14
function Glasses({ field, tools }) {
  const { places } = field
  // Far ones first, so that the near glass lies over them. The student's own glass is one of them, with other sizes.
  const all = useMemo(() => [...places.map((at, i) => ({ ...at, ...SHEET, i })), ...OTHERS.map((one) => ({ ...one, ...LIGHT, i: -2 })), { x: 0, z: 0, ...LIGHT, i: -1 }].sort((a, b) => a.z - b.z), [places])
  const [glass, water] = [useRef(null), useRef(null)]
  const geometry = useMemo(() => {
    const box = new BoxGeometry(1, 1, 1)
    box.setAttribute('counts', new InstancedBufferAttribute(new Float32Array(all.length * 4), 4))
    box.setAttribute('lit', new InstancedBufferAttribute(new Float32Array(all.length), 1))
    box.setAttribute('there', new InstancedBufferAttribute(new Float32Array(all.length).fill(1), 1))
    return box
  }, [all])
  const [front, mirror] = useMemo(() => [1, -1].map((up) => new ShaderMaterial({ ...GLASS, uniforms: { up: { value: up }, mirror: { value: 0.42 } }, transparent: true, depthWrite: false, depthTest: false, side: up > 0 ? 0 : 1 })), [])
  useLayoutEffect(() => {
    const m = new Matrix4()
    all.forEach(({ x, z, wide, tall }, n) => {
      m.makeScale(wide, tall, DEEP).setPosition(x, tall / 2, z - DEEP / 2)
      glass.current.setMatrixAt(n, m); water.current.setMatrixAt(n, m)
    })
    const { counts, lit, there } = geometry.attributes
    let shown = null
    tools.glasses = ({ now, own, examples, lit: lamp }, reveal) => {
      const example = now.all > 0
      if (shown !== example) {
        all.forEach(({ i, counts: other }, n) => counts.setXYZW(n, ...((i < 0 ? other : example ? examples[i] : own[i]) ?? [0, 0, 0, 0])))
        counts.needsUpdate = true
        shown = example
      }
      all.forEach(({ i }, n) => { if (i === -2) there.array[n] = now.row; lit.array[n] = i === -2 ? now.row : i < 0 ? now.fill : example ? reveal(places[i], now.all) : own[i] ? 1 : lamp[i] * 0.85 })
      lit.needsUpdate = there.needsUpdate = true
      // Words stand in the water under the row of lights, so its mirror is weaker.
      mirror.uniforms.mirror.value = 0.42 - 0.2 * now.row
    }
    return () => { geometry.dispose(); front.dispose(); mirror.dispose() }
  }, [all])
  return (
    <>
      <instancedMesh ref={water} args={[geometry, mirror, all.length]} renderOrder={1} frustumCulled={false} />
      <instancedMesh ref={glass} args={[geometry, front, all.length]} renderOrder={2} frustumCulled={false} />
    </>
  )
}

function Sky({ tools }) {
  const material = useMemo(() => new ShaderMaterial({
    ...SKY, depthTest: false, depthWrite: false,
    uniforms: { above: { value: skyTexture(0) }, below: { value: skyTexture(1) }, time: { value: 0 }, ground: { value: 0.6 }, wide: { value: 1 }, fill: { value: 0 }, lamp: { value: new Vector2() }, shine: { value: 0 }, mine: { value: new Vector2() } },
  }), [])
  useLayoutEffect(() => {
    tools.sky = material.uniforms
    return () => { material.uniforms.above.value.dispose(); material.uniforms.below.value.dispose(); material.dispose() }
  }, [])
  return <mesh frustumCulled={false} renderOrder={0} material={material}><planeGeometry args={[2, 2]} /></mesh>
}

// Puts the 3D picture on this canvas, and gives { draw, resize, end }. It draws only when it is told to.
export async function start(canvas, field, reveal, onLost) {
  const tools = {}
  const root = createRoot(canvas)
  const size = () => ({ width: field.size.width, height: field.size.height, top: 0, left: 0 })
  let easy = 1
  const scale = () => Math.max(0.6, sharpness(field.size, 1.8) * easy)
  const settings = () => ({ frameloop: 'never', dpr: scale(), size: size(), flat: true, linear: true, gl: { antialias: scale() < 1.5, alpha: false, powerPreference: 'low-power', stencil: false, depth: false }, camera: { near: 0.3, far: 140, position: [0, 1, 14] } })
  await root.configure(settings())
  const store = root.render(<><Sky tools={tools} /><Glasses field={field} tools={tools} /></>)
  await new Promise((done) => { const look = () => (tools.sky && tools.glasses ? done() : requestAnimationFrame(look)); look() })
  const lost = (e) => { e.preventDefault(); onLost() }
  canvas.addEventListener('webglcontextlost', lost)
  const { gl, scene, camera } = store.getState()
  gl.setClearColor(new Color(0, 0, 0))
  const draw = () => {
    const { now, size: { width, height }, lamp, at } = field
    const wide = width / height
    // No turning and no tilting: the horizon is moved inside the picture instead, so every glass stands straight, like in the flat one.
    camera.rotation.set(0, 0, 0)
    camera.position.set(-((now.x - 0.5) * wide * now.z) / FOCAL, now.y, now.z)
    camera.projectionMatrix.set((2 * FOCAL) / wide, 0, 0, 0, 0, 2 * FOCAL, 2 * now.ground - 1, 0, 0, 0, -1, -0.6, 0, 0, -1, 0)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const { sky } = tools
    Object.assign(sky.time, { value: now.time }); sky.ground.value = now.ground; sky.wide.value = wide
    sky.fill.value = now.fill * (1 - now.all) * Math.min(1, 5 / now.z)
    sky.lamp.value.set(lamp.x, lamp.y); sky.shine.value = Math.max(0, 1 - Math.max(0, at - 0.45) / 0.5)
    sky.mine.value.set(now.x, now.ground + (FOCAL * (now.y - LIGHT.tall * 0.55)) / now.z)
    tools.glasses(field, reveal)
    gl.render(scene, camera)
  }
  // The graphics card gets everything ready beside the page, so the first picture does not hold anybody up.
  await gl.compileAsync(scene, camera)
  // The time of one picture, in ms. The page goes on while the graphics card works: it is only asked now and then if it is done.
  const done = async () => {
    const c = gl.getContext(), sign = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0), from = performance.now()
    c.flush()
    while (c.clientWaitSync(sign, 0, 0) === c.TIMEOUT_EXPIRED && performance.now() - from < 500) await new Promise((go) => setTimeout(go, 2))
    c.deleteSync(sign)
  }
  // The first one also sends everything to the graphics card, so it does not count.
  const takes = async () => { draw(); await done(); const from = performance.now(); draw(); draw(); await done(); return (performance.now() - from) / 2 }
  return {
    draw, takes,
    resize: () => { store.getState().setSize(field.size.width, field.size.height); store.getState().setDpr(scale()); draw() },
    // Half as sharp is four times less work. Gives false when it is as low as it should go.
    easier: () => { if (easy < 0.6) return false; easy *= 0.7; store.getState().setDpr(scale()); return true },
    end: () => { canvas.removeEventListener('webglcontextlost', lost); root.unmount() },
  }
}
