import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { Mountain } from './three/Mountain'
import { TopBar, Rail, InfoStrip } from './ui/Chrome'
import { StudyPanel } from './ui/StudyPanel'
import { CastPanel } from './ui/CastPanel'
import { useTokens } from './store'

export default function App() {
  const tokens = useTokens()

  useEffect(() => {
    const root = document.documentElement
    for (const [k, v] of Object.entries(tokens)) {
      if (typeof v === 'string') root.style.setProperty(`--${k}`, v)
    }
  }, [tokens])

  return (
    <div className="app">
      <Canvas
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        camera={{ position: [0, 1.2, 19.5], fov: 42 }}
        dpr={[1, 2]}
      >
        <Mountain />
      </Canvas>
      <TopBar />
      <Rail />
      <InfoStrip />
      <StudyPanel />
      <CastPanel />
    </div>
  )
}
