"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";

function Assembly({ color }) {
  const group = useRef(null);

  useFrame((state, delta) => {
    const node = group.current;
    if (!node) return;
    node.rotation.y += delta * 0.22;
    const target = state.pointer.y * -0.2;
    node.rotation.x += (target - node.rotation.x) * 0.05;
  });

  return (
    <group ref={group} position={[0, -0.7, 0]}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.32, 0.35, 0.06, 48]} />
        <meshStandardMaterial color="#1b1c1e" roughness={0.5} metalness={0.4} />
      </mesh>

      <mesh position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 1.16, 24]} />
        <meshStandardMaterial color="#3b3c3f" roughness={0.35} metalness={0.65} />
      </mesh>

      <mesh position={[0, 1.42, 0]}>
        <coneGeometry args={[0.42, 0.44, 56, 1, true]} />
        <meshStandardMaterial
          color={color}
          roughness={0.45}
          metalness={0.2}
          side={2}
        />
      </mesh>

      <mesh position={[0, 1.3, 0]}>
        <sphereGeometry args={[0.085, 24, 24]} />
        <meshStandardMaterial
          color="#fff4dc"
          emissive="#ffd49a"
          emissiveIntensity={2.6}
        />
      </mesh>

      <pointLight
        position={[0, 1.26, 0]}
        intensity={2.2}
        distance={3.2}
        color="#ffcf99"
      />
    </group>
  );
}

export default function LampScene({ color = "#c9762f" }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0, 3.8], fov: 32 }}
      gl={{ antialias: true, alpha: true, powerPreference: "default" }}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 4, 2.5]} intensity={1.05} />
      <directionalLight position={[-3, 2, -2]} intensity={0.35} color="#cfd6dd" />
      <Assembly color={color} />
    </Canvas>
  );
}
