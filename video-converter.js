// Video to Audio Converter using FFmpeg.wasm
let ffmpeg = null;

async function loadFFmpeg() {
    const statusContainer = document.getElementById('ffmpegStatusContainer');

    // Security/Origin Check
    if (window.location.protocol === 'file:') {
        statusContainer.innerHTML = `
      <div class="setup-card">
        <h4><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg> Setup Required</h4>
        <p>FFmpeg requires a Secure Context to run in your browser. It cannot work by opening a file directly.</p>
        <div class="setup-steps">
          <div class="step-item">
            <span class="step-number">1</span>
            <span>Open this folder in <strong>VS Code</strong></span>
          </div>
          <div class="step-item">
            <span class="step-number">2</span>
            <span>Right-click <code>index.html</code></span>
          </div>
          <div class="step-item">
            <span class="step-number">3</span>
            <span>Select <strong>"Open with Live Server"</strong></span>
          </div>
        </div>
      </div>
    `;
        return null;
    }

    if (ffmpeg) return ffmpeg;

    statusContainer.innerHTML = `
    <div class="loading-status">
      <span class="spinner"></span>
      <span>Configuring Secure Processing Engine...</span>
    </div>
  `;

    // Dynamic load from CDN
    if (typeof FFmpeg === 'undefined') {
        await loadScript('https://unpkg.com/@ffmpeg/ffmpeg@0.11.6/dist/ffmpeg.min.js');
    }

    ffmpeg = FFmpeg.createFFmpeg({
        log: true,
        corePath: 'https://unpkg.com/@ffmpeg/core@0.11.0/dist/ffmpeg-core.js',
    });

    await ffmpeg.load();
    statusContainer.innerHTML = '';
    return ffmpeg;
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

const videoInput = document.getElementById('videoInput');
const videoDropzone = document.getElementById('videoDropzone');
const videoResults = document.getElementById('videoResults');
const videoBatchActions = document.getElementById('videoBatchActions');
const audioFormat = document.getElementById('audioFormat');
const audioBitrate = document.getElementById('audioBitrate');

// Click listener removed (handled by inline HTML onclick)
videoInput.addEventListener('change', (e) => handleVideoFiles(e.target.files));

videoDropzone.addEventListener('dragover', (e) => { e.preventDefault(); videoDropzone.classList.add('dragover'); });
videoDropzone.addEventListener('dragleave', () => videoDropzone.classList.remove('dragover'));
videoDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    videoDropzone.classList.remove('dragover');
    handleVideoFiles(e.dataTransfer.files);
});

async function handleVideoFiles(files) {
    const loaded = await loadFFmpeg();
    if (!loaded) return;

    videoBatchActions.style.display = 'flex';

    for (const file of files) {
        if (!file.type.startsWith('video/')) continue;
        await processVideo(file);
    }
}

async function processVideo(file) {
    const format = audioFormat.value; // mp3, m4a, wav
    const bitrate = audioBitrate.value; // 128k, etc.
    const outName = `${file.name.split('.')[0]}.${format}`;

    const card = document.createElement('div');
    card.className = 'audio-result-card';
    card.innerHTML = `
    <div class="audio-icon">
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
    </div>
    <div class="audio-info">
      <h4>${file.name}</h4>
      <div class="progress-container">
        <div class="progress-bar" style="width: 0%"></div>
      </div>
      <p class="status-text">Ready to extract...</p>
    </div>
    <div class="audio-action"></div>
  `;
    videoResults.appendChild(card);

    const progressBar = card.querySelector('.progress-bar');
    const statusText = card.querySelector('.status-text');
    const actionDiv = card.querySelector('.audio-action');

    try {
        ffmpeg.setProgress(({ ratio }) => {
            const percent = Math.floor(ratio * 100);
            progressBar.style.width = `${percent}%`;
            statusText.innerText = `Extracting: ${percent}%`;
        });

        const { name } = file;
        ffmpeg.FS('writeFile', name, await FFmpeg.fetchFile(file));

        // Command generation
        const args = ['-i', name];
        if (format === 'mp3') {
            args.push('-b:a', bitrate, outName);
        } else if (format === 'm4a') {
            args.push('-c:a', 'aac', '-b:a', bitrate, outName);
        } else {
            args.push(outName);
        }

        await ffmpeg.run(...args);

        const data = ffmpeg.FS('readFile', outName);
        const blob = new Blob([data.buffer], { type: `audio/${format}` });
        const url = URL.createObjectURL(blob);

        progressBar.style.width = '100%';
        statusText.innerText = `Complete • ${formatSize(blob.size)}`;

        actionDiv.innerHTML = `
      <a href="${url}" download="${outName}" class="download-link">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      </a>
    `;

        // Cleanup
        ffmpeg.FS('unlink', name);
        ffmpeg.FS('unlink', outName);
    } catch (err) {
        statusText.innerText = "Error during extraction";
        console.error(err);
    }
}

document.getElementById('videoClearAll').addEventListener('click', () => {
    videoResults.innerHTML = '';
    videoBatchActions.style.display = 'none';
});

document.getElementById('addMoreVideos').addEventListener('click', () => videoInput.click());
