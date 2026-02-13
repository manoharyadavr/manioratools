const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const qualitySlider = document.getElementById('quality');
const qualityValue = document.getElementById('qualityValue');
const maxWidthInput = document.getElementById('maxWidth');
const outputTypeSelect = document.getElementById('outputType');
const resultsDiv = document.getElementById('results');
const downloadAllBtn = document.getElementById('downloadAll');
const applySettingsBtn = document.getElementById('applySettings');
const addMoreBtn = document.getElementById('addMore');
const clearAllBtn = document.getElementById('clearAll');
const batchActions = document.querySelector('.batch-actions');

// Tool Switching Logic
const toolViews = document.querySelectorAll('.tool-view');
const switcherBtns = document.querySelectorAll('.switcher-btn');

switcherBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const tool = btn.dataset.tool;

    // Toggle active buttons
    switcherBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Toggle active views
    toolViews.forEach(view => {
      view.classList.remove('active');
      if (view.id === `${tool}Tool`) view.classList.add('active');
    });

    // Load video-converter script if needed
    if (tool === 'video' && !window.videoLoaded) {
      const script = document.createElement('script');
      script.src = 'video-converter.js';
      document.body.appendChild(script);
      window.videoLoaded = true;
    }
  });
});

let compressedFiles = [];
let originalFiles = [];

// Quality slider
qualitySlider.addEventListener('input', () => {
  qualityValue.textContent = qualitySlider.value + '%';
});

// Drag and drop
dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('dragover');
});

dropzone.addEventListener('dragleave', () => {
  dropzone.classList.remove('dragover');
});

dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  handleFiles(e.dataTransfer.files);
});

// File input
fileInput.addEventListener('change', (e) => {
  handleFiles(e.target.files);
});

// Click on dropzone
dropzone.addEventListener('click', (e) => {
  if (e.target.tagName !== 'BUTTON' && !e.target.closest('button')) {
    fileInput.click();
  }
});

async function handleFiles(files) {
  // Now appending instead of resetting
  batchActions.style.display = 'none';

  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;

    // Check if already in originalFiles (optional but good)
    if (originalFiles.some(f => f.name === file.name && f.size === file.size)) continue;

    originalFiles.push(file);
    await compressAndRender(file);
  }

  if (originalFiles.length > 0) {
    batchActions.style.display = 'flex';
  }
}

async function compressAndRender(file) {
  const card = document.createElement('div');
  card.className = 'result-card';
  card.dataset.filename = file.name;

  const originalUrl = URL.createObjectURL(file);

  card.innerHTML = `
    <div class="comparison-slider">
      <!-- Original image defines the frame height -->
      <img class="original-img-base" src="${originalUrl}" alt="Original" />
      
      <!-- Compressed image sits as an overlay -->
      <div class="after-layer-overlay">
        <img class="compressed-img-overlay" src="" alt="Compressed" />
      </div>
      
      <div class="slider-handle">
        <div class="slider-line"></div>
        <div class="slider-button">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
      </div>
      
      <div class="slider-label before-label">Original</div>
      <div class="slider-label after-label">Compressed</div>
    </div>
    <div class="result-info">
      <h4>${file.name}</h4>
      <div class="stats-grid">
        <span class="original-size">Original: ${formatSize(file.size)}</span>
        <span class="compressed-size">Optimizing... <span class="spinner"></span></span>
      </div>
    </div>
    <div class="card-action"></div>
  `;
  resultsDiv.appendChild(card);

  initComparisonSlider(card);
  await compressFileIntoCard(file, card);
}

async function compressFileIntoCard(file, card) {
  try {
    const quality = parseInt(qualitySlider.value) / 100;
    const maxWidth = parseInt(maxWidthInput.value);
    const outputType = outputTypeSelect.value;

    const options = {
      maxSizeMB: 10,
      maxWidthOrHeight: maxWidth,
      useWebWorker: true,
      initialQuality: quality,
    };

    if (outputType === 'jpeg') {
      options.fileType = 'image/jpeg';
    } else if (outputType === 'png') {
      options.fileType = 'image/png';
    } else if (outputType === 'webp') {
      options.fileType = 'image/webp';
    }

    const compressed = await imageCompression(file, options);
    const savings = ((1 - compressed.size / file.size) * 100).toFixed(1);

    const url = URL.createObjectURL(compressed);
    const compressedImg = card.querySelector('.compressed-img-overlay');
    if (compressedImg) compressedImg.src = url;

    // Decide download filename based on chosen output type
    const originalName = file.name;
    const dotIndex = originalName.lastIndexOf('.');
    const baseName =
      dotIndex !== -1 ? originalName.substring(0, dotIndex) : originalName;

    let extFromType = '';
    if (outputType === 'jpeg') extFromType = '.jpg';
    else if (outputType === 'png') extFromType = '.png';
    else if (outputType === 'webp') extFromType = '.webp';
    else extFromType = dotIndex !== -1 ? originalName.substring(dotIndex) : '';

    const downloadName = 'compressed_' + baseName + extFromType;

    const statsGrid = card.querySelector('.stats-grid');
    statsGrid.innerHTML = `
      <span class="original-size">${formatSize(file.size)}</span>
      <span class="compressed-size">${formatSize(compressed.size)}</span>
      <span class="savings">-${savings}%</span>
    `;

    const actionDiv = card.querySelector('.card-action');
    actionDiv.innerHTML = `
      <a href="${url}" download="${downloadName}" class="download-link" title="Download Image">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      </a>
    `;

    // update compressedFiles entry
    const existingIndex = compressedFiles.findIndex((f) => f.name === downloadName);

    const entry = {
      name: downloadName,
      blob: compressed,
    };

    if (existingIndex >= 0) {
      compressedFiles[existingIndex] = entry;
    } else {
      compressedFiles.push(entry);
    }
  } catch (err) {
    card.querySelector('.compressed-size').innerHTML =
      `<span style="color:red;">Error: ${err.message}</span>`;
  }
}

// Apply button: re-compress all originals with new settings
applySettingsBtn.addEventListener('click', async () => {
  if (!originalFiles.length) return;

  const cards = Array.from(resultsDiv.getElementsByClassName('result-card'));

  for (const file of originalFiles) {
    const card = cards.find((c) => c.dataset.filename === file.name);
    if (!card) continue;

    // reset progress text
    card.querySelector('.compressed-size').innerHTML =
      'Optimizing... <span class="spinner"></span>';

    await compressFileIntoCard(file, card);
  }
});

// Download all one by one
downloadAllBtn.addEventListener('click', () => {
  compressedFiles.forEach((f) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(f.blob);
    link.download = f.name;
    link.click();
  });
});

// Add more files
addMoreBtn.addEventListener('click', () => {
  fileInput.click();
});

// Clear all results
clearAllBtn.addEventListener('click', () => {
  originalFiles = [];
  compressedFiles = [];
  resultsDiv.innerHTML = '';
  batchActions.style.display = 'none';
});

const scrollToTopBtn = document.getElementById('scrollToTop');

// Show/hide scroll to top button
window.addEventListener('scroll', () => {
  if (window.scrollY > 500) {
    scrollToTopBtn.classList.add('visible');
  } else {
    scrollToTopBtn.classList.remove('visible');
  }
});

// Scroll to top on click
scrollToTopBtn.addEventListener('click', () => {
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
});

function initComparisonSlider(card) {
  const slider = card.querySelector('.comparison-slider');
  const overlay = card.querySelector('.after-layer-overlay');
  const handle = card.querySelector('.slider-handle');
  let isDragging = false;

  const updateSlider = (x) => {
    const rect = slider.getBoundingClientRect();
    let position = ((x - rect.left) / rect.width) * 100;

    // Bounds
    position = Math.max(0, Math.min(100, position));

    // Original on left, Compressed on right
    // We clip the OVERLAY (Compressed) to show it on the right side
    overlay.style.clipPath = `inset(0 0 0 ${position}%)`;
    handle.style.left = `${position}%`;
  };

  const startDragging = (e) => {
    isDragging = true;
    slider.classList.add('dragging');
  };

  const stopDragging = () => {
    isDragging = false;
    slider.classList.remove('dragging');
  };

  const onMove = (e) => {
    if (!isDragging) return;
    const x = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
    updateSlider(x);
  };

  handle.addEventListener('mousedown', startDragging);
  window.addEventListener('mouseup', stopDragging);
  window.addEventListener('mousemove', onMove);

  handle.addEventListener('touchstart', startDragging);
  window.addEventListener('touchend', stopDragging);
  window.addEventListener('touchmove', onMove, { passive: false });

  // Set initial position
  overlay.style.clipPath = 'inset(0 0 0 50%)';
  handle.style.left = '50%';
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(2) + ' MB';
}

