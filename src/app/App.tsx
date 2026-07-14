import { motion } from 'framer-motion'

function App() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex min-h-screen items-center justify-center bg-slate-900"
    >
      <h1 className="rounded-lg bg-indigo-600 px-6 py-3 text-lg font-bold text-white">
        Sliding Puzzle — Scaffold Ready
      </h1>
    </motion.div>
  )
}

export default App
