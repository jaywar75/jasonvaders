"""
jasonvaders - A Space Invaders inspired game
Main entry point for the game server
"""
import pygame
from flask import Flask, render_template, jsonify, send_from_directory
from flask_cors import CORS
import os

app = Flask(__name__, 
            static_folder='../frontend',
            template_folder='../frontend')
CORS(app)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/about')
def about():
    return render_template('about.html')

@app.route('/dist/<path:filename>')
def serve_dist(filename):
    return send_from_directory('../dist', filename)

@app.route('/api/game-state')
def game_state():
    return jsonify({
        'status': 'running',
        'score': 0,
        'level': 1
    })

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
