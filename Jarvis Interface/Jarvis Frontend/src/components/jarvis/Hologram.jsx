import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";

// Colour and spin speed per assistant phase
const COLORS = {
  idle: "#22d3ee",
  listening: "#ef4444",
  transcribing: "#fbbf24",
  thinking: "#fbbf24",
  speaking: "#34d399",
};
const SPIN = {
  idle: 0.25,
  listening: 0.5,
  transcribing: 0.9,
  thinking: 1.4,
  speaking: 0.6,
};

const glow = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
};

// n points spread evenly over a sphere
function fibonacciSphere(n, radius) {
  const out = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    out[i * 3] = Math.cos(golden * i) * r * radius;
    out[i * 3 + 1] = y * radius;
    out[i * 3 + 2] = Math.sin(golden * i) * r * radius;
  }
  return out;
}

function HoloScene({ phase, level }) {
  const live = useRef({ phase, level });
  live.current = { phase, level }; // read inside useFrame, so no re-render per frame

  const tint = useRef(new Set()); // every material that follows the phase colour
  const reg = (m) => m && tint.current.add(m);
  const color = useRef(new THREE.Color(COLORS.idle));
  const target = useRef(new THREE.Color());
  const pulse = useRef(0);

  const root = useRef();
  const outer = useRef();
  const inner = useRef();
  const dots = useRef();
  const core = useRef();
  const scan = useRef();
  const rings = [useRef(), useRef(), useRef()];

  const positions = useMemo(() => fibonacciSphere(900, 1.35), []);

  useFrame((state, dt) => {
    const { phase, level } = live.current;
    const t = state.clock.elapsedTime;
    const spin = SPIN[phase] ?? 0.25;

    // colour eases towards the phase colour
    color.current.lerp(
      target.current.set(COLORS[phase] ?? COLORS.idle),
      1 - Math.exp(-dt * 6),
    );
    tint.current.forEach((m) => m.color.copy(color.current));

    // how "energetic" the hologram is right now (0..1)
    const energy =
      phase === "listening"
        ? Math.min(1, level / 60)
        : phase === "speaking"
          ? 0.45 + 0.4 * Math.abs(Math.sin(t * 8) * Math.sin(t * 2.3))
          : phase === "thinking" || phase === "transcribing"
            ? 0.3 + 0.2 * Math.sin(t * 6)
            : 0.1 + 0.08 * Math.sin(t * 1.6);
    pulse.current += (energy - pulse.current) * (1 - Math.exp(-dt * 10));

    root.current.scale.setScalar(1 + pulse.current * 0.16);
    core.current.scale.setScalar(0.32 + pulse.current * 0.3);

    outer.current.rotation.y += dt * spin;
    outer.current.rotation.x += dt * spin * 0.4;
    inner.current.rotation.y -= dt * spin * 1.6;
    inner.current.rotation.z += dt * spin * 0.5;
    dots.current.rotation.y += dt * spin * 0.5;
    rings[0].current.rotation.z += dt * spin * 1.3;
    rings[1].current.rotation.z -= dt * spin * 1.0;
    rings[2].current.rotation.z += dt * spin * 0.8;

    // slight hologram flicker
    const flicker = Math.sin(t * 37) > 0.96 ? -0.25 : 0;
    outer.current.material.opacity = 0.5 + 0.08 * Math.sin(t * 3) + flicker;
    dots.current.material.opacity = 0.85 + flicker;

    // scan band sweeping up and down through the sphere
    const y = Math.sin(t * 0.9) * 1.25;
    const r = Math.sqrt(Math.max(0.01, 1.4 * 1.4 - y * y));
    scan.current.position.y = y;
    scan.current.scale.set(r, r, 1);
  });

  return (
    <>
      <group ref={root} position={[0, 0.15, 0]}>
        {/* outer and inner wireframe shells */}
        <mesh ref={outer}>
          <icosahedronGeometry args={[1.2, 2]} />
          <meshBasicMaterial ref={reg} wireframe opacity={0.5} {...glow} />
        </mesh>
        <mesh ref={inner}>
          <icosahedronGeometry args={[0.75, 1]} />
          <meshBasicMaterial ref={reg} wireframe opacity={0.8} {...glow} />
        </mesh>

        {/* particle shell */}
        <points ref={dots}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[positions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            ref={reg}
            size={0.03}
            sizeAttenuation
            opacity={0.85}
            {...glow}
          />
        </points>

        {/* glowing core */}
        <group ref={core}>
          <mesh>
            <sphereGeometry args={[1, 24, 24]} />
            <meshBasicMaterial ref={reg} opacity={0.9} {...glow} />
          </mesh>
          <mesh scale={1.9}>
            <sphereGeometry args={[1, 24, 24]} />
            <meshBasicMaterial ref={reg} opacity={0.1} {...glow} />
          </mesh>
        </group>

        {/* orbiting arcs */}
        {[
          { tilt: [Math.PI / 2.3, 0, 0], radius: 1.6, arc: Math.PI * 1.5 },
          {
            tilt: [Math.PI / 3, Math.PI / 3, 0],
            radius: 1.8,
            arc: Math.PI * 1.2,
          },
          {
            tilt: [Math.PI / 2, Math.PI / 5, 0],
            radius: 2.0,
            arc: Math.PI * 1.7,
          },
        ].map((ring, i) => (
          <group key={i} rotation={ring.tilt}>
            <mesh ref={rings[i]}>
              <torusGeometry args={[ring.radius, 0.012, 8, 160, ring.arc]} />
              <meshBasicMaterial ref={reg} opacity={0.8} {...glow} />
            </mesh>
          </group>
        ))}

        {/* scan band */}
        <mesh ref={scan} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.96, 1, 96]} />
          <meshBasicMaterial
            ref={reg}
            opacity={0.9}
            side={THREE.DoubleSide}
            {...glow}
          />
        </mesh>
      </group>

      {/* projector base */}
      <group position={[0, -1.85, 0]}>
        {[0.9, 1.35, 1.8].map((r) => (
          <mesh key={r} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[r, r + 0.015, 96]} />
            <meshBasicMaterial ref={reg} opacity={0.7} {...glow} />
          </mesh>
        ))}
        <mesh position={[0, 0.95, 0]}>
          <cylinderGeometry args={[1.0, 0.55, 1.9, 40, 1, true]} />
          <meshBasicMaterial
            ref={reg}
            opacity={0.05}
            side={THREE.DoubleSide}
            {...glow}
          />
        </mesh>
      </group>
    </>
  );
}

// Give it a height, e.g. <Hologram className="h-64 w-full" phase={phase} level={level} />
export default function Hologram({
  phase = "idle",
  level = 0,
  className = "",
}) {
  return (
    <div className={className}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.6, 7], fov: 40 }}
        gl={{ alpha: true, antialias: true }}
      >
        <HoloScene phase={phase} level={level} />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={Math.PI / 1.8}
        />
      </Canvas>
    </div>
  );
}
