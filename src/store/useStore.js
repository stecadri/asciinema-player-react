import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const useStore = create(
  persist(
    (set, get) => ({
      // Current state
      selectedLog: null,
      isPlaying: false,
      currentTime: 0,
      
      // Theme (persisted)
      theme: 'dark', // 'dark' or 'light'
      
      // Terminal color palette (persisted)
      terminalPalette: 'asciinema', // asciinema, monokai, tango, solarized-dark, solarized-light, dracula, nord
      
      // Log metadata (persisted)
      logMetadata: {}, // { [filename]: { starred, comments, markers, customTitle, ... } }
      
      // Actions
      setSelectedLog: (log) => set({ selectedLog: log, isPlaying: false, currentTime: 0 }),
      
      // Toggle theme
      toggleTheme: () => set((state) => ({
        theme: state.theme === 'dark' ? 'light' : 'dark'
      })),
      
      setTheme: (theme) => set({ theme }),
      setTerminalPalette: (terminalPalette) => set({ terminalPalette }),
      setIsPlaying: (isPlaying) => set({ isPlaying }),
      setCurrentTime: (currentTime) => set({ currentTime }),
      
      // Rename a log (custom title)
      renameLog: (filename, customTitle) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              customTitle: customTitle.trim() || null
            }
          }
        }
      }),
      
      // Star a log
      toggleStar: (filename) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              starred: !metadata.starred,
              starredAt: !metadata.starred ? new Date().toISOString() : null
            }
          }
        }
      }),
      
      // Hide a log
      toggleHidden: (filename) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              hidden: !metadata.hidden,
              hiddenAt: !metadata.hidden ? new Date().toISOString() : null
            }
          }
        }
      }),
      
      // Add a comment
      addComment: (filename, comment) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        const comments = metadata.comments || []
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              comments: [
                ...comments,
                {
                  id: Date.now(),
                  text: comment.text,
                  timestamp: comment.timestamp,
                  createdAt: new Date().toISOString()
                }
              ]
            }
          }
        }
      }),
      
      // Delete a comment
      deleteComment: (filename, commentId) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        const comments = (metadata.comments || []).filter(c => c.id !== commentId)
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              comments
            }
          }
        }
      }),
      
      // Add a timestamp marker
      addMarker: (filename, marker) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        const markers = metadata.markers || []
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              markers: [
                ...markers,
                {
                  id: Date.now(),
                  startTime: marker.startTime,
                  endTime: marker.endTime || null,
                  label: marker.label || '',
                  color: marker.color || '#7aa2f7',
                  createdAt: new Date().toISOString()
                }
              ]
            }
          }
        }
      }),
      
      // Update a marker
      updateMarker: (filename, markerId, updates) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        const markers = (metadata.markers || []).map(m => 
          m.id === markerId ? { ...m, ...updates } : m
        )
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              markers
            }
          }
        }
      }),
      
      // Delete a marker
      deleteMarker: (filename, markerId) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        const markers = (metadata.markers || []).filter(m => m.id !== markerId)
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              markers
            }
          }
        }
      }),
      
      // Add a tag
      addTag: (filename, tag) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        const tags = metadata.tags || []
        const normalizedTag = tag.trim().toLowerCase()
        if (!normalizedTag || tags.includes(normalizedTag)) return state
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              tags: [...tags, normalizedTag]
            }
          }
        }
      }),
      
      // Remove a tag
      removeTag: (filename, tag) => set((state) => {
        const metadata = state.logMetadata[filename] || {}
        const tags = (metadata.tags || []).filter(t => t !== tag)
        return {
          logMetadata: {
            ...state.logMetadata,
            [filename]: {
              ...metadata,
              tags
            }
          }
        }
      }),
      
      // Get all unique tags across all logs
      getAllTags: () => {
        const state = get()
        const allTags = new Set()
        Object.values(state.logMetadata).forEach(meta => {
          (meta.tags || []).forEach(tag => allTags.add(tag))
        })
        return Array.from(allTags).sort()
      },
      
      // Get metadata for a specific log
      getLogMetadata: (filename) => {
        const state = get()
        return state.logMetadata[filename] || { starred: false, comments: [], markers: [], tags: [] }
      },
      
      // Get all starred logs
      getStarredLogs: () => {
        const state = get()
        return Object.entries(state.logMetadata)
          .filter(([_, meta]) => meta.starred)
          .map(([filename, meta]) => ({ filename, ...meta }))
      },
      
      // Export all data to JSON
      exportData: () => {
        const state = get()
        const exportPayload = {
          version: 1,
          exportedAt: new Date().toISOString(),
          theme: state.theme,
          terminalPalette: state.terminalPalette,
          logMetadata: state.logMetadata
        }
        return JSON.stringify(exportPayload, null, 2)
      },
      
      // Import data from JSON
      importData: (jsonString) => {
        try {
          const data = JSON.parse(jsonString)
          
          // Validate the import
          if (!data || typeof data !== 'object') {
            throw new Error('Invalid data format')
          }
          
          // Handle version 1 format
          if (data.version === 1 || (data.logMetadata && typeof data.logMetadata === 'object')) {
            set((state) => ({
              theme: data.theme || state.theme,
              terminalPalette: data.terminalPalette || state.terminalPalette,
              logMetadata: {
                ...state.logMetadata,
                ...data.logMetadata
              }
            }))
            return { success: true, message: 'Data imported successfully' }
          }
          
          throw new Error('Unrecognized data format')
        } catch (error) {
          return { success: false, message: error.message }
        }
      },
      
      // Clear all data
      clearAllData: () => {
        set({ logMetadata: {}, theme: 'dark', terminalPalette: 'asciinema' })
      }
    }),
    {
      name: 'terminal-log-player-storage',
      partialize: (state) => ({ logMetadata: state.logMetadata, theme: state.theme, terminalPalette: state.terminalPalette })
    }
  )
)

export default useStore
