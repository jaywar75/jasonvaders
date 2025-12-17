# Multi-stage Dockerfile for jasonvaders game
FROM python:3.11-slim

# Install Node.js for TypeScript support
RUN apt-get update && apt-get install -y \
    curl \
    build-essential \
    libsdl2-dev \
    libsdl2-mixer-dev \
    libsdl2-image-dev \
    libsdl2-ttf-dev \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy package files
COPY requirements.txt package.json package-lock.json* tsconfig.json ./

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Install Node.js dependencies
RUN npm install

# Copy application code
COPY . .

# Compile TypeScript
RUN npm run build

# Expose port for web server
EXPOSE 5000

# Default command
CMD ["python", "src/main.py"]
