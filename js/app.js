document.addEventListener('DOMContentLoaded', () => {
    const audioEngine = new AudioEngine();

    // UI Elements
    const playBtn = document.getElementById('play-btn');
    const bpmSlider = document.getElementById('bpm-slider');
    const bpmDecreaseBtn = document.getElementById('bpm-decrease');
    const bpmIncreaseBtn = document.getElementById('bpm-increase');
    const bpmValueDisplay = document.getElementById('bpm-value');
    const soundModeBtn = document.getElementById('sound-mode-btn');
    const tapTempoBtn = document.getElementById('tap-tempo-btn');
    const visualizer = document.getElementById('visualizer');

    let tapTimes = [];

    // format BPM display
    const updateBpmDisplay = (bpm) => {
        bpmValueDisplay.textContent = bpm;
        bpmSlider.value = bpm;
    };

    // Update Engine BPM
    const updateEngineBpm = (bpm) => {
        const newBpm = Math.max(40, Math.min(240, bpm)); // Clamp
        audioEngine.setBpm(newBpm);
        updateBpmDisplay(newBpm);
    };

    // Event Listeners
    playBtn.addEventListener('click', () => {
        if (audioEngine.isPlaying) {
            audioEngine.stop();
            playBtn.classList.remove('playing');
            visualizer.classList.remove('active-beat', 'active-accent');
        } else {
            audioEngine.start();
            playBtn.classList.add('playing');
        }
    });

    bpmSlider.addEventListener('input', (e) => {
        updateEngineBpm(parseInt(e.target.value));
    });

    bpmDecreaseBtn.addEventListener('click', () => {
        updateEngineBpm(audioEngine.bpm - 1);
    });

    bpmIncreaseBtn.addEventListener('click', () => {
        updateEngineBpm(audioEngine.bpm + 1);
    });

    soundModeBtn.addEventListener('click', () => {
        const mode = audioEngine.toggleSoundMode();
        const valueSpan = soundModeBtn.querySelector('.value');
        valueSpan.textContent = mode.toUpperCase();
    });

    // Tap Tempo Logic
    tapTempoBtn.addEventListener('click', () => {
        const now = Date.now();
        // Remove taps older than 2 seconds
        tapTimes = tapTimes.filter(t => now - t < 2000);
        tapTimes.push(now);

        if (tapTimes.length > 2) {
            // Calculate avg interval
            let sumIntervals = 0;
            for (let i = 1; i < tapTimes.length; i++) {
                sumIntervals += tapTimes[i] - tapTimes[i - 1];
            }
            const avgInterval = sumIntervals / (tapTimes.length - 1);
            const tappedBpm = Math.round(60000 / avgInterval);
            updateEngineBpm(tappedBpm);

            // Visual feedback for tap
            tapTempoBtn.style.borderColor = 'var(--primary-color)';
            setTimeout(() => tapTempoBtn.style.borderColor = 'rgba(255,255,255,0.05)', 100);
        }
    });

    // Visualizer Hook
    audioEngine.onBeat = (quarterBeat, time) => {
        // quarterBeat is 0, 1, 2, 3
        const isAccent = (quarterBeat === 0);

        // Use requestAnimationFrame or verify timing? 
        // For simplicity, we just trigger the CSS class additions now. 
        // Sync might be slightly off due to Main Thread vs Audio Thread, but usually acceptable for this usage.

        // To be more precise we could use setTimeout based on (time - audioCtx.currentTime)
        // but let's try direct call first.

        requestAnimationFrame(() => {
            if (isAccent) {
                visualizer.classList.add('active-accent');
                visualizer.classList.remove('active-beat');
            } else {
                visualizer.classList.add('active-beat');
                visualizer.classList.remove('active-accent');
            }

            // Remove class after short duration
            setTimeout(() => {
                visualizer.classList.remove('active-beat', 'active-accent');
            }, 100);
        });
    };
});
