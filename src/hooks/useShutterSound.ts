import { useCallback, useRef } from 'react'

/**
 * Play a camera shutter cue.
 *
 * Tries `/sounds/shutter.mp3` when present; otherwise synthesizes a short
 * click/clack with the Web Audio API so the hook always works without assets.
 */
export function useShutterSound() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const contextRef = useRef<AudioContext | null>(null)

  const playSynthesized = useCallback(() => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return

    const context = contextRef.current ?? new AudioCtx()
    contextRef.current = context
    if (context.state === 'suspended') {
      void context.resume()
    }

    const now = context.currentTime

    // Tight noise burst (shutter blades)
    const bufferSize = Math.floor(context.sampleRate * 0.04)
    const buffer = context.createBuffer(1, bufferSize, context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i += 1) {
      const envelope = 1 - i / bufferSize
      data[i] = (Math.random() * 2 - 1) * envelope * envelope
    }
    const noise = context.createBufferSource()
    noise.buffer = buffer
    const noiseGain = context.createGain()
    noiseGain.gain.setValueAtTime(0.35, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
    noise.connect(noiseGain)
    noiseGain.connect(context.destination)
    noise.start(now)
    noise.stop(now + 0.05)

    // Soft body thunk
    const osc = context.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(180, now)
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.08)
    const oscGain = context.createGain()
    oscGain.gain.setValueAtTime(0.18, now)
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
    osc.connect(oscGain)
    oscGain.connect(context.destination)
    osc.start(now)
    osc.stop(now + 0.1)
  }, [])

  const play = useCallback(() => {
    try {
      if (!audioRef.current) {
        const audio = new Audio('/sounds/shutter.mp3')
        audio.preload = 'auto'
        audioRef.current = audio
      }
      const audio = audioRef.current
      audio.currentTime = 0
      const attempt = audio.play()
      if (attempt) {
        void attempt.catch(() => {
          playSynthesized()
        })
      }
    } catch {
      playSynthesized()
    }
  }, [playSynthesized])

  return { play }
}
