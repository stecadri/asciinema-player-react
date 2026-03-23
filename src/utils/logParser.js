// Format timestamp as mm:ss or hh:mm:ss
export function formatTimestamp(seconds) {
  if (typeof seconds !== 'number' || isNaN(seconds)) return '0:00'
  
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

// Format duration in human readable format
export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || isNaN(seconds)) return '0s'
  
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`
  } else if (mins > 0) {
    return `${mins}m ${secs}s`
  }
  return `${secs}s`
}

// Parse timestamp string to seconds
export function parseTimestamp(str) {
  if (!str) return null
  
  const parts = str.split(':').map(Number)
  if (parts.some(isNaN)) return null
  
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  } else if (parts.length === 2) {
    return parts[0] * 60 + parts[1]
  } else if (parts.length === 1) {
    return parts[0]
  }
  return null
}

// Format date
export function formatDate(dateStr) {
  if (!dateStr) return 'Unknown date'
  
  try {
    const date = new Date(dateStr)
    if (isNaN(date.getTime())) return 'Unknown date'
    
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return 'Unknown date'
  }
}

// Parse date from filename
export function parseDateFromFilename(filename) {
  // Try various date patterns
  const patterns = [
    /(\d{4}-\d{2}-\d{2}[T_]\d{2}[:-]\d{2}[:-]\d{2})/,
    /(\d{4}-\d{2}-\d{2})/,
    /(\d{8}_\d{6})/,
    /(\d{8})/
  ]
  
  for (const pattern of patterns) {
    const match = filename.match(pattern)
    if (match) {
      const dateStr = match[1]
        .replace(/_/g, 'T')
        .replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')
        .replace(/(\d{2})(\d{2})(\d{2})$/, '$1:$2:$3')
      
      const date = new Date(dateStr)
      if (!isNaN(date.getTime())) {
        return date.toISOString()
      }
    }
  }
  
  return null
}

// Generate share data
export function generateShareData(log, markers, comments) {
  return {
    title: log.title || log.filename,
    duration: log.duration,
    recordedAt: log.recordedAt,
    markerCount: markers.length,
    commentCount: comments.length
  }
}

// Parse asciinema log header
export function parseLogHeader(content) {
  try {
    // Asciinema v2 format: first line is JSON header
    const firstLine = content.split('\n')[0]
    const header = JSON.parse(firstLine)
    
    return {
      version: header.version,
      width: header.width,
      height: header.height,
      timestamp: header.timestamp,
      duration: header.duration,
      title: header.title,
      env: header.env
    }
  } catch {
    return null
  }
}
