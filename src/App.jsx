import { useState, useEffect, useRef } from 'react'
import LogBrowser from './components/LogBrowser'
import Player from './components/Player'
import useStore from './store/useStore'
import { Terminal, RefreshCw, AlertCircle, Sun, Moon, Download, Upload } from 'lucide-react'

function App() {
  const [logs, setLogs] = useState([])
  const [selectedLog, setSelectedLog] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [logDir, setLogDir] = useState('')
  const [importStatus, setImportStatus] = useState(null) // { type: 'success' | 'error', message: string }
  const fileInputRef = useRef(null)
  
  const { theme, toggleTheme, logMetadata, exportData, importData } = useStore()
  
  // Apply theme class to document - run immediately and on changes
  useEffect(() => {
    const applyTheme = () => {
      document.documentElement.classList.remove('light', 'dark')
      document.documentElement.classList.add(theme)
      document.body.classList.remove('light', 'dark')
      document.body.classList.add(theme)
    }
    applyTheme()
  }, [theme])
  
  // Also apply on initial hydration
  useEffect(() => {
    const unsubscribe = useStore.subscribe((state) => {
      document.documentElement.classList.remove('light', 'dark')
      document.documentElement.classList.add(state.theme)
      document.body.classList.remove('light', 'dark')
      document.body.classList.add(state.theme)
    })
    return unsubscribe
  }, [])
  
  // Fetch logs from server
  const fetchLogs = async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/logs')
      if (!response.ok) {
        throw new Error(`Failed to fetch logs: ${response.statusText}`)
      }
      const data = await response.json()
      setLogs(data.logs || [])
      setLogDir(data.logDir || '')
    } catch (err) {
      console.error('Error fetching logs:', err)
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }
  
  useEffect(() => {
    fetchLogs()
  }, [])
  
  // Update document title based on selected recording
  useEffect(() => {
    if (selectedLog) {
      const meta = logMetadata[selectedLog.filename] || {}
      const title = meta.customTitle || selectedLog.title || selectedLog.filename
      document.title = `${title} - Terminal Log Player`
    } else {
      document.title = 'Terminal Log Player'
    }
  }, [selectedLog, logMetadata])
  
  // Handle log selection - include custom title if set
  const handleSelectLog = (log) => {
    const meta = logMetadata[log.filename] || {}
    setSelectedLog({ ...log, title: meta.customTitle || log.title })
  }
  
  // Handle back from player
  const handleBack = () => {
    setSelectedLog(null)
  }
  
  // Export data to file
  const handleExport = () => {
    const data = exportData()
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `terminal-log-player-backup-${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    
    setImportStatus({ type: 'success', message: 'Data exported successfully!' })
    setTimeout(() => setImportStatus(null), 3000)
  }
  
  // Trigger file input
  const handleImportClick = () => {
    fileInputRef.current?.click()
  }
  
  // Handle file selection
  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    const reader = new FileReader()
    reader.onload = (event) => {
      const result = importData(event.target.result)
      if (result.success) {
        setImportStatus({ type: 'success', message: result.message })
      } else {
        setImportStatus({ type: 'error', message: result.message })
      }
      setTimeout(() => setImportStatus(null), 3000)
    }
    reader.onerror = () => {
      setImportStatus({ type: 'error', message: 'Failed to read file' })
      setTimeout(() => setImportStatus(null), 3000)
    }
    reader.readAsText(file)
    
    // Reset file input
    e.target.value = ''
  }
  
  return (
    <div className="h-screen flex flex-col bg-terminal-bg text-terminal-text">
      {/* Header */}
      <header className="bg-terminal-surface border-b border-terminal-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-terminal-accent/20 rounded-lg">
              <Terminal className="w-6 h-6 text-terminal-accent" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Terminal Log Player</h1>
              <p className="text-xs text-terminal-text/60">
                {selectedLog ? selectedLog.title || selectedLog.filename : (logDir || '~/logs/terminal_logs')}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="flex items-center p-2 bg-terminal-bg hover:bg-terminal-border rounded-lg transition-colors"
              title="Export data"
            >
              <Download className="w-5 h-5" />
            </button>
            
            <button
              onClick={handleImportClick}
              className="flex items-center gap-2 p-2 bg-terminal-bg hover:bg-terminal-border rounded-lg transition-colors"
              title="Import data"
            >
              <Upload className="w-5 h-5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileSelect}
              className="hidden"
            />
            
            <div className="w-px h-6 bg-terminal-border mx-1" />
            
            <button
              onClick={toggleTheme}
              className="p-2 bg-terminal-bg hover:bg-terminal-border rounded-lg transition-colors"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
            
            <button
              onClick={fetchLogs}
              disabled={isLoading}
              className="flex items-center gap-2 px-4 py-2 bg-terminal-bg hover:bg-terminal-border 
                       rounded-lg transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </header>
      
      {/* Main content */}
      <main className="flex-1 flex overflow-hidden">
        {error ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center p-8 max-w-md">
              <AlertCircle className="w-16 h-16 text-terminal-red mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Connection Error</h2>
              <p className="text-terminal-text/60 mb-4">{error}</p>
              <p className="text-sm text-terminal-text/50 mb-4">
                Make sure the server is running: <code className="bg-terminal-surface px-2 py-1 rounded">npm run dev</code>
              </p>
              <button
                onClick={fetchLogs}
                className="px-4 py-2 bg-terminal-accent text-terminal-bg rounded-lg hover:bg-terminal-accent/80"
              >
                Try Again
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex">
            {/* Sidebar - always visible */}
            <div className="w-80 flex-shrink-0 border-r border-terminal-border">
              <LogBrowser
                logs={logs}
                isLoading={isLoading}
                onSelectLog={handleSelectLog}
                selectedLog={selectedLog}
              />
            </div>
            
            {/* Main area - player or welcome screen */}
            {selectedLog ? (
              <Player log={selectedLog} onBack={handleBack} />
            ) : (
              <div className="flex-1 flex items-center justify-center bg-terminal-bg">
                <div className="text-center p-8 max-w-lg">
                  <div className="p-4 bg-terminal-surface rounded-2xl inline-block mb-6">
                    <Terminal className="w-16 h-16 text-terminal-accent" />
                  </div>
                  <h2 className="text-2xl font-bold mb-3">Welcome to Terminal Log Player</h2>
                  <p className="text-terminal-text/60 mb-6">
                    Select a recording from the sidebar to start playing. You can star recordings,
                    add comments at specific timestamps, and mark important moments.
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="p-4 bg-terminal-surface rounded-lg">
                      <div className="text-3xl font-bold text-terminal-accent mb-1">
                        {logs.length}
                      </div>
                      <div className="text-terminal-text/60">Recordings</div>
                    </div>
                    <div className="p-4 bg-terminal-surface rounded-lg">
                      <div className="text-3xl font-bold text-terminal-yellow mb-1">
                        {logs.filter(l => {
                          const meta = JSON.parse(localStorage.getItem('terminal-log-player-storage') || '{}')
                          return meta.state?.logMetadata?.[l.filename]?.starred
                        }).length}
                      </div>
                      <div className="text-terminal-text/60">Starred</div>
                    </div>
                  </div>
                  
                  {logs.length === 0 && !isLoading && (
                    <div className="mt-6 p-4 bg-terminal-surface/50 rounded-lg text-left">
                      <h3 className="font-semibold mb-2">Getting Started</h3>
                      <ol className="text-sm text-terminal-text/70 space-y-2 list-decimal list-inside">
                        <li>Record terminal sessions with <code className="bg-terminal-bg px-1 rounded">asciinema rec</code></li>
                        <li>Save recordings to <code className="bg-terminal-bg px-1 rounded">~/logs/terminal_logs/</code></li>
                        <li>Click Refresh to load new recordings</li>
                      </ol>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      
      {/* Import/Export status toast */}
      {importStatus && (
        <div className={`fixed bottom-4 right-4 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 z-50 
                      ${importStatus.type === 'success' 
                        ? 'bg-terminal-green text-white' 
                        : 'bg-terminal-red text-white'}`}
        >
          {importStatus.type === 'success' ? (
            <Download className="w-4 h-4" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          <span className="font-medium">{importStatus.message}</span>
        </div>
      )}
    </div>
  )
}

export default App
