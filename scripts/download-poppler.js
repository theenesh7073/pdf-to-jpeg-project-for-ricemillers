const fs = require('fs');
const path = require('path');
const https = require('https');
const axios = require('axios');
const { execSync } = require('child_process');

// Platform-specific poppler URLs
const popplerUrls = {
  win32: 'https://github.com/oschwartz10612/poppler-windows/releases/download/v22.04.0-0/Release-22.04.0-0.zip'
};

async function downloadPoppler() {
  const platform = process.platform;
  const url = popplerUrls[platform];
  
  if (!url) {
    console.log(`No pre-built poppler for ${platform}, skipping download`);
    return;
  }

  const popplerDir = path.join(__dirname, '..', 'poppler');
  const platformDir = path.join(popplerDir, platform);
  
  // Create directories
  if (!fs.existsSync(popplerDir)) {
    fs.mkdirSync(popplerDir, { recursive: true });
  }
  
  if (!fs.existsSync(platformDir)) {
    fs.mkdirSync(platformDir, { recursive: true });
  }

  // Check if already downloaded
  const binDir = path.join(platformDir, 'bin');
  if (fs.existsSync(binDir) && fs.readdirSync(binDir).length > 0) {
    console.log('Poppler already downloaded');
    return;
  }

  console.log(`Downloading Poppler for ${platform}...`);
  
  try {
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream'
    });
    
    const zipPath = path.join(platformDir, 'poppler.zip');
    const writer = fs.createWriteStream(zipPath);
    
    response.data.pipe(writer);
    
    await new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
    
    console.log('Download complete, extracting...');
    
    // Extract using PowerShell on Windows
    if (platform === 'win32') {
      const extractCommand = `powershell -command "Expand-Archive -Path '${zipPath}' -DestinationPath '${platformDir}' -Force"`;
      execSync(extractCommand);
      
      // Move files from poppler-* folder to platform directory
      const extractedFolders = fs.readdirSync(platformDir).filter(name => 
        name.startsWith('poppler-') && fs.statSync(path.join(platformDir, name)).isDirectory()
      );
      
      if (extractedFolders.length > 0) {
        const extractedPath = path.join(platformDir, extractedFolders[0]);
        const binSource = path.join(extractedPath, 'Library', 'bin');
        const binDest = path.join(platformDir, 'bin');
        
        if (fs.existsSync(binSource)) {
          if (!fs.existsSync(binDest)) {
            fs.mkdirSync(binDest, { recursive: true });
          }
          
          // Copy all files from bin source to bin dest
          const files = fs.readdirSync(binSource);
          files.forEach(file => {
            fs.copyFileSync(
              path.join(binSource, file),
              path.join(binDest, file)
            );
          });
          
          console.log('Poppler binaries extracted successfully');
        }
      }
    }
    
    // Clean up
    if (fs.existsSync(zipPath)) {
      fs.unlinkSync(zipPath);
    }
    
    console.log('Poppler setup complete!');
    
  } catch (error) {
    console.error('Failed to download/extract Poppler:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  downloadPoppler();
}

module.exports = downloadPoppler;