"""
Game engine for jasonvaders
Handles game logic and state management
"""
import pygame
from typing import List, Tuple

class GameObject:
    def __init__(self, x: int, y: int, width: int, height: int):
        self.x = x
        self.y = y
        self.width = width
        self.height = height
        self.active = True
    
    def update(self):
        pass
    
    def draw(self, screen):
        pass

class Player(GameObject):
    def __init__(self, x: int, y: int):
        super().__init__(x, y, 50, 30)
        self.speed = 5
        self.lives = 3
    
    def move(self, direction: str):
        if direction == 'left':
            self.x = max(0, self.x - self.speed)
        elif direction == 'right':
            self.x = min(800 - self.width, self.x + self.speed)

class Enemy(GameObject):
    def __init__(self, x: int, y: int):
        super().__init__(x, y, 40, 30)
        self.speed = 2
    
    def update(self):
        self.x += self.speed
        if self.x <= 0 or self.x >= 800 - self.width:
            self.speed *= -1
            self.y += 20

class GameEngine:
    def __init__(self):
        self.player = Player(375, 550)
        self.enemies: List[Enemy] = []
        self.score = 0
        self.level = 1
        self.game_over = False
        self._create_enemies()
    
    def _create_enemies(self):
        for row in range(3):
            for col in range(8):
                enemy = Enemy(col * 80 + 50, row * 60 + 50)
                self.enemies.append(enemy)
    
    def update(self):
        if not self.game_over:
            for enemy in self.enemies:
                enemy.update()
    
    def get_state(self):
        return {
            'player': {'x': self.player.x, 'y': self.player.y, 'lives': self.player.lives},
            'enemies': [{'x': e.x, 'y': e.y, 'active': e.active} for e in self.enemies],
            'score': self.score,
            'level': self.level,
            'game_over': self.game_over
        }
