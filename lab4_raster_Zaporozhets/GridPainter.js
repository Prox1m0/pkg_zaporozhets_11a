
/**
 * Класс GridPainter
 * Отрисовывает интерфейс: сетку, оси, подписи, виртуальные пиксели
 * и визуальные пояснения для сглаживания Ву (Alpha, пары пикселей, идеальная линия).
 */
class GridPainter {
    constructor(canvas, virtualGrid, cellSize, cx, cy) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.grid = virtualGrid;
        this.cellSize = cellSize;
        this.cx = cx;
        this.cy = cy;
        this.showAlpha = true;
        this.showIdealLine = true;
        this.wuOverlay = null;
        
        this.canvas.width = this.grid.width * this.cellSize;
        this.canvas.height = this.grid.height * this.cellSize;
    }

    setOverlayOptions({ showAlpha, showIdealLine }) {
        this.showAlpha = showAlpha;
        this.showIdealLine = showIdealLine;
    }

    setWuOverlay(overlayData) {
        this.wuOverlay = overlayData;
    }
    
    updateCellSize(newSize) {
        this.cellSize = newSize;
        this.canvas.width = this.grid.width * this.cellSize;
        this.canvas.height = this.grid.height * this.cellSize;
        this.draw();
    }

    mathToCanvasCenter(mx, my) {
        const sx = this.cx + mx;
        const sy = this.cy - my;
        return {
            x: sx * this.cellSize + this.cellSize / 2,
            y: sy * this.cellSize + this.cellSize / 2
        };
    }
    
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        const w = this.grid.width;
        const h = this.grid.height;
        const cs = this.cellSize;
        const cx = this.cx;
        const cy = this.cy;

        // 1. Отрисовка пикселей из VirtualGrid (строго на основе матрицы)
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const intensity = this.grid.getPixel(x, y);
                if (intensity > 0) {
                    this.ctx.fillStyle = `rgba(30, 100, 200, ${intensity})`;
                    this.ctx.fillRect(x * cs, y * cs, cs, cs);
                }
            }
        }

        // 1b. Подсветка пар соседних пикселей алгоритма Ву
        if (this.showIdealLine && this.wuOverlay && Array.isArray(this.wuOverlay.steps)) {
            this.ctx.save();
            this.ctx.strokeStyle = 'rgba(217, 119, 6, 0.75)';
            this.ctx.lineWidth = 1.5;
            for (const step of this.wuOverlay.steps) {
                const a = this.mathToCanvasCenter(step.p1.x, step.p1.y);
                const b = this.mathToCanvasCenter(step.p2.x, step.p2.y);
                const minX = Math.min(a.x, b.x) - cs * 0.44;
                const minY = Math.min(a.y, b.y) - cs * 0.44;
                const boxW = Math.abs(a.x - b.x) + cs * 0.88;
                const boxH = Math.abs(a.y - b.y) + cs * 0.88;
                this.ctx.strokeRect(minX, minY, boxW, boxH);
            }
            this.ctx.restore();
        }
        
        // 2. Отрисовка линий сетки
        this.ctx.strokeStyle = '#e0e0e0';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        for (let x = 0; x <= w; x++) {
            this.ctx.moveTo(x * cs, 0);
            this.ctx.lineTo(x * cs, h * cs);
        }
        for (let y = 0; y <= h; y++) {
            this.ctx.moveTo(0, y * cs);
            this.ctx.lineTo(w * cs, y * cs);
        }
        this.ctx.stroke();

        // 3. Отрисовка осей координат (толстые линии)
        this.ctx.strokeStyle = '#ff5555';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(cx * cs, 0);
        this.ctx.lineTo(cx * cs, h * cs);
        this.ctx.moveTo(0, cy * cs);
        this.ctx.lineTo(w * cs, cy * cs);
        this.ctx.stroke();

        // 3b. Идеальная математическая линия поверх сетки для наглядного сравнения с Ву
        if (this.showIdealLine && this.wuOverlay && this.wuOverlay.line) {
            const pStart = this.mathToCanvasCenter(this.wuOverlay.line.x0, this.wuOverlay.line.y0);
            const pEnd = this.mathToCanvasCenter(this.wuOverlay.line.x1, this.wuOverlay.line.y1);
            this.ctx.save();
            this.ctx.strokeStyle = '#dc2626';
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([6, 4]);
            this.ctx.beginPath();
            this.ctx.moveTo(pStart.x, pStart.y);
            this.ctx.lineTo(pEnd.x, pEnd.y);
            this.ctx.stroke();
            this.ctx.restore();
        }
        
        // 4. Подписи координат
        this.ctx.fillStyle = '#333';
        this.ctx.font = '10px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        
        for (let x = 0; x < w; x++) {
            if (Math.abs(x - cx) % 5 === 0 && x !== cx) {
                this.ctx.fillText((x - cx).toString(), x * cs + cs/2, cy * cs + 10);
            }
        }
        for (let y = 0; y < h; y++) {
            if (Math.abs(y - cy) % 5 === 0 && y !== cy) {
                this.ctx.fillText((cy - y).toString(), cx * cs + 15, y * cs + cs/2);
            }
        }
        this.ctx.fillText("0", cx * cs - 8, cy * cs + 10);

        // 5. Подписи значений интенсивности (Alpha) внутри закрашенных ячеек
        if (this.showAlpha && cs >= 16) {
            this.ctx.save();
            this.ctx.font = `bold ${Math.min(11, Math.max(9, Math.floor(cs * 0.4)))}px Consolas, monospace`;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const intensity = this.grid.getPixel(x, y);
                    if (intensity > 0) {
                        const px = x * cs + cs / 2;
                        const py = y * cs + cs / 2;
                        const label = intensity.toFixed(2);
                        this.ctx.fillStyle = intensity > 0.55 ? '#ffffff' : '#0f172a';
                        this.ctx.fillText(label, px, py);
                    }
                }
            }
            this.ctx.restore();
        }
    }
}
