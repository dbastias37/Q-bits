/*
 * Gauss-Seidel sweep over the rows prepared by installDenseContactSolver.
 * Keep the summation order of Cannon's JacobianElement.multiplyVectors and
 * Equation.addToWlambda. Compile without reassociation or floating contraction.
 * Rebuild with Zig 0.14.1:
 * zig cc -target wasm32-freestanding -O3 -ffp-contract=off -nostdlib \
 *   -Wl,--no-entry -Wl,--export=sweep -Wl,--export=material_sat -Wl,--export=material_clip -Wl,--export=__heap_base \
 *   -Wl,--strip-all -o assets/physics/contact-sweep.wasm assets/physics/contact-sweep.c
 */
typedef struct {
    double linear[3], angular[3], inertia[3];
} Axis;
typedef struct {
    Axis a, b;
    double inv_mass_a, inv_mass_b, eps, min, max, rhs, inv_c, lambda;
    double offset_a, offset_b;
} Row;
_Static_assert(sizeof(Row) == 28 * sizeof(double), "JS row layout");

static inline double projected(const Axis *axis, const double *velocity) {
    double linear = velocity[0] * axis->linear[0] + velocity[1] * axis->linear[1] + velocity[2] * axis->linear[2];
    double angular = velocity[3] * axis->angular[0] + velocity[4] * axis->angular[1] + velocity[5] * axis->angular[2];
    return linear + angular;
}
static inline void apply(const Axis *axis, double *velocity, double inv_mass, double delta) {
    double linear = inv_mass * delta;
    for (int i = 0; i < 3; i++) {
        velocity[i] += linear * axis->linear[i];
        velocity[i + 3] += delta * axis->inertia[i];
    }
}
int sweep(Row *rows, int count, double *velocities, int iterations, double tolerance_squared) {
    int iteration;
    for (iteration = 0; iteration < iterations; iteration++) {
        double total = 0;
        for (int i = 0; i < count; i++) {
            Row *r = &rows[i];
            double *a = velocities + (unsigned)r->offset_a;
            double *b = velocities + (unsigned)r->offset_b;
            double relative = projected(&r->a, a) + projected(&r->b, b);
            double delta = r->inv_c * (r->rhs - relative - r->eps * r->lambda);
            if (r->lambda + delta < r->min) delta = r->min - r->lambda;
            else if (r->lambda + delta > r->max) delta = r->max - r->lambda;
            /* A clamped row can stay at its limit for the rest of this sweep.
             * A zero impulse changes neither accumulated error nor velocity.
             * Recompute it next iteration, after the other constraints moved. */
            if (delta == 0.0) continue;
            r->lambda += delta;
            total += delta > 0 ? delta : -delta;
            apply(&r->a, a, r->inv_mass_a, delta);
            apply(&r->b, b, r->inv_mass_b, delta);
        }
        if (tolerance_squared > total * total) break;
    }
    return iteration;
}

#include "hull-sat.h"
