const express = require('express');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();
const downloadsDir = path.join(__dirname, '../downloads');

// Helper function to execute yt-dlp and return stdout
const executeYtDlp = (args) => {
    return new Promise((resolve, reject) => {
        const process = spawn('yt-dlp', args);
        let stdout = '';
        let stderr = '';

        process.stdout.on('data', (data) => {
            stdout += data.toString();
        });

        process.stderr.on('data', (data) => {
            stderr += data.toString();
        });

        process.on('close', (code) => {
            if (code !== 0) {
                console.error(`yt-dlp error: ${stderr}`);
                reject(new Error(stderr || 'yt-dlp failed'));
            } else {
                resolve(stdout);
            }
        });
    });
};

// Endpoint 1: Extract Metadata
router.post('/extract', async (req, res) => {
    const { url } = req.body;
    
    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    try {
        // Use --dump-json to get all metadata
        const args = ['--dump-json', '--no-playlist', url];
        const output = await executeYtDlp(args);
        
        // Output might contain multiple lines if it's a playlist, but we used --no-playlist
        const metadata = JSON.parse(output.trim().split('\n')[0]);
        
        // Find best audio size for videos that don't have merged audio (like YouTube)
        let bestAudio = metadata.formats.filter(f => f.vcodec === 'none' && f.acodec !== 'none')
            .sort((a, b) => (b.filesize || b.filesize_approx || 0) - (a.filesize || a.filesize_approx || 0))[0];
        let audioSize = bestAudio ? (bestAudio.filesize || bestAudio.filesize_approx || 0) : 0;

        // Find available video formats and estimate sizes
        let videoFormats = metadata.formats.filter(f => f.vcodec !== 'none' && f.height);
        let uniqueHeights = [...new Set(videoFormats.map(f => f.height))].sort((a, b) => b - a);
        
        let availableQualities = uniqueHeights.map(h => {
            let f = videoFormats.find(vf => vf.height === h);
            let size = (f.filesize || f.filesize_approx || 0);
            if (f.acodec === 'none') size += audioSize;
            return {
                height: h,
                sizeBytes: size
            };
        }).filter(q => q.sizeBytes > 0);

        res.json({
            title: metadata.title,
            thumbnail: metadata.thumbnail,
            duration: metadata.duration_string || metadata.duration,
            platform: metadata.extractor,
            id: metadata.id,
            qualities: availableQualities
        });
    } catch (error) {
        console.error('Extraction error:', error);
        res.status(500).json({ error: 'Failed to extract video details. Check if the URL is valid and supported.' });
    }
});

// Endpoint 2: Download Media
router.post('/download', async (req, res) => {
    const { url, height } = req.body;
    
    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    const fileId = uuidv4();
    // Template for yt-dlp to save the file
    const outputTemplate = path.join(downloadsDir, `${fileId}.%(ext)s`);

    try {
        // Build format string based on requested height
        let formatStr = 'best';
        if (height) {
            formatStr = `bestvideo[height<=${height}]+bestaudio/best[height<=${height}]/best`;
        }
        const args = ['-f', formatStr, '-o', outputTemplate, '--no-playlist', url];
        
        await executeYtDlp(args);
        
        // Find the downloaded file
        const files = fs.readdirSync(downloadsDir);
        const downloadedFile = files.find(file => file.startsWith(fileId));
        
        if (!downloadedFile) {
            throw new Error('File was not downloaded successfully');
        }

        const filePath = path.join(downloadsDir, downloadedFile);
        
        // We will send the file path or ID back to the client, and they can download it via a GET request
        // Alternatively, we can just trigger the download directly. 
        // Let's return a download URL.
        res.json({ downloadUrl: `/api/file/${downloadedFile}` });

    } catch (error) {
        console.error('Download error:', error);
        res.status(500).json({ error: 'Failed to download video.' });
    }
});

// Endpoint 3: Serve the downloaded file
router.get('/file/:filename', (req, res) => {
    const { filename } = req.params;
    const filePath = path.join(downloadsDir, filename);

    if (fs.existsSync(filePath)) {
        res.download(filePath, filename, (err) => {
            if (err) {
                console.error('Error sending file:', err);
            }
            // Optional: Delete file after sending to save space
            fs.unlink(filePath, (unlinkErr) => {
                if (unlinkErr) console.error('Error deleting file:', unlinkErr);
            });
        });
    } else {
        res.status(404).send('File not found');
    }
});

module.exports = router;
