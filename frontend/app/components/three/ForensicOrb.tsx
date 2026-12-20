'use client';

/**
 * "Forensic Orb": a particle sphere split down the middle, mirroring the SynthScope logo.
 *  - Left hemisphere: authentic. Ordered round particles in cyan.
 *  - Right hemisphere: synthetic. Particles snap to a pixel grid and drift
 *    apart as red square "pixels", like a face dissolving into data.
 *  - A horizontal scan plane sweeps up and down, flaring particles as it passes.
 * Wrapped by an icosahedron wireframe, orbit rings with travelling nodes, and a starfield.
 *
 * Performance:
 *  - All particle motion runs in the vertex shader (no per-frame JS loops over points).
 *  - Particle count scales with screen size; DPR is capped and drops automatically if FPS sags.
 *  - Rendering stops when the canvas is off-screen or the tab is hidden.
 * Theming:
 *  - Dark: additive glow. Light: normal blending with deeper, saturated colours.
 */

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useTheme, type Theme } from '../ui/useTheme';

const PALETTE = {
  dark: {
    real: '#22d3ee',
    fake: '#ff3b5c',
    flare: '#ffffff',
    ring: '#ffffff',
    shell: 0.16,
    stars: '#c7d2fe',
    starsOpacity: 0.55,
    blending: THREE.AdditiveBlending,
    orbitOpacity: 0.35,
  },
  light: {
    real: '#0891b2',
    fake: '#e11d48',
    flare: '#0b1020',
    ring: '#0b1020',
    shell: 0.22,
    stars: '#94a3b8',
    starsOpacity: 0.45,
    blending: THREE.NormalBlending,
    orbitOpacity: 0.45,
  },
} as const;

const ORB_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uScan;
  uniform float uPixelRatio;
  attribute float aRand;
  varying float vSide;
  varying float vGlow;
  varying float vRand;

  void main() {
    vec3 p = position;
    float wave = sin(p.y * 3.2 + uTime * 1.3) * 0.12;
    float side = smoothstep(-0.18, 0.22, p.x + wave);

    // synthetic side: dissolve outward + pixel-snap
    float pulse = 0.55 + 0.45 * sin(uTime * 0.9 + aRand * 6.2831);
    float drift = side * pulse * aRand;
    p += normalize(p) * drift * 0.75;
    p.x += drift * 0.9;
    vec3 snapped = floor(p * 7.0 + 0.5) / 7.0;
    p = mix(p, snapped, side * 0.85);

    // scan plane glow
    float glow = exp(-abs(p.y - uScan) * 9.0);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = 2.4 + glow * 5.0 + side * aRand * 4.5;
    gl_PointSize = size * uPixelRatio * (6.0 / -mv.z);

    vSide = side;
    vGlow = glow;
    vRand = aRand;
  }
`;

const ORB_FRAG = /* glsl */ `
  uniform vec3 uReal;
  uniform vec3 uFake;
  uniform vec3 uFlare;
  uniform float uAlpha;
  varying float vSide;
  varying float vGlow;
  varying float vRand;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    // round dots on the authentic side, square pixels on the synthetic side
    float roundMask = 1.0 - smoothstep(0.35, 0.5, length(uv));
    float squareMask = 1.0 - smoothstep(0.42, 0.5, max(abs(uv.x), abs(uv.y)));
    float mask = mix(roundMask, squareMask, step(0.5, vSide));
    if (mask < 0.01) discard;

    vec3 col = mix(uReal, uFake, vSide);
    col = mix(col, uFlare, vGlow * 0.8);
    float alpha = mask * (0.55 + 0.45 * vRand) * (0.75 + vGlow) * uAlpha;
    gl_FragColor = vec4(col, alpha);
  }
`;

function fibonacciSphere(n: number, radius: number) {
  const pos = new Float32Array(n * 3);
  const rand = new Float32Array(n);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const rr = radius * (0.92 + Math.random() * 0.12);
    pos[i * 3] = Math.cos(theta) * r * rr;
    pos[i * 3 + 1] = y * rr;
    pos[i * 3 + 2] = Math.sin(theta) * r * rr;
    rand[i] = Math.random();
  }
  return { pos, rand };
}

function Orb({ count, theme }: { count: number; theme: Theme }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const pts = useRef<THREE.Points>(null);
  const gl = useThree((s) => s.gl);
  const pal = PALETTE[theme];

  const geometry = useMemo(() => {
    const { pos, rand } = fibonacciSphere(count, 1.55);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
    return g;
  }, [count]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScan: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uReal: { value: new THREE.Color(pal.real) },
      uFake: { value: new THREE.Color(pal.fake) },
      uFlare: { value: new THREE.Color(pal.flare) },
      uAlpha: { value: theme === 'light' ? 0.95 : 1 },
    }),
    [gl, pal, theme]
  );

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const m = mat.current;
    if (m) {
      m.uniforms.uTime.value = t;
      m.uniforms.uScan.value = Math.sin(t * 0.7) * 1.7;
      m.uniforms.uPixelRatio.value = state.viewport.dpr;
    }
    if (pts.current) pts.current.rotation.y = t * 0.12;
  });

  return (
    <points ref={pts} geometry={geometry}>
      <shaderMaterial
        key={theme}
        ref={mat}
        vertexShader={ORB_VERT}
        fragmentShader={ORB_FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={pal.blending}
      />
    </points>
  );
}

function ScanRing({ theme }: { theme: Theme }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const y = Math.sin(state.clock.elapsedTime * 0.7) * 1.7;
    if (ref.current) {
      ref.current.position.y = y;
      ref.current.scale.setScalar(Math.sqrt(Math.max(0.05, 1.75 * 1.75 - y * y)));
    }
  });
  return (
    <mesh ref={ref} rotation-x={Math.PI / 2}>
      <torusGeometry args={[1, 0.006, 6, 120]} />
      <meshBasicMaterial key={theme} color={PALETTE[theme].ring} transparent opacity={theme === 'light' ? 0.55 : 0.7} />
    </mesh>
  );
}

function Shell({ theme }: { theme: Theme }) {
  const ref = useRef<THREE.LineSegments>(null);
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.25, 1)), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y -= dt * 0.06;
      ref.current.rotation.x += dt * 0.025;
    }
  });
  return (
    <lineSegments ref={ref} geometry={geo}>
      <lineBasicMaterial key={theme} color={PALETTE[theme].fake} transparent opacity={PALETTE[theme].shell} />
    </lineSegments>
  );
}

function OrbitRing({
  radius,
  tilt,
  speed,
  color,
  theme,
}: {
  radius: number;
  tilt: [number, number, number];
  speed: number;
  color: string;
  theme: Theme;
}) {
  const node = useRef<THREE.Group>(null);
  useFrame((state) => {
    const a = state.clock.elapsedTime * speed;
    node.current?.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
  });
  return (
    <group rotation={tilt}>
      <mesh rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius, 0.004, 6, 140]} />
        <meshBasicMaterial key={theme} color={color} transparent opacity={PALETTE[theme].orbitOpacity} />
      </mesh>
      <group ref={node}>
        <mesh>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshBasicMaterial color={PALETTE[theme].ring} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.13, 12, 12]} />
          <meshBasicMaterial key={theme} color={color} transparent opacity={0.3} />
        </mesh>
      </group>
    </group>
  );
}

function Starfield({ count, theme }: { count: number; theme: Theme }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 7 + Math.random() * 10;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      p[i * 3] = r * Math.sin(ph) * Math.cos(th);
      p[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      p[i * 3 + 2] = r * Math.cos(ph);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  }, [count]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.01;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial
        key={theme}
        size={0.035}
        color={PALETTE[theme].stars}
        transparent
        opacity={PALETTE[theme].starsOpacity}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

/** Leans the whole rig toward the pointer (smoothed). Listens on window so overlays don't block it. */
function PointerRig({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const ptr = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      ptr.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      ptr.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);
  useFrame((state, dt) => {
    if (!g.current) return;
    const k = 1 - Math.pow(0.001, dt); // frame-rate independent smoothing
    g.current.rotation.y += (ptr.current.x * 0.45 - g.current.rotation.y) * k;
    g.current.rotation.x += (-ptr.current.y * 0.3 - g.current.rotation.x) * k;
    g.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.08;
  });
  return <group ref={g}>{children}</group>;
}

/**
 * Lowers the pixel ratio (one step at a time) if the frame rate stays low.
 * Only ever steps down, so it can never oscillate and trigger repeated buffer resizes.
 */
function AdaptiveQuality({ maxDpr }: { maxDpr: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const acc = useRef({ t: 0, n: 0, dpr: maxDpr, warm: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    a.t += dt;
    a.n += 1;
    if (a.t < 2) return;
    const fps = a.n / a.t;
    a.t = 0;
    a.n = 0;
    if (a.warm++ < 1) return; // ignore the first window (shader compile, page load)
    if (fps < 40 && a.dpr > 0.75) {
      a.dpr = Math.max(0.75, +(a.dpr - 0.25).toFixed(2));
      setDpr(a.dpr);
    }
  });
  return null;
}

export default function ForensicOrb({
  className = '',
  density = 1,
}: {
  className?: string;
  /** 0.5 = lighter variant for small panels */
  density?: number;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const [visible, setVisible] = useState(true);
  const [reduce, setReduce] = useState(false);
  const [small, setSmall] = useState(false);

  useEffect(() => {
    setReduce(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    setSmall(window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4);
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const scale = density * (small ? 0.45 : 1);
  const count = Math.round(4200 * scale);
  const maxDpr = small ? 1.25 : 1.5;

  return (
    <div ref={wrap} className={className} aria-hidden>
      <Canvas
        dpr={[0.75, maxDpr]}
        camera={{ position: [0, 0, 7.8], fov: 45 }}
        gl={{ antialias: false, alpha: true, powerPreference: 'high-performance', stencil: false, depth: false }}
        frameloop={reduce ? 'demand' : visible ? 'always' : 'never'}
        // Don't re-measure on scroll: the hero moves this canvas with a scroll parallax,
        // which would otherwise trigger a costly drawing-buffer resize every frame.
        resize={{ scroll: false, debounce: { scroll: 0, resize: 150 } }}
        style={{ background: 'transparent' }}
      >
        <AdaptiveQuality maxDpr={maxDpr} />
        <PointerRig>
          <Orb count={count} theme={theme} />
          <ScanRing theme={theme} />
          <Shell theme={theme} />
          <OrbitRing radius={2.7} tilt={[0.35, 0, 0.2]} speed={0.5} color={PALETTE[theme].real} theme={theme} />
          <OrbitRing radius={3.05} tilt={[-0.5, 0.3, -0.15]} speed={-0.36} color={PALETTE[theme].fake} theme={theme} />
          <OrbitRing radius={3.35} tilt={[1.2, 0.2, 0.4]} speed={0.27} color="#8b5cf6" theme={theme} />
        </PointerRig>
        <Starfield count={Math.round(700 * scale)} theme={theme} />
      </Canvas>
    </div>
  );
}
