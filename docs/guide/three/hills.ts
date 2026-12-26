import { clamp, createRandom, defineSketch, lerp, smoothstep } from "@canvascraft/core"
import * as THREE from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"

export default defineSketch({
  settings: { context: "webgl2" },
  sketch: (props) => {
    const { canvas, context } = props
    const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true })
    renderer.setPixelRatio(1)
    renderer.setClearColor("#10131c")

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
    camera.position.set(9, 8, 13)

    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.enableZoom = false
    controls.enablePan = false
    controls.maxPolarAngle = 1.4
    controls.addEventListener("change", () => props.requestRender())
    canvas.style.touchAction = "pan-y"

    scene.add(new THREE.HemisphereLight("#9fe8ff", "#10131c", 1.5))
    const sun = new THREE.DirectionalLight("#ffffff", 2)
    sun.position.set(-4, 6, 3)
    scene.add(sun)

    const size = 22
    const spacing = 0.4
    const random = createRandom("hills")
    const pillars = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.28, 1, 0.28),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      size * size,
    )
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(size * spacing, size * spacing), new THREE.MeshBasicMaterial())
    floor.rotation.x = -Math.PI / 2
    floor.visible = false
    scene.add(pillars, floor)

    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const matrix = new THREE.Matrix4()
    const color = new THREE.Color()
    const low = new THREE.Color("#1d3b45")
    const high = new THREE.Color("#34d399")

    return {
      resize: ({ canvasWidth, canvasHeight }) => {
        renderer.setSize(canvasWidth, canvasHeight, false)
        camera.aspect = canvasWidth / canvasHeight
        camera.updateProjectionMatrix()
      },
      render: ({ pointer, width, height }) => {
        controls.update()

        ndc.set((pointer.x / width) * 2 - 1, -(pointer.y / height) * 2 + 1)
        raycaster.setFromCamera(ndc, camera)
        const [hit] = pointer.inside ? raycaster.intersectObject(floor) : []

        for (let i = 0; i < pillars.count; i++) {
          const x = ((i % size) - (size - 1) / 2) * spacing
          const z = (Math.floor(i / size) - (size - 1) / 2) * spacing
          const hill = clamp(random.noise2D(x * 0.35, z * 0.35) * 0.5 + 0.5)
          const lift = hit ? smoothstep(2, 0, Math.hypot(x - hit.point.x, z - hit.point.z)) : 0
          const tall = lerp(0.1, 1.1, hill) + lift * 0.9
          matrix.makeScale(1, tall, 1).setPosition(x, tall / 2, z)
          pillars.setMatrixAt(i, matrix)
          pillars.setColorAt(i, color.lerpColors(low, high, hill * 0.2 + lift * 0.8))
        }
        pillars.instanceMatrix.needsUpdate = true
        if (pillars.instanceColor) pillars.instanceColor.needsUpdate = true

        renderer.render(scene, camera)
      },
      unload: () => {
        controls.dispose()
        pillars.geometry.dispose()
        pillars.material.dispose()
        pillars.dispose()
        floor.geometry.dispose()
        floor.material.dispose()
        renderer.dispose()
      },
    }
  },
})
