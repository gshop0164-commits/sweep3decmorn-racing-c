// main.js — boot Kilat Kart on the page's canvas.
import { Game } from './game.js';

const canvas = document.getElementById('game');
if (!canvas) throw new Error('Kilat Kart: canvas #game not found');
new Game(canvas);
