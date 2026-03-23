import express from 'express'
import cors from 'cors'
import { promises as fs } from 'fs'
import { createReadStream } from 'fs'
import path from 'path'
import os from 'os'

const app = express()
const PORT = process.env.PORT || 3001

// Configure log directory
const LOG_DIR = path.join(os.homedir(), 'logs', 'terminal_logs')

// Maximum file size to process (1GB)
const MAX_FILE_SIZE = 1024 * 1024 * 1024

app.use(cors())
app.use(express.json())

// Read just the first line of a file (memory efficient for large files)
async function readFirstLine(filePath) {
  const handle = await fs.open(filePath, 'r')
  try {
    // Read first 16KB - enough for any JSON header
    const buffer = Buffer.alloc(16384)
    const { bytesRead } = await handle.read(buffer, 0, 16384, 0)
    if (bytesRead === 0) return null
    
    const content = buffer.toString('utf8', 0, bytesRead)
    const newlineIndex = content.indexOf('\n')
    return newlineIndex >= 0 ? content.substring(0, newlineIndex) : content
  } finally {
    await handle.close()
  }
}

// Check if a file is in asciinema format by reading first line only
async function isAsciinemaFormat(filePath) {
  try {
    const firstLine = await readFirstLine(filePath)
    if (!firstLine) return false
    
    const header = JSON.parse(firstLine)
    return header && header.version && header.width && header.height
  } catch {
    return false
  }
}

// Parse log file metadata from first line only
async function parseLogMetadata(filePath, filename, stats) {
  const metadata = {
    filename,
    size: stats.size,
    modifiedAt: stats.mtime.toISOString(),
    recordedAt: stats.mtime.toISOString(),
    duration: 0,
    width: 80,
    height: 24,
    title: filename.replace(/\.(cast|json|asciinema|log)$/, '')
  }
  
  // Skip files that are too large
  if (stats.size > MAX_FILE_SIZE) {
    metadata.tooLarge = true
    return metadata
  }
  
  try {
    const firstLine = await readFirstLine(filePath)
    if (firstLine) {
      const header = JSON.parse(firstLine)
      
      if (header.version) {
        metadata.width = header.width || 80
        metadata.height = header.height || 24
        metadata.duration = header.duration || 0
        
        if (header.timestamp) {
          metadata.recordedAt = new Date(header.timestamp * 1000).toISOString()
        }
        
        if (header.title) {
          metadata.title = header.title
        }
        
        if (header.env?.SHELL) {
          metadata.shell = header.env.SHELL
        }
      }
    }
  } catch (e) {
    // Ignore parse errors, use defaults
  }
  
  return metadata
}

// Get list of log files
app.get('/api/logs', async (req, res) => {
  try {
    // Ensure directory exists
    await fs.mkdir(LOG_DIR, { recursive: true })
    
    const files = await fs.readdir(LOG_DIR)
    const logFiles = []
    
    for (const file of files) {
      const filePath = path.join(LOG_DIR, file)
      const stats = await fs.stat(filePath)
      
      if (!stats.isFile()) continue
      
      // Handle .cast, .json, and .asciinema files directly
      // Handle .log files only if they're in asciinema format
      const ext = path.extname(file).toLowerCase()
      
      if (['.cast', '.json', '.asciinema'].includes(ext)) {
        const metadata = await parseLogMetadata(filePath, file, stats)
        logFiles.push(metadata)
      } else if (ext === '.log') {
        // Check if .log file is in asciinema format
        const isAscii = await isAsciinemaFormat(filePath)
        if (isAscii) {
          const metadata = await parseLogMetadata(filePath, file, stats)
          logFiles.push(metadata)
        }
      }
    }
    
    // Sort by recorded date, newest first
    logFiles.sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt))
    
    res.json({ 
      logs: logFiles,
      logDir: LOG_DIR
    })
  } catch (error) {
    console.error('Error reading logs:', error)
    res.status(500).json({ error: error.message })
  }
})

// Get specific log file content
app.get('/api/logs/:filename', async (req, res) => {
  try {
    const filename = req.params.filename
    const filePath = path.join(LOG_DIR, filename)
    
    // Security check - ensure file is in LOG_DIR
    const resolvedPath = path.resolve(filePath)
    if (!resolvedPath.startsWith(path.resolve(LOG_DIR))) {
      return res.status(403).json({ error: 'Access denied' })
    }
    
    // Check file exists
    const stats = await fs.stat(filePath)
    if (!stats.isFile()) {
      return res.status(404).json({ error: 'File not found' })
    }
    
    // Check file size
    if (stats.size > MAX_FILE_SIZE) {
      return res.status(413).json({ error: 'File too large' })
    }
    
    // Stream the file
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Content-Length', stats.size)
    
    const stream = createReadStream(filePath)
    stream.pipe(res)
    
    stream.on('error', (err) => {
      console.error('Stream error:', err)
      if (!res.headersSent) {
        res.status(500).json({ error: 'Error reading file' })
      }
    })
  } catch (error) {
    console.error('Error serving log:', error)
    res.status(500).json({ error: error.message })
  }
})

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', logDir: LOG_DIR })
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
  console.log(`Serving logs from: ${LOG_DIR}`)
})
