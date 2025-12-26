# Thymer Media Tracker Plugin

A Thymer collection plugin for tracking books, movies, and TV shows with custom views and automatic metadata fetching.

## Features

- **Custom Views**: Bookshelf, Timeline, Stats Dashboard, and Discovery views
- **Automatic Metadata**: Fetches book, movie, and TV show information from Open Library, OMDB, and TMDb APIs
- **Beautiful Gallery**: Enhanced gallery view with custom card rendering
- **Rich Metadata**: Tracks authors, directors, creators, actors, genres, ratings, and more
- **Interactive Ratings**: Click-to-rate star system

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure API Keys

Edit `plugin.json` and add your API keys in the `custom` section:

```json
"custom": {
  "omdb_api_key": "your-omdb-key",
  "tmdb_api_key": "your-tmdb-key"
}
```

**API Keys:**
- **OMDB**: Free at [omdbapi.com](http://www.omdbapi.com/apikey.aspx) (for movies and TV shows)
- **TMDb**: Free at [themoviedb.org](https://www.themoviedb.org/settings/api) (optional, for better TV show data)
- **Open Library**: No API key required (for books)

### 3. Development

Start Chrome with debugging enabled:

```bash
# macOS
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --remote-debugging-port=9222 --user-data-dir="/tmp/chrome-debug-profile" --no-first-run https://myaccount.thymer.com

# Linux/Windows
chrome --remote-debugging-port=9222 --no-first-run https://myaccount.thymer.com
```

Then in Thymer:
1. Open Command Palette (Cmd/Ctrl+P)
2. Select "Plugins" → Create or edit your plugin
3. Enable "Plugin Hot Reload" in Developer Tools

Run the dev server:

```bash
npm run dev
```

Edit `plugin.js` and `plugin.json` - changes will hot-reload automatically.

### 4. Production Build

```bash
npm run build
```

Copy the contents of:
- `dist/plugin.js` → Plugin's "Custom Code" dialog
- `plugin.json` → Plugin's "Configuration" dialog

## Usage

### Adding Media

1. Create a new item in your collection
2. Enter the title and select the type (Book, Movie, or TV Show)
3. Click the "Search Media" button in the navigation bar
4. Metadata will be automatically populated

### Views

- **Bookshelf**: Beautiful grid view of books grouped by status
- **Timeline**: Chronological view of completed items with dates
- **Stats**: Analytics dashboard with charts and statistics
- **Discovery**: Random pick from your "Want to Read/Watch" list
- **Gallery**: Enhanced visual gallery with custom cards

### Fields

The plugin tracks comprehensive metadata:
- **Books**: Title, Author, Year, Pages, ISBN, Publisher, Language, Genre
- **Movies**: Title, Director, Year, Runtime, Writers, Actors, Genre, Language
- **TV Shows**: Title, Network, Year, Seasons, Episodes, Creators, Writers, Actors, Genre, Language

## API Documentation

See `types.d.ts` for complete Thymer Plugin API documentation.

## Notes

- Large collections work well - views are optimized for performance
- Custom views use theme variables for consistent styling across light/dark themes

## Support

For issues or questions, check the [Thymer Plugin SDK](https://github.com/thymerapp/thymer-plugin-sdk) repository.
