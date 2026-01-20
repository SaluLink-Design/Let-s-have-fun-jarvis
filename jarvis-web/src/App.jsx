import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter'

const defaultPlan = {
  shape: 'box',
  size: 1,
  color: '#60a5fa',
  detail: 0.4,
  description:
    'A compact cubic module with subtle beveled edges, designed for quick iteration.',
  simulationSteps: [
    'Analyze prompt intent and extract dominant geometry.',
    'Select a primitive shape that best matches the concept.',
    'Apply sizing and color to match tone and scale.',
    'Ready for user refinement and export.',
  ],
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

const buildGeometry = (plan) => {
  const size = clamp(Number(plan.size) || 1, 0.2, 5)
  const detail = clamp(Number(plan.detail) || 0.4, 0, 1)
  const segments = Math.max(8, Math.round(8 + detail * 24))

  switch (plan.shape) {
    case 'sphere':
      return new THREE.SphereGeometry(size * 0.5, segments * 2, segments)
    case 'cylinder':
      return new THREE.CylinderGeometry(
        size * 0.35,
        size * 0.35,
        size,
        segments,
      )
    case 'cone':
      return new THREE.ConeGeometry(size * 0.4, size, segments)
    case 'torus':
      return new THREE.TorusGeometry(
        size * 0.35,
        size * 0.15,
        segments,
        segments * 2,
      )
    case 'box':
    default:
      return new THREE.BoxGeometry(size, size, size, segments, segments, segments)
  }
}

function App() {
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState('concept')
  const [plan, setPlan] = useState(defaultPlan)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  const containerRef = useRef(null)
  const rendererRef = useRef(null)
  const sceneRef = useRef(null)
  const cameraRef = useRef(null)
  const controlsRef = useRef(null)
  const meshRef = useRef(null)

  const statusLabel = useMemo(() => {
    if (status === 'loading') return 'Planning simulation...'
    if (status === 'ready') return 'Mesh ready'
    return 'Awaiting prompt'
  }, [status])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#050814')

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.set(2.8, 2.2, 3.2)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(window.devicePixelRatio || 1)
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controlsRef.current = controls

    const ambient = new THREE.AmbientLight(0xffffff, 0.65)
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.8)
    keyLight.position.set(3, 4, 2)
    scene.add(ambient, keyLight)

    const grid = new THREE.GridHelper(10, 20, '#1f2937', '#0f172a')
    grid.position.y = -1.2
    scene.add(grid)

    const geometry = buildGeometry(plan)
    const material = new THREE.MeshStandardMaterial({
      color: plan.color || '#60a5fa',
      metalness: 0.2,
      roughness: 0.45,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = -0.2
    scene.add(mesh)

    const resize = () => {
      const { clientWidth, clientHeight } = container
      camera.aspect = clientWidth / clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(clientWidth, clientHeight)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(container)
    resize()

    let frameId
    const animate = () => {
      controls.update()
      renderer.render(scene, camera)
      frameId = requestAnimationFrame(animate)
    }
    animate()

    rendererRef.current = renderer
    sceneRef.current = scene
    cameraRef.current = camera
    meshRef.current = mesh

    return () => {
      cancelAnimationFrame(frameId)
      observer.disconnect()
      controls.dispose()
      geometry.dispose()
      material.dispose()
      renderer.dispose()
      container.removeChild(renderer.domElement)
    }
  }, [])

  useEffect(() => {
    if (!meshRef.current) return
    const geometry = buildGeometry(plan)
    meshRef.current.geometry.dispose()
    meshRef.current.geometry = geometry
    if (meshRef.current.material) {
      meshRef.current.material.color.set(plan.color || '#60a5fa')
    }
  }, [plan])

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('Describe the simulation or object you want to build.')
      return
    }

    setStatus('loading')
    setError('')

    try {
      const response = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim(), mode }),
      })
      const data = await response.json()
      setPlan({ ...defaultPlan, ...data })
      setStatus('ready')
    } catch (err) {
      setError('Planner unavailable. Check the server and try again.')
      setStatus('idle')
    }
  }

  const handleExport = () => {
    if (!meshRef.current) return
    const exporter = new GLTFExporter()
    exporter.parse(
      meshRef.current,
      (result) => {
        const blob =
          result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result, null, 2)], {
                type: 'application/json',
              })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = 'jarvis-mesh.glb'
        link.click()
        URL.revokeObjectURL(url)
      },
      (error) => {
        console.error('GLB export failed', error)
      },
      { binary: true },
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-6 py-8 lg:flex-row">
        <div className="flex w-full flex-col gap-6 lg:w-[40%]">
          <header className="space-y-2">
            <p className="text-xs uppercase tracking-[0.35em] text-cyan-300">
              Jarvis Mesh Studio
            </p>
            <h1 className="text-3xl font-semibold leading-tight text-white">
              Build simulations and 3D objects from a single prompt.
            </h1>
            <p className="text-sm text-slate-300">
              Hybrid planner: OpenAI interprets your prompt, local Three.js
              renders the mesh in real time.
            </p>
          </header>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-lg shadow-cyan-500/10">
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              Prompt
            </label>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={5}
              className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
              placeholder="Describe the simulation or object: e.g. 'sleek drone core with glowing edges'"
            />

            <div className="mt-4 flex flex-wrap gap-3">
              {['concept', 'simulation', 'precision'].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setMode(option)}
                  className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] transition ${
                    mode === option
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 text-slate-300 hover:border-cyan-400/70'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>

            {error ? (
              <p className="mt-3 text-sm text-rose-300">{error}</p>
            ) : null}

            <button
              type="button"
              onClick={handleGenerate}
              className="mt-5 w-full rounded-xl bg-cyan-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              Generate simulation
            </button>
            <p className="mt-2 text-xs text-slate-500">
              Set `OPENAI_API_KEY` in `server/.env` for custom planning.
            </p>
          </div>

          <div className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-slate-500">
              <span>Status</span>
              <span className="text-cyan-300">{statusLabel}</span>
            </div>
            <p className="text-sm text-slate-300">{plan.description}</p>
            <div className="grid grid-cols-2 gap-3 text-xs text-slate-400">
              <div>
                <p className="uppercase tracking-[0.2em]">Shape</p>
                <p className="text-sm text-slate-200">{plan.shape}</p>
              </div>
              <div>
                <p className="uppercase tracking-[0.2em]">Size</p>
                <p className="text-sm text-slate-200">{plan.size}</p>
              </div>
              <div>
                <p className="uppercase tracking-[0.2em]">Detail</p>
                <p className="text-sm text-slate-200">{plan.detail}</p>
              </div>
              <div>
                <p className="uppercase tracking-[0.2em]">Color</p>
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: plan.color }}
                  />
                  <span className="text-sm text-slate-200">{plan.color}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-cyan-400 hover:text-cyan-200"
            >
              Export mesh as GLB
            </button>
          </div>
        </div>

        <div className="flex w-full flex-1 flex-col gap-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
                  Simulation View
                </p>
                <p className="text-sm text-slate-300">
                  Orbit, pan, and inspect your mesh.
                </p>
              </div>
              <span className="rounded-full border border-cyan-400/30 px-3 py-1 text-xs text-cyan-300">
                Live
              </span>
            </div>
            <div
              ref={containerRef}
              className="mt-4 h-[420px] w-full overflow-hidden rounded-2xl border border-slate-800"
            />
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
              Simulation Steps
            </p>
            <ul className="mt-3 grid gap-2 text-sm text-slate-300">
              {(plan.simulationSteps || []).map((step, index) => (
                <li
                  key={`${step}-${index}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2"
                >
                  {step}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
