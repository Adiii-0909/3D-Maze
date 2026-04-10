/**
 * Procedural Audio Manager for 3D Maze
 * Uses Web Audio API — no external audio files needed.
 */

export default class AudioManager {
    constructor() {
        this.ctx = null; // lazily created on first user gesture
        this.masterGain = null;
        this.ambientGain = null;
        this.sfxGain = null;
        this.ambientSource = null;

        this._muted = false;
        this._volume = 0.5;
        this._ambientStarted = false;

        // Footstep timing
        this._lastFootstepTime = 0;
        this._footstepInterval = 0.35; // seconds between steps
    }

    /** Must be called from a user gesture (click/tap) to unlock AudioContext */
    init() {
        if (this.ctx) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this._volume;
            this.masterGain.connect(this.ctx.destination);

            this.ambientGain = this.ctx.createGain();
            this.ambientGain.gain.value = 0.15;
            this.ambientGain.connect(this.masterGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = 0.6;
            this.sfxGain.connect(this.masterGain);
        } catch (e) {
            console.warn('Web Audio API not available:', e);
        }
    }

    /** Resume context if suspended (required by autoplay policies) */
    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // ── Volume & Mute ──────────────────────────────────────────

    get volume() { return this._volume; }
    set volume(v) {
        this._volume = Math.max(0, Math.min(1, v));
        if (this.masterGain) {
            this.masterGain.gain.setTargetAtTime(this._muted ? 0 : this._volume, this.ctx.currentTime, 0.05);
        }
    }

    get muted() { return this._muted; }
    set muted(m) {
        this._muted = m;
        if (this.masterGain) {
            this.masterGain.gain.setTargetAtTime(m ? 0 : this._volume, this.ctx.currentTime, 0.05);
        }
    }

    toggleMute() {
        this.muted = !this._muted;
        return this._muted;
    }

    // ── Ambient Drone ──────────────────────────────────────────

    startAmbient() {
        if (!this.ctx || this._ambientStarted) return;
        this._ambientStarted = true;

        // Deep sub-bass drone
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.value = 55; // A1

        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = 82.5; // E2 (perfect fifth)

        // Slow LFO to modulate the drone
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.1;
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 5;
        lfo.connect(lfoGain);
        lfoGain.connect(osc1.frequency);

        // Lowpass filter for warmth
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 200;
        filter.Q.value = 1;

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(this.ambientGain);

        osc1.start();
        osc2.start();
        lfo.start();

        this.ambientSource = { osc1, osc2, lfo };
    }

    stopAmbient() {
        if (this.ambientSource) {
            try {
                this.ambientSource.osc1.stop();
                this.ambientSource.osc2.stop();
                this.ambientSource.lfo.stop();
            } catch (e) { /* already stopped */ }
            this.ambientSource = null;
            this._ambientStarted = false;
        }
    }

    // ── Footstep Sound ─────────────────────────────────────────

    /** Call every frame with delta; only plays if enough time has passed and player is moving */
    playFootstep(isMoving) {
        if (!this.ctx || !isMoving) return;

        const now = this.ctx.currentTime;
        if (now - this._lastFootstepTime < this._footstepInterval) return;
        this._lastFootstepTime = now;

        // Short noise burst for footstep
        const bufferSize = this.ctx.sampleRate * 0.06; // 60ms
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize); // decay envelope
        }

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        // Bandpass filter to shape the noise
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 800 + Math.random() * 400; // slight variation
        filter.Q.value = 2;

        const stepGain = this.ctx.createGain();
        stepGain.gain.value = 0.3;

        source.connect(filter);
        filter.connect(stepGain);
        stepGain.connect(this.sfxGain);

        source.start(now);
        source.stop(now + 0.06);
    }

    // ── Maze Completion Fanfare ────────────────────────────────

    playCompletionFanfare() {
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        // Ascending major chord arpeggio: C5, E5, G5, C6
        const notes = [523.25, 659.25, 783.99, 1046.50];
        const durations = [0.2, 0.2, 0.2, 0.5];

        let offset = 0;
        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;

            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0, now + offset);
            env.gain.linearRampToValueAtTime(0.4, now + offset + 0.02);
            env.gain.exponentialRampToValueAtTime(0.01, now + offset + durations[i]);

            osc.connect(env);
            env.connect(this.sfxGain);

            osc.start(now + offset);
            osc.stop(now + offset + durations[i] + 0.05);

            offset += durations[i] * 0.7; // overlapping
        });

        // Shimmer: high-frequency sparkle
        const shimmerOsc = this.ctx.createOscillator();
        shimmerOsc.type = 'triangle';
        shimmerOsc.frequency.value = 2093; // C7

        const shimmerGain = this.ctx.createGain();
        shimmerGain.gain.setValueAtTime(0, now + offset - 0.1);
        shimmerGain.gain.linearRampToValueAtTime(0.15, now + offset);
        shimmerGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 1.0);

        shimmerOsc.connect(shimmerGain);
        shimmerGain.connect(this.sfxGain);
        shimmerOsc.start(now + offset - 0.1);
        shimmerOsc.stop(now + offset + 1.1);
    }

    // ── New Maze Sound ─────────────────────────────────────────

    playNewMazeSound() {
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        // Descending whoosh
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, now);
        filter.frequency.exponentialRampToValueAtTime(200, now + 0.3);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.2, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.5);
    }

    // ── Dispose ────────────────────────────────────────────────

    dispose() {
        this.stopAmbient();
        if (this.ctx) {
            this.ctx.close();
            this.ctx = null;
        }
    }
}
