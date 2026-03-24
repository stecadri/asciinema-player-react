import { useEffect, useRef, useState, useCallback } from 'react'
import { 
  Play, Pause, SkipBack, SkipForward,
  Maximize2, Settings, Star, MessageSquare, Share2, Flag,
  X, Plus, Trash2, Clock, AlertCircle, Loader2, EyeOff, Eye, Tag, Terminal, Copy, Check, FileText, ChevronRight
} from 'lucide-react'
import useStore from '../store/useStore'
import { formatTimestamp, formatDuration, formatDate, parseTimestamp, generateShareData } from '../utils/logParser'

// Color palette for tags - vibrant, accessible colors
const TAG_COLORS = [
  { bg: 'bg-rose-500/20', text: 'text-rose-400', border: 'border-rose-500/30' },
  { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30' },
  { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-amber-500/30' },
  { bg: 'bg-lime-500/20', text: 'text-lime-400', border: 'border-lime-500/30' },
  { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/30' },
  { bg: 'bg-teal-500/20', text: 'text-teal-400', border: 'border-teal-500/30' },
  { bg: 'bg-cyan-500/20', text: 'text-cyan-400', border: 'border-cyan-500/30' },
  { bg: 'bg-sky-500/20', text: 'text-sky-400', border: 'border-sky-500/30' },
  { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30' },
  { bg: 'bg-indigo-500/20', text: 'text-indigo-400', border: 'border-indigo-500/30' },
  { bg: 'bg-violet-500/20', text: 'text-violet-400', border: 'border-violet-500/30' },
  { bg: 'bg-purple-500/20', text: 'text-purple-400', border: 'border-purple-500/30' },
  { bg: 'bg-fuchsia-500/20', text: 'text-fuchsia-400', border: 'border-fuchsia-500/30' },
  { bg: 'bg-pink-500/20', text: 'text-pink-400', border: 'border-pink-500/30' },
]

function getTagColor(tag) {
  let hash = 0
  for (let i = 0; i < tag.length; i++) {
    hash = tag.charCodeAt(i) + ((hash << 5) - hash)
  }
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

export default function Player({ log, onBack }) {
  const playerRef = useRef(null)
  const containerRef = useRef(null)
  const playerInstanceRef = useRef(null)
  const timeIntervalRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(log?.duration || 0)
  const [speed, setSpeed] = useState(1)
  const [showSettings, setShowSettings] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const [showMarkers, setShowMarkers] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [newMarkerStart, setNewMarkerStart] = useState('')
  const [newMarkerEnd, setNewMarkerEnd] = useState('')
  const [newMarkerLabel, setNewMarkerLabel] = useState('')
  const [markerMode, setMarkerMode] = useState('point') // point or range
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [visibleBubbles, setVisibleBubbles] = useState([]) // Comments shown as floating bubbles
  const shownCommentsRef = useRef(new Set()) // Track which comments have already been shown
  const [showTags, setShowTags] = useState(false)
  const [newTag, setNewTag] = useState('')
  const [showCommands, setShowCommands] = useState(false)
  const [commands, setCommands] = useState([])
  const [commandsLoading, setCommandsLoading] = useState(false)
  const [commandsNote, setCommandsNote] = useState(null)
  const [copiedCommandId, setCopiedCommandId] = useState(null)
  
  const { 
    toggleStar, toggleHidden, addComment, deleteComment, addMarker, deleteMarker, addTag, removeTag, getLogMetadata,
    terminalPalette, setTerminalPalette
  } = useStore()
  
  const metadata = getLogMetadata(log?.filename)
  const isStarred = metadata.starred
  const isHidden = metadata.hidden
  const comments = metadata.comments || []
  const markers = metadata.markers || []
  const tags = metadata.tags || []
  
  // Reset shown comments when log changes
  useEffect(() => {
    shownCommentsRef.current = new Set()
    setVisibleBubbles([])
  }, [log?.filename])
  
  // Fetch commands when log changes
  useEffect(() => {
    if (!log?.filename) return
    
    const fetchCommands = async () => {
      setCommandsLoading(true)
      setCommandsNote(null)
      try {
        const response = await fetch(`http://localhost:3001/api/logs/${encodeURIComponent(log.filename)}/commands`)
        if (response.ok) {
          const data = await response.json()
          setCommands(data.commands || [])
          setCommandsNote(data.note || null)
        }
      } catch (err) {
        console.error('Failed to fetch commands:', err)
        setCommands([])
      } finally {
        setCommandsLoading(false)
      }
    }
    
    fetchCommands()
  }, [log?.filename])
  
  // Show comment bubbles at their timestamps during playback
  useEffect(() => {
    if (!isPlaying) return
    
    comments.forEach(comment => {
      // Show comment if we're within 1 second of its timestamp and haven't shown it yet
      if (
        currentTime >= comment.timestamp &&
        currentTime < comment.timestamp + 1.0 &&
        !shownCommentsRef.current.has(comment.id)
      ) {
        shownCommentsRef.current.add(comment.id)
        const bubbleId = `${comment.id}-${Date.now()}`
        setVisibleBubbles(prev => [...prev, { ...comment, bubbleId }])
        
        // Remove bubble after 4 seconds
        setTimeout(() => {
          setVisibleBubbles(prev => prev.filter(b => b.bubbleId !== bubbleId))
        }, 4000)
      }
    })
  }, [currentTime, comments, isPlaying])
  
  // Reset shown comments when seeking backwards
  useEffect(() => {
    // Clear the set of shown comments when user seeks to allow re-showing
    const currentShown = shownCommentsRef.current
    comments.forEach(comment => {
      if (currentTime < comment.timestamp) {
        currentShown.delete(comment.id)
      }
    })
  }, [currentTime, comments])
  
  // Initialize player
  useEffect(() => {
    if (!log || !playerRef.current) return
    
    let isCancelled = false
    
    // Store current time before cleanup (for speed changes)
    const preservedTime = playerInstanceRef.current ? currentTime : 0
    const wasPlaying = isPlaying
    
    // Cleanup previous instance
    if (timeIntervalRef.current) {
      clearInterval(timeIntervalRef.current)
      timeIntervalRef.current = null
    }
    if (playerInstanceRef.current) {
      try {
        playerInstanceRef.current.dispose()
      } catch (e) {
        // Ignore disposal errors
      }
      playerInstanceRef.current = null
    }
    playerRef.current.innerHTML = ''
    
    setIsLoading(true)
    setError(null)
    setCurrentTime(0)
    setIsPlaying(false)
    setDuration(log.duration || 0)
    
    // Check if file is too large
    if (log.tooLarge) {
      setError(`File is too large to play (${Math.round(log.size / 1024 / 1024)}MB). Maximum supported size is 500MB.`)
      setIsLoading(false)
      return
    }
    
    // Use dynamic import for the player
    const initPlayer = async () => {
      try {
        // Dynamically import the library
        const AsciinemaPlayer = await import('asciinema-player')
        
        if (isCancelled || !playerRef.current) return
        
        console.log('Creating player for:', log.filename)
        console.log('Player container:', playerRef.current)
        
        const playerInstance = AsciinemaPlayer.create(
          `/api/logs/${encodeURIComponent(log.filename)}`,
          playerRef.current,
          {
            cols: log.width || 80,
            rows: log.height || 24,
            autoPlay: false,
            preload: true,
            loop: false,
            speed: speed,
            theme: terminalPalette || 'asciinema',
            fit: 'both',
            controls: false,
            idleTimeLimit: 2
          }
        )
        
        if (isCancelled) {
          playerInstance.dispose()
          return
        }
        
        playerInstanceRef.current = playerInstance
        console.log('Player instance created:', playerInstance)
        
        // The player is already created - set loading to false
        // The player will show its own loading state
        setIsLoading(false)
        
        // Restore playback position if we had one (e.g., speed change)
        if (preservedTime > 0) {
          setTimeout(() => {
            if (playerInstanceRef.current && !isCancelled) {
              playerInstanceRef.current.seek(preservedTime)
              setCurrentTime(preservedTime)
              if (wasPlaying) {
                playerInstanceRef.current.play()
                setIsPlaying(true)
              }
            }
          }, 100)
        }
        
        // Try to get duration once player loads the recording
        const checkDuration = async () => {
          try {
            const d = await playerInstance.getDuration()
            console.log('Got duration:', d)
            if (typeof d === 'number' && d > 0 && !isCancelled) {
              setDuration(d)
            }
          } catch (e) {
            console.log('Error getting duration, retrying...', e)
          }
        }
        
        // Check duration multiple times as the player loads
        checkDuration()
        setTimeout(checkDuration, 500)
        setTimeout(checkDuration, 1000)
        setTimeout(checkDuration, 2000)
        
        // Poll for current time
        timeIntervalRef.current = setInterval(async () => {
          if (playerInstanceRef.current && !isCancelled) {
            try {
              const time = await playerInstanceRef.current.getCurrentTime()
              if (typeof time === 'number') {
                setCurrentTime(time)
              }
            } catch (e) {
              // Ignore errors
            }
          }
        }, 500)
        
      } catch (err) {
        console.error('Failed to initialize player:', err)
        if (!isCancelled) {
          setError(err.message || 'Failed to load recording')
          setIsLoading(false)
        }
      }
    }
    
    initPlayer()
    
    return () => {
      isCancelled = true
      if (timeIntervalRef.current) {
        clearInterval(timeIntervalRef.current)
        timeIntervalRef.current = null
      }
      if (playerInstanceRef.current) {
        try {
          playerInstanceRef.current.dispose()
        } catch (e) {
          // Ignore 
        }
        playerInstanceRef.current = null
      }
    }
  }, [log?.filename, terminalPalette, speed])
  
  // Play/Pause
  const togglePlay = useCallback(() => {
    const player = playerInstanceRef.current
    if (player) {
      if (isPlaying) {
        player.pause()
        setIsPlaying(false)
      } else {
        player.play()
        setIsPlaying(true)
      }
    }
  }, [isPlaying])
  
  // Seek
  const seek = useCallback((time) => {
    const player = playerInstanceRef.current
    if (player) {
      const clampedTime = Math.max(0, Math.min(time, duration))
      player.seek(clampedTime)
      setCurrentTime(clampedTime)
    }
  }, [duration])
  
  // Handle progress bar click
  const handleProgressClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const percent = (e.clientX - rect.left) / rect.width
    seek(percent * duration)
  }
  
  // Handle keyboard controls
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      
      switch (e.key) {
        case ' ':
          e.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          e.preventDefault()
          seek(currentTime - 5)
          break
        case 'ArrowRight':
          e.preventDefault()
          seek(currentTime + 5)
          break
        case 'f':
          containerRef.current?.requestFullscreen?.()
          break
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [togglePlay, seek, currentTime])
  
  // Add comment handler
  const handleAddComment = () => {
    if (!newComment.trim()) return
    addComment(log.filename, {
      text: newComment.trim(),
      timestamp: currentTime
    })
    setNewComment('')
  }
  
  // Add marker handler
  const handleAddMarker = () => {
    const startTime = parseTimestamp(newMarkerStart) || currentTime
    const endTime = markerMode === 'range' && newMarkerEnd ? parseTimestamp(newMarkerEnd) : null
    
    addMarker(log.filename, {
      startTime,
      endTime,
      label: newMarkerLabel.trim() || `Marker at ${formatTimestamp(startTime)}`
    })
    
    setNewMarkerStart('')
    setNewMarkerEnd('')
    setNewMarkerLabel('')
  }
  
  // Share handler
  const handleShare = async () => {
    const shareData = generateShareData(log, markers, comments)
    const shareText = `Terminal Recording: ${shareData.title}\nDuration: ${formatDuration(shareData.duration)}\nRecorded: ${formatDate(shareData.recordedAt)}\n\n${markers.length} markers, ${comments.length} comments`
    
    try {
      await navigator.clipboard.writeText(shareText)
      alert('Share info copied to clipboard!')
    } catch (e) {
      console.error('Failed to copy:', e)
    }
  }
  
  if (!log) return null
  
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0
  
  return (
    <div ref={containerRef} className="flex-1 flex flex-col bg-terminal-bg overflow-hidden">
      {/* Toolbar - compact action bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-terminal-border bg-terminal-surface">
        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleStar(log.filename)}
            className={`p-2 rounded-lg transition-colors ${
              isStarred ? 'text-terminal-yellow' : 'hover:bg-terminal-bg'
            }`}
            title={isStarred ? 'Unstar' : 'Star'}
          >
            <Star className={`w-5 h-5 ${isStarred ? 'fill-terminal-yellow' : ''}`} />
          </button>
          <button
            onClick={() => toggleHidden(log.filename)}
            className={`p-2 rounded-lg transition-colors ${
              isHidden ? 'text-terminal-text/50 bg-terminal-bg' : 'hover:bg-terminal-bg'
            }`}
            title={isHidden ? 'Unhide' : 'Hide'}
          >
            {isHidden ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
          </button>
          <button
            onClick={() => {
              setShowComments(!showComments)
              setShowMarkers(false)
              setShowTags(false)
              setShowCommands(false)
              setShowSettings(false)
            }}
            className={`p-2 rounded-lg transition-colors relative ${
              showComments ? 'bg-terminal-bg text-terminal-accent' : 'hover:bg-terminal-bg'
            }`}
            title="Comments"
          >
            <MessageSquare className="w-5 h-5" />
            {comments.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-terminal-purple text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {comments.length}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setShowMarkers(!showMarkers)
              setShowComments(false)
              setShowTags(false)
              setShowCommands(false)
              setShowSettings(false)
            }}
            className={`p-2 rounded-lg transition-colors relative ${
              showMarkers ? 'bg-terminal-bg text-terminal-accent' : 'hover:bg-terminal-bg'
            }`}
            title="Markers"
          >
            <Flag className="w-5 h-5" />
            {markers.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-terminal-green text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {markers.length}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setShowTags(!showTags)
              setShowComments(false)
              setShowMarkers(false)
              setShowCommands(false)
              setShowSettings(false)
            }}
            className={`p-2 rounded-lg transition-colors relative ${
              showTags ? 'bg-terminal-bg text-terminal-accent' : 'hover:bg-terminal-bg'
            }`}
            title="Tags"
          >
            <Tag className="w-5 h-5" />
            {tags.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-terminal-accent text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {tags.length}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setShowCommands(!showCommands)
              setShowComments(false)
              setShowMarkers(false)
              setShowTags(false)
              setShowSettings(false)
            }}
            className={`p-2 rounded-lg transition-colors relative ${
              showCommands ? 'bg-terminal-bg text-terminal-accent' : 'hover:bg-terminal-bg'
            }`}
            title="Commands"
          >
            <Terminal className="w-5 h-5" />
            {commands.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-terminal-cyan text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {commands.length > 99 ? '99+' : commands.length}
              </span>
            )}
          </button>
          <button
            onClick={handleShare}
            className="p-2 hover:bg-terminal-bg rounded-lg transition-colors"
            title="Share"
          >
            <Share2 className="w-5 h-5" />
          </button>
          <a
            href={`/api/logs/${encodeURIComponent(log.filename)}/text`}
            download
            className="p-2 hover:bg-terminal-bg rounded-lg transition-colors"
            title="Export as text"
          >
            <FileText className="w-5 h-5" />
          </a>
          <button
            onClick={() => {
              setShowSettings(!showSettings)
              setShowComments(false)
              setShowMarkers(false)
              setShowTags(false)
              setShowCommands(false)
            }}
            className={`p-2 rounded-lg transition-colors ${
              showSettings ? 'bg-terminal-bg text-terminal-accent' : 'hover:bg-terminal-bg'
            }`}
            title="Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex items-center gap-2 text-sm text-terminal-text/60 flex-wrap">
          <span>{metadata.customTitle || log.title || log.filename} • {formatDate(log.recordedAt)}{duration > 0 ? ` • ${formatDuration(duration)}` : ''}</span>
          {tags.length > 0 && (
            <div className="flex gap-1 flex-wrap">
              {tags.map((tag) => {
                const color = getTagColor(tag)
                return (
                  <span
                    key={tag}
                    className={`px-2 py-0.5 text-xs font-medium rounded-full border ${color.bg} ${color.text} ${color.border}`}
                  >
                    {tag}
                  </span>
                )
              })}
            </div>
          )}
        </div>
      </div>
      
      {/* Main content area */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Player area */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0 relative">
          {/* Asciinema player - fills available height */}
          <div className="flex-1 flex items-center justify-center overflow-hidden relative bg-black" style={{ minHeight: '200px' }}>
            {isLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-terminal-text/60 bg-terminal-bg z-10">
                <Loader2 className="w-8 h-8 animate-spin text-terminal-accent" />
                <p>Loading recording...</p>
              </div>
            )}
            
            {error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center bg-terminal-bg z-10">
                <AlertCircle className="w-12 h-12 text-terminal-red" />
                <p className="text-terminal-red font-medium">Failed to load recording</p>
                <p className="text-sm text-terminal-text/60">{error}</p>
                <button
                  onClick={onBack}
                  className="mt-2 px-4 py-2 bg-terminal-surface hover:bg-terminal-border rounded-lg transition-colors"
                >
                  Go Back
                </button>
              </div>
            )}
            
            {/* Player container - fills available space */}
            <div 
              ref={playerRef} 
              className="asciinema-player-wrapper absolute inset-0 cursor-pointer"
              onClick={togglePlay}
            />
            
            {/* Custom centered play button overlay */}
            {!isPlaying && !isLoading && !error && (
              <div 
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    togglePlay()
                  }}
                  className="pointer-events-auto p-6 bg-white/90 hover:bg-white dark:bg-gray-800/90 dark:hover:bg-gray-800 
                           rounded-full shadow-2xl transform hover:scale-110 transition-all duration-200"
                >
                  <Play className="w-12 h-12 text-gray-900 dark:text-white ml-1" />
                </button>
              </div>
            )}
          </div>
          
          {/* Floating comment bubbles - outside overflow-hidden container */}
          {visibleBubbles.length > 0 && (
            <div className="absolute bottom-32 left-4 right-4 flex flex-col gap-2 z-50">
              {visibleBubbles.map((bubble, index) => (
                <div
                  key={bubble.bubbleId}
                  onClick={() => setShowComments(true)}
                  className="animate-fade-in-out bg-gray-900/95 dark:bg-gray-900/95 backdrop-blur-sm border border-gray-700 
                           rounded-lg px-4 py-2 shadow-lg max-w-md cursor-pointer hover:bg-gray-800/95 transition-colors"
                  style={{
                    animationDelay: `${index * 100}ms`
                  }}
                >
                  <div className="flex items-start gap-2">
                    <MessageSquare className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-white">{bubble.text}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        at {formatTimestamp(bubble.timestamp)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {/* Controls - sticky bottom */}
          <div className="flex-shrink-0 bg-terminal-surface border-t border-terminal-border">
            {/* Progress bar with markers and comments */}
            <div className="px-4 pt-3 pb-2">
              <div 
                className="relative h-1.5 bg-terminal-bg rounded-full cursor-pointer group"
                onClick={handleProgressClick}
              >
                {/* Progress */}
                <div 
                  className="absolute inset-y-0 left-0 bg-terminal-accent rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
                
                {/* Comments on progress bar (purple dots) */}
                {comments.map((comment) => {
                  const commentPos = (comment.timestamp / duration) * 100
                  return (
                    <div
                      key={comment.id}
                      className="absolute top-1/2 -translate-y-1/2 w-2 h-2 bg-purple-500 rounded-full cursor-pointer 
                               hover:scale-150 transition-transform z-10 group/comment"
                      style={{ left: `${commentPos}%`, transform: 'translateX(-50%) translateY(-50%)' }}
                      onClick={(e) => {
                        e.stopPropagation()
                        seek(comment.timestamp)
                      }}
                      title={comment.text}
                    >
                      <div className="opacity-0 group-hover/comment:opacity-100 absolute -top-8 left-1/2 -translate-x-1/2 
                                    bg-terminal-bg px-2 py-1 rounded text-xs whitespace-nowrap z-20 max-w-48 truncate
                                    border border-purple-500/30">
                        {comment.text}
                      </div>
                    </div>
                  )
                })}
                
                {/* Markers on progress bar (green dots/ranges) */}
                {markers.map((marker) => {
                  const markerPos = (marker.startTime / duration) * 100
                  const isRange = !!marker.endTime
                  const markerWidth = isRange 
                    ? ((marker.endTime - marker.startTime) / duration) * 100 
                    : 0
                  
                  return isRange ? (
                    // Range marker - green bar
                    <div
                      key={marker.id}
                      className="absolute top-0 h-full cursor-pointer group/marker bg-emerald-500/30 border-l-2 border-r border-emerald-500"
                      style={{
                        left: `${markerPos}%`,
                        width: `${Math.max(markerWidth, 0.5)}%`,
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        seek(marker.startTime)
                      }}
                      title={marker.label}
                    >
                      <div className="opacity-0 group-hover/marker:opacity-100 absolute -top-8 left-1/2 -translate-x-1/2 
                                    bg-terminal-bg px-2 py-1 rounded text-xs whitespace-nowrap z-20
                                    border border-emerald-500/30">
                        {marker.label}
                      </div>
                    </div>
                  ) : (
                    // Point marker - green dot
                    <div
                      key={marker.id}
                      className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-emerald-500 rounded-full cursor-pointer 
                               hover:scale-150 transition-transform z-10 group/marker border border-emerald-300"
                      style={{ left: `${markerPos}%`, transform: 'translateX(-50%) translateY(-50%)' }}
                      onClick={(e) => {
                        e.stopPropagation()
                        seek(marker.startTime)
                      }}
                      title={marker.label}
                    >
                      <div className="opacity-0 group-hover/marker:opacity-100 absolute -top-8 left-1/2 -translate-x-1/2 
                                    bg-terminal-bg px-2 py-1 rounded text-xs whitespace-nowrap z-20
                                    border border-emerald-500/30">
                        {marker.label}
                      </div>
                    </div>
                  )
                })}
                
                {/* Hover indicator */}
                <div className="absolute inset-y-0 left-0 right-0 opacity-0 group-hover:opacity-100">
                  <div className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-terminal-accent rounded-full shadow-lg"
                       style={{ left: `${progress}%`, transform: 'translate(-50%, -50%)' }} />
                </div>
              </div>
            </div>
            
            {/* Controls row */}
            <div className="flex items-center justify-between px-4 pb-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => seek(currentTime - 10)}
                  className="p-2 hover:bg-terminal-bg rounded-lg transition-colors"
                  title="Back 10s"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                
                <button
                  onClick={togglePlay}
                  className="p-3 bg-terminal-accent hover:bg-terminal-accent/80 rounded-full transition-colors"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause className="w-5 h-5 text-terminal-bg" />
                  ) : (
                    <Play className="w-5 h-5 text-terminal-bg ml-0.5" />
                  )}
                </button>
                
                <button
                  onClick={() => seek(currentTime + 10)}
                  className="p-2 hover:bg-terminal-bg rounded-lg transition-colors"
                  title="Forward 10s"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                
                {/* Skip to next command */}
                {commands.length > 0 && (
                  <button
                    onClick={() => {
                      const nextCmd = commands.find(cmd => cmd.timestamp > currentTime + 0.5)
                      if (nextCmd) {
                        seek(nextCmd.timestamp)
                      }
                    }}
                    className="p-2 hover:bg-terminal-bg rounded-lg transition-colors flex items-center gap-1"
                    title="Skip to next command"
                  >
                    <Terminal className="w-3 h-3" />
                    <ChevronRight className="w-3 h-3 -ml-1" />
                  </button>
                )}
                
                <span className="text-sm text-terminal-text/60 ml-2">
                  {formatTimestamp(currentTime)} / {formatTimestamp(duration)}
                </span>
              </div>
              
              <div className="flex items-center gap-2">
                {/* Speed control */}
                <div className="flex items-center bg-terminal-bg rounded-lg">
                  {[0.5, 1, 1.5, 2].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSpeed(s)}
                      className={`px-2 py-1 text-xs font-medium transition-colors ${
                        speed === s
                          ? 'bg-terminal-accent text-terminal-bg rounded-lg'
                          : 'text-terminal-text/60 hover:text-terminal-text'
                      }`}
                      title={`${s}x speed`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
                
                {/* Quick marker button */}
                <button
                  onClick={() => {
                    addMarker(log.filename, {
                      startTime: currentTime,
                      label: `Marker at ${formatTimestamp(currentTime)}`
                    })
                  }}
                  className="p-2 hover:bg-terminal-bg rounded-lg transition-colors"
                  title="Add marker at current time"
                >
                  <Flag className="w-4 h-4 text-terminal-green" />
                </button>
                
                {/* Fullscreen */}
                <button
                  onClick={() => containerRef.current?.requestFullscreen?.()}
                  className="p-2 hover:bg-terminal-bg rounded-lg transition-colors"
                  title="Fullscreen"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Side panels */}
        {(showComments || showMarkers || showTags || showCommands || showSettings) && (
          <div className="w-80 border-l border-terminal-border flex flex-col bg-terminal-surface overflow-hidden">
            {/* Comments panel */}
            {showComments && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-3 border-b border-terminal-border flex items-center justify-between">
                  <h3 className="font-semibold">Comments</h3>
                  <button onClick={() => setShowComments(false)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                {/* Add comment */}
                <div className="p-3 border-b border-terminal-border">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add a comment..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
                      className="flex-1 px-3 py-2 text-sm bg-terminal-bg border border-terminal-border rounded
                               focus:outline-none focus:border-terminal-accent"
                    />
                    <button
                      onClick={handleAddComment}
                      disabled={!newComment.trim()}
                      className="p-2 bg-terminal-accent text-terminal-bg rounded disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-terminal-text/50 mt-1">
                    At {formatTimestamp(currentTime)}
                  </p>
                </div>
                
                {/* Comments list */}
                <div className="flex-1 overflow-y-auto p-3">
                  {comments.length === 0 ? (
                    <p className="text-center text-terminal-text/50 text-sm py-4">
                      No comments yet
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {comments.map((comment) => (
                        <div key={comment.id} className="bg-terminal-bg p-3 rounded-lg">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm flex-1">{comment.text}</p>
                            <button
                              onClick={() => deleteComment(log.filename, comment.id)}
                              className="text-terminal-red hover:bg-terminal-red/20 p-1 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="flex items-center gap-2 mt-2 text-xs text-terminal-text/50">
                            <button
                              onClick={() => seek(comment.timestamp)}
                              className="flex items-center gap-1 hover:text-terminal-accent"
                            >
                              <Clock className="w-3 h-3" />
                              {formatTimestamp(comment.timestamp)}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {/* Markers panel */}
            {showMarkers && !showComments && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-3 border-b border-terminal-border flex items-center justify-between">
                  <h3 className="font-semibold">Markers</h3>
                  <button onClick={() => setShowMarkers(false)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                {/* Add marker */}
                <div className="p-3 border-b border-terminal-border space-y-2">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setMarkerMode('point')}
                      className={`flex-1 py-1 text-xs rounded ${
                        markerMode === 'point' ? 'bg-terminal-accent text-terminal-bg' : 'bg-terminal-bg'
                      }`}
                    >
                      Point
                    </button>
                    <button
                      onClick={() => setMarkerMode('range')}
                      className={`flex-1 py-1 text-xs rounded ${
                        markerMode === 'range' ? 'bg-terminal-accent text-terminal-bg' : 'bg-terminal-bg'
                      }`}
                    >
                      Range
                    </button>
                  </div>
                  
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Start (mm:ss)"
                      value={newMarkerStart}
                      onChange={(e) => setNewMarkerStart(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1 text-sm bg-terminal-bg border border-terminal-border rounded
                               focus:outline-none focus:border-terminal-accent"
                    />
                    {markerMode === 'range' && (
                      <input
                        type="text"
                        placeholder="End"
                        value={newMarkerEnd}
                        onChange={(e) => setNewMarkerEnd(e.target.value)}
                        className="flex-1 min-w-0 px-2 py-1 text-sm bg-terminal-bg border border-terminal-border rounded
                                 focus:outline-none focus:border-terminal-accent"
                      />
                    )}
                  </div>
                  
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Label (optional)"
                      value={newMarkerLabel}
                      onChange={(e) => setNewMarkerLabel(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddMarker()}
                      className="flex-1 px-2 py-1 text-sm bg-terminal-bg border border-terminal-border rounded
                               focus:outline-none focus:border-terminal-accent"
                    />
                    <button
                      onClick={handleAddMarker}
                      className="p-1 bg-terminal-green text-terminal-bg rounded"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <p className="text-xs text-terminal-text/50">
                    Current: {formatTimestamp(currentTime)}
                  </p>
                </div>
                
                {/* Markers list */}
                <div className="flex-1 overflow-y-auto p-3">
                  {markers.length === 0 ? (
                    <p className="text-center text-terminal-text/50 text-sm py-4">
                      No markers yet
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {markers
                        .sort((a, b) => a.startTime - b.startTime)
                        .map((marker) => (
                          <div key={marker.id} className="bg-terminal-bg p-3 rounded-lg">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1">
                                <p className="text-sm font-medium">{marker.label}</p>
                                <button
                                  onClick={() => seek(marker.startTime)}
                                  className="text-xs text-terminal-green hover:underline mt-1"
                                >
                                  {formatTimestamp(marker.startTime)}
                                  {marker.endTime && ` - ${formatTimestamp(marker.endTime)}`}
                                </button>
                              </div>
                              <button
                                onClick={() => deleteMarker(log.filename, marker.id)}
                                className="text-terminal-red hover:bg-terminal-red/20 p-1 rounded"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {/* Tags panel */}
            {showTags && !showComments && !showMarkers && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-3 border-b border-terminal-border flex items-center justify-between">
                  <h3 className="font-semibold">Tags</h3>
                  <button onClick={() => setShowTags(false)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                {/* Add tag */}
                <div className="p-3 border-b border-terminal-border">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add a tag..."
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newTag.trim()) {
                          addTag(log.filename, newTag.trim())
                          setNewTag('')
                        }
                      }}
                      className="flex-1 px-2 py-1 text-sm bg-terminal-bg border border-terminal-border rounded
                               focus:outline-none focus:border-terminal-accent"
                    />
                    <button
                      onClick={() => {
                        if (newTag.trim()) {
                          addTag(log.filename, newTag.trim())
                          setNewTag('')
                        }
                      }}
                      className="p-1 bg-terminal-green text-terminal-bg rounded"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                
                {/* Tags list */}
                <div className="flex-1 overflow-y-auto p-3">
                  {tags.length === 0 ? (
                    <p className="text-center text-terminal-text/50 text-sm py-4">
                      No tags yet
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag) => {
                        const color = getTagColor(tag)
                        return (
                          <span
                            key={tag}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-sm font-medium ${color.bg} ${color.text} ${color.border}`}
                          >
                            {tag}
                            <button
                              onClick={() => removeTag(log.filename, tag)}
                              className="hover:opacity-60 transition-opacity"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {/* Commands panel */}
            {showCommands && !showComments && !showMarkers && !showTags && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-3 border-b border-terminal-border flex items-center justify-between">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Terminal className="w-4 h-4" />
                    Commands
                    {commands.length > 0 && (
                      <span className="text-xs text-terminal-text/50">({commands.length})</span>
                    )}
                  </h3>
                  <button onClick={() => setShowCommands(false)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                {/* Commands list */}
                <div className="flex-1 overflow-y-auto">
                  {commandsLoading ? (
                    <div className="p-4 text-center">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto text-terminal-accent" />
                      <p className="text-sm text-terminal-text/50 mt-2">Extracting commands...</p>
                    </div>
                  ) : commands.length === 0 ? (
                    <div className="text-center text-terminal-text/50 text-sm py-4 px-3">
                      <p>No commands detected</p>
                      {commandsNote && (
                        <p className="mt-2 text-xs">
                          {commandsNote}
                        </p>
                      )}
                      {!commandsNote && (
                        <p className="mt-2 text-xs">
                          To capture commands, record with:<br />
                          <code className="text-terminal-cyan">asciinema rec --stdin</code>
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-terminal-border">
                      {commands.map((cmd) => (
                        <div
                          key={cmd.id}
                          className="p-3 hover:bg-terminal-bg/50 transition-colors group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <code className="text-sm font-mono text-terminal-cyan break-all block">
                                {cmd.command}
                              </code>
                              <button
                                onClick={() => seek(cmd.timestamp)}
                                className="text-xs text-terminal-text/50 hover:text-terminal-accent mt-1 flex items-center gap-1"
                              >
                                <Clock className="w-3 h-3" />
                                {formatTimestamp(cmd.timestamp)}
                              </button>
                            </div>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(cmd.command)
                                setCopiedCommandId(cmd.id)
                                setTimeout(() => setCopiedCommandId(null), 2000)
                              }}
                              className="p-1.5 hover:bg-terminal-surface rounded opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                              title="Copy command"
                            >
                              {copiedCommandId === cmd.id ? (
                                <Check className="w-4 h-4 text-terminal-green" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {/* Settings panel */}
            {showSettings && !showComments && !showMarkers && !showTags && !showCommands && (
              <div className="p-3 flex-1 overflow-y-auto">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">Settings</h3>
                  <button onClick={() => setShowSettings(false)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="space-y-4">
                  {/* Terminal Color Palette */}
                  <div>
                    <p className="text-xs text-terminal-text/50 mb-2"><strong>Terminal palette:</strong></p>
                    <p className="text-[10px] text-terminal-text/40 mb-2">Dark themes</p>
                    <div className="grid grid-cols-2 gap-1.5 mb-3">
                      {[
                        { id: 'asciinema', name: 'Asciinema', colors: ['#121314', '#d54e53', '#b9ca4a', '#e6c547', '#7aa6da', '#c397d8', '#70c0ba', '#eaeaea'] },
                        { id: 'monokai', name: 'Monokai', colors: ['#272822', '#f92672', '#a6e22e', '#f4bf75', '#66d9ef', '#ae81ff', '#a1efe4', '#f8f8f2'] },
                        { id: 'dracula', name: 'Dracula', colors: ['#282a36', '#ff5555', '#50fa7b', '#f1fa8c', '#bd93f9', '#ff79c6', '#8be9fd', '#f8f8f2'] },
                        { id: 'nord', name: 'Nord', colors: ['#2e3440', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#88c0d0', '#eceff4'] },
                        { id: 'solarized-dark', name: 'Solarized Dark', colors: ['#002b36', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#eee8d5'] },
                        { id: 'github-dark', name: 'GitHub Dark', colors: ['#0d1117', '#ff7b72', '#7ee787', '#d29922', '#79c0ff', '#d2a8ff', '#a5d6ff', '#c9d1d9'] },
                      ].map((palette) => (
                        <button
                          key={palette.id}
                          onClick={() => setTerminalPalette(palette.id)}
                          className={`p-2 rounded border text-left transition-all ${
                            terminalPalette === palette.id
                              ? 'border-terminal-accent bg-terminal-accent/10'
                              : 'border-terminal-border hover:border-terminal-accent/50'
                          }`}
                        >
                          <p className="text-xs font-medium mb-1.5">{palette.name}</p>
                          <div className="flex gap-0.5">
                            {palette.colors.slice(0, 8).map((color, i) => (
                              <div
                                key={i}
                                className="w-3 h-3 rounded-sm"
                                style={{ backgroundColor: color }}
                              />
                            ))}
                          </div>
                        </button>
                      ))}
                    </div>
                    
                    <p className="text-[10px] text-terminal-text/40 mb-2">Light themes</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'solarized-light', name: 'Solarized Light', colors: ['#fdf6e3', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#002b36'] },
                        { id: 'tango', name: 'Tango', colors: ['#eeeeec', '#cc0000', '#4e9a06', '#c4a000', '#3465a4', '#75507b', '#06989a', '#2e3436'] },
                        { id: 'github-light', name: 'GitHub Light', colors: ['#ffffff', '#cf222e', '#116329', '#4d2d00', '#0969da', '#8250df', '#1b7c83', '#24292f'] },
                        { id: 'one-light', name: 'One Light', colors: ['#fafafa', '#e45649', '#50a14f', '#c18401', '#4078f2', '#a626a4', '#0184bc', '#383a42'] },
                        { id: 'xcode', name: 'Xcode', colors: ['#ffffff', '#c41a16', '#007400', '#795da3', '#0000ff', '#a90d91', '#3f6e75', '#000000'] },
                        { id: 'papercolor', name: 'Paper Color', colors: ['#eeeeee', '#af0000', '#008700', '#5f8700', '#0087af', '#878787', '#005f87', '#444444'] },
                      ].map((palette) => (
                        <button
                          key={palette.id}
                          onClick={() => setTerminalPalette(palette.id)}
                          className={`p-2 rounded border text-left transition-all ${
                            terminalPalette === palette.id
                              ? 'border-terminal-accent bg-terminal-accent/10'
                              : 'border-terminal-border hover:border-terminal-accent/50'
                          }`}
                        >
                          <p className="text-xs font-medium mb-1.5">{palette.name}</p>
                          <div className="flex gap-0.5">
                            {palette.colors.slice(0, 8).map((color, i) => (
                              <div
                                key={i}
                                className="w-3 h-3 rounded-sm border border-terminal-border/30"
                                style={{ backgroundColor: color }}
                              />
                            ))}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div className="border-t border-terminal-border pt-4">
                    <div className="text-xs text-terminal-text/50 space-y-1">
                      <p><strong>Keyboard shortcuts:</strong></p>
                      <p>Space - Play/Pause</p>
                      <p>← / → - Seek ±5s</p>
                      <p>F - Fullscreen</p>
                    </div>
                  </div>
                  
                  <div className="text-xs text-terminal-text/50">
                    <p><strong>Player controls:</strong></p>
                    <p>Hover over the player to access play/pause, speed, and other controls.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
