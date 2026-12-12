"""Synthetic [FeFe]-mimic log: Fe2(mu-SCH2NHCH2S)(CO)4(CN)2(2-), normal modes from a
valence force field + weak elastic network. Physically sensible CO/CN stretch combinations
(in/out of phase, Fe-C counter-phase by kinematic coupling) without using research data."""
import numpy as np, sys, argparse
ap = argparse.ArgumentParser()
ap.add_argument("out"); ap.add_argument("--scrf"); ap.add_argument("--solvent", default="Water"); ap.add_argument("--eps", type=float, default=78.3553)
ap.add_argument("--shift", type=float, default=1.0, help="scale C-O force constants (solvent red shift)")
ap.add_argument("--noise", type=float, default=0.0); ap.add_argument("--seed", type=int, default=1)
ap.add_argument("--swap", action="store_true", help="positional isomer: CO/CN basal sites swapped on Fe1, same atom order")
ap.add_argument("--method", default="BP86"); ap.add_argument("--basis", default="Gen")
A = ap.parse_args()
np.set_printoptions(suppress=True)
MASS = {1: 1.00783, 6: 12.0, 7: 14.00307, 8: 15.99491, 16: 31.97207, 26: 55.9349}
atoms = []           # (Z, xyz)
def add(z, p): atoms.append((z, np.array(p, float))); return len(atoms) - 1
fe1 = add(26, [-1.25, 0, 0]); fe2 = add(26, [1.25, 0, 0])
s1 = add(16, [0, 1.6, 0.95]); s2 = add(16, [0, -1.6, 0.95])
c1 = add(6, [0, 1.25, 2.75]); c2 = add(6, [0, -1.25, 2.75]); n0 = add(7, [0, 0, 3.45])
for p in ([0.9, 1.8, 3.05], [-0.9, 1.8, 3.05]): add(1, p)
for p in ([0.9, -1.8, 3.05], [-0.9, -1.8, 3.05]): add(1, p)
add(1, [0, 0, 4.47])
lig = []
def ligand(fe, d, zx, rfe, rxy):
    d = np.array(d, float); d /= np.linalg.norm(d)
    c = add(6, atoms[fe][1] + rfe * d); x = add(zx, atoms[fe][1] + (rfe + rxy) * d)
    lig.append((fe, c, x))
# Fe1: apical CO, basal CO (+y), basal CN (-y); Fe2 mirrored, CN/CO swapped (C2-like)
ligand(fe1, [-0.60, 0.00, 0.80], 8, 1.76, 1.17)     # apical
ligand(fe1, [-0.56, -0.71 if A.swap else 0.71, -0.42], 8, 1.75, 1.17)    # basal, trans to S2
ligand(fe1, [-0.56, 0.71 if A.swap else -0.71, -0.42], 7, 1.92, 1.18)   # basal CN, trans to S1
ligand(fe2, [0.62, 0.04, 0.78], 8, 1.77, 1.17)
ligand(fe2, [0.55, -0.72, -0.43], 8, 1.75, 1.17)
ligand(fe2, [0.57, 0.70, -0.41], 7, 1.93, 1.18)
Z = [a[0] for a in atoms]; X = np.array([a[1] for a in atoms]); n = len(atoms)
if A.noise: X = X + np.random.RandomState(A.seed).uniform(-A.noise, A.noise, X.shape)
springs = {}
def spring(i, j, k): springs[(min(i, j), max(i, j))] = k
spring(fe1, fe2, 0.8)
for fe in (fe1, fe2):
    for s in (s1, s2): spring(fe, s, 1.2)
spring(s1, c1, 3.0); spring(s2, c2, 3.0); spring(c1, n0, 5.0); spring(c2, n0, 5.0)
for h in range(7, 11): spring(h, c1 if h < 9 else c2, 4.8)
spring(11, n0, 6.0)
kco = iter([k * A.shift for k in [14.62, 14.41, 14.55, 14.33]])
for fe, c, x in lig:
    if Z[x] == 8: spring(fe, c, 2.6); spring(c, x, next(kco))
    else: spring(fe, c, 2.0); spring(c, x, 16.4)
# weak elastic background network: every pair within 4.2 A not already a bond
for i in range(n):
    for j in range(i + 1, n):
        if (i, j) not in springs and np.linalg.norm(X[i] - X[j]) < 4.2: spring(i, j, 0.12)
H = np.zeros((3 * n, 3 * n))
for (i, j), k in springs.items():
    e = X[i] - X[j]; e /= np.linalg.norm(e); B = k * np.outer(e, e)
    H[3*i:3*i+3, 3*i:3*i+3] += B; H[3*j:3*j+3, 3*j:3*j+3] += B
    H[3*i:3*i+3, 3*j:3*j+3] -= B; H[3*j:3*j+3, 3*i:3*i+3] -= B
# Cotton-Kraihanzel-type interaction constants between C-O stretches (same Fe / across)
def bvec(i, j):
    e = X[i] - X[j]; e /= np.linalg.norm(e); b = np.zeros(3 * n); b[3*i:3*i+3] = e; b[3*j:3*j+3] = -e; return b
co = [(fe, c, x) for fe, c, x in lig if Z[x] == 8]
for a in range(len(co)):
    for b in range(a + 1, len(co)):
        kij = 0.42 if co[a][0] == co[b][0] else 0.12
        ba, bb = bvec(co[a][1], co[a][2]), bvec(co[b][1], co[b][2])
        H += kij * (np.outer(ba, bb) + np.outer(bb, ba))
m = np.repeat([MASS[z] for z in Z], 3); Mi = 1 / np.sqrt(m)
Hm = H * np.outer(Mi, Mi)
w, L = np.linalg.eigh(Hm)
keep = [k for k in range(len(w)) if w[k] > 1e-4]
freqs = 1302.79 * np.sqrt(w[keep])
modes = []
for k in keep:
    x = L[:, k] * Mi; red = 1 / np.sum(x * x)     # Gaussian: reduced mass from cart. vector
    x = x / np.linalg.norm(x)
    if np.random.RandomState(k).rand() < 0.5: x = -x   # Gaussian's sign is arbitrary
    modes.append((x.reshape(n, 3), red))
out = [" Entering Gaussian System, synthetic fixture",
       " ----------------------------------------------------------------------",
       " #p " + A.method.lower() + " freq geom=check guess=read" + (" SCRF=(%s,Solvent=%s)" % (A.scrf, A.solvent) if A.scrf else ""),
       " ----------------------------------------------------------------------", "", " Synthetic [FeFe] mimic", "",
       " Charge = -2 Multiplicity = 1", "",
       "                          Input orientation:                          ",
       " ---------------------------------------------------------------------",
       " Center     Atomic      Atomic             Coordinates (Angstroms)",
       " Number     Number       Type             X           Y           Z",
       " ---------------------------------------------------------------------"]
for i in range(n):
    out.append("%7d%11d%12d    %12.6f%12.6f%12.6f" % (i + 1, Z[i], 0, *X[i]))
out += [" ---------------------------------------------------------------------",
        " SCF Done:  E(RBP86) =  -4321.12345678     A.U. after   12 cycles", "",
        " Harmonic frequencies (cm**-1), IR intensities (KM/Mole), Raman scattering",
        " activities (A**4/AMU), depolarization ratios for plane and unpolarized",
        " incident light, reduced masses (AMU), force constants (mDyne/A),",
        " and normal coordinates:"]
for b in range(0, len(modes), 3):
    idx = list(range(b, min(b + 3, len(modes))))
    out.append("".join("%23d" % (k + 1) for k in idx))
    out.append("".join("%23s" % "A" for k in idx))
    out.append(" Frequencies --" + "".join("%23.4f" % freqs[k] if j else "%12.4f" % freqs[k] for j, k in enumerate(idx)))
    out.append(" Red. masses --" + "".join("%23.4f" % modes[k][1] if j else "%12.4f" % modes[k][1] for j, k in enumerate(idx)))
    out.append(" Frc consts  --" + "".join(("%23.4f" if j else "%12.4f") % (modes[k][1] * (freqs[k] / 1302.79) ** 2) for j, k in enumerate(idx)))
    out.append(" IR Inten    --" + "".join(("%23.4f" if j else "%12.4f") % (100.0 + 10 * k) for j, k in enumerate(idx)))
    out.append("  Atom  AN      X      Y      Z" + "        X      Y      Z" * (len(idx) - 1))
    for i in range(n):
        out.append("%6d%4d  " % (i + 1, Z[i]) + "".join("  %6.2f %6.2f %6.2f" % tuple(modes[k][0][i]) for k in idx))
if A.scrf:
    pcm = [" Polarizable Continuum Model (PCM)", " Model                : PCM.", " Atomic radii         : %s." % ("SMD-Coulomb" if A.scrf == "SMD" else "UFF"),
           " Solvent              : %s, Eps=  %9.6f Eps(inf)=   1.777849" % (A.solvent, A.eps)]
    out[out.index("                          Input orientation:                          "):0] = pcm
out += ["", " 1\\1\\GINC-SYNTH\\Freq\\R%s\\%s\\C8H5Fe2N3O4S2(2-)\\ROOT\\13-Nov-2026\\0\\\\#p\\\\@" % (A.method, A.basis),
        "", " Normal termination of Gaussian 16 at Fri Nov 13 08:00:00 2026.", ""]
open(A.out, "w").write("\n".join(out))
hi = [(k + 1, round(freqs[k], 1)) for k in range(len(freqs)) if freqs[k] > 1500]
print(n, "atoms", len(modes), "modes; stretches >1500:", hi)
