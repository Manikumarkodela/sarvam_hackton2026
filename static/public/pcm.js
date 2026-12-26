class Microphone extends AudioWorkletProcessor {
  samples = new Int16Array(1600)
  offset = 0

  constructor() {
    super()
    this.port.onmessage = () => {
      if (this.offset) this.port.postMessage(this.samples.slice(0, this.offset).buffer)
      this.port.postMessage('stop')
      this.stopped = true
    }
  }

  process(inputs) {
    if (this.stopped) return false
    for (const sample of inputs[0][0] || []) {
      this.samples[this.offset++] = Math.max(-1, Math.min(1, sample)) * 32767
      if (this.offset === this.samples.length) {
        this.port.postMessage(this.samples.buffer)
        this.offset = 0
      }
    }
    return true
  }
}

registerProcessor('microphone', Microphone)
