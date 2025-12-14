class AudioEngine {
    constructor() {
        this.audioCtx = null;
        this.nextNoteTime = 0.0;
        this.timerID = null;
        this.lookahead = 25.0; // ms
        this.scheduleAheadTime = 0.1; // s
        this.isPlaying = false;
        this.current16thNote = 0;
        
        // Settings
        this.bpm = 120;
        this.soundMode = 'classic'; // 'classic' or 'drum'
        
        // Callbacks
        this.onBeat = null; // Function to call on visual beat
    }

    init() {
        if (!this.audioCtx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContext();
        }
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    start() {
        if (this.isPlaying) return;
        this.init();
        this.isPlaying = true;
        this.current16thNote = 0;
        this.nextNoteTime = this.audioCtx.currentTime + 0.05;
        this.scheduler();
    }

    stop() {
        this.isPlaying = false;
        clearTimeout(this.timerID);
    }

    setBpm(bpm) {
        this.bpm = bpm;
    }

    toggleSoundMode() {
        this.soundMode = this.soundMode === 'classic' ? 'drum' : 'classic';
        return this.soundMode;
    }

    scheduler() {
        if (!this.isPlaying) return;

        // While there are notes that will need to play before the next interval,
        // schedule them and advance the pointer.
        while (this.nextNoteTime < this.audioCtx.currentTime + this.scheduleAheadTime) {
            this.scheduleNote(this.current16thNote, this.nextNoteTime);
            this.nextNote();
        }

        this.timerID = setTimeout(() => this.scheduler(), this.lookahead);
    }

    nextNote() {
        // Advance current note and time by a 16th note...
        const secondsPerBeat = 60.0 / this.bpm;
        // calculate 1/4 note length
        this.nextNoteTime += 0.25 * secondsPerBeat;

        this.current16thNote++;
        if (this.current16thNote === 16) {
            this.current16thNote = 0;
        }
    }

    scheduleNote(beatNumber, time) {
        // beatNumber is 0..15 (16th notes)
        // We only want to play on quarter notes for now (0, 4, 8, 12)
        if (beatNumber % 4 !== 0) return;

        const quarterBeat = beatNumber / 4; // 0, 1, 2, 3

        const isAccent = (quarterBeat === 0);

        // Visual callback (schedule it carefully or just call it now? 
        // For precise visual sync we usually use requestAnimationFrame checking currentTime, 
        // but for simple UI this is okayish or we can set a timeout)
        // Let's rely on the main loop to check visuals or set a precise timeout for UI.
        // For better performance, we'll schedule a draw callback.
        if (this.onBeat) {
             // We can't really schedule UI updates in the future easily with standard setTimout
             // due to main thread blocking. 
             // A common trick is to use the audio time to trigger the visual close to it.
             // We'll pass the exact time to the UI handler.
             this.onBeat(quarterBeat, time);
        }

        if (this.soundMode === 'classic') {
            this.playClassicClick(time, isAccent);
        } else {
            this.playDrumBeat(time, quarterBeat);
        }
    }

    playClassicClick(time, isAccent) {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);

        if (isAccent) {
            osc.frequency.value = 1200;
        } else {
            osc.frequency.value = 800;
        }

        gain.gain.setValueAtTime(1, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);

        osc.start(time);
        osc.stop(time + 0.05);
    }

    playDrumBeat(time, beat) {
        // Basic 4/4 Rock Beat:
        // Beat 1 (0): Kick
        // Beat 2 (1): Snare
        // Beat 3 (2): Kick + HiHat (or just Kick? Let's do Kick) -> Actually usually Kick - Snare - Kick - Snare
        // Let's do:
        // 0: Kick
        // 1: Snare
        // 2: Kick
        // 3: Snare
        // Plus Hi-Hats on every beat (or every 8th if we supported it, but we are doing quarters)
        
        // Hi-Hat on every beat
        this.playHiHat(time);

        if (beat === 0 || beat === 2) {
            this.playKick(time);
        }
        if (beat === 1 || beat === 3) {
            this.playSnare(time);
        }
    }

    playKick(time) {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);

        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);

        gain.gain.setValueAtTime(0.8, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);

        osc.start(time);
        osc.stop(time + 0.5);
    }

    playSnare(time) {
        // Snare is noise + tone
        const noiseBufferSize = this.audioCtx.sampleRate;
        const buffer = this.audioCtx.createBuffer(1, noiseBufferSize, this.audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < noiseBufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.audioCtx.createBufferSource();
        noise.buffer = buffer;
        const noiseFilter = this.audioCtx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 1000;
        const noiseGain = this.audioCtx.createGain();
        
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.audioCtx.destination);

        noiseGain.gain.setValueAtTime(0.6, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
        noise.start(time);
        noise.stop(time + 0.2);

        // Tone for "body"
        const osc = this.audioCtx.createOscillator();
        osc.type = 'triangle';
        const oscGain = this.audioCtx.createGain();
        osc.connect(oscGain);
        oscGain.connect(this.audioCtx.destination);
        
        osc.frequency.setValueAtTime(250, time); // 250Hz snare body
        oscGain.gain.setValueAtTime(0, time);
        oscGain.gain.linearRampToValueAtTime(0.4, time + 0.01); // attack
        oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);

        osc.start(time);
        osc.stop(time + 0.1);
    }

    playHiHat(time) {
        // High frequency noise
        const bufferSize = this.audioCtx.sampleRate * 0.1; // short buffer
        const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.audioCtx.createBufferSource();
        noise.buffer = buffer;
        
        const bandpass = this.audioCtx.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.value = 10000;

        const highpass = this.audioCtx.createBiquadFilter();
        highpass.type = 'highpass';
        highpass.frequency.value = 7000;

        const gain = this.audioCtx.createGain();
        
        noise.connect(bandpass);
        bandpass.connect(highpass);
        highpass.connect(gain);
        gain.connect(this.audioCtx.destination);

        gain.gain.setValueAtTime(0.3, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);

        noise.start(time);
        noise.stop(time + 0.05);
    }
}
