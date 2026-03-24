import { useState, useMemo } from 'react'
import { Search, Star, Clock, Calendar, Terminal, Folder, ChevronDown, Filter, Pencil, Check, X, EyeOff, Tag, FolderInput } from 'lucide-react'
import useStore from '../store/useStore'
import { formatDuration, formatDate } from '../utils/logParser'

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

export default function LogBrowser({ logs, isLoading, onSelectLog, selectedLog }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('date') // date, duration, name, tags
  const [filterStarred, setFilterStarred] = useState(false)
  const [showHidden, setShowHidden] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [editingFilename, setEditingFilename] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [selectedTags, setSelectedTags] = useState([]) // Tags to filter by
  const [sourceTab, setSourceTab] = useState('local') // 'local' or 'imports'
  
  const { logMetadata, renameLog, getAllTags } = useStore()
  const allTags = getAllTags()
  
  // Count logs by source
  const localCount = logs.filter(l => l.source === 'local' || !l.source).length
  const importsCount = logs.filter(l => l.source === 'imports').length
  
  const filteredLogs = useMemo(() => {
    let result = logs
    
    // Filter by source tab
    result = result.filter(log => {
      const logSource = log.source || 'local'
      return logSource === sourceTab
    })
    
    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      result = result.filter(log => {
        const meta = logMetadata[log.filename] || {}
        const tags = meta.tags || []
        return log.filename.toLowerCase().includes(query) ||
          (log.title && log.title.toLowerCase().includes(query)) ||
          tags.some(t => t.includes(query))
      })
    }
    
    // Filter starred
    if (filterStarred) {
      result = result.filter(log => logMetadata[log.filename]?.starred)
    }
    
    // Filter hidden (hidden by default unless showHidden is true)
    if (!showHidden) {
      result = result.filter(log => !logMetadata[log.filename]?.hidden)
    }
    
    // Filter by selected tags
    if (selectedTags.length > 0) {
      result = result.filter(log => {
        const meta = logMetadata[log.filename] || {}
        const tags = meta.tags || []
        return selectedTags.every(tag => tags.includes(tag))
      })
    }
    
    // Sort
    result = [...result].sort((a, b) => {
      switch (sortBy) {
        case 'date':
          return new Date(b.recordedAt) - new Date(a.recordedAt)
        case 'duration':
          return (b.duration || 0) - (a.duration || 0)
        case 'name':
          return a.filename.localeCompare(b.filename)
        case 'tags':
          const tagsA = (logMetadata[a.filename]?.tags || []).length
          const tagsB = (logMetadata[b.filename]?.tags || []).length
          return tagsB - tagsA
        default:
          return 0
      }
    })
    
    return result
  }, [logs, searchQuery, sortBy, filterStarred, showHidden, selectedTags, logMetadata, sourceTab])
  
  return (
    <div className="h-full flex flex-col bg-terminal-surface border-r border-terminal-border">
      {/* Source Tabs */}
      <div className="flex border-b border-terminal-border">
        <button
          onClick={() => setSourceTab('local')}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors
                    ${sourceTab === 'local' 
                      ? 'text-terminal-accent border-b-2 border-terminal-accent bg-terminal-bg/30' 
                      : 'text-terminal-text/60 hover:text-terminal-text hover:bg-terminal-bg/20'}`}
        >
          <Folder className="w-4 h-4" />
          Local
          {localCount > 0 && (
            <span className="text-xs bg-terminal-bg px-1.5 py-0.5 rounded-full">{localCount}</span>
          )}
        </button>
        <button
          onClick={() => setSourceTab('imports')}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors
                    ${sourceTab === 'imports' 
                      ? 'text-terminal-accent border-b-2 border-terminal-accent bg-terminal-bg/30' 
                      : 'text-terminal-text/60 hover:text-terminal-text hover:bg-terminal-bg/20'}`}
        >
          <FolderInput className="w-4 h-4" />
          Imports
          {importsCount > 0 && (
            <span className="text-xs bg-terminal-bg px-1.5 py-0.5 rounded-full">{importsCount}</span>
          )}
        </button>
      </div>
      
      {/* Header */}
      <div className="p-4 border-b border-terminal-border">
        {/*<div className="flex items-center gap-2 mb-3">
          <Terminal className="w-5 h-5 text-terminal-accent" />
          <h2 className="font-semibold text-lg">Terminal Logs</h2>
        </div>*/}
        
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-terminal-text/50" />
          <input
            type="text"
            placeholder="Search logs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-terminal-bg border border-terminal-border rounded-lg
                     text-sm focus:outline-none focus:border-terminal-accent transition-colors"
          />
        </div>
        
        {/* Filter Toggle */}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-1 mt-2 text-xs text-terminal-text/70 hover:text-terminal-accent transition-colors"
        >
          <Filter className="w-3 h-3" />
          Filters
          <ChevronDown className={`w-3 h-3 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
        </button>
        
        {/* Filters */}
        {showFilters && (
          <div className="mt-2 p-2 bg-terminal-bg rounded-lg animate-fade-in">
            <div className="flex gap-2 flex-wrap">
              {/* Sort dropdown */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-2 py-1 text-xs bg-terminal-surface border border-terminal-border rounded
                         focus:outline-none focus:border-terminal-accent"
              >
                <option value="date">Sort by Date</option>
                <option value="duration">Sort by Duration</option>
                <option value="name">Sort by Name</option>
                <option value="tags">Sort by Tags</option>
              </select>
              
              {/* Starred filter */}
              <button
                onClick={() => setFilterStarred(!filterStarred)}
                className={`flex items-center gap-1 px-2 py-1 text-xs rounded border transition-colors
                          ${filterStarred 
                            ? 'bg-terminal-yellow/20 border-terminal-yellow text-terminal-yellow' 
                            : 'border-terminal-border hover:border-terminal-accent'}`}
              >
                <Star className={`w-3 h-3 ${filterStarred ? 'fill-terminal-yellow' : ''}`} />
                Starred
              </button>
              
              {/* Show Hidden filter */}
              <button
                onClick={() => setShowHidden(!showHidden)}
                className={`flex items-center gap-1 px-2 py-1 text-xs rounded border transition-colors
                          ${showHidden 
                            ? 'bg-terminal-text/20 border-terminal-text/50 text-terminal-text' 
                            : 'border-terminal-border hover:border-terminal-accent'}`}
              >
                <EyeOff className="w-3 h-3" />
                Show Hidden
              </button>
            </div>
            
            {/* Tag filters */}
            {allTags.length > 0 && (
              <div className="mt-2 pt-2 border-t border-terminal-border">
                <div className="flex items-center gap-1 mb-1">
                  <Tag className="w-3 h-3 text-terminal-text/50" />
                  <span className="text-[10px] text-terminal-text/50">Filter by tags:</span>
                  {selectedTags.length > 0 && (
                    <button
                      onClick={() => setSelectedTags([])}
                      className="text-[10px] text-terminal-accent hover:underline ml-auto"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex gap-1 flex-wrap">
                  {allTags.map(tag => {
                    const color = getTagColor(tag)
                    const isSelected = selectedTags.includes(tag)
                    return (
                      <button
                        key={tag}
                        onClick={() => {
                          setSelectedTags(prev =>
                            prev.includes(tag)
                              ? prev.filter(t => t !== tag)
                              : [...prev, tag]
                          )
                        }}
                        className={`px-2 py-0.5 text-[10px] font-medium rounded-full border transition-all
                                  ${isSelected
                                    ? `${color.bg} ${color.text} ${color.border} ring-1 ring-offset-1 ring-offset-terminal-surface ring-white/20`
                                    : `${color.bg} ${color.text} ${color.border} opacity-60 hover:opacity-100`}`}
                      >
                        {tag}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* Log List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-4 text-center text-terminal-text/50">
            <div className="animate-pulse">Loading logs...</div>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-4 text-center text-terminal-text/50">
            {sourceTab === 'imports' ? (
              <FolderInput className="w-12 h-12 mx-auto mb-2 opacity-50" />
            ) : (
              <Folder className="w-12 h-12 mx-auto mb-2 opacity-50" />
            )}
            <p>{searchQuery || filterStarred || showHidden ? 'No matching logs found' : 'No logs found'}</p>
            <p className="text-xs mt-1">
              {sourceTab === 'imports' 
                ? 'Place .cast files in ~/logs/terminal_logs/imports' 
                : 'Place .cast files in ~/logs/terminal_logs'}
            </p>
          </div>
        ) : (
          <div className="p-2">
            {filteredLogs.map((log) => {
              const meta = logMetadata[log.filename] || {}
              const isSelected = selectedLog?.filename === log.filename
              const isEditing = editingFilename === log.filename
              const displayTitle = meta.customTitle || log.title || log.filename
              
              const handleStartEdit = (e) => {
                e.stopPropagation()
                setEditingFilename(log.filename)
                setEditingTitle(meta.customTitle || log.title || log.filename)
              }
              
              const handleSaveEdit = (e) => {
                e?.stopPropagation()
                renameLog(log.filename, editingTitle)
                setEditingFilename(null)
              }
              
              const handleCancelEdit = (e) => {
                e?.stopPropagation()
                setEditingFilename(null)
              }
              
              return (
                <div
                  key={log.filename}
                  className={`group w-full text-left p-3 rounded-lg mb-1 transition-all cursor-pointer
                            ${isSelected 
                              ? 'bg-terminal-accent/20 border border-terminal-accent' 
                              : 'hover:bg-terminal-bg border border-transparent'}`}
                  onClick={() => !isEditing && onSelectLog(log)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {meta.starred && (
                          <Star className="w-3 h-3 fill-terminal-yellow text-terminal-yellow flex-shrink-0" />
                        )}
                        {meta.hidden && (
                          <EyeOff className="w-3 h-3 text-terminal-text/40 flex-shrink-0" />
                        )}
                        
                        {isEditing ? (
                          <div className="flex items-center gap-1 flex-1" onClick={e => e.stopPropagation()}>
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEdit()
                                if (e.key === 'Escape') handleCancelEdit()
                              }}
                              autoFocus
                              className="flex-1 px-2 py-0.5 text-sm bg-terminal-bg border border-terminal-accent rounded
                                       focus:outline-none min-w-0"
                            />
                            <button
                              onClick={handleSaveEdit}
                              className="p-1 text-terminal-green hover:bg-terminal-green/20 rounded"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              onClick={handleCancelEdit}
                              className="p-1 text-terminal-red hover:bg-terminal-red/20 rounded"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="font-medium truncate text-sm">
                              {displayTitle}
                            </span>
                            <button
                              onClick={handleStartEdit}
                              className="p-1 opacity-0 group-hover:opacity-100 hover:bg-terminal-surface rounded transition-opacity"
                              title="Rename"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                      
                      {meta.customTitle && !isEditing && (
                        <div className="text-[10px] text-terminal-text/40 truncate">
                          {log.filename}
                        </div>
                      )}
                      
                      <div className="flex items-center gap-3 mt-1 text-xs text-terminal-text/60">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(log.recordedAt)}
                        </span>
                        {log.duration > 0 && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDuration(log.duration)}
                          </span>
                        )}
                      </div>
                      
                      {(meta.comments?.length > 0 || meta.markers?.length > 0) && (
                        <div className="flex gap-2 mt-1 text-xs">
                          {meta.comments?.length > 0 && (
                            <span className="text-terminal-purple">
                              {meta.comments.length} comment{meta.comments.length !== 1 ? 's' : ''}
                            </span>
                          )}
                          {meta.markers?.length > 0 && (
                            <span className="text-terminal-green">
                              {meta.markers.length} marker{meta.markers.length !== 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                      )}
                      
                      {/* Tags */}
                      {meta.tags?.length > 0 && (
                        <div className="flex gap-1 flex-wrap mt-1">
                          {meta.tags.map(tag => {
                            const color = getTagColor(tag)
                            return (
                              <span
                                key={tag}
                                className={`px-2 py-0.5 text-[10px] font-medium rounded-full border ${color.bg} ${color.text} ${color.border}`}
                              >
                                {tag}
                              </span>
                            )
                          })}
                        </div>
                      )}
                    </div>
                    
                    {/* Terminal dimensions and duration badge */}
                    <div className="flex gap-1 flex-shrink-0">
                      {log.width && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-terminal-bg rounded text-terminal-text/50">
                          {log.width}×{log.height}
                        </span>
                      )}
                      {log.duration > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-terminal-bg rounded text-terminal-text/50">
                          {formatDuration(log.duration)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      
      {/* Footer */}
      <div className="p-3 border-t border-terminal-border text-xs text-terminal-text/50">
        {filteredLogs.length} log{filteredLogs.length !== 1 ? 's' : ''}
        {filterStarred && ` (starred only)`}
        {showHidden && ` (showing hidden)`}
      </div>
    </div>
  )
}
