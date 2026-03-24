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
    // Ensure directories exist
    await fs.mkdir(LOG_DIR, { recursive: true })
    const importsDir = path.join(LOG_DIR, 'imports')
    await fs.mkdir(importsDir, { recursive: true })
    
    const logFiles = []
    
    // Helper to process files from a directory
    const processDirectory = async (dir, source) => {
      const files = await fs.readdir(dir)
      
      for (const file of files) {
        const filePath = path.join(dir, file)
        const stats = await fs.stat(filePath)
        
        // Skip directories (including 'imports' in the main folder)
        if (!stats.isFile()) continue
        
        // Handle .cast, .json, and .asciinema files directly
        // Handle .log files only if they're in asciinema format
        const ext = path.extname(file).toLowerCase()
        
        let metadata = null
        if (['.cast', '.json', '.asciinema'].includes(ext)) {
          metadata = await parseLogMetadata(filePath, file, stats)
        } else if (ext === '.log') {
          // Check if .log file is in asciinema format
          const isAscii = await isAsciinemaFormat(filePath)
          if (isAscii) {
            metadata = await parseLogMetadata(filePath, file, stats)
          }
        }
        
        if (metadata) {
          metadata.source = source
          // For imports, prepend the subfolder to filename for API calls
          if (source === 'imports') {
            metadata.filename = `imports/${file}`
          }
          logFiles.push(metadata)
        }
      }
    }
    
    // Process main directory (local logs)
    await processDirectory(LOG_DIR, 'local')
    
    // Process imports directory
    try {
      await processDirectory(importsDir, 'imports')
    } catch (e) {
      // Imports folder might not exist or be empty - that's ok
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

// Extract commands from a cast file by parsing input events
app.get('/api/logs/:filename/commands', async (req, res) => {
  try {
    const filename = req.params.filename
    const filePath = path.join(LOG_DIR, filename)
    
    // Security check
    const resolvedPath = path.resolve(filePath)
    if (!resolvedPath.startsWith(path.resolve(LOG_DIR))) {
      return res.status(403).json({ error: 'Access denied' })
    }
    
    // Check file exists and size
    const stats = await fs.stat(filePath)
    if (!stats.isFile()) {
      return res.status(404).json({ error: 'File not found' })
    }
    if (stats.size > MAX_FILE_SIZE) {
      return res.status(413).json({ error: 'File too large' })
    }
    
    // Read and parse the cast file
    const content = await fs.readFile(filePath, 'utf-8')
    const lines = content.split('\n').filter(l => l.trim())
    
    if (lines.length === 0) {
      return res.json({ commands: [] })
    }
    
    // Skip header line
    const events = lines.slice(1)
    
    const commands = []
    let inputBuffer = ''
    let commandStartTime = 0
    let hasInputEvents = false
    
    for (const eventLine of events) {
      try {
        const event = JSON.parse(eventLine)
        const [timestamp, eventType, data] = event
        
        // Look for input events ("i" type) - these are what the user typed
        if (eventType === 'i') {
          hasInputEvents = true
          
          // Track when command started
          if (inputBuffer === '') {
            commandStartTime = timestamp
          }
          
          for (const char of data) {
            if (char === '\r' || char === '\n') {
              // Enter pressed - command complete
              const cmd = inputBuffer.trim()
              if (cmd && cmd.length > 0 && cmd.length < 1000) {
                // Filter out single control characters, arrows, etc.
                // but keep real commands
                const isControlOnly = /^[\x00-\x1f\x7f]+$/.test(cmd)
                if (!isControlOnly) {
                  commands.push({
                    id: `cmd-${commands.length}`,
                    timestamp: commandStartTime,
                    command: cmd
                  })
                }
              }
              inputBuffer = ''
            } else if (char === '\x7f' || char === '\b') {
              // Backspace - remove last character
              inputBuffer = inputBuffer.slice(0, -1)
            } else if (char === '\x03') {
              // Ctrl+C - clear current input
              inputBuffer = ''
            } else if (char === '\x15') {
              // Ctrl+U - clear line
              inputBuffer = ''
            } else if (char === '\x17') {
              // Ctrl+W - delete word
              inputBuffer = inputBuffer.replace(/\S+\s*$/, '')
            } else if (char >= ' ' || char === '\t') {
              // Regular printable character or tab
              inputBuffer += char
            }
            // Ignore other control characters (arrows, escape sequences, etc.)
          }
        }
      } catch {
        // Skip malformed event lines
      }
    }
    
    // If no input events found, the recording might only have output events
    // In that case, return empty - we can't reliably extract commands
    if (!hasInputEvents) {
      return res.json({ 
        commands: [],
        note: 'Recording does not contain input events. Enable stdin recording with: asciinema rec --stdin'
      })
    }
    
    res.json({ commands })
  } catch (error) {
    console.error('Error extracting commands:', error)
    res.status(500).json({ error: error.message })
  }
})

// Convert cast file to plain text (extracts all terminal output)
app.get('/api/logs/:filename/text', async (req, res) => {
  try {
    const filename = req.params.filename
    const filePath = path.join(LOG_DIR, filename)
    
    // Security check
    const resolvedPath = path.resolve(filePath)
    if (!resolvedPath.startsWith(path.resolve(LOG_DIR))) {
      return res.status(403).json({ error: 'Access denied' })
    }
    
    // Check file exists and size
    const stats = await fs.stat(filePath)
    if (!stats.isFile()) {
      return res.status(404).json({ error: 'File not found' })
    }
    if (stats.size > MAX_FILE_SIZE) {
      return res.status(413).json({ error: 'File too large' })
    }
    
    // Read and parse the cast file
    const content = await fs.readFile(filePath, 'utf-8')
    const lines = content.split('\n').filter(l => l.trim())
    
    if (lines.length === 0) {
      return res.status(400).json({ error: 'Empty file' })
    }
    
    // Skip header line, extract output events
    const events = lines.slice(1)
    let textOutput = ''
    
    for (const eventLine of events) {
      try {
        const event = JSON.parse(eventLine)
        const [timestamp, eventType, data] = event
        
        // Only include output events
        if (eventType === 'o' && data) {
          textOutput += data
        }
      } catch {
        // Skip malformed lines
      }
    }
    
    // Clean up ANSI escape sequences for cleaner text output
    // This regex removes common ANSI codes (colors, cursor movement, etc.)
    const cleanText = textOutput
      .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '') // CSI sequences
      .replace(/\x1b\][^\x07]*\x07/g, '')     // OSC sequences
      .replace(/\x1b[PX^_][^\x1b]*\x1b\\/g, '') // String sequences
      .replace(/\x1b[@-Z\\-_]/g, '')          // Single char escapes
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '') // Other control chars (except \t \n \r)
    
    // Set headers for file download
    const baseName = path.basename(filename, path.extname(filename))
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.txt"`)
    
    res.send(cleanText)
  } catch (error) {
    console.error('Error converting to text:', error)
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
