
/**
 * Библиотека RasterEngine
 * Содержит чистые математические реализации алгоритмов растеризации,
 * работающие во всех октантах, принимающие коллбэк для отрисовки пикселя.
 */
class RasterEngine {
    
    // Пошаговый алгоритм
    static StepByStepLine(x0, y0, x1, y1, setPixel) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        
        if (Math.abs(dx) >= Math.abs(dy)) {
            if (dx === 0) { setPixel(x0, y0, 1); return; }
            let m = dy / dx;
            let step = x0 < x1 ? 1 : -1;
            for (let x = x0; x !== x1 + step; x += step) {
                let y = Math.round(y0 + m * (x - x0));
                setPixel(x, y, 1);
            }
        } else {
            let m = dx / dy;
            let step = y0 < y1 ? 1 : -1;
            for (let y = y0; y !== y1 + step; y += step) {
                let x = Math.round(x0 + m * (y - y0));
                setPixel(x, y, 1);
            }
        }
    }

    // Алгоритм ЦДА (DDA)
    static DDALine(x0, y0, x1, y1, setPixel) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const steps = Math.max(Math.abs(dx), Math.abs(dy));
        
        if (steps === 0) {
            setPixel(Math.round(x0), Math.round(y0), 1);
            return;
        }
        
        const xInc = dx / steps;
        const yInc = dy / steps;
        
        let x = x0;
        let y = y0;
        
        for (let i = 0; i <= steps; i++) {
            setPixel(Math.round(x), Math.round(y), 1);
            x += xInc;
            y += yInc;
        }
    }

    // Обобщенный алгоритм Брезенхема для линии (все 8 октантов)
    static BresenhamLine(x0, y0, x1, y1, setPixel) {
        let dx = Math.abs(x1 - x0);
        let sx = x0 < x1 ? 1 : -1;
        let dy = -Math.abs(y1 - y0);
        let sy = y0 < y1 ? 1 : -1;
        let err = dx + dy;
        
        while (true) {
            setPixel(x0, y0, 1);
            if (x0 === x1 && y0 === y1) break;
            let e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
        }
    }

    // Алгоритм Брезенхема для окружности
    static BresenhamCircle(xc, yc, r, setPixel) {
        let x = 0;
        let y = r;
        let d = 3 - 2 * r;
        
        const drawOctants = (xc, yc, x, y) => {
            setPixel(xc + x, yc + y, 1); setPixel(xc - x, yc + y, 1);
            setPixel(xc + x, yc - y, 1); setPixel(xc - x, yc - y, 1);
            setPixel(xc + y, yc + x, 1); setPixel(xc - y, yc + x, 1);
            setPixel(xc + y, yc - x, 1); setPixel(xc - y, yc - x, 1);
        };
        
        drawOctants(xc, yc, x, y);
        while (y >= x) {
            x++;
            if (d > 0) {
                y--;
                d = d + 4 * (x - y) + 10;
            } else {
                d = d + 4 * x + 6;
            }
            drawOctants(xc, yc, x, y);
        }
    }

    // Алгоритм Ву (Wu) - Сглаживание со справедливым вычислением Alpha
    // Опциональный onStep позволяет собрать данные для визуализации пар пикселей и пояснений
    static WuLine(x0, y0, x1, y1, setPixel, onStep = null) {
        const plot = (x, y, c) => setPixel(x, y, c);
        const ipart = (x) => Math.floor(x);
        const round = (x) => ipart(x + 0.5);
        const fpart = (x) => x - Math.floor(x);
        const rfpart = (x) => 1 - fpart(x);

        let steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
        if (steep) {
            [x0, y0] = [y0, x0];
            [x1, y1] = [y1, x1];
        }
        if (x0 > x1) {
            [x0, x1] = [x1, x0];
            [y0, y1] = [y1, y0];
        }

        let dx = x1 - x0;
        let dy = y1 - y0;
        let gradient = dx === 0 ? 1 : dy / dx;

        let xend = round(x0);
        let yend = y0 + gradient * (xend - x0);
        let xgap = rfpart(x0 + 0.5);
        let xpxl1 = xend;
        let ypxl1 = ipart(yend);
        const alpha1A = rfpart(yend) * xgap;
        const alpha1B = fpart(yend) * xgap;

        if (steep) {
            plot(ypxl1, xpxl1, alpha1A);
            plot(ypxl1 + 1, xpxl1, alpha1B);
            if (onStep) {
                onStep({
                    kind: 'start',
                    steep,
                    coord: xpxl1,
                    exact: yend,
                    fpart: fpart(yend),
                    rfpart: rfpart(yend),
                    xgap,
                    p1: { x: ypxl1, y: xpxl1, alpha: alpha1A },
                    p2: { x: ypxl1 + 1, y: xpxl1, alpha: alpha1B }
                });
            }
        } else {
            plot(xpxl1, ypxl1, alpha1A);
            plot(xpxl1, ypxl1 + 1, alpha1B);
            if (onStep) {
                onStep({
                    kind: 'start',
                    steep,
                    coord: xpxl1,
                    exact: yend,
                    fpart: fpart(yend),
                    rfpart: rfpart(yend),
                    xgap,
                    p1: { x: xpxl1, y: ypxl1, alpha: alpha1A },
                    p2: { x: xpxl1, y: ypxl1 + 1, alpha: alpha1B }
                });
            }
        }
        let intery = yend + gradient;

        xend = round(x1);
        yend = y1 + gradient * (xend - x1);
        xgap = fpart(x1 + 0.5);
        let xpxl2 = xend;
        let ypxl2 = ipart(yend);
        const alpha2A = rfpart(yend) * xgap;
        const alpha2B = fpart(yend) * xgap;

        if (steep) {
            plot(ypxl2, xpxl2, alpha2A);
            plot(ypxl2 + 1, xpxl2, alpha2B);
            if (onStep) {
                onStep({
                    kind: 'end',
                    steep,
                    coord: xpxl2,
                    exact: yend,
                    fpart: fpart(yend),
                    rfpart: rfpart(yend),
                    xgap,
                    p1: { x: ypxl2, y: xpxl2, alpha: alpha2A },
                    p2: { x: ypxl2 + 1, y: xpxl2, alpha: alpha2B }
                });
            }
        } else {
            plot(xpxl2, ypxl2, alpha2A);
            plot(xpxl2, ypxl2 + 1, alpha2B);
            if (onStep) {
                onStep({
                    kind: 'end',
                    steep,
                    coord: xpxl2,
                    exact: yend,
                    fpart: fpart(yend),
                    rfpart: rfpart(yend),
                    xgap,
                    p1: { x: xpxl2, y: ypxl2, alpha: alpha2A },
                    p2: { x: xpxl2, y: ypxl2 + 1, alpha: alpha2B }
                });
            }
        }

        if (steep) {
            for (let x = xpxl1 + 1; x <= xpxl2 - 1; x++) {
                const a1 = rfpart(intery);
                const a2 = fpart(intery);
                plot(ipart(intery), x, a1);
                plot(ipart(intery) + 1, x, a2);
                if (onStep) {
                    onStep({
                        kind: 'step',
                        steep,
                        coord: x,
                        exact: intery,
                        fpart: a2,
                        rfpart: a1,
                        xgap: 1,
                        p1: { x: ipart(intery), y: x, alpha: a1 },
                        p2: { x: ipart(intery) + 1, y: x, alpha: a2 }
                    });
                }
                intery += gradient;
            }
        } else {
            for (let x = xpxl1 + 1; x <= xpxl2 - 1; x++) {
                const a1 = rfpart(intery);
                const a2 = fpart(intery);
                plot(x, ipart(intery), a1);
                plot(x, ipart(intery) + 1, a2);
                if (onStep) {
                    onStep({
                        kind: 'step',
                        steep,
                        coord: x,
                        exact: intery,
                        fpart: a2,
                        rfpart: a1,
                        xgap: 1,
                        p1: { x: x, y: ipart(intery), alpha: a1 },
                        p2: { x: x, y: ipart(intery) + 1, alpha: a2 }
                    });
                }
                intery += gradient;
            }
        }
    }

    // Алгоритм Кастла-Питвея (Castle-Piteway) для генерации конических сечений (эллипс)
    static CastlePitewayEllipse(xc, yc, a, b, setPixel) {
        let x = 0;
        let y = b;
        let a2 = a * a;
        let b2 = b * b;
        let d1 = b2 - (a2 * b) + (0.25 * a2);
        let dx = 2 * b2 * x;
        let dy = 2 * a2 * y;

        const plot4 = (cx, cy, x, y) => {
            setPixel(cx + x, cy + y, 1); setPixel(cx - x, cy + y, 1);
            setPixel(cx + x, cy - y, 1); setPixel(cx - x, cy - y, 1);
        };

        while (dx < dy) {
            plot4(xc, yc, x, y);
            if (d1 < 0) {
                x++;
                dx += (2 * b2);
                d1 += dx + b2;
            } else {
                x++;
                y--;
                dx += (2 * b2);
                dy -= (2 * a2);
                d1 += dx - dy + b2;
            }
        }

        let d2 = (b2 * (x + 0.5) * (x + 0.5)) + (a2 * (y - 1) * (y - 1)) - (a2 * b2);
        while (y >= 0) {
            plot4(xc, yc, x, y);
            if (d2 > 0) {
                y--;
                dy -= (2 * a2);
                d2 += a2 - dy;
            } else {
                y--;
                x++;
                dx += (2 * b2);
                dy -= (2 * a2);
                d2 += dx - dy + a2;
            }
        }
    }
}
