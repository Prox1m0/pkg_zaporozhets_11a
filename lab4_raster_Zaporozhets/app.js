
const canvas = document.getElementById('gridCanvas');
const chartCanvas = document.getElementById('chartCanvas');
const algoSelect = document.getElementById('algoSelect');
const showAlphaToggle = document.getElementById('showAlphaToggle');
const showIdealLineToggle = document.getElementById('showIdealLineToggle');
const wuSummary = document.getElementById('wuSummary');
const wuStepsList = document.getElementById('wuStepsList');

const GRID_WIDTH = 61;
const GRID_HEIGHT = 61;
const vGrid = new VirtualGrid(GRID_WIDTH, GRID_HEIGHT);

const CX = Math.floor(GRID_WIDTH / 2);
const CY = Math.floor(GRID_HEIGHT / 2);

let cellSize = parseInt(document.getElementById('scaleRange').value);
const painter = new GridPainter(canvas, vGrid, cellSize, CX, CY);
painter.setOverlayOptions({
    showAlpha: showAlphaToggle.checked,
    showIdealLine: showIdealLineToggle.checked
});

function syncOverlayOptions() {
    painter.setOverlayOptions({
        showAlpha: showAlphaToggle.checked,
        showIdealLine: showIdealLineToggle.checked
    });
    painter.draw();
}

showAlphaToggle.addEventListener('change', syncOverlayOptions);
showIdealLineToggle.addEventListener('change', syncOverlayOptions);

document.getElementById('scaleRange').addEventListener('input', (e) => {
    cellSize = parseInt(e.target.value);
    document.getElementById('scaleVal').innerText = cellSize;
    painter.updateCellSize(cellSize);
});

algoSelect.addEventListener('change', () => {
    const v = algoSelect.value;
    document.getElementById('lineInputs').style.display = (v === 'bresenhamCircle' || v === 'castle') ? 'none' : 'block';
    document.getElementById('circleInputs').style.display = (v === 'bresenhamCircle') ? 'block' : 'none';
    document.getElementById('ellipseInputs').style.display = (v === 'castle') ? 'block' : 'none';
});

const setPixelWrapper = (x, y, intensity) => {
    const screenX = CX + x;
    const screenY = CY - y;
    vGrid.setPixel(screenX, screenY, intensity);
};

function renderWuExplanation(x0, y0, x1, y1, steps) {
    if (!steps.length) {
        wuSummary.textContent = 'Отрезок вырожден в точку.';
        wuStepsList.innerHTML = '';
        return;
    }
    const isSteep = steps[0].steep;
    const axisLabel = isSteep ? 'Y (крутой наклон, ведущая ось Y)' : 'X (пологий наклон, ведущая ось X)';
    wuSummary.innerHTML = `
        <b>Отрезок (${x0}, ${y0}) → (${x1}, ${y1})</b>, ${axisLabel}.<br>
        На каждом шаге идеальная линия (пунктир) попадает между двумя соседними пикселями в рамке:
        ближний получает большую долю <b>Alpha</b>, дальний — меньшую, а их сумма равна <b>1.00</b> (на краях умножается на <i>xgap</i>).
    `;
    wuStepsList.innerHTML = steps.map((s) => {
        const role = s.kind === 'start' ? 'Начало' : s.kind === 'end' ? 'Конец' : 'Шаг';
        const pairText = isSteep
            ? `(${s.p1.x},${s.p1.y}) α=${s.p1.alpha.toFixed(2)} и (${s.p2.x},${s.p2.y}) α=${s.p2.alpha.toFixed(2)}`
            : `(${s.p1.x},${s.p1.y}) α=${s.p1.alpha.toFixed(2)} и (${s.p2.x},${s.p2.y}) α=${s.p2.alpha.toFixed(2)}`;
        const coordName = isSteep ? 'y' : 'x';
        const orthoName = isSteep ? 'x_точн' : 'y_точн';
        return `<div class="wu-step-item">[${role}] ${coordName}=${s.coord}, ${orthoName}=${s.exact.toFixed(2)}: ${pairText}</div>`;
    }).join('');
}

document.getElementById('drawBtn').addEventListener('click', () => {
    const algo = algoSelect.value;
    
    if (algo === 'bresenhamCircle') {
        const xc = parseInt(document.getElementById('xc').value);
        const yc = parseInt(document.getElementById('yc').value);
        const r = parseInt(document.getElementById('r').value);
        painter.setWuOverlay(null);
        RasterEngine.BresenhamCircle(xc, yc, r, setPixelWrapper);
    } else if (algo === 'castle') {
        const xc = parseInt(document.getElementById('exc').value);
        const yc = parseInt(document.getElementById('eyc').value);
        const rx = parseInt(document.getElementById('rx').value);
        const ry = parseInt(document.getElementById('ry').value);
        painter.setWuOverlay(null);
        RasterEngine.CastlePitewayEllipse(xc, yc, rx, ry, setPixelWrapper);
    } else {
        const x0 = parseInt(document.getElementById('x0').value);
        const y0 = parseInt(document.getElementById('y0').value);
        const x1 = parseInt(document.getElementById('x1').value);
        const y1 = parseInt(document.getElementById('y1').value);
        
        switch (algo) {
            case 'step':
                painter.setWuOverlay(null);
                RasterEngine.StepByStepLine(x0, y0, x1, y1, setPixelWrapper);
                break;
            case 'dda':
                painter.setWuOverlay(null);
                RasterEngine.DDALine(x0, y0, x1, y1, setPixelWrapper);
                break;
            case 'bresenhamLine':
                painter.setWuOverlay(null);
                RasterEngine.BresenhamLine(x0, y0, x1, y1, setPixelWrapper);
                break;
            case 'wu': {
                const wuSteps = [];
                RasterEngine.WuLine(x0, y0, x1, y1, setPixelWrapper, (step) => wuSteps.push(step));
                painter.setWuOverlay({
                    line: { x0, y0, x1, y1 },
                    steps: wuSteps
                });
                renderWuExplanation(x0, y0, x1, y1, wuSteps);
                break;
            }
        }
    }
    painter.draw();
});

document.getElementById('clearBtn').addEventListener('click', () => {
    vGrid.clear();
    painter.setWuOverlay(null);
    wuSummary.textContent = 'Сетка очищена. Выберите алгоритм Ву и нажмите «Нарисовать» для пояснений сглаживания.';
    wuStepsList.innerHTML = '';
    painter.draw();
    chartCanvas.style.display = 'none';
});

painter.draw();

// ---------------------------------------------------------
// БЕНЧМАРК (СТРЕСС-ТЕСТ)
// ---------------------------------------------------------
document.getElementById('benchBtn').addEventListener('click', () => {
    const linesCount = 100000;
    const circlesCount = 50000;
    const resultsDiv = document.getElementById('benchResults');
    resultsDiv.innerHTML = "Выполнение стресс-теста, подождите...";
    
    setTimeout(() => {
        const bigGrid = new VirtualGrid(1000, 1000);
        const mockSetPixel = (x, y, i) => bigGrid.setPixel(x, y, i);
        
        let ddaStart = performance.now();
        for (let i = 0; i < linesCount; i++) {
            let x0 = Math.floor(Math.random() * 800) + 100;
            let y0 = Math.floor(Math.random() * 800) + 100;
            let x1 = Math.floor(Math.random() * 800) + 100;
            let y1 = Math.floor(Math.random() * 800) + 100;
            RasterEngine.DDALine(x0, y0, x1, y1, mockSetPixel);
        }
        let ddaTime = performance.now() - ddaStart;

        bigGrid.clear();

        let bresStart = performance.now();
        for (let i = 0; i < linesCount; i++) {
            let x0 = Math.floor(Math.random() * 800) + 100;
            let y0 = Math.floor(Math.random() * 800) + 100;
            let x1 = Math.floor(Math.random() * 800) + 100;
            let y1 = Math.floor(Math.random() * 800) + 100;
            RasterEngine.BresenhamLine(x0, y0, x1, y1, mockSetPixel);
        }
        let bresTime = performance.now() - bresStart;

        bigGrid.clear();

        let circStart = performance.now();
        for (let i = 0; i < circlesCount; i++) {
            let xc = Math.floor(Math.random() * 800) + 100;
            let yc = Math.floor(Math.random() * 800) + 100;
            let r = Math.floor(Math.random() * 50) + 5;
            RasterEngine.BresenhamCircle(xc, yc, r, mockSetPixel);
        }
        let circTime = performance.now() - circStart;
        
        resultsDiv.innerHTML = `
            <b>Результаты (${linesCount} отрезков, ${circlesCount} окружностей):</b><br>
            ЦДА: ${ddaTime.toFixed(2)} мс<br>
            Брезенхем (Линия): ${bresTime.toFixed(2)} мс<br>
            Брезенхем (Окр.): ${circTime.toFixed(2)} мс<br><br>
            <i>Брезенхем оказался на ${(((ddaTime - bresTime)/ddaTime)*100).toFixed(1)}% быстрее ЦДА.</i>
        `;

        chartCanvas.style.display = 'block';
        const ctx = chartCanvas.getContext('2d');
        ctx.clearRect(0,0, chartCanvas.width, chartCanvas.height);
        
        const maxTime = Math.max(ddaTime, bresTime, circTime) * 1.2;
        const barWidth = 80;
        const gap = 40;
        const startX = 50;

        const drawBar = (x, val, label, color) => {
            const h = (val / maxTime) * 150;
            ctx.fillStyle = color;
            ctx.fillRect(x, 180 - h, barWidth, h);
            ctx.fillStyle = '#333';
            ctx.fillText(val.toFixed(1) + ' мс', x + 15, 175 - h);
            ctx.fillText(label, x + 5, 195);
        };

        drawBar(startX, ddaTime, "ЦДА", "#ff7675");
        drawBar(startX + barWidth + gap, bresTime, "Брезенхем (Л)", "#74b9ff");
        drawBar(startX + (barWidth + gap)*2, circTime, "Брезенхем (О)", "#55efc4");

        ctx.strokeStyle = '#000';
        ctx.beginPath();
        ctx.moveTo(30, 20); ctx.lineTo(30, 180); ctx.lineTo(380, 180);
        ctx.stroke();

    }, 50);
});
