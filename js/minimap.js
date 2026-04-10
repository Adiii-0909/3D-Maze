/**
 * 2D Minimap for 3D Maze
 * Canvas-based minimap with fog-of-war revealing explored cells.
 */
import * as maze from './maze.js';

export default class Minimap {
    constructor(canvasId, opts = {}) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) {
            console.warn('Minimap canvas not found:', canvasId);
            return;
        }
        this.ctx2d = this.canvas.getContext('2d');

        this.visible = true;
        this.cellSize = opts.cellSize || 6;
        this.wallSize = opts.wallSize || 2;
        this.playerColor = opts.playerColor || '#00ffaa';
        this.wallColor = opts.wallColor || '#445566';
        this.pathColor = opts.pathColor || '#1a1a2e';
        this.fogColor = opts.fogColor || '#0a0a15';
        this.exitColor = opts.exitColor || '#ff4444';
        this.borderColor = opts.borderColor || 'rgba(100,200,255,0.3)';

        // State
        this.mazeData = null;
        this.explored = null; // Set of "x,y,z" strings
        this.playerPos = { x: 0, y: 0, z: 0 };
        this.playerDir = { x: 0, z: 0 };

        this._setupCanvas();
    }

    _setupCanvas() {
        if (!this.canvas) return;
        this.canvas.style.display = this.visible ? 'block' : 'none';
    }

    /** Call when a new maze is built */
    setMaze(mazeData) {
        this.mazeData = mazeData;
        this.explored = new Set();

        // Size canvas to maze
        const segments = mazeData.segments;
        const totalW = segments[0] * (this.cellSize) + this.wallSize;
        const totalH = segments[2] * (this.cellSize) + this.wallSize;
        this.canvas.width = totalW;
        this.canvas.height = totalH;
    }

    /** Call each frame with camera position and direction */
    update(cameraPosition, cameraDirection) {
        if (!this.mazeData || !this.visible) return;

        // Convert camera world pos to maze grid pos
        const mpos = maze.getMazePos(cameraPosition);
        this.playerPos = { x: mpos.x, y: mpos.y, z: mpos.z };
        this.playerDir = { x: cameraDirection.x, z: cameraDirection.z };

        // Mark nearby cells as explored (current Y layer ± 1)
        const reveal = 2; // reveal radius in grid cells
        for (let dx = -reveal; dx <= reveal; dx++) {
            for (let dz = -reveal; dz <= reveal; dz++) {
                const ex = Math.round(mpos.x) + dx;
                const ez = Math.round(mpos.z) + dz;
                const ey = Math.round(mpos.y);
                if (ex >= 0 && ex < this.mazeData.segments[0] &&
                    ez >= 0 && ez < this.mazeData.segments[2] &&
                    ey >= 0 && ey < this.mazeData.segments[1]) {
                    this.explored.add(`${ex},${ey},${ez}`);
                }
            }
        }

        this._draw();
    }

    _draw() {
        if (!this.ctx2d || !this.mazeData) return;

        const ctx = this.ctx2d;
        const cs = this.cellSize;
        const segments = this.mazeData.segments;
        const playerY = Math.round(this.playerPos.y);

        // Clear
        ctx.fillStyle = this.fogColor;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw maze cells for the current Y layer
        for (let x = 0; x < segments[0]; x++) {
            for (let z = 0; z < segments[2]; z++) {
                const key = `${x},${playerY},${z}`;
                const isExplored = this.explored.has(key);

                if (!isExplored) continue;

                const px = x * cs;
                const pz = z * cs;

                if (this.mazeData.collision_map[x] &&
                    this.mazeData.collision_map[x][playerY] !== undefined &&
                    this.mazeData.collision_map[x][playerY][z]) {
                    // Wall
                    ctx.fillStyle = this.wallColor;
                } else {
                    // Open path
                    ctx.fillStyle = this.pathColor;
                }

                ctx.fillRect(px, pz, cs, cs);
            }
        }

        // Draw exit marker
        const exitX = segments[0] - 2;
        const exitZ = segments[2] - 1;
        const exitKey = `${exitX},${playerY},${exitZ}`;
        if (this.explored.has(exitKey)) {
            ctx.fillStyle = this.exitColor;
            ctx.fillRect(exitX * cs, exitZ * cs, cs, cs);
        }

        // Draw player position
        const ppx = this.playerPos.x * cs + cs / 2;
        const ppz = this.playerPos.z * cs + cs / 2;

        // Player dot
        ctx.fillStyle = this.playerColor;
        ctx.beginPath();
        ctx.arc(ppx, ppz, cs * 0.6, 0, Math.PI * 2);
        ctx.fill();

        // Direction indicator
        const dirLen = cs * 1.5;
        const dirNorm = Math.sqrt(this.playerDir.x ** 2 + this.playerDir.z ** 2) || 1;
        const dirX = (this.playerDir.x / dirNorm) * dirLen;
        const dirZ = (this.playerDir.z / dirNorm) * dirLen;

        ctx.strokeStyle = this.playerColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ppx, ppz);
        ctx.lineTo(ppx + dirX, ppz + dirZ);
        ctx.stroke();

        // Border
        ctx.strokeStyle = this.borderColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, this.canvas.width, this.canvas.height);
    }

    toggle() {
        this.visible = !this.visible;
        if (this.canvas) {
            this.canvas.style.display = this.visible ? 'block' : 'none';
        }
        return this.visible;
    }

    show() { this.visible = true; this._setupCanvas(); }
    hide() { this.visible = false; this._setupCanvas(); }
}
