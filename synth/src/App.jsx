import { useCallback, useEffect, useRef, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import WaveSurfer from 'wavesurfer.js'
import './App.css'

export default function App() {
  const [preview, setPreview] = useState(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const waveformRef = useRef(null)
  const wavesurferRef = useRef(null)
  const generatingTimeoutRef = useRef(null)

  const onDrop = useCallback((acceptedFiles) => {
    const file = acceptedFiles?.[0]
    if (!file || !file.type.startsWith('image/')) return
    if (generatingTimeoutRef.current) clearTimeout(generatingTimeoutRef.current)
    const url = URL.createObjectURL(file)
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return url
    })
    setIsGenerating(true)
    generatingTimeoutRef.current = setTimeout(() => {
      setIsGenerating(false)
      generatingTimeoutRef.current = null
    }, 5000)
  }, [])

  useEffect(() => () => {
    if (generatingTimeoutRef.current) clearTimeout(generatingTimeoutRef.current)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'] },
    maxFiles: 1,
  })

  // Wavesurfer container — init when we have a blob/url for audio later
  useEffect(() => {
    if (!waveformRef.current) return
    wavesurferRef.current = WaveSurfer.create({
      container: waveformRef.current,
      waveColor: '#334155',
      progressColor: 'var(--synth-cyan)',
      cursorColor: 'var(--synth-cyan)',
      barWidth: 2,
      barGap: 1,
      barRadius: 1,
      height: 64,
      normalize: true,
    })
    return () => {
      wavesurferRef.current?.destroy()
      wavesurferRef.current = null
    }
  }, [])

  const handlePlay = () => {
    if (wavesurferRef.current) {
      wavesurferRef.current.play()
      setIsPlaying(true)
    }
  }

  const handlePause = () => {
    if (wavesurferRef.current) {
      wavesurferRef.current.pause()
      setIsPlaying(false)
    }
  }

  const handleDownload = () => {
    // Wire to your generated audio blob when ready, e.g.:
    // const url = URL.createObjectURL(audioBlob)
    // const a = document.createElement('a'); a.href = url; a.download = 'synth-output.wav'; a.click()
  }

  return (
    <div className="synth">
      <header className="synth-header">
        <h1 className="synth-title">SYNTH</h1>
        <span className="synth-subtitle">Image → Sound</span>
      </header>

      <main className="synth-main">
        <div
          className={`socket-wrap ${preview ? 'has-image' : ''} ${isDragActive ? 'drag-active' : ''}`}
        >
          <div {...getRootProps()} className="socket-dropzone">
            <input {...getInputProps()} />
            <div className="socket-frame">
              {/* Pin corners */}
              <span className="pin pin-tl" />
              <span className="pin pin-tr" />
              <span className="pin pin-bl" />
              <span className="pin pin-br" />
              {/* Inner chip outline */}
              <div className="socket-inner">
                <AnimatePresence mode="wait">
                  {preview ? (
                    <motion.div
                      key="preview"
                      className="preview-wrap"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <img src={preview} alt="Upload" className="preview-img" />
                      {isGenerating && (
                        <motion.div
                          className="scan-line"
                          initial={{ top: '0%' }}
                          animate={{ top: ['0%', '100%', '0%'] }}
                          transition={{
                            duration: 4,
                            repeat: Infinity,
                            ease: 'linear',
                          }}
                        />
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="placeholder"
                      className="socket-placeholder"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <span className="socket-icon">◉</span>
                      <span className="socket-label">
                        {isDragActive ? 'Drop image here' : 'Drop image or click'}
                      </span>
                      <span className="socket-hint">PNG, JPG, GIF, WebP</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>

        <section className="visualizer-section">
          <div className="visualizer-label">Waveform</div>
          <div ref={waveformRef} className="waveform-container" />
        </section>

        <section className="controls">
          <button
            type="button"
            className="btn btn-play"
            onClick={handlePlay}
            aria-label="Play"
          >
            ▶ Play
          </button>
          <button
            type="button"
            className="btn btn-pause"
            onClick={handlePause}
            aria-label="Pause"
          >
            ⏸ Pause
          </button>
          <button
            type="button"
            className="btn btn-download"
            onClick={handleDownload}
            aria-label="Download"
          >
            ⬇ Download
          </button>
        </section>
      </main>
    </div>
  )
}
