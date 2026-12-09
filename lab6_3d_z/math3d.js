class Math3D {
    static identity() {
        return [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 0, 1]
        ];
    }

    static multiplyMatrices(A, B) {
        const res = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                for (let k = 0; k < 4; k++) {
                    res[i][j] += A[i][k] * B[k][j];
                }
            }
        }
        return res;
    }

    static transformPoint(M, [x, y, z]) {
        const nx = M[0][0] * x + M[0][1] * y + M[0][2] * z + M[0][3];
        const ny = M[1][0] * x + M[1][1] * y + M[1][2] * z + M[1][3];
        const nz = M[2][0] * x + M[2][1] * y + M[2][2] * z + M[2][3];
        const nw = M[3][0] * x + M[3][1] * y + M[3][2] * z + M[3][3];
        return (nw !== 0 && nw !== 1) ? [nx / nw, ny / nw, nz / nw] : [nx, ny, nz];
    }

    static translation(dx, dy, dz) {
        return [
            [1, 0, 0, dx],
            [0, 1, 0, dy],
            [0, 0, 1, dz],
            [0, 0, 0, 1]
        ];
    }

    static scaling(sx, sy, sz) {
        return [
            [sx, 0,  0,  0],
            [0,  sy, 0,  0],
            [0,  0,  sz, 0],
            [0,  0,  0,  1]
        ];
    }

    static rotationArbitraryAxis(p1, p2, angleDeg) {
        const vx = p2[0] - p1[0];
        const vy = p2[1] - p1[1];
        const vz = p2[2] - p1[2];
        const len = Math.hypot(vx, vy, vz);
        if (len < 1e-9) return Math3D.identity();

        const ux = vx / len, uy = vy / len, uz = vz / len;
        const rad = (angleDeg * Math.PI) / 180;
        const c = Math.cos(rad);
        const s = Math.sin(rad);
        const t = 1 - c;

        const R = [
            [t * ux * ux + c,      t * ux * uy - s * uz, t * ux * uz + s * uy, 0],
            [t * ux * uy + s * uz, t * uy * uy + c,      t * uy * uz - s * ux, 0],
            [t * ux * uz - s * uy, t * uy * uz + s * ux, t * uz * uz + c,      0],
            [0,                    0,                    0,                    1]
        ];

        const T1 = Math3D.translation(-p1[0], -p1[1], -p1[2]);
        const T2 = Math3D.translation(p1[0], p1[1], p1[2]);
        return Math3D.multiplyMatrices(T2, Math3D.multiplyMatrices(R, T1));
    }

    static projectOxy() {
        return [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 1]
        ];
    }

    static projectOxz() {
        return [
            [1, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 0, 1]
        ];
    }

    static projectOyz() {
        return [
            [0, 0, 0, 0],
            [0, 1, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 0, 1]
        ];
    }
}
