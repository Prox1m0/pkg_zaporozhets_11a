// Лабораторная работа 5 (Вариант 9)
// Часть 1: Алгоритм средней точки (отсечение отрезков)
// Часть 2: Алгоритм Сазерленда–Ходжмана (отсечение выпуклого многоугольника)

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const tabSegments = document.getElementById("tabSegments");
const tabPolygon = document.getElementById("tabPolygon");
const fileInput = document.getElementById("fileInput");
const dataInput = document.getElementById("dataInput");
const btnRun = document.getElementById("btnRun");
const btnSample = document.getElementById("btnSample");
const errorBox = document.getElementById("errorBox");
const formatHint = document.getElementById("formatHint");

let currentMode = "segments"; // "segments" или "polygon"

// Примеры входных данных
const SAMPLE_SEGMENTS = `7
-6 -2 6 4
-2 1 3 2
-7 4 -5 6
1 -5 1 6
-6 2 7 2
-5 -4 5 5
-3 -2 4 -2
-3 -2 4 3`;

const SAMPLE_POLYGON = `6
-5 -1
-2 -4
4 -3
6 1
2 5
-4 4
-3 -2 4 3`;

const HINT_SEGMENTS = `Формат файла (отрезки):
n
X1_1 Y1_1 X2_1 Y2_1
...
X1_n Y1_n X2_n Y2_n
Xmin Ymin Xmax Ymax`;

const HINT_POLYGON = `Формат файла (выпуклый многоугольник):
n
X_1 Y_1
...
X_n Y_n
Xmin Ymin Xmax Ymax`;

// АЛГОРИТМ СРЕДНЕЙ ТОЧКИ (MIDPOINT SUBDIVISION)
const INSIDE = 0; // 0000
const LEFT   = 1; // 0001
const RIGHT  = 2; // 0010
const BOTTOM = 4; // 0100
const TOP    = 8; // 1000
const EPS    = 1e-3;

function getOutCode(x, y, win) {
    let code = INSIDE;
    if (x < win.xmin - 1e-9) code |= LEFT;
    else if (x > win.xmax + 1e-9) code |= RIGHT;
    if (y < win.ymin - 1e-9) code |= BOTTOM;
    else if (y > win.ymax + 1e-9) code |= TOP;
    return code;
}

// Рекурсивное отсечение отрезка методом средней точки
function clipSegmentMidpoint(p1, p2, win, result, depth = 0) {
    const code1 = getOutCode(p1.x, p1.y, win);
    const code2 = getOutCode(p2.x, p2.y, win);

    // 1. Отрезок полностью видим
    if (code1 === INSIDE && code2 === INSIDE) {
        result.push({ p1, p2 });
        return;
    }

    // 2. Отрезок полностью невидим
    if ((code1 & code2) !== 0) {
        return;
    }

    // 3. Достигнута заданная точность деления
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (len < EPS || depth > 25) {
        return;
    }

    // 4. Делим отрезок пополам и проверяем обе половины
    const mid = {
        x: (p1.x + p2.x) / 2,
        y: (p1.y + p2.y) / 2
    };

    clipSegmentMidpoint(p1, mid, win, result, depth + 1);
    clipSegmentMidpoint(mid, p2, win, result, depth + 1);
}

//ОТСЕЧЕНИЕ ВЫПУКЛОГО МНОГОУГОЛЬНИКА (САЗЕРЛЕНД–ХОДЖМАН)
function clipPolygonAgainstEdge(poly, isInside, intersect) {
    const output = [];
    if (poly.length === 0) return output;

    let S = poly[poly.length - 1];
    for (let i = 0; i < poly.length; i++) {
        const E = poly[i];
        const sIn = isInside(S);
        const eIn = isInside(E);

        if (eIn) {
            if (!sIn) output.push(intersect(S, E));
            output.push(E);
        } else if (sIn) {
            output.push(intersect(S, E));
        }
        S = E;
    }
    return output;
}

function clipPolygonSutherlandHodgman(polygon, win) {
    let result = polygon.slice();

    // 1. Левая граница: x >= xmin
    result = clipPolygonAgainstEdge(
        result,
        p => p.x >= win.xmin,
        (a, b) => ({
            x: win.xmin,
            y: a.y + (b.y - a.y) * (win.xmin - a.x) / (b.x - a.x)
        })
    );

    // 2. Правая граница: x <= xmax
    result = clipPolygonAgainstEdge(
        result,
        p => p.x <= win.xmax,
        (a, b) => ({
            x: win.xmax,
            y: a.y + (b.y - a.y) * (win.xmax - a.x) / (b.x - a.x)
        })
    );

    // 3. Нижняя граница: y >= ymin
    result = clipPolygonAgainstEdge(
        result,
        p => p.y >= win.ymin,
        (a, b) => ({
            x: a.x + (b.x - a.x) * (win.ymin - a.y) / (b.y - a.y),
            y: win.ymin
        })
    );

    // 4. Верхняя граница: y <= ymax
    result = clipPolygonAgainstEdge(
        result,
        p => p.y <= win.ymax,
        (a, b) => ({
            x: a.x + (b.x - a.x) * (win.ymax - a.y) / (b.y - a.y),
            y: win.ymax
        })
    );

    return result;
}

function getCleanLines(text) {
    return text
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line.length > 0);
}

// Парсинг
function parseSegments(text) {
    const lines = getCleanLines(text);
    if (lines.length < 2) throw new Error("Недостаточно строк во входных данных.");

    const n = parseInt(lines[0], 10);
    if (isNaN(n) || n < 0 || lines.length < n + 2) {
        throw new Error("Некорректное число отрезков n или не хватает строк.");
    }

    const segments = [];
    for (let i = 1; i <= n; i++) {
        const nums = lines[i].split(/\s+/).map(Number);
        if (nums.length < 4 || nums.slice(0, 4).some(isNaN)) {
            throw new Error(`Ошибка в строке ${i + 1}: нужно 4 числа (X1 Y1 X2 Y2).`);
        }
        segments.push({
            p1: { x: nums[0], y: nums[1] },
            p2: { x: nums[2], y: nums[3] }
        });
    }

    const w = lines[n + 1].split(/\s+/).map(Number);
    if (w.length < 4 || w.slice(0, 4).some(isNaN)) {
        throw new Error("Ошибка в строке окна: нужно 4 числа (Xmin Ymin Xmax Ymax).");
    }

    const win = {
        xmin: Math.min(w[0], w[2]),
        ymin: Math.min(w[1], w[3]),
        xmax: Math.max(w[0], w[2]),
        ymax: Math.max(w[1], w[3])
    };

    return { segments, win };
}

function parsePolygon(text) {
    const lines = getCleanLines(text);
    if (lines.length < 5) throw new Error("Нужно минимум 3 вершины многоугольника и строка окна.");

    const n = parseInt(lines[0], 10);
    if (isNaN(n) || n < 3 || lines.length < n + 2) {
        throw new Error("Некорректное число вершин n (минимум 3) или не хватает строк.");
    }

    const polygon = [];
    for (let i = 1; i <= n; i++) {
        const nums = lines[i].split(/\s+/).map(Number);
        if (nums.length < 2 || nums.slice(0, 2).some(isNaN)) {
            throw new Error(`Ошибка в строке ${i + 1}: нужно 2 числа (X Y).`);
        }
        polygon.push({ x: nums[0], y: nums[1] });
    }

    const w = lines[n + 1].split(/\s+/).map(Number);
    if (w.length < 4 || w.slice(0, 4).some(isNaN)) {
        throw new Error("Ошибка в строке окна: нужно 4 числа (Xmin Ymin Xmax Ymax).");
    }

    const win = {
        xmin: Math.min(w[0], w[2]),
        ymin: Math.min(w[1], w[3]),
        xmax: Math.max(w[0], w[2]),
        ymax: Math.max(w[1], w[3])
    };

    return { polygon, win };
}


// ВИЗУАЛИЗАЦИЯ НА CANVAS
function computeTransform(points) {
    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (const p of points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
    }

    const padding = 55;
    const rangeX = Math.max(maxX - minX, 2);
    const rangeY = Math.max(maxY - minY, 2);

    const scale = Math.min(
        (canvas.width - 2 * padding) / rangeX,
        (canvas.height - 2 * padding) / rangeY
    );

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const toScreen = (x, y) => ({
        x: canvas.width / 2 + (x - centerX) * scale,
        y: canvas.height / 2 - (y - centerY) * scale
    });

    return { scale, centerX, centerY, toScreen };
}

function drawCoordinateSystem(transform) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const { scale, centerX, centerY, toScreen } = transform;

    // Выбираем удобный шаг сетки
    const rawStep = 60 / scale;
    const pow10 = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / pow10;
    let step = pow10;
    if (norm >= 5) step = 5 * pow10;
    else if (norm >= 2) step = 2 * pow10;

    const halfW = canvas.width / (2 * scale);
    const halfH = canvas.height / (2 * scale);

    const startX = Math.floor((centerX - halfW) / step) * step;
    const endX = Math.ceil((centerX + halfW) / step) * step;
    const startY = Math.floor((centerY - halfH) / step) * step;
    const endY = Math.ceil((centerY + halfH) / step) * step;

    // Сетка
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= endX + step * 0.5; x += step) {
        const sx = toScreen(x, 0).x;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, canvas.height);
    }
    for (let y = startY; y <= endY + step * 0.5; y += step) {
        const sy = toScreen(0, y).y;
        ctx.moveTo(0, sy);
        ctx.lineTo(canvas.width, sy);
    }
    ctx.stroke();

    // Оси X и Y
    const origin = toScreen(0, 0);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, origin.y);
    ctx.lineTo(canvas.width, origin.y);
    ctx.moveTo(origin.x, 0);
    ctx.lineTo(origin.x, canvas.height);
    ctx.stroke();

    // Подписи делений
    ctx.fillStyle = "#475569";
    ctx.font = "11px Consolas, monospace";

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const axisY = Math.min(Math.max(origin.y + 4, 4), canvas.height - 16);
    for (let x = startX; x <= endX + step * 0.5; x += step) {
        if (Math.abs(x) < 1e-9) continue;
        const sx = toScreen(x, 0).x;
        if (sx > 15 && sx < canvas.width - 15) {
            ctx.fillText(Number(x.toFixed(2)), sx, axisY);
        }
    }

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const axisX = Math.min(Math.max(origin.x - 5, 30), canvas.width - 6);
    for (let y = startY; y <= endY + step * 0.5; y += step) {
        if (Math.abs(y) < 1e-9) continue;
        const sy = toScreen(0, y).y;
        if (sy > 12 && sy < canvas.height - 12) {
            ctx.fillText(Number(y.toFixed(2)), axisX, sy);
        }
    }

    // Подписи осей X, Y, 0
    ctx.font = "bold 12px Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("X", canvas.width - 6, Math.min(Math.max(origin.y - 4, 16), canvas.height - 4));

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("Y", Math.min(Math.max(origin.x + 6, 4), canvas.width - 16), 4);
}

function drawWindow(win, toScreen) {
    const bl = toScreen(win.xmin, win.ymin);
    const tr = toScreen(win.xmax, win.ymax);

    ctx.fillStyle = "rgba(37, 99, 235, 0.08)";
    ctx.fillRect(bl.x, tr.y, tr.x - bl.x, bl.y - tr.y);

    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.strokeRect(bl.x, tr.y, tr.x - bl.x, bl.y - tr.y);
}

function render() {
    errorBox.textContent = "";

    try {
        if (currentMode === "segments") {
            const { segments, win } = parseSegments(dataInput.value);

            const allPoints = [
                { x: win.xmin, y: win.ymin },
                { x: win.xmax, y: win.ymax }
            ];
            for (const s of segments) {
                allPoints.push(s.p1, s.p2);
            }

            const transform = computeTransform(allPoints);
            drawCoordinateSystem(transform);
            drawWindow(win, transform.toScreen);

            // 1. Исходные отрезки (красный пунктир)
            ctx.strokeStyle = "#ef4444";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 4]);
            for (const s of segments) {
                const a = transform.toScreen(s.p1.x, s.p1.y);
                const b = transform.toScreen(s.p2.x, s.p2.y);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }
            ctx.setLineDash([]);

            // 2. Видимые части отрезков (зелёная сплошная линия)
            ctx.strokeStyle = "#10b981";
            ctx.lineWidth = 3;
            for (const s of segments) {
                const visibleParts = [];
                clipSegmentMidpoint(s.p1, s.p2, win, visibleParts);

                for (const part of visibleParts) {
                    const a = transform.toScreen(part.p1.x, part.p1.y);
                    const b = transform.toScreen(part.p2.x, part.p2.y);
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                }
            }
        } else {
            const { polygon, win } = parsePolygon(dataInput.value);
            const clipped = clipPolygonSutherlandHodgman(polygon, win);

            const allPoints = [
                { x: win.xmin, y: win.ymin },
                { x: win.xmax, y: win.ymax },
                ...polygon
            ];

            const transform = computeTransform(allPoints);
            drawCoordinateSystem(transform);
            drawWindow(win, transform.toScreen);

            // 1. Исходный многоугольник (красный пунктир)
            ctx.beginPath();
            polygon.forEach((p, idx) => {
                const sp = transform.toScreen(p.x, p.y);
                if (idx === 0) ctx.moveTo(sp.x, sp.y);
                else ctx.lineTo(sp.x, sp.y);
            });
            ctx.closePath();
            ctx.fillStyle = "rgba(239, 68, 68, 0.10)";
            ctx.fill();
            ctx.strokeStyle = "#ef4444";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 4]);
            ctx.stroke();
            ctx.setLineDash([]);

            // 2. Отсечённый (видимый) многоугольник (зелёный)
            if (clipped.length >= 3) {
                ctx.beginPath();
                clipped.forEach((p, idx) => {
                    const sp = transform.toScreen(p.x, p.y);
                    if (idx === 0) ctx.moveTo(sp.x, sp.y);
                    else ctx.lineTo(sp.x, sp.y);
                });
                ctx.closePath();
                ctx.fillStyle = "rgba(16, 185, 129, 0.28)";
                ctx.fill();
                ctx.strokeStyle = "#10b981";
                ctx.lineWidth = 3;
                ctx.stroke();
            }
        }
    } catch (err) {
        errorBox.textContent = err.message;
    }
}


function switchMode(mode) {
    currentMode = mode;
    tabSegments.classList.toggle("active", mode === "segments");
    tabPolygon.classList.toggle("active", mode === "polygon");

    if (mode === "segments") {
        dataInput.value = SAMPLE_SEGMENTS;
        formatHint.textContent = HINT_SEGMENTS;
    } else {
        dataInput.value = SAMPLE_POLYGON;
        formatHint.textContent = HINT_POLYGON;
    }
    render();
}

tabSegments.addEventListener("click", () => switchMode("segments"));
tabPolygon.addEventListener("click", () => switchMode("polygon"));
btnRun.addEventListener("click", render);

btnSample.addEventListener("click", () => {
    dataInput.value = currentMode === "segments" ? SAMPLE_SEGMENTS : SAMPLE_POLYGON;
    render();
});

fileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        dataInput.value = ev.target.result;
        render();
    };
    reader.readAsText(file, "UTF-8");
    fileInput.value = "";
});

// Старт
switchMode("segments");
