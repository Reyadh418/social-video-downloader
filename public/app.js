document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('download-form');
    const urlInput = document.getElementById('video-url');
    const clearBtn = document.getElementById('clear-btn');
    const submitBtn = document.getElementById('submit-btn');
    
    const loaderSection = document.getElementById('loader-section');
    const loaderText = document.getElementById('loader-text');
    
    const errorSection = document.getElementById('error-section');
    const errorMessage = document.getElementById('error-message');
    
    const resultSection = document.getElementById('result-section');
    const downloadActionBtn = document.getElementById('download-action-btn');
    const qualityContainer = document.getElementById('quality-container');
    const qualitySelect = document.getElementById('quality-select');
    
    // UI Elements for result
    const videoThumbnail = document.getElementById('video-thumbnail');
    const videoTitle = document.getElementById('video-title');
    const videoPlatform = document.getElementById('video-platform');
    const videoDuration = document.getElementById('video-duration');

    let currentVideoUrl = '';

    const formatBytes = (bytes) => {
        if (!bytes || bytes === 0) return 'Unknown Size';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    // Show/Hide Clear Button
    urlInput.addEventListener('input', () => {
        if (urlInput.value.trim().length > 0) {
            clearBtn.classList.remove('hidden');
        } else {
            clearBtn.classList.add('hidden');
        }
    });

    clearBtn.addEventListener('click', () => {
        urlInput.value = '';
        clearBtn.classList.add('hidden');
        urlInput.focus();
    });

    // Handle Form Submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const url = urlInput.value.trim();
        if (!url) return;

        currentVideoUrl = url;

        // Reset UI
        errorSection.classList.add('hidden');
        resultSection.classList.add('hidden');
        loaderSection.classList.remove('hidden');
        loaderText.textContent = 'Extracting video details...';
        submitBtn.disabled = true;

        try {
            const response = await fetch('/api/extract', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to extract video.');
            }

            // Populate Result Card
            videoThumbnail.src = data.thumbnail || 'https://via.placeholder.com/640x360?text=No+Thumbnail';
            videoTitle.textContent = data.title || 'Unknown Title';
            videoDuration.textContent = data.duration ? data.duration : '';
            
            // Set Platform Icon
            let iconClass = 'fas fa-video';
            let platformName = data.platform || 'Video';
            
            if (data.platform) {
                const plat = data.platform.toLowerCase();
                if (plat.includes('youtube')) iconClass = 'fab fa-youtube';
                else if (plat.includes('instagram')) iconClass = 'fab fa-instagram';
                else if (plat.includes('tiktok')) iconClass = 'fab fa-tiktok';
                else if (plat.includes('facebook')) iconClass = 'fab fa-facebook';
            }
            
            videoPlatform.innerHTML = `<i class="${iconClass}"></i> ${platformName}`;

            // Handle Qualities
            if (data.qualities && data.qualities.length > 0) {
                qualitySelect.innerHTML = '';
                data.qualities.forEach(q => {
                    const option = document.createElement('option');
                    option.value = q.height;
                    option.textContent = `${q.height}p - ${formatBytes(q.sizeBytes)}`;
                    qualitySelect.appendChild(option);
                });
                qualityContainer.classList.remove('hidden');
            } else {
                qualityContainer.classList.add('hidden');
            }

            // Show Result
            loaderSection.classList.add('hidden');
            resultSection.classList.remove('hidden');

        } catch (error) {
            loaderSection.classList.add('hidden');
            errorSection.classList.remove('hidden');
            errorMessage.textContent = error.message;
        } finally {
            submitBtn.disabled = false;
        }
    });

    // Handle Download Action
    downloadActionBtn.addEventListener('click', async () => {
        if (!currentVideoUrl) return;

        // Update UI
        resultSection.classList.add('hidden');
        loaderSection.classList.remove('hidden');
        loaderText.textContent = 'Downloading media on server (this might take a while)...';
        
        try {
            const height = qualitySelect.value || null;
            const response = await fetch('/api/download', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: currentVideoUrl, height })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to process download.');
            }

            // Hide loader
            loaderSection.classList.add('hidden');
            
            // Trigger actual download in the browser
            const downloadUrl = data.downloadUrl;
            
            // Create a temporary link to download
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = ''; // Browser will use the server's filename
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            
            // Show result again
            resultSection.classList.remove('hidden');

        } catch (error) {
            loaderSection.classList.add('hidden');
            errorSection.classList.remove('hidden');
            errorMessage.textContent = error.message;
        }
    });
});
