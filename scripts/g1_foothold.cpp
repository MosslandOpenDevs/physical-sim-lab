// MuJoCo 4.1.0 native batch runner for the isolated G1 left ankle.
// Built by g1_foothold.py. Input and output are little-endian float64 tables.
#include <mujoco/mujoco.h>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace {
constexpr double rad = 3.14159265358979323846 / 180;
constexpr int n_inputs = 14, n_outputs = 14;

double largest_triangle(const mjData* d) {
  double best = 0;
  for (int i = 0; i < d->ncon; ++i) {
    const auto a = d->contact[i].pos;
    for (int j = i+1; j < d->ncon; ++j) {
      const auto b = d->contact[j].pos;
      for (int k = j+1; k < d->ncon; ++k) {
        const auto c = d->contact[k].pos;
        const double twice = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        best = std::max(best, std::abs(twice)*.5);
      }
    }
  }
  return best;
}

double norm_angle(double z) {
  return std::acos(std::clamp(z, -1., 1.));
}

bool simulate(mjModel* m, mjData* d, bool upright, const double* in, double* out) {
  const double mass = in[10], dt = m->opt.timestep;
  const int sole = m->ngeom-1, last = std::lround(.6/dt);
  m->body_mass[1] = mass;
  std::fill_n(m->body_inertia+3, 3, 0.4*mass*.095*.095);
  m->geom_friction[sole*3] = in[11];
  mj_setConst(m, d);
  mj_resetData(m, d);
  std::copy_n(in, 7, d->qpos);
  std::copy_n(in+7, 3, d->qvel);
  const double push = mass * 9.81 * in[12];
  const double fx = push*std::cos(in[13]), fy = push*std::sin(in[13]);
  double first = -1, x0 = 0, y0 = 0, skip = 0, peak = 0, peak_t = 0, slide = 0;
  double height = 0, pitch = 0, roll = 0, tilt = 0;
  bool limit = false;
  for (int i = 0; i <= last; ++i) {
    mj_step1(m, d);
    const double t = i*dt;
    const auto R = d->geom_xmat+9*sole;
    const auto origin = d->geom_xpos+3*sole;
    const double x = origin[0]-.006*R[2], y = origin[1]-.006*R[5];
    height = origin[2]-.006*R[8];
    if (first < 0 && d->ncon > 0) {
      first = t; x0 = x; y0 = y;
    }
    if (first >= 0) {
      skip = std::hypot(x-x0, y-y0);
      slide = std::max(slide, skip);
    }
    auto external = d->xfrc_applied+6;
    external[0] = first < 0 ? 0 : fx;
    external[1] = first < 0 ? 0 : fy;
    const auto B = d->xmat+9;
    tilt = norm_angle(B[8]);
    if (upright) {
      // Angular velocity of a free joint is local. Express the damped
      // roll/pitch torque in the world frame used by xfrc_applied.
      double rate[3];
      mju_mulMatVec3(rate, B, d->qvel+3);
      const double s = std::hypot(B[2], B[5]);
      const double gain = s > 1e-10 ? 400*tilt/s : 400;
      const double mx = gain*B[5]-32*rate[0], my = -gain*B[2]-32*rate[1];
      const double scale = 200/std::max(200., std::hypot(mx, my));
      external[3] = mx*scale; external[4] = my*scale;
    }
    for (int j = 0; j < m->nu; ++j) {
      const double q = d->qpos[7+j];
      d->ctrl[j] = std::clamp(-40*q-2*d->qvel[6+j], -50., 50.);
      if (q <= m->jnt_range[2+2*j] || q >= m->jnt_range[3+2*j]) limit = true;
    }
    if (i == last) {
      pitch = std::asin(std::clamp(-R[6], -1., 1.));
      roll = std::atan2(R[7], R[8]);
    }
    // step2 solves the force at the current state before integrating.
    // At the final sample we keep the exact state for all terminal labels.
    if (i < last) mj_step2(m, d);
    else mj_forward(m, d);
    double total = 0;
    for (int j = 0; j < d->ncon; ++j) {
      double f[6];
      mj_contactForce(m, d, j, f);
      total += f[0];
    }
    if (total > peak) { peak = total; peak_t = t; }
  }
  if (std::abs(d->time-.6) > 1e-8) return false;
  const double area = largest_triangle(d);
  const int flags = int(first < 0 || height < -.25)
    | (int(std::abs(roll) > 15*rad) << 1)
    | (int(std::abs(pitch) > 25*rad) << 2)
    | (int(tilt > 10*rad) << 3)
    | (int(limit) << 4)
    | (int(area < 1e-6) << 5)
    | (int(slide > .04) << 6);
  out[0] = (flags & 1) ? 3 : (flags & 62) ? 2 : (flags & 64) ? 1 : 0;
  out[1] = flags;
  out[2] = first;
  out[3] = slide;
  out[4] = skip;
  out[5] = height;
  out[6] = roll;
  out[7] = pitch;
  out[8] = tilt;
  out[9] = m->nu ? d->qpos[7] : 0;
  out[10] = m->nu ? d->qpos[8] : 0;
  out[11] = area;
  out[12] = peak;
  out[13] = peak_t;
  return true;
}
}  // namespace

int main(int argc, char** argv) {
  const bool points = argc == 5 && !std::strcmp(argv[4], "--points");
  if ((argc != 4 && !points) || mj_version() != mjVERSION_HEADER) return 1;
  auto m = mj_loadModel(argv[1], nullptr);
  if (!m || m->nbody != 4 || !(m->nu == 0 || m->nu == 2) ||
      m->nq != 7+m->nu || m->nv != 6+m->nu || m->njnt != 1+m->nu ||
      mj_name2id(m, mjOBJ_GEOM, "sole") != m->ngeom-1) return 2;
  m->opt.timestep = std::atof(argv[2]);
  if (m->opt.timestep != .002 && m->opt.timestep != .001) return 3;
  auto d = mj_makeData(m);
  double in[n_inputs], out[n_outputs];
  while (auto n = std::fread(in, sizeof(double), n_inputs, stdin)) {
    if (n != n_inputs || !simulate(m, d, std::atoi(argv[3]) != 0, in, out)) return 4;
    if (std::fwrite(out, sizeof(double), n_outputs, stdout) != n_outputs) return 5;
    if (points) {
      for (int i = 0; i < d->ncon; ++i) {
        const auto p = d->contact[i].pos;
        std::fprintf(stderr, "%.17g %.17g %.17g\n", p[0], p[1], p[2]);
      }
    }
  }
  mj_deleteData(d);
  mj_deleteModel(m);
  return std::ferror(stdin) ? 6 : 0;
}
