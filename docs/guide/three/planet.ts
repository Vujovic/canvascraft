import { createRandom, defineSketch } from "@canvascraft/core"
import * as THREE from "three"

export default defineSketch({
  settings: { context: "webgl2", animate: true, duration: 12 },
  sketch: ({ canvas, context }) => {
    const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true })
    renderer.setPixelRatio(1)
    renderer.setClearColor("#10131c")

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
    camera.position.set(0, 1.6, 9)
    camera.lookAt(0, 0, 0)

    scene.add(new THREE.HemisphereLight("#9fe8ff", "#10131c", 1.2))
    const sun = new THREE.DirectionalLight("#ffffff", 2)
    sun.position.set(4, 3, 5)
    scene.add(sun)

    const planet = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.5, 2),
      new THREE.MeshStandardMaterial({ color: "#1b8f67", flatShading: true, roughness: 0.9 }),
    )
    scene.add(planet)

    const random = createRandom("planet")
    const count = 900
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const angle = random.range(Math.PI * 2)
      const radius = random.range(2.3, 3.4)
      positions[i * 3] = Math.cos(angle) * radius
      positions[i * 3 + 1] = random.gaussian(0, 0.04)
      positions[i * 3 + 2] = Math.sin(angle) * radius
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    const ring = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#11edf8", size: 0.04 }))
    ring.rotation.x = 0.35
    scene.add(ring)

    return {
      resize: ({ canvasWidth, canvasHeight }) => {
        renderer.setSize(canvasWidth, canvasHeight, false)
        camera.aspect = canvasWidth / canvasHeight
        camera.updateProjectionMatrix()
      },
      render: ({ playhead }) => {
        planet.rotation.y = playhead * Math.PI * 2
        ring.rotation.y = -playhead * Math.PI * 2
        renderer.render(scene, camera)
      },
      unload: () => {
        planet.geometry.dispose()
        planet.material.dispose()
        geometry.dispose()
        ring.material.dispose()
        renderer.dispose()
      },
    }
  },
})
