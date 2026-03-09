const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Disable GPU acceleration before app is ready
app.disableHardwareAcceleration();

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    resizable: false,
    show: false,
    webSecurity: false
  });

  mainWindow.loadFile('index.html');

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

// IPC handlers
ipcMain.handle('select-pdf-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
  });
  return result.filePaths[0];
});

ipcMain.handle('select-output-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  return result.filePaths[0];
});

ipcMain.handle('convert-pdf', async (event, { pdfPath, outputFolder, dpi }) => {
  try {
    console.log('Converting PDF:', pdfPath);
    console.log('Output folder:', outputFolder);
    console.log('DPI:', dpi);
    
    // Ensure output folder exists
    if (!fs.existsSync(outputFolder)) {
      fs.mkdirSync(outputFolder, { recursive: true });
      console.log('Created output folder:', outputFolder);
    }

    // Use pdftoppm directly with bundled Poppler
    const { exec } = require('child_process');
    const pdfName = path.basename(pdfPath, '.pdf');
    
    // Get bundled Poppler path (handle both dev and production)
    let popplerBinPath;
    if (app.isPackaged) {
      // In production, poppler is in extraResources
      popplerBinPath = path.join(process.resourcesPath, 'poppler', process.platform, 'bin');
    } else {
      // In development, poppler is in the project directory
      popplerBinPath = path.join(__dirname, 'poppler', process.platform, 'bin');
    }
    const pdftoppmPath = path.join(popplerBinPath, 'pdftoppm.exe');
    
    console.log('Using pdftoppm path:', pdftoppmPath);
    
    return new Promise((resolve, reject) => {
      // pdftoppm command: pdftoppm -jpeg -r 300 input.pdf output_prefix
      const outputPrefix = path.join(outputFolder, pdfName);
      const command = `"${pdftoppmPath}" -jpeg -r ${dpi} "${pdfPath}" "${outputPrefix}"`;
      
      console.log('Executing command:', command);
      
      exec(command, (error, stdout, stderr) => {
        if (error) {
          console.error('Conversion error:', error);
          reject(new Error(`PDF conversion failed: ${error.message}`));
          return;
        }
        
        console.log('Conversion stdout:', stdout);
        if (stderr) console.log('Conversion stderr:', stderr);
        
        // Check what files were created
        try {
          const createdFiles = fs.readdirSync(outputFolder).filter(file => 
            file.includes(pdfName) && (file.endsWith('.jpg') || file.endsWith('.jpeg'))
          );
          
          console.log('Files created:', createdFiles);
          
          resolve({
            success: true,
            files: createdFiles,
            totalPages: createdFiles.length,
            outputFolder: outputFolder
          });
        } catch (readError) {
          reject(new Error(`Could not read output folder: ${readError.message}`));
        }
      });
    });
    
  } catch (error) {
    console.error('PDF conversion error:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

ipcMain.handle('open-folder', async (event, folderPath) => {
  const { shell } = require('electron');
  shell.openPath(folderPath);
});

ipcMain.handle('ensure-folder-exists', async (event, folderPath) => {
  try {
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }
    return true;
  } catch (error) {
    return false;
  }
});

ipcMain.handle('load-settings', async () => {
  const settingsPath = path.join(app.getPath('userData'), 'settings.json');
  try {
    if (fs.existsSync(settingsPath)) {
      const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      console.log('Loaded settings:', settings);
      return settings;
    }
  } catch (error) {
    console.log('Error loading settings:', error);
  }
  return null;
});

ipcMain.handle('save-settings', async (event, settings) => {
  const settingsPath = path.join(app.getPath('userData'), 'settings.json');
  try {
    // Ensure the userData directory exists
    const userDataDir = app.getPath('userData');
    if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
    }
    
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
    console.log('Saved settings to:', settingsPath);
    return true;
  } catch (error) {
    console.log('Error saving settings:', error);
    return false;
  }
});