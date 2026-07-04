const express = require('express');
const cors = require('cors');
const path = require('path');
const downloaderApi = require('./api/downloader');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure downloads directory exists
const downloadsDir = path.join(__dirname, 'downloads');
if (!fs.existsSync(downloadsDir)){
    fs.mkdirSync(downloadsDir);
}

app.use(cors());
app.use(express.json());

// Serve static files from 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api', downloaderApi);

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
