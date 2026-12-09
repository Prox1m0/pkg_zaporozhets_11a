class App {
    constructor() {
        this.canvas3D = document.getElementById('canvas-3d');
        this.ctx3D = this.canvas3D.getContext('2d');

        this.canvasOxy = document.getElementById('canvas-oxy');
        this.ctxOxy = this.canvasOxy.getContext('2d');

        this.canvasOxz = document.getElementById('canvas-oxz');
        this.ctxOxz = this.canvasOxz.getContext('2d');

        this.canvasOyz = document.getElementById('canvas-oyz');
        this.ctxOyz = this.canvasOyz.getContext('2d');

        this.baseVertices = LetterZModel.vertices.map(v => [...v]);
        this.edges = LetterZModel.edges;
        this.transformMatrix = Math3D.identity();

        this.camera = { yaw: -0.65, pitch: 0.42, zoom: 62 };
        this.isDragging = false;
        this.lastMouse = { x: 0, y: 0 };

        this.bindEvents();
        this.resizeCanvases();
        this.updateMatrixDisplay();
        this.renderAll();
    }

    bindEvents() {
        window.addEventListener('resize', () => {
            this.resizeCanvases();
            this.renderAll();
        });

        this.canvas3D.addEventListener('mousedown', (e) => {
            this.isDragging = true;
            this.lastMouse = { x: e.clientX, y: e.clientY };
        });

        window.addEventListener('mousemove', (e) => {
            if (!this.isDragging) return;
            const dx = e.clientX - this.lastMouse.x;
            const dy = e.clientY - this.lastMouse.y;
            this.lastMouse = { x: e.clientX, y: e.clientY };

            this.camera.yaw += dx * 0.008;
            this.camera.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, this.camera.pitch + dy * 0.008));
            this.render3D();
        });

        window.addEventListener('mouseup', () => {
            this.isDragging = false;
        });

        this.canvas3D.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.camera.zoom = Math.max(15, Math.min(250, this.camera.zoom * (e.deltaY < 0 ? 1.08 : 0.92)));
            this.render3D();
        }, { passive: false });

        document.getElementById('btn-translate').addEventListener('click', () => {
            const dx = parseFloat(document.getElementById('trans-x').value) || 0;
            const dy = parseFloat(document.getElementById('trans-y').value) || 0;
            const dz = parseFloat(document.getElementById('trans-z').value) || 0;
            this.applyTransform(Math3D.translation(dx, dy, dz));
        });

        document.getElementById('btn-scale').addEventListener('click', () => {
            const sx = parseFloat(document.getElementById('scale-x').value) || 1;
            const sy = parseFloat(document.getElementById('scale-y').value) || 1;
            const sz = parseFloat(document.getElementById('scale-z').value) || 1;
            this.applyTransform(Math3D.scaling(sx, sy, sz));
        });

        document.getElementById('btn-rotate').addEventListener('click', () => {
            const angle = parseFloat(document.getElementById('rot-angle').value) || 0;
            this.applyTransform(Math3D.rotationArbitraryAxis(this.getAxisP1(), this.getAxisP2(), angle));
        });

        document.getElementById('btn-reset-model').addEventListener('click', () => {
            this.transformMatrix = Math3D.identity();
            this.updateMatrixDisplay();
            this.renderAll();
        });

        document.getElementById('btn-reset-view').addEventListener('click', () => {
            this.camera = { yaw: -0.65, pitch: 0.42, zoom: 62 };
            this.render3D();
        });

        ['axis-x1', 'axis-y1', 'axis-z1', 'axis-x2', 'axis-y2', 'axis-z2'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => this.render3D());
        });
    }

    getAxisP1() {
        return [
            parseFloat(document.getElementById('axis-x1').value) || 0,
            parseFloat(document.getElementById('axis-y1').value) || 0,
            parseFloat(document.getElementById('axis-z1').value) || 0
        ];
    }

    getAxisP2() {
        return [
            parseFloat(document.getElementById('axis-x2').value) || 0,
            parseFloat(document.getElementById('axis-y2').value) || 0,
            parseFloat(document.getElementById('axis-z2').value) || 0
        ];
    }

    applyTransform(M_step) {
        this.transformMatrix = Math3D.multiplyMatrices(M_step, this.transformMatrix);
        this.updateMatrixDisplay();
        this.renderAll();
    }

    getTransformedVertices() {
        return this.baseVertices.map(v => Math3D.transformPoint(this.transformMatrix, v));
    }

    updateMatrixDisplay() {
        const container = document.getElementById('matrix-output');
        container.innerHTML = '';
        for (let i = 0; i < 4; i++) {
            const row = document.createElement('div');
            row.className = 'matrix-row';
            for (let j = 0; j < 4; j++) {
                const cell = document.createElement('span');
                const val = Math.abs(this.transformMatrix[i][j]) < 1e-6 ? 0 : this.transformMatrix[i][j];
                cell.textContent = val.toFixed(3);
                row.appendChild(cell);
            }
            container.appendChild(row);
        }
    }

    resizeCanvases() {
        const dpr = window.devicePixelRatio || 1;
        [this.canvas3D, this.canvasOxy, this.canvasOxz, this.canvasOyz].forEach(canvas => {
            const rect = canvas.parentElement.getBoundingClientRect();
            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;
            canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
        });
    }

    project3DToScreen([x, y, z], width, height) {
        const cosY = Math.cos(this.camera.yaw);
        const sinY = Math.sin(this.camera.yaw);
        const cosP = Math.cos(this.camera.pitch);
        const sinP = Math.sin(this.camera.pitch);

        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;
        const y2 = y * cosP - z1 * sinP;

        return {
            x: width / 2 + x1 * this.camera.zoom,
            y: height / 2 - y2 * this.camera.zoom
        };
    }

    renderAll() {
        this.render3D();
        this.renderOrthographic(this.canvasOxy, this.ctxOxy, 'X', 'Y', Math3D.projectOxy(), p => [p[0], p[1]]);
        this.renderOrthographic(this.canvasOxz, this.ctxOxz, 'X', 'Z', Math3D.projectOxz(), p => [p[0], p[2]]);
        this.renderOrthographic(this.canvasOyz, this.ctxOyz, 'Y', 'Z', Math3D.projectOyz(), p => [p[1], p[2]]);
    }

    render3D() {
        const rect = this.canvas3D.parentElement.getBoundingClientRect();
        const w = rect.width, h = rect.height;
        const ctx = this.ctx3D;

        ctx.clearRect(0, 0, w, h);

        // Координатная сетка XZ
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1;
        for (let i = -5; i <= 5; i++) {
            const a1 = this.project3DToScreen([i, 0, -5], w, h);
            const a2 = this.project3DToScreen([i, 0, 5], w, h);
            ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();

            const b1 = this.project3DToScreen([-5, 0, i], w, h);
            const b2 = this.project3DToScreen([5, 0, i], w, h);
            ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
        }

        // Оси Oxyz
        const origin = this.project3DToScreen([0, 0, 0], w, h);
        [
            { end: [4.5, 0, 0], color: '#ef4444', label: 'X' },
            { end: [0, 4.5, 0], color: '#22c55e', label: 'Y' },
            { end: [0, 0, 4.5], color: '#3b82f6', label: 'Z' }
        ].forEach(ax => {
            const endPt = this.project3DToScreen(ax.end, w, h);
            ctx.strokeStyle = ax.color;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(origin.x, origin.y); ctx.lineTo(endPt.x, endPt.y); ctx.stroke();
            ctx.fillStyle = ax.color;
            ctx.font = 'bold 13px sans-serif';
            ctx.fillText(ax.label, endPt.x + 6, endPt.y + 4);
        });

        // Произвольная ось вращения P1P2
        const p1 = this.getAxisP1(), p2 = this.getAxisP2();
        const dx = p2[0] - p1[0], dy = p2[1] - p1[1], dz = p2[2] - p1[2];
        const len = Math.hypot(dx, dy, dz);
        if (len > 1e-6) {
            const ux = dx / len, uy = dy / len, uz = dz / len;
            const sStart = this.project3DToScreen([p1[0] - ux * 4, p1[1] - uy * 4, p1[2] - uz * 4], w, h);
            const sEnd = this.project3DToScreen([p2[0] + ux * 4, p2[1] + uy * 4, p2[2] + uz * 4], w, h);

            ctx.save();
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(sStart.x, sStart.y); ctx.lineTo(sEnd.x, sEnd.y); ctx.stroke();
            ctx.restore();

            const sP1 = this.project3DToScreen(p1, w, h);
            const sP2 = this.project3DToScreen(p2, w, h);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(sP1.x, sP1.y, 3.5, 0, Math.PI * 2);
            ctx.arc(sP2.x, sP2.y, 3.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // Каркас буквы Z
        const projected = this.getTransformedVertices().map(v => this.project3DToScreen(v, w, h));
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        this.edges.forEach(([i, j]) => {
            ctx.moveTo(projected[i].x, projected[i].y);
            ctx.lineTo(projected[j].x, projected[j].y);
        });
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        projected.forEach(pt => {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    renderOrthographic(canvas, ctx, labelH, labelV, projMatrix, mapTo2D) {
        const rect = canvas.parentElement.getBoundingClientRect();
        const w = rect.width, h = rect.height;
        ctx.clearRect(0, 0, w, h);

        const cx = w / 2, cy = h / 2 + 8;
        const scale = Math.min(w, h) / 9.5;

        // Сетка
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1;
        for (let i = -5; i <= 5; i++) {
            ctx.beginPath(); ctx.moveTo(cx + i * scale, 0); ctx.lineTo(cx + i * scale, h); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, cy - i * scale); ctx.lineTo(w, cy - i * scale); ctx.stroke();
        }

        // Оси проекции
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(12, cy); ctx.lineTo(w - 12, cy);
        ctx.moveTo(cx, h - 12); ctx.lineTo(cx, 26);
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(labelH, w - 22, cy - 6);
        ctx.fillText(labelV, cx + 6, 36);

        // Проекция каркаса
        const projected2D = this.getTransformedVertices().map(v => {
            const [u, val] = mapTo2D(Math3D.transformPoint(projMatrix, v));
            return { x: cx + u * scale, y: cy - val * scale };
        });

        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        this.edges.forEach(([i, j]) => {
            ctx.moveTo(projected2D[i].x, projected2D[i].y);
            ctx.lineTo(projected2D[j].x, projected2D[j].y);
        });
        ctx.stroke();
    }
}

window.addEventListener('DOMContentLoaded', () => new App());
