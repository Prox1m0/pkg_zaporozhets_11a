// Лабораторная работа 5 (Вариант 9)
// Часть 1: Алгоритм средней точки (отсечение отрезков прямоугольным окном)
// Часть 2: Алгоритм Сазерленда–Ходжмана (отсечение произвольным выпуклым многоугольником)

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
5
-3 -3
3 -2
4 2
0 4
-4 1`;

const HINT_SEGMENTS = `Формат файла (отрезки):
n
X1_1 Y1_1 X2_1 Y2_1
...
X1_n Y1_n X2_n Y2_n
Xmin Ymin Xmax Ymax`;

const HINT_POLYGON = `Формат файла (многоугольник + выпуклый отсекатель):
n
X_1 Y_1  ...  X_n Y_n   (отсекаемый)
m
CX_1 CY_1 ... CX_m CY_m (выпуклый отсекатель)
* Вместо m и вершин можно указать 4 числа:
  Xmin Ymin Xmax Ymax`;

// ============================================================================
// ЧАСТЬ 1: АЛГОРИТМ СРЕДНЕЙ ТОЧКИ (MIDPOINT SUBDIVISION)
// ============================================================================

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

// ============================================================================
// ЧАСТЬ 2: ОТСЕЧЕНИЕ ПРОИЗВОЛЬНЫМ ВЫПУКЛЫМ МНОГОУГОЛЬНИКОМ (САЗЕРЛЕНД–ХОДЖМАН)
// ============================================================================

// Ориентированная площадь многоугольника:
// > 0 => обход против часовой стрелки (CCW), < 0 => по часовой (CW)
function signedArea(poly) {
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        area += a.x * b.y - b.x * a.y;
    }
    return area / 2;
}

// Проверка, что многоугольник-отсекатель является выпуклым
function isConvexPolygon(poly) {
    if (poly.length < 3) return false;
    let sign = 0;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const c = poly[(i + 2) % poly.length];
        const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
        if (Math.abs(cross) > 1e-9) {
            const cur = cross > 0 ? 1 : -1;
            if (sign === 0) sign = cur;
            else if (sign !== cur) return false;
        }
    }
    return sign !== 0;
}

// Проверка: находится ли точка P в левой (внутренней) полуплоскости
// направленного ребра edgeA -> edgeB (при обходе отсекателя против часовой стрелки)
function isInsideEdge(p, edgeA, edgeB) {
    const cross = (edgeB.x - edgeA.x) * (p.y - edgeA.y) - (edgeB.y - edgeA.y) * (p.x - edgeA.x);
    return cross >= -1e-9;
}

// Пересечение отрезка [S, E] с прямой, проходящей через ребро отсекателя [edgeA, edgeB]
function intersectLines(s, e, edgeA, edgeB) {
    const dx1 = e.x - s.x;
    const dy1 = e.y - s.y;
    const dx2 = edgeB.x - edgeA.x;
    const dy2 = edgeB.y - edgeA.y;

    const denom = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(denom) < 1e-12) {
        return { x: s.x, y: s.y };
    }

    const t = ((edgeA.x - s.x) * dy2 - (edgeA.y - s.y) * dx2) / denom;
    return {
        x: s.x + t * dx1,
        y: s.y + t * dy1
    };
}

// Отсечение многоугольника poly одним ребром отсекателя [edgeA, edgeB]
function clipPolygonAgainstEdge(poly, edgeA, edgeB) {
    const output = [];
    if (poly.length === 0) return output;

    let S = poly[poly.length - 1];
    for (let i = 0; i < poly.length; i++) {
        const E = poly[i];
        const sIn = isInsideEdge(S, edgeA, edgeB);
        const eIn = isInsideEdge(E, edgeA, edgeB);

        if (eIn) {
            if (!sIn) output.push(intersectLines(S, E, edgeA, edgeB));
            output.push(E);
        } else if (sIn) {
            output.push(intersectLines(S, E, edgeA, edgeB));
        }
        S = E;
    }
    return output;
}

// Конвейер отсечения многоугольника polygon произвольным выпуклым многоугольником clipper
function clipPolygonSutherlandHodgman(polygon, clipper) {
    if (!isConvexPolygon(clipper)) {
        throw new Error("Многоугольник-отсекатель должен быть выпуклым!");
    }

    // Приводим обход вершин отсекателя к направлению против часовой стрелки (CCW),
    // чтобы внутренняя область всегда находилась слева от каждого ребра edgeA -> edgeB
    const ccwClipper = signedArea(clipper) < 0 ? clipper.slice().reverse() : clipper.slice();

    let result = polygon.slice();
    for (let i = 0; i < ccwClipper.length; i++) {
        const edgeA = ccwClipper[i];
        const edgeB = ccwClipper[(i + 1) % ccwClipper.length];
        result = clipPolygonAgainstEdge(result, edgeA, edgeB);
        if (result.length === 0) break;
    }
    return result;
}

// ============================================================================
// ПАРСИНГ ВХОДНЫХ ДАННЫХ
// ============================================================================

function getCleanLines(text) {
    return text
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line.length > 0);
}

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

function parsePolygonAndClipper(text) {
    const lines = getCleanLines(text);
    if (lines.length < 5) throw new Error("Недостаточно строк во входных данных.");

    const n = parseInt(lines[0], 10);
    if (isNaN(n) || n < 3 || lines.length < n + 2) {
        throw new Error("Некорректное число вершин многоугольника n (минимум 3).");
    }

    const polygon = [];
    for (let i = 1; i <= n; i++) {
        const nums = lines[i].split(/\s+/).map(Number);
        if (nums.length < 2 || nums.slice(0, 2).some(isNaN)) {
            throw new Error(`Ошибка в строке ${i + 1}: нужно 2 числа (X Y).`);
        }
        polygon.push({ x: nums[0], y: nums[1] });
    }

    // Проверяем формат отсекателя:
    // либо 4 числа (Xmin Ymin Xmax Ymax) -> превращаем в 4-угольник,
    // либо число вершин m и далее m строк (CX CY)
    const nextNums = lines[n + 1].split(/\s+/).map(Number);
    if (nextNums.length >= 4 && !nextNums.slice(0, 4).some(isNaN)) {
        const xmin = Math.min(nextNums[0], nextNums[2]);
        const ymin = Math.min(nextNums[1], nextNums[3]);
        const xmax = Math.max(nextNums[0], nextNums[2]);
        const ymax = Math.max(nextNums[1], nextNums[3]);
        const clipper = [
            { x: xmin, y: ymin },
            { x: xmax, y: ymin },
            { x: xmax, y: ymax },
            { x: xmin, y: ymax }
        ];
        return { polygon, clipper };
    }

    const m = parseInt(lines[n + 1], 10);
    if (isNaN(m) || m < 3 || lines.length < n + 2 + m) {
        throw new Error("Укажите число вершин отсекателя m (>= 3) и m строк координат CX CY (или 4 числа окна).");
    }

    const clipper = [];
    for (let j = 0; j < m; j++) {
        const nums = lines[n + 2 + j].split(/\s+/).map(Number);
        if (nums.length < 2 || nums.slice(0, 2).some(isNaN)) {
            throw new Error(`Ошибка в строке отсекателя ${n + 3 + j}: нужно 2 числа (CX CY).`);
        }
        clipper.push({ x: nums[0], y: nums[1] });
    }

    return { polygon, clipper };
}

// ============================================================================
// ВИЗУАЛИЗАЦИЯ НА CANVAS
// ============================================================================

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

    // Шаг сетки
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

    // Подписи осей X, Y
    ctx.font = "bold 12px Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("X", canvas.width - 6, Math.min(Math.max(origin.y - 4, 16), canvas.height - 4));

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("Y", Math.min(Math.max(origin.x + 6, 4), canvas.width - 16), 4);
}

function drawPolygon(poly, toScreen, strokeColor, fillColor, lineWidth = 2, dashed = false) {
    if (poly.length < 3) return;
    ctx.beginPath();
    poly.forEach((p, idx) => {
        const sp = toScreen(p.x, p.y);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
    });
    ctx.closePath();

    if (fillColor) {
        ctx.fillStyle = fillColor;
        ctx.fill();
    }
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    if (dashed) ctx.setLineDash([6, 4]);
    ctx.stroke();
    if (dashed) ctx.setLineDash([]);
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

            const winPoly = [
                { x: win.xmin, y: win.ymin },
                { x: win.xmax, y: win.ymin },
                { x: win.xmax, y: win.ymax },
                { x: win.xmin, y: win.ymax }
            ];
            drawPolygon(winPoly, transform.toScreen, "#2563eb", "rgba(37, 99, 235, 0.08)", 2, false);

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
            const { polygon, clipper } = parsePolygonAndClipper(dataInput.value);
            const clipped = clipPolygonSutherlandHodgman(polygon, clipper);

            const transform = computeTransform([...polygon, ...clipper]);
            drawCoordinateSystem(transform);

            // 1. Выпуклый многоугольник-отсекатель (синий)
            drawPolygon(clipper, transform.toScreen, "#2563eb", "rgba(37, 99, 235, 0.08)", 2, false);

            // 2. Исходный многоугольник (красный пунктир)
            drawPolygon(polygon, transform.toScreen, "#ef4444", "rgba(239, 68, 68, 0.10)", 1.5, true);

            // 3. Отсечённый многоугольник (зелёный)
            drawPolygon(clipped, transform.toScreen, "#10b981", "rgba(16, 185, 129, 0.28)", 3, false);
        }
    } catch (err) {
        errorBox.textContent = err.message;
    }
}

// ============================================================================
// СОБЫТИЯ ИНТЕРФЕЙСА
// ============================================================================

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
