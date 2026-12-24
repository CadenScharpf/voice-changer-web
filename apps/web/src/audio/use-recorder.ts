import { useEffect, useRef, useState } from 'react'
import { MAX_SECONDS } from './effects'

type Status = 'idle' | 'requesting' | 'recording' | 'finishing'

export function useRecorder(onClip: (blob: Blob) => void, onError: (message: string) => void) {
  const session = useRef<{ recorder?: MediaRecorder } | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [seconds, setSeconds] = useState(0)

  function release() {
    const recorder = session.current?.recorder
    session.current = null
    if (!recorder) return
    recorder.onstop = null
    recorder.onerror = null
    if (recorder.state !== 'inactive') recorder.stop()
    recorder.stream.getTracks().forEach(track => track.stop())
  }

  function cancel() {
    release()
    setStatus('idle')
  }

  function finish() {
    const recorder = session.current?.recorder
    if (recorder?.state === 'recording') {
      setStatus('finishing')
      recorder.stop()
      recorder.stream.getTracks().forEach(track => track.stop())
    }
  }

  useEffect(() => release, [])
  useEffect(() => {
    if (status !== 'recording') return
    const start = performance.now()
    const interval = window.setInterval(() => setSeconds((performance.now() - start) / 1000), 100)
    const timeout = window.setTimeout(finish, MAX_SECONDS * 1000)
    return () => {
      clearInterval(interval)
      clearTimeout(timeout)
    }
  }, [status])

  async function record() {
    if (session.current) return
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError('Recording requires a supported browser on HTTPS or localhost. You can also upload a clip.')
      return
    }
    setStatus('requesting')
    const current: { recorder?: MediaRecorder } = {}
    session.current = current
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (current !== session.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      const recorder = new MediaRecorder(stream)
      current.recorder = recorder
      const chunks: Blob[] = []
      recorder.ondataavailable = e => chunks.push(e.data)
      recorder.onstop = () => {
        cancel()
        onClip(new Blob(chunks, { type: recorder.mimeType }))
      }
      recorder.onerror = () => {
        cancel()
        onError('Recording interrupted. Check your microphone and try again.')
      }
      recorder.start()
      setSeconds(0)
      setStatus('recording')
    } catch {
      stream?.getTracks().forEach(track => track.stop())
      if (current !== session.current) return
      cancel()
      onError('Microphone unavailable. Check your browser permissions or upload a clip.')
    }
  }
  return { status, seconds, record, finish, cancel }
}
