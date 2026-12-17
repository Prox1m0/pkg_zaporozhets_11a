const LetterZModel = (() => {
        const contour2D = [
        [-1.4,  2.0], // 0: верхний левый внешний
        [ 1.4,  2.0], // 1: верхний правый внешний
        [ 1.4,  1.2], // 2: верхний правый внутренний уступ
        [-0.3, -1.2], // 3: нижний левый внутренний угол диагонали
        [ 1.4, -1.2], // 4: нижний правый внутренний уступ
        [ 1.4, -2.0], // 5: нижний правый внешний
        [-1.4, -2.0], // 6: нижний левый внешний
        [-1.4, -1.2], // 7: нижний левый внутренний уступ
        [ 0.3,  1.2], // 8: верхний правый внутренний угол диагонали
        [-1.4,  1.2]  // 9: верхний левый внутренний уступ
    ];

    const zFront = 0.5;
    const zBack = -0.5;
    const n = contour2D.length;

    const vertices = [];
    for (let i = 0; i < n; i++) vertices.push([contour2D[i][0], contour2D[i][1], zFront]);
    for (let i = 0; i < n; i++) vertices.push([contour2D[i][0], contour2D[i][1], zBack]);

    const edges = [];
    for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        edges.push([i, next]);
        edges.push([i + n, next + n]);
        edges.push([i, i + n]);
    }

    return { vertices, edges };
})();
