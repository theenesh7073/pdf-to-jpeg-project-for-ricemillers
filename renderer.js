const { ipcRenderer } = require('electron');
const path = require('path');

let selectedPdfPath = '';
let currentOutputFolder = '';

// DOM elements
const selectFileBtn = document.getElementById('selectFileBtn');
const fileDisplay = document.getElementById('fileDisplay');
const fileName = document.getElementById('fileName');
const folderDisplay = document.getElementById('folderDisplay');
const changeFolderBtn = document.getElementById('changeFolderBtn');
const openFolderBtn = document.getElementById('openFolderBtn');
const convertBtn = document.getElementById('convertBtn');
const progress = document.getElementById('progress');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const results = document.getElementById('results');
const resultsText = document.getElementById('resultsText');
const openOutputBtn = document.getElementById('openOutputBtn');

// Initialize app
async function initApp() {
    try {
        const settings = await ipcRenderer.invoke('load-settings');
        
        if (settings && settings.outputFolder) {
            currentOutputFolder = settings.outputFolder;
            await ipcRenderer.invoke('ensure-folder-exists', currentOutputFolder);
            folderDisplay.textContent = currentOutputFolder;
        } else {
            // No output folder set - user must choose one
            folderDisplay.textContent = 'Please select an output folder';
            showNotification('Please select an output folder before converting', 'info');
        }
        
    } catch (error) {
        console.error('Error initializing app:', error);
        folderDisplay.textContent = 'Error loading settings';
    }
}

// Event listeners
selectFileBtn.addEventListener('click', async () => {
    try {
        const filePath = await ipcRenderer.invoke('select-pdf-file');
        if (filePath) {
            selectedPdfPath = filePath;
            fileName.textContent = path.basename(filePath);
            fileDisplay.classList.add('has-file');
            convertBtn.disabled = false;
        }
    } catch (error) {
        console.error('Error selecting file:', error);
        showNotification('Failed to select file', 'error');
    }
});

changeFolderBtn.addEventListener('click', async () => {
    try {
        const folderPath = await ipcRenderer.invoke('select-output-folder');
        if (folderPath) {
            currentOutputFolder = folderPath;
            folderDisplay.textContent = currentOutputFolder;
            
            // Save settings every time a folder is selected
            await ipcRenderer.invoke('save-settings', {
                outputFolder: currentOutputFolder
            });
            
            await ipcRenderer.invoke('ensure-folder-exists', currentOutputFolder);
            showNotification('Output folder set successfully!', 'success');
        }
    } catch (error) {
        console.error('Error selecting folder:', error);
        showNotification('Failed to select folder', 'error');
    }
});

openFolderBtn.addEventListener('click', async () => {
    try {
        await ipcRenderer.invoke('open-folder', currentOutputFolder);
    } catch (error) {
        console.error('Error opening folder:', error);
        showNotification('Failed to open folder', 'error');
    }
});

convertBtn.addEventListener('click', async () => {
    if (!selectedPdfPath) {
        showNotification('Please select a PDF file first', 'error');
        return;
    }
    
    if (!currentOutputFolder) {
        showNotification('Please select an output folder first', 'error');
        return;
    }
    
    try {
        const selectedDpi = document.querySelector('input[name="dpi"]:checked').value;
        
        // Show progress
        progress.style.display = 'block';
        results.style.display = 'none';
        convertBtn.disabled = true;
        updateProgress(0);
        
        const result = await ipcRenderer.invoke('convert-pdf', {
            pdfPath: selectedPdfPath,
            outputFolder: currentOutputFolder,
            dpi: selectedDpi
        });
        
        if (result.success) {
            showResults(result);
        } else {
            hideProgress();
            showNotification(`Conversion failed: ${result.error}`, 'error');
        }
        
    } catch (error) {
        console.error('Error during conversion:', error);
        hideProgress();
        showNotification('Conversion failed. Please try again.', 'error');
    }
});

openOutputBtn.addEventListener('click', async () => {
    try {
        await ipcRenderer.invoke('open-folder', currentOutputFolder);
    } catch (error) {
        console.error('Error opening output folder:', error);
    }
});

// Progress updates
ipcRenderer.on('conversion-progress', (event, data) => {
    updateProgress(data.percentage);
});

// Helper functions
function updateProgress(percentage) {
    progressFill.style.width = `${percentage}%`;
    progressText.textContent = `${percentage}%`;
}

function hideProgress() {
    progress.style.display = 'none';
    convertBtn.disabled = false;
}

function showResults(result) {
    hideProgress();
    results.style.display = 'block';
    
    let resultText = `Successfully converted ${result.totalPages} page(s) to JPEG!<br><br>`;
    resultText += `Output folder: ${result.outputFolder}<br><br>`;
    resultText += `Files created:<br>`;
    
    result.files.slice(0, 5).forEach(file => {
        resultText += `• ${file}<br>`;
    });
    
    if (result.files.length > 5) {
        resultText += `• ... and ${result.files.length - 5} more files`;
    }
    
    resultsText.innerHTML = resultText;
}

function showNotification(message, type) {
    // Simple notification - you can enhance this
    alert(message);
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);