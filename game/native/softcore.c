/* The fast part of the soft body solver (game/softmath.py, design/object-physics.md): links between
   points, and contact between layers of cloth. Build: tools/build_softcore.sh. Plain C99, no
   libraries but libm. All arrays belong to the caller. X, old: n rows of x, y, z. W: 1 / mass (0 = held). */
#include <math.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#define API __declspec(dllexport)
#else
#define API __attribute__((visibility("default")))
#endif

typedef float V3[3];

static inline float dot(const float *a, const float *b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
static inline float clamp(float x, float a, float b) { return x < a ? a : x > b ? b : x; }

API int ll_version(void) { return 1; }

/* Links: ks when longer than L, kc when shorter. One after the other, so it goes to rest fast. */
API void ll_links(float *X, const float *W, int m, const int *I, const int *J, const float *L,
                  const float *ks, const float *kc) {
    for (int k = 0; k < m; k++) {
        float *a = X + 3 * I[k], *b = X + 3 * J[k];
        float wa = W[I[k]], wb = W[J[k]], w = wa + wb;
        if (w <= 0) continue;
        V3 d = {b[0] - a[0], b[1] - a[1], b[2] - a[2]};
        float l = sqrtf(dot(d, d)) + 1e-9f, e = l - L[k];
        float s = e * (e > 0 ? ks[k] : kc[k]) / (l * w);
        for (int c = 0; c < 3; c++) { a[c] += d[c] * s * wa; b[c] -= d[c] * s * wb; }
    }
}

/* ---- pairs that can touch in this step ---- */

typedef struct { int nx, ny, nz; float lo[3], r; int *start, *item; } Cells;

static inline int cell(const Cells *g, const float *p) {
    int x = (int)((p[0] - g->lo[0]) / g->r), y = (int)((p[1] - g->lo[1]) / g->r), z = (int)((p[2] - g->lo[2]) / g->r);
    x = x < 0 ? 0 : x >= g->nx ? g->nx - 1 : x; y = y < 0 ? 0 : y >= g->ny ? g->ny - 1 : y; z = z < 0 ? 0 : z >= g->nz ? g->nz - 1 : z;
    return (x * g->ny + y) * g->nz + z;
}

static int cells_make(Cells *g, const float *C, int n, float r) {
    float hi[3];
    for (int c = 0; c < 3; c++) { g->lo[c] = 1e30f; hi[c] = -1e30f; }
    for (int i = 0; i < n; i++) for (int c = 0; c < 3; c++) {
        if (C[3 * i + c] < g->lo[c]) g->lo[c] = C[3 * i + c];
        if (C[3 * i + c] > hi[c]) hi[c] = C[3 * i + c];
    }
    /* cloth far apart: larger cells, not a huge table */
    for (;;) {
        double k = 1;
        for (int c = 0; c < 3; c++) k *= floor((hi[c] - g->lo[c]) / r) + 1;
        if (k < 200000) break;
        r *= 1.5f;
    }
    g->r = r;
    g->nx = (int)((hi[0] - g->lo[0]) / r) + 1; g->ny = (int)((hi[1] - g->lo[1]) / r) + 1; g->nz = (int)((hi[2] - g->lo[2]) / r) + 1;
    int k = g->nx * g->ny * g->nz;
    g->start = calloc((size_t)k + 2, sizeof(int)); g->item = malloc(sizeof(int) * (size_t)(n + 1));
    if (!g->start || !g->item) return 0;
    for (int i = 0; i < n; i++) g->start[cell(g, C + 3 * i) + 2]++;
    for (int i = 0; i < k; i++) g->start[i + 2] += g->start[i + 1];
    for (int i = 0; i < n; i++) g->item[g->start[cell(g, C + 3 * i) + 1]++] = i;
    return 1;
}

#define ROUND(g, p, ...) do { \
    int x0 = (int)floorf(((p)[0] - (g).lo[0]) / (g).r), y0 = (int)floorf(((p)[1] - (g).lo[1]) / (g).r), z0 = (int)floorf(((p)[2] - (g).lo[2]) / (g).r); \
    for (int x = x0 - 1; x <= x0 + 1; x++) { if (x < 0 || x >= (g).nx) continue; \
    for (int y = y0 - 1; y <= y0 + 1; y++) { if (y < 0 || y >= (g).ny) continue; \
    for (int z = z0 - 1; z <= z0 + 1; z++) { if (z < 0 || z >= (g).nz) continue; \
    int q_ = (x * (g).ny + y) * (g).nz + z; \
    for (int k_ = (g).start[q_]; k_ < (g).start[q_ + 1]; k_++) { int hit = (g).item[k_]; __VA_ARGS__ } } } } } while (0)

/* Squared distance of two edges a-b and c-e. */
static float edges2(const float *a, const float *b, const float *c, const float *e) {
    V3 u, v, d;
    for (int i = 0; i < 3; i++) { u[i] = b[i] - a[i]; v[i] = e[i] - c[i]; d[i] = a[i] - c[i]; }
    float uu = dot(u, u) + 1e-12f, uv = dot(u, v), vv = dot(v, v) + 1e-12f, du = dot(d, u), dv = dot(d, v), det = uu * vv - uv * uv;
    float s = det > 1e-6f * uu * vv ? clamp((uv * dv - vv * du) / det, 0, 1) : .5f;
    float t = (uv * s + dv) / vv;
    if (t < 0 || t > 1) { t = clamp(t, 0, 1); s = clamp((uv * t - du) / uu, 0, 1); }
    V3 h = {d[0] + s * u[0] - t * v[0], d[1] + s * u[1] - t * v[1], d[2] + s * u[2] - t * v[2]};
    return dot(h, h);
}

/* A point is farther than r from the plane of a face, or its foot is well outside it. */
static int off_face(const float *p, const float *a, const float *b, const float *c, float r) {
    V3 u, v, d;
    for (int i = 0; i < 3; i++) { u[i] = b[i] - a[i]; v[i] = c[i] - a[i]; d[i] = p[i] - a[i]; }
    V3 n = {u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]};
    float h = dot(d, n);
    return h * h > r * r * dot(n, n);
}

/* Pairs (point, face) and (edge, edge) nearer than thick + their way in this step (dt).
   out: rows of 4 points. Returns 0 when out of memory. count[0], count[1]: rows (most: max rows). */
API int ll_near(const float *X, const float *V, const int *P, int np, const int *T, int nt, const int *E, int ne,
                float thick, float dt, int *outp, int *oute, int max, int *count) {
    count[0] = count[1] = 0;
    float *C = malloc(sizeof(float) * 3 * (size_t)(nt + ne + 1)), *U = malloc(sizeof(float) * 3 * (size_t)(nt + ne + 1));
    float *R = malloc(sizeof(float) * (size_t)(nt + ne + 1));
    if (!C || !U || !R) { free(C); free(U); free(R); return 0; }
    float rt = 0, re = 0, vmax = 0;
    V3 mean = {0, 0, 0};
    for (int i = 0; i < np; i++) for (int c = 0; c < 3; c++) mean[c] += V[3 * P[i] + c] / np;
    for (int i = 0; i < np; i++) {
        const float *v = V + 3 * P[i]; V3 d = {v[0] - mean[0], v[1] - mean[1], v[2] - mean[2]};
        float s = dot(d, d); if (s > vmax) vmax = s;
    }
    vmax = sqrtf(vmax);
    for (int t = 0; t < nt; t++) {
        const int *q = T + 3 * t; float r = 0;
        for (int c = 0; c < 3; c++) {
            C[3 * t + c] = (X[3 * q[0] + c] + X[3 * q[1] + c] + X[3 * q[2] + c]) / 3;
            U[3 * t + c] = (V[3 * q[0] + c] + V[3 * q[1] + c] + V[3 * q[2] + c]) / 3;
        }
        for (int k = 0; k < 3; k++) {
            V3 d = {X[3 * q[k]] - C[3 * t], X[3 * q[k] + 1] - C[3 * t + 1], X[3 * q[k] + 2] - C[3 * t + 2]};
            float l = dot(d, d); if (l > r) r = l;
        }
        R[t] = sqrtf(r); if (R[t] > rt) rt = R[t];
    }
    for (int e = 0; e < ne; e++) {
        const int *q = E + 2 * e; float *cc = C + 3 * (nt + e); float r = 0;
        for (int c = 0; c < 3; c++) {
            cc[c] = (X[3 * q[0] + c] + X[3 * q[1] + c]) / 2; U[3 * (nt + e) + c] = (V[3 * q[0] + c] + V[3 * q[1] + c]) / 2;
            float d = X[3 * q[0] + c] - cc[c]; r += d * d;
        }
        R[nt + e] = sqrtf(r); if (R[nt + e] > re) re = R[nt + e];
    }
    float way = 2 * vmax * dt; if (way > .2f) way = .2f;
    float slack = thick + .006f;
    Cells g; int ok = 1;
    if (cells_make(&g, C, nt, rt + slack + way)) {
        for (int i = 0; i < np; i++) {
            const float *p = X + 3 * P[i], *v = V + 3 * P[i];
            ROUND(g, p, {
                const int *q = T + 3 * hit;
                if (q[0] == P[i] || q[1] == P[i] || q[2] == P[i]) continue;
                V3 d = {p[0] - C[3 * hit], p[1] - C[3 * hit + 1], p[2] - C[3 * hit + 2]};
                V3 u = {v[0] - U[3 * hit], v[1] - U[3 * hit + 1], v[2] - U[3 * hit + 2]};
                float w = sqrtf(dot(u, u)) * dt * 1.3f; if (w > way) w = way;
                float r = R[hit] + slack + w;
                if (dot(d, d) > r * r || count[0] >= max) continue;
                if (off_face(p, X + 3 * q[0], X + 3 * q[1], X + 3 * q[2], slack + w)) continue;
                int *o = outp + 4 * count[0]++;
                o[0] = P[i]; o[1] = q[0]; o[2] = q[1]; o[3] = q[2];
            });
        }
    } else ok = 0;
    free(g.start); free(g.item);
    if (cells_make(&g, C + 3 * nt, ne, 2 * re + slack + way)) {
        for (int e = 0; e < ne; e++) {
            const float *p = C + 3 * (nt + e), *v = U + 3 * (nt + e); const int *a = E + 2 * e;
            ROUND(g, p, {
                if (hit <= e) continue;
                const int *q = E + 2 * hit; const float *cc = C + 3 * (nt + hit), *uu = U + 3 * (nt + hit);
                if (q[0] == a[0] || q[0] == a[1] || q[1] == a[0] || q[1] == a[1]) continue;
                V3 d = {p[0] - cc[0], p[1] - cc[1], p[2] - cc[2]};
                V3 u = {v[0] - uu[0], v[1] - uu[1], v[2] - uu[2]};
                float w = sqrtf(dot(u, u)) * dt * 1.3f; if (w > way) w = way;
                float r = R[nt + e] + R[nt + hit] + slack + w;
                if (dot(d, d) > r * r || count[1] >= max) continue;
                if (edges2(X + 3 * a[0], X + 3 * a[1], X + 3 * q[0], X + 3 * q[1]) > (slack + w) * (slack + w)) continue;
                int *o = oute + 4 * count[1]++;
                o[0] = a[0]; o[1] = a[1]; o[2] = q[0]; o[3] = q[1];
            });
        }
    } else ok = 0;
    free(g.start); free(g.item); free(C); free(U); free(R);
    return ok;
}

/* ---- contact ---- */

/* Two spots of cloth, each a mix of points (g > 0: first, g < 0: second). Keep them thick apart, on
   the side where they were at the start of the substep. A gap that was too small before gives no speed. */
static void apart(float *X, float *old, const float *W, const int *q, const float *g, float thick, float rub, float slow) {
    V3 now = {0, 0, 0}, was = {0, 0, 0};
    float w = 0;
    for (int k = 0; k < 4; k++) {
        const float *x = X + 3 * q[k], *o = old + 3 * q[k];
        for (int c = 0; c < 3; c++) { now[c] += g[k] * x[c]; was[c] += g[k] * o[c]; }
        w += g[k] * g[k] * W[q[k]];
    }
    if (w <= 0) return;
    float l0 = sqrtf(dot(was, was)), l1 = sqrtf(dot(now, now)), s = dot(now, was);
    V3 n; float deep;
    if (l0 < 1e-6f) return;
    if (s < 0) {                                    /* it went through: back to the old side */
        for (int c = 0; c < 3; c++) n[c] = was[c] / l0;
        deep = thick - s / l0;
    } else {
        if (l1 >= thick) return;
        if (l1 < 1e-6f) { for (int c = 0; c < 3; c++) n[c] = was[c] / l0; }
        else for (int c = 0; c < 3; c++) n[c] = now[c] / l1;
        deep = thick - l1;
    }
    float before = clamp(thick - l0, 0, deep), push = deep;
    if (before > slow) push = deep - before + slow; /* an old overlap opens slowly */
    float quiet = push < before ? push : before;
    V3 mv = {now[0] - was[0], now[1] - was[1], now[2] - was[2]};
    float along = dot(mv, n);
    for (int k = 0; k < 4; k++) {
        float f = g[k] * W[q[k]] / w;
        float *x = X + 3 * q[k], *o = old + 3 * q[k];
        for (int c = 0; c < 3; c++) {
            x[c] += f * (n[c] * push - rub * (mv[c] - n[c] * along));
            o[c] += f * n[c] * quiet;
        }
    }
}

API void ll_layers(float *X, float *old, const float *W, const int *P, int np, const int *E, int ne,
                   float thick, float rub, float slow) {
    float far2 = 9 * thick * thick;
    for (int k = 0; k < np; k++) {
        const int *q = P + 4 * k;
        const float *p = X + 3 * q[0], *a = X + 3 * q[1], *b = X + 3 * q[2], *c = X + 3 * q[3];
        V3 u, v, d;
        for (int i = 0; i < 3; i++) { u[i] = b[i] - a[i]; v[i] = c[i] - a[i]; d[i] = p[i] - a[i]; }
        float uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), du = dot(d, u), dv = dot(d, v);
        float det = uu * vv - uv * uv;
        if (det < 1e-12f) continue;
        float s = (du * vv - dv * uv) / det, t = (dv * uu - du * uv) / det;
        if (s < -.01f || t < -.01f || s + t > 1.01f) continue;      /* the edges take the rest */
        V3 h = {d[0] - s * u[0] - t * v[0], d[1] - s * u[1] - t * v[1], d[2] - s * u[2] - t * v[2]};
        if (dot(h, h) > far2) continue;
        float g[4] = {1, -(1 - s - t), -s, -t};
        apart(X, old, W, q, g, thick, rub, slow);
    }
    for (int k = 0; k < ne; k++) {
        const int *q = E + 4 * k;
        const float *a = X + 3 * q[0], *b = X + 3 * q[1], *c = X + 3 * q[2], *e = X + 3 * q[3];
        V3 u, v, d;
        for (int i = 0; i < 3; i++) { u[i] = b[i] - a[i]; v[i] = e[i] - c[i]; d[i] = a[i] - c[i]; }
        float uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), du = dot(d, u), dv = dot(d, v);
        float det = uu * vv - uv * uv;
        if (det < 1e-3f * uu * vv) continue;                        /* parallel: the points take it */
        float s = clamp((uv * dv - vv * du) / det, 0, 1);
        float t = (uv * s + dv) / vv;
        if (t < 0 || t > 1) { t = clamp(t, 0, 1); s = clamp((uv * t - du) / uu, 0, 1); }
        V3 h = {d[0] + s * u[0] - t * v[0], d[1] + s * u[1] - t * v[1], d[2] + s * u[2] - t * v[2]};
        if (dot(h, h) > far2) continue;
        float g[4] = {1 - s, s, -(1 - t), -t};
        apart(X, old, W, q, g, thick, rub, slow);
    }
}

/* ---- solids ---- */

/* A solid. kind 0: box (s = centre, half size). 1: upright capsule or ball (s = r, low, high middle).
   2: distance grid (s = origin, cell; n = points; data = rows of distance and its slope). */
static float solid(int kind, const float *s, const int *n, const float *data, const float *q, float *nrm) {
    if (kind == 0) {
        float o[3], sg[3], l = 0, m = -1e30f; int k = 0;
        for (int c = 0; c < 3; c++) {
            float p = q[c] - s[c]; sg[c] = p < 0 ? -1.f : 1.f;
            float a = fabsf(p) - s[3 + c];
            if (a > m) { m = a; k = c; }
            o[c] = a > 0 ? a : 0; l += o[c] * o[c];
        }
        if (l > 1e-14f) {
            l = sqrtf(l);
            for (int c = 0; c < 3; c++) nrm[c] = o[c] / l * sg[c];
            return l;
        }
        for (int c = 0; c < 3; c++) nrm[c] = c == k ? sg[c] : 0;
        return m;
    }
    if (kind == 1) {
        nrm[0] = q[0]; nrm[1] = q[1]; nrm[2] = q[2] - clamp(q[2], s[1], s[2]);
        float l = sqrtf(dot(nrm, nrm)) + 1e-9f;
        for (int c = 0; c < 3; c++) nrm[c] /= l;
        return l - s[0];
    }
    int i[3]; float f[3];
    for (int c = 0; c < 3; c++) {
        float g = (q[c] - s[c]) / s[3];
        if (!(g >= 0 && g < n[c] - 1)) return 1;
        i[c] = (int)g; f[c] = g - i[c];
    }
    float v[4] = {0, 0, 0, 0};
    for (int k = 0; k < 8; k++) {
        int x = k & 1, y = k >> 1 & 1, z = k >> 2;
        float w = (x ? f[0] : 1 - f[0]) * (y ? f[1] : 1 - f[1]) * (z ? f[2] : 1 - f[2]);
        const float *d = data + 4 * (((i[0] + x) * n[1] + i[1] + y) * n[2] + i[2] + z);
        for (int c = 0; c < 4; c++) v[c] += w * d[c];
    }
    float l = sqrtf(v[1] * v[1] + v[2] * v[2] + v[3] * v[3]) + 1e-6f;
    for (int c = 0; c < 3; c++) nrm[c] = v[1 + c] / l;
    return v[0];
}

/* Push points (first), then the middles of faces (rows of 4 points), out of a solid at `at`, turned by
   rot (rows), that moves by `go` in this substep. imp gets the push on the solid (kg m), hit[i] = 1
   for each point that touched. */
API void ll_solid(int kind, const float *s, const int *n, const float *data, const float *at, const float *rot,
                  const float *go, const float *lo, const float *hi, float friction, int flat, int moves,
                  float *X, float *old, const float *W, const float *M, const float *R, const float *keep,
                  const int *P, int np, const int *Q, int nq, float most, float *imp, unsigned char *hit) {
    for (int k = 0; k < np + nq; k++) {
        const int *who = k < np ? P + k : Q + 4 * (k - np);
        int m = k < np ? 1 : 4;
        V3 p = {0, 0, 0}, q, l = {0, 0, 1}, w;
        for (int j = 0; j < m; j++) for (int c = 0; c < 3; c++) p[c] += X[3 * who[j] + c];
        int in = 1;
        for (int c = 0; c < 3; c++) { p[c] /= m; in &= p[c] > lo[c] && p[c] < hi[c]; }
        if (!in) continue;
        for (int c = 0; c < 3; c++) p[c] -= at[c];
        for (int c = 0; c < 3; c++) q[c] = p[0] * rot[c] + p[1] * rot[3 + c] + p[2] * rot[6 + c];
        float pen = R[who[0]] - solid(kind, s, n, data, q, l);
        if (pen <= 0) continue;
        if (!flat && pen > most) pen = most;
        for (int c = 0; c < 3; c++) w[c] = rot[3 * c] * l[0] + rot[3 * c + 1] * l[1] + rot[3 * c + 2] * l[2];
        for (int j = 0; j < m; j++) {
            int i = who[j];
            hit[i] = 1;
            if (W[i] <= 0) continue;
            float *x = X + 3 * i, *o = old + 3 * i;
            float deep = moves ? 0 : pen - keep[i];
            if (deep < 0) deep = 0;
            V3 d;
            for (int c = 0; c < 3; c++) { x[c] += w[c] * pen; o[c] += w[c] * deep; d[c] = x[c] - o[c] - go[c]; }
            float a = dot(d, w);
            for (int c = 0; c < 3; c++) d[c] -= w[c] * a;
            float len = sqrtf(dot(d, d)) + 1e-9f, f = friction * pen / len;
            if (f > 1) f = 1;
            for (int c = 0; c < 3; c++) { x[c] -= d[c] * f; imp[c] -= w[c] * pen * M[i]; }
        }
    }
}

/* ---- bodies that keep their shape ---- */

/* Pull n points to their rest shape, turned and moved to fit. F (3x3, rows) is the turn: the last one
   goes in, the new one comes out. */
API void ll_match(float *X, const float *rest, const float *W, int n, float k, float *F) {
    float c[3] = {0, 0, 0}, A[9] = {0};
    for (int i = 0; i < n; i++) for (int a = 0; a < 3; a++) c[a] += X[3 * i + a];
    for (int a = 0; a < 3; a++) c[a] /= n;
    for (int i = 0; i < n; i++) for (int a = 0; a < 3; a++) for (int b = 0; b < 3; b++)
        A[3 * a + b] += (X[3 * i + a] - c[a]) * rest[3 * i + b];
    /* turn F until its columns fit those of A (Mueller 2016) */
    for (int it = 0; it < 12; it++) {
        V3 w = {0, 0, 0}; float s = 1e-9f;
        for (int b = 0; b < 3; b++) {
            V3 r = {F[b], F[3 + b], F[6 + b]}, a = {A[b], A[3 + b], A[6 + b]};
            w[0] += r[1] * a[2] - r[2] * a[1]; w[1] += r[2] * a[0] - r[0] * a[2]; w[2] += r[0] * a[1] - r[1] * a[0];
            s += dot(r, a);
        }
        s = fabsf(s) + 1e-9f;
        for (int a = 0; a < 3; a++) w[a] /= s;
        float t = sqrtf(dot(w, w));
        if (t < 1e-5f) break;
        float x = w[0] / t, y = w[1] / t, z = w[2] / t, co = cosf(t), si = sinf(t), v = 1 - co;
        float K[9] = {co + x * x * v, x * y * v - z * si, x * z * v + y * si, y * x * v + z * si, co + y * y * v, y * z * v - x * si,
                      z * x * v - y * si, z * y * v + x * si, co + z * z * v};
        float G[9];
        for (int a = 0; a < 3; a++) for (int b = 0; b < 3; b++) G[3 * a + b] = K[3 * a] * F[b] + K[3 * a + 1] * F[3 + b] + K[3 * a + 2] * F[6 + b];
        memcpy(F, G, sizeof G);
    }
    for (int i = 0; i < n; i++) {
        if (W[i] <= 0) continue;
        const float *r = rest + 3 * i; float *x = X + 3 * i;
        for (int a = 0; a < 3; a++) x[a] += (F[3 * a] * r[0] + F[3 * a + 1] * r[1] + F[3 * a + 2] * r[2] + c[a] - x[a]) * k;
    }
}
