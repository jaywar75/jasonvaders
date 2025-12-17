# JasonVaders 🚀

A Space Invaders inspired game built with Python (Flask) and TypeScript, running in a single Docker container.

## Features

- **Python Backend**: Flask web server with game state management
- **TypeScript Frontend**: HTML5 Canvas-based game rendering
- **Docker Container**: Single container with both Python and Node.js
- **Game Engine**: Object-oriented game logic with pygame

## Prerequisites

- Docker
- Docker Compose

## Quick Start

### 1. Build and Run with Docker

```bash
docker-compose up --build
```

### 2. Access the Game

Open your browser and navigate to:
```
http://localhost:5000
```

## Development

### Local Development (without Docker)

1. **Install Python dependencies**:
```bash
pip install -r requirements.txt
```

2. **Install Node.js dependencies**:
```bash
npm install
```

3. **Compile TypeScript**:
```bash
npm run build
```

4. **Run the server**:
```bash
python src/main.py
```

### Watch Mode for TypeScript

```bash
npm run dev
```

## Project Structure

```
jasonvaders/
├── src/                    # Python backend
│   ├── main.py            # Flask server
│   └── game_engine.py     # Game logic
├── frontend/              # TypeScript frontend
│   ├── index.html         # Game UI
│   └── game.ts           # Game renderer
├── dist/                  # Compiled TypeScript (generated)
├── Dockerfile             # Container definition
├── docker-compose.yml     # Docker orchestration
├── requirements.txt       # Python dependencies
├── package.json          # Node.js dependencies
└── tsconfig.json         # TypeScript configuration
```

## Game Controls

- **← →** Arrow Keys: Move left/right
- **Space**: Shoot (coming soon)

## Technology Stack

- **Backend**: Python 3.11, Flask, pygame
- **Frontend**: TypeScript, HTML5 Canvas
- **Container**: Docker with multi-language support

## Next Steps

- [ ] Add shooting mechanics
- [ ] Implement collision detection
- [ ] Add sound effects
- [ ] Create level progression
- [ ] Add high score tracking

## License

MIT
