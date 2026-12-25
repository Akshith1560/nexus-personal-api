"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

type SculptureProps = {
  fallback: () => void;
  reducedMotion: boolean;
  inView: boolean;
};

const LOOP_SPECS: {
  color: string;
  emissive: string;
  rotation: [number, number, number];
  position: [number, number, number];
}[] = [
  {
    color: "#1d4ed8", // Cobalt Blue
    emissive: "#0c2461",
    rotation: [0.55, 0.2, 0],
    position: [0, 0.32, 0.08],
  },
  {
    color: "#7c3aed", // Refined Violet
    emissive: "#2e1065",
    rotation: [-0.45, 0.85, (Math.PI * 2) / 3],
    position: [-0.28, -0.18, -0.06],
  },
  {
    color: "#0ea5e9", // Controlled Cyan-Blue Highlight
    emissive: "#082f49",
    rotation: [0.35, -0.75, (Math.PI * 4) / 3],
    position: [0.28, -0.18, 0.02],
  },
];

function InterlockingLoops({
  fallback,
  reducedMotion,
}: {
  fallback: () => void;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const slowFrames = useRef(0);

  // Smooth, beveled ring geometry with clean silhouette separation
  const geometry = useMemo(() => {
    const geom = new THREE.TorusGeometry(1.12, 0.21, 48, 128);
    return geom;
  }, []);

  const materials = useMemo(
    () =>
      LOOP_SPECS.map(
        (spec) =>
          new THREE.MeshPhysicalMaterial({
            color: spec.color,
            emissive: spec.emissive,
            emissiveIntensity: 0.16,
            metalness: 0.42,
            roughness: 0.16,
            clearcoat: 1.0,
            clearcoatRoughness: 0.12,
            reflectivity: 0.9,
          }),
      ),
    [],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      materials.forEach((m) => m.dispose());
    };
  }, [geometry, materials]);

  useFrame(({ pointer, clock }, delta) => {
    if (!groupRef.current) return;
    if (reducedMotion) {
      groupRef.current.rotation.set(0.18, -0.22, 0);
      return;
    }
    const idleY = Math.sin(clock.getElapsedTime() * 0.35) * 0.14;
    const targetY = pointer.x * 0.32 + idleY;
    const targetX = -pointer.y * 0.24 + 0.14;
    groupRef.current.rotation.y +=
      (targetY - groupRef.current.rotation.y) * 0.04;
    groupRef.current.rotation.x +=
      (targetX - groupRef.current.rotation.x) * 0.04;

    slowFrames.current = delta > 0.07 ? slowFrames.current + 1 : 0;
    if (slowFrames.current >= 45) fallback();
  });

  return (
    <group ref={groupRef} scale={0.96}>
      {LOOP_SPECS.map((spec, idx) => (
        <mesh
          key={spec.color}
          geometry={geometry}
          material={materials[idx]}
          position={spec.position}
          rotation={spec.rotation}
        />
      ))}
    </group>
  );
}

function ContextGuard({ fallback }: { fallback: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const dom = gl.domElement;
    const handleLost = (e: Event) => {
      e.preventDefault();
      fallback();
    };
    dom.addEventListener("webglcontextlost", handleLost);
    return () => {
      dom.removeEventListener("webglcontextlost", handleLost);
    };
  }, [gl, fallback]);
  return null;
}

export default function Sculpture({
  fallback,
  reducedMotion,
  inView,
}: SculptureProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={inView && !reducedMotion ? "always" : "demand"}
      camera={{ position: [0, 0, 5.4], fov: 36 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <ContextGuard fallback={fallback} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 5, 6]} intensity={1.35} color="#ffffff" />
      <directionalLight
        position={[-5, -3, 3]}
        intensity={0.65}
        color="#38bdf8"
      />
      <Environment resolution={128}>
        <Lightformer
          color="#ffffff"
          intensity={3.5}
          position={[0, 4, 3]}
          scale={[6, 1.2, 1]}
          onUpdate={(o) => o.lookAt(0, 0, 0)}
        />
        <Lightformer
          color="#38bdf8"
          intensity={2.8}
          position={[4, 0, 2]}
          scale={[4, 1, 1]}
          onUpdate={(o) => o.lookAt(0, 0, 0)}
        />
        <Lightformer
          color="#8b5cf6"
          intensity={2.4}
          position={[-4, -2, 2]}
          scale={[4, 1, 1]}
          onUpdate={(o) => o.lookAt(0, 0, 0)}
        />
      </Environment>
      <InterlockingLoops fallback={fallback} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
