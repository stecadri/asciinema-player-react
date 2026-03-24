# asciinema-player-react

A modern React + Vite web application for browsing and playing asciinema terminal recordings with advanced features like starring, commenting, timestamp marking, tags, command extraction, and customizable terminal themes.

## Demo

![Demo](demo/screencast.gif)

## Features

### Playback & Navigation
- ▶️ **Play/Pause** - Full playback controls with keyboard shortcuts
- 📊 **Progress Bar** - Visual timeline with comment (purple) and marker (green) indicators
- 📝 **Text Selection** - Select and copy text from terminal recordings
- 🎨 **12 Terminal Palettes** - Dark themes (Asciinema, Monokai, Dracula, Nord, Solarized Dark, GitHub Dark) and Light themes (Solarized Light, Tango, GitHub Light, One Light, Xcode, Paper Color)

### Organization
- 📂 **Browse Logs** - View all `.cast` and asciinema-format `.log` files from `~/logs/terminal_logs`
- ⭐ **Star Videos** - Mark your favorite recordings
- 🏷️ **Tags** - Add colorful tags, filter and sort by tags
- 👁️ **Hide/Show** - Hide recordings from the main list with toggle to reveal
- ✏️ **Rename** - Give recordings custom names
- 🔍 **Search & Filter** - Search by name or tags, filter by starred/hidden

### Annotations
- 💬 **Comments** - Add timestamped comments that appear as floating bubbles during playback
- 🚩 **Markers** - Mark specific timestamps or ranges in videos

### Commands
- 💻 **Command Extraction** - View all commands typed during the recording (requires `--stdin` flag)
- 📋 **Copy Commands** - One-click copy any command to clipboard
- ⏱️ **Jump to Command** - Click timestamp to seek to when command was typed

### Data Management
- 📤 **Export Data** - Backup all settings, stars, comments, markers, tags to JSON file
- 📥 **Import Data** - Restore settings from backup (merges with existing data)
- 📄 **Export as Text** - Download recording terminal output as plain `.txt` file
- 🔗 **Share** - Copy recording info to clipboard
- 💾 **Local Storage** - All data persists locally, no database needed

### Appearance
- 🌓 **Light/Dark Mode** - Toggle between UI themes
- 🎨 **Modern UI** - Terminal-themed interface with Tailwind CSS

## Requirements

- **Node.js** 18+ (recommended: 20+)
- **npm** 9+
- **asciinema** (for recording terminal sessions)

## Quick Start

```bash
# Clone the repository
git clone https://github.com/yourusername/asciinema-player-react.git
cd asciinema-player-react

# Install dependencies
npm install

# Create the log directory (if it doesn't exist)
mkdir -p ~/logs/terminal_logs

# Start the development server
npm run dev
```

The app will be available at `http://localhost:5173`

## Installation on a New System

### Step 1: Install Prerequisites

**macOS:**
```bash
# Install Node.js via Homebrew
brew install node

# Install asciinema for recording
brew install asciinema
```

**Ubuntu/Debian:**
```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install asciinema
sudo apt-get install asciinema
```

**Windows (WSL recommended):**
```bash
# In WSL, follow Ubuntu instructions above
```

### Step 2: Clone and Install

```bash
# Clone the repository
git clone https://github.com/yourusername/asciinema-player-react.git
cd asciinema-player-react

# Install npm dependencies
npm install
```

### Step 3: Set Up Log Directory

```bash
# Create the default log directory
mkdir -p ~/logs/terminal_logs

# (Optional) Add some test recordings
asciinema rec ~/logs/terminal_logs/test-session.cast
```

### Step 4: Run the Application

```bash
# Development mode (with hot reload)
npm run dev

# Or run frontend and backend separately
npm run client   # Frontend only (port 5173)
npm run server   # Backend only (port 3001)
```

## Project Structure

```
asciinema-player-react/
├── public/
│   └── terminal.svg          # Favicon
├── server/
│   └── index.js              # Express API server
├── src/
│   ├── components/
│   │   ├── LogBrowser.jsx    # Sidebar with log list, search, filters
│   │   └── Player.jsx        # Main player component with controls
│   ├── store/
│   │   └── useStore.js       # Zustand state (theme, metadata, actions)
│   ├── utils/
│   │   └── logParser.js      # Log parsing & formatting utilities
│   ├── App.jsx               # Main app layout & routing
│   ├── main.jsx              # React entry point
│   └── index.css             # Tailwind CSS + theme variables
├── index.html                # HTML template
├── package.json              # Dependencies & scripts
├── vite.config.js            # Vite configuration
├── tailwind.config.js        # Tailwind CSS configuration
├── postcss.config.js         # PostCSS configuration
├── .gitignore                # Git ignore rules
└── README.md                 # This file
```

## Configuration

### Changing the Log Directory

Edit `server/index.js` and modify the `LOG_DIR` constant:

```javascript
const LOG_DIR = path.join(os.homedir(), 'your', 'custom', 'path')
```

### Port Configuration

| Service | Default Port | Config File |
|---------|--------------|-------------|
| Frontend (Vite) | 5173 | `vite.config.js` |
| Backend (Express) | 3001 | `server/index.js` |

### File Size Limit

By default, files larger than 500MB are skipped. Edit `MAX_FILE_SIZE` in `server/index.js` to change this.

## Usage

### Recording Terminal Sessions

```bash
# Basic recording
asciinema rec ~/logs/terminal_logs/my-session.cast

# With stdin capture (required for command extraction feature)
asciinema rec --stdin ~/logs/terminal_logs/my-session.cast

# With a custom title
asciinema rec -t "Installing Dependencies" ~/logs/terminal_logs/install.cast

# With idle time limit (pauses > 2s become 2s)
asciinema rec -i 2 ~/logs/terminal_logs/session.cast

# Recommended: combine options
asciinema rec --stdin -i 2 -t "My Session" ~/logs/terminal_logs/session.cast
```

### File Naming Convention

For better date/time parsing, name your files with timestamps:
- `2024-01-15_14-30-00.cast`
- `session_2024-01-15T14:30:00.cast`
- `my-recording-2024-01-15.cast`

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play/Pause |
| `←` | Seek back 5 seconds |
| `→` | Seek forward 5 seconds |
| `F` | Toggle fullscreen |

### Features Guide

| Feature | How to Use |
|---------|------------|
| **Star** | Click ⭐ icon to favorite a recording |
| **Hide** | Click 👁️ icon to hide from list (toggle "Show Hidden" to reveal) |
| **Rename** | Hover over log name → click pencil icon |
| **Comment** | Open comments panel → type at current timestamp |
| **Marker** | Click flag icon → choose point or range |
| **Tags** | Click tag icon → add tags, click to filter in sidebar |
| **Commands** | Click terminal icon → view extracted commands (needs `--stdin`) |
| **Share** | Click share icon → info copied to clipboard |
| **Export Text** | Click document icon → download recording as `.txt` file |
| **Theme** | Click sun/moon icon in header |
| **Palette** | Open settings → choose terminal color theme |
| **Export Data** | Click download icon in header → saves JSON backup |
| **Import Data** | Click upload icon in header → restore from backup |

## Tech Stack

| Category | Technology |
|----------|------------|
| Frontend | React 18, Vite 5 |
| Styling | Tailwind CSS |
| State Management | Zustand (with localStorage) |
| Icons | Lucide React |
| Player | asciinema-player 3.x |
| Backend | Express.js |
| Concurrency | concurrently |

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/logs` | GET | List all log files with metadata |
| `/api/logs/:filename` | GET | Stream specific log file content |
| `/api/logs/:filename/commands` | GET | Extract commands from recording (requires stdin capture) |
| `/api/logs/:filename/text` | GET | Download recording as plain text file |
| `/api/health` | GET | Health check endpoint |

## Local Storage Schema

Data is persisted in `localStorage` under the key `terminal-log-player-storage`:

```javascript
{
  "state": {
    "theme": "dark" | "light",
    "terminalPalette": "asciinema" | "monokai" | "dracula" | "nord" | "solarized-dark" | "solarized-light" | "github-dark" | "github-light" | "tango" | "one-light" | "xcode" | "papercolor",
    "logMetadata": {
      "[filename]": {
        "customTitle": string | null,
        "starred": boolean,
        "starredAt": string | null,
        "hidden": boolean,
        "hiddenAt": string | null,
        "tags": string[],
        "comments": [
          { "id": number, "text": string, "timestamp": number, "createdAt": string }
        ],
        "markers": [
          { "id": number, "startTime": number, "endTime": number | null, "label": string, "color": string, "createdAt": string }
        ]
      }
    }
  }
}
```

## Scripts

```bash
npm run dev      # Start both frontend and backend
npm run client   # Start frontend only
npm run server   # Start backend only
npm run build    # Build for production
npm run preview  # Preview production build
```

## Troubleshooting

### Port Already in Use

```bash
# Find and kill process on port 5173
lsof -i :5173 | grep LISTEN | awk '{print $2}' | xargs kill -9

# Or use a different port
VITE_PORT=3000 npm run client
```

### No Logs Appearing

1. Check that `~/logs/terminal_logs` exists and contains `.cast` files
2. Verify files are valid asciinema format (JSON header with version, width, height)
3. Check server console for errors

### Player Not Loading

1. Ensure the backend server is running on port 3001
2. Check browser console for CORS or network errors
3. Try refreshing the page

### Commands Not Showing

The Commands panel extracts commands from input events in the recording. If no commands appear:

1. The recording was made without stdin capture. Re-record with:
   ```bash
   asciinema rec --stdin ~/logs/terminal_logs/session.cast
   ```
2. Only recordings made with `--stdin` flag will have extractable commands

### Moving to Another Browser

Use the Export/Import feature in the header:
1. Click the **Download** icon to export your data (stars, comments, markers, tags, settings)
2. In the new browser, click the **Upload** icon and select your backup file
3. Data will be merged with any existing data

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT
