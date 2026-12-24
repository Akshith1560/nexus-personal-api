"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { useRef } from "react";
import type { Group } from "three";

function Knot({ fallback }: { fallback: () => void }) {
  const ref = useRef<Group>(null);
  const slow = useRef(0);
  useFrame(({ pointer }, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y +=
      (pointer.x * 0.45 - ref.current.rotation.y) * 0.035;
    ref.current.rotation.x +=
      (-pointer.y * 0.35 - ref.current.rotation.x) * 0.035;
    slow.current = delta > 0.055 ? slow.current + 1 : 0;
    if (slow.current === 45) fallback();
  });
  return (
    <group ref={ref} rotation={[0, 0, 0.33]}>
      {[0.46, 0.49].map((r, i) => (
        <mesh key={r}>
          <torusKnotGeometry args={[1.2, r, 240, 40, 2, 3]} />
          <meshPhysicalMaterial
            color={i ? "#93c5fd" : "#1428a0"}
            metalness={i ? 0.12 : 0.82}
            roughness={0.14}
            clearcoat={1}
            transparent={!!i}
            opacity={i ? 0.34 : 1}
            iridescence={0.85}
          />
        </mesh>
      ))}
    </group>
  );
}

export default function Sculpture({ fallback }: { fallback: () => void }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 6.8], fov: 40 }}
      onCreated={({ gl }) =>
        gl.domElement.addEventListener("webglcontextlost", fallback)
      }
    >
      <ambientLight intensity={0.75} />
      <Environment resolution={128}>
        {["#ffffff", "#2189ff", "#6ea8ff", "#ffffff", "#1428a0", "#ffffff"].map(
          (color, i) => (
            <Lightformer
              key={i}
              color={color}
              intensity={i % 2 ? 5.5 : 3.2}
              position={[Math.cos(i) * 4, Math.sin(i) * 4, i % 2 ? 2 : -2]}
              scale={[6, 0.9, 1]}
              onUpdate={(o) => o.lookAt(0, 0, 0)}
            />
          ),
        )}
      </Environment>
      <Knot fallback={fallback} />
      <OrbitControls enableZoom={false} enablePan={false} />
    </Canvas>
  );
}
